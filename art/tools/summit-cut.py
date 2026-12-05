# summit-cut.py: a map's summit picture for the game, from PixelLab's inpainted summit (see the pinnacle-summit skill)
#   python3 summit-cut.py <inpainted.png> <mask.png> <out.png> [fade]
# Keeps only the repainted area (the mask) and fades its bottom and right edges into the wall under it with an ordered
# dither (pixel art: every pixel is either on or off), so no straight seam shows where the picture ends.
import sys
from PIL import Image
src, mask, out = sys.argv[1:4]
F = int(sys.argv[4]) if len(sys.argv) > 4 else 28
B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
a = Image.open(src).convert("RGBA"); m = Image.open(mask).convert("L")
W, H = a.size; p = a.load(); mp = m.load()
for y in range(H):
    for x in range(W):
        r, g, b, al = p[x, y]
        if mp[x, y] < 128 or al < 128: p[x, y] = (0, 0, 0, 0); continue
        k = min(1, (H - 1 - y) / F, (W - 1 - x) / F)
        if k < 1 and (B[y % 4][x % 4] + 0.5) / 16 > k: p[x, y] = (0, 0, 0, 0)
        else: p[x, y] = (r, g, b, 255)
a.save(out)
top = [next((y for y in range(H) if p[x, y][3]), None) for x in range(W)]
print(a.getbbox(), "top every 8:", [top[x] for x in range(0, W, 8)])
