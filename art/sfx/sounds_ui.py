"""The interface, the questions and the big moments.

Pitched sounds stay on D and A (with F# for a bright third): those notes sit inside the key of every piece in the
soundtrack (B minor, D minor/major, G major, E minor, F# minor), so a right answer or a camp never clashes with the
music underneath. The interface is wood and felt, with soft bells for anything that means "good"; nothing buzzes.
"""
import numpy as np
from dsp import (SR, n_of, white, pink, brown, lp, hp, bp, bp_sweep, lp_sweep, peq, shelf, env_ar, env_exp,
                 env_swell, fade, osc, glide, modal, burst, grains, space, mix, sat, tame, pad, bell, smooth_rand, tail)
from sounds_move import snd, metal_clink, thump, flutter, stone_click, ks_string

D3, A3, D4, Fs4, A4, D5, Fs5, A5, D6, Fs6, A6 = 146.83, 220.0, 293.66, 369.99, 440.0, 587.33, 739.99, 880.0, \
    1174.66, 1479.98, 1760.0
B2, Fs3 = 123.47, 185.0


def bell_note(rng, f, d=1.0, bright=0.6):
    """A soft mallet bell (the soundtrack's bell colour): a gentle attack, no clang."""
    x = bell(f, d, rng, bright=bright)
    return lp(x, min(9000, f * 7)) * 0.6


def wood(rng, f, d=0.06, n=None, hard=0.5):
    """A small wooden tap (a block, a button): quick, round partials and a soft contact."""
    n = n or n_of(max(0.12, d * 5))
    x = modal([f, f * 2.57, f * 4.1], [d, d * 0.45, d * 0.25], [1, 0.35 * hard, 0.15 * hard], n, rng, 0.0008)
    return x + burst(n, rng, 0.0012, 400, 3000 + 4000 * hard) * 0.25 * hard


def marimba(rng, f, d=0.5):
    n = n_of(d * 2)
    x = modal([f, f * 3.93, f * 9.2], [d * 0.6, d * 0.15, d * 0.05], [1, 0.22, 0.06], n, rng, 0.003)
    return lp(x, 2500)


# ---------- interface ----------
@snd("pop", var=3, group="ui", weight=1)
def pop(rng):
    return space(tame(wood(rng, rng.uniform(820, 960), 0.03)), 0.06, decay=0.8)


@snd("nav", var=3, group="ui", weight=1)
def nav(rng):
    return space(tame(wood(rng, rng.uniform(1250, 1450), 0.018, hard=0.3) * 0.7), 0.06, decay=0.8)


@snd("back", var=1, group="ui", weight=1)
def back(rng):
    return space(tame(mix(wood(rng, 640, 0.03), (wood(rng, 520, 0.03) * 0.6, 0.06))), 0.06, decay=0.8)


@snd("confirm", var=1, group="ui", weight=2)
def confirm(rng):
    tap = wood(rng, 880, 0.03)
    tone = mix((bell_note(rng, A4, 0.6) * 0.5, 0.02), (bell_note(rng, D5, 0.8) * 0.55, 0.09))
    return space(tame(mix(tap, tone)), 0.14, decay=1.3)


@snd("toggleon", var=1, group="ui", weight=1)
def toggleon(rng):
    return space(tame(mix(wood(rng, 1500, 0.012, hard=0.8) * 0.5, (wood(rng, 1900, 0.015, hard=0.8) * 0.6, 0.035))),
                 0.05, decay=0.7)


@snd("toggleoff", var=1, group="ui", weight=1)
def toggleoff(rng):
    return space(tame(mix(wood(rng, 1500, 0.012, hard=0.8) * 0.5, (wood(rng, 1150, 0.015, hard=0.8) * 0.6, 0.035))),
                 0.05, decay=0.7)


@snd("page", var=2, group="ui", weight=1)
def page(rng):
    n = n_of(0.32)
    slide = bp_sweep(pink(n, rng), rng.uniform(3200, 3800), 1400, 1.0) * env_swell(n, 0.35, 1.5, 1.8)
    air = lp(pink(n, rng), 500) * env_swell(n, 0.4) * 0.5
    return space(tame(slide * 0.6 + air), 0.1, decay=1.0)


@snd("pin", var=2, group="ui", weight=1)
def pin(rng):
    return space(tame(mix(wood(rng, rng.uniform(700, 780), 0.035), (bell_note(rng, D6, 0.7) * 0.18, 0.03))), 0.12,
                 decay=1.2)


