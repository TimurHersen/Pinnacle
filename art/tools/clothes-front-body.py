# The body prizes on the small climbers' front views (assets/climbers/<who>/south.png), for the wardrobe's try-on:
# the golden puffer, the disco backpack and the penguin slippers, as art/tools/clothes-body.py makes them on the side
# frames, in the same colours and with the same rules (the jacket's brightness on the gold ramp, quilted, puffed out by
# a pixel; the pack's visible parts as mirror-ball tiles; each boot a penguin). There is no skeleton for the front
# view: each piece is its colours inside the box where the front view has it (FRONT_BOX), measured once by eye.
# Writes assets/clothes/<who>/front/<item>.png, the size of the front view, drawn over it by js/ui/wardrobe-panel.js.
# Usage, from the repository root: python3 -I art/tools/clothes-front-body.py [--sheet out.png]
import importlib.util
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("clothes_body", os.path.join(HERE, "clothes-body.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)

WHO = ["modcut", "redcat"]
# x0, x1, y0, y1 (inclusive) of each piece on the front view: the jacket below the chin and above the belt (on Ember
# right of Ash, on her shoulder), the pack's straps and sides, the boots below the trousers
FRONT_BOX = {
    "modcut": {"jacket": (30, 62, 51, 70), "pack": (36, 64, 50, 70), "boots": (32, 58, 82, 92)},
    "redcat": {"jacket": (37, 62, 51, 66), "pack": (35, 64, 36, 72), "boots": (35, 62, 81, 92)},
}

# the mirror ball behind each front view: its middle and half width and height
BALL = {"modcut": (47, 60, 18, 13), "redcat": (49, 59, 17, 13)}


def box(shape, b):
    m = np.zeros(shape[:2], bool)
    x0, x1, y0, y1 = b
    m[y0 : y1 + 1, x0 : x1 + 1] = True
    return m


def jacket(who, f):
    pal = B.PAL[who]
    inbox = box(f.shape, FRONT_BOX[who]["jacket"]) & (f[..., 3] > 40)
    col = B.of_colour(f, pal["jacket"], 6) & inbox
    edge = B.of_colour(f, pal["outline"], 6)
    light = col & ~edge
    # (the biggest patches: a stray dark pixel in the hair or on a glove is not the jacket)
    lab, n = ndimage.label(light)
    sizes = ndimage.sum(light, lab, range(n + 1))
    light &= sizes[lab] >= 6
    near = ndimage.binary_dilation(light, np.ones((3, 3)))
    return light | (col & edge & near)


def puffer(who, f):
    pal = B.PAL[who]
    m = jacket(who, f)
    H, W = f.shape[:2]
    # (the zip and small holes in the jacket go gold too, not skin, hair or the gloves)
    hole = ndimage.binary_fill_holes(m) & ~m & (f[..., 3] > 40)
    lab, n = ndimage.label(hole)
    for k in range(1, n + 1):
        if (lab == k).sum() > 5:
            hole &= lab != k
    m |= hole & ~B.of_colour(f, pal["skin"], 30) & ~B.of_colour(f, pal["hair"], 30)
    L = B.lum(f)
    a, b, c, d = B.STEPS[who]
    idx = np.where(L < a, 0, np.where(L < b, 1, np.where(L < c, 2, np.where(L < d, 3, 4))))
    idx[(L > 140) & m] = 4
    inner = ndimage.binary_erosion(m, np.ones((3, 3)))
    idx[inner & (idx == 0)] = 1
    # quilting: a seam every 5 px down the body (across, from the front)
    yy = np.mgrid[0:H, 0:W][0]
    y0 = FRONT_BOX[who]["jacket"][2]
    seam = m & (idx > 0) & ((yy - y0) % 5 == 4)
    idx = np.where(seam, np.maximum(idx - 1, 1), idx)
    ring = ndimage.binary_dilation(m, np.ones((3, 3))) & (f[..., 3] <= 40)
    if pal["hair"]:
        ring &= ~ndimage.binary_dilation(B.of_colour(f, pal["hair"], 30), np.ones((3, 3)))
    old = m & (idx == 0) & ndimage.binary_dilation(ring, np.ones((3, 3)))
    idx[old] = 2
    lay = np.zeros((H, W, 4), np.int16)
    g = np.array(B.GOLD)
    lay[m] = np.concatenate([g[idx[m]], np.full((m.sum(), 1), 255)], 1)
    lay[ring] = (*B.GOLD[0], 255)
    return lay


def disco(who, f):
    pal = B.PAL[who]
    H, W = f.shape[:2]
    m = B.of_colour(f, pal["pack"], 6) & box(f.shape, FRONT_BOX[who]["pack"]) & ~jacket(who, f)
    if pal["packdark"]:
        dark = B.of_colour(f, pal["packdark"], 6)
        lightp = m & ~dark
        m = lightp | (dark & ndimage.binary_dilation(lightp, np.ones((3, 3))))
    yy, xx = np.mgrid[0:H, 0:W]
    # (from the front the pack hides behind the climber; the mirror ball is big enough to show round them: an oval
    # behind the shoulders and the body, drawn only where nothing of the climber is)
    cx, cy, rx, ry = BALL[who]
    ball = (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1) & (f[..., 3] <= 40)
    m |= ball
    ta, tb = yy // 3, xx // 3
    pa, pb = yy % 3, xx % 3
    L = B.lum(f)
    lo, hi = (np.percentile(L[m], 5), np.percentile(L[m], 95)) if m.any() else (0, 1)
    idx = np.clip(1 + (L - lo) / max(hi - lo, 1) * 3.99, 1, 4).astype(int)
    # (the ball's own pixels shaded as a sphere lit from the upper left)
    nx, ny = (xx - cx) / rx, (yy - cy) / ry
    sph = np.clip(1 + np.round((1 - 0.6 * nx - 0.8 * ny) / 2 * 3), 1, 4).astype(int)
    idx = np.where(ball, sph, idx)
    idx = np.clip(np.where((pa == 0) | (pb == 0), idx - 1, idx), 1, 4)
    edge = m & ndimage.binary_dilation(~m & (f[..., 3] <= 40), np.ones((3, 3)))
    idx[edge] = 0
    lay = np.zeros((H, W, 4), np.int16)
    g = np.array(B.SILVER)
    lay[m] = np.concatenate([g[idx[m]], np.full((m.sum(), 1), 255)], 1)
    hsh = (ta * 73856093 ^ tb * 19349663) & 0xFFFF
    mid = m & ~edge & (pa == 1) & (pb == 1)
    for k, c in enumerate(B.GLINT):
        lay[mid & (hsh % 9 == k)] = (*c, 255)
    lay[mid & (hsh % 9 == 5)] = (*B.SILVER[5], 255)
    return lay


def slippers(who, f):
    """Each boot seen from the front: black-blue with a white face, two dark eyes and an orange beak at the toe."""
    pal = B.PAL[who]
    H, W = f.shape[:2]
    inbox = box(f.shape, FRONT_BOX[who]["boots"])
    col = B.of_colour(f, pal["boots"], 6) & inbox
    lab, n = ndimage.label(col, np.ones((3, 3)))
    dark = (f[..., 3] > 40) & (B.lum(f) < 30) & inbox
    lay = np.zeros((H, W, 4), np.int16)
    P = B.PENGUIN
    for j in range(1, n + 1):
        c = lab == j
        if c.sum() < 5:
            continue
        m = c | (dark & ndimage.binary_dilation(c, np.ones((3, 3))))
        ys, xs = np.nonzero(m)
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        outline = m & (ndimage.binary_dilation(~m, np.ones((3, 3))) | (B.lum(f) < 30))
        lay[m] = (*P[0], 255)
        body = m & ~outline
        lay[body] = (*P[1], 255)
        lay[body & (np.mgrid[0:H, 0:W][1] <= (x0 + x1) // 2 - 1)] = (*P[2], 255)  # (lit from the upper left)
        # the white face: the middle columns from the second row down, its last row shaded
        cx = (x0 + x1) / 2
        xx = np.mgrid[0:H, 0:W][1]
        yy = np.mgrid[0:H, 0:W][0]
        face = body & (np.abs(xx - cx) <= max(1, (x1 - x0) / 2 - 2)) & (yy >= y0 + 2)
        lay[face] = (*P[3], 255)
        lay[face & (yy == y1 - 1)] = (*P[4], 255)
        # eyes on the face's top row, the beak below them in the middle
        fy = ys[face[ys, xs]].min() if face.any() else y0 + 2
        ex = [int(np.floor(cx - 1)), int(np.ceil(cx + 1))]
        for x in ex:
            if face[fy, x]:
                lay[fy, x] = (*P[0], 255)
        for x in range(int(np.floor(cx)), int(np.ceil(cx)) + 1):
            if m[fy + 1, x]:
                lay[fy + 1, x] = (*P[5], 255)
            if m[fy + 2, x] and x == int(round(cx)):
                lay[fy + 2, x] = (*P[6], 255)
    return lay


# where each front view's waist (the ring's middle) and shoulders (the cape's top) are, the body's middle, and how
# far down the cape falls
BODY = {
    "modcut": dict(cx=46.5, waist=68, shoulder=52, half=13, hem=86, collar=(53, 55)),
    "redcat": dict(cx=49.5, waist=66, shoulder=53, half=11, hem=86, collar=(52, 54.5)),
}


def flamingo(who, f):
    """The ring round the waist seen from the front: its near half over the climber, its far half behind, the
    flamingo's neck rising from its front with the head turned to the side."""
    import importlib.util as iu

    H, W = f.shape[:2]
    Wr = B.F  # (the frame helpers; the colours are clothes-wear.py's)
    spec = iu.spec_from_file_location("clothes_wear", os.path.join(HERE, "clothes-wear.py"))
    CW = iu.module_from_spec(spec)
    spec.loader.exec_module(CW)
    b0 = BODY[who]
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    s, t = xx - b0["cx"], yy - b0["waist"]
    a, b, w = b0["half"] + 2.0, 3.6, 2.6
    outer = (s / (a + w)) ** 2 + (t / (b + w)) ** 2 <= 1
    inner = (s / (a - w)) ** 2 + (t / max(b - w, 0.6)) ** 2 < 1
    ring = outer & ~inner
    near = ring & (t > 0.5)
    far = ring & ~near & (f[..., 3] <= 40)
    tc = np.sqrt(np.clip(1 - (s / a) ** 2, 0, 1)) * b * np.where(t > 0, 1, -1)
    off = t - tc
    idx = np.where(off < -1.0, 3, np.where(off > 1.0, 1, 2))
    idx[(off < -1.0) & (off > -2.0) & (s < -2) & (s > -a + 2) & near] = 4
    # the neck from the ring's front, an S up the belly, the head looking right
    pts = [(1.0, b + 1.0), (2.5, b - 3.0), (1.0, b - 6.5), (-0.5, b - 9.0), (0.5, b - 11.5)]
    neck = np.zeros((H, W), bool)
    for (s0, t0), (s1, t1) in zip(pts, pts[1:]):
        for k in np.linspace(0, 1, 10):
            neck |= (s - (s0 + (s1 - s0) * k)) ** 2 + (t - (t0 + (t1 - t0) * k)) ** 2 <= 2.0
    hs, ht = 1.3, b - 12.2
    head = (s - hs) ** 2 + (t - ht) ** 2 <= 4.2
    beak = (s >= hs + 1.2) & (s <= hs + 4.2) & (t >= ht - 0.6) & (t <= ht + 1.4 + 0.5 * (s - hs - 1.2))
    bird = neck | head | beak
    m = near | far | bird
    lay = np.zeros((H, W, 4), np.int16)
    g = np.array(CW.PINK)
    lay[m] = np.concatenate([g[idx[m]], np.full((m.sum(), 1), 255)], 1)
    nh = neck | head
    lay[nh] = (*CW.PINK[2], 255)
    lay[nh & ~np.roll(nh, 1, axis=1)] = (*CW.PINK[3], 255)
    lay[beak & ~nh] = (*CW.BEAK[0], 255)
    lay[beak & ~nh & (s >= hs + 3.0)] = (*CW.BEAK[1], 255)
    lay[(np.abs(s - (hs + 0.3)) <= 0.5) & (np.abs(t - (ht - 0.3)) <= 0.5)] = (*CW.BEAK[1], 255)
    edge = ndimage.binary_dilation(m, np.ones((3, 3))) & ~m
    lay[edge] = (*CW.PINK[0], 255)
    return lay


def cape(who, f):
    """The cape from the front: falling behind the climber from the shoulders, wider at the hem, with the ermine
    collar over the shoulders and a gold clasp at the throat."""
    import importlib.util as iu

    spec = iu.spec_from_file_location("clothes_wear", os.path.join(HERE, "clothes-wear.py"))
    CW = iu.module_from_spec(spec)
    spec.loader.exec_module(CW)
    H, W = f.shape[:2]
    b0 = BODY[who]
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    s, t = xx - b0["cx"], yy - b0["shoulder"]
    L = b0["hem"] - b0["shoulder"]
    half = b0["half"] - 1 + 6 * np.clip(t / L, 0, 1)
    hem = L + 1.2 * np.sin(xx * 0.9)
    m = (t >= 0) & (t <= hem) & (np.abs(s) <= half) & (f[..., 3] <= 40)
    fold = np.sin(xx * 1.25)
    idx = np.clip(np.round(2.2 + 0.9 * fold - 0.6 * (s > 0)), 1, 4).astype(int)
    lay = np.zeros((H, W, 4), np.int16)
    lay[m] = np.concatenate([np.array(CW.RED)[idx[m]], np.full((m.sum(), 1), 255)], 1)
    bottom = m & ~np.roll(m, -1, axis=0)
    lay[m & np.roll(bottom, -1, axis=0)] = (*CW.TRIM[2], 255)
    lay[bottom] = (*CW.TRIM[1], 255)
    edge = m & ndimage.binary_dilation(~m & (f[..., 3] <= 40), np.ones((3, 3))) & ~bottom
    lay[edge] = (*CW.RED[0], 255)
    # the collar: the climber's top two rows across the shoulders, not the head or the hands
    c0, c1 = b0["collar"]
    sh = (f[..., 3] > 40) & (np.abs(s) <= b0["half"] - 1) & (yy >= c0) & (yy <= c1)
    pal = B.PAL[who]
    sh &= B.of_colour(f, pal["jacket"], 6) | B.of_colour(f, pal["pack"], 6) | B.of_colour(f, pal["outline"], 6)
    lay[sh] = (*CW.ERMINE[2], 255)
    lay[sh & (np.round(xx).astype(int) % 3 == 0) & (yy >= c0 + 1)] = (*CW.ERMINE[0], 255)
    lay[(np.abs(s) <= 0.6) & (yy >= c1) & (yy <= c1 + 1.2)] = (*CW.TRIM[2], 255)
    return lay


ITEMS = {"puffer": puffer, "disco": disco, "slippers": slippers, "flamingo": flamingo, "cape": cape}


def main():
    sheet = sys.argv[sys.argv.index("--sheet") + 1] if "--sheet" in sys.argv else None
    tiles = []
    for who in WHO:
        src = os.path.join("assets", "climbers", who, "south.png")
        f = np.array(Image.open(src).convert("RGBA")).astype(int)
        row = [Image.fromarray(f.astype(np.uint8))]
        for item, make in ITEMS.items():
            lay = make(who, f).astype(np.uint8)
            Image.fromarray(lay).save(os.path.join("assets", "clothes", who, "front", f"{item}.png"))
            im = Image.fromarray(f.astype(np.uint8))
            im.alpha_composite(Image.fromarray(lay))
            row.append(im)
        tiles.append(row)
        print(who, ", ".join(ITEMS))
    if sheet:
        w = 96
        S = Image.new("RGBA", (w * (len(ITEMS) + 1), w * len(tiles)), (120, 150, 180, 255))
        for r, row in enumerate(tiles):
            for k, im in enumerate(row):
                S.alpha_composite(im, (k * w, r * w))
        S.resize((S.width * 4, S.height * 4), Image.NEAREST).save(sheet)


if __name__ == "__main__":
    main()
