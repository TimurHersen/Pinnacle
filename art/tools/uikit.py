# uikit.py : draws the pixel-art pieces of the game's UI kit (the owner's cozy wooden reference, 2026-12-14), as
# nine-slice images the css stretches round any box with border-image (css/kit-tokens.css): the carved wooden frame
# round a window, the cream plaque of a title or a button, the red and green buttons, an inventory slot and its
# chosen state, the ribbon a name sits on, a progress bar's track. Each is drawn from its depth into the shape
# (0 = the outline), so the corners round off and every bevel keeps one pixel width.
#
#   python3 art/tools/uikit.py        -> assets/ui/kit/<name>.png, and a preview sheet art/ui/kit-sheet.png
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
OUT = os.path.join(ROOT, "assets", "ui", "kit")
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(ROOT, "art", "ui"), exist_ok=True)
hx = lambda s: tuple(int(s[i : i + 2], 16) for i in (1, 3, 5)) + (255,)


def shape(w, h, r):
    # a rounded rectangle, and each pixel's depth into it (0 on the edge)
    m = [[True] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            cx = r - 0.5 if x < r else (w - r - 0.5 if x >= w - r else x)
            cy = r - 0.5 if y < r else (h - r - 0.5 if y >= h - r else y)
            if (x < r or x >= w - r) and (y < r or y >= h - r):
                m[y][x] = (x - cx) ** 2 + (y - cy) ** 2 <= (r - 0.1) ** 2 + 0.6
    INF = 99
    d = [[0 if m[y][x] else -1 for x in range(w)] for y in range(h)]
    # depth = steps (4-neighbour) to the outside
    from collections import deque

    q = deque()
    for y in range(h):
        for x in range(w):
            if m[y][x]:
                d[y][x] = INF
                if x in (0, w - 1) or y in (0, h - 1) or any(
                    not m[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < w and 0 <= y + dy < h
                ):
                    d[y][x] = 0
                    q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and d[ny][nx] == INF:
                d[ny][nx] = d[y][x] + 1
                q.append((nx, ny))
    return d


def side(x, y, w, h):
    # which edge a pixel is nearest: t b l r
    c = {"t": y, "b": h - 1 - y, "l": x, "r": w - 1 - x}
    return min(c, key=c.get)


def draw(name, w, h, r, paint):
    d = shape(w, h, r)
    im = Image.new("RGBA", (w, h))
    px = im.load()
    for y in range(h):
        for x in range(w):
            if d[y][x] >= 0:
                c = paint(d[y][x], x, y, side(x, y, w, h))
                if c:
                    px[x, y] = hx(c) if isinstance(c, str) else c
    im.save(os.path.join(OUT, name + ".png"))
    return im


# the carved wooden frame: outline, a light lip, wood with grain running along the edge, a dark groove, outline
GRAIN = [(3, 1), (4, 5), (5, 2), (3, 7), (6, 4), (4, 9), (5, 11), (3, 13)]


def wood(dd, x, y, s):
    if dd == 0:
        return "#2b170c"
    if dd == 1:
        return "#d39a5e" if s in "tl" else "#7a4826"
    if dd == 2:
        return "#b97a43"
    if dd <= 6:
        along = x if s in "tb" else y
        streak = any(dd == g and (along + k * 3) % 11 in (0, 1, 2) for k, (g, _) in enumerate(GRAIN[:3]))
        return "#7e4c27" if streak else "#9c6236"
    if dd == 7:
        return "#6a3d1f"
    if dd == 8:
        return "#2b170c"
    if dd == 9:
        return "#c9a874"
    return None


# the cream plaque: outline, a bright top lip, cream, a darker band at the bottom for its thickness
def plaque(fill, lip, base, ink):
    def p(dd, x, y, s):
        if dd == 0:
            return ink
        if s == "b" and dd <= 3:
            return base
        if dd == 1 and s in "tl":
            return lip
        return fill

    return p


def flat(fill, lip, ink):
    # pressed: the band gone, the lip dark (pushed in)
    def p(dd, x, y, s):
        if dd == 0:
            return ink
        if dd == 1 and s in "tl":
            return lip
        return fill

    return p


def slot(fill, shade, lip, ink):
    # a recessed slot: shadow inside its top and left, light inside its bottom and right
    def p(dd, x, y, s):
        if dd == 0:
            return ink
        if dd <= 2:
            return shade if s in "tl" else lip
        return fill

    return p


pieces = [
    ("wood", 30, 30, 4, wood),
    ("plaque", 24, 24, 3, plaque("#f4e3bf", "#fff6de", "#cfae7c", "#4a2c17")),
    ("plaque-down", 24, 24, 3, flat("#ead5a8", "#c7a271", "#4a2c17")),
    ("red", 24, 24, 3, plaque("#b9473a", "#e0786a", "#7c2a20", "#3a140d")),
    ("red-down", 24, 24, 3, flat("#a63e32", "#7c2a20", "#3a140d")),
    ("green", 24, 24, 3, plaque("#6f9d48", "#9cc96f", "#46702a", "#1f3311")),
    ("green-down", 24, 24, 3, flat("#638f3f", "#46702a", "#1f3311")),
    ("slot", 20, 20, 3, slot("#e7cf9f", "#c19a66", "#f6e6c4", "#8a6238")),
    ("slot-on", 20, 20, 3, slot("#f8ebcd", "#e7c46c", "#fff6de", "#8a5a18")),
    ("card", 20, 20, 3, slot("#f2e0ba", "#f8ecd2", "#dcc394", "#c9a978")),
    ("track", 16, 12, 4, slot("#6b4423", "#4a2c17", "#83572f", "#2b170c")),
]
sheet = []
for name, w, h, r, p in pieces:
    sheet.append(draw(name, w, h, r, p))

# the ribbon a name sits on: a cream band with folded tails at each end (the tails in the side slices)
def ribbon():
    w, h = 56, 22
    im = Image.new("RGBA", (w, h))
    pxl = im.load()
    ink, cream, lip, base, fold = hx("#4a2c17"), hx("#f4e3bf"), hx("#fff6de"), hx("#cfae7c"), hx("#b48c58")
    for y in range(h):
        for x in range(w):
            # the band: from x 8 to w-9, y 2..h-3; the tails: x 0..9, y 6..h-1, notched
            band = 8 <= x <= w - 9 and 2 <= y <= h - 5
            tl = x <= 10 and 7 <= y <= h - 1 and not (x <= 3 and abs(y - (7 + h - 1) / 2) < (4 - x) * 0.9)
            tr = x >= w - 11 and 7 <= y <= h - 1 and not (w - 1 - x <= 3 and abs(y - (7 + h - 1) / 2) < (4 - (w - 1 - x)) * 0.9)
            if band:
                pxl[x, y] = cream
            elif tl or tr:
                pxl[x, y] = fold
    # outlines: any filled pixel next to an empty one
    src = im.copy().load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] and any(
                not (0 <= x + dx < w and 0 <= y + dy < h) or not src[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
            ):
                pxl[x, y] = ink
    for x in range(9, w - 9):
        pxl[x, 3] = lip
        pxl[x, h - 6] = base
        pxl[x, h - 7] = base
    im.save(os.path.join(OUT, "ribbon.png"))
    return im


sheet.append(ribbon())
S = Image.new("RGBA", (sum(i.width + 6 for i in sheet), max(i.height for i in sheet)), (40, 60, 40, 255))
x = 0
for i in sheet:
    S.alpha_composite(i, (x, 0))
    x += i.width + 6
S.resize((S.width * 6, S.height * 6), Image.NEAREST).save(os.path.join(ROOT, "art", "ui", "kit-sheet.png"))
print("kit:", ", ".join(n for n, *_ in pieces), "ribbon")

# the decorated frame for the main windows: the same carved wood with an ivy sprig grown over its top left corner
# and a tuft of meadow flowers at its bottom right (both drawn by PixelLab after the owner's reference, 2026-12-14,
# kept in art/ui/vine.png and art/ui/flowers.png). Its slices are large so the decorations sit in the corners:
# top 40, right 42, bottom 26, left 36 (css/kit-tokens.css --wk-wood-deco).
def deco():
    W = H = 104
    d = shape(W, H, 4)
    im = Image.new("RGBA", (W, H))
    pxl = im.load()
    for y in range(H):
        for x in range(W):
            if d[y][x] >= 0:
                c = wood(d[y][x], x, y, side(x, y, W, H))
                if c:
                    pxl[x, y] = hx(c)
    vine = Image.open(os.path.join(ROOT, "art", "ui", "vine.png")).convert("RGBA")
    flow = Image.open(os.path.join(ROOT, "art", "ui", "flowers.png")).convert("RGBA")
    im.alpha_composite(vine, (1, 1))
    im.alpha_composite(flow, (W - flow.width - 3, H - flow.height - 2))
    im.save(os.path.join(OUT, "wood-deco.png"))
    # (the decorations alone, for the smooth frames of css/kit-tokens.css: drawn over the frame as a border image)
    only = Image.new("RGBA", (W, H))
    only.alpha_composite(vine, (1, 1))
    only.alpha_composite(flow, (W - flow.width - 3, H - flow.height - 2))
    only.save(os.path.join(OUT, "deco.png"))
    # (the flowers alone, either side of the title's sign)
    flow.save(os.path.join(OUT, "flowers.png"))
    return im


deco()
print("wood-deco")