# the level map's trail lighting up to a stop, one circle at a time (owner, 2026-12-18: "tick, tick, tick"): a small
# bright wooden tick with a short bell under it, each variation a step higher on D major's pentatonic notes, so a run
# of circles climbs as it goes; short enough for ten a second
DOT_NOTES = [D5, 659.26, Fs5, A5, 987.77, D6, 1318.51, Fs6]


@snd("dot", var=8, group="ui", weight=1, pitched=True)
def dot(rng, k=0):
    f = DOT_NOTES[k]
    tk = lp(wood(rng, 2100, 0.01, hard=0.6), 7000) * 0.45
    tone = osc(f, n_of(0.14)) * env_exp(n_of(0.14), 0.002, 0.035) * 0.3
    ring = osc(f * 2, n_of(0.1)) * env_exp(n_of(0.1), 0.002, 0.02) * 0.08
    return space(tame(mix(tk, tone, ring)), 0.05, decay=0.6)


@snd("word", var=2, group="ui", weight=1)
def word(rng):
    n = n_of(0.2)
    puff = bp_sweep(white(n, rng), 1200, 3000, 1.0) * env_swell(n, 0.4) * 0.3
    return space(tame(mix(puff, (wood(rng, 1600, 0.015, hard=0.3) * 0.4, 0.07))), 0.08, decay=0.9)


# ---------- the question ----------
@snd("count", var=3, group="quiz", weight=1)
def count(rng):
    return space(tame(wood(rng, rng.uniform(1050, 1150), 0.02, hard=0.6) * 0.8), 0.06, decay=0.8)


# the last five seconds: a firmer tick, one step higher each second (variation k is k steps up, D5 to A5)
TICK_NOTES = [D5, 659.26, Fs5, 783.99, A5]


@snd("tick", var=5, group="quiz", weight=2)
def tick(rng, k=0):
    f = TICK_NOTES[k]
    tk = lp(wood(rng, 1800, 0.012, hard=0.5), 6000) * 0.5
    tone = osc(f, n_of(0.25)) * env_exp(n_of(0.25), 0.002, 0.05) * 0.35
    return space(tame(mix(tk, tone, (thump(rng, 160, 0.015) * 0.3, 0))), 0.06, decay=0.8)


@snd("qcard", var=2, group="quiz", weight=1)
def qcard(rng):
    n = n_of(0.3)
    slide = bp_sweep(pink(n, rng), 1400, 3600, 1.1) * env_swell(n, 0.55, 1.4, 2.0) * 0.5
    return space(tame(mix(slide, (bell_note(rng, A5, 0.8) * 0.12, 0.16))), 0.14, decay=1.4)


@snd("pick", var=4, group="quiz", weight=1)
def pick(rng):
    f = rng.uniform(520, 640)
    n = n_of(0.2)
    felt = modal([f, f * 2.3, f * 3.6], [0.035, 0.015, 0.008], [1, 0.25, 0.08], n, rng, 0.003)
    return space(tame(lp(felt + burst(n, rng, 0.002, 300, 2000) * 0.15, 2600)), 0.06, decay=0.8)


@snd("lock", var=2, group="quiz", weight=2)
def lock(rng):
    latch = mix(wood(rng, 1100, 0.012, hard=0.6) * 0.5, (metal_clink(rng, 2600, ring=0.04) * 0.1, 0.03))
    n = n_of(0.6)
    tone = tail((osc(D4, n, "tri") * 0.5 + osc(A4, n) * 0.3) * env_exp(n, 0.006, 0.16))
    return space(tame(mix(latch, (lp(tone, 2000) * 0.45, 0.03))), 0.1, decay=1.0)


@snd("partner", var=1, group="quiz", weight=1)
def partner(rng):
    return space(tame(mix(bell_note(rng, Fs5, 0.6) * 0.3, (bell_note(rng, A5, 0.8) * 0.3, 0.1))), 0.16, decay=1.3)


@snd("timeup", var=1, group="quiz", weight=2)
def timeup(rng):
    d = 1.6
    n = n_of(d)
    gong = bell(D3, d, rng, bright=0.4, inharm=(1.0, 2.02, 2.93, 4.11, 5.3))
    gong = lp(gong, 1500) * 0.6
    air = bp_sweep(pink(n, rng), 1600, 400, 1.0) * env_swell(n, 0.15, 1.2, 2.0) * 0.15
    return space(tame(gong + air), 0.2, decay=1.8)


