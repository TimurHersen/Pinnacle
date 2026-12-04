"""The environment: looping beds (stereo, seamless) and sparse spot sounds, one character per map.

Beds sit far under everything (the ambience bus is the quietest layer). They are slow and wide, mostly below 2 kHz
where the soundtrack's leads are not, so they colour the air without competing. Spots (a bird, a hawk, ice) are
played at random, minutes apart, never in a pattern.
"""
import numpy as np
from dsp import (SR, n_of, white, pink, brown, lp, hp, bp, bp_sweep, lp_sweep, peq, shelf, env_ar, env_exp,
                 env_swell, fade, osc, glide, modal, burst, grains, space, mix, tame, smooth_rand, loop_seamless, pan,
                 bell)
from sounds_move import REG, flutter, stone_click

BED = 20.0  # (seconds in a bed's loop: long enough that nobody hears it come round)
XF = 3.0


def bed(name):
    def deco(fn):
        REG["amb_" + name] = dict(fn=fn, var=1, group="bed", weight=0, bed=True)
        return fn
    return deco


def spot(name, var):
    def deco(fn):
        # (each kind of spot is its own small file: a map fetches only the ones it uses)
        REG[name] = dict(fn=fn, var=var, group="s-" + name, weight=1)
        return fn
    return deco


def gusts(n, rng, rate=0.12, lo=0.35, hi=1.0, sharp=1.6):
    return smooth_rand(n, rate, rng, 0, 1) ** sharp * (hi - lo) + lo


def wind(n, rng, f_lo=180, f_hi=900, rate=0.12, lo=0.3, hi=1.0):
    """Wind: pink noise whose band and level both breathe with the gusts, a little different in each ear."""
    out = []
    g = gusts(n, rng, rate, lo, hi)
    for ch in range(2):
        x = pink(n, rng)
        # (band from the gust: a gentle gust is low and soft, a strong one higher and brighter)
        lo_b = lp(x, f_lo + (f_hi - f_lo) * 0.3)
        hi_b = bp(x, f_hi, 0.8)
        y = lo_b * g + hi_b * g ** 2 * 0.6
        out.append(y)
    return np.vstack(out)


def finish(x, lvl=1.0, dark=True):
    x = np.atleast_2d(x)
    x = hp(x, 30)
    # (outdoor air is darker than noise: the top rolled off, so the beds never haze over the music and effects)
    if dark:
        x = shelf(x, 3500, -7.0, True)
    x = loop_seamless(x, XF)
    return x * lvl


def chirp(rng, f0, f1, d, fm=0.0, fmf=0.0):
    n = n_of(d)
    f = glide(f0, f1, n)
    if fm:
        f = f * (1 + fm * np.sin(2 * np.pi * fmf * np.arange(n) / SR))
    return osc(f, n) * env_ar(n, d * 0.2, d * 0.8, 1.2)


def songbird(rng, far=0.5):
    """A short phrase of a small songbird: a few whistled chirps and a trill, rising and falling."""
    parts = []
    t = 0.0
    base = rng.uniform(2600, 3800)
    for k in range(rng.integers(3, 7)):
        kind = rng.integers(0, 3)
        if kind == 0:
            c = chirp(rng, base * rng.uniform(0.9, 1.3), base * rng.uniform(0.7, 1.1), rng.uniform(0.05, 0.12))
        elif kind == 1:
            c = chirp(rng, base, base * 1.3, 0.25, fm=0.06, fmf=rng.uniform(25, 40))
        else:
            c = mix(*[(chirp(rng, base * 1.2, base * 0.8, 0.03), j * 0.045) for j in range(rng.integers(3, 6))])
        parts.append((c * rng.uniform(0.6, 1.0), t))
        t += len(c) / SR + rng.uniform(0.03, 0.12)
    x = mix(*parts)
    x = lp(x, 9000 - 3000 * far)
    return x


# ---------- beds ----------
@bed("meadow")
def meadow(rng):
    n = n_of(BED + XF)
    w = wind(n, rng, 150, 700, 0.1, 0.3, 0.9) * 0.55
    # (leaves: high rustle that comes with the gusts)
    g = gusts(n, rng, 0.15, 0.1, 1.0, 2.0)
    leaves = np.vstack([bp(white(n, rng), 3800, 0.8) * g, bp(white(n, rng), 4200, 0.8) * g]) * 0.05
    # (a far stream: a steady low wash and a few tiny bubbles)
    st = np.vstack([bp(pink(n, rng), 900, 0.6), bp(pink(n, rng), 1000, 0.6)]) * 0.1
    bub = grains(n, rng, 260, 0.004, 0.012, 600, 1800, q=6, amp_lo=0.1, amp_hi=0.4) * 0.06
    return finish(mix(w, leaves, st, pan(bub, 0.4)))


