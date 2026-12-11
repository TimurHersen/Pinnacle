# pet-wear.py : the wearables for a climber's companion (Ash, Ember's cat), drawn here pixel by pixel.
#
# Ash is part of Ember's drawn frames (assets/climbers/redcat/ash.json says where her head is on each), so her pieces
# are small pictures placed on her head by the game (js/scene/ash.js `ashHat`), seen from the front as she mostly is.
# Each piece: assets/clothes/pet/<id>.png, and its wardrobe icon assets/clothes/icons/<id>.png (square, a pixel of
# room). Where her head point (between her eyes) goes on the picture is the item's `at` in js/data/wardrobe.js.
#
#   python3 art/tools/pet-wear.py
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
C = {"k": (42, 28, 16), "G": (255, 214, 92), "g": (232, 170, 48), "d": (170, 112, 30), "B": (46, 86, 178)}
PIECES = {
    # The princess nemes: the striped royal head cloth of Egypt in gold and lapis, over her head and ears, a gold
    # band across the brow, its lappets down beside her cheeks, and the uraeus, the golden cobra of royalty, rising
    # at the top. Her face shows through. (head point at 6, 7)
    "nemes": [
        ".....kk.....",
        "....kGdk....",
        ".....kd.....",
        "..kkkGgkkk..",
        ".kBGBGBGBGk.",
        "kdGGGGGGGGdk",
        "kBk......kBk",
        "kgk......kgk",
        "kBk......kBk",
        ".k........k.",
    ]
}
for pid, art in PIECES.items():
    w, h = len(art[0]), len(art)
    im = Image.new("RGBA", (w, h))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch in C:
                im.putpixel((x, y), C[ch] + (255,))
    im.save(os.path.join(ROOT, "assets", "clothes", "pet", pid + ".png"))
    n = max(w, h) + 2
    ic = Image.new("RGBA", (n, n))
    ic.paste(im, ((n - w) // 2, (n - h) // 2))
    ic.save(os.path.join(ROOT, "assets", "clothes", "icons", pid + ".png"))
    print(pid, w, h)
