# clothes.py : builds the game's clothing layers (assets/clothes/) from PixelLab's character_equipment exports.
#
# Each prize (js/data/wardrobe.js) was made as a PixelLab equipment item on Birch (lumberjack) and on Juniper (woman)
# and dressed on their stored animations; the outfit ZIP (api.pixellab.ai/mcp/characters/<id>/outfit) holds, per
# item, a transparent layer for every frame it was dressed on, on the same canvas as the stored frame, and the bare
# stored frames themselves. The game's frames are those stored frames, cut to a clip's own canvas, so each game frame
# is found among them (exactly) and the layer is cut the same way.
#  - soft pieces (a cape, a suit) are dressed on every clip's animation, so every frame has PixelLab's own layer;
#  - rigid pieces (hats) are dressed on idle and climb only. On every other frame the hat is the idle frame's,
#    placed on the head found by PixelLab's skeleton estimate (art/tools/clothes-skel.py: the point between the
#    ears, turned with the neck-to-ears line), and cut where a hand passes in front of it. On climb frames PixelLab's own layer is kept unless its size jumps (it sometimes redraws
#    the hat bigger or smaller from frame to frame), then the tracked one is used.
#  - Onyx (modcut) and Ember (redcat) used to wear those two's layers, shifted to fit; since they were redrawn small
#    (2026-12-17) their pieces come from art/tools/clothes-small.py.
# Output: assets/clothes/<climber>/<item>.png (each frame's layer trimmed and packed) and assets/clothes/index.json:
#   {climber: {item: {"<clip>/<frame>": [sx, sy, w, h, dx, dy]}}}  (dx, dy: where it goes on the game frame)
#
# python3 art/tools/clothes.py lumberjack=<outfit dir> woman=<outfit dir>
import sys, os, glob, json, re, math
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
GAME = os.path.join(ROOT, "assets", "climbers")
OUT = os.path.join(ROOT, "assets", "clothes")
# each game clip and the stored PixelLab animation its frames came from (game-kneel and game-raise hold the game's
# own kneel and raise frames, saved into the characters so they could be dressed too)
CLIPS = {"climb": "wall-climb-v2", "idle": "idle", "cheer": "cheer", "walk": "walk", "work": "camp-work",
         "fall": "fall", "belay": "belay", "yank": "yank", "dangle": "dangle", "tumble": "tumble",
         "rest": "wall-rest-v2", "yes": "wall-yes-v2", "mantle": "mantle-sk", "look": "stand-look",
         "drink": "stand-drink", "land": "land", "sit": "sit-wait", "slump": "slump",
         "kneel": "game-kneel", "raise": "game-raise"}
# game item -> the PixelLab items it is made of (folder name prefix in the ZIP), drawn in this order
ITEMS = {"cone": ["head-traffic-cone-hat"], "explorer": ["head-explorer-hat"], "party": ["head-party-hat"],
         "slippers": ["shoes-penguin-slippers"], "disguise": ["head-disguise-glasses"],
         "earmuffs": ["head-woolly-earmuffs"], "viking": ["head-viking-helmet"], "propeller": ["head-propeller-cap"],
         "flamingo": ["waist-flamingo-ring"], "beard": ["head-giant-frozen-beard"], "disco": ["back-disco-backpack"],
         "puffer": ["top-golden-puffer-jacket"], "cape": ["shoulders-royal-cape"],
         "banana": ["head-legendary-banana-hat"], "chicken": ["top-chicken-suit", "head-chicken-hood"]}
RIGID = {"head", "face"}
# (Onyx and Ember wore Birch's and Juniper's layers until 2026-12-17; redrawn small, they have their own pieces from
# art/tools/clothes-small.py, so nothing is derived now and a run here leaves their entries in index.json alone)
DERIVED = {}
ONLY = [x for x in os.environ.get("ONLY", "").split(",") if x]  # (to rebuild a few items while trying things)


def A(p):
    return np.array(Image.open(p).convert("RGBA")).astype(np.int16)


def frames(d):
    fs = glob.glob(os.path.join(d, "*.png"))
    key = lambda p: int(re.sub(r"\D", "", os.path.basename(p)))
    return [p for p in sorted(fs, key=key)]


