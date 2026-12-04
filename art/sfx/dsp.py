"""The sound-design toolkit for Pinnacle's effects: every sound in assets/sfx is rendered from these pieces.

Nothing is sampled: impacts are modal (a body's own decaying partials, struck by a short noise burst), surfaces are
grains of filtered noise, air is shaped noise, tones are bells and soft pads, and everything shares one synthetic
outdoor space (a short, bright early reflection off rock and a long thin tail, the open mountain). Each sound is a
function of a seeded random generator, so variations are the same recipe with another seed.
"""
import numpy as np
from scipy import signal

SR = 44100


def secs(d):
    return np.arange(int(round(d * SR))) / SR


def n_of(d):
    return int(round(d * SR))


# ---------- noise ----------
def white(n, rng):
    return rng.standard_normal(n)


def pink(n, rng):
    # (Voss-McCartney by FFT: 1/f power, the colour of wind and surf)
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.arange(len(X)) + 1.0
    y = np.fft.irfft(X / np.sqrt(f), n)
    return y / (np.std(y) + 1e-12)


def brown(n, rng):
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.arange(len(X)) + 1.0
    y = np.fft.irfft(X / f, n)
    y = hp(y, 20)
    return y / (np.std(y) + 1e-12)


# ---------- filters ----------
def _sos(kind, f, order=2):
    nyq = SR / 2
    if kind == "bandpass":
        lo, hi = max(10, f[0]), min(nyq * 0.98, f[1])
        return signal.butter(order, [lo / nyq, hi / nyq], btype="bandpass", output="sos")
    return signal.butter(order, min(f, nyq * 0.98) / nyq, btype=kind, output="sos")


def lp(x, f, order=2):
    return signal.sosfilt(_sos("lowpass", f, order), x, axis=-1)


def hp(x, f, order=2):
    return signal.sosfilt(_sos("highpass", f, order), x, axis=-1)


def bp(x, f, q=1.0, order=2):
    bw = f / q
    return signal.sosfilt(_sos("bandpass", (f - bw / 2, f + bw / 2), order), x, axis=-1)


def bp_sweep(x, f0, f1, q=2.0, blocks=64):
    """A band-pass whose centre glides from f0 to f1 (exponentially) across the sound: a scrape, a whoosh."""
    n = x.shape[-1]
    out = np.zeros_like(x)
    edges = np.linspace(0, n, blocks + 1).astype(int)
    zi = None
    for k in range(blocks):
        a, b = edges[k], edges[k + 1]
        if b <= a:
            continue
        f = f0 * (f1 / f0) ** ((k + 0.5) / blocks)
        sos = _sos("bandpass", (f * (1 - 0.5 / q), f * (1 + 0.5 / q)), 2)
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        out[a:b], zi = signal.sosfilt(sos, x[a:b], zi=zi)
    return out


def lp_sweep(x, f0, f1, blocks=64):
    n = x.shape[-1]
    out = np.zeros_like(x)
    edges = np.linspace(0, n, blocks + 1).astype(int)
    zi = None
    for k in range(blocks):
        a, b = edges[k], edges[k + 1]
        if b <= a:
            continue
        f = f0 * (f1 / f0) ** ((k + 0.5) / blocks)
        sos = _sos("lowpass", f, 2)
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        out[a:b], zi = signal.sosfilt(sos, x[a:b], zi=zi)
    return out


def peq(x, f, gain_db, q=1.0):
    """An RBJ peaking EQ: used to take the edge off 2-5 kHz where the ear is harshest."""
    A = 10 ** (gain_db / 40)
    w = 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]
    a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1)


