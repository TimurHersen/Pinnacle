# (as run for the 2026-12-08 summits, from a scratch folder holding the frame as mock/: B is gate, C is crag)
# repair strip: the seam into the wall (both), and C's upper face filled out to the climbing line
import sys,json,base64,io,math;sys.path.insert(0,'/home/user/Pinnacle/art/tools');import px
from PIL import Image,ImageDraw
D='mock/';n=sys.argv[1];e=json.load(open(D+'base.json'))['edge']
X,Y,W,H=280,236,340,190
comp=Image.open(D+n+'-comp.png').convert('RGB')
init=comp.crop((X,Y,X+W,Y+H));m=Image.new('L',(W,H),0);mp=m.load()
for y in range(H):
  for x in range(W):
    wy,wx=y+Y,x+X
    if wx<e[wy]:continue
    band=392+4*math.sin(wx/23)+3*math.sin(wx/9)
    if band<=wy<=420:mp[x,y]=255
    if n=='C' and wx<e[wy]+26 and 244<=wy<=400:mp[x,y]=255
if n=='C':
  ip=init.load()
  for y in range(H):
    for x in range(W):
      wy,wx=y+Y,x+X
      if wx>=e[wy] and wx<e[wy]+22 and 252<=wy<=330:ip[x,y]=(118,116,112)
      if wx>=e[wy] and wx<e[wy]+22 and 246<=wy<252:ip[x,y]=(236,242,250)
init.save(D+n+'-fix-init.png');m.convert('RGB').save(D+n+'-fix-mask.png')
def b64(im):f=io.BytesIO();im.save(f,'PNG');return base64.b64encode(f.getvalue()).decode()
desc=("2D side-scroller pixel art, grey granite cliff seen exactly from the side: irregular granite blocks with dark "
 "cracks, lit from the left, snow on flat tops, continuing smoothly and seamlessly from the rock above and the rock "
 "below, the same colours and block size, no straight lines, no new objects")
if n=='C':desc+=", the cliff's left face is a straight vertical rock edge reaching up to the snowy summit platform"
c,_=px.call('inpaint_image',{"description":desc,"image_base64":b64(init),"mask_image_base64":b64(m.convert('RGB')),"seed":11,"no_background":False})
t=px.text(c);print(n,[l for l in t.splitlines() if 'ost' in l or 'rror' in l][:3]);j=px.jobid(t)
if not j:raise SystemExit(t[:500])
px.images(j,D+n+'-fix-out');print('saved',n)
