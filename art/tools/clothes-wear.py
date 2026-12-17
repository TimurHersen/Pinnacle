# clothes-wear.py : the flamingo ring and the royal cape on the small climbers, Onyx (modcut) and Ember (redcat)
# (2026-12-17).
#
# Unlike the puffer, backpack and slippers (art/tools/clothes-body.py), these two are new shapes, so they are drawn
# here on every frame from the frame's skeleton estimate (art/tools/clothes-find.py), in the body's own axes: the
# ring round the waist, square to the spine, its near half in front of the climber and its far half behind; the cape
# from the neck, hanging between the spine and straight down, behind everything, with an ermine collar over the
# shoulders. Drawn from the skeleton they move with each frame, in-betweens included, as the climber does.
# Writes assets/clothes/<who>/<item>.png and the item's entries in assets/clothes/index.json (other pieces kept).
#
#   python3 -I art/tools/clothes-wear.py <who> <item> [--sheet out.png]     (item: flamingo, cape)
import glob
import importlib.util
import json
import os
import re
import sys

import numpy as np
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("clothes_find", os.path.join(HERE, "clothes-find.py"))
F = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F)
C, ROOT, GAME, hexes = F.C, F.ROOT, F.GAME, F.hexes
CL = os.path.join(ROOT, "assets", "clothes", "index.json")

# pink, dark to light, for the float; the flamingo's beak pale with a black tip
PINK = hexes("4a0f2a b03a6a e8689a ff9cc2 ffd6e7")
BEAK = hexes("f4ecdc 1b1b1f")
# the cape's velvet, dark to light, its gold trim and the ermine
RED = hexes("2a0408 5a0b16 8c1424 b52236 d84458")
TRIM = hexes("8f5a12 e0a32a ffcf33")
ERMINE = hexes("1b1b1f d6d4cc f6f4ee")


def axes(P):
    """The body's axes: down the spine (neck to hip) and forward (the way the climber faces), and the spine's
    length."""
    n, h = P["NECK"], P["HIP"]
    L = max(np.hypot(*(h - n)), 6.0)
    u = (h - n) / L
    v = np.array((u[1], -u[0]))
    return u, v, L


def local(P, o, u, v, W, H):
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    dx, dy = xx - o[0], yy - o[1]
    return dx * v[0] + dy * v[1], dx * u[0] + dy * u[1]


def outline(m, lay, col):
    ring = m & ndimage.binary_dilation(~m, np.ones((3, 3)))
    lay[ring] = (*col, 255)


def front_depth(f, o, v):
    """How far the body reaches forward of a point (to the first empty pixel), so the ring clears the belly."""
    H, W = f.shape[:2]
    for d in range(1, 30):
        x, y = int(round(o[0] + v[0] * d)), int(round(o[1] + v[1] * d))
        if not (0 <= x < W and 0 <= y < H) or f[y, x, 3] <= 40:
            return d
    return 30


# the clips where the climber is off their feet: their spine may lie any way; in the others it is near upright (a
# poor skeleton estimate, as on some of Ember's cheers, would tip the ring on end)
LYING = ("fall", "tumble", "dangle")


def upright(u, v, clip):
    if clip.rstrip("x") in LYING:
        return u, v
    a = np.clip(np.arctan2(u[0], u[1]), -0.3, 0.3)
    u = np.array((np.sin(a), np.cos(a)))
    return u, np.array((u[1], -u[0]))


