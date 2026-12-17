# Replaced 2026-12-17 by art/tools/refkit.py, which draws these pieces clean; kept to show where they came from.
# Cuts the wardrobe's materials out of the owner's component sheet (docs/redesign/references/01) as nine-slice images:
# the four corners kept whole, one plain strip of each edge and of the middle, the dark sheet behind made transparent.
import sys
from collections import deque
import numpy as np
from PIL import Image
# (run from the repository root: python3 art/tools/refslice.py)
SRC = 'docs/redesign/references/01-component-sheet.png'
OUT = 'assets/ui/ref/'
im = np.array(Image.open(SRC).convert('RGB')).astype(int)
BG = np.array([45, 48, 61])
def trim(box):
    x0, y0, x1, y1 = box
    m = np.abs(im[y0:y1, x0:x1] - BG).sum(2) > 60
    ys, xs = np.where(m)
    return x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1
def alpha(a):
    h, w, _ = a.shape
    out = np.dstack([a, np.full((h, w), 255)])
    near = np.abs(a - BG).sum(2) < 70
    seen = np.zeros((h, w), bool)
    q = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or seen[y, x] or not near[y, x]:
            continue
        seen[y, x] = True
        out[y, x, 3] = 0
        q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return out
def nine(name, box, c, sx=None, e=24, sy=None, ey=None):
    x0, y0, x1, y1 = trim(box)
    a = im[y0:y1, x0:x1]
    h, w, _ = a.shape
    sx = c + 2 if sx is None else sx
    cols = list(range(c)) + list(range(sx, sx + e)) + list(range(w - c, w))
    rows = list(range(h)) if sy is None else list(range(c)) + list(range(sy, sy + ey)) + list(range(h - c, h))
    b = alpha(a)[np.ix_(rows, cols)]
    Image.fromarray(b.astype('uint8'), 'RGBA').save(OUT + name + '.png')
    print(name, (x0, y0, x1, y1), 'size', (x1 - x0, y1 - y0), '->', b.shape[1], b.shape[0], 'slice', c)
nine('plaque', (30, 215, 495, 284), 20, sx=120, e=40)
nine('panel', (545, 14, 1090, 228), 30, sx=200, e=60, sy=80, ey=40)
nine('tab-gold', (1112, 18, 1331, 92), 16, sx=17, e=7)
nine('tab', (1332, 18, 1526, 92), 16, sx=17, e=10)
nine('red', (18, 398, 292, 468), 16, sx=18, e=12)

# the board's tiles, whole (each tile is one size): a plain one and the picked (gold) one with their pieces painted
# out (the middle filled with the tile's own colour), and the empty one with its faint mountain as drawn
def tile(name, box, inset=None):
    t = im[box[1]:box[3], box[0]:box[2]].copy()
    if inset:
        h, w, _ = t.shape
        ring = np.concatenate([t[inset - 3:inset, inset:w - inset].reshape(-1, 3), t[h - inset:h - inset + 3, inset:w - inset].reshape(-1, 3)])
        t[inset:h - inset, inset:w - inset] = np.median(ring, 0)
    Image.fromarray(t.astype('uint8')).save(OUT + name + '.png')
    print(name, box, t.shape[1], t.shape[0])
tile('tile', (1233, 110, 1323, 199), 9)
tile('tile-gold', (1131, 106, 1229, 202), 17)
tile('tile-empty', (1418, 302, 1504, 388))

# the title's cream button (CONTINUE), its rim and rivets; the middle from the plain strip left of its arrow
nine('cream', (18, 464, 292, 530), 16, sx=18, e=12)

# the question card's answers, cut straight from the card (they sit on its cream, so nothing is made transparent):
# a plain one (Berlin) and the picked one in gold (Paris), the middle from the plain strip left of the word
def nine_raw(name, box, c, sx, e, mirror=False):
    a = im[box[1]:box[3], box[0]:box[2]]
    h, w, _ = a.shape
    # (mirror: the left corner is the right one turned round, where the picked answer's diamond covers its own)
    left = list(range(w - 1, w - c - 1, -1)) if mirror else list(range(c))
    cols = left + list(range(sx, sx + e)) + list(range(w - c, w))
    Image.fromarray(a[:, cols].astype('uint8')).save(OUT + name + '.png')
    print(name, box, '->', len(cols), h, 'slice', c)
nine_raw('ans', (98, 788, 338, 833), 12, 14, 30)
nine_raw('ans-gold', (372, 788, 618, 833), 12, 30, 30, mirror=True)
