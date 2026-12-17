# clothes-body.py : the body prizes on the small climbers, Onyx (modcut) and Ember (redcat) (2026-12-17).
#
# The golden puffer, the disco backpack and the penguin slippers take the place of something the climber already
# wears (the jacket, the backpack, the boots), so they are made here on every frame by recolouring what is there:
# each piece keeps the frame's own shape and shading, so it moves exactly with the climber and needs no drawing.
# A frame's pixels are sorted out by PixelLab's skeleton estimate (art/clothes/skeletons-<who>.json: which body part
# a pixel is nearest) and by colour (the jacket's, the pack's and the boots' colours differ from the skin, the hair,
# the trousers and Ash).
# Writes assets/clothes/<who>/<item>.png and the item's entries in assets/clothes/index.json (other pieces kept);
# the in-betweens (<clip>x) are recoloured the same way, from their own pixels and their two keys' skeletons.
#
#   python3 -I art/tools/clothes-body.py <who> <item> [--sheet out.png]     (item: puffer, disco, slippers)
# Where the jacket, the pack and the boots are on a frame: art/tools/clothes-find.py.
import sys, os, json, glob, re
import importlib.util
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("clothes_find", os.path.join(HERE, "clothes-find.py"))
F = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F)
C, ROOT, GAME, PAL, hexes, lum, of_colour = F.C, F.ROOT, F.GAME, F.PAL, F.hexes, F.lum, F.of_colour
SEGS, seg_dist, parts, backside = F.SEGS, F.seg_dist, F.parts, F.backside
jacket, pack_mask, boots, skeletons = F.jacket, F.pack_mask, F.boots, F.skeletons
CL = os.path.join(ROOT, "assets", "clothes", "index.json")

# The golden puffer's ramp (the gold of rewards, ANIMATION_BIBLE.md: #ffcf33 / #fff6c8 / #b5741c), dark to light.
GOLD = hexes("4a2a06 8f5a12 b5741c e0a32a ffcf33 fff6c8")
# where each climber's jacket brightness falls on the ramp (Onyx's navy is lighter than Ember's black)
STEPS = {"modcut": (15, 30, 48, 65), "redcat": (12, 22, 32, 45)}


def arm_axis(P, W, H):
    """For each pixel: how far along its nearest arm segment it lies, in pixels (for the quilting across the arm)."""
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    best, along = np.full((H, W), 1e9), np.zeros((H, W))
    for a, b in SEGS["arm"]:
        if a in P and b in P:
            d, t = seg_dist(xx, yy, P[a], P[b])
            s = t * np.hypot(*(P[b] - P[a])) + (0 if "SHOULDER" in a else 100)
            w = d < best
            best[w], along[w] = d[w], s[w]
    return along


