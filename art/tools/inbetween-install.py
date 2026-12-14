# inbetween-install.py : puts the in-between poses drawn by art/tools/inbetween.py into the game.
#
#   python3 art/tools/inbetween-install.py <in-dir> <climber>[,...] <clip>[,...] [--sheet out.png]
#
# For every climber and clip: <in-dir>/<who>/<clip>/<k>-<j>.png (j 1..3) is copied to
# assets/climbers/<who>/<clip>x/<k*3+j-1>.png (js/scene/inbetween.js reads them there), only when every pair of
# the clip is there (a clip is in-betweened whole or not at all). Each in-between is cut to its clip's canvas
# (they come back at the size they were sent). Clothing: each in-between wears the layer of its nearer neighbour
# frame, moved by how far the part it sits on moved between the two pictures (the head for a hat or glasses, the
# boots for shoes, the body's middle for the rest), written into assets/clothes/index.json as "<clip>x/<i>".
# The model redraws the whole figure for every in-between, so its fine detail (plaid, stitching, shading) would
# shimmer from frame to frame; steady() holds it to the two keyframes: where both keys agree the key's pixel is kept,
# a pixel close to a key's is that key's, and the rest snap to the keys' own palette.
# Patches the model adds beside the figure (a dust streak, a puff) are cut off first (clean()).
# Each pair is judged before it goes in (judge()): rejected when an in-between brings colours its keys don't have
# (more than 3% of its pixels: a white face, a breath puff, a symbol) or when the poses the game plays wander off
# the way between the keys (the outline's path through them more than WANDER px longer than the step itself). A
# rejected pair holds its first key in all three places, which plays exactly as the clip did without in-betweens.
# Clips played once (OPEN) have no pair from the last frame back to the first.
# With --sheet, a contact sheet of each clip in play order (frames and in-betweens interleaved) for a look.
import sys, os, json, re, shutil
import numpy as np
from PIL import Image, ImageChops

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
A = os.path.join(ROOT, "assets", "climbers")
CL = os.path.join(ROOT, "assets", "clothes", "index.json")
src, whos, clips = sys.argv[1], sys.argv[2].split(","), sys.argv[3].split(",")
sheet = sys.argv[sys.argv.index("--sheet") + 1] if "--sheet" in sys.argv else None
# the slot of each wardrobe piece, read from js/data/wardrobe.js
W = open(os.path.join(ROOT, "js", "data", "wardrobe.js")).read()
SLOT = {m.group(1): m.group(2) for m in re.finditer(r'id:\s*"([^"]+)"[^{}]*?slot:\s*"([^"]+)"', W, re.S)}


