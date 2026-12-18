"""Movement on the rock, the rope and its gear, and camp work: the physical sounds of climbing.

Each recipe takes a seeded random generator (a variation is another seed) and returns mono or stereo samples.
They are small and dry by design: the wall's sounds repeat hundreds of times a climb, so each is quiet, short and
never quite the same; `space` gives every one the same bit of mountain air.
"""
import numpy as np
from dsp import (SR, n_of, white, pink, brown, lp, hp, bp, bp_sweep, lp_sweep, peq, env_ar, env_exp, env_swell,
                 fade, osc, glide, modal, burst, grains, space, mix, sat, tame, smooth_rand, pan, tail)

REG = {}


def snd(kind, var=1, group="move", weight=1, pitched=False):
    def deco(fn):
        REG[kind] = dict(fn=fn, var=var, group=group, weight=weight, pitched=pitched)
        return fn
    return deco


def stone_click(rng, n=None, f=None):
    """One small stone knocking rock: a hard, high, short modal click."""
    n = n or n_of(0.05)
    f = f or rng.uniform(1400, 3800)
    return modal([f, f * 1.73, f * 2.61], [0.012, 0.008, 0.005], [1, 0.5, 0.3], n, rng, 0.0003) + 0.4 * burst(
        n, rng, 0.003, 2000, 9000)


def metal_clink(rng, f=None, n=None, ring=0.12):
    """Aluminium gear (a carabiner, a hook): bright inharmonic partials with a short ring."""
    n = n or n_of(ring * 3)
    f = f or rng.uniform(1900, 2600)
    rs = [1.0, 1.62, 2.69, 3.81, 5.17]
    x = modal([f * r for r in rs], [ring, ring * 0.6, ring * 0.4, ring * 0.25, ring * 0.15],
              [1, 0.45, 0.25, 0.1, 0.05], n, rng, 0.0004) + 0.4 * burst(n, rng, 0.002, 3000, 9000)
    return lp(x, 8000)


def ks_string(f, d, rng, damp=0.996, bright=0.5):
    """A plucked or snapped cord (Karplus-Strong): the rope's thrum when it comes taut."""
    n = n_of(d)
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p) * (1 - bright) + white(p, rng) * bright
    buf = lp(buf, 1500 + 4000 * bright, 1)
    out = np.zeros(n)
    for i in range(n):
        j = i % p
        nxt = buf[(i + 1) % p]
        out[i] = buf[j]
        buf[j] = damp * 0.5 * (buf[j] + nxt)
    return out


def thump(rng, f=80, d=0.09, n=None):
    n = n or n_of(d * 5)
    return tail(osc(glide(f * 1.6, f, n), n) * env_exp(n, 0.002, d))


def breath(rng, d, f1=650, f2=1150, f3=2500, a=0.03, peak=0.25):
    """An exhaled effort through an open mouth: noise in three formants, a quick swell and a sigh out."""
    n = n_of(d)
    x = pink(n, rng)
    v = 0.6 * bp(x, f1, 3) + 0.45 * bp(x, f2, 3.5) + 0.25 * bp(x, f3, 4) + 0.15 * hp(x, 3000)
    return v * env_swell(n, peak, 1.2, 2.2) * env_ar(n, a, d, 1.0)


# ---------- the wall ----------
@snd("grab", var=6, weight=1)
def grab(rng):
    n = n_of(0.16)
    slap = burst(n, rng, rng.uniform(0.006, 0.01), 300, rng.uniform(2200, 3400))
    body = thump(rng, rng.uniform(150, 230), 0.018, n) * 0.5
    grit = grains(n, rng, rng.integers(2, 6), 0.002, 0.006, 2500, 7000, 0.004, 0.05, 0.1, 0.35)
    dust = hp(white(n, rng), 5000) * env_exp(n, 0.004, 0.025) * 0.05
    return space(tame(slap + body + grit + dust), 0.08, decay=0.55)