def puffer(who, f, P, D, pal, W, H):
    m = jacket(f, P, D, pal, W, H)
    # the trim, straps and buttons on the jacket go gold too: small holes in it that aren't skin or hair are filled
    hole = ndimage.binary_fill_holes(m) & ~m & (f[..., 3] > 40) & (D["head"] > 9)
    lab, n = ndimage.label(hole)
    for k in range(1, n + 1):
        if (lab == k).sum() > 5:  # (a big hole is a buckle or the harness's ring: left as it is)
            hole &= lab != k
    m |= hole & ~of_colour(f, pal["skin"], 30) & ~of_colour(f, pal["hair"], 30)
    L = lum(f)
    a, b, c, d = STEPS[who]
    idx = np.where(L < a, 0, np.where(L < b, 1, np.where(L < c, 2, np.where(L < d, 3, 4))))
    idx[(L > 140) & m] = 4  # (Onyx's white stripes: no stripes on a puffer)
    # the darkest inside the jacket (folds, Ember's seams) a step lighter: only the edge keeps the outline
    inner = ndimage.binary_erosion(m, np.ones((3, 3)))
    idx[inner & (idx == 0)] = 1
    # quilting: a seam every 5 px down the body and every 4 px along the arm
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    if "NECK" in P and "HIP" in P:
        n0, h = P["NECK"], P["HIP"]
        u = (h - n0) / max(np.hypot(*(h - n0)), 1e-6)
        sb = (xx - n0[0]) * u[0] + (yy - n0[1]) * u[1]
    else:
        sb = yy
    sa = arm_axis(P, W, H)
    onarm = D["arm"] + 2 < D["torso"]
    s = np.where(onarm, sa, sb)
    per = np.where(onarm, 4, 5)
    ph = np.floor(s).astype(int) % per
    fill = m & (idx > 0)
    idx = np.where(fill & (ph == 0), np.maximum(idx - 1, 1), idx)
    # puffed out: a new outline one pixel outside the jacket where nothing is drawn, the old outline filled in
    ring = ndimage.binary_dilation(m, np.ones((3, 3))) & (f[..., 3] <= 40)
    if pal["hair"]:
        ring &= ~ndimage.binary_dilation(of_colour(f, pal["hair"], 30), np.ones((3, 3)))
    old = m & (idx == 0) & ndimage.binary_dilation(ring, np.ones((3, 3)))
    idx[old] = 2
    lay = np.zeros((H, W, 4), np.int16)
    g = np.array(GOLD)
    lay[m] = np.concatenate([g[idx[m]], np.full((m.sum(), 1), 255)], 1)
    lay[ring] = (*GOLD[0], 255)
    return lay


# The disco backpack: the pack as a mirror ball, silver tiles fixed to the climber's back (so they turn with him),
# a few lit pink, blue, yellow or lilac by the lights and a few flashing white.
SILVER = hexes("1e2028 4a505c 7a8292 a8b0be d2d8e2 f4f7fb")
GLINT = hexes("ff8fd0 7fe6ff ffe680 c4a2ff")


def disco(who, f, P, D, pal, W, H):
    m = pack_mask(f, P, D, pal, W, H)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    if "NECK" in P and "HIP" in P:
        n0, h = P["NECK"], P["HIP"]
        u = (h - n0) / max(np.hypot(*(h - n0)), 1e-6)
    else:
        n0, u = np.array((W / 2, H / 2)), np.array((0.0, 1.0))
    v = np.array((-u[1], u[0]))
    a = (xx - n0[0]) * u[0] + (yy - n0[1]) * u[1]
    b = (xx - n0[0]) * v[0] + (yy - n0[1]) * v[1]
    ta, tb = np.floor(a / 3).astype(int), np.floor(b / 3).astype(int)
    pa, pb = np.floor(a).astype(int) % 3, np.floor(b).astype(int) % 3
    # brightness from the pack's own shading, spread over the silver ramp
    L = lum(f)
    lo, hi = (np.percentile(L[m], 5), np.percentile(L[m], 95)) if m.any() else (0, 1)
    idx = np.clip(1 + (L - lo) / max(hi - lo, 1) * 3.99, 1, 4).astype(int)
    idx = np.where((pa == 0) | (pb == 0), idx - 1, idx)  # the grout between the tiles
    idx = np.clip(idx, 1, 4)
    edge = m & ndimage.binary_dilation(~m & (f[..., 3] <= 40), np.ones((3, 3)))
    idx[edge] = 0
    lay = np.zeros((H, W, 4), np.int16)
    g = np.array(SILVER)
    lay[m] = np.concatenate([g[idx[m]], np.full((m.sum(), 1), 255)], 1)
    # lit tiles: the middle pixel of some tiles, chosen by the tile's place so a tile keeps its colour as he moves
    hsh = (ta * 73856093 ^ tb * 19349663) & 0xFFFF
    mid = m & ~edge & (pa == 1) & (pb == 1)
    for k, c in enumerate(GLINT):
        w = mid & (hsh % 9 == k)
        lay[w] = (*c, 255)
    w = mid & (hsh % 9 == 5)
    lay[w] = (*SILVER[5], 255)
    return lay


# The penguin slippers: each boot black-blue, its front and sole white, an orange beak at the toe.
PENGUIN = hexes("0e0f16 2b2f48 4a5070 f4f6fb c8cee0 ffa424 c46a10")


