# poses.py : two camp moves for every climber, drawn from each climber's own idle frame along authored skeletons
#   kneel : kneeling at the tent, hands working the fabric low in front (the hammering kneel's skeleton, no hammer)
#   raise : standing, lifting the tent: hands from the waist to overhead and pushing up, then holding
import sys,os,json,copy
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import px  # (art/tools/px.py; run from a scratch folder: writes kp/ and pose/ there)
A='/home/user/Pinnacle/assets/climbers/';os.makedirs('kp',exist_ok=True);os.makedirs('pose',exist_ok=True)
LOOK={
 "lumberjack":"a bearded lumberjack climber in a red beanie and a red-and-black plaid flannel shirt, dark jeans, brown boots, an olive backpack with a rolled blue sleeping mat, a climbing harness with silver carabiners",
 "woman":"a woman climber in an orange bobble hat and orange jacket with a scarf, blonde hair, dark trousers, orange-brown boots, a yellow-tan backpack with a rolled mat, a climbing harness with carabiners",
 "modcut":"a young man with fair light skin, short pitch-black mod-cut hair and a clean-shaven face, a navy track jacket with white stripes down the sleeves, light blue jeans, brown hiking boots, an olive backpack with a rolled blue sleeping mat, a climbing harness with silver carabiners",
 "redcat":"a woman with long straight red hair and blunt bangs, a black long-sleeved top, dark charcoal trousers, orange-brown boots, a yellow-tan backpack with a rolled mat, a climbing harness, and a small dark slate-grey cat with yellow eyes sitting on her shoulder"}
BASE={"lumberjack":"lumberjack","modcut":"lumberjack","woman":"woman","redcat":"woman"}
S=128
def canvas(src,dst):
    im=Image.open(src).convert('RGBA');c=Image.new('RGBA',(S,S));c.paste(im,((S-im.width)//2,S-im.height-((S-im.height)//2)));c.save(dst);return dst
def sk(path):
    k=path.replace('/','_')+'.json';k='kp/'+k
    if not os.path.exists(k):json.dump(px.skeleton(path),open(k,'w'))
    return json.load(open(k))
def J(kp):return {p['label']:p for p in kp}
import math
def armAt(f,ang_up,ang_fore,bend=0.0):
    # rotate both arms at the shoulder keeping each bone's length; angles in degrees from straight down, forward (+x)
    m=J(f)
    for side in ('RIGHT','LEFT'):
        sh=m[side+' SHOULDER'];el=m[side+' ELBOW'];wr=m[side+' ARM']
        l1=math.hypot(el['x']-sh['x'],el['y']-sh['y']);l2=math.hypot(wr['x']-el['x'],wr['y']-el['y'])
        a1=math.radians(ang_up);a2=math.radians(ang_fore)
        el['x']=sh['x']+l1*math.sin(a1);el['y']=sh['y']+l1*math.cos(a1)
        wr['x']=el['x']+l2*math.sin(a2);wr['y']=el['y']+l2*math.cos(a2)
    return f
def raiseFrames(idle):
    # hands from the waist, forward, up to overhead (upper arm, forearm angles from straight down), then a small push
    seq=[(40,70),(80,110),(120,150),(150,170),(160,178),(155,172)]
    return [armAt(copy.deepcopy(idle),u,f) for u,f in seq]
def kneelFrames(w0):
    # kneeling, hands reaching forward low and drawing back, as if spreading fabric and fitting poles
    seq=[(25,35),(40,45),(50,55),(40,45),(25,35),(35,40)]   # (forearms angled down to the ground in front)
    return [armAt(copy.deepcopy(w0),u,f) for u,f in seq]
def run(who):
    b=BASE[who];ref=canvas(A+f'{who}/idle/0.png',f'kp/ref_{who}.png');rk=sk(ref)
    # kneel: the base's hammering kneel, frames 0,1,0,2 (a gentle working loop, no hammer swing)
    # (Birch's kneel skeleton for everyone: the one read from Juniper's frame had its legs in a lunge)
    wk=sk(canvas(A+'lumberjack/work/0.png','kp/lumberjack_work0.png'))
    jobs={"kneel":kneelFrames(wk),"raise":raiseFrames(sk(canvas(A+f'{b}/idle/0.png',f'kp/{b}_idle0.png')))}
    for clip,kps in jobs.items():
        if os.environ.get('CLIPS') and clip not in os.environ['CLIPS'].split(','):continue
        out=f'pose/{who}-{clip}'
        if os.path.exists(out+'-0.png'):print(who,clip,'cached');continue
        c,_=px.call("animate_with_skeleton_v3",{"description":LOOK[who]+", long sleeves down to the wrists, empty open gloved hands",
            "action":"kneel" if clip=="kneel" else "reach up","direction":"east","first_frame_url":px.durl(ref),
            "first_frame_keypoints":rk,"keypoints":kps,"no_background":True,"seed":4242})
        j=px.jobid(px.text(c))
        if not j:print(who,clip,'NOJOB',px.text(c)[:300]);continue
        print(who,clip,'frames',px.images(j,out),flush=True)
for w in (sys.argv[1:] or list(LOOK)):run(w)