@snd("scuff", var=5, weight=1)
def scuff(rng):
    d = rng.uniform(0.08, 0.13)
    n = n_of(d + 0.05)
    x = white(n, rng)
    f0 = rng.uniform(700, 1100)
    smear = bp_sweep(x, f0, f0 * rng.uniform(0.55, 0.8), 1.4) * env_ar(n, 0.012, d, 1.6)
    grit = grains(n, rng, rng.integers(3, 8), 0.002, 0.005, 1800, 6000, 0.0, d, 0.1, 0.4)
    return space(tame(smear + grit * 0.6), 0.07, decay=0.55)


@snd("step", var=5, weight=1)
def step(rng):
    n = n_of(0.22)
    heel = thump(rng, rng.uniform(70, 100), 0.03, n) * 0.9
    swish = bp(white(n, rng), rng.uniform(2500, 4200), 1.2) * env_ar(n, 0.01, 0.1, 2.0) * 0.35
    grit = grains(n, rng, rng.integers(4, 10), 0.002, 0.006, 1200, 5000, 0.005, 0.09, 0.15, 0.5)
    return space(tame(heel + swish + grit * 0.6), 0.07, decay=0.55)


@snd("stepsnow", var=5, weight=1)
def stepsnow(rng):
    d = rng.uniform(0.14, 0.2)
    n = n_of(d + 0.08)
    crunch = grains(n, rng, rng.integers(45, 80), 0.002, 0.008, 900, 6000, 0.0, d, 0.15, 0.6, q=1.2)
    crunch *= env_swell(n, 0.25, 1.0, 1.8)
    pack = thump(rng, rng.uniform(85, 115), 0.03, n) * 0.6
    return space(tame(crunch * 0.8 + pack), 0.07, decay=0.55)


@snd("mantle", var=3, weight=2)
def mantle(rng):
    n = n_of(0.75)
    eff = breath(rng, 0.42, rng.uniform(560, 700), rng.uniform(1050, 1250)) * 0.55
    clothes = bp_sweep(white(n_of(0.32), rng), 1900, 950, 1.3) * env_swell(n_of(0.32), 0.3) * 0.35
    boots = bp_sweep(white(n_of(0.22), rng), 800, 450, 1.0) * env_swell(n_of(0.22), 0.4) * 0.4
    knee = thump(rng, 105, 0.03) * 0.7
    grit = grains(n_of(0.3), rng, 8, 0.002, 0.006, 1500, 5000, 0, 0.3, 0.1, 0.4)
    return space(tame(mix((eff, 0.0), (clothes, 0.16), (boots, 0.2), (grit, 0.2), (knee, 0.42))), 0.1, decay=1.0)


@snd("hup", var=3, weight=2)
def hup(rng):
    n = n_of(0.32)
    air = breath(rng, 0.32, rng.uniform(600, 720), rng.uniform(1100, 1300), 2400, 0.015, 0.12)
    # (a little voice under the breath: a low glottal buzz through the same mouth, kept well down)
    f0 = rng.uniform(115, 150)
    v = osc(glide(f0 * 1.08, f0 * 0.92, n), n, "saw")
    v = bp(v, 650, 2.5) + 0.6 * bp(v, 1150, 3)
    v = v * env_ar(n, 0.02, 0.2, 2.0) * 0.12
    return space(tame(air * 0.8 + v), 0.1, decay=1.0)


@snd("chalk", var=4, weight=1)
def chalk(rng):
    n = n_of(0.34)
    rustle = bp(white(n, rng), rng.uniform(2800, 4200), 1.1) * env_swell(n, 0.3, 1.5, 2.0) * 0.35
    puff = lp(white(n, rng), rng.uniform(700, 1000), 2) * env_exp(n, 0.006, 0.05) * 0.9
    pat = thump(rng, rng.uniform(160, 210), 0.02) * 0.35
    return space(tame(mix((rustle, 0), (puff, 0.18), (pat, 0.18))), 0.08, decay=0.55)


