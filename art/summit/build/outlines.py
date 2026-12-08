# (as run for the 2026-12-08 summits, from a scratch folder holding the frame as mock/: B is gate, C is crag)
# three summit outlines over the real frame (640x560, the face at x~296, TOPY at y=250); writes init + mask per design
import json,random
from PIL import Image,ImageDraw,ImageFilter
D='/tmp/claude-0/s/903961577864/scratchpad/mock/'
bg=Image.open(D+'bg.png').convert('RGBA');wall=Image.open(D+'wall.png').convert('RGBA')
J=json.load(open(D+'base.json'));edge=J['edge']
CX,CY,CS=280,80,340   # the inpaint crop
ROCK=(118,116,112,255);DARK=(92,90,92,255);STONE=(140,136,128,255);SNOW=(236,242,250,255)
RED=(196,44,40,255);FIRE=(250,170,40,255);ICE=(190,225,245,255);WOOD=(70,50,40,255)
def jag(pts,amp=3,step=6,seed=1):
    # break straight edges into small rocky steps
    random.seed(seed);out=[]
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]+pts[:1]):
        n=max(1,int(((x1-x0)**2+(y1-y0)**2)**.5/step))
        for i in range(n):
            t=i/n;out.append((x0+(x1-x0)*t+random.randint(-amp,amp)*(0<i),y0+(y1-y0)*t+random.randint(-amp,amp)*(0<i)))
    return out
def design(name,rock,extras,seed):
    # the wall is kept below y=400 and left of the face; above, only the new outline
    w=wall.copy();px=w.load()
    for y in range(0,400):
        for x in range(edge[y]-2,640):px[x,y]=(0,0,0,0)
    img=bg.copy();img.alpha_composite(w)
    sil=Image.new('L',(640,560),0);ds=ImageDraw.Draw(sil)
    d=ImageDraw.Draw(img)
    for poly in rock:
        P=jag(poly,seed=seed);d.polygon(P,fill=ROCK);ds.polygon(P,fill=255)
    for kind,shape,col in extras:
        if kind=='hole':
            m=Image.new('L',(640,560),0);ImageDraw.Draw(m).ellipse(shape,fill=255);img.paste(bg,(0,0),m);ds.ellipse(shape,fill=0);continue
        if col=='HOLE':
            m=Image.new('L',(640,560),0);ImageDraw.Draw(m).rectangle(shape,fill=255);img.paste(bg,(0,0),m);ds.rectangle(shape,fill=0);continue
        if kind=='arch':
            d.pieslice(shape,180,360,fill=col);ds.pieslice(shape,180,360,fill=255);continue
        getattr(d,kind)(shape,fill=col);getattr(ds,kind)(shape,fill=255)
    # the seam band into the wall below, so the new rock grows out of it
    ds.rectangle((edge[400]-2,384,620,420),fill=255)
    sil=sil.filter(ImageFilter.MaxFilter(5))
    img.save(D+name+'-frame.png')
    img.crop((CX,CY,CX+CS,CY+CS)).convert('RGB').save(D+name+'-init.png')
    m=sil.crop((CX,CY,CX+CS,CY+CS)).point(lambda v:255 if v>127 else 0).convert('RGB');m.save(D+name+'-mask.png')
F=296
# A: stepped spire - a mid ledge (y 330), the face steps in to x 340, a platform at 250, a spire to y 105 with the flag
design('A',[[(F,420),(F,330),(F+46,330),(F+46,252),(468,246),(492,190),(500,140),(512,104),(528,100),(540,140),(556,196),(574,250),(600,300),(620,330),(620,420)],
            [(574,250),(612,256),(606,264),(580,262)]],
  [('polygon',[(F+46,330),(F,330),(F,326),(F+48,326)],SNOW),('polygon',[(F+46,252),(468,246),(468,242),(F+46,248)],SNOW),
   ('polygon',[(582,262),(586,280),(590,262),(596,286),(600,262),(606,278),(608,262)],ICE),
   ('rectangle',(522,64,524,102),WOOD),('polygon',[(525,64),(552,70),(546,76),(554,84),(525,84)],RED),
   ('rectangle',(380,228,392,246),DARK),('polygon',[(378,228),(386,218),(394,228)],DARK),('rectangle',(383,212,389,218),FIRE)],1)
# B: old stone gate - a straight face with a rock band, a wide platform, an arch at the back, pillars with banners
design('B',[[(F,420),(F,250),(330,244),(548,240),(560,214),(574,196),(590,206),(598,236),(608,270),(614,300),(620,330),(620,420)],
            [(F+40,330),(F+70,322),(F+90,334),(F+40,340)]],
  [('polygon',[(F,250),(330,244),(560,240),(560,236),(330,240),(F,246)],SNOW),
   ('rectangle',(430,150,452,240),STONE),('rectangle',(500,150,522,240),STONE),('arch',(430,118,522,194),STONE),
   ('hole',(452,140,500,200),None),('rectangle',(452,170,500,240),'HOLE'),
   ('rectangle',(318,196,330,244),STONE),('rectangle',(546,196,558,240),STONE),
   ('rectangle',(320,204,328,226),RED),('rectangle',(548,204,556,226),RED),
   ('rectangle',(475,80,477,120),WOOD),('polygon',[(478,80),(504,86),(498,92),(506,100),(478,100)],RED)],2)
# C: beacon crag - a platform that ends in an overhanging prow with icicles, fire bowls on pillars, the flag between
design('C',[[(F,420),(F,330),(F+20,326),(F+20,250),(500,244),(560,236),(598,240),(590,252),(540,258),(520,272),(532,320),(620,360),(620,420)]],
  [('polygon',[(F+20,250),(500,244),(560,236),(560,232),(500,240),(F+20,246)],SNOW),
   ('polygon',[(540,258),(546,284),(552,258),(560,292),(568,256),(576,280),(584,254),(590,268),(592,252)],ICE),
   ('rectangle',(338,214,350,246),STONE),('rectangle',(334,206,354,214),DARK),('polygon',[(338,206),(344,190),(350,206)],FIRE),
   ('rectangle',(486,210,498,244),STONE),('rectangle',(482,202,502,210),DARK),('polygon',[(486,202),(492,186),(498,202)],FIRE),
   ('polygon',[(400,246),(408,232),(426,232),(434,246)],DARK),
   ('rectangle',(416,120,419,234),WOOD),('polygon',[(420,120),(452,128),(444,136),(454,146),(420,146)],RED)],3)
