# clothes-small.py : a head or face piece (a hat, glasses) on one of the small chibi climbers (2026-12-17).
#
# The prizes were drawn for the tall Birch and Juniper (art/tools/clothes.py); the small Onyx and Ember have a build of
# their own, so their pieces are drawn again. PixelLab draws the piece once, on the climber's standing frame
# (inpaint_image_pro_flash over the head of assets/climbers/<who>/idle/0.png): the piece is what that picture changed.
# Every other frame wears it as clothes.py places a rigid piece: on the head found by PixelLab's skeleton estimate
# (art/clothes/skeletons-<who>.json, art/tools/clothes-skel.py), set right by matching the standing frame's head,
# turned with it, and cut where a hand passes in front. The in-betweens (<clip>x) take their nearer key frame's
# layer, moved with the head, as art/tools/inbetween-install.py does.
# Writes assets/clothes/<who>/<item>.png and the item's entry in assets/clothes/index.json (the climber's other
# pieces are kept).
#
#   python3 art/tools/clothes-small.py <who> <item> <the standing frame wearing it.png> [--sheet out.png]
import sys, os, json, glob, re
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib

C = importlib.import_module("clothes")
ROOT = os.path.join(HERE, "..", "..")
GAME = os.path.join(ROOT, "assets", "climbers")
CL = os.path.join(ROOT, "assets", "clothes", "index.json")


def piece(idle0, dressed):
    """What the dressed picture changed: its pixels that differ from the bare frame (the piece, and the hair it
    presses down under it)."""
    on = dressed[..., 3] > 40
    diff = (np.abs(dressed[..., :3] - idle0[..., :3]).sum(-1) > 40) | (idle0[..., 3] <= 40)
    lay = np.zeros_like(dressed)
    m = on & diff
    lay[m] = dressed[m]
    lay[m, 3] = 255
    return lay


def held_pair(x, key):
    return x.shape == key.shape and np.array_equal(x, key)


def main():
    who, item, src = sys.argv[1:4]
    sheet = sys.argv[sys.argv.index("--sheet") + 1] if "--sheet" in sys.argv else None
    idle0 = C.A(os.path.join(GAME, who, "idle", "0.png"))
    lay0 = piece(idle0, C.A(src))
    sks = json.load(open(os.path.join(ROOT, "art", "clothes", f"skeletons-{who}.json")))
    H0, W0 = idle0.shape[:2]
    h0 = C.skel_head(sks["idle/0"], W0, H0)
    # (a chibi head is about twice the old climbers': the patch matched on each frame is wider)
    patch = C.head_patch(idle0, h0, r=12)
    L = {}
    for d in sorted(glob.glob(os.path.join(GAME, who, "*", ""))):
        c = os.path.basename(os.path.dirname(d))
        if c.endswith("x"):
            continue
        for p in C.frames(d):
            i = int(re.sub(r"\D", "", os.path.basename(p)))
            f = C.A(p)
            H, W = f.shape[:2]
            h = C.skel_head(sks.get(f"{c}/{i}", []), W, H)
            if h is None:
                print(who, c, i, "no head in its skeleton: left bare")
                continue
            pose = C.refine((h0[2] - h[2], h0[0], h0[1], h[0], h[1]), patch, f)
            lay = C.hands_front(C.put(lay0, pose, W, H), f, C.put(idle0, pose, W, H))
            if item == "propeller":
                lay = C.recolour_propeller(lay)
            L[f"{c}/{i}"] = lay
    tmp = {}
    C.save(who, {item: L}, tmp)
    index = json.load(open(CL))
    index.setdefault(who, {})[item] = tmp[who][item]
    # the in-betweens: the nearer key's layer, moved with the head (a held pair, a copy of its key: the key's own)
    frames = index[who][item]
    for d in sorted(glob.glob(os.path.join(GAME, who, "*x", ""))):
        cx = os.path.basename(os.path.dirname(d))
        clip = cx[:-1]
        keys = [Image.open(p).convert("RGBA") for p in C.frames(os.path.join(GAME, who, clip))]
        n = len(keys)
        for p in C.frames(d):
            i = int(re.sub(r"\D", "", os.path.basename(p)))
            k, j = i // 3, i % 3 + 1
            im = Image.open(p).convert("RGBA")
            held = held_pair(np.array(im), np.array(keys[k]))
            near = k if (j < 2 or held) else (k + 1) % n
            e = frames.get(f"{clip}/{near}")
            if not e:
                continue
            a, b = C_anch(im), C_anch(keys[near])
            frames[f"{cx}/{i}"] = [e[0], e[1], e[2], e[3], e[4] + round(a[0] - b[0]), e[5] + round(a[1] - b[1])]
    json.dump(index, open(CL, "w"), separators=(",", ":"))
    print(who, item, len(L), "frames and", sum(1 for k in frames if k.split("/")[0].endswith("x")), "in-betweens")
    if sheet:
        show(who, item, L, sheet)


def C_anch(im):
    """The head's place in a picture (as inbetween-install.py's anchors(): the middle of its top row)."""
    a = im.split()[3].point(lambda v: 255 if v > 40 else 0)
    bb = a.getbbox()
    px = a.load()
    top = [x for x in range(im.width) if px[x, bb[1]]] or [bb[0]]
    return (sum(top) / len(top), bb[1])


def show(who, item, L, out):
    """A contact sheet: one frame of each clip wearing the piece."""
    picks = {}
    for k in L:
        c, i = k.split("/")
        picks.setdefault(c, []).append(int(i))
    tiles = []
    for c in sorted(picks):
        for i in sorted(picks[c])[:: max(1, len(picks[c]) // 3)][:3]:
            f = Image.open(os.path.join(GAME, who, c, f"{i}.png")).convert("RGBA")
            f.alpha_composite(Image.fromarray(L[f"{c}/{i}"].astype(np.uint8)))
            b = f.getbbox()
            tiles.append(f.crop(b))
    th = max(t.height for t in tiles) + 4
    cols = 12
    tw = max(t.width for t in tiles) + 4
    rows = (len(tiles) + cols - 1) // cols
    S = Image.new("RGBA", (cols * tw, rows * th), (120, 150, 180, 255))
    for n, t in enumerate(tiles):
        S.alpha_composite(t, ((n % cols) * tw + 2, (n // cols) * th + th - 2 - t.height))
    S.resize((S.width * 2, S.height * 2), Image.NEAREST).save(out)


if __name__ == "__main__":
    main()