@snd("hint", var=2, group="quiz", weight=2)
def hint(rng):
    from sounds_move import chalk
    puff = chalk(rng)
    sh = mix(*[(bell_note(rng, f, 0.9, 0.4) * 0.16, 0.08 + k * 0.06) for k, f in enumerate([D6, Fs6, A6])])
    return space(tame(mix(puff, sh)), 0.12, decay=1.6)


@snd("right", var=3, group="quiz", weight=3)
def right(rng):
    d = 1.4
    a = bell_note(rng, D5, 1.1, 0.7) * 0.55
    b = bell_note(rng, A5, 1.3, 0.7) * 0.6
    bloom = pad([D4, A4], d, rng, attack=0.08, release=1.0, bright=0.35) * 0.35
    spark = bell_note(rng, D6 * 2, 0.5, 0.3) * 0.06
    return space(tame(mix(a, (b, rng.uniform(0.085, 0.1)), (bloom, 0.02), (spark, 0.12))), 0.2, decay=1.8)


@snd("wrong", var=3, group="quiz", weight=3)
def wrong(rng):
    # disappointment without a buzzer: two muted marimba notes falling a third (F#3 to D3), on a dull knock
    a = marimba(rng, Fs3, 0.45) * 0.7
    b = marimba(rng, D3, 0.6) * 0.8
    knock = mix(thump(rng, 110, 0.05) * 0.4, wood(rng, 240, 0.03, hard=0.2) * 0.3)
    low = lp(pad([D3 / 2, A3 / 2], 0.9, rng, attack=0.05, release=0.7, bright=0.1), 400) * 0.35
    return space(tame(mix(knock, a, (b, rng.uniform(0.15, 0.18)), (low, 0.15))), 0.16, decay=1.5)


# ---------- moments ----------
@snd("camp", var=1, group="moment", weight=4)
def camp(rng):
    d = 3.2
    p = pad([D3, A3, D4, Fs4], d, rng, attack=0.35, release=2.0, bright=0.4) * 0.6
    bells = mix((bell_note(rng, D5, 1.6) * 0.4, 0.12), (bell_note(rng, A5, 1.8) * 0.35, 0.42),
                (bell_note(rng, Fs5, 1.6) * 0.18, 0.72))
    n = n_of(d)
    wind = lp_sweep(pink(n, rng), 1200, 300) * env_swell(n, 0.1, 1.0, 1.5) * 0.12
    return space(tame(mix(p, bells, wind)), 0.25, size=1.4, decay=2.6)


@snd("summit", var=1, group="moment", weight=5)
def summit(rng):
    # the biggest moment: a rush of air up to the top, then a bright D-major bloom (bells, a choir-like pad, a low
    # boom), a gust and the flag snapping in it
    d = 5.5
    n = n_of(d)
    peak = 0.32
    rise = bp_sweep(pink(n_of(peak + 0.05), rng), 500, 5000, 0.9) * env_swell(n_of(peak + 0.05), 0.92, 2.5, 0.5)
    boom = osc(glide(70, 42, n_of(1.5)), n_of(1.5)) * env_exp(n_of(1.5), 0.005, 0.35) * 0.9
    choir = np.zeros(n_of(4.8))
    for f in [D3, A3, D4, Fs4, A4, D5]:
        v = pad([f], 4.8, rng, attack=0.1, release=3.0, bright=0.6, voices=4, spread=0.008)
        choir += bp(v, 700, 1.0) * 1.4 + bp(v, 1150, 1.6) * 0.9 + bp(v, 2600, 3.0) * 0.3
    bells = mix(*[(bell_note(rng, f, 2.4, 0.8) * 0.42, k * 0.1) for k, f in enumerate([D5, Fs5, A5, D6])])
    gust = bp_sweep(pink(n_of(2.6), rng), 400, 900, 0.8) * env_swell(n_of(2.6), 0.3) * 0.25
    flag = flutter(rng, 1.8, (18, 26), 1500, 1.0) * env_swell(n_of(1.8), 0.3) * 0.18
    body = mix((rise * 0.5, 0), (boom, peak), (choir * 0.32, peak), (bells, peak + 0.02), (gust, 0.5), (flag, 0.8))
    return space(tame(sat(body, 1.2)), 0.3, size=1.6, decay=3.2)