def flamingo(who, f, P, clip=""):
    H, W = f.shape[:2]
    lay = np.zeros((H, W, 4), np.int16)
    if "NECK" not in P or "HIP" not in P:
        return lay
    u, v, L = axes(P)
    u, v = upright(u, v, clip)
    o = P["HIP"] - u * L * 0.15  # (the waist, a little above the hips)
    w = 2.6  # (the tube's half-thickness: a fat pool float)
    a = max(front_depth(f, o, v), 4) + w - 0.5  # (half the ring's width: its inner edge on the belly)
    b = max(L * 0.26, 3.0)  # (its depth, seen from a little above)
    s, t = local(P, o, u, v, W, H)
    outer = (s / (a + w)) ** 2 + (t / (b + w)) ** 2 <= 1
    inner = (s / max(a - w, 1)) ** 2 + (t / max(b - w, 0.6)) ** 2 < 1
    ring = outer & ~inner
    near = ring & (t > 0.5)
    far = ring & ~near & (f[..., 3] <= 40)
    # shading: the tube's top lit, its underside dark (the light from the upper left)
    tc = np.sqrt(np.clip(1 - (s / a) ** 2, 0, 1)) * b * np.where(t > 0, 1, -1)
    off = t - tc
    idx = np.where(off < -1.0, 3, np.where(off > 1.0, 1, 2))
    idx[(off < -1.0) & (off > -2.0) & (s < -1) & (s > -a + 1) & near] = 4  # (a shine on the near side's top)
    # the flamingo: a neck rising from the ring's front in an S, the head, the bent beak with its black tip
    pts = [(a + 0.5, -1.0), (a + 2.0, -4.5), (a + 1.0, -8.0), (a - 0.5, -10.5), (a + 0.5, -13.0)]
    neck = np.zeros((H, W), bool)
    for (s0, t0), (s1, t1) in zip(pts, pts[1:]):
        for k in np.linspace(0, 1, 10):
            ss, tt = s0 + (s1 - s0) * k, t0 + (t1 - t0) * k
            neck |= (s - ss) ** 2 + (t - tt) ** 2 <= 2.0
    hs, ht = a + 1.3, -13.6
    head = (s - hs) ** 2 + (t - ht) ** 2 <= 4.2
    beak = (s >= hs + 1.2) & (s <= hs + 4.2) & (t >= ht - 0.6) & (t <= ht + 1.4 + 0.5 * (s - hs - 1.2))
    bird = (neck | head | beak) & ~near
    m = near | far | bird
    g = np.array(PINK)
    lay[m] = np.concatenate([g[idx[m]], np.full((m.sum(), 1), 255)], 1)
    lay[(neck | head) & ~near] = (*PINK[2], 255)
    # (the neck's side towards the light a step lighter)
    nh = (neck | head) & ~near
    lay[nh & ~np.roll(nh, 1, axis=1)] = (*PINK[3], 255)
    lay[beak & ~near] = (*BEAK[0], 255)
    lay[beak & ~near & (s >= hs + 3.0)] = (*BEAK[1], 255)
    eye = (np.abs(s - (hs + 0.3)) <= 0.5) & (np.abs(t - (ht - 0.3)) <= 0.5)
    lay[eye & bird] = (*BEAK[1], 255)
    # one dark outline round the whole float, outside it where nothing of the climber is
    edge = ndimage.binary_dilation(m, np.ones((3, 3))) & ~m & ((f[..., 3] <= 40) | ndimage.binary_dilation(near, np.ones((3, 3))))
    lay[edge] = (*PINK[0], 255)
    return lay


