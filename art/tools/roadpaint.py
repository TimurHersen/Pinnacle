# roadpaint.py: the jeep's road, made real in the painting. Used by roadtrace.py; not run on its own.
#
# A map painting only has paths where its artist happened to draw them, so a road that links six mountains' feet in
# order has stretches with no path under it. smooth() turns a traced road into the curve the jeep drives (the same
# centripetal Catmull-Rom as js/rules/road.js), and paint() draws that curve into the painting wherever it isn't on a
# painted path already: a dirt track two pixels wide in the painting's own path colour with a darker edge on its
# lower side, and a plank bridge wherever it crosses water or lava. report() says, leg by leg, how much of the road
# is on a path the artist painted, how much was painted in, and how many bridges it needed.
import numpy as np

# (what the jeep can't drive through: water (cyan to deep blue) and, on maps that have it, lava)
# (a map whose blues are snow and night names its water's colours instead: [[r, g, b], ...], each within 14)
def hazard(a, kinds, water=None):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    out = np.zeros(r.shape, bool)
    if water:
        out |= (np.abs(a[:, :, None, :] - np.array(water)[None, None]).max(-1) <= 14).any(-1)
    elif "water" in kinds:
        out |= (b - r > 60) & (g - r > 25) & (b > 110) & (r < 110)
    if "lava" in kinds:
        out |= (r > 200) & (b < 110) & (r - b > 130) & (r - g > 25)
    return out


def _span(p0, p1, p2, p3, n):
    # centripetal Catmull-Rom from p1 to p2 (alpha 0.5), n points, p1 included
    P = [np.array(p, float) for p in (p0, p1, p2, p3)]
    t = [0.0]
    for i in range(3):
        t.append(t[-1] + max(1e-3, np.linalg.norm(P[i + 1] - P[i]) ** 0.5))
    out = []
    for k in range(n):
        u = t[1] + (t[2] - t[1]) * k / n
        A1 = (t[1] - u) / (t[1] - t[0]) * P[0] + (u - t[0]) / (t[1] - t[0]) * P[1]
        A2 = (t[2] - u) / (t[2] - t[1]) * P[1] + (u - t[1]) / (t[2] - t[1]) * P[2]
        A3 = (t[3] - u) / (t[3] - t[2]) * P[2] + (u - t[2]) / (t[3] - t[2]) * P[3]
        B1 = (t[2] - u) / (t[2] - t[0]) * A1 + (u - t[0]) / (t[2] - t[0]) * A2
        B2 = (t[3] - u) / (t[3] - t[1]) * A2 + (u - t[1]) / (t[3] - t[1]) * A3
        out.append((t[2] - u) / (t[2] - t[1]) * B1 + (u - t[1]) / (t[2] - t[1]) * B2)
    return out


def smooth(pts, step=0.5):
    # the curve through the points, a point every ~step pixels
    if len(pts) < 2:
        return [list(map(float, p)) for p in pts]
    P = [np.array(p, float) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        n = max(1, int(np.linalg.norm(P[i + 1] - P[i]) / step))
        out += _span(P[i - 1], P[i], P[i + 1], P[i + 2], n)
    out.append(P[-2])
    return [[float(x), float(y)] for x, y in out]


def _frames(curve):
    # each point with its unit direction and the normal pointing down the picture (the track's shaded side)
    c = np.array(curve)
    d = np.gradient(c, axis=0)
    d /= np.maximum(1e-6, np.linalg.norm(d, axis=1))[:, None]
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    n[n[:, 1] < 0] *= -1
    return c, d, n


def paint(img, path, haz, legs, core, shade, plank=((143, 98, 58), (112, 74, 44)), rail=(58, 40, 30)):
    # draws the legs into img (H x W x 3, changed in place); path: where the painting has a path already (left as it
    # is), haz: water/lava. Gives back the mask of what it painted and the number of bridges.
    H, W = path.shape
    done = np.zeros_like(path)
    bridges = 0
    put = lambda x, y, col: (0 <= x < W and 0 <= y < H) and (img.__setitem__((y, x), col) or done.__setitem__((y, x), True))
    for curve in legs:
        c, d, n = _frames(smooth(curve, 0.3))
        wet = np.array([haz[min(H - 1, max(0, int(round(y)))), min(W - 1, max(0, int(round(x))))] for x, y in c])
        # (a bridge runs a little past the water at each end, and two crossings close together are one bridge)
        k = 12
        wet = np.convolve(wet.astype(int), np.ones(2 * k + 1, int), "same") > 0
        bridges += int(np.sum(np.diff(wet.astype(int)) == 1) + wet[0])
        for i, (p, t, m) in enumerate(zip(c, d, n)):
            if wet[i]:
                for j in (-2, -1, 0, 1, 2):
                    q = p + m * j
                    along = int(np.floor((p @ t) / 1.5)) % 2
                    put(int(round(q[0])), int(round(q[1])), plank[along])
                for j in (-3, 3):
                    q = p + m * j
                    put(int(round(q[0])), int(round(q[1])), rail)
        for i, (p, t, m) in enumerate(zip(c, d, n)):
            if wet[i]:
                continue
            for j, col in ((-0.5, core), (0.5, core), (1.5, shade)):
                q = p + m * j
                x, y = int(round(q[0])), int(round(q[1]))
                if not (0 <= x < W and 0 <= y < H) or path[y, x]:
                    continue
                if col is shade and done[y, x]:
                    continue
                put(x, y, col)
    return done, bridges


def report(name, legs, path, haz):
    # per leg: share of the road on a painted path (within a pixel), and the stretches over water/lava
    H, W = path.shape
    near = path.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            near |= np.roll(np.roll(path, dy, 0), dx, 1)
    rows = []
    for sid, curve in legs.items():
        c = smooth(curve, 1.0)
        on = sum(near[min(H - 1, int(round(y))), min(W - 1, int(round(x)))] for x, y in c)
        wet = sum(haz[min(H - 1, int(round(y))), min(W - 1, int(round(x)))] for x, y in c)
        rows.append(f"{sid}: {len(c)}px, {100 * on // max(1, len(c))}% on a painted path, {wet}px over water/lava")
    print(name + "\n  " + "\n  ".join(rows))


def cost_map(a, path, haz, K):
    # what each pixel costs the jeep: a painted path least, open ground more, dark woods more again, water or lava a
    # lot (crossed only where it's narrow, on a bridge), and the mountains outlined by hand in "nogo" (polygons of
    # [x, y] points) so much that the road never goes there
    from PIL import Image, ImageDraw

    lum = a.mean(-1)
    cost = np.full(lum.shape, 3.0)
    cost[lum < K.get("dark", 60)] = 10.0
    cost[path] = 1.0
    cost[haz] = 60.0
    m = Image.new("L", (a.shape[1], a.shape[0]), 0)
    for poly in K.get("nogo", []):
        ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255)
    cost[np.asarray(m) > 0] = 400.0
    return cost