def anchors(im):
    # where the head, the boots and the body's middle are in a picture (opaque pixels)
    a = im.split()[3].point(lambda v: 255 if v > 40 else 0)
    bb = a.getbbox()
    px = a.load()
    w = im.width
    top = [x for x in range(w) if px[x, bb[1]]] or [bb[0]]
    bot = [x for x in range(w) if px[x, bb[3] - 1]] or [bb[0]]
    return {"head": (sum(top) / len(top), bb[1]), "feet": (sum(bot) / len(bot), bb[3]), "mid": ((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2)}


def clean(im, a, b, grow=6):
    # the model sometimes adds things beside the figure (a dust streak under a step, a breath puff): keep only the
    # opaque patches that touch where the two keys are (their silhouettes grown by a few pixels)
    al = np.array(im)[:, :, 3] > 127
    near = (np.array(a)[:, :, 3] > 127) | (np.array(b)[:, :, 3] > 127)
    for _ in range(grow):
        g = near.copy()
        g[1:] |= near[:-1]
        g[:-1] |= near[1:]
        g[:, 1:] |= near[:, :-1]
        g[:, :-1] |= near[:, 1:]
        near = g
    keep = np.zeros_like(al)
    seen = np.zeros_like(al)
    H, W = al.shape
    for y0, x0 in np.argwhere(al):
        if seen[y0, x0]:
            continue
        patch, todo, seen[y0, x0] = [], [(y0, x0)], True
        while todo:
            y, x = todo.pop()
            patch.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < H and 0 <= xx < W and al[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True
                    todo.append((yy, xx))
        if any(near[y, x] for y, x in patch):
            for y, x in patch:
                keep[y, x] = True
    arr = np.array(im)
    arr[~keep] = 0
    return Image.fromarray(arr)


def align(im, a, b):
    # the model draws each in-between a pixel or two off its keys, which would jitter the figure; slide it (up to 3 px)
    # to sit best on the parts of the body both keys share (the ones that don't move between them)
    A, B = a.split()[3].point(lambda v: 255 if v > 127 else 0), b.split()[3].point(lambda v: 255 if v > 127 else 0)
    core = ImageChops.logical_and(A.convert("1"), B.convert("1"))
    m = im.split()[3].point(lambda v: 255 if v > 127 else 0).convert("1")
    score = lambda d: np.array(ImageChops.logical_and(ImageChops.offset(m, *d), core)).sum() - 0.5 * (abs(d[0]) + abs(d[1]))
    d = max(((x, y) for x in range(-3, 4) for y in range(-3, 4)), key=score)
    out = Image.new("RGBA", im.size)
    out.paste(im, d)
    return out


def steady(im, a, b, u):
    P, A, B = im.load(), a.load(), b.load()
    pal = sorted({tuple(q[:3]) for k in (a, b) for q in np.array(k).reshape(-1, 4).tolist() if q[3] > 127})
    near = {}
    d = lambda p, q: sum(abs(p[i] - q[i]) for i in range(3))
    for y in range(im.height):
        for x in range(im.width):
            p = P[x, y]
            if p[3] <= 127:
                P[x, y] = (0, 0, 0, 0)
                continue
            pa, pb = A[x, y], B[x, y]
            if pa[3] > 127 and pb[3] > 127 and d(pa, pb) <= 24:
                P[x, y] = (pa if u < 0.5 else pb)[:3] + (255,)
                continue
            key = next((q for q in (pa, pb) if q[3] > 127 and d(q, p) <= 48), None)
            if key:
                P[x, y] = key[:3] + (255,)
                continue
            if p[:3] not in near:
                near[p[:3]] = min(pal, key=lambda q: sum((q[i] - p[i]) ** 2 for i in range(3)))
            P[x, y] = near[p[:3]] + (255,)
    return im


OPEN = {"mantle"}
WANDER = 6
# which in-betweens the game plays for each clip (js/scene/inbetween.js USE: 1 the middle one, 3 all three)
JS = open(os.path.join(ROOT, "js", "scene", "inbetween.js")).read()
USE = {m.group(1): int(m.group(2)) for m in re.finditer(r"(\w+): (\d)", re.search(r"USE = \{([^}]*)\}", JS).group(1))}


def outline(im):
    a = np.array(im)[:, :, 3] > 127
    e = a.copy()
    e[1:-1, 1:-1] = a[1:-1, 1:-1] & ~(a[:-2, 1:-1] & a[2:, 1:-1] & a[1:-1, :-2] & a[1:-1, 2:])
    return np.argwhere(e)


def step(a, b):
    # how far the outline moves from a to b: the 95th percentile of each outline pixel's distance to the other's
    P, Q = outline(a), outline(b)
    d = lambda X, Y: np.sqrt(((X[:, None, :] - Y[None, :, :]) ** 2).sum(-1)).min(1)
    return float(np.percentile(np.concatenate([d(P, Q), d(Q, P)]), 95))


def foreign(im, a, b):
    # the share of an in-between's pixels whose colour is far from every colour of its two keys
    pal = np.unique(np.concatenate([np.array(k)[np.array(k)[:, :, 3] > 127][:, :3] for k in (a, b)]), axis=0).astype(int)
    px = np.array(im)[np.array(im)[:, :, 3] > 127][:, :3].astype(int)
    return float((np.abs(px[:, None, :] - pal[None, :, :]).sum(-1).min(1) > 60).mean()) if len(px) else 1.0


def judge(clip, raw, ims, a, b):
    if max(foreign(r, a, b) for r in raw) > 0.03:
        return "colours"
    played = [ims[1]] if USE.get(clip, 3 if clip in OPEN else 1) == 1 else ims
    ab = step(a, b)
    if any(step(a, x) + step(x, b) - ab > WANDER for x in played):
        return "wanders"
    return None


part = lambda slot: "head" if slot in ("head", "face") else "feet" if slot == "shoes" else "mid"
clothes = json.load(open(CL))
frames_for_sheet = []
for who in whos:
    for clip in clips:
        d = os.path.join(A, who, clip)
        n = len([f for f in os.listdir(d) if f.endswith(".png")])
        pairs = n - 1 if clip in OPEN else n
        if not all(os.path.exists(os.path.join(src, who, clip, f"{k}-{j}.png")) for k in range(pairs) for j in (1, 2, 3)):
            print("skip", who, clip, "(not every pair is drawn yet)")
            continue
        size = Image.open(os.path.join(d, "0.png")).size
        out = os.path.join(A, who, clip + "x")
        os.makedirs(out, exist_ok=True)
        base = [Image.open(os.path.join(d, f"{k}.png")).convert("RGBA") for k in range(n)]
        bA = [anchors(im) for im in base]
        seq, held = [], []
        for k in range(pairs):
            a, b = base[k], base[(k + 1) % n]
            raw, ims = [], []
            for j in (1, 2, 3):
                im = Image.open(os.path.join(src, who, clip, f"{k}-{j}.png")).convert("RGBA")
                if im.size != size:
                    c = Image.new("RGBA", size)
                    c.paste(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2))
                    im = c
                # (hard edges: the model sometimes leaves a faint fringe; pixel art has none)
                r, g, bl, al = im.split()
                im = Image.merge("RGBA", (r, g, bl, al.point(lambda v: 255 if v >= 128 else 0)))
                im = clean(im, a, b)
                raw.append(im)
                ims.append(steady(align(im, a, b), a, b, j / 4))
            why = judge(clip, raw, ims, a, b)
            if why:
                held.append(f"{k} ({why})")
                ims = [a.copy() for _ in range(3)]
            seq += [a, ims[1]]
            for j, im in zip((1, 2, 3), ims):
                i = k * 3 + j - 1
                im.save(os.path.join(out, f"{i}.png"))
                # clothing: the nearer neighbour's layer, moved with the part it sits on (a held pair: its key's)
                near = k if (j < 2 or why) else (k + 1) % n
                ia = anchors(im)
                for item, frames in clothes.get(who, {}).items():
                    e = frames.get(f"{clip}/{near}")
                    if not e:
                        continue
                    p = part(SLOT.get(item, "top"))
                    dx = round(ia[p][0] - bA[near][p][0])
                    dy = round(ia[p][1] - bA[near][p][1])
                    frames[f"{clip}x/{i}"] = [e[0], e[1], e[2], e[3], e[4] + dx, e[5] + dy]
        if held:
            print("  held", who, clip, "pairs", ", ".join(held))
        print("installed", who, clip, (pairs - len(held)) * 3, "in-betweens,", len(held), "pairs held", flush=True)
        frames_for_sheet.append((who, clip, seq))
json.dump(clothes, open(CL, "w"), separators=(",", ":"))
if sheet and frames_for_sheet:
    rows = frames_for_sheet
    cw = max(s[0].width for _, _, s in rows)
    ch = max(s[0].height for _, _, s in rows)
    cols = max(len(s) for _, _, s in rows)
    S = Image.new("RGBA", (cols * cw * 2, len(rows) * ch * 2), (110, 140, 210, 255))
    for r, (_, _, seq) in enumerate(rows):
        for c, im in enumerate(seq):
            S.alpha_composite(im.resize((im.width * 2, im.height * 2), Image.NEAREST), (c * cw * 2, r * ch * 2))
    S.save(sheet)
    print("sheet", sheet)
