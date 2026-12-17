# ledgegrade.py: recolour a camp ledge into its wall's colours: each rock pixel takes the wall colour at the same
# brightness rank; moss and grass (green-dominant pixels) stay. python3 -I ledgegrade.py <wall.png> <ledge.png> <out.png>
import sys
import numpy as np
from PIL import Image
wall = np.array(Image.open(sys.argv[1]).convert("RGB")).reshape(-1, 3).astype(float)
led = Image.open(sys.argv[2]).convert("RGBA"); a = np.array(led).astype(float)
lum = lambda p: p[..., 0] * 0.3 + p[..., 1] * 0.59 + p[..., 2] * 0.11
green = lambda p: (p[..., 1] >= p[..., 0] * 0.88) & (p[..., 1] > p[..., 2] + 10)
w = wall[~green(wall)]; w = w[np.argsort(lum(w))]
rock = (a[..., 3] > 0) & ~green(a[..., :3])
L = lum(a[..., :3])[rock]
rank = np.searchsorted(np.sort(L), L, side="left") / max(1, len(L) - 1)
a[..., :3][rock] = w[np.clip(((0.04 + rank * 0.84) * (len(w) - 1)).astype(int), 0, len(w) - 1)]
Image.fromarray(a.astype(np.uint8)).save(sys.argv[3])
