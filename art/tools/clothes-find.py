# clothes-find.py : where things are on a small climber's frame, for art/tools/clothes-body.py (2026-12-17).
#
# Each climber's colours by what they are, the skeleton estimate's points and how far each pixel lies from the body's
# parts, and from those the jacket, the backpack and the boots; an in-between's skeleton from its two keys'.
import os
import sys

import numpy as np
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib

C = importlib.import_module("clothes")
ROOT = os.path.join(HERE, "..", "..")
GAME = os.path.join(ROOT, "assets", "climbers")

def hexes(s):
    return [tuple(int(h[i : i + 2], 16) for i in (0, 2, 4)) for h in s.split()]


# Each climber's colours by what they are (from idle/0 and a look over every clip).
PAL = {
    "modcut": {
        "jacket": hexes(
            "3a4c65 293551 121934 222944 0a0b1b 0d132c 171c35 172145 354255 f6f8fc dee2ea b1b6d1 c8c9d1 9cadbf 030409 1a1620"
        ),
        "pack": hexes("676040 433d2b 4b4632 5e583f 393223 2d291f 34322c 4e443b"),
        "boots": hexes("57392f 3a2823 48322c 2b160c"),
        # the bedroll's own blues (it shares the jacket's 3a4c65)
        "roll": hexes("536375 3f5266 4f6e86 43607a 3f5773"),
        "rollmid": hexes("3a4c65"),
        "stripe": hexes("f6f8fc dee2ea c8c9d1 b1b6d1"),
        "pants": [],
        "thin": 2,
        "packdark": [],
        # (Onyx's black hair is the jacket's outline colour: the jacket keeps well clear of his head)
        "headr": 9,
        # (the jacket's outline colours: a jacket pixel only beside the jacket's other colours, as the hair has them)
        "outline": hexes("030409 0a0b1b 1a1620"),
        "ash": [],
        "skin": hexes("d2906a b97d5d ac7255 a66748 936145 835c4a"),
        "hair": [],
    },
    "redcat": {
        "jacket": hexes("131215 1b181e 2a272d 1e1e21 383335 050101 030409 080301"),
        "pack": hexes("9e7638 c79a45 9b713d b58e49 a88455 c39d5e 836545 775532 604528 6d523c 473628 38241c 31211f"),
        "boots": hexes("a7502a d98246 ad6b43 884a2c 673926 c0734f 240f0a"),
        "roll": [],
        "rollmid": [],
        "stripe": [],
        "pants": hexes("3a434b 2d353e 47555e"),
        "thin": 3,
        "packdark": hexes("473628 38241c 31211f"),
        "headr": 4,
        "outline": hexes("050101 030409 080301"),
        "ash": hexes("625d61 4a4a4e 555155 6e7079 8c929c bfc1c5"),
        "skin": hexes("eda983 e9a082 cf9466 fae9e2"),
        "hair": hexes("ac321d bd4428 4d130c 6b1c10 42130b 7e2317 641411 551310 a33220"),
    },
}

SEGS = {
    "torso": [("NECK", "HIP")],
    "arm": [
        ("RIGHT SHOULDER", "RIGHT ELBOW"),
        ("RIGHT ELBOW", "RIGHT ARM"),
        ("LEFT SHOULDER", "LEFT ELBOW"),
        ("LEFT ELBOW", "LEFT ARM"),
    ],
    "leg": [("HIP", "RIGHT KNEE"), ("RIGHT KNEE", "RIGHT LEG"), ("HIP", "LEFT KNEE"), ("LEFT KNEE", "LEFT LEG")],
}


def points(sk, W, H):
    P = {p["label"]: np.array((p["x"] * W, p["y"] * H)) for p in sk}
    hips = [P[k] for k in ("RIGHT HIP", "LEFT HIP") if k in P]
    if hips:
        P["HIP"] = sum(hips) / len(hips)
    return P


def seg_dist(xx, yy, a, b):
    """Distance of every pixel from the segment a-b, and where along it (0 at a, 1 at b)."""
    d = b - a
    L2 = max(float(d @ d), 1e-6)
    t = ((xx - a[0]) * d[0] + (yy - a[1]) * d[1]) / L2
    tc = t.clip(0, 1)
    return np.hypot(xx - (a[0] + tc * d[0]), yy - (a[1] + tc * d[1])), t