def bbox(a):
    ys, xs = np.nonzero(a[..., 3] > 40)
    return (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if len(xs) else None


def place(g, stored):
    """Which stored frame a game frame is, and where it sits on it: (index, dx, dy, error)."""
    gb = bbox(g)
    best = None
    for j, p in enumerate(stored):
        s = A(p)
        sb = bbox(s)
        if sb is None or sb[2] - sb[0] != gb[2] - gb[0] or sb[3] - sb[1] != gb[3] - gb[1]:
            continue
        dx, dy = sb[0] - gb[0], sb[1] - gb[1]
        H, W = g.shape[:2]
        if dx < 0 or dy < 0 or dy + H > s.shape[0] or dx + W > s.shape[1]:
            continue
        e = int(np.abs(s[dy:dy + H, dx:dx + W] - g).sum())
        if best is None or e < best[3]:
            best = (j, dx, dy, e)
    if best:
        return best
    # (a frame touched up after it was made: the stored frame whose shape is nearest, its bottom-left on the frame's)
    for j, p in enumerate(stored):
        s = A(p)
        sb = bbox(s)
        if sb is None:
            continue
        dx, dy = sb[0] - gb[0], sb[3] - gb[3]
        H, W = g.shape[:2]
        if dx < 0 or dy < 0 or dy + H > s.shape[0] or dx + W > s.shape[1]:
            continue
        e = int(((s[dy:dy + H, dx:dx + W, 3] > 40) != (g[..., 3] > 40)).sum()) * 1000
        if best is None or e < best[3]:
            best = (j, dx, dy, e)
    return best


def item_dirs(outfit, prefix):
    """The ZIP folder of a PixelLab item; of two with the same name (one remade), the one that was dressed."""
    ds = sorted(glob.glob(os.path.join(outfit, "items", prefix + "-*")))
    ds.sort(key=lambda d: -len(glob.glob(os.path.join(d, "animations", "*"))))
    return ds[0] if ds else None


def anim_dir(d, anim):
    m = [x for x in glob.glob(os.path.join(d, "animations", anim + "-*")) if re.fullmatch(anim + r"-[0-9a-f]{8}", os.path.basename(x))]
    return os.path.join(m[0], "east") if m else None


def cut(layer, dx, dy, W, H):
    out = np.zeros((H, W, 4), np.int16)
    h, w = layer.shape[:2]
    sub = layer[dy:min(h, dy + H), dx:min(w, dx + W)]
    out[: sub.shape[0], : sub.shape[1]] = sub
    return out


def shift(a, dx, dy):
    out = np.zeros_like(a)
    H, W = a.shape[:2]
    ys, xs = slice(max(0, dy), min(H, H + dy)), slice(max(0, dx), min(W, W + dx))
    yo, xo = slice(max(0, -dy), min(H, H - dy)), slice(max(0, -dx), min(W, W - dx))
    out[ys, xs] = a[yo, xo]
    return out


def turned(img, deg, cx, cy):
    """img turned by deg about (cx, cy), on the same canvas (nearest pixel, as pixel art)."""
    if deg == 0:
        return img
    im = Image.fromarray(img.astype(np.uint8))
    return np.array(im.rotate(deg, resample=Image.NEAREST, center=(cx, cy))).astype(np.int16)


def put(img, pose, W, H):
    """img (on the idle frame) turned by deg about the idle head's point (ax, ay) and moved so that point lands on
    (bx, by), onto a W x H frame."""
    deg, ax, ay, bx, by = pose
    t = turned(img, deg, ax, ay)
    out = np.zeros((H, W, 4), np.int16)
    ys, xs = np.nonzero(t[..., 3] > 0)
    yy, xx = ys + int(round(by - ay)), xs + int(round(bx - ax))
    ok = (yy >= 0) & (yy < H) & (xx >= 0) & (xx < W)
    out[yy[ok], xx[ok]] = t[ys[ok], xs[ok]]
    return out


def skel_head(sk, W, H):
    """The head from a skeleton estimate: the point between the ears, and the neck-to-ears direction in degrees."""
    P = {p["label"]: (p["x"] * W, p["y"] * H) for p in sk}
    ears = [P[k] for k in ("RIGHT EAR", "LEFT EAR") if k in P]
    if not ears or "NECK" not in P:
        return None
    ex, ey = sum(e[0] for e in ears) / len(ears), sum(e[1] for e in ears) / len(ears)
    nx, ny = P["NECK"]
    return ex, ey, math.degrees(math.atan2(ey - ny, ex - nx))


def head_patch(idle0, h0, r=8):
    """The idle frame's head: its pixels within r of the point between the ears, as (ys, xs, colours)."""
    H, W = idle0.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    m = (idle0[..., 3] > 40) & ((yy - h0[1]) ** 2 + (xx - h0[0]) ** 2 <= r * r)
    return np.nonzero(m), idle0[m][:, :3]


def refine(p, patch, f):
    """The skeleton's head pose, set right: the shift (up to 9 px) and turn (up to 16 degrees more) at which the
    idle head lands best on this frame's own head. The skeleton points are close, but a wide hat shows the error."""
    (ys, xs), cols = patch
    deg0, ax, ay, bx, by = p
    H, W = f.shape[:2]
    best = None
    for dd in (0, -8, 8, -16, 16):
        a = math.radians(-(deg0 + dd))  # (PIL's turn, anticlockwise on screen, as in turned())
        ca, sa = math.cos(a), math.sin(a)
        rx = ca * (xs - ax) - sa * (ys - ay)
        ry = sa * (xs - ax) + ca * (ys - ay)
        for dy in range(-9, 10):
            for dx in range(-9, 10):
                X = np.round(rx + bx + dx).astype(int)
                Y = np.round(ry + by + dy).astype(int)
                ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H)
                g = f[Y[ok], X[ok]]
                on = g[:, 3] > 40
                cost = np.abs(g[on, :3] - cols[ok][on]).sum(-1).clip(0, 200).sum() + 200 * ((~on).sum() + (~ok).sum())
                # (a little preference for the skeleton's own guess, so a plain head doesn't drift)
                cost += 15 * (abs(dx) + abs(dy)) + 10 * abs(dd)
                if best is None or cost < best[0]:
                    best = (cost, dd, dx, dy)
    _, dd, dx, dy = best
    return (deg0 + dd, ax, ay, bx + dx, by + dy)


