# skel.py <clip>... : redraw Onyx's clips with animate_with_skeleton_v3: every frame drawn from ONE reference picture
# of him (dangle frame 1, on a canvas of the clip's size), posed by the skeleton read from Birch's same frame
import sys,os,json
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import px
A="/home/user/Pinnacle/assets/climbers/";os.makedirs("kp",exist_ok=True);os.makedirs("ref",exist_ok=True);os.makedirs("out",exist_ok=True)
LOOK=("a young man with fair light skin, short pitch-black mod-cut hair and a clean-shaven face, a navy track jacket with "
      "white stripes down the sleeves, light blue jeans, brown hiking boots, an olive backpack with a rolled blue sleeping "
      "mat on top, a climbing harness with silver carabiners")
EXTRA={"work":", holding a steel hammer, with a metal piton","drink":", holding a white water bottle",
       }
def refFor(S):
    p=f"ref/ref{S}.png"
    if not os.path.exists(p):
        im=Image.open(A+"modcut/dangle/1.png").convert("RGBA");b=im.getbbox();c=Image.new("RGBA",(S,S))
        cx,cy=(b[0]+b[2])//2,(b[1]+b[3])//2;c.paste(im,(S//2-cx,S//2-cy));c.save(p)
    k=f"kp/ref{S}.json"
    if not os.path.exists(k):json.dump(px.skeleton(p),open(k,"w"))
    return p,json.load(open(k))
for clip in sys.argv[1:]:
    fs=sorted(os.listdir(A+"lumberjack/"+clip),key=lambda f:int(f.split(".")[0]));S=Image.open(A+"modcut/"+clip+"/"+fs[0]).size[0]
    ref,rk=refFor(S);kps=[]
    for f in fs:
        k=f"kp/{clip}_{f}.json"
        if not os.path.exists(k):
            im=Image.open(A+"lumberjack/"+clip+"/"+f).convert("RGBA")
            if im.size!=(S,S):c=Image.new("RGBA",(S,S));c.paste(im,((S-im.width)//2,(S-im.height)//2));im=c
            im.save(f"kp/{clip}_{f}");json.dump(px.skeleton(f"kp/{clip}_{f}"),open(k,"w"))
        kps.append(json.load(open(k)))
    if os.path.exists(f"out/{clip}-0.png"):print(clip,"cached");continue
    c,_=px.call("animate_with_skeleton_v3",{"description":LOOK+EXTRA.get(clip,""),"action":clip,"direction":"east",
        "first_frame_url":px.durl(ref),"no_background":True,"seed":4242,"first_frame_keypoints":rk,"keypoints":kps})
    t=px.text(c);j=px.jobid(t)
    if not j:print(clip,"NOJOB",t[:400]);continue
    open(f"out/{clip}.job","w").write(j);n=px.images(j,f"out/{clip}");print(clip,"frames",n,"of",len(fs),flush=True)
