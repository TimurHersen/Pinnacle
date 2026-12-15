# titlesign.py: the title's sign, after the owner's concept picture: a wide two-plank wooden board with PINNACLE in
# chunky gold pixel letters, a snowy peak and two brown ones rising behind it (PixelLab, art/ui/kit3/peaks.png), and
# leaves with pink flowers wrapping its ends (art/ui/kit3/foliage*.png). The name is drawn pixel by pixel from
# Alegreya Black (art/ui/kit3/fonts, OFL) with no smoothing, then given an outline, a drop shadow and a gold ramp, so
# it is pixel art like the rest. The name is the game's brand and stays English in every language.
#   python3 art/tools/titlesign.py  ->  assets/ui/kit3/title.png  (and prints where the board sits in it)
import os, random
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART = os.path.join(ROOT, "art", "ui", "kit3")
OUT = os.path.join(ROOT, "assets", "ui", "kit3", "title.png")


def hx(s):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)


INK = hx("#2a1208")
WOOD = [hx(c) for c in ("#5e2a14", "#7a3618", "#924420", "#a45028", "#b45c30", "#c46c38", "#d68046", "#e89a58")]


# ---------- the lettering ----------
def lettering(text="PINNACLE", size=26):
    f = ImageFont.truetype(os.path.join(ART, "fonts", "Alegreya-Black.ttf"), size)
    l, t, r, b = f.getbbox(text)
    m = Image.new("L", (r - l + 4, b - t + 4), 0)
    d = ImageDraw.Draw(m)
    d.fontmode = "1"  # no smoothing: hard pixels
    d.text((2 - l, 2 - t), text, font=f, fill=255)
    W, H = m.size
    mask = [[m.getpixel((x, y)) > 127 for y in range(H)] for x in range(W)]
    ys = [y for x in range(W) for y in range(H) if mask[x][y]]
    y0, y1 = min(ys), max(ys)
    # the gold ramp from the top of the capitals to their foot
    ramp = [hx(c) for c in ("#fff4b0", "#ffe27a", "#ffd04a", "#ffbe30", "#f8a824", "#e8901c", "#cc7414")]
    P = 3  # room round the glyphs for the outline and the shadow
    out = Image.new("RGBA", (W + 2 * P, H + 2 * P + 2), (0, 0, 0, 0))
    on = lambda x, y: 0 <= x < W and 0 <= y < H and mask[x][y]
    # the drop shadow (2 pixels down), then the outline round every glyph
    for x in range(-P, W + P):
        for y in range(-P, H + P + 2):
            if on(x, y - 2) or any(on(x + dx, y - 2 + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                out.putpixel((x + P, y + P), hx("#1c0a04"))
    for x in range(-P, W + P):
        for y in range(-P, H + P):
            if not on(x, y) and any(on(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                out.putpixel((x + P, y + P), INK)
    for x in range(W):
        for y in range(H):
            if not mask[x][y]:
                continue
            k = min(len(ramp) - 1, max(0, int((y - y0) * len(ramp) / (y1 - y0 + 1))))
            c = ramp[k]
            # a bevel: lit where the pixel above is empty, shaded where the one below or to the right is
            if not on(x, y - 1):
                c = hx("#fffbe0")
            elif not on(x, y + 1) or not on(x + 1, y):
                c = hx("#b4600c") if k >= 3 else hx("#e8a030")
            out.putpixel((x + P, y + P), c)
    return out


# ---------- the board: two planks, nailed, a crossbar showing past each end ----------
def board(w, h=34):
    rnd = random.Random(5)
    im = Image.new("RGBA", (w + 12, h), (0, 0, 0, 0))
    # (the crossbar behind, poking out 6 pixels at each end)
    by0, by1 = h // 2 - 4, h // 2 + 4
    for x in range(w + 12):
        for y in range(by0, by1):
            c = WOOD[2] if y in (by0 + 1,) else WOOD[1] if y >= by1 - 2 else WOOD[2]
            im.putpixel((x, y), c)
        im.putpixel((x, by0), INK)
        im.putpixel((x, by1 - 1), INK)
    for y in range(by0, by1):
        im.putpixel((0, y), INK)
        im.putpixel((w + 11, y), INK)
    x0 = 6
    planks = [(1, h // 2), (h // 2, h - 1)]
    for pi, (a, b) in enumerate(planks):
        for y in range(a, b):
            r = y - a
            n = b - a
            base = 6 if r == 0 else 1 if r == n - 1 else 2 if r == n - 2 else [4, 5, 4, 3, 4, 5, 4, 3, 4, 4][r % 10]
            for x in range(w):
                im.putpixel((x0 + x, y), WOOD[base])
        # grain: streaks along each plank
        for _ in range(int(w / 6)):
            y = rnd.randint(a + 2, b - 3)
            s = rnd.randrange(w)
            ln = rnd.randint(4, 18)
            d = rnd.choice((-1, -1, -2, 1))
            for i in range(ln):
                if s + i < w:
                    c = im.getpixel((x0 + s + i, y))
                    k = WOOD.index(c) if c in WOOD else 4
                    im.putpixel((x0 + s + i, y), WOOD[max(1, min(7, k + d))])
        # a knot or two
        for _ in range(2):
            kx, ky = rnd.randint(10, w - 10), rnd.randint(a + 3, b - 4)
            for dx, dy, k in ((0, 0, 0), (1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 2)):
                im.putpixel((x0 + kx + dx, ky + dy), WOOD[k])
    # outline, the seam between the planks, chamfered corners, darker ends
    for x in range(w):
        im.putpixel((x0 + x, 0), INK)
        im.putpixel((x0 + x, h - 1), INK)
        im.putpixel((x0 + x, h // 2), INK)
    for y in range(h):
        im.putpixel((x0, y), INK)
        im.putpixel((x0 + w - 1, y), INK)
        for e in (1, 2):
            if 0 < y < h - 1 and y != h // 2:
                for xx in (x0 + e, x0 + w - 1 - e):
                    c = im.getpixel((xx, y))
                    if c in WOOD:
                        im.putpixel((xx, y), WOOD[max(1, WOOD.index(c) - 2)])
    for (cx, cy, sx, sy) in ((x0, 0, 1, 1), (x0 + w - 1, 0, -1, 1), (x0, h - 1, 1, -1), (x0 + w - 1, h - 1, -1, -1)):
        im.putpixel((cx, cy), (0, 0, 0, 0))
        im.putpixel((cx + sx, cy), (0, 0, 0, 0))
        im.putpixel((cx, cy + sy), (0, 0, 0, 0))
        im.putpixel((cx + sx, cy + sy), INK)
    # nails, two to each plank end
    for (nx, ny) in ((x0 + 4, 4), (x0 + w - 6, 4), (x0 + 4, h - 7), (x0 + w - 6, h - 7)):
        for dx, dy, c in ((0, 0, "#a89890"), (1, 0, "#4a3a36"), (0, 1, "#4a3a36"), (1, 1, "#24160f")):
            im.putpixel((nx + dx, ny + dy), hx(c))
    return im, x0


def compose():
    text = lettering()
    bw = text.width + 22
    bd, bx0 = board(bw, text.height + 12)
    peaks_p = os.path.join(ART, "peaks.png")
    peaks = Image.open(peaks_p).convert("RGBA") if os.path.exists(peaks_p) else None
    if peaks:
        peaks = peaks.crop(peaks.getbbox())
    ph = peaks.height if peaks else 0
    over = 6  # the board covers the peaks' foot by this much
    leaf = [Image.open(os.path.join(ART, n + ".png")).convert("RGBA") for n in ("foliage", "foliage-b", "foliage-c")]
    pad = 18  # room each side for the leaves
    W = max(bd.width + 2 * pad, (peaks.width if peaks else 0) + 8)
    H = ph - over + bd.height + 10
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    by = max(0, ph - over)
    if peaks:
        im.alpha_composite(peaks, ((W - peaks.width) // 2, 0))
    bx = (W - bd.width) // 2
    im.alpha_composite(bd, (bx, by))
    tx = (W - text.width) // 2
    ty = by + (bd.height - text.height) // 2 + 1
    im.alpha_composite(text, (tx, ty))
    # leaves over the board's ends: the big cluster at the top left, another turned round at the top right, the small
    # one under each lower corner
    L = leaf[0]
    im.alpha_composite(L, (bx - 4, by - 10))
    R = leaf[1].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    im.alpha_composite(R, (bx + bd.width - R.width + 4, by - 10))
    s = leaf[2].transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    im.alpha_composite(s, (bx - 6, by + bd.height - s.height + 8))
    im.alpha_composite(s.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (bx + bd.width - s.width + 6, by + bd.height - s.height + 8))
    im = im.crop(im.getbbox())
    im.save(OUT)
    print(f"title.png {im.width}x{im.height}; board {bd.width}x{bd.height}")


if __name__ == "__main__":
    compose()