@bed("dry")
def dry(rng):
    n = n_of(BED + XF)
    w = wind(n, rng, 200, 1100, 0.14, 0.25, 1.0) * 0.5
    g = gusts(n, rng, 0.18, 0.05, 1.0, 2.2)
    sand = np.vstack([bp(white(n, rng), 5200, 0.7) * g, bp(white(n, rng), 5600, 0.7) * g]) * 0.05
    return finish(mix(w, sand))


@bed("ice")
def ice(rng):
    n = n_of(BED + XF)
    w = wind(n, rng, 160, 800, 0.09, 0.25, 1.0) * 0.5
    # (the howl: narrow resonances wandering as the wind finds edges in the ice)
    howl = []
    for ch in range(2):
        f = smooth_rand(n, 0.08, rng, 420, 820)
        g = gusts(n, rng, 0.1, 0.0, 1.0, 2.5)
        x = pink(n, rng)
        y = np.zeros(n)
        B = 120
        e = np.linspace(0, n, B + 1).astype(int)
        from scipy import signal
        zi = None
        for k in range(B):
            a, b = e[k], e[k + 1]
            fc = f[(a + b) // 2]
            sos = signal.butter(2, [fc * 0.97 / (SR / 2), fc * 1.03 / (SR / 2)], btype="bandpass", output="sos")
            if zi is None:
                zi = np.zeros((sos.shape[0], 2))
            y[a:b], zi = signal.sosfilt(sos, x[a:b], zi=zi)
        howl.append(y * g * 2.2)
    howl = np.vstack(howl) * 0.5
    drift = np.vstack([hp(white(n, rng), 6000), hp(white(n, rng), 6000)]) * gusts(n, rng, 0.2, 0.0, 1.0, 2.0) * 0.012
    return finish(mix(w, howl, drift))


@bed("ember")
def ember(rng):
    n = n_of(BED + XF)
    rum = np.vstack([lp(brown(n, rng), 90), lp(brown(n, rng), 90)]) * smooth_rand(n, 0.07, rng, 0.4, 1.0) * 0.9
    w = wind(n, rng, 150, 600, 0.08, 0.2, 0.6) * 0.3
    crack = np.vstack([grains(n, rng, 70, 0.001, 0.004, 2500, 7000, amp_lo=0.1, amp_hi=0.6),
                       grains(n, rng, 70, 0.001, 0.004, 2500, 7000, amp_lo=0.1, amp_hi=0.6)]) * 0.05
    return finish(mix(rum, w, crack))


@bed("alpine")
def alpine(rng):
    n = n_of(BED + XF)
    w = wind(n, rng, 200, 1300, 0.16, 0.15, 1.0) * 0.6
    g = gusts(n, rng, 0.16, 0.0, 1.0, 3.0)
    whistle = np.vstack([bp(pink(n, rng), 1150, 6) * g, bp(pink(n, rng), 1350, 6) * g]) * 0.5
    return finish(mix(w, whistle))


@bed("night")
def night(rng):
    n = n_of(BED + XF)
    w = wind(n, rng, 120, 500, 0.08, 0.2, 0.6) * 0.3
    cr = np.zeros((2, n))
    for c in range(4):
        f = rng.uniform(3900, 4700)
        rate = rng.uniform(0.9, 1.6)
        p = rng.uniform(-0.8, 0.8)
        far = rng.uniform(0.3, 1.0)
        t = rng.uniform(0, 1)
        while t < BED + XF - 0.3:
            # (a chirp: a few quick pulses of one pure note)
            m = rng.integers(3, 5)
            for j in range(m):
                d = 0.018
                k = n_of(d)
                s = osc(f, k) * np.sin(np.pi * np.linspace(0, 1, k)) ** 2
                i = n_of(t + j * 0.032)
                if i + k < n:
                    cr[:, i:i + k] += pan(s, p) * far
            t += 1 / rate * rng.uniform(0.85, 1.15)
            if rng.random() < 0.08:
                t += rng.uniform(1.5, 4)  # (and now and then a pause)
    cr = lp(cr, 6000) * 0.07
    return finish(mix(w, cr))


@bed("nightcold")
def nightcold(rng):
    n = n_of(BED + XF)
    w = wind(n, rng, 150, 700, 0.1, 0.25, 1.0) * 0.5
    g = gusts(n, rng, 0.12, 0.0, 1.0, 2.5)
    fl = np.vstack([flutter(rng, BED + XF, (8, 16), 900, 0.9), flutter(rng, BED + XF, (8, 16), 1000, 0.9)])
    return finish(mix(w, fl * g * 0.18))


@bed("rain")
def rain(rng):
    n = n_of(BED + XF)
    wash = np.vstack([bp(pink(n, rng), 2200, 0.5), bp(pink(n, rng), 2400, 0.5)]) * 0.25
    drops = np.vstack([grains(n, rng, 2500, 0.001, 0.005, 1500, 8000, amp_lo=0.05, amp_hi=0.5, q=2),
                       grains(n, rng, 2500, 0.001, 0.005, 1500, 8000, amp_lo=0.05, amp_hi=0.5, q=2)]) * 0.25
    w = wind(n, rng, 200, 900, 0.15, 0.3, 1.0) * 0.5
    return finish(mix(lp(wash, 5000), drops, w), dark=False)


@bed("title")
def title(rng):
    n = n_of(BED + XF)
    w = wind(n, rng, 160, 650, 0.07, 0.2, 0.8) * 0.5
    g = gusts(n, rng, 0.08, 0.0, 1.0, 3.0)
    far = np.vstack([bp(pink(n, rng), 950, 8) * g, bp(pink(n, rng), 1050, 8) * g]) * 0.25
    return finish(mix(w, far))


# ---------- spots ----------
@spot("bird", 4)
def bird(rng):
    return space(songbird(rng, rng.uniform(0.2, 0.8)) * 0.6, 0.35, size=1.5, decay=2.0)


@spot("coo", 2)
def coo(rng):
    # (a cuckoo-like call across a valley: two soft hoots falling a third, sometimes three)
    f = rng.uniform(620, 700)
    hoot = lambda ff, d: lp(osc(glide(ff * 1.02, ff, n_of(d)), n_of(d)) * env_ar(n_of(d), 0.04, d, 1.5), 1800)
    x = mix((hoot(f, 0.22), 0), (hoot(f * 0.81, 0.32), 0.3))
    if rng.random() < 0.4:
        x = mix(x, (hoot(f * 0.81, 0.3), 0.75))
    return space(x * 0.5, 0.45, size=1.8, decay=2.4)


@spot("hawk", 2)
def hawk(rng):
    d = rng.uniform(1.0, 1.4)
    n = n_of(d)
    f = glide(rng.uniform(2700, 3100), rng.uniform(1700, 2000), n)
    v = sum(osc(f * h, n) / h ** 1.5 for h in (1, 2, 3))
    v = v * (1 + 0.3 * white(n, rng) * 0.3)
    v = v * env_ar(n, 0.06, d, 1.2)
    return space(lp(v, 5000) * 0.35, 0.5, size=2.0, decay=2.8)


@spot("icecreak", 2)
def icecreak(rng):
    d = rng.uniform(0.6, 1.1)
    n = n_of(d)
    rate = glide(rng.uniform(25, 40), rng.uniform(12, 20), n)
    ph = np.cumsum(rate) / SR
    p = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * rng.uniform(0.4, 1, n)
    body = bp(p, rng.uniform(140, 220), 5) * 4 + bp(p, rng.uniform(500, 700), 6) * 2
    x = body * env_swell(n, 0.5)
    crack = stone_click(rng, f=rng.uniform(900, 1400)) * 0.4
    return space(lp(mix(x, (crack, d * 0.8)), 3000) * 0.6, 0.45, size=1.8, decay=2.4)


@spot("rumble", 2)
def rumble(rng):
    d = 3.0
    n = n_of(d)
    x = lp(brown(n, rng), 120) * env_swell(n, 0.3, 1.5, 2.0)
    return space(x * 0.9, 0.3, size=1.8, decay=2.5)


@spot("shimmer", 2)
def shimmer(rng):
    notes = [1174.66, 1318.5, 1760.0, 2349.3, 2637.0]
    x = mix(*[(lp(bell(f, 2.2, rng, bright=0.3), 6000) * 0.12, k * rng.uniform(0.15, 0.4))
              for k, f in enumerate(rng.permutation(notes)[:3])])
    return space(x, 0.55, size=2.0, decay=3.0)


@spot("gust", 2)
def gust(rng):
    d = rng.uniform(2.5, 3.5)
    n = n_of(d)
    l = bp_sweep(pink(n, rng), 300, 1100, 0.8) * env_swell(n, rng.uniform(0.35, 0.6), 1.8, 1.8)
    r = bp_sweep(pink(n, rng), 320, 1000, 0.8) * env_swell(n, rng.uniform(0.35, 0.6), 1.8, 1.8)
    return np.vstack([l, r]) * 0.5
