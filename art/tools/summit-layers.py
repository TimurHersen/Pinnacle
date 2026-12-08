# summit-layers.py: a summit for the game from a painted mockup frame (see the summit notes in art/summit/README.md)
#   python3 summit-layers.py <dir> <name>
# <dir> holds the frame the summit was painted into (bg.png: the game's backdrop alone; <name>-painted.png: the same
# frame with the wall and the new summit; <name>-mask.png: where it was painted), the outlines it was painted from (<name>-rock.png: the rock the climbers
# stand on, <name>-deco.png: monuments standing on top of it) and frame.json (the crop the summit takes, and the
# climbing face's x in every row of the frame). It writes <name>.png (the rock: the game's ground is its top) and
# <name>-deco.png (the monuments, drawn over the rock and behind the climbers), both the size of the crop.
# The picture keeps only what was painted (what differs from the backdrop), nothing left of the climbing face (so the
# climbers' hands and boots meet the rock), and ends at the bottom along the rock's own dark cracks, so the wall
# carries on under it without a straight seam.
import json, sys
from PIL import Image, ImageFilter

d, name = sys.argv[1], sys.argv[2]
J = json.load(open(f"{d}/frame.json"))
X, Y, W, H = J["crop"]
edge = J["edge"]
B0, B1 = J["band"]  # the rows (frame) the bottom edge may run in
paint = Image.open(f"{d}/{name}-painted.png").convert("RGB").load()
bg = Image.open(f"{d}/bg.png").convert("RGB").load()
grow = lambda im, k: im.filter(ImageFilter.MaxFilter(k))
rockM = Image.open(f"{d}/{name}-rock.png").convert("L")
rockIn = rockM.load()
# (the outline's top in each column: a monument is what stands above it)
rtop = [next((y for y in range(rockM.height) if rockIn[x, y]), rockM.height) for x in range(rockM.width)]
decoM = Image.open(f"{d}/{name}-deco.png").convert("L")
deco = grow(decoM, 5).load()
# (what PixelLab repainted: everything else in the crop is the backdrop or the wall it was painted onto)
painted = Image.open(f"{d}/{name}-mask.png").convert("L").load()

# the bottom edge: in each column the darkest row of the band (a crack), kept within 2 rows of its neighbour's
lum = lambda p: p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11
rows = list(range(B0, B1 + 1))
cost = [[lum(paint[X + x, y]) for y in rows] for x in range(W)]
acc = [cost[0][:]]
for x in range(1, W):
    prev = acc[-1]
    acc.append([cost[x][i] + min(prev[j] for j in range(max(0, i - 2), min(len(rows), i + 3))) for i in range(len(rows))])
cut = [0] * W
i = min(range(len(rows)), key=lambda k: acc[-1][k])
for x in range(W - 1, -1, -1):
    cut[x] = rows[i]
    if x:
        prev = acc[x - 1]
        i = min(range(max(0, i - 2), min(len(rows), i + 3)), key=lambda k: prev[k])

out = {k: Image.new("RGBA", (W, H), (0, 0, 0, 0)) for k in ("rock", "deco")}
po = {k: v.load() for k, v in out.items()}
for y in range(H):
    for x in range(W):
        fx, fy = X + x, Y + y
        p, b = paint[fx, fy], bg[fx, fy]
        if fx < edge[fy] or fy > cut[x]:
            continue
        if not painted[fx, fy]:
            continue
        # (inside the rock's outline it is rock, whatever its colour; round its edges and on the monuments, only what
        # differs from the backdrop: grey granite can match the grey mountains behind it)
        new = sum(abs(p[c] - b[c]) for c in range(3)) >= 48
        if deco[fx, fy] and fy < rtop[fx] - 1:
            if new:
                po["deco"][x, y] = p + (255,)
        elif rockIn[fx, fy] or new:
            po["rock"][x, y] = p + (255,)
# (a lone pixel in the sky is noise, not rock)
for k in po:
    a = out[k].getchannel("A")
    solo = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    for y in range(H):
        for x in range(W):
            if po[k][x, y][3] and not solo.getpixel((x, y)):
                po[k][x, y] = (0, 0, 0, 0)
# (the rock is one piece: anything painted apart from it, like the flag the mockup had, which the game draws itself,
# goes)
def body(im):
    a, w, h = im.load(), im.width, im.height
    seen, best = set(), []
    for y0 in range(h):
        for x0 in range(w):
            if a[x0, y0][3] and (x0, y0) not in seen:
                part, todo = [], [(x0, y0)]
                seen.add((x0, y0))
                while todo:
                    x, y = todo.pop()
                    part.append((x, y))
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            q = (x + dx, y + dy)
                            if 0 <= q[0] < w and 0 <= q[1] < h and q not in seen and a[q][3]:
                                seen.add(q)
                                todo.append(q)
                if len(part) > len(best):
                    best = part
    keep = set(best)
    for y in range(h):
        for x in range(w):
            if a[x, y][3] and (x, y) not in keep:
                a[x, y] = (0, 0, 0, 0)
body(out["rock"])
out["rock"].save(f"{d}/{name}.png")
out["deco"].save(f"{d}/{name}-deco-layer.png")
top = [next((y for y in range(H) if po["rock"][x, y][3]), None) for x in range(W)]
print(name, "rock", out["rock"].getbbox(), "deco", out["deco"].getbbox())
print("ground every 10:", [top[x] for x in range(0, W, 10)])
