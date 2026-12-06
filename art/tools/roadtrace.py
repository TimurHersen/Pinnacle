# roadtrace.py [map shape ...]: trace each map's road along the dirt paths painted in its picture, from the knots in
# art/maps/road-knots.json, and write js/data/road-paths.js (the points the jeep drives, leg by leg).
#
# road-knots.json: { "<map>|<shape>": { "start": [x,y], "<stop id>": [[x,y], ...], ... } }: for each stop in the map's
# order, the knots the road goes through from the stop before (the start, for the first), the last knot being where
# the jeep parks. A knot only has to be on the right painted path: where the painting's paths are tan dirt (the rule
# in dirt() below), each knot is moved onto the nearest dirt pixel and the road between two knots is the cheapest way
# along the dirt (a pixel off the dirt costs OFF times one on it, so the road crosses a tree drawn over the path but
# never cuts across the grass; a knot [x, y, 0] is reached straight, for a stretch with no painted path). Where a map's paths are not tan (snow, rock), lay the knots closer: between them the
# road runs straight, and js/rules/road.js smooths it.
import json, sys, os, heapq, shutil
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from roadpaint import cost_map, hazard, paint, report, smooth  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
OFF = 14
SNAP = 9


def dirt(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (r >= g) & (g > b) & (r - b >= 35) & (r - b <= 110) & (r >= 110) & (r <= 215) & (g - b >= 15)


def snap(m, p):
    x, y = int(round(p[0])), int(round(p[1]))
    best = None
    for dy in range(-SNAP, SNAP + 1):
        for dx in range(-SNAP, SNAP + 1):
            X, Y = x + dx, y + dy
            if 0 <= Y < m.shape[0] and 0 <= X < m.shape[1] and m[Y, X]:
                d = dx * dx + dy * dy
                if best is None or d < best[0]:
                    best = (d, X, Y)
    return [best[1], best[2]] if best else [x, y]


def cheapest(cost, a, b):
    # Dijkstra over the pixels, 8 neighbours, within a box around the two knots (so it stays quick)
    H, W = cost.shape
    pad = 90
    x0, x1 = max(0, min(a[0], b[0]) - pad), min(W - 1, max(a[0], b[0]) + pad)
    y0, y1 = max(0, min(a[1], b[1]) - pad), min(H - 1, max(a[1], b[1]) + pad)
    dist = {tuple(a): 0.0}
    prev = {}
    q = [(0.0, a[0], a[1])]
    goal = tuple(b)
    while q:
        d, x, y = heapq.heappop(q)
        if (x, y) == goal:
            break
        if d > dist.get((x, y), 1e18):
            continue
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if not dx and not dy:
                    continue
                X, Y = x + dx, y + dy
                if not (x0 <= X <= x1 and y0 <= Y <= y1):
                    continue
                nd = d + cost[Y, X] * (1.4142 if dx and dy else 1.0)
                if nd < dist.get((X, Y), 1e18):
                    dist[(X, Y)] = nd
                    prev[(X, Y)] = (x, y)
                    heapq.heappush(q, (nd, X, Y))
    out = [goal]
    while out[-1] != tuple(a):
        out.append(prev[out[-1]])
    return [list(p) for p in reversed(out)]


def unspur(pts):
    # (a knot a little off the painted path makes the road go out to it and come back the same way: wherever the
    # road comes back within a pixel or two of where it was, the loop between is cut out)
    out = []
    for p in pts:
        for k in range(len(out) - 4, -1, -1):
            if abs(out[k][0] - p[0]) <= 2 and abs(out[k][1] - p[1]) <= 2:
                del out[k + 1 :]
                break
        out.append(p)
    return out


def thin(pts, eps=1.2):
    # Ramer-Douglas-Peucker: the fewest points that stay within eps of the traced line
    if len(pts) < 3:
        return pts
    A, B = np.array(pts[0], float), np.array(pts[-1], float)
    L = np.hypot(*(B - A)) or 1.0
    d = [abs((B[0] - A[0]) * (A[1] - p[1]) - (A[0] - p[0]) * (B[1] - A[1])) / L for p in pts[1:-1]]
    i = int(np.argmax(d)) + 1
    if d[i - 1] <= eps:
        return [pts[0], pts[-1]]
    return thin(pts[: i + 1], eps)[:-1] + thin(pts[i:], eps)


def trace(key, K, orders):
    m_id, shape = key.split("|")
    # (traced on the painting as its artist left it, art/maps/src; the game's copy in assets/maps gets the road painted in)
    a = np.asarray(Image.open(os.path.join(ROOT, f"art/maps/src/{m_id}-{shape}.png")).convert("RGB")).astype(int)
    # (a map whose paths aren't tan names its own: "dirt": [[r, g, b], ...] and "tol", how far a pixel may be from one)
    if isinstance(K.get("dirt"), list):
        cols = np.array(K["dirt"])
        mask = (np.abs(a[:, :, None, :] - cols[None, None]).max(-1) <= K.get("tol", 12)).any(-1)
    else:
        mask = dirt(a) if K.get("dirt", True) else None
    cost = np.where(mask, 1.0, OFF) if mask is not None else None
    # ("route": the road is found over the whole picture by what each pixel costs, see roadpaint.cost_map)
    if K.get("route"):
        cost = cost_map(a, mask if mask is not None else np.zeros(a.shape[:2], bool), hazard(a, K.get("hazards", ["water"]), K.get("water")), K)
    cur = snap(mask, K["start"]) if mask is not None and not K.get("route") else K["start"]
    out = {"start": cur, "legs": {}}
    for sid in orders[m_id]:
        if sid not in K:
            continue
        pts = [cur]
        for k in K[sid]:
            # (a knot [x, y, 0] is reached in a straight line: across a meadow with no painted path, where the
            # search would wander onto rock that happens to be dirt-coloured)
            free = len(k) > 2 and k[2] == 0
            k = snap(mask, k) if mask is not None and not free and not K.get("route") else [int(k[0]), int(k[1])]
            if cost is not None and not free:
                pts += cheapest(cost, pts[-1], k)[1:]
            else:
                pts.append(k)
        out["legs"][sid] = thin(unspur(pts)) if cost is not None else pts
        cur = pts[-1]
    # (the curve the jeep drives, painted into the picture where it has no path, with bridges over water and lava)
    haz = hazard(a, K.get("hazards", ["water"]), K.get("water"))
    path = mask if mask is not None else np.zeros(a.shape[:2], bool)
    curves = {sid: smooth(L, 1.0) for sid, L in out["legs"].items()}
    report(key, curves, path, haz)
    img = a.astype(np.uint8).copy()
    if "paint" in K:
        _, nb = paint(img, path, haz, list(curves.values()), K["paint"]["core"], K["paint"]["shade"])
        print(f"  painted in, {nb} bridge(s)")
        Image.fromarray(img).save(os.path.join(ROOT, f"assets/maps/{m_id}-{shape}.png"), optimize=True)
    else:
        shutil.copy(os.path.join(ROOT, f"art/maps/src/{m_id}-{shape}.png"), os.path.join(ROOT, "assets/maps"))
    out["legs"] = {sid: [[round(x, 1), round(y, 1)] for x, y in thin(c, 0.4)] for sid, c in curves.items()}
    out["start"] = out["legs"][orders[m_id][0]][0]
    # (on a wide painting the bottom is under the map's card on a desktop: the jeep waits a little up the road, where
    # the road first climbs above y "lift", and the first leg starts there)
    if "lift" in K:
        first = out["legs"][orders[m_id][0]]
        for j, (a, b) in enumerate(zip(first, first[1:])):
            n = max(1, int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))))
            hit = next((i for i in range(n + 1) if a[1] + (b[1] - a[1]) * i / n <= K["lift"]), None)
            if hit is not None:
                p = [round(a[0] + (b[0] - a[0]) * hit / n), round(a[1] + (b[1] - a[1]) * hit / n)]
                out["start"] = p
                out["legs"][orders[m_id][0]] = [p] + first[j + 1 :]
                break
    return out


