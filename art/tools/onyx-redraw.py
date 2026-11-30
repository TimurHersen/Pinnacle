# ea3.py : redraw the rest of Onyx's frames with edit_animation, 4 same-size frames a call (10 generations each),
# 3 at a time; finished batches are skipped on a rerun. Inputs in src/<clip>/<i>.png, results in ea3/
import json,sys,base64,subprocess,os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
SRC="src";os.makedirs("ea3",exist_ok=True)
D=("Make him the same young man in every frame: light fair peach skin (#edb68e with #c98a66 shading), never tan or brown; "
   "short pitch-black mod-cut hair, a neat rounded cut that ends at the collar at the back, no long or flowing hair; "
   "faint light stubble; slim navy track jacket with white stripes. Keep everything else and each pose exactly.")
frames={}
for c in sorted(os.listdir(SRC)):
    for f in sorted(os.listdir(f"{SRC}/{c}"),key=lambda x:int(x.split('.')[0])):
        sz=Image.open(f"{SRC}/{c}/{f}").size;frames.setdefault(sz,[]).append(f"{c}:{f.split('.')[0]}")
batches=[]
for sz,L in sorted(frames.items()):
    for k in range(0,len(L),4):batches.append((f"s{sz[0]}_{k//4:02d}",L[k:k+4]))
u=lambda p:"data:image/png;base64,"+base64.b64encode(open(p,"rb").read()).decode()
def run(b):
    name,items=b;out=f"ea3/{name}"
    if all(os.path.exists(f"{out}-{j}.png") for j in range(len(items))):return print(name,"cached",flush=True)
    json.dump({"frames":[u(f"{SRC}/{i.split(':')[0]}/{i.split(':')[1]}.png") for i in items],"description":D,"seed":7731},open(out+".json","w"))
    json.dump(items,open(out+".items.json","w"))
    for attempt in range(2):
        r=subprocess.run(["python3","-I","ed.py","edit_animation",out+".json",out],capture_output=True,text=True)
        if all(os.path.exists(f"{out}-{j}.png") for j in range(len(items))):break
    ok=all(os.path.exists(f"{out}-{j}.png") for j in range(len(items)))
    print(name,"ok" if ok else "FAIL "+r.stdout[-200:].replace("\n"," "),flush=True)
print("batches",len(batches),[ (n,len(i)) for n,i in batches][:3],flush=True)
if "--dry" in sys.argv:sys.exit()
with ThreadPoolExecutor(3) as ex:list(ex.map(run,batches))
print("done",flush=True)
