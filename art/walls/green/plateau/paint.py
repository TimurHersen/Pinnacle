# Camp I's plateau: the step between the lower face (x 260) and the upper face (x 448), its top at y 220 (the camp)
import sys,base64,io,math,random;sys.path.insert(0,'/home/user/Pinnacle/art/tools');import px
from PIL import Image,ImageDraw,ImageFilter
seed=int(sys.argv[1]) if len(sys.argv)>1 else 3
bg=Image.open('bg.png').convert('RGBA');wall=Image.open('wall.png').convert('RGBA')
fr=bg.copy();fr.alpha_composite(wall)
CX,CY,CW,CH=190,120,288,192
random.seed(2)
top=[(258,224),(261,219)]+[(x,220+random.choice([0,0,0,1,-1])) for x in range(270,440,10)]+[(440,219),(452,215),(462,213),(472,216),(478,214)]
poly=top+[(478,300),(470,304),(440,298),(400,306),(360,296),(320,304),(290,298),(262,302),(259,280),(257,250)]
d=ImageDraw.Draw(fr);d.polygon(poly,fill=(104,104,108,255))
d.line([(262,219)]+[(x,220) for x in range(270,447,8)],fill=(90,130,60,255),width=3)
m=Image.new('L',fr.size,0);dm=ImageDraw.Draw(m);dm.polygon(poly,fill=255)
dm.rectangle((262,212,446,221),fill=255)
m=m.filter(ImageFilter.MaxFilter(5))
fr.crop((CX,CY,CX+CW,CY+CH)).convert('RGB').save('init.png')
mc=m.crop((CX,CY,CX+CW,CY+CH)).point(lambda v:255 if v>127 else 0).convert('RGB');mc.save('mask.png')
def b64(p):return base64.b64encode(open(p,'rb').read()).decode()
desc=("2D side-scroller pixel art seen exactly from the side: a wide flat rock plateau on a grey granite mountain, a "
 "natural level step in the cliff where a camp can stand: its flat top covered in short green grass and moss, a "
 "rounded rocky lip at its left edge dropping into the cliff face below, broken granite with dark cracks below the "
 "top continuing seamlessly into the granite wall underneath, a few mossy boulders where it meets the rock face rising "
 "behind it on the right; matching the granite wall exactly in colours, block size and shading, lit from the left")
c,_=px.call('inpaint_image',{"description":desc,"image_base64":b64('init.png'),"mask_image_base64":b64('mask.png'),"seed":seed,"no_background":False})
t=px.text(c);print([l for l in t.splitlines() if 'ost' in l][:2]);j=px.jobid(t);px.images(j,f'out{seed}')
o=Image.open(f'out{seed}-0.png').convert('RGB');f2=fr.convert('RGB');f2.paste(o,(CX,CY));f2.save(f'comp{seed}.png')
