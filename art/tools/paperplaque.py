# The level map's paper and stars, drawn after the owner's Summit Map reference (2026-12-18: "I want the paper to
# look like this, like in the reference picture. The stars also"):
#   paper.png     a soft peach card with rounded corners, a thin brown outline, a light line under the top edge, a
#                 thicker warm brown band along the bottom (the card's thickness) and little curls in the corners. A
#                 9-slice picture, slice 9, one pixel a CSS pixel (css/summit-map.css, css/summit-map-stops.css).
#   star-on.png   a fat rounded gold star: dark brown outline, light on the upper left facets, orange on the lower
#                 right, a pale yellow middle and a white glint.
#   star-off.png  the same star not won yet: flat greyish taupe, no outline, sunk into the paper.
#   python3 art/tools/paperplaque.py assets/ui/ref
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt

OUT = sys.argv[1]
rnd = random.Random(7)


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5)) + (255,)


# ---------- the paper ----------
S = 32
INK, INK_LOW = rgb("#5c4538"), rgb("#3d2b24")
TOP = rgb("#fbeed2")
PAPER = [rgb("#f5dcb8"), rgb("#f2d6b0"), rgb("#f7e0bf")]
SIDE, SIDE2 = rgb("#e6c39b"), rgb("#efd2ad")
BAND = [rgb("#e2bf9b"), rgb("#cfa27c"), rgb("#b88761"), rgb("#9e6f4f")]
CURL = rgb("#b48e72")
R = 6


def inside(x, y):
    cx = R if x < R else S - 1 - R if x > S - 1 - R else x
    cy = R if y < R else S - 1 - R if y > S - 1 - R else y
    return (x - cx) ** 2 + (y - cy) ** 2 <= R * R + 2


def ring(x, y):
    # how many pixels in from the outline (1, 2), for the paper's warm darker rim
    for k in (1, 2):
        if not all(inside(x + dx, y + dy) for dx, dy in ((k + 1, 0), (-k - 1, 0), (0, k + 1), (0, -k - 1))):
            return k
    return 0


paper = Image.new("RGBA", (S, S), (0, 0, 0, 0))
p = paper.load()
for y in range(S):
    for x in range(S):
        if not inside(x, y):
            continue
        edge = not all(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if edge:
            c = INK_LOW if y > S / 2 else INK
        elif y >= S - 5:
            c = BAND[min(3, y - (S - 5))]
        elif not inside(x, y - 2) and y < S / 2:
            c = TOP
        elif ring(x, y) == 1:
            c = SIDE
        elif ring(x, y) == 2:
            c = SIDE2
        else:
            c = PAPER[0] if rnd.random() < 0.75 else PAPER[1 + (rnd.random() < 0.5)]
        p[x, y] = c
# little curls in the corners, as on a card that has been carried about
for x, y in ((3, 3), (4, 3), (3, 4), (S - 4, 3), (S - 5, 3), (S - 4, 4), (3, S - 8), (4, S - 7), (S - 4, S - 8), (S - 5, S - 7)):
    p[x, y] = CURL
paper.save(os.path.join(OUT, "paper.png"))


# ---------- the stars ----------
N = 26
K = 16  # drawn this many times bigger, rounded, then brought down to whole pixels


def star_mask():
    big = Image.new("L", (N * K, N * K), 0)
    d = ImageDraw.Draw(big)
    cx, cy = N * K / 2, N * K * 0.55
    ro, ri = N * K * 0.54, N * K * 0.3
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = ro if i % 2 == 0 else ri
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d.polygon(pts, fill=255)
    # (round the points: blur, then keep what is more than half in)
    big = big.filter(ImageFilter.GaussianBlur(K * 1.7)).point(lambda v: 255 if v > 118 else 0)
    return np.array(big.resize((N, N), Image.BOX)) > 120


m = star_mask()
dist = distance_transform_edt(m)
gy, gx = np.gradient(dist - distance_transform_edt(~m))
OUTL = rgb("#46301a")
LIGHT, BODY, BODY_LOW, SHADE, DEEP = rgb("#fff0a6"), rgb("#ffd75a"), rgb("#f8c343"), rgb("#ef9f2c"), rgb("#d97c1e")
on = Image.new("RGBA", (N, N), (0, 0, 0, 0))
off = Image.new("RGBA", (N, N), (0, 0, 0, 0))
po, pf = on.load(), off.load()
for y in range(N):
    for x in range(N):
        if not m[y, x]:
            continue
        d = dist[y, x]
        # (gx, gy point inward; an edge facing the upper left light has its inward normal pointing down right)
        n = np.array([gx[y, x], gy[y, x]])
        n = n / (np.linalg.norm(n) + 1e-6)
        lit = (n[0] + n[1]) * 0.7
        if d <= 1.5:
            c = OUTL
        elif d <= 3.2:
            c = LIGHT if lit > 0.25 else DEEP if lit < -0.45 else SHADE if lit < -0.05 else BODY
        else:
            c = BODY if y < N * 0.55 else BODY_LOW
        po[x, y] = c
        pf[x, y] = rgb("#b59c89") if d <= 1.5 else rgb("#c0a794")
# a white glint on the upper left
for x, y in ((9, 10), (10, 9), (9, 11)):
    if m[y, x] and dist[y, x] > 1.5:
        po[x, y] = rgb("#ffffff")
on.save(os.path.join(OUT, "star-on.png"))
off.save(os.path.join(OUT, "star-off.png"))
print("saved paper.png, star-on.png, star-off.png in", OUT)
