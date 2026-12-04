# tent-stages.py : the tent's set-up frames  (python3 -I art/tools/tent-stages.py, from the repo root)
# Writes assets/tent/0..8.png and assets/tent.png. Source: art/reference/tent-body.png and tent-guys.png, the pitched
# tent (PixelLab create_image_pro, straight-on, level base) split into its body and its guy lines and stakes.
#, all made from the one finished tent (hero-body.png + hero-guys.png), so the
# design, colours and the base line are identical in every frame. The groundsheet (rows 84-87) never moves; the fabric
# above it is drawn at the stage's height, sagging inward while slack (none once taut).
import math,sys,os
D='art/reference/';OUT='assets/'
from PIL import Image
b=Image.open(D+'tent-body.png').convert('RGBA');g=Image.open(D+'tent-guys.png').convert('RGBA');W,H=b.size;BASE=84
top=b.crop((0,0,W,BASE));sheet=b.crop((0,BASE,W,88));CX=77
def risen(f,sag):
    h=max(2,round(BASE*f));sq=top.resize((W,h),Image.NEAREST);sp=sq.load();out=Image.new('RGBA',(W,h));op=out.load()
    for y in range(h):
        v=y/max(1,h-1);k=1-sag*math.sin(math.pi*v)        # each row pulled toward the centre line, most at mid-height
        for x in range(W):
            sx=CX+(x-CX)/k
            if 0<=sx<W:op[x,y]=sp[int(sx),y]
    c=Image.new('RGBA',(W,H));c.alpha_composite(out,(0,BASE-h));c.alpha_composite(sheet,(0,BASE));return c
def withPole(c):
    # the pole lying across the spread fabric, in its own greys from the standing pole
    bp=b.load();greys=[bp[CX,y][:3] for y in range(30,40) if bp[CX,y][3]>128] or [(70,74,80)];px=c.load()
    for x in range(CX-40,CX+41):
        y=BASE-3+((x-CX)//28)                         # a slight slope, as if dropped on the heap
        px[x,y]=greys[0]+(255,);px[x,y+1]=(30,30,36,255)
    return c
F=[]
F.append(risen(.06,0))                    # 1 the fabric spread out flat
F.append(withPole(risen(.06,0)))          # 2 the pole laid across it
for f in (.14,.28,.44,.6,.76,.9):         # 3-8 raised, sagging less as it goes up
    F.append(risen(f,.16*(1-f)+.02))
F.append(risen(1,0))                      # 9 up and taut, not yet guyed out
full=risen(1,0);full.alpha_composite(g);F.append(full)   # 10 guyed out and staked: the pitched tent
for i,im in enumerate(F):im.save(OUT+(f'tent/{i}.png' if i<len(F)-1 else 'tent.png'))
print('wrote',len(F),'frames to',OUT)