def parts(P, W, H):
    """For each body part, the distance of every pixel from it (the nearest of its segments)."""
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    out = {}
    for name, segs in SEGS.items():
        ds = [seg_dist(xx, yy, P[a], P[b])[0] for a, b in segs if a in P and b in P]
        out[name] = np.min(ds, 0) if ds else np.full((H, W), 1e9)
    # where along the spine (0 at the neck, 1 at the hips): the jacket starts at the neck
    if "NECK" in P and "HIP" in P:
        out["spine"] = seg_dist(xx, yy, P["NECK"], P["HIP"])[1]
    else:
        out["spine"] = np.zeros((H, W))
    # the sleeves: the arms short of the hand (a cup or a pick in the hand is not the jacket)
    ds = []
    for a, b in SEGS["arm"]:
        if a in P and b in P:
            d, t = seg_dist(xx, yy, P[a], P[b])
            ds.append(np.where(t <= (1 if "SHOULDER" in a else 0.8), d, 1e9))
    out["sleeve"] = np.min(ds, 0) if ds else np.full((H, W), 1e9)
    hs = [np.hypot(xx - P[k][0], yy - P[k][1]) for k in ("RIGHT ARM", "LEFT ARM") if k in P]
    out["hand"] = np.min(hs, 0) if hs else np.full((H, W), 1e9)
    ears = [P[k] for k in ("RIGHT EAR", "LEFT EAR", "NOSE") if k in P]
    if ears:
        c = sum(ears) / len(ears)
        out["head"] = np.hypot(xx - c[0], yy - c[1])
    else:
        out["head"] = np.full((H, W), 1e9)
    return out


def of_colour(f, cols, tol=0):
    m = np.zeros(f.shape[:2], bool)
    for c in cols:
        m |= np.abs(f[..., :3] - np.array(c)).sum(-1) <= tol
    return m & (f[..., 3] > 40)


def lum(f):
    return f[..., 0] * 0.3 + f[..., 1] * 0.59 + f[..., 2] * 0.11


def backside(P, pack, W, H):
    """How far each pixel lies behind the torso's line, towards the backpack (negative: in front). The bedroll on
    top of Onyx's pack is the jacket's blue, so the jacket stops a few pixels behind the spine."""
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    if "NECK" not in P or "HIP" not in P:
        return np.zeros((H, W))
    a, b = P["NECK"], P["HIP"]
    d = (b - a) / max(np.hypot(*(b - a)), 1e-6)
    n = np.array((-d[1], d[0]))
    ys, xs = np.nonzero(pack)
    if len(xs):
        c = np.array((xs.mean(), ys.mean()))
        if (c - (a + b) / 2) @ n < 0:
            n = -n
    elif n[0] > 0:
        n = -n
    return (xx - a[0]) * n[0] + (yy - a[1]) * n[1]


