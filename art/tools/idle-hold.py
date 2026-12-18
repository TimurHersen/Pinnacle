# idle-hold.py : holds a climber's feet still through the idle (breathing) clip (owner, 2026-12-18: "Ember is
# stepping in place with one of her feet"). Ember's four idle frames were drawn with her legs and boots in a different
# place each time, the whole figure rising up to 2 px, so standing she seemed to tread. Each new frame keeps that
# frame's own upper body (the breath: shoulders, hair, Ash's tail), moved to rise at most one pixel over frame 0, and
# frame 0's legs and boots below the waist row, so the boots never move. Run once on the drawn frames; it also moves
# the climber's clothing layers for those frames (assets/clothes/index.json) by the same shift, and puts the feet's
# pieces (slippers) where frame 0's are. Then run art/tools/ash.py again (Ash's place on each frame).
#
#   python3 art/tools/idle-hold.py redcat 80 "1:0,0 2:0,1 3:1,0"     (frame:down,right for the upper body)
import sys, os, json
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
FEET = {"slippers"}


def main():
    who, cut, spec = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    d = os.path.join(ROOT, "assets", "climbers", who, "idle")
    sh = {int(k): tuple(map(int, v.split(","))) for k, v in (p.split(":") for p in spec.split())}
    f0 = np.array(Image.open(os.path.join(d, "0.png")).convert("RGBA"))
    for i, (dy, dx) in sh.items():
        p = os.path.join(d, f"{i}.png")
        u = np.roll(np.roll(np.array(Image.open(p).convert("RGBA")), dy, 0), dx, 1)
        o = f0.copy()
        o[:cut] = u[:cut]
        Image.fromarray(o).save(p)
    ix_p = os.path.join(ROOT, "assets", "clothes", "index.json")
    ix = json.load(open(ix_p))
    for item, fr in ix.get(who, {}).items():
        for i, (dy, dx) in sh.items():
            k = f"idle/{i}"
            if k not in fr:
                continue
            if item in FEET and "idle/0" in fr:
                fr[k] = list(fr["idle/0"])
            else:
                fr[k][4] += dx
                fr[k][5] += dy
    json.dump(ix, open(ix_p, "w"), separators=(",", ":"))


main()
