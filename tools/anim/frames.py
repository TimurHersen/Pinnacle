# Checks an animation's frames against Pinnacle's animation standard (ANIMATION_BIBLE.md, "Quality control"), before
# they go into the game. Read-only: it prints a report, nothing is changed.
#
#   python3 tools/anim/frames.py <dir-or-glob> [--loop] [--ground] [--ref <dir-or-glob>]
#
#   <dir-or-glob>  the frames in play order (a folder of 0.png, 1.png ... or a glob); PNG with transparency
#   --loop         the clip loops: its last frame must lead back into its first like any other step
#   --ground       the figure stands on the ground in every frame (a walk, an idle): its lowest pixel must hold
#   --ref          a comparable existing clip (the same character's idle, the eagle for a new bird ...): the new
#                  frames must match its canvas size, scale and palette
#
# Each line is OK, WARN (look at it) or FAIL (fix before using). Exit code 1 if anything FAILed.
import sys, os, glob
from PIL import Image


def frames_of(arg):
    if os.path.isdir(arg):
        fs = [f for f in os.listdir(arg) if f.lower().endswith(".png")]
        fs.sort(key=lambda f: (len(f), f))
        return [os.path.join(arg, f) for f in fs]
    return sorted(glob.glob(arg), key=lambda f: (len(f), f))


def stats(path):
    im = Image.open(path).convert("RGBA")
    px = im.load()
    w, h = im.size
    bb = im.getbbox()
    soft = opaque = 0
    cols = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if a < 250:
                soft += 1
            else:
                opaque += 1
                cols[(r >> 3, g >> 3, b >> 3)] = cols.get((r >> 3, g >> 3, b >> 3), 0) + 1
    return {"im": im, "size": (w, h), "bb": bb, "soft": soft, "opaque": max(1, opaque), "cols": cols}