def hands_front(lay, f, idle_shifted):
    """Cut the hat where a hand passes in front: opaque pixels of f inside the hat that the head doesn't explain."""
    if idle_shifted is None:
        return lay
    front = (lay[..., 3] > 0) & (f[..., 3] > 40) & (np.abs(f - idle_shifted).sum(-1) > 160)
    # (a cut of most of the hat is a head found poorly, not a hand: then the hat stays whole)
    if front.sum() > 0.4 * (lay[..., 3] > 0).sum():
        return lay
    lay = lay.copy()
    lay[front] = 0
    return lay


def recolour_propeller(lay):
    """PixelLab drew the propeller cap grey; its panels are coloured here (red, yellow, blue, green across the cap,
    the propeller red), keeping its shading."""
    a = lay.copy()
    m = a[..., 3] > 0
    if not m.any():
        return a
    rgb = a[..., :3].astype(float)
    sat = rgb.max(-1) - rgb.min(-1)
    lum = rgb.mean(-1)
    grey = m & (sat < 64) & (lum > 50)
    ys, xs = np.nonzero(m)
    x0, x1 = xs.min(), xs.max() + 1
    ytop = ys.min()
    PAN = [(214, 52, 52), (240, 196, 40), (52, 110, 214), (60, 170, 80)]
    for y, x in zip(*np.nonzero(grey)):
        k = min(3, int(4 * (x - x0) / max(1, x1 - x0)))
        c = PAN[0] if y < ytop + 3 else PAN[k]
        s = min(1.25, max(0.45, lum[y, x] / 150))
        a[y, x, :3] = np.clip(np.array(c) * s, 0, 255)
    return a


