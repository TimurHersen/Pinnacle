"""Makes assets/maps/jeep.png, the map's jeep sheet, from the 64px PixelLab sheet in art/maps/src/jeep-64.png.
The jeep at 64px was far too big on the paintings, so each frame is scaled down on its own (Lanczos, so its
lines stay clean) and its edge made hard again (alpha cut at 110), keeping the sheet's 8 rows of 9 frames."""
import sys
from PIL import Image

CELL, OUT = 64, int(sys.argv[1]) if len(sys.argv) > 1 else 40
src = Image.open("art/maps/src/jeep-64.png").convert("RGBA")
cols, rows = src.width // CELL, src.height // CELL
out = Image.new("RGBA", (cols * OUT, rows * OUT))
for r in range(rows):
    for c in range(cols):
        f = src.crop((c * CELL, r * CELL, (c + 1) * CELL, (r + 1) * CELL)).resize((OUT, OUT), Image.LANCZOS)
        f.putalpha(f.getchannel("A").point(lambda v: 255 if v > 110 else 0))
        out.paste(f, (c * OUT, r * OUT))
out.save("assets/maps/jeep.png", optimize=True)
print("assets/maps/jeep.png", out.size)
