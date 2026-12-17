# inbetween.py : draws the in-between poses of a climber's looping clips with PixelLab, so the game can play them
# with more real poses (ANIMATION_BIBLE.md: frames are poses, never copies).
#
#   python3 art/tools/inbetween.py <out-dir> <climber>[,<climber>...] <clip>[,<clip>...] [--seed N] [--only who/clip/k,...]
#
# --only redraws just those pairs (e.g. the ones inbetween-install.py held), --seed another try at them, --act "..."
# another description of the motion.
#
# For each pair of neighbouring frames of a clip (assets/climbers/<who>/<clip>/<k>.png and the next one, the last
# looping back to the first, except for a clip played once, OPEN), animate_image is given both as the first and the last frame, so it draws the motion
# between them in the climber's own pixels: 4 frames back, the first a copy of frame k, the last about frame k+1, and
# three real in-betweens. They are saved as <out>/<who>/<clip>/<k>-<1..3>.png (1 = a quarter of the way, 2 = halfway,
# 3 = three quarters). About 1 generation a pair at 128 px. Jobs are sent a few at a time, results downloaded as
# they finish; pairs already downloaded are skipped, so it can be rerun. Nothing under assets/ is touched:
# art/tools/inbetween-install.py checks and installs the chosen ones.
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import px

A = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "climbers")
ACT = {
    "climb": "a rock climber on a vertical rock wall, seen from the side: one continuous climbing movement from the "
    "first pose to the last, the reaching arm extending and the hand moving up the rock, the body shifting its weight, "
    "the knee lifting and the boot stepping to the next foothold",
    "walk": "walking forward, seen from the side: one smooth step from the first pose to the last, the legs swinging "
    "and the body moving with them",
    "idle": "standing still, seen from the side: breathing, a subtle movement from the first pose to the last",
    "cheer": "cheering, seen from the side: the arms move smoothly and directly from their place in the first pose to "
    "their place in the last, by the shortest way, the body and legs staying as they are",
    "mantle": "a climber pulling up over the edge of a rock ledge, seen from the side: one continuous effortful movement "
    "from the first pose to the last, the arms pressing down, the body heaving up and forward, the knee coming up",
}
# clips that play once instead of looping: no pair from the last frame back to the first
OPEN = {"mantle"}
out, whos, clips = sys.argv[1], sys.argv[2].split(","), sys.argv[3].split(",")
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
SEED, ONLY = int(arg("--seed", 11)), set(filter(None, arg("--only", "").split(",")))
# --act: another description of the motion for these clips (a small chibi climber over-reached with the climb's own:
# the arm shot overhead, beyond both key poses)
if "--act" in sys.argv:
    ACT.update({c: arg("--act", "") for c in clips})
pairs = []
for who in whos:
    for clip in clips:
        d = os.path.join(A, who, clip)
        n = len([f for f in os.listdir(d) if f.endswith(".png")])
        os.makedirs(os.path.join(out, who, clip), exist_ok=True)
        for k in range(n - 1 if clip in OPEN else n):
            if os.path.exists(os.path.join(out, who, clip, f"{k}-3.png")) or (ONLY and f"{who}/{clip}/{k}" not in ONLY):
                continue
            pairs.append((who, clip, k, (k + 1) % n))
print(len(pairs), "pairs to draw", flush=True)
BATCH = 6
for b in range(0, len(pairs), BATCH):
    jobs = []
    for who, clip, k, k2 in pairs[b : b + BATCH]:
        d = os.path.join(A, who, clip)
        for tries in range(3):
            c, _ = px.call("animate_image", {"first_frame_url": px.durl(f"{d}/{k}.png"), "last_frame_url": px.durl(f"{d}/{k2}.png"),
                                             "action": ACT[clip], "frame_count": 4, "seed": SEED})
            j = px.jobid(px.text(c))
            if j:
                break
            time.sleep(20)
        if not j:
            print("NOJOB", who, clip, k, px.text(c)[:200], flush=True)
            continue
        jobs.append((who, clip, k, j))
    for who, clip, k, j in jobs:
        tmp = os.path.join(out, who, clip, f"_{k}")
        try:
            n = px.images(j, tmp)
        except Exception as e:
            print("FAIL", who, clip, k, e, flush=True)
            continue
        for i in (1, 2, 3):
            if os.path.exists(f"{tmp}-{i}.png"):
                os.replace(f"{tmp}-{i}.png", os.path.join(out, who, clip, f"{k}-{i}.png"))
        for i in (0, 4):
            if os.path.exists(f"{tmp}-{i}.png"):
                os.remove(f"{tmp}-{i}.png")
        print("done", who, clip, k, flush=True)
print("all done", flush=True)