def slippers(who, f, P, D, pal, W, H):
    lay = np.zeros((H, W, 4), np.int16)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    L = lum(f)
    for m, a, k in boots(f, P, D, pal, W, H):
        d = (a - k) / max(np.hypot(*(a - k)), 1e-6)
        fwd = np.array((d[1], -d[0]))  # (the toe points forward of the shin: to the right for a climber facing right)
        if fwd[0] < 0 and abs(d[1]) > 0.5:
            fwd = -fwd
        pf = (xx - a[0]) * fwd[0] + (yy - a[1]) * fwd[1]
        pd = (xx - a[0]) * d[0] + (yy - a[1]) * d[1]
        ys, xs = np.nonzero(m)
        fmax = pf[m].max()
        dmid = np.median(pd[m])
        outline = m & (ndimage.binary_dilation(~m & (f[..., 3] <= 40), np.ones((3, 3))) | (L < 30))
        body = m & ~outline
        lay[m] = (*PENGUIN[0], 255)
        shade = np.where(L > np.median(L[body]) if body.any() else L > 0, 2, 1)
        for i in (1, 2):
            w = body & (shade == i)
            lay[w] = (*PENGUIN[i], 255)
        belly = body & (pf >= fmax - 4) & (pd >= dmid - 2)
        lay[belly] = (*PENGUIN[3], 255)
        lay[belly & (pd >= pd[m].max() - 1)] = (*PENGUIN[4], 255)
        # the beak: the boot's frontmost pixel at middle height, and one beside it
        mid = m & (np.abs(pd - (dmid - 1)) <= 1)
        if mid.any():
            j = np.argmax(np.where(mid, pf, -1e9))
            by, bx = np.unravel_index(j, (H, W))
            lay[by, bx] = (*PENGUIN[5], 255)
            tx, ty = int(round(bx + fwd[0])), int(round(by + fwd[1]))
            if 0 <= tx < W and 0 <= ty < H and f[ty, tx, 3] <= 40:
                lay[ty, tx] = (*PENGUIN[6], 255)
    return lay


ITEMS = {"puffer": puffer, "disco": disco, "slippers": slippers}


def dress(who, make, c, i, f, sks):
    """The piece on one frame, or None. Of the skeletons to try, the one that finds the most of the piece: an
    estimate squeezed too small finds little or none of it (the piece's own rules keep the bedroll, the pack and
    what the hands hold out of it whichever is used)."""
    H, W = f.shape[:2]
    best = None
    for P in skeletons(sks, who, c, i, f):
        L = make(who, f, P, parts(P, W, H), PAL[who], W, H)
        if best is None or (L[..., 3] > 0).sum() > (best[..., 3] > 0).sum():
            best = L
    return best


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
    if sheet:
        show(who, L, sheet)


def show(who, L, out):
    """A contact sheet: a few frames of each clip wearing the piece."""
    picks = {}
    for k in L:
        c, i = k.split("/")
        picks.setdefault(c, []).append(int(i))
    tiles = []
    for c in sorted(picks):
        for i in sorted(picks[c])[:: max(1, len(picks[c]) // 3)][:3]:
            f = Image.open(os.path.join(GAME, who, c, f"{i}.png")).convert("RGBA")
            f.alpha_composite(Image.fromarray(L[f"{c}/{i}"].astype(np.uint8)))
            tiles.append(f.crop(f.getbbox()))
    cols = 12
    tw, th = max(t.width for t in tiles) + 4, max(t.height for t in tiles) + 4
    S = Image.new("RGBA", (cols * tw, ((len(tiles) + cols - 1) // cols) * th), (120, 150, 180, 255))
    for n, t in enumerate(tiles):
        S.alpha_composite(t, ((n % cols) * tw + 2, (n // cols) * th + th - 2 - t.height))
    S.resize((S.width * 2, S.height * 2), Image.NEAREST).save(out)


if __name__ == "__main__":
    main()
