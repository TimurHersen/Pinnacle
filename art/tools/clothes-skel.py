# clothes-skel.py : PixelLab's skeleton estimate (estimate_skeleton, 0.1 generation a frame) for every game frame of
# the climbers PixelLab dressed, saved to art/clothes/skeletons-<who>.json, for clothes.py to place hats by the
# head (ears, eyes, nose and neck) on the frames that weren't dressed. Frames already in the file are skipped.
# python3 art/tools/clothes-skel.py lumberjack woman (2026-12-17: also modcut redcat, the small climbers)
import sys, os, json, glob, time, threading, re

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import px

ROOT = os.path.join(HERE, "..", "..")
lock = threading.Lock()


def run(who):
    out = os.path.join(ROOT, "art", "clothes", f"skeletons-{who}.json")
    done = json.load(open(out)) if os.path.exists(out) else {}
    todo = []
    for d in sorted(glob.glob(os.path.join(ROOT, "assets", "climbers", who, "*", ""))):
        c = os.path.basename(os.path.dirname(d))
        # (the in-betweens, <clip>x, wear their nearer key frame's layer: art/tools/inbetween-install.py)
        if c.endswith("x"):
            continue
        for p in glob.glob(d + "*.png"):
            k = f"{c}/{os.path.basename(p)[:-4]}"
            if k not in done:
                todo.append((k, p))

    def worker():
        while True:
            with lock:
                if not todo:
                    return
                k, p = todo.pop()
            for attempt in range(20):
                try:
                    sk = px.skeleton(p)
                    break
                except Exception as e:
                    time.sleep(20)
            else:
                print(who, k, "FAILED", flush=True)
                continue
            with lock:
                done[k] = sk
                json.dump(done, open(out, "w"), separators=(",", ":"))
                print(who, k, len(done), flush=True)

    ts = [threading.Thread(target=worker) for _ in range(3)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()


for who in sys.argv[1:]:
    run(who)
print("ALL DONE")
