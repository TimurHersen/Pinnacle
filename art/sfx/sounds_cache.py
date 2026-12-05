"""The summit cache: the weathered box in the cairn that holds the climbers' prizes (js/scene/cache.js).

Three sounds of their own, so opening it feels like handling a real old box at altitude, not like climbing gear:
the partner knocks the frozen latch open, the leader lifts the tin lid, and each climber unties their bundle.
"""
import numpy as np
from dsp import (SR, n_of, white, lp, hp, bp, bp_sweep, env_ar, env_exp, env_swell, glide, modal, burst, grains, space,
                 mix, tame, smooth_rand)
from sounds_move import snd, metal_clink, thump


# the latch: a gloved knock on the box, the ice round the latch cracking off, the steel latch clacking free, and a few
# flakes of ice ticking down onto the stones
@snd("latch", var=3, group="camp", weight=3)
def latch(rng):
    n = n_of(0.9)
    knock = mix(thump(rng, rng.uniform(150, 190), 0.05) * 0.9,
                modal([rng.uniform(380, 450), 910, 1480], [0.05, 0.03, 0.02], [0.5, 0.3, 0.15], n_of(0.3), rng))
    crack = grains(n_of(0.12), rng, 26, 0.002, 0.008, 2500, 9000, amp_lo=0.2) * 0.5 + burst(
        n_of(0.12), rng, 0.006, 1500, 7000) * 0.5
    clack = metal_clink(rng, rng.uniform(1100, 1400), ring=0.05) * 0.8
    ice = grains(n, rng, 9, 0.004, 0.012, 4000, 9000, t_lo=0.12, t_hi=0.75, amp_lo=0.1, amp_hi=0.35, q=4)
    return space(tame(mix(knock, (crack, 0.02), (clack, 0.06), ice)), 0.14, decay=1.2)


# the lid: an old tin lid's hinge, stiff with cold, groaning up in slow catches that loosen as it opens, and a light
# tin tap as it falls back against its stop
@snd("lid", var=2, group="camp", weight=2)
def lid(rng):
    d = 0.95
    n = n_of(d)
    rate = glide(rng.uniform(22, 28), rng.uniform(55, 70), n)
    ph = np.cumsum(rate) / SR
    pulses = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * rng.uniform(0.5, 1.0, n)
    f0 = rng.uniform(520, 640)
    hinge = bp(pulses, f0, 6) + 0.7 * bp(pulses, f0 * 2.3, 7) + 0.35 * bp(pulses, f0 * 4.1, 8)
    rub = bp_sweep(white(n, rng), 1400, 2200, 3) * 0.05
    body = (hinge * 14 + rub) * env_swell(n, 0.55, 1.4, 1.2) * env_ar(n, 0.02, 0.8, 1.5)
    tap = modal([rng.uniform(1700, 1900), 2900, 4400], [0.06, 0.04, 0.025], [1, 0.5, 0.25], n_of(0.3), rng) * 0.025
    return space(tame(mix(body, (tap, 0.82))), 0.12, decay=1.1)


# untying: a cord drawn through a knot in two or three short rubs, a tug, and the cloth wrap falling loose
@snd("untie", var=2, group="camp", weight=2)
def untie(rng):
    n = n_of(0.9)
    parts = []
    t = 0.0
    for k in range(int(rng.integers(2, 4))):
        d = rng.uniform(0.1, 0.16)
        m = n_of(d)
        r = bp_sweep(white(m, rng), rng.uniform(1300, 1700), rng.uniform(2600, 3200), 2.5)
        r *= env_swell(m, 0.5, 1.5, 1.5) * (0.5 + 0.5 * smooth_rand(m, 40, rng))
        parts.append((r * 0.6, t))
        t += d + rng.uniform(0.04, 0.08)
    tug = lp(white(n_of(0.06), rng), 900) * env_exp(n_of(0.06), 0.002, 0.02) * 0.6
    cloth = bp(white(n_of(0.35), rng), 1100, 0.9) * env_ar(n_of(0.35), 0.03, 0.35, 2.0) * 0.35
    return space(tame(hp(mix(*parts, (tug, t), (cloth, t + 0.04)), 200)), 0.1, decay=1.0)