@snd("thud", var=4, weight=2)
def thud(rng):
    n = n_of(0.4)
    body = thump(rng, rng.uniform(58, 75), 0.07, n)
    knock = modal([rng.uniform(180, 240), rng.uniform(420, 520)], [0.03, 0.015], [0.5, 0.25], n, rng)
    grit = grains(n, rng, 12, 0.002, 0.007, 1200, 5000, 0.005, 0.15, 0.1, 0.45)
    gear = metal_clink(rng, rng.uniform(2200, 2900), ring=0.05) * 0.05
    return space(tame(mix(body + knock + grit * 0.5, (gear, 0.03))), 0.1, decay=1.1)


@snd("pebbles", var=4, weight=2)
def pebbles(rng):
    d = 1.3
    n = n_of(d)
    out = np.zeros(n)
    for s in range(rng.integers(5, 9)):
        t = rng.uniform(0, 0.15)
        gap = rng.uniform(0.07, 0.13)
        f = rng.uniform(1300, 3600)
        a = rng.uniform(0.4, 1.0)
        while t < d - 0.06 and a > 0.05:
            c = stone_click(rng, f=f * rng.uniform(0.92, 1.08))
            i = n_of(t)
            m = min(len(c), n - i)
            out[i:i + m] += a * c[:m]
            t += gap
            gap *= rng.uniform(0.75, 0.95)
            a *= 0.72
    # (the stones go away down the face: the far end of the sound is darker)
    out = lp_sweep(out, 9000, 2500)
    dust = bp(white(n, rng), 1800, 0.7) * env_ar(n, 0.05, d, 2.5) * 0.04
    return space(tame(out + dust), 0.2, decay=1.6)


# ---------- the rope and its gear ----------
@snd("clip", var=4, group="rope", weight=2)
def clip(rng):
    n = n_of(0.35)
    f = rng.uniform(2000, 2500)
    open_ = metal_clink(rng, f * 1.08, ring=0.04) * 0.4
    snap = mix(metal_clink(rng, f, ring=0.075), burst(n_of(0.35), rng, 0.0015, 1500, 9000) * 0.7)
    return space(tame(mix((open_, 0.0), (snap, rng.uniform(0.05, 0.07)))), 0.1, decay=1.0)


@snd("creak", var=4, group="rope", weight=1)
def creak(rng):
    d = rng.uniform(0.22, 0.32)
    n = n_of(d)
    # (stick-slip: the rope jumps through the carabiner in tiny catches, a pulse train that slows as it loads)
    rate = glide(rng.uniform(70, 95), rng.uniform(35, 50), n)
    ph = np.cumsum(rate) / SR
    pulses = (np.diff(np.floor(ph), prepend=0) > 0).astype(float)
    pulses *= rng.uniform(0.6, 1.0, n)
    body = bp(pulses, rng.uniform(280, 360), 4) + 0.6 * bp(pulses, rng.uniform(800, 1000), 5) + 0.2 * bp(
        pulses, 2100, 6)
    return space(tame(body * env_swell(n, 0.35, 1.2, 1.6) * 3), 0.08, decay=0.9)


@snd("catch", var=3, group="rope", weight=3)
def catch(rng):
    d = 0.7
    n = n_of(d)
    thrum = ks_string(rng.uniform(72, 88), d, rng, 0.997, 0.6) * env_ar(n, 0.002, d, 1.5)
    thrum = lp(thrum, 1800)
    hit = thump(rng, 62, 0.06, n) * 0.8
    gear = metal_clink(rng, rng.uniform(2100, 2600), ring=0.08) * 0.25
    cr = creak(rng) * 0.4
    return space(tame(sat(mix(thrum * 0.8 + hit, (gear, 0.02), (cr, 0.05)), 1.3)), 0.16, decay=1.4)


