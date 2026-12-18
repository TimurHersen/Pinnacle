"""Renders every sound in the bank and writes what the game loads.

    python3 art/sfx/build.py            (all; needs numpy, scipy and ffmpeg)
    python3 art/sfx/build.py --wav DIR  (also keep each sound as a .wav in DIR, to listen to)

Out: assets/sfx/<group>.ogg and .m4a (a sprite: the group's sounds one after another, every variation), one file per
ambience bed, and js/audio/sfx-sprites.js (where each sound sits in its sprite). Each sprite opens with a marker
click at MARK seconds so the game can find, after decoding, exactly where the sounds start whatever the decoder
added in front (AAC and some decoders pad the start).
Levels: one-shots are set by their weight (a hand on rock is far quieter than the summit), beds to a quiet steady
level. The game's mix (bus and per-sound gains) is in js/audio/sfx-bank.js.
"""
import json, os, subprocess, sys, zlib
import numpy as np
from scipy.io import wavfile

sys.path.insert(0, os.path.dirname(__file__))
from dsp import SR, n_of, lp, hp, fade
import sounds_move, sounds_ui, sounds_amb, sounds_cache  # noqa: F401 (they fill REG)
from sounds_move import REG

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "assets", "sfx")
JS = os.path.join(ROOT, "js", "audio", "sfx-sprites.js")
MARK, GAP = 0.25, 0.12
# (the small sounds are mono: half the memory once decoded, and nothing lost at their size; the moments, the far-off
# spots and the beds keep their width)
MONO = {"ui", "quiz", "move", "rope", "camp"}
# loudest 50 ms of each sound (with a rough ear weighting), in dBFS, by weight
TARGET = {0: -26, 1: -24, 2: -21, 3: -18.5, 4: -16.5, 5: -14.5}
SPOT_TARGET = -22
BED_RMS = -25


def weighted(x):
    m = x.mean(axis=0) if x.ndim == 2 else x
    return hp(lp(m, 9000), 180)


def loud(x):
    w = weighted(x)
    k = n_of(0.05)
    if len(w) < k:
        return 20 * np.log10(np.sqrt(np.mean(w ** 2)) + 1e-12)
    c = np.cumsum(np.concatenate([[0], w ** 2]))
    r = np.sqrt((c[k:] - c[:-k]) / k)
    return 20 * np.log10(r.max() + 1e-12)


def level(x, target):
    g = 10 ** ((target - loud(x)) / 20)
    x = x * g
    pk = np.max(np.abs(x))
    if pk > 0.89:
        x *= 0.89 / pk
    return x


def st(x):
    x = np.atleast_2d(np.asarray(x, dtype=float))
    return np.vstack([x, x]) if x.shape[0] == 1 else x


def render(kind, spec, i):
    rng = np.random.default_rng(zlib.crc32(kind.encode()) + 7919 * i)
    x = spec["fn"](rng, i) if kind == "tick" or spec.get("pitched") else spec["fn"](rng)
    x = st(x)
    x = x - x.mean(axis=1, keepdims=True)
    # (the tail ends where it falls 50 dB under the peak, faded over its last 60 ms: nobody hears that far down
    # under a game, and every second kept is memory on a phone once decoded)
    e = np.max(np.abs(x), axis=0)
    w = n_of(0.02)
    e = np.convolve(e, np.ones(w) / w, "same")
    over = np.nonzero(e > np.max(e) * 10 ** (-50 / 20))[0]
    end = min(x.shape[1], (over[-1] if len(over) else x.shape[1]) + n_of(0.06))
    x = x[:, :end]
    return fade(x, 0.0005, min(0.06, x.shape[1] / SR * 0.3))


