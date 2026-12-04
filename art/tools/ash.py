# ash.py : where Ash, Ember's grey cat, is on each of her frames, for the loose thread Ash bats at (js/scene/ash.js).
# Ash is drawn into Ember's frames, so she is found by colour: the largest patch of grey (low colour, middle
# brightness) in the top half of the frame. For each frame: her head (the middle of her top rows), which side of
# her Ember is (1: to the right, by Ember's red hair) and her box. Writes assets/climbers/redcat/ash.json:
#   {"clip/n": [headX, headY, Ember's side (1 right, -1 left), x0, y0, x1, y1]}   (frames with no Ash found are left out)
# python3 art/tools/ash.py          (again after Ember's frames are redrawn)
import os, glob, json
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
DIR = os.path.join(ROOT, "assets", "climbers", "redcat")


def find(path):
    a = np.array(Image.open(path).convert("RGBA")).astype(int)
    H = a.shape[0]
    rgb = a[..., :3]
    grey = (a[..., 3] > 200) & (rgb.max(-1) - rgb.min(-1) < 30) & (rgb.mean(-1) > 60) & (rgb.mean(-1) < 170)
    # (her fur is mottled with darker strokes: close the gaps so she is one patch)
    lab, n = ndimage.label(ndimage.binary_closing(grey, np.ones((3, 3))) & (a[..., 3] > 0))
    if not n:
        return None
    best = None
    for i in range(1, n + 1):
        ys, xs = np.nonzero((lab == i) & grey)
        if len(xs) < 25 or ys.mean() > H * 0.55:
            continue
        if best is None or len(xs) > len(best[0]):
            best = (xs, ys)
    if best is None:
        return None
    xs, ys = best
    top = ys <= ys.min() + 3
    hx, hy = xs[top].mean(), ys[top].mean() + 2
    # which side of her Ember is: her red hair's middle, left or right of Ash's head (Ember's frames face either way)
    hair = (a[..., 3] > 200) & (a[..., 0] > 120) & (a[..., 1] < 70) & (a[..., 2] < 60)
    hys, hxs = np.nonzero(hair[: int(ys.max()) + 1])
    face = (1 if hxs.mean() >= hx else -1) if len(hxs) else (1 if hx >= xs.mean() else -1)
    return [round(float(hx), 1), round(float(hy), 1), face, int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


if __name__ == "__main__":
    out, miss = {}, []
    for f in sorted(glob.glob(os.path.join(DIR, "*", "*.png"))):
        clip, n = os.path.basename(os.path.dirname(f)), os.path.splitext(os.path.basename(f))[0]
        r = find(f)
        if r:
            out[f"{clip}/{n}"] = r
        else:
            miss.append(f"{clip}/{n}")
    json.dump(out, open(os.path.join(DIR, "ash.json"), "w"), separators=(",", ":"))
    print(len(out), "frames with Ash;", len(miss), "without:", " ".join(miss))