@snd("jerk", var=2, group="rope", weight=4)
def jerk(rng):
    # the rope jerk: deliberately strong (worklog: it stays strong). A shock-loaded rope snapping tight: a crack, a
    # deep thrum with its pitch dropping, the whole rack of gear rattling, grit off the wall, and the rock walls'
    # slap of an echo.
    d = 1.2
    n = n_of(d)
    crack = burst(n, rng, 0.006, 200, 7000) * 1.0 + thump(rng, 48, 0.09, n) * 1.2
    th = ks_string(rng.uniform(54, 62), d, rng, 0.998, 0.8)
    th = lp(th, 1400) * env_ar(n, 0.002, d, 1.3) * 1.1
    rattle = np.zeros(n)
    for k in range(9):
        c = metal_clink(rng, rng.uniform(1800, 3100), ring=0.06)
        i = n_of(0.01 + k * rng.uniform(0.025, 0.04))
        m = min(len(c), n - i)
        rattle[i:i + m] += c[:m] * rng.uniform(0.15, 0.35) * (0.85 ** k)
    grit = grains(n, rng, 25, 0.002, 0.007, 1200, 5000, 0.02, 0.5, 0.1, 0.4) * 0.4
    dry = sat(crack + th + rattle * 0.5 + grit, 1.6)
    echo = np.zeros(n + n_of(0.2))
    echo[n_of(0.17):n_of(0.17) + n] += lp(dry, 2000) * 0.18
    return space(tame(mix(dry, echo)), 0.18, size=1.3, decay=1.8)


@snd("woosh", var=3, group="rope", weight=3)
def woosh(rng):
    d = rng.uniform(0.9, 1.05)
    n = n_of(d)
    x = pink(n, rng)
    rush = bp_sweep(x, rng.uniform(350, 450), rng.uniform(1500, 1900), 1.1) * env_swell(n, 0.5, 1.8, 2.2)
    low = lp(brown(n, rng), 220) * env_swell(n, 0.45, 2.0, 2.0) * 0.6
    flap = bp(white(n, rng), 1200, 2) * (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(14, 20) * np.arange(n) / SR))
    flap *= env_swell(n, 0.5, 2.5, 2.0) * 0.12
    l = rush + low + flap
    r = bp_sweep(pink(n, rng), 420, 1700, 1.1) * env_swell(n, 0.5, 1.8, 2.2) + low + flap
    return space(tame(np.vstack([l, r])), 0.12, decay=1.2)


@snd("fallsting", var=2, group="rope", weight=3)
def fallsting(rng):
    # tension, not comedy: a close cluster swells in and then sinks with the climber, its filter closing
    d = 1.1
    n = n_of(d)
    t = np.arange(n) / SR
    base = rng.choice([61.7, 65.4])  # (B1 / C2: under the climb's B minor)
    bend = np.where(t < 0.22, 1.0, 2 ** (-(t - 0.22) / 0.9 * 7 / 12))
    out = np.zeros(n)
    for r, a in [(4, 0.5), (4 * 1.0595, 0.35), (6 * 0.9439, 0.3), (8, 0.25), (2, 0.5)]:
        out += a * osc(base * r * bend * (1 + rng.uniform(-0.003, 0.003)), n, "saw", rng.uniform(0, 6))
    out = lp_sweep(out, 3200, 300) * env_swell(n, 0.2, 1.6, 1.4)
    air = bp_sweep(pink(n, rng), 2400, 500, 1.2) * env_swell(n, 0.18, 1.2, 1.5) * 0.4
    return space(tame(out * 0.35 + air), 0.25, decay=1.8)


@snd("restock", var=2, group="rope", weight=2)
def restock(rng):
    n = n_of(0.6)
    out = np.zeros(n)
    for k in range(7):
        c = metal_clink(rng, rng.uniform(1900, 3000), ring=0.09)
        i = n_of(rng.uniform(0, 0.28))
        m = min(len(c), n - i)
        out[i:i + m] += c[:m] * rng.uniform(0.2, 0.5)
    from sounds_ui import bell_note
    tone = mix((bell_note(rng, 587.3, 0.9) * 0.35, 0.18), (bell_note(rng, 880, 1.0) * 0.3, 0.3))
    return space(tame(mix(out * 0.7, tone)), 0.18, decay=1.4)