def shelf(x, f, gain_db, high=True):
    A = 10 ** (gain_db / 40)
    w = 2 * np.pi * f / SR
    c, s = np.cos(w), np.sin(w)
    al = s / 2 * np.sqrt(2)
    k = 1 if high else -1
    b0 = A * ((A + 1) + k * (A - 1) * c + 2 * np.sqrt(A) * al)
    b1 = -2 * k * A * ((A - 1) + k * (A + 1) * c)
    b2 = A * ((A + 1) + k * (A - 1) * c - 2 * np.sqrt(A) * al)
    a0 = (A + 1) - k * (A - 1) * c + 2 * np.sqrt(A) * al
    a1 = 2 * k * ((A - 1) - k * (A + 1) * c)
    a2 = (A + 1) - k * (A - 1) * c - 2 * np.sqrt(A) * al
    return signal.lfilter(np.array([b0, b1, b2]) / a0, np.array([a0, a1, a2]) / a0, x, axis=-1)


# ---------- envelopes ----------
def env_ar(n, a, d, curve=4.0):
    """Attack a seconds (a smooth rise), then an exponential-ish fall over d seconds to silence."""
    t = np.arange(n) / SR
    e = np.where(t < a, np.sin(0.5 * np.pi * np.clip(t / max(a, 1e-4), 0, 1)) ** 2, 1.0)
    fall = np.clip((t - a) / max(d, 1e-4), 0, 1)
    return e * np.where(t < a, 1.0, (1 - fall) ** curve)


def env_exp(n, a, tau):
    t = np.arange(n) / SR
    rise = np.clip(t / max(a, 1e-4), 0, 1)
    return np.sin(0.5 * np.pi * rise) ** 2 * np.exp(-np.maximum(0, t - a) / tau)


def env_swell(n, peak_at, curve_in=2.0, curve_out=2.0):
    """Up to peak_at (0-1 of the length), then down: a gust, a crescendo."""
    t = np.linspace(0, 1, n)
    up = (t / peak_at) ** curve_in
    down = ((1 - t) / (1 - peak_at)) ** curve_out
    return np.where(t < peak_at, up, down)


def fade(x, fin=0.002, fout=0.01):
    """No clicks: a short raised-cosine at each end."""
    x = np.array(x, dtype=float)
    n = x.shape[-1]
    i, o = max(1, n_of(fin)), max(1, n_of(fout))
    x[..., :i] *= np.sin(0.5 * np.pi * np.linspace(0, 1, i)) ** 2
    x[..., n - o:] *= np.cos(0.5 * np.pi * np.linspace(0, 1, o)) ** 2
    return x


def smooth_rand(n, rate, rng, lo=0.0, hi=1.0):
    """A slowly wandering control signal (gusts, flutter): noise low-passed at `rate` Hz, scaled to lo..hi."""
    k = max(4, int(n / SR * rate * 4) + 4)
    pts = rng.random(k)
    x = np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)
    x = lp(x, max(0.05, rate), 2)
    x = (x - x.min()) / (np.ptp(x) + 1e-9)
    return lo + (hi - lo) * x


# ---------- oscillators ----------
def osc(freq, n, kind="sine", phase=0.0):
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    ph = 2 * np.pi * np.cumsum(f) / SR + phase
    if kind == "sine":
        return np.sin(ph)
    if kind == "tri":
        return 2 / np.pi * np.arcsin(np.sin(ph))
    if kind == "saw":
        # (band-limited enough for low notes: a sum of the first harmonics under 12 kHz)
        out = np.zeros(n)
        f0 = float(np.max(f))
        for h in range(1, max(2, int(12000 / max(f0, 1)))):
            out += np.sin(h * ph) / h
        return out * 2 / np.pi
    raise ValueError(kind)


def glide(f0, f1, n, curve="exp"):
    t = np.linspace(0, 1, n)
    return f0 * (f1 / f0) ** t if curve == "exp" else f0 + (f1 - f0) * t


