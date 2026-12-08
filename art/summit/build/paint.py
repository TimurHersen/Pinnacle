# (as run for the 2026-12-08 summits, from a scratch folder holding the frame as mock/: B is gate, C is crag)
import sys,base64,io;sys.path.insert(0,'/home/user/Pinnacle/art/tools');import px
from PIL import Image
D='mock/';n=sys.argv[1];seed=int(sys.argv[2]) if len(sys.argv)>2 else 7
def b64(p):return base64.b64encode(open(p,'rb').read()).decode()
COMMON=("2D side-scroller pixel art, seen exactly from the side, the summit of a grey granite mountain: big irregular "
 "granite blocks with dark cracks, lit from the left, snow lying on every flat top and ledge, matching the granite wall "
 "below it exactly in colours, block size and shading. ")
W={'A':"A steep stepped rock face with a snowy ledge halfway up, a flat-ish snowy summit platform, and on its right a tall jagged rock spire with a red summit flag on its tip, icicles hanging under a snowy overhang on the spire's right flank, a small stone lantern on the platform.",
   'B':"A broad snowy summit platform on top of a vertical rock face with a snowy rock band, an ancient weathered stone arch standing at the back of the platform with a red flag on top, two short carved stone pillars hung with red banners at each end, a jagged rock crag on the far right.",
   'C':"A snowy summit platform ending on the right in a dramatic overhanging rock prow with long icicles hanging beneath it, two stone pillars topped with burning fire bowls, a tall flagpole with a red flag standing in a small cairn between them."}
c,_=px.call('inpaint_image',{"description":COMMON+W[n],"image_base64":b64(D+n+'-init.png'),"mask_image_base64":b64(D+n+'-mask.png'),"seed":seed,"no_background":False})
t=px.text(c);print(n,[l for l in t.splitlines() if 'ost' in l or 'rror' in l][:3]);j=px.jobid(t)
if not j:raise SystemExit(t[:500])
px.images(j,D+n+'-out');print('saved',n)