def encode(wav, base, bed=False):
    # (beds and far-off spots are soft and wide: a lower rate loses nothing you can hear in them)
    soft = bed or os.path.basename(base).startswith("s-")
    for ext, args in (("ogg", ["-c:a", "libvorbis", "-q:a", "1" if soft else "3"]),
                      ("m4a", ["-c:a", "aac", "-b:a", "80k" if soft else "112k", "-movflags", "+faststart"])):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, *args, f"{base}.{ext}"], check=True)


def main():
    keep = sys.argv[sys.argv.index("--wav") + 1] if "--wav" in sys.argv else None
    os.makedirs(OUT, exist_ok=True)
    if keep:
        os.makedirs(keep, exist_ok=True)
    tmp = os.path.join(OUT, "_tmp.wav")
    groups, beds, report = {}, {}, []
    for kind, spec in REG.items():
        if spec.get("bed"):
            continue
        groups.setdefault(spec["group"], []).append(kind)
    index = {}
    for g, kinds in groups.items():
        parts, t = [], MARK + 0.25
        mark = np.zeros((2, n_of(t)))
        mark[:, n_of(MARK)] = 0.9
        parts.append(mark)
        mono = False
        mono = g in MONO
        for kind in sorted(kinds):
            spec = REG[kind]
            vs = []
            for i in range(spec["var"]):
                x = render(kind, spec, i)
                if mono:
                    x = np.vstack([x.mean(axis=0)] * 2)
                x = level(x, SPOT_TARGET if g.startswith("s-") else TARGET[spec["weight"]])
                d = x.shape[1] / SR
                vs.append([round(t, 4), round(d, 4)])
                parts.append(x)
                parts.append(np.zeros((2, n_of(GAP))))
                t += d + GAP
                report.append((g, kind, i, d, 20 * np.log10(np.max(np.abs(x)) + 1e-12), loud(x)))
                if keep:
                    wavfile.write(os.path.join(keep, f"{kind}_{i}.wav"), SR, x.T.astype(np.float32))
            index[kind] = {"g": g, "v": vs}
        y = np.hstack(parts)
        wavfile.write(tmp, SR, (y[:1] if mono else y).T.astype(np.float32))
        encode(tmp, os.path.join(OUT, g))
    for kind, spec in REG.items():
        if not spec.get("bed"):
            continue
        name = kind[4:]
        rng = np.random.default_rng(zlib.crc32(kind.encode()))
        x = st(spec["fn"](rng))
        rms = 20 * np.log10(np.sqrt(np.mean(weighted(x) ** 2)) + 1e-12)
        x = x * 10 ** ((BED_RMS - rms) / 20)
        pk = np.max(np.abs(x))
        if pk > 0.89:
            x *= 0.89 / pk
        wavfile.write(tmp, SR, x.T.astype(np.float32))
        encode(tmp, os.path.join(OUT, "bed-" + name), bed=True)
        beds[name] = round(x.shape[1] / SR, 3)
        report.append(("bed", name, 0, x.shape[1] / SR, 20 * np.log10(np.max(np.abs(x))), BED_RMS))
        if keep:
            wavfile.write(os.path.join(keep, f"bed_{name}.wav"), SR, x.T.astype(np.float32))
    os.remove(tmp)
    with open(JS, "w") as f:
        f.write("// Made by art/sfx/build.py: do not edit. Where each sound sits in its sprite (assets/sfx/<group>):\n")
        f.write("// kind -> group and its variations as [start, length] in seconds from the sprite's marker click.\n")
        f.write(f"export const MARK = {MARK};\n")
        f.write("export const SPRITES = " + json.dumps(index, separators=(",", ":")) + ";\n")
        f.write("export const BEDS = " + json.dumps(beds, separators=(",", ":")) + ";\n")
    for r in report:
        print(f"{r[0]:7} {r[1]:10} {r[2]}  {r[3]:5.2f}s  peak {r[4]:6.1f}  loud {r[5]:6.1f}")
    sz = {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))}
    for f, s in sz.items():
        print(f"{f:22} {s / 1024:7.1f} KB")


if __name__ == "__main__":
    main()