def diff(a, b):
    """share of pixels that differ between two frames (alpha or colour)"""
    if a.size != b.size:
        return 1.0
    pa, pb = a.load(), b.load()
    w, h = a.size
    n = d = 0
    for y in range(0, h):
        for x in range(0, w):
            p, q = pa[x, y], pb[x, y]
            if p[3] == 0 and q[3] == 0:
                continue
            n += 1
            if abs(p[3] - q[3]) > 40 or sum(abs(p[i] - q[i]) for i in range(3)) > 48:
                d += 1
    return d / max(1, n)


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__ or "usage: frames.py <dir-or-glob> [--loop] [--ground] [--ref <dir-or-glob>]")
        sys.exit(2)
    loop = "--loop" in args
    ground = "--ground" in args
    ref = None
    if "--ref" in args:
        ref = args[args.index("--ref") + 1]
    target = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] != "--ref")][0]
    fs = frames_of(target)
    if not fs:
        print("FAIL no frames at", target)
        sys.exit(1)
    S = [stats(f) for f in fs]
    bad = False

    def say(level, msg):
        nonlocal bad
        if level == "FAIL":
            bad = True
        print(f"{level:4} {msg}")

    say("OK", f"{len(fs)} frames: {', '.join(os.path.basename(f) for f in fs[:12])}{' ...' if len(fs) > 12 else ''}")
    # one canvas size for the whole clip (the game places frames by their canvas)
    sizes = {s["size"] for s in S}
    say("OK" if len(sizes) == 1 else "FAIL", f"canvas size {' / '.join(f'{w}x{h}' for w, h in sizes)}")
    # empty frames
    for f, s in zip(fs, S):
        if not s["bb"]:
            say("FAIL", f"{os.path.basename(f)} is empty")
    S2 = [s for s in S if s["bb"]]
    # soft pixels: pixel art is hard-edged; half-transparent pixels are blur or a scaled-up picture
    worst = max(s["soft"] / (s["soft"] + s["opaque"]) for s in S2)
    say("OK" if worst < 0.01 else "WARN" if worst < 0.05 else "FAIL", f"semi-transparent pixels: {worst:.1%} at most (hard edges want ~0)")
    # jitter: where the figure stands and its middle, frame to frame
    bots = [s["bb"][3] for s in S2]
    cxs = [(s["bb"][0] + s["bb"][2]) / 2 for s in S2]
    if ground:
        r = max(bots) - min(bots)
        say("OK" if r <= 1 else "WARN" if r <= 2 else "FAIL", f"ground contact (lowest pixel) varies {r}px across frames (a standing figure: 0-1)")
    steps = [abs(cxs[i + 1] - cxs[i]) for i in range(len(cxs) - 1)]
    if steps:
        big = max(steps)
        say("OK" if big <= 6 else "WARN", f"largest frame-to-frame shift of the figure's middle: {big:.0f}px (the game eases placement, but a clip should not jump)")
    # duplicates and holds: a repeated frame adds no motion
    ds = [diff(S[i]["im"], S[i + 1]["im"]) for i in range(len(S) - 1)]
    for i, d in enumerate(ds):
        if d < 0.005:
            say("WARN", f"frames {i} and {i + 1} are the same picture (a hold belongs in the timing, not in the frames)")
    if ds:
        mean = sum(ds) / len(ds)
        say("OK", f"change per step: mean {mean:.1%}, largest {max(ds):.1%}")
        for i, d in enumerate(ds):
            if d > max(0.35, mean * 2.5):
                say("WARN", f"step {i}->{i + 1} changes {d:.0%} of the figure: a missing in-between?")
        if loop and len(S) > 2:
            seam = diff(S[-1]["im"], S[0]["im"])
            lvl = "OK" if seam <= max(0.02, mean * 1.6) else "WARN" if seam <= mean * 3 else "FAIL"
            say(lvl, f"loop seam (last -> first) changes {seam:.1%} (a step in the cycle is {mean:.1%})")
            if seam < 0.005:
                say("WARN", "the last frame repeats the first: drop it, or the loop holds a frame twice")
    # colours: a few dozen in a sprite of this game; hundreds mean noise or a painted picture
    allc = {}
    for s in S2:
        for k, v in s["cols"].items():
            allc[k] = allc.get(k, 0) + v
    main_c = [k for k, v in allc.items() if v >= 3]
    say("OK" if len(main_c) <= 64 else "WARN", f"{len(main_c)} colours (in steps of 8) across the clip")
    # against a comparable existing clip
    if ref:
        R = [stats(f) for f in frames_of(ref)]
        R = [s for s in R if s["bb"]]
        if not R:
            say("WARN", f"no reference frames at {ref}")
        else:
            rs = {s["size"] for s in R}
            say("OK" if sizes == rs else "WARN", f"canvas {' / '.join(f'{w}x{h}' for w, h in sizes)} vs the reference's {' / '.join(f'{w}x{h}' for w, h in rs)}")
            hn = sum(s["bb"][3] - s["bb"][1] for s in S2) / len(S2)
            hr = sum(s["bb"][3] - s["bb"][1] for s in R) / len(R)
            k = hn / hr
            say("OK" if 0.8 <= k <= 1.25 else "WARN", f"figure height {hn:.0f}px vs the reference's {hr:.0f}px ({k:.2f}x): same pixel density?")
            rc = {}
            for s in R:
                for c, v in s["cols"].items():
                    rc[c] = rc.get(c, 0) + v
            near = lambda c: any(abs(c[0] - d[0]) + abs(c[1] - d[1]) + abs(c[2] - d[2]) <= 3 for d in rc)
            share = sum(v for c, v in allc.items() if near(c)) / max(1, sum(allc.values()))
            say("OK" if share >= 0.5 else "WARN", f"{share:.0%} of its pixels are close to the reference's colours (a new design may differ; a restyle of the same one should not)")
            dk = lambda cs: min(cs, key=lambda c: c[0] + c[1] + c[2])
            do, dr = dk(list(allc) or [(0, 0, 0)]), dk(list(rc))
            say("OK" if sum(do) <= sum(dr) + 6 else "WARN", f"darkest colour (the outline) {tuple(v * 8 for v in do)} vs the reference's {tuple(v * 8 for v in dr)}")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
