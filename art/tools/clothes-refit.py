# clothes-refit.py : refits a derived climber's clothing layers after some of its frames were redrawn, without the
# PixelLab outfit exports that clothes.py needs.
#
# A derived climber (Onyx over Birch, Ember over Juniper) wears its base's layers, each frame shifted to fit its body
# (clothes.py build_derived). When a clip of the derived climber is redrawn (2026-12-11: Onyx's climb, with the near
# hand reaching the rock), this takes the base's layers for that clip from assets/clothes/<base>/ and:
#  - shifts each frame's layer to the new frame the way clothes.py does (the shift with the fewest mismatched
#    pixels, up to 4 px each way);
#  - for pieces that cover the arms (TOPS), carries the sleeve on over the forearm the new frame reaches further
#    with: jacket-coloured pixels of the climber left uncovered but joined to the piece, in the upper body's front half, take the
#    piece's own colours, matched by brightness, so the hand stays bare and the sleeve doesn't stop short.
# Then it repacks assets/clothes/<who>/<item>.png and the climber's part of assets/clothes/index.json.
#
#   python3 art/tools/clothes-refit.py modcut climb
import json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
GAME = os.path.join(ROOT, "assets", "climbers")
OUT = os.path.join(ROOT, "assets", "clothes")
DERIVED = {"modcut": "lumberjack", "redcat": "woman"}
TOPS = {"puffer", "chicken"}
# the climber's own jacket (Onyx: navy) as a test on RGB: blue clearly over red and green, and not light
JACKET = {"modcut": lambda c: (c[..., 2] > c[..., 0] + 14) & (c[..., 2] > c[..., 1] + 10) & (c[..., :3].mean(-1) < 70)}


def A(p):
    return np.array(Image.open(p).convert("RGBA"))


def shift(a, dx, dy):
    o = np.zeros_like(a)
    H, W = a.shape[:2]
    o[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)] = a[max(0, -dy):H - max(0, dy), max(0, -dx):W - max(0, dx)]
    return o


def unpack(who, item, index):
    sheet = A(os.path.join(OUT, who, item + ".png"))
    res = {}
    for k, (sx, sy, w, h, dx, dy) in index[who][item].items():
        c, i = k.split("/")
        H, W = A(os.path.join(GAME, who, c, i + ".png")).shape[:2]
        lay = np.zeros((H, W, 4), np.uint8)
        lay[dy:dy + h, dx:dx + w] = sheet[sy:sy + h, sx:sx + w]
        res[k] = lay
    return res


def sleeve(lay, f, jacket):
    """Carry the piece over jacket pixels joined to it in the upper body, in the piece's colours by brightness."""
    a = f[..., 3] > 40
    ys = np.where(a.any(1))[0]
    top, bot = ys[0], ys[0] + int((ys[-1] - ys[0]) * 0.45)
    cand = a & jacket(f.astype(int)) & (lay[..., 3] == 0)
    cand[:top] = False
    cand[bot:] = False
    # (only the front half: the sleeve reaches forward, and the rolled mat on the backpack is blue too)
    xs = np.where(a.any(0))[0]
    cand[:, : (xs[0] + xs[-1]) // 2] = False
    have = lay[..., 3] > 0
    grow = np.zeros_like(cand)
    front = have.copy()
    for _ in range(40):
        n = np.zeros_like(front)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                n |= np.roll(np.roll(front, dy, 0), dx, 1)
        n &= cand & ~grow
        if not n.any():
            break
        grow |= n
        front = n
    if not grow.any():
        return lay
    cols = lay[have][:, :3].astype(int)
    lum = cols.mean(1)
    order = np.argsort(lum)
    src = f[grow][:, :3].astype(int).mean(1)
    jl = f[a & jacket(f.astype(int))][:, :3].astype(int).mean(1)
    q = np.searchsorted(np.sort(jl), src) / max(1, len(jl))
    pick = cols[order[np.clip((q * (len(order) - 1)).astype(int), 0, len(order) - 1)]]
    out = lay.copy()
    out[grow, :3] = pick
    out[grow, 3] = 255
    return out


def main(who, clip):
    base = DERIVED[who]
    index = json.load(open(os.path.join(OUT, "index.json")))
    for item in index[who]:
        B = unpack(base, item, index)
        L = unpack(who, item, index)
        for k, lay in B.items():
            if k.split("/")[0] != clip:
                continue
            c, i = k.split("/")
            a, b = A(os.path.join(GAME, base, c, i + ".png")), A(os.path.join(GAME, who, c, i + ".png"))
            best = None
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    s = ((shift(a, dx, dy)[..., 3] > 40) != (b[..., 3] > 40)).sum()
                    if best is None or s < best[0]:
                        best = (s, dx, dy)
            new = shift(lay, best[1], best[2])
            if item in TOPS and who in JACKET:
                new = sleeve(new, b, JACKET[who])
            L[k] = new
        cells = []
        for k in sorted(L, key=lambda k: (k.split("/")[0], int(k.split("/")[1]))):
            m = L[k][..., 3] > 0
            if not m.any():
                continue
            ys, xs = np.where(m)
            x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
            cells.append((k, L[k][y0:y1, x0:x1], int(x0), int(y0)))
        cells.sort(key=lambda c: -c[1].shape[0])
        x = y = rh = 0
        place = {}
        for k, im, dx, dy in cells:
            h, w = im.shape[:2]
            if x + w > 512:
                x, y, rh = 0, y + rh + 1, 0
            place[k] = (x, y, w, h, dx, dy)
            x += w + 1
            rh = max(rh, h)
        sheet = np.zeros((y + rh, 512, 4), np.uint8)
        for k, im, dx, dy in cells:
            sx, sy, w, h = place[k][:4]
            sheet[sy:sy + h, sx:sx + w] = im
        wmax = max(p[0] + p[2] for p in place.values())
        Image.fromarray(sheet[:, :wmax]).save(os.path.join(OUT, who, item + ".png"), optimize=True)
        index[who][item] = {k: list(v) for k, v in sorted(place.items())}
    json.dump(index, open(os.path.join(OUT, "index.json"), "w"), separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