def cape(who, f, P, clip=""):
    """The cape hangs from the shoulders over the backpack (it takes the pack's place, as the disco backpack does):
    the pack's shape in velvet, falling on below it behind the legs, its top folded over in ermine."""
    H, W = f.shape[:2]
    lay = np.zeros((H, W, 4), np.int16)
    if "NECK" not in P or "HIP" not in P:
        return lay
    pal = F.PAL[who]
    D = F.parts(P, W, H)
    pk = F.pack_mask(f, P, D, pal, W, H)
    # (the pack itself: its biggest patch, not a stray pixel of its colours elsewhere)
    lab, n = ndimage.label(pk, np.ones((3, 3)))
    if n == 0:
        return lay
    sizes = ndimage.sum(pk, lab, range(n + 1))
    # (with its holes, the buckles and Ember's round badge: the cape covers them)
    pk = ndimage.binary_fill_holes(lab == np.argmax(sizes))
    if pk.sum() < 20:
        return lay
    L = F.lum(f)
    lo, hi = np.percentile(L[pk], 5), np.percentile(L[pk], 95)
    shade = np.clip((L - lo) / max(hi - lo, 1), 0, 1)
    # the drape: under each column of the pack, down to the knees (on the ground or the wall) or a short way (off
    # their feet), only where nothing of the climber is, so it hangs behind the legs
    knees = [P[k][1] for k in ("RIGHT KNEE", "LEFT KNEE") if k in P]
    lying = clip.rstrip("x") in LYING
    drape = np.zeros((H, W), bool)
    xs = np.nonzero(pk.any(0))[0]
    bottom = {x: np.nonzero(pk[:, x])[0].max() for x in xs}
    # (and a little further out behind the pack, where the cloth swings wide: on the climber's back side)
    back = -1 if P["NECK"][0] <= P.get("NOSE", P["NECK"] + 1)[0] else 1
    edge_x = xs.min() if back < 0 else xs.max()
    for k in (1, 2):
        bottom[edge_x + back * k] = bottom[edge_x] + 2 * k
    lowest = max(bottom.values())
    for x, yb in bottom.items():
        if not 0 <= x < W:
            continue
        end = (lowest + 7) if lying or not knees else max(np.mean(knees) + 6, lowest + 5)
        end = int(round(end + 1.3 * np.sin(x * 0.9)))
        for y in range(yb + 1, min(H, end)):
            # (behind the legs: hidden where the climber is drawn, going on below them)
            if f[y, x, 3] <= 40 and not pk[y, x]:
                drape[y, x] = True
    yy, xx = np.mgrid[0:H, 0:W]
    m = pk | drape
    # one cloth: velvet folds running down it (a fold every 5 px), over the pack a little of its own light and shade
    fold = np.sin(xx * 1.25)
    idx = np.clip(np.round(2.2 + 0.9 * fold + np.where(pk, 1.2 * (shade - 0.5), 0)), 1, 4).astype(int)
    # the shadow under the pack's lower edge, where the drape starts
    under = drape & ndimage.binary_dilation(pk, np.array([[0, 1, 0], [0, 0, 0], [0, 0, 0]]))
    idx[under] = 1
    g = np.array(RED)
    lay[m] = np.concatenate([g[idx[m]], np.full((m.sum(), 1), 255)], 1)
    # the gold trim along the hem: the drape's last two rows
    hem = drape & ~np.roll(drape, -1, axis=0)
    hem2 = drape & np.roll(hem, -1, axis=0)
    lay[hem2] = (*TRIM[2], 255)
    lay[hem] = (*TRIM[1], 255)
    # the ermine: the pack's top two rows, white with black tails, folded over the shoulders
    top = pk & ~np.roll(pk, 1, axis=0)
    erm = top | (pk & np.roll(top, 1, axis=0))
    lay[erm] = (*ERMINE[2], 255)
    lay[erm & ~top] = (*ERMINE[1], 255)
    lay[erm & ~top & (xx % 3 == 0)] = (*ERMINE[0], 255)
    # a dark edge where the cape meets the sky, and a gold clasp at the front of the collar
    edge = m & ndimage.binary_dilation(~m & (f[..., 3] <= 40), np.ones((3, 3))) & ~hem & ~erm
    lay[edge] = (*RED[0], 255)
    ys, xs2 = np.nonzero(erm)
    if len(xs2):
        d = np.hypot(xs2 - P["NECK"][0], ys - P["NECK"][1])
        j = np.argmin(d)
        lay[ys[j], xs2[j]] = (*TRIM[2], 255)
    return lay


ITEMS = {"flamingo": flamingo, "cape": cape}


def dress(who, make, c, i, f, sks):
    """The piece on one frame, or None: from the frame's skeleton (an in-between's blended from its keys')."""
    Ps = F.skeletons(sks, who, c, i, f)
    return make(who, f, Ps[0], c) if Ps else None


def main():
    who, item = sys.argv[1:3]
    sheet = sys.argv[sys.argv.index("--sheet") + 1] if "--sheet" in sys.argv else None
    sks = json.load(open(os.path.join(ROOT, "art", "clothes", f"skeletons-{who}.json")))
    make = ITEMS[item]
    L = {}
    for d in sorted(glob.glob(os.path.join(GAME, who, "*", ""))):
        c = os.path.basename(os.path.dirname(d))
        for p in C.frames(d):
            i = int(re.sub(r"\D", "", os.path.basename(p)))
            lay = dress(who, make, c, i, C.A(p), sks)
            if lay is None:
                print(who, c, i, "no skeleton: left bare")
                continue
            L[f"{c}/{i}"] = lay
    tmp = {}
    C.save(who, {item: L}, tmp)
    index = json.load(open(CL))
    index.setdefault(who, {})[item] = tmp[who][item]
    json.dump(index, open(CL, "w"), separators=(",", ":"))
    print(who, item, len(L), "frames")


if __name__ == "__main__":
    main()