@snd("award", var=1, group="moment", weight=4)
def award(rng):
    # a warm brass-and-bell flourish: A, D, F#, then the D chord
    out = []
    for k, f in enumerate([A4, D5, Fs5]):
        n = n_of(0.35)
        v = osc(f, n, "saw") * 0.5 + osc(f * 1.004, n, "saw") * 0.5
        v = lp_sweep(v, 900, 3200) * env_ar(n, 0.015, 0.3, 1.5)
        out.append((v * 0.25, k * 0.11))
    n = n_of(1.6)
    ch = sum(osc(f, n, "saw") for f in [D4, A4, D5, Fs5]) / 4
    ch = lp_sweep(ch, 2800, 900) * env_ar(n, 0.02, 1.5, 1.4) * 0.4
    bells = mix((bell_note(rng, D6, 1.4) * 0.25, 0.33), (bell_note(rng, A5, 1.2) * 0.2, 0.36))
    return space(tame(mix(*out, (ch, 0.33), bells)), 0.25, decay=2.0)


@snd("join", var=1, group="moment", weight=3)
def join(rng):
    from sounds_move import clip
    c = clip(rng) * 0.7
    tones = mix((bell_note(rng, A4, 1.0) * 0.4, 0.15), (bell_note(rng, D5, 1.3) * 0.45, 0.3))
    p = pad([D4, A4], 1.4, rng, attack=0.2, release=0.9, bright=0.3) * 0.25
    return space(tame(mix(c, tones, (p, 0.15))), 0.2, decay=1.8)


@snd("radio", var=2, group="ui", weight=2)
def radio(rng):
    tug = lp(ks_string(rng.uniform(105, 125), 0.25, rng, 0.993, 0.4), 1200) * env_ar(n_of(0.25), 0.002, 0.25, 1.5)
    n = n_of(0.08)
    b1 = osc(1046.5, n) * env_ar(n, 0.004, 0.08, 1.0)
    b2 = osc(1318.5, n) * env_ar(n, 0.004, 0.08, 1.0)
    blip = bp(mix(b1, (b2, 0.09)), 1100, 0.7) * 0.4
    crackle = grains(n_of(0.2), rng, 6, 0.001, 0.003, 2500, 6000, 0, 0.2, 0.05, 0.15)
    return space(tame(mix(tug * 0.6, (blip, 0.1), (crackle, 0.08))), 0.1, decay=1.0)


@snd("storm", var=2, group="moment", weight=3)
def storm(rng):
    d = 4.5
    n = n_of(d)
    x = brown(n, rng)
    roll = np.zeros(n)
    t = rng.uniform(0.0, 0.1)
    while t < 2.0:
        i = n_of(t)
        e = env_exp(n - i, 0.03, rng.uniform(0.3, 0.9)) * rng.uniform(0.4, 1.0)
        roll[i:] += e
        t += rng.uniform(0.15, 0.5)
    roll = roll / roll.max() * env_ar(n, 0.05, d, 1.4)
    th = lp(x, 260) * roll + lp(hp(x, 200), 700) * roll ** 2 * 0.3
    l = th
    r = np.roll(th, n_of(0.011)) * 0.9 + lp(brown(n, rng), 260) * roll * 0.25
    return space(tame(np.vstack([l, r])), 0.3, size=1.8, decay=3.0)


@snd("loose", var=1, group="moment", weight=3)
def loose(rng):
    from sounds_move import pebbles
    a = pebbles(rng)
    b = pebbles(rng)
    big = mix(*[(modal([rng.uniform(300, 600), rng.uniform(900, 1400)], [0.04, 0.02], [1, 0.4], n_of(0.2), rng) * 0.5,
                 0.05 + k * 0.22) for k in range(3)])
    n = n_of(1.8)
    dust = bp(pink(n, rng), 900, 0.6) * env_ar(n, 0.1, 1.8, 2) * 0.1
    return space(tame(mix(a, (b * 0.8, 0.2), big, dust)), 0.25, size=1.4, decay=2.0)


@snd("calm", var=1, group="moment", weight=2)
def calm(rng):
    d = 2.4
    n = n_of(d)
    wind = lp_sweep(pink(n, rng), 1400, 250) * env_ar(n, 0.3, d, 1.5) * 0.3
    chimes = mix(*[(bell_note(rng, f, 1.4, 0.5) * 0.14, 0.3 + k * rng.uniform(0.18, 0.3))
                   for k, f in enumerate([A5, D6, Fs5])])
    return space(tame(mix(wind, chimes)), 0.25, decay=2.2)