def main():
    knots = json.load(open(os.path.join(ROOT, "art/maps/road-knots.json")))
    roads = json.loads(os.popen(f"node {ROOT}/tools/maps/roads.mjs").read())
    orders = {k.split("|")[0]: v["order"] for k, v in roads.items()}
    keys = sys.argv[1:] and [f"{sys.argv[1]}|{sys.argv[2]}"] or list(knots)
    path = os.path.join(ROOT, "js/data/road-paths.js")
    old = {}
    if os.path.exists(path):
        src = open(path).read()
        old = json.loads(src[src.index("{") : src.rindex("}") + 1])
    for k in keys:
        old[k] = trace(k, knots[k], orders)
        print(k, {s: len(v) for s, v in old[k]["legs"].items()})
    with open(path, "w") as f:
        f.write(
            "/* The roads painted on each map's pictures, as the jeep drives them: made by art/tools/roadtrace.py from\n"
            "   art/maps/road-knots.json (don't edit by hand; change the knots and run it again). For each painting\n"
            '   ("<map>|<wide|tall>"): where the road starts, by the camp, and for each stop the points from the stop\n'
            "   before to where the jeep parks below it. js/rules/road.js reads it. */\n"
            "// prettier-ignore\n"
            "export const ROAD_PATHS = "
        )
        f.write("{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, separators=(',', ':'))}" for k, v in sorted(old.items())) + "\n};\n")


if __name__ == "__main__":
    main()