def build_base(who, outfit):
    """{item: {"clip/i": layer (game frame size)}} for a climber PixelLab dressed (Birch or Juniper)."""
    bare = os.path.join(outfit, "bare")
    # where each game frame sits on its stored frame
    pos = {}
    for c, an in CLIPS.items():
        d = anim_dir(bare, an)
        if not d:
            print(who, "no stored", an)
            continue
        st = frames(d)
        for i, gp in enumerate(frames(os.path.join(GAME, who, c))):
            p = place(A(gp), st)
            if p is None or p[3] > 0:
                print(who, c, i, "not exact", p)
            if p:
                pos[(c, i)] = (st[p[0]], p[1], p[2], gp)
    idle0 = A(os.path.join(GAME, who, "idle", "0.png"))
    W0, H0 = idle0.shape[1], idle0.shape[0]
    ip = pos[("idle", 0)]

    def idle_layer(d):
        return cut(A(os.path.join(anim_dir(d, "idle"), os.path.basename(ip[0]))), ip[1], ip[2], W0, H0)

    # the head on each frame, from PixelLab's skeleton estimate (art/tools/clothes-skel.py); a hat keeps its place
    # on the idle frame's head, turned with the head
    sks = json.load(open(os.path.join(ROOT, "art", "clothes", f"skeletons-{who}.json")))
    h0 = skel_head(sks["idle/0"], W0, H0)
    patch = head_patch(idle0, h0)

    def pose(c, i, f):
        h = skel_head(sks.get(f"{c}/{i}", []), f.shape[1], f.shape[0])
        if h is None:
            print(who, c, i, "no head in its skeleton")
            return (0, h0[0], h0[1], h0[0], h0[1])
        # (PIL turns anticlockwise on screen; an angle measured with y down grows clockwise)
        return refine((h0[2] - h[2], h0[0], h0[1], h[0], h[1]), patch, f)

    res = {}
    for item, parts in ITEMS.items():
        if ONLY and item not in ONLY:
            continue
        L = {}
        for part in parts:
            d = item_dirs(outfit, part)
            if not d:
                print(who, item, "missing", part)
                continue
            rigid = part.split("-")[0] in RIGID
            if rigid and not anim_dir(d, "idle"):
                print(who, item, "not dressed yet:", part)
                continue
            if rigid:
                hat0 = idle_layer(d)
                area0 = (hat0[..., 3] > 0).sum()
            for (c, i), (sp, dx, dy, gp) in pos.items():
                f = A(gp)
                H, W = f.shape[:2]
                ad = anim_dir(d, CLIPS[c])
                lay = None
                if ad and os.path.exists(os.path.join(ad, os.path.basename(sp))):
                    lay = cut(A(os.path.join(ad, os.path.basename(sp))), dx, dy, W, H)
                if rigid and (lay is None or abs((lay[..., 3] > 0).sum() - area0) > 0.25 * area0):
                    p = pose(c, i, f)
                    lay = hands_front(put(hat0, p, W, H), f, put(idle0, p, W, H))
                if lay is None:
                    continue
                if item == "propeller":
                    lay = recolour_propeller(lay)
                k = f"{c}/{i}"
                if k in L:
                    m = lay[..., 3] > 0
                    L[k][m] = lay[m]
                else:
                    L[k] = lay
        if not L:
            print(who, item, "nothing to build yet")
            continue
        res[item] = L
        print(who, item, len(L), "frames")
    return res


def build_derived(who, base, layers):
    """A climber drawn over another's poses wears that one's layers, each frame shifted to fit its body."""
    res = {}
    al = {}
    for (k) in {k for L in layers.values() for k in L}:
        c, i = k.split("/")
        a, b = A(os.path.join(GAME, base, c, i + ".png")), A(os.path.join(GAME, who, c, i + ".png"))
        best = None
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                s = ((shift(a, dx, dy)[..., 3] > 40) != (b[..., 3] > 40)).sum()
                if best is None or s < best[0]:
                    best = (s, dx, dy)
        al[k] = best[1:]
    for item, L in layers.items():
        res[item] = {k: shift(v, *al[k]) for k, v in L.items()}
    return res