def jacket(f, P, D, pal, W, H):
    """The jacket's pixels: its colours on the torso (not behind the spine towards the pack) or the sleeves, and
    every jacket-coloured pixel joined to those (a few skeleton estimates lose an arm raised over the head). Not Ash,
    and on Onyx not a patch of blue that is mostly the bedroll's. An outline pixel is the jacket's only beside a
    jacket pixel."""
    pack = of_colour(f, pal["pack"], 6)
    back = backside(P, pack, W, H)
    col = of_colour(f, pal["jacket"], 6)
    if pal["ash"]:
        # (Ash is the big patch of grey; a grey pixel or two on the jacket is its shine)
        g = of_colour(f, pal["ash"], 6)
        lab, n = ndimage.label(g, np.ones((3, 3)))
        big = [k for k in range(1, n + 1) if (lab == k).sum() >= 30]
        col &= ~ndimage.binary_dilation(np.isin(lab, big), np.ones((5, 5)))
    # (not the trousers, where a leg is nearer than the body and arms, nor a hand and what it holds)
    if pal["pants"]:
        # (Ember's trousers are shaded with the jacket's blacks: a black pixel among their blue-greys is theirs, which
        # holds even where her skeleton estimate is poor)
        pants = of_colour(f, pal["pants"], 6)
        col &= ndimage.convolve(pants.astype(int), np.ones((3, 3)), mode="constant") < 3
    col &= ~((D["leg"] + 1 < np.minimum(D["torso"], D["arm"])) & (D["leg"] <= 5) & (D["spine"] > 1))
    col &= D["hand"] > 3
    edge = of_colour(f, pal["outline"], 6)
    light = col & ~edge
    above = np.zeros_like(light)
    if pal["roll"]:
        # (above the neck on Onyx is the bedroll's end, unless an arm is there)
        above = light & ~((D["spine"] >= -0.05) | (D["sleeve"] <= 3))
        light &= ~above
    seed = light & (((D["torso"] <= 7) & (D["head"] > pal["headr"])) | (D["sleeve"] <= 4))
    if not pal["stripe"]:
        # (Ember's black is worn by nothing else but Ash's outline, kept out above: any patch of it big enough is
        # the jacket, where the skeleton estimate loses an arm raised over her head)
        lab, n = ndimage.label(light)
        sizes = ndimage.sum(light, lab, range(n + 1))
        seed |= light & (sizes[lab] >= 12)
    # patches of the jacket's colours (side by side, not corner to corner, so the jacket and the bedroll stay apart):
    # the jacket is the patches the skeleton puts on the body; on Onyx a patch mostly of the bedroll's own blues, or
    # one mostly of the blue they share (3a4c65: the bedroll's middle tone, a rare highlight on the jacket), is the
    # bedroll. Well behind the spine is the pack, the bedroll's end or an arm hidden by them: a patch is cut there,
    # unless it shows the jacket's white stripe (an arm swung back, which shows).
    roll = of_colour(f, pal["roll"], 6) & (D["leg"] > 4) if pal["roll"] else np.zeros_like(light)
    rollmid = of_colour(f, pal["rollmid"], 3) if pal["roll"] else roll
    stripe = of_colour(f, pal["stripe"], 6) if pal["stripe"] else roll
    lab, n = ndimage.label(light | roll)
    keep = np.zeros_like(light)
    for k in np.unique(lab[seed & ((back <= 8) | (D["sleeve"] <= 4))]):
        if k == 0:
            continue
        c = lab == k
        if pal["roll"] and ((c & roll).sum() > 0.2 * c.sum() or (c & rollmid).sum() > 0.3 * c.sum()):
            continue
        if pal["stripe"] and (c & stripe).sum() > 0.5 * c.sum():
            # (a patch mostly white is not the jacket with its stripe: a cloud of breath an in-between drew)
            continue
        keep |= c if (c & stripe).sum() >= 3 else c & (back <= 8)
    if pal["stripe"]:
        # (a sleeve with its stripe touching the jacket is the jacket, where the skeleton estimate loses an arm
        # raised in front of the face)
        # (also above the neck, cut off at first as the bedroll's end)
        lab2, _ = ndimage.label(light | roll | above)
        for _ in range(2):
            near = ndimage.binary_dilation(keep, np.ones((3, 3)))
            for k in np.unique(lab2[near & ~keep & (light | roll | above)]):
                c = lab2 == k
                if k == 0 or not 3 <= (c & stripe).sum() <= 0.5 * c.sum():
                    continue
                if (c & roll).sum() > 0.2 * c.sum() or (c & rollmid).sum() > 0.3 * c.sum():
                    continue
                keep |= c
    light = (light | above) & keep
    # (a narrow line running off the jacket, one pixel wide or two on Ember, away from the body and the sleeves is a
    # mug's rim or a tool's handle in the glove; one along the body is the jacket between the arm and the straps)
    body = ndimage.binary_dilation(ndimage.binary_opening(light, np.ones((pal["thin"], pal["thin"]))), np.ones((3, 3)))
    thin, n = ndimage.label(light & ~body, np.ones((3, 3)))
    for k in range(1, n + 1):
        c = thin == k
        if D["torso"][c].mean() > 7 and D["sleeve"][c].mean() > 3:
            light &= ~c
    near = ndimage.binary_dilation(light, np.ones((3, 3)))
    return light | (col & edge & near)


