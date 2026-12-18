# The level map's stop plaque as a card of old paper (the owner, 2026-12-18: "the cards for the mountains in the
# reference are more like old paper"): a mottled parchment with a soft burnt edge, a dark brown outline, rounded
# corners and a light top. A 9-slice picture, slice 7, shown at two screen pixels a pixel (css/summit-map-stops.css);
# its middle repeats, so the mottling never stretches.
#   python3 art/tools/paperplaque.py assets/ui/ref/paper.png
import random
import sys

from PIL import Image

S = 20  # the picture's size; slice 7 leaves a 6x6 middle that repeats
INK = (74, 46, 24, 255)
BURN = (184, 140, 82, 255)
BURN2 = (160, 116, 64, 255)
EDGE = (214, 178, 118, 255)
PAPER = (241, 224, 184, 255)
LIGHT = (249, 238, 212, 255)
SHADE = (226, 203, 152, 255)
SPECK = (230, 210, 166, 255)

im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
px = im.load()
rnd = random.Random(7)


def inside(x, y, r):
    # a square with its corners cut round (radius r)
    if not (0 <= x < S and 0 <= y < S):
        return False
    cx = r if x < r else S - 1 - r if x > S - 1 - r else x
    cy = r if y < r else S - 1 - r if y > S - 1 - r else y
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 1


for y in range(S):
    for x in range(S):
        if not inside(x, y, 4):
            continue
        # how far in from the outline: 0 the outline, 1 the burnt rim, 2 the edge's tan, then paper
        d = min(
            (k for k in range(4) if not all(inside(x + dx, y + dy, 4) for dx in (-k - 1, 0, k + 1) for dy in (-k - 1, 0, k + 1))),
            default=9,
        )
        if d == 0:
            c = INK
        elif d == 1:
            c = BURN2 if rnd.random() < 0.3 else BURN
        elif d == 2:
            c = EDGE if rnd.random() < 0.7 else BURN
        else:
            c = PAPER
            if y == 3:
                c = LIGHT
            elif y == S - 4:
                c = SHADE
        px[x, y] = c
# the middle (rows and columns 7..12): a few specks, placed so the tile repeats without a seam
for x, y in ((8, 8), (11, 9), (9, 11), (12, 12)):
    px[x, y] = SPECK
im.save(sys.argv[1])
print("saved", sys.argv[1])
