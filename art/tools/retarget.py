# retarget.py : fit a base climber's skeleton to a climber of other proportions (the small chibi climbers).
#
# animate_with_skeleton_v3 draws the reference in the pose of the keypoints it is given, so keypoints read from a tall
# base climber stretch a short-limbed, big-headed one. Each base frame is rebuilt here: every bone keeps the base's
# direction but takes the reference's length, and the hips sit where the base's are, scaled by the leg ratio about the
# base's ground point, so a standing pose keeps its feet on the base's ground line. Keypoints are PixelLab's
# ({x, y} in 0..1 of the canvas, label, z_index); the work is done in pixels, since the base's clips come on canvases
# of different sizes (96, 120, 128), each centred on the same figure.
import math

# each point's parent; the hips hang from their midpoint (the root), the head points from the neck
PARENT = {
    "NECK": "ROOT", "RIGHT HIP": "ROOT", "LEFT HIP": "ROOT",
    "RIGHT SHOULDER": "NECK", "LEFT SHOULDER": "NECK", "NOSE": "NECK",
    "RIGHT EYE": "NECK", "LEFT EYE": "NECK", "RIGHT EAR": "NECK", "LEFT EAR": "NECK",
    "RIGHT ELBOW": "RIGHT SHOULDER", "RIGHT ARM": "RIGHT ELBOW", "LEFT ELBOW": "LEFT SHOULDER", "LEFT ARM": "LEFT ELBOW",
    "RIGHT KNEE": "RIGHT HIP", "RIGHT LEG": "RIGHT KNEE", "LEFT KNEE": "LEFT HIP", "LEFT LEG": "LEFT KNEE",
}
ORDER = ["NECK", "RIGHT HIP", "LEFT HIP", "RIGHT SHOULDER", "LEFT SHOULDER", "NOSE", "RIGHT EYE", "LEFT EYE",
         "RIGHT EAR", "LEFT EAR", "RIGHT ELBOW", "LEFT ELBOW", "RIGHT ARM", "LEFT ARM", "RIGHT KNEE", "LEFT KNEE",
         "RIGHT LEG", "LEFT LEG"]


def pts(kps, S=1):
    p = {k["label"]: (k["x"] * S, k["y"] * S) for k in kps}
    p["ROOT"] = ((p["RIGHT HIP"][0] + p["LEFT HIP"][0]) / 2, (p["RIGHT HIP"][1] + p["LEFT HIP"][1]) / 2)
    return p


def leg(p):
    return sum(math.dist(p[a], p[b]) for a, b in (("RIGHT HIP", "RIGHT KNEE"), ("RIGHT KNEE", "RIGHT LEG"),
                                                  ("LEFT HIP", "LEFT KNEE"), ("LEFT KNEE", "LEFT LEG"))) / 2


ARMS = {"RIGHT ELBOW", "RIGHT ARM", "LEFT ELBOW", "LEFT ARM"}


def retarget(base_kps, Sb, ref_kps, Sr, stand_kps, Ss, ground, arm=1.0):
    """base_kps: the frame to copy, on an Sb canvas; ref_kps: the reference's own skeleton (Sr); stand_kps: the base
    standing (Ss), for the leg ratio; ground: (x, y) in pixels of the base's ground point on the Ss canvas.
    arm: a factor on the arms' length (a reference holding its pack straps reads short-armed, and a climb drawn with
    those arms keeps the hands at the chest, hidden by the big head)."""
    b, r = pts(base_kps, Sb), pts(ref_kps, Sr)
    s = leg(r) / leg(pts(stand_kps, Ss))
    off = (Sb - Ss) / 2  # canvases are centred on one another
    gx, gy = ground[0] + off, ground[1] + off
    out = {"ROOT": (gx + (b["ROOT"][0] - gx) * s, gy + (b["ROOT"][1] - gy) * s)}
    for lab in ORDER:
        par = PARENT[lab]
        dx, dy = b[lab][0] - b[par][0], b[lab][1] - b[par][1]
        n = math.hypot(dx, dy)
        L = math.dist(r[lab], r[par]) * (arm if lab in ARMS else 1.0)
        if n < 1e-6:  # base points on top of each other: keep the reference's own offset
            dx, dy = r[lab][0] - r[par][0], r[lab][1] - r[par][1]
            n, L = 1.0, 1.0
        out[lab] = (out[par][0] + dx / n * L, out[par][1] + dy / n * L)
    z = {k["label"]: k.get("z_index", 0) for k in base_kps}
    return [{"x": round(out[k["label"]][0] / Sb, 4), "y": round(out[k["label"]][1] / Sb, 4), "label": k["label"],
             "z_index": z[k["label"]]} for k in base_kps]
