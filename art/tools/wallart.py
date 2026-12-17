# wallart.py: a map's climbing art (the wall texture and the camp ledge) painted by PixelLab in the style of the map's
# own backdrop. The method and the lessons behind it: .claude/skills/pinnacle-map-art/SKILL.md.
#
#   python3 wallart.py style  <backdrop.png> x y size <out.png>        crop a rock-only style reference
#   python3 wallart.py wall   <style.png> <out-prefix> "<rock words>" [seed]   a wall texture (512 style -> 512, 25 gen)
#   python3 wallart.py seam   <texture.png> <out-prefix> "<rock words>" [seed] make it tile (25 gen)
#   python3 wallart.py seam   <texture.png> <out-prefix> "<rock words>" [seed] flash   the same for a 256 texture (9 gen)
#   python3 wallart.py tiled  <texture.png> <out.png>                   2x2 preview with the joins in the middle
#   python3 wallart.py ledge  <style.png> <out-prefix> "<ledge words>" [seed]  a camp ledge (288 style -> 288, 15 gen)
#   python3 wallart.py crop   <ledge.png> <out.png>                     cut the ledge to its own height
# Run from art/tools (px.py, the PixelLab client, lives here). The network proxy adds the PixelLab key.
import sys, io, base64, math
from PIL import Image, ImageChops
import px

def b64(im):
    f = io.BytesIO(); im.save(f, "PNG"); return base64.b64encode(f.getvalue()).decode()

def run(tool, args, out):
    c, _ = px.call(tool, args); t = px.text(c)
    print([l for l in t.splitlines() if "cost" in l or "rror" in l])
    j = px.jobid(t)
    if not j: raise SystemExit(t[:400])
    px.images(j, out); print("saved", out + "-0.png")

WALL = ("a sheer vertical {rock} cliff wall seen straight on, filling the whole picture edge to edge, flat front view "
        "with no depth, no sky, no ground, no arches, no paths, no stairs: {words}, lit from the left with deep shadows "
        "on the right sides")
LEDGE = ("one long thin rock ledge sticking out to the left from a cliff, seen exactly from the side, side-scroller "
         "platform: a perfectly flat, level, sunlit top {words}; it spans the whole width of the picture and is only "
         "about a quarter as tall as the picture; nothing else, transparent background")

cmd = sys.argv[1]
if cmd == "style":
    src, x, y, s, out = sys.argv[2], *map(int, sys.argv[3:6]), sys.argv[6]
    Image.open(src).convert("RGB").crop((x, y, x + s, y + s)).save(out)
elif cmd == "wall":
    style, out, words = sys.argv[2:5]
    seed = int(sys.argv[5]) if len(sys.argv) > 5 else 11
    run("create_image_pro_from_style", {"description": WALL.format(rock="rock", words=words),
        "style_images": [{"base64": b64(Image.open(style).convert("RGB"))}], "no_background": False, "seed": seed}, out)
elif cmd == "seam":
    # shift by half so the picture's own edges meet in a cross in the middle, blank a wavy band along that cross to
    # one flat rock colour (left visible, the model keeps the straight joins), and have it painted afresh
    src, out, words = sys.argv[2:5]
    seed = int(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5].isdigit() else 8
    im = Image.open(src).convert("RGB"); W, H = im.size
    r = ImageChops.offset(im, W // 2, H // 2)
    m = Image.new("L", (W, H), 0); mp = m.load()
    for y in range(H):
        cx = W / 2 + 14 * math.sin(y / 37.0) + 8 * math.sin(y / 13.0 + 1)
        for x in range(W):
            cy = H / 2 + 12 * math.sin(x / 41.0 + 2) + 6 * math.sin(x / 17.0)
            if abs(x - cx) < 30 or abs(y - cy) < 24: mp[x, y] = 255
    mid = sorted(im.getdata(), key=lambda p: sum(p))[len(im.getdata()) // 2]
    r.paste(mid, (0, 0), m)
    desc = words + ", continuing smoothly from the rock around, the same light and colours, no straight lines, no ledge, no new objects"
    if sys.argv[-1] == "flash":
        # (Pro Flash takes up to 256 a side and returns only the band: it is laid back over the shifted picture)
        r.save(out + "-in.png")
        run("inpaint_image_pro_flash", {"description": desc, "image_base64": b64(r),
            "mask_image_base64": b64(m.convert("RGB")), "seed": seed}, out + "-band")
        band = Image.open(out + "-band-0.png").convert("RGBA")
        r.paste(band.convert("RGB"), (0, 0), m); r.save(out + "-0.png"); print("saved", out + "-0.png")
    else:
        run("inpaint_image", {"description": desc, "image_base64": b64(r), "mask_image_base64": b64(m),
            "seed": seed, "no_background": False}, out)
elif cmd == "tiled":
    a = Image.open(sys.argv[2]).convert("RGB"); W, H = a.size
    t = Image.new("RGB", (W * 2, H * 2))
    for x in (0, W):
        for y in (0, H): t.paste(a, (x, y))
    t.crop((W // 2, H // 2, W * 3 // 2, H * 3 // 2)).save(sys.argv[3])
elif cmd == "ledge":
    style, out, words = sys.argv[2:5]
    seed = int(sys.argv[5]) if len(sys.argv) > 5 else 5
    run("create_image_pro_from_style", {"description": LEDGE.format(words=words),
        "style_images": [{"base64": b64(Image.open(style).convert("RGB"))}], "no_background": True, "seed": seed}, out)
elif cmd == "crop":
    a = Image.open(sys.argv[2]).convert("RGBA"); b = a.getbbox()
    a = a.crop((0, b[1], a.width, b[3])); a.save(sys.argv[3]); print(a.size)
else:
    raise SystemExit(__doc__ or "see the top of this file")