def bell(f, d, rng, n=None, bright=1.0, inharm=(1.0, 2.0, 2.76, 4.07, 5.4), detune=0.0015):
    """A soft struck bell: inharmonic partials, the high ones dying first, a hint of beating."""
    n = n or n_of(d)
    out = np.zeros(n)
    amps = (1.0, 0.45, 0.28 * bright, 0.14 * bright, 0.07 * bright)
    for k, (r, a) in enumerate(zip(inharm, amps)):
        ff = f * r * (1 + rng.uniform(-detune, detune))
        tau = d / (1 + 1.6 * k)
        out += a * osc(ff, n, phase=rng.uniform(0, 6.28)) * env_exp(n, 0.002, tau)
        out += a * 0.3 * osc(ff * 1.0012, n, phase=rng.uniform(0, 6.28)) * env_exp(n, 0.002, tau)
    return tail(out, 0.4)


def pad(freqs, d, rng, attack=0.4, release=None, bright=0.5, voices=3, spread=0.006):
    """A soft synth pad: detuned saws, low-passed, slow attack. The same family as the soundtrack's pads."""
    n = n_of(d)
    out = np.zeros(n)
    for f in freqs:
        for v in range(voices):
            dt = 1 + spread * (v - (voices - 1) / 2)
            out += osc(f * dt, n, "saw", rng.uniform(0, 6.28)) / voices
    out = lp(out, 600 + 3000 * bright, 2)
    rel = release if release is not None else d * 0.6
    t = np.arange(n) / SR
    e = np.clip(t / attack, 0, 1) ** 1.5 * np.clip((d - t) / rel, 0, 1) ** 1.2
    return out * e / max(1, len(freqs))


def tail(x, frac=0.3):
    """Let a ringing body die out over the last part of its length: never cut it off mid-ring (a click)."""
    x = np.array(x, dtype=float)
    n = x.shape[-1]
    k = max(2, int(n * frac))
    x[..., n - k:] *= np.cos(0.5 * np.pi * np.linspace(0, 1, k)) ** 2
    return x


def modal(freqs, taus, amps, n, rng, strike=0.002):
    """A struck body: each mode a decaying sine, all excited at once (wood, metal, stone, a peg)."""
    out = np.zeros(n)
    for f, tau, a in zip(freqs, taus, amps):
        out += a * osc(f, n, phase=rng.uniform(0, 6.28)) * env_exp(n, strike, tau)
    return tail(out)


def burst(n, rng, dur, f_lo, f_hi, a=0.0005):
    """A short band-limited noise burst: the contact of a strike."""
    x = white(n, rng)
    x = signal.sosfilt(_sos("bandpass", (f_lo, f_hi), 2), x)
    return tail(x * env_exp(n, a, dur))


def grains(n, rng, count, dur_lo, dur_hi, f_lo, f_hi, t_lo=0.0, t_hi=None, amp_lo=0.3, amp_hi=1.0, q=1.5):
    """Many tiny filtered clicks scattered in time: grit, gravel, pebbles, sand, snow crunch."""
    out = np.zeros(n)
    t_hi = t_hi if t_hi is not None else n / SR
    for _ in range(count):
        d = rng.uniform(dur_lo, dur_hi)
        m = max(8, n_of(d))
        f = np.exp(rng.uniform(np.log(f_lo), np.log(f_hi)))
        g = tail(bp(white(m, rng), f, q) * env_exp(m, 0.0003, d / 4), 0.4)
        s = n_of(rng.uniform(t_lo, max(t_lo, t_hi - d)))
        e = min(n, s + m)
        out[s:e] += rng.uniform(amp_lo, amp_hi) * g[: e - s]
    return out


# ---------- space ----------
_IR = {}