def save(who, layers, index):
    os.makedirs(os.path.join(OUT, who), exist_ok=True)
    index[who] = {}
    for item, L in layers.items():
        cells = []
        for k in sorted(L, key=lambda k: (k.split("/")[0], int(k.split("/")[1]))):
            b = bbox(L[k])
            if b:
                cells.append((k, L[k][b[1]:b[3], b[0]:b[2]], b[0], b[1]))
        # packed in rows, tallest first, up to 512 px wide
        cells.sort(key=lambda c: -c[1].shape[0])
        x = y = rh = 0
        place_ = {}
        for k, im, dx, dy in cells:
            h, w = im.shape[:2]
            if x + w > 512:
                x, y, rh = 0, y + rh + 1, 0
            place_[k] = (x, y, w, h, int(dx), int(dy))
            x += w + 1
            rh = max(rh, h)
        sheet = np.zeros((y + rh, 512, 4), np.uint8)
        for k, im, dx, dy in cells:
            sx, sy, w, h = place_[k][:4]
            sheet[sy:sy + h, sx:sx + w] = im
        wmax = max((p[0] + p[2] for p in place_.values()), default=1)
        Image.fromarray(sheet[:, :wmax]).save(os.path.join(OUT, who, item + ".png"), optimize=True)
        index[who][item] = {k: list(v) for k, v in sorted(place_.items())}


# the view each piece's icon is taken from: the one that shows all of it (a cape or a backpack from behind, the
# banana from above; the others from the front, where the body hides least)
ICON_VIEW = {"disco": "north", "cape": "north", "banana": "north", "explorer": "north", "party": "south",
             "flamingo": "south"}


def main_parts(a):
    """The piece without the stray bits that show round the body that hid the rest of them (a strap's ends, the far
    side of a ring): pieces under a tenth of the largest one's size are dropped."""
    from scipy import ndimage
    lab, n = ndimage.label(a[..., 3] > 40, structure=np.ones((3, 3)))
    if n < 2:
        return a
    size = ndimage.sum(np.ones(lab.shape), lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(size) if s >= size.max() / 10])
    out = a.copy()
    out[~keep] = 0
    return out


def make_icons(outfit):
    """Each piece's picture for the wardrobe and the prize reveal: one view of it as PixelLab drew it on its own
    (ICON_VIEW, else from the front; a costume of two parts, both), cropped, with a pixel of room, at the climbers'
    own scale."""
    os.makedirs(os.path.join(OUT, "icons"), exist_ok=True)
    for item, parts in ITEMS.items():
        if ONLY and item not in ONLY:
            continue
        lay = None
        for prefix in parts:
            d = item_dirs(outfit, prefix)
            f = d and os.path.join(d, "rotations", ICON_VIEW.get(item, "south") + ".png")
            if not f or not os.path.exists(f):
                continue
            a = A(f)
            if item == "propeller":
                a = recolour_propeller(a)
            if lay is None:
                lay = a
            else:
                over = a[..., 3] > 0
                lay[over] = a[over]
        if lay is not None:
            lay = main_parts(lay)
        b = lay is not None and bbox(lay)
        if not b:
            print("no icon for", item)
            continue
        crop = lay[b[1]:b[3], b[0]:b[2]]
        h, w = crop.shape[:2]
        n = max(w, h) + 2
        sq = np.zeros((n, n, 4), np.uint8)
        sq[(n - h) // 2:(n - h) // 2 + h, (n - w) // 2:(n - w) // 2 + w] = crop
        Image.fromarray(sq).save(os.path.join(OUT, "icons", item + ".png"), optimize=True)


if __name__ == "__main__":
    src = dict(a.split("=", 1) for a in sys.argv[1:])
    index = json.load(open(os.path.join(OUT, "index.json")))
    built = {}
    if "lumberjack" in src:
        make_icons(src["lumberjack"])
    for who, outfit in src.items():
        built[who] = build_base(who, outfit)
        save(who, built[who], index)
    for who, base in DERIVED.items():
        if base in built:
            save(who, build_derived(who, base, built[base]), index)
    json.dump(index, open(os.path.join(OUT, "index.json"), "w"), separators=(",", ":"))
    print("wrote", OUT)
