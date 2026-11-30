# climber-check.py : check a climber's new frames before they go into the game.
#
#   python3 -I art/tools/climber-check.py --base lumberjack --new /tmp/climber-modcut [--old modcut] [--ref ref.png]
#
# Reports every frame that is missing, the wrong size, empty, touching its canvas edge (clipped), or whose figure box
# sits more than 4 px from the old (or the base's) frame (bottom or centre); and writes two sheets to the --new
# folder: faces.png (each clip's middle frame, the head zoomed, the reference first) and bodies.png (every frame).
# Look at faces.png at full size: identity drift shows in the face first.
import os,argparse
from PIL import Image
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../assets/climbers/")
ap=argparse.ArgumentParser();ap.add_argument("--base",required=True);ap.add_argument("--new",required=True)
ap.add_argument("--old",default=None);ap.add_argument("--ref",default=None);a=ap.parse_args()
cmp=a.old or a.base;clips=sorted(c for c in os.listdir(A+a.base) if os.path.isdir(A+a.base+"/"+c));bad=[];heads=[];rows=[]
def head(im):
    b=im.getbbox();top=b[1];xs=[x for x in range(im.width) if any(im.getpixel((x,y))[3]>100 for y in range(top,min(im.height,top+6)))]
    cx=(min(xs)+max(xs))//2;return im.crop((cx-16,top-1,cx+16,top+24))
if a.ref:heads.append(head(Image.open(a.ref).convert("RGBA")))
for c in clips:
    n=len(os.listdir(A+a.base+"/"+c));row=[]
    for i in range(n):
        p=f"{a.new}/{c}-{i}.png"
        if not os.path.exists(p):bad.append("missing "+p);continue
        im=Image.open(p).convert("RGBA");o=Image.open(f"{A}{cmp}/{c}/{i}.png").convert("RGBA");row.append(im)
        if im.size!=o.size:bad.append(f"size {c}/{i} {im.size} vs {o.size}");continue
        b,ob=im.getbbox(),o.getbbox()
        if not b:bad.append(f"empty {c}/{i}");continue
        if b[0]==0 or b[1]==0 or b[2]==im.width or b[3]==im.height:bad.append(f"edge {c}/{i} {b}")
        d=max(abs(b[3]-ob[3]),abs((b[0]+b[2])//2-(ob[0]+ob[2])//2))
        if d>4:bad.append(f"shift {c}/{i} {d}px new {b} old {ob}")
    rows.append(row)
    if row:heads.append(head(row[len(row)//2]))
print(len(bad),"to look at");print("\n".join(bad))
s=Image.new("RGBA",(33*10,26*((len(heads)+9)//10)),(90,120,160,255))
for k,im in enumerate(heads):s.alpha_composite(im,((k%10)*33,(k//10)*26))
s.resize((s.width*5,s.height*5),Image.NEAREST).save(f"{a.new}/faces.png")
W=max((im.width for r in rows for im in r),default=128);s=Image.new("RGBA",(W*15,W*len(rows)),(90,120,160,255))
for y,r in enumerate(rows):
    for x,im in enumerate(r):s.alpha_composite(im,(x*W+(W-im.width)//2,y*W+(W-im.height)//2))
s.save(f"{a.new}/bodies.png");print("sheets:",f"{a.new}/faces.png",f"{a.new}/bodies.png")