def pack_mask(f, P, D, pal, W, H):
    """The backpack's pixels: its colours behind the spine, less the jacket and the hair; Ember's darkest pack browns
    are also her hair's outline, so they count only beside the pack's lighter colours."""
    m = of_colour(f, pal["pack"], 6) & ~jacket(f, P, D, pal, W, H)
    # (behind the spine and off the face: Ember's jacket trim and her amber eyes share the pack's tans)
    behind = m & (backside(P, m, W, H) > -2) & (D["head"] > 6)
    # (where the skeleton's spine runs through the pack, a tumble, the pack is its colours off the face)
    m = behind if behind.sum() >= 0.6 * m.sum() else m & (D["head"] > 6) & (D["leg"] > 4) & (D["arm"] > 3)
    if pal["packdark"]:
        dark = of_colour(f, pal["packdark"], 6)
        lightp = m & ~dark
        m = lightp | (dark & ndimage.binary_dilation(lightp, np.ones((3, 3))))
        if pal["hair"]:
            m &= ~ndimage.binary_dilation(of_colour(f, pal["hair"], 30), np.ones((3, 3))) | lightp
    return m


def boots(f, P, D, pal, W, H):
    """Each boot: its pixels (a patch of the boots' colours, with its dark outline), and the ankle and knee of the
    leg nearest it (where the skeleton estimate lost the foot, straight down from the boot's middle)."""
    col = of_colour(f, pal["boots"], 6) & (D["head"] > 12)
    col &= ~pack_mask(f, P, D, pal, W, H)
    lab, n = ndimage.label(col, np.ones((3, 3)))
    edge = (f[..., 3] > 40) & (lum(f) < 30) & (D["head"] > 12)
    low = np.nonzero(f[..., 3] > 40)[0].max() - 14
    out = []
    for j in range(1, n + 1):
        c = lab == j
        if c.sum() < 5:
            continue
        cy, cx = [v.mean() for v in np.nonzero(c)]
        best = None
        for side in ("RIGHT", "LEFT"):
            a, k = P.get(side + " LEG"), P.get(side + " KNEE")
            if a is not None and k is not None:
                d = np.hypot(cx - a[0], cy - a[1])
                if d <= 8 and (best is None or d < best[0]):
                    best = (d, a, k)
        if best is None and cy < low:
            continue  # (the boots' colours on the harness or the hands, away from the feet)
        a, k = (best[1], best[2]) if best else (np.array((cx, cy - 2)), np.array((cx, cy - 12)))
        out.append([c | (edge & ndimage.binary_dilation(c, np.ones((3, 3)))), a, k])
    return out


def anchor(f):
    """The head's place in a frame (as inbetween-install.py's anchors(): the middle of its top row)."""
    ys, xs = np.nonzero(f[..., 3] > 40)
    top = xs[ys == ys.min()]
    return np.array((top.mean(), ys.min()))


def skeletons(sks, who, c, i, f):
    """The frame's skeleton points to try (none: left bare). An in-between has none of its own: its two keys'
    skeletons, each moved with the head, and between them one weighed by how far it lies between them (a quarter,
    half or three quarters of the way)."""
    H, W = f.shape[:2]
    if not c.endswith("x"):
        sk = sks.get(f"{c}/{i}")
        return [points(sk, W, H)] if sk else []
    clip = c[:-1]
    keys = C.frames(os.path.join(GAME, who, clip))
    k, u = i // 3, (i % 3 + 1) / 4
    Ps = []
    for kk in (k, (k + 1) % len(keys)):
        sk = sks.get(f"{clip}/{kk}")
        if sk:
            Q = points(sk, W, H)
            sh = anchor(f) - anchor(C.A(keys[kk]))
            Ps.append({n: v + sh for n, v in Q.items()})
    if len(Ps) == 2 and set(Ps[0]) == set(Ps[1]):
        Ps.insert(0, {n: (1 - u) * Ps[0][n] + u * Ps[1][n] for n in Ps[0]})
    return Ps