# ---------- camp ----------
@snd("hammer", var=4, group="camp", weight=2)
def hammer(rng):
    n = n_of(0.5)
    w = rng.uniform(330, 420)
    wood = modal([w, w * 2.4, w * 3.9], [0.03, 0.015, 0.008], [1, 0.4, 0.2], n, rng, 0.0005)
    peg = modal([rng.uniform(1900, 2300) * r for r in (1, 1.7, 2.9)], [0.12, 0.07, 0.04], [0.3, 0.2, 0.1], n, rng)
    ground = thump(rng, 95, 0.03, n) * 0.6
    return space(tame(wood + peg + ground + burst(n, rng, 0.002, 800, 6000) * 0.4), 0.12, decay=1.2)


def flutter(rng, d, rate=(14, 24), f=1400, q=1.2):
    """Canvas or a flag flapping: band noise beaten by a wandering flap rate."""
    n = n_of(d)
    r = smooth_rand(n, 2.0, rng, *rate)
    ph = np.cumsum(r) / SR
    am = np.abs(np.sin(np.pi * ph)) ** 3
    return bp(white(n, rng), f, q) * am


@snd("tentup", var=2, group="camp", weight=2)
def tentup(rng):
    n = n_of(0.6)
    whump = lp(white(n, rng), 600) * env_ar(n, 0.04, 0.4, 2.0)
    fl = flutter(rng, 0.6, (16, 22), 1300) * env_ar(n, 0.02, 0.5, 2.0) * 0.35
    return space(tame(whump + fl + thump(rng, 90, 0.05, n) * 0.5), 0.12, decay=1.2)


@snd("zip", var=2, group="camp", weight=2)
def zip_(rng):
    d = rng.uniform(0.55, 0.7)
    n = n_of(d)
    # (each tooth a click; the pull speeds up then eases off, and the pitch of the slider rises as it goes)
    sp = env_swell(n, 0.4, 1.0, 1.0) * rng.uniform(140, 190) + 30
    ph = np.cumsum(sp) / SR
    clicks = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * rng.uniform(0.5, 1, n)
    body = bp_sweep(clicks, 2200, 3600, 2.0) * 6 + bp_sweep(white(n, rng), 2600, 4200, 2.5) * 0.08
    return space(tame(body * env_ar(n, 0.03, d, 0.6)), 0.08, decay=1.0)


@snd("fabric", var=2, group="camp", weight=1)
def fabric(rng):
    d = 0.7
    n = n_of(d)
    return space(tame(flutter(rng, d, (10, 18), 1100, 0.9) * env_swell(n, 0.3) * 0.8), 0.1, decay=1.0)


@snd("pack", var=2, group="camp", weight=1)
def pack(rng):
    n = n_of(0.5)
    body = thump(rng, 75, 0.06, n)
    rust = bp(white(n, rng), 2600, 1.0) * env_ar(n, 0.01, 0.25, 2) * 0.3
    buckle = metal_clink(rng, 3200, ring=0.04) * 0.12
    return space(tame(mix(body + rust, (buckle, 0.06))), 0.1, decay=1.0)


@snd("tentpole", var=2, group="camp", weight=1)
def tentpole(rng):
    n = n_of(0.5)
    slide = bp_sweep(white(n_of(0.18), rng), 1500, 2600, 2) * env_swell(n_of(0.18), 0.6) * 0.25
    tube = lambda: modal([rng.uniform(850, 1000), 2400, 4100], [0.05, 0.03, 0.02], [1, 0.5, 0.2], n_of(0.3), rng)
    return space(tame(mix(slide, (tube() * 0.6, 0.18), (tube() * 0.4, 0.27))), 0.1, decay=1.0)


@snd("stove", var=1, group="camp", weight=1)
def stove(rng):
    d = 1.6
    n = n_of(d)
    flint = mix(burst(n_of(0.1), rng, 0.003, 2000, 9000) * 0.6, (burst(n_of(0.1), rng, 0.003, 2000, 9000) * 0.5, 0.12))
    whoomph = lp_sweep(white(n, rng), 300, 1400) * env_ar(n, 0.08, 0.5, 2.0) * 0.8
    hiss = bp(white(n, rng), 1800, 0.8) * env_ar(n, 0.3, d, 1.0) * 0.12
    return space(tame(mix(flint, (whoomph + hiss, 0.22))), 0.1, decay=1.0)