def _ir(size, decay, damp, seed):
    key = (size, decay, damp, seed)
    if key in _IR:
        return _IR[key]
    rng = np.random.default_rng(seed)
    n = n_of(decay * 1.2)
    t = np.arange(n) / SR
    ir = np.zeros((2, n))
    for ch in range(2):
        x = white(n, rng) * np.exp(-6.9 * t / decay)
        # (high frequencies die first: the tail darkens as it goes, like air)
        lo = lp(x, damp, 1)
        mixk = np.exp(-t / (decay * 0.25))
        x = x * mixk * 0.35 + lo * (1 - mixk * 0.35)
        # (a few early reflections off nearby rock)
        for k in range(6):
            d = n_of(rng.uniform(0.006, 0.045) * size)
            if d < n:
                x[d] += rng.uniform(0.2, 0.5) * (1 if rng.random() > 0.5 else -1)
        ir[ch] = x
    ir /= np.sqrt(np.sum(ir ** 2, axis=1, keepdims=True)) + 1e-9
    _IR[key] = ir
    return ir


def space(x, mix=0.18, size=1.0, decay=1.6, damp=3500, predelay=0.012, seed=7, width=1.0):
    """Mono or stereo in, stereo out: the dry sound plus the mountain's air around it."""
    x = np.atleast_2d(x)
    if x.shape[0] == 1:
        x = np.vstack([x, x])
    ir = _ir(size, decay, damp, seed)
    n = x.shape[1]
    pd = n_of(predelay)
    wet = np.zeros((2, n + ir.shape[1] + pd))
    for ch in range(2):
        w = signal.fftconvolve(x[ch], ir[ch])
        wet[ch, pd:pd + len(w)] = w
    mid = (wet[0] + wet[1]) / 2
    side = (wet[0] - wet[1]) / 2 * width
    wet = np.vstack([mid + side, mid - side])
    out = wet * mix
    out[:, :n] += x * (1 - mix * 0.5)
    # (the tail is cut where it falls under -70 dB, with a fade, never mid-ring)
    env = np.max(np.abs(out), axis=0)
    thr = np.max(env) * 10 ** (-58 / 20)
    last = max(n, int(np.nonzero(env > thr)[0][-1]) + 1 if np.any(env > thr) else n)
    out = out[:, :last]
    return fade(out, 0.0005, min(0.08, last / SR * 0.3))


def pan(x, p):
    """Mono to stereo at p (-1 left, +1 right), equal power."""
    a = (p + 1) * np.pi / 4
    return np.vstack([x * np.cos(a), x * np.sin(a)])


def stereo(x):
    x = np.atleast_2d(x)
    return np.vstack([x, x]) if x.shape[0] == 1 else x


def mix(*parts):
    """Sum mono/stereo parts of any lengths, each (signal, offset_seconds) or a signal."""
    items = [(p, 0.0) if not isinstance(p, tuple) else p for p in parts]
    st = any(np.atleast_2d(p).shape[0] == 2 for p, _ in items)
    n = max(np.atleast_2d(p).shape[1] + n_of(o) for p, o in items)
    out = np.zeros((2 if st else 1, n))
    for p, o in items:
        p = np.atleast_2d(p)
        if st and p.shape[0] == 1:
            p = np.vstack([p, p])
        s = n_of(o)
        out[:, s:s + p.shape[1]] += p
    return out if st else out[0]


def sat(x, drive=1.5):
    """Gentle tape-like saturation: rounds peaks, adds a little body."""
    return np.tanh(x * drive) / np.tanh(drive)


def tame(x):
    """The house finishing EQ: nothing under 35 Hz, a little less 3-4.5 kHz bite, a soft top."""
    x = hp(x, 35, 2)
    x = peq(x, 3600, -2.5, 0.9)
    return shelf(x, 11000, -3.0, True)


def loop_seamless(x, xfade=2.0):
    """A loop with no seam: the sound's last xfade seconds are equal-power crossfaded into its start, so the end of
    the loop runs straight on into its beginning. The loop is xfade seconds shorter than x."""
    x = np.atleast_2d(x).copy()
    m = n_of(xfade)
    L = x.shape[1] - m
    y = x[:, :L].copy()
    k = np.linspace(0, 1, m)
    y[:, :m] = x[:, :m] * np.sin(0.5 * np.pi * k) + x[:, L:L + m] * np.cos(0.5 * np.pi * k)
    return y if y.shape[0] == 2 else y[0]
