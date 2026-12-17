# climber-skeleton.py : draw a climber's animations from ONE reference picture, posed like a base climber's frames.
#
#   python3 -I art/tools/climber-skeleton.py --char modcut --base lumberjack --ref art/reference/onyx-ref.png \
#       --look "a young man with fair light skin, short pitch-black mod-cut hair ..." [--work "..."] [clip ...]
#
# For every frame of the base climber (assets/climbers/<base>/<clip>/<i>.png) the pose is read with PixelLab's
# estimate_skeleton (0.1 generation a frame, cached in <out>/kp/), and each clip is drawn in one
# animate_with_skeleton_v3 call (3 generations for 4-14 frames, 4 for 15) from the reference picture, so every frame
# has the same identity and the base's pose (the game's climbing geometry is the base's). Results go to
# <out>/<clip>-<i>.png at the base frames' size; nothing under assets/ is touched (copy them in after checking with
# climber-check.py). Finished clips are skipped on a rerun. Runs one clip at a time. Uses art/tools/px.py.
import sys,os,json,argparse
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import px,retarget
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../assets/climbers/")
ap=argparse.ArgumentParser()
ap.add_argument("--char",required=True);ap.add_argument("--base",required=True);ap.add_argument("--ref",required=True)
ap.add_argument("--look",required=True,help="what the climber LOOKS like, a noun phrase; never the motion, never the rope")
ap.add_argument("--out",default=None);ap.add_argument("--seed",type=int,default=4242)
# held items per clip, added to the look (the reference holds none of them); the rope is drawn by the game, so it is
# never described
ap.add_argument("--work",default=", holding a steel hammer, with a metal piton");ap.add_argument("--drink",default=", holding a white water bottle")
# --retarget: the climber's proportions differ from the base's (a small chibi climber): every base skeleton is refitted
# to the reference's bone lengths first (art/tools/retarget.py), or the drawings come out stretched to the base's build
ap.add_argument("--retarget",action="store_true")
ap.add_argument("--arm",type=float,default=1.0,help="with --retarget: a factor on the arms' length (retarget.py)")
ap.add_argument("clips",nargs="*")
a=ap.parse_args();OUT=a.out or f"/tmp/climber-{a.char}";EXTRA={"work":a.work,"drink":a.drink}
for d in ("kp","ref",""):os.makedirs(os.path.join(OUT,d),exist_ok=True)
clips=a.clips or sorted(c for c in os.listdir(A+a.base) if os.path.isdir(A+a.base+"/"+c))
def refFor(S):
    # the reference on a canvas the clip's size, its figure centred, and its own skeleton (the first frame the model redraws)
    p=f"{OUT}/ref/ref{S}.png"
    if not os.path.exists(p):
        im=Image.open(a.ref).convert("RGBA");b=im.getbbox();c=Image.new("RGBA",(S,S));cx,cy=(b[0]+b[2])//2,(b[1]+b[3])//2
        c.paste(im,(S//2-cx,S//2-cy));c.save(p)
    k=f"{OUT}/kp/ref{S}.json"
    if not os.path.exists(k):json.dump(px.skeleton(p),open(k,"w"))
    return p,json.load(open(k))
for clip in clips:
    fs=sorted(os.listdir(A+a.base+"/"+clip),key=lambda f:int(f.split(".")[0]))
    if os.path.exists(f"{OUT}/{clip}-{len(fs)-1}.png"):print(clip,"cached",flush=True);continue
    if not 1<=len(fs)<=15:print(clip,"has",len(fs),"frames: split it (15 at most a call)");continue
    S=Image.open(A+a.base+"/"+clip+"/"+fs[0]).size[0];ref,rk=refFor(S);kps=[]
    for f in fs:
        k=f"{OUT}/kp/{clip}_{f}.json"
        if not os.path.exists(k):
            im=Image.open(A+a.base+"/"+clip+"/"+f).convert("RGBA")
            if im.size!=(S,S):c=Image.new("RGBA",(S,S));c.paste(im,((S-im.width)//2,(S-im.height)//2));im=c
            im.save(f"{OUT}/kp/{clip}_{f}");json.dump(px.skeleton(f"{OUT}/kp/{clip}_{f}"),open(k,"w"))
        kps.append(json.load(open(k)))
    if a.retarget:
        # the base standing (idle, first frame) gives the leg ratio and the ground point the hips are scaled about
        k=f"{OUT}/kp/stand.json";st=A+a.base+"/idle/0.png"
        if not os.path.exists(k):json.dump(px.skeleton(st),open(k,"w"))
        sk=json.load(open(k));im=Image.open(st).convert("RGBA");W=im.width;bb=im.getbbox();hp=retarget.pts(sk,W)["ROOT"]
        kps=[retarget.retarget(q,S,rk,S,sk,W,(hp[0],bb[3]),a.arm) for q in kps];json.dump(kps,open(f"{OUT}/kp/{clip}.retargeted.json","w"))
    c,_=px.call("animate_with_skeleton_v3",{"description":a.look+EXTRA.get(clip,""),"action":clip,"direction":"east",
        "first_frame_url":px.durl(ref),"first_frame_keypoints":rk,"keypoints":kps,"no_background":True,"seed":a.seed})
    t=px.text(c);j=px.jobid(t)
    if not j:print(clip,"NOJOB",t[:400],flush=True);continue
    open(f"{OUT}/{clip}.job","w").write(j);n=px.images(j,f"{OUT}/{clip}");print(clip,"frames",n,"of",len(fs),flush=True)
