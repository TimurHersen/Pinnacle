# uikit3.py: the UI kit's pixel-art pieces (the owner's "Visual Redesign 2.0" reference), drawn pixel by pixel so
# every piece tiles and stretches exactly as a CSS nine-slice (border-image) at 2 screen pixels per art pixel.
#   python3 art/tools/uikit3.py   ->  assets/ui/kit3/*.png
# Pieces: the wooden window (plain, and with leaves and flowers spilling over two or four corners), the inner
# parchment card, buttons (red, green, cream, each with its pressed state), item slots (plain, picked, worn), tabs,
# the wooden title plank, the cream plaque and ribbon, the progress bar's track and fill, the section rule's diamond.
# The colours were sampled from the reference picture. Wood grain is drawn with a period that divides the tile, so a
# beam repeats without a seam. The slices each piece is cut at are printed (and kept in css/kit-tokens.css).
import os, random
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assets", "ui", "kit3")
DECO = os.path.join(ROOT, "art", "ui", "kit3")
os.makedirs(OUT, exist_ok=True)


def hx(s):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)


# ---------- the palette (from the reference) ----------
INK = hx("#2a1610")  # the outline round every piece
WOOD = [hx(c) for c in ("#6e3418", "#86421e", "#9c5028", "#ac5c30", "#bc6a38", "#cc7c42", "#dc904e", "#eca860")]
PARCH = hx("#f2cf98")
PARCH_SPECK = [hx("#ecc58c"), hx("#f6d8a6"), hx("#eec890")]
PARCH_EDGE = [hx("#c98c52"), hx("#daa468"), hx("#e6b87e"), hx("#eec58c")]


def img(w, h):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def put(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), c)


def speckle(im, box, base, specks, rate, seed, period=None):
    """fill box with base and scattered specks; with a period, the pattern repeats every period pixels (tiles)"""
    x0, y0, x1, y1 = box
    rnd = random.Random(seed)
    cells = {}
    for y in range(y0, y1):
        for x in range(x0, x1):
            k = ((x - x0) % period[0], (y - y0) % period[1]) if period else (x, y)
            if k not in cells:
                cells[k] = rnd.choice(specks) if rnd.random() < rate else base
            im.putpixel((x, y), cells[k])


# ---------- wood: a beam of thickness t along a length, grain tiling every `period` ----------
def beam(length, t, seed, period):
    """a horizontal beam, lit from above: row 0 the light edge, the last row the shaded one, grain streaks between"""
    rnd = random.Random(seed)
    rows = []
    tones = [5, 4, 3, 4, 5, 3, 4, 2, 4, 3]
    for r in range(t):
        if r == 0:
            rows.append([7] * period)
            continue
        if r == t - 1:
            rows.append([1] * period)
            continue
        base = tones[(r * 3 + seed) % len(tones)] if r > 1 else 6
        line = [base] * period
        # streaks: runs of one tone darker or lighter, wrapping round the period so the beam tiles
        for _ in range(rnd.randint(3, 5)):
            s = rnd.randrange(period)
            n = rnd.randint(3, max(4, period // 2))
            d = rnd.choice((-2, -1, -1, 1, 2))
            for i in range(n):
                line[(s + i) % period] = max(1, min(6, base + d))
        rows.append(line)
    # a knot now and then
    if t >= 6 and rnd.random() < 0.7:
        kx, ky = rnd.randrange(period), rnd.randint(2, t - 3)
        for dx, dy, tone in ((0, 0, 0), (1, 0, 1), (-1, 0, 1), (0, 1, 2)):
            rows[ky + dy][(kx + dx) % period] = tone
    out = img(length, t)
    for y in range(t):
        for x in range(length):
            out.putpixel((x, y), WOOD[rows[y][x % period]])
    return out


def frame(name, edge=48, beam_t=8, fade=4, margin=0, deco=None, slice_min=0, hollow=False):
    """the wooden window. Layers outside in: outline, beam (beam_t), a dark joint line, then the parchment, darker
    for `fade` pixels next to the wood. Corners: the beams meet at a mitre, held by a nail. `margin` transparent
    pixels round it for leaves to spill into (CSS draws them with border-image-outset)."""
    b = 1 + beam_t + 1  # outline + beam + inner dark line
    s = max(margin + b + fade, slice_min)  # the slice (big enough to hold a corner's leaves)
    W = 2 * s + edge
    im = img(W, W)
    m = margin
    inner = W - 2 * m
    # parchment, the centre tile repeating every `edge` (so `round` tiles it cleanly)
    speckle(im, (m + b, m + b, W - m - b, W - m - b), PARCH, PARCH_SPECK, 0.07, 11, period=(edge, edge))
    # (with a big slice the parchment between the fade and the centre is part of the edge tiles; its specks use the
    # same period, so it still lines up)
    # the darker parchment next to the wood: deeper on the top and left (the frame's shadow)
    for i in range(fade):
        c = PARCH_EDGE[i]
        for k in range(m + b + i, W - m - b - i):
            put(im, k, m + b + i, c)  # top
            put(im, m + b + i, k, c)  # left
        c2 = PARCH_EDGE[min(3, i + 2)]
        for k in range(m + b + i, W - m - b - i):
            put(im, k, W - m - b - 1 - i, c2)  # bottom
            put(im, W - m - b - 1 - i, k, c2)  # right
    # four beams; the vertical ones are horizontal beams turned, each with its own grain
    top = beam(inner, beam_t, 3, edge)
    bot = beam(inner, beam_t, 7, edge)
    lef = beam(inner, beam_t, 5, edge).transpose(Image.Transpose.ROTATE_90).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    rig = beam(inner, beam_t, 9, edge).transpose(Image.Transpose.ROTATE_270)
    # (the side beams are lit on their left, shaded on their right, like the top and bottom ones from above)
    lef = lef.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    rig = rig.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    bot = bot.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    o = m + 1
    L = inner - 2
    # the mitres: each beam is drawn only on its side of the corner diagonals
    for y in range(beam_t):
        for x in range(L):
            if x >= y and x < L - y:
                im.putpixel((o + x, o + y), top.getpixel((x, y)))
                im.putpixel((o + x, W - o - 1 - y), bot.getpixel((x, beam_t - 1 - y)))
            if x >= y and x < L - y:
                im.putpixel((o + y, o + x), lef.getpixel((y, x)))
                im.putpixel((W - o - 1 - y, o + x), rig.getpixel((beam_t - 1 - y, x)))
    # the mitre seams, a darker line along each diagonal
    for i in range(1, beam_t):
        for (x, y) in ((o + i, o + i), (W - o - 1 - i, o + i), (o + i, W - o - 1 - i), (W - o - 1 - i, W - o - 1 - i)):
            im.putpixel((x, y), WOOD[1])
    # outline and the dark line inside the beams
    for k in range(m, W - m):
        for (x, y) in ((k, m), (k, W - m - 1), (m, k), (W - m - 1, k)):
            im.putpixel((x, y), INK)
    for k in range(m + b - 1, W - m - b + 1):
        for (x, y) in ((k, m + b - 1), (k, W - m - b), (m + b - 1, k), (W - m - b, k)):
            im.putpixel((x, y), hx("#4a2414"))
    # rounded outer corners: the corner pixel cut, the next ones in shaded wood
    for (cx, cy, sx, sy) in ((m, m, 1, 1), (W - m - 1, m, -1, 1), (m, W - m - 1, 1, -1), (W - m - 1, W - m - 1, -1, -1)):
        im.putpixel((cx, cy), (0, 0, 0, 0))
        im.putpixel((cx + sx, cy), INK)
        im.putpixel((cx, cy + sy), INK)
        im.putpixel((cx + sx, cy + sy), INK)
        # a nail at each corner of the beams
        nx, ny = cx + sx * (2 + beam_t // 2 - 1), cy + sy * (2 + beam_t // 2 - 1)
        im.putpixel((nx, ny), hx("#3a2a26"))
        im.putpixel((nx + sx, ny), hx("#3a2a26"))
        im.putpixel((nx, ny + sy), hx("#3a2a26"))
        im.putpixel((nx + sx, ny + sy), hx("#2a1c1a"))
        im.putpixel((nx if sx > 0 else nx + sx, ny if sy > 0 else ny + sy), hx("#9a8a80"))
    if hollow:
        # (hollow: the parchment left out, so the window's own CSS background shows (the title menu's honey
        # gradient); the frame's shadow on it kept as a see-through dark band)
        shade = {PARCH_EDGE[i]: (70, 30, 8, a) for i, a in enumerate((110, 70, 40, 18))}
        for y in range(m + b, W - m - b):
            for x in range(m + b, W - m - b):
                c = im.getpixel((x, y))
                if c in shade:
                    im.putpixel((x, y), shade[c])
                elif c == PARCH or c in PARCH_SPECK:
                    im.putpixel((x, y), (0, 0, 0, 0))
    if deco:
        deco(im, W, m)
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {W}x{W} slice {s} (frame {b + fade}, margin {margin})")
    return im


# ---------- the inner card: lighter parchment, a soft tan edge, chamfered corners ----------
def card(name, fill="#f8dcaa", edge="#cf9a5e", hi="#fff0cc", lo="#e9bd84", n=8):
    W = 2 * 4 + n
    im = img(W, W)
    speckle(im, (1, 1, W - 1, W - 1), hx(fill), [hx(lo), hx(hi)], 0.05, 5, period=(n, n))
    for k in range(W):
        for (x, y) in ((k, 0), (k, W - 1), (0, k), (W - 1, k)):
            im.putpixel((x, y), hx(edge))
    for k in range(1, W - 1):
        im.putpixel((k, 1), hx(hi))
        im.putpixel((k, W - 2), hx(lo))
    for (x, y) in ((0, 0), (W - 1, 0), (0, W - 1), (W - 1, W - 1)):
        im.putpixel((x, y), (0, 0, 0, 0))
    for (x, y) in ((1, 1), (W - 2, 1), (1, W - 2), (W - 2, W - 2)):
        im.putpixel((x, y), hx(edge))
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {W}x{W} slice 4")


# ---------- buttons: outline, chamfered corners, a lit top edge, a thick dark lower lip; pressed: no lip ----------
BTN = {
    "red": dict(body="#b8362a", specks=["#ae3026", "#c23e30"], hi=["#e8664e", "#cc4834"], lo=["#8e2618", "#6c1a10"]),
    "green": dict(body="#6e8e34", specks=["#66862e", "#78983a"], hi=["#a8c45c", "#86a644"], lo=["#4e6a20", "#3a5016"]),
    "cream": dict(body="#f3cf96", specks=["#ecc48a", "#f8dca8"], hi=["#fff0cc", "#fadfae"], lo=["#d4a066", "#b98048"]),
    "wood": dict(body="#a85430", specks=["#9c4e28", "#b4603a"], hi=["#d48a52", "#c47444"], lo=["#7e3a1e", "#6a3018"]),
}


def button(kind, pressed=False, moss=False, n=8):
    c = BTN[kind]
    S = 6  # slice: sides 6, top 5 (outline + 2 lit + body), bottom 7 (body + lip 3 + outline)
    T, B = 5, 7
    W, H = 2 * S + n, T + B + n
    im = img(W, H)
    lip = 1 if pressed else 3
    body0 = 1  # first row inside the outline
    speckle(im, (1, 1, W - 1, H - 1), hx(c["body"]), [hx(x) for x in c["specks"]], 0.08, 3, period=(n, n))
    if pressed:
        # pushed in: the top edge in shadow, the body a shade darker, only one row of lip
        for x in range(1, W - 1):
            im.putpixel((x, 1), hx(c["lo"][0]))
            im.putpixel((x, 2), hx(c["lo"][0]) if kind != "cream" else hx("#e2b47c"))
    else:
        for x in range(1, W - 1):
            im.putpixel((x, 1), hx(c["hi"][0]))
            im.putpixel((x, 2), hx(c["hi"][1]))
        for y in range(1, H - 1 - lip):
            im.putpixel((1, y), hx(c["hi"][1]))
    for i in range(lip):
        for x in range(1, W - 1):
            im.putpixel((x, H - 2 - i), hx(c["lo"][1] if i == 0 else c["lo"][0]))
    for y in range(1, H - 1):
        im.putpixel((W - 2, y), hx(c["lo"][0]))
    # outline with 2-pixel chamfered corners
    for x in range(W):
        im.putpixel((x, 0), INK)
        im.putpixel((x, H - 1), INK)
    for y in range(H):
        im.putpixel((0, y), INK)
        im.putpixel((W - 1, y), INK)
    for (x, y, sx, sy) in ((0, 0, 1, 1), (W - 1, 0, -1, 1), (0, H - 1, 1, -1), (W - 1, H - 1, -1, -1)):
        im.putpixel((x, y), (0, 0, 0, 0))
        im.putpixel((x + sx, y), (0, 0, 0, 0))
        im.putpixel((x, y + sy), (0, 0, 0, 0))
        im.putpixel((x + sx, y + sy), INK)
    if moss:
        # little clumps of moss on two corners, as on the reference's red button
        g = [hx("#2e4a1a"), hx("#4a7a2a"), hx("#6a9a34"), hx("#8aba44")]
        for (x, y, k) in ((1, 2, 1), (2, 1, 2), (2, 2, 3), (3, 1, 1), (1, 3, 2), (3, 2, 2), (1, 4, 1)):
            im.putpixel((x, y), g[k])
        for (x, y, k) in ((W - 2, H - 3, 1), (W - 3, H - 2, 2), (W - 3, H - 3, 3), (W - 4, H - 2, 1), (W - 2, H - 4, 2), (W - 4, H - 3, 2)):
            im.putpixel((x, y), g[k])
    name = f"btn-{kind}{'-down' if pressed else ''}"
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {W}x{H} slice {T} {S} {B} {S}")


# ---------- item slots: a soft tan well; picked: a red ring; worn: a green ring ----------
def slot(name, ring=None, fill="#e6b47a", n=8):
    S = 5
    W = 2 * S + n
    im = img(W, W)
    speckle(im, (1, 1, W - 1, W - 1), hx(fill), [hx("#e0aa70"), hx("#ecbe86")], 0.06, 9, period=(n, n))
    edge = hx("#b8763e")
    for k in range(W):
        for (x, y) in ((k, 0), (k, W - 1), (0, k), (W - 1, k)):
            im.putpixel((x, y), edge)
    # sunk in: shadow inside the top and left, light inside the bottom and right
    for k in range(1, W - 1):
        im.putpixel((k, 1), hx("#c98a50"))
        im.putpixel((1, k), hx("#c98a50"))
        im.putpixel((k, 2), hx("#d89c62"))
        im.putpixel((k, W - 2), hx("#f2c892"))
        im.putpixel((W - 2, k), hx("#f2c892"))
    if ring:
        for k in range(1, W - 1):
            for (x, y) in ((k, 1), (k, W - 2), (1, k), (W - 2, k), (k, 2), (k, W - 3), (2, k), (W - 3, k)):
                im.putpixel((x, y), hx(ring[0]))
        for k in range(3, W - 3):
            im.putpixel((k, 3), hx(ring[1]))
    for (x, y, sx, sy) in ((0, 0, 1, 1), (W - 1, 0, -1, 1), (0, W - 1, 1, -1), (W - 1, W - 1, -1, -1)):
        im.putpixel((x, y), (0, 0, 0, 0))
        im.putpixel((x + sx, y), (0, 0, 0, 0))
        im.putpixel((x, y + sy), (0, 0, 0, 0))
        im.putpixel((x + sx, y + sy), edge if not ring else hx(ring[0]))
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {W}x{W} slice {S}")


# ---------- tabs: chamfered top corners, open at the foot; the chosen one lighter ----------
def tab(name, fill, hi, n=8):
    S, T = 5, 5
    W, H = 2 * S + n, T + n + 3
    im = img(W, H)
    speckle(im, (1, 1, W - 1, H), hx(fill), [hx(hi)], 0.05, 4, period=(n, n))
    for x in range(W):
        im.putpixel((x, 0), INK)
    for y in range(H):
        im.putpixel((0, y), INK)
        im.putpixel((W - 1, y), INK)
    for x in range(1, W - 1):
        im.putpixel((x, 1), hx(hi))
    for (x, sx) in ((0, 1), (W - 1, -1)):
        for (dx, dy) in ((0, 0), (sx, 0), (0, 1), (2 * sx, 0), (0, 2)):
            im.putpixel((x + dx, dy), (0, 0, 0, 0))
        im.putpixel((x + sx, 1), INK)
        im.putpixel((x + 2 * sx, 1), INK)
        im.putpixel((x + sx, 2), INK)
        im.putpixel((x, 3), INK)
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {W}x{H} slice {T} {S} 3 {S}")


# ---------- the title plank: a wooden board with nails at its ends ----------
def plank(name, t=16, n=32):
    S = 7
    W, H = 2 * S + n, t
    im = img(W, H)
    b = beam(W - 2, t - 2, 13, n)
    im.paste(b, (1, 1))
    for x in range(W):
        im.putpixel((x, 0), INK)
        im.putpixel((x, H - 1), INK)
    for y in range(H):
        im.putpixel((0, y), INK)
        im.putpixel((W - 1, y), INK)
    for (x, y, sx, sy) in ((0, 0, 1, 1), (W - 1, 0, -1, 1), (0, H - 1, 1, -1), (W - 1, H - 1, -1, -1)):
        im.putpixel((x, y), (0, 0, 0, 0))
        im.putpixel((x + sx, y + sy), INK)
    # (a seam between two boards, and the nails)
    for x in range(1, W - 1):
        im.putpixel((x, H // 2), WOOD[1])
    for (x, y) in ((3, 3), (W - 5, 3), (3, H - 5), (W - 5, H - 5)):
        im.putpixel((x, y), hx("#3a2a26"))
        im.putpixel((x + 1, y), hx("#3a2a26"))
        im.putpixel((x, y + 1), hx("#2a1c1a"))
        im.putpixel((x + 1, y + 1), hx("#2a1c1a"))
        im.putpixel((x, y), hx("#a09088"))
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {W}x{H} slice 6 {S} 6 {S}")


# ---------- the ribbon: a cream band with its tails folded back in tan ----------
def ribbon(name, n=16):
    S, H = 9, 14
    W = 2 * S + n
    im = img(W, H)
    tan, tanD = hx("#d8a066"), hx("#b07844")
    for side in (0, 1):
        for y in range(3, H):
            for x in range(0, 7):
                cut = (x <= 2 and abs(y - (H + 3) // 2) < 3 - x)
                if not cut:
                    im.putpixel((x if side == 0 else W - 1 - x, y), tan if y < H - 2 else tanD)
        # the fold under the band
        for y in range(H - 4, H - 1):
            im.putpixel((6 if side == 0 else W - 7, y), tanD)
    speckle(im, (5, 1, W - 5, H - 3), hx("#f6d8a2"), [hx("#f0cc92"), hx("#fbe4b6")], 0.06, 2, period=(n, n))
    for x in range(5, W - 5):
        im.putpixel((x, 1), hx("#fff0cc"))
        im.putpixel((x, H - 4), hx("#dcae76"))
    # outlines
    px = im.load()
    out = img(W, H)
    for y in range(H):
        for x in range(W):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if 0 <= x + dx < W and 0 <= y + dy < H and px[x + dx, y + dy][3]:
                        out.putpixel((x, y), INK)
                        break
    im.alpha_composite(out)
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {W}x{H} slice 4 {S} 4 {S}")


# ---------- the progress bar: a dark wooden track, a gold fill ----------
def bar():
    n = 8
    W, H = 6 + n, 8
    t = img(W, H)
    for y in range(H):
        for x in range(W):
            t.putpixel((x, y), hx("#5a2e1a"))
    for x in range(W):
        t.putpixel((x, 0), INK)
        t.putpixel((x, H - 1), INK)
        t.putpixel((x, 1), hx("#3e1e10"))
        t.putpixel((x, H - 2), hx("#7a4428"))
    for y in range(H):
        t.putpixel((0, y), INK)
        t.putpixel((W - 1, y), INK)
    for (x, y) in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)):
        t.putpixel((x, y), (0, 0, 0, 0))
    t.save(os.path.join(OUT, "bar-track.png"))
    f = img(W, H)
    rows = ["#2a1610", "#fde08a", "#fcd04a", "#fcb418", "#fcb418", "#f09a1c", "#d07a18", "#2a1610"]
    for y, c in enumerate(rows):
        for x in range(W):
            f.putpixel((x, y), hx(c))
    for y in range(H):
        f.putpixel((0, y), INK)
        f.putpixel((W - 1, y), INK)
    for (x, y) in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)):
        f.putpixel((x, y), (0, 0, 0, 0))
    f.save(os.path.join(OUT, "bar-fill.png"))
    print("bar-track, bar-fill: 14x8 slice 3")


# ---------- the section rule's diamond ----------
def diamond():
    im = img(7, 7)
    for y in range(7):
        for x in range(7):
            d = abs(x - 3) + abs(y - 3)
            if d == 3:
                im.putpixel((x, y), hx("#7a4422"))
            elif d < 3:
                im.putpixel((x, y), hx("#e2a65c") if (x + y) < 6 else hx("#b8763e"))
    im.save(os.path.join(OUT, "diamond.png"))
    print("diamond: 7x7")


# ---------- leaves and flowers over a window's corners (PixelLab clusters in art/ui/kit3, when there) ----------
def leafy(corners):
    """leaves and flowers over the corners: tl the main cluster, br another turned round, tr and bl the third"""

    def draw(im, W, m):
        for k in corners:
            name = {"tl": "foliage", "br": "foliage-b", "tr": "foliage-c", "bl": "foliage-c"}[k]
            p = os.path.join(DECO, name + ".png")
            if not os.path.exists(p):
                continue
            g = Image.open(p).convert("RGBA")
            if k in ("tr", "br"):
                g = g.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if k in ("bl", "br"):
                g = g.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            x = 0 if k[1] == "l" else W - g.width
            y = 0 if k[0] == "t" else W - g.height
            im.alpha_composite(g, (x, y))

    return draw


frame("frame")
frame("frame-leafy", margin=8, deco=leafy(("tl", "br")), slice_min=38)
frame("frame-flowers", margin=8, deco=leafy(("tl", "tr", "bl", "br")), slice_min=38)
frame("frame-flowers-hollow", margin=8, deco=leafy(("tl", "tr", "bl", "br")), slice_min=38, hollow=True)
card("card")
card("card-dark", fill="#e8bc82", edge="#b8763e", hi="#f2cc96", lo="#dcae74")
for k in BTN:
    button(k, moss=(k == "red"))
    button(k, pressed=True, moss=(k == "red"))
slot("slot")
slot("slot-sel", ring=("#cc3a30", "#f07060"))
slot("slot-on", ring=("#4e7e26", "#8ab84a"))
slot("slot-gold", ring=("#d8961c", "#ffd860"), fill="#f4cc90")
tab("tab", "#d89c6c", "#e4ac7a")
tab("tab-on", "#f8d8a4", "#fff0cc")
plank("plank")
ribbon("ribbon")
bar()
diamond()


# ---------- icons: PixelLab's (art/ui/kit3/icons, made in the reference's brown leather style) and three drawn here ----
DRAWN = {
    "face": [
        "................",
        "................",
        "................",
        "................",
        ".kkkkkk..kkkkkk.",
        "kkbbbbkkkkbbbbkk",
        "kbllbbbkkbllbbbk",
        "kblbbbbkkblbbbbk",
        "kbbbbbdk.kbbbbdk",
        ".kbbbdk...kbbdk.",
        "..kkkk.....kkkk.",
        "................",
    ],
    "book": [
        "................",
        "................",
        "..kkkk....kkkk..",
        ".kpppkk..kkpppk.",
        ".kppppkkkkppppk.",
        ".kpllppkkpplppk.",
        ".kppppbkkbppppk.",
        ".kpllppbbpplppk.",
        ".kppppbkkbppppk.",
        ".kpllppkkpplppk.",
        ".kppppkkkkppppk.",
        "kkkkkbbbbbbkkkkk",
        "kbbbbbbddbbbbbbk",
        ".kkkkkkkkkkkkkk.",
    ],
    "play": [
        "................",
        "...kk...........",
        "...kwkk.........",
        "...kwwwkk.......",
        "...kwwwwwkk.....",
        "...kwwwwwwwkk...",
        "...kwwwwwwwwwk..",
        "...kpwwwwwwwkk..",
        "...kppwwwwkk....",
        "...kpppwkk......",
        "...kppkk........",
        "...kkk..........",
    ],
}
PAL = {"k": "#2a1610", "b": "#8a4a26", "d": "#5e2c18", "l": "#c98a50", "p": "#f6dcae", "w": "#fff4dc"}


def icons():
    src = os.path.join(DECO, "icons")
    out = os.path.join(OUT, "icons")
    os.makedirs(out, exist_ok=True)
    for f in sorted(os.listdir(src)):
        Image.open(os.path.join(src, f)).convert("RGBA").save(os.path.join(out, f))
    for k, rows in DRAWN.items():
        im = img(16, 16)
        y0 = (16 - len(rows)) // 2
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in PAL:
                    im.putpixel((x, y0 + y), hx(PAL[ch]))
        im.save(os.path.join(out, k + ".png"))
    print("icons:", len(os.listdir(out)))


# ---------- a picture's frame: thin carved wood with gold brackets at the corners (no fill: the picture shows) ----------
def artframe():
    W = 20
    im = img(W, W)
    b = beam(W, 3, 21, 16)
    for y in range(3):
        for x in range(W):
            c = b.getpixel((x, y))
            for (px_, py_) in ((x, 1 + y), (x, W - 2 - y)):
                im.putpixel((px_, py_), c)
            for (px_, py_) in ((1 + y, x), (W - 2 - y, x)):
                im.putpixel((px_, py_), c)
    for k in range(W):
        for (x, y) in ((k, 0), (k, W - 1), (0, k), (W - 1, k), (k, 4), (k, W - 5), (4, k), (W - 5, k)):
            if (x, y) in ((k, 4), (k, W - 5), (4, k), (W - 5, k)) and not (4 <= k <= W - 5):
                continue
            im.putpixel((x, y), INK)
    gold, goldD = hx("#f0c050"), hx("#a86c18")
    for (cx, cy, sx, sy) in ((0, 0, 1, 1), (W - 1, 0, -1, 1), (0, W - 1, 1, -1), (W - 1, W - 1, -1, -1)):
        im.putpixel((cx, cy), (0, 0, 0, 0))
        for i in range(1, 6):
            im.putpixel((cx + sx * i, cy + sy * 1), gold if i < 5 else goldD)
            im.putpixel((cx + sx * 1, cy + sy * i), gold if i < 5 else goldD)
        im.putpixel((cx + sx * 2, cy + sy * 2), goldD)
    for y in range(5, W - 5):
        for x in range(5, W - 5):
            im.putpixel((x, y), (0, 0, 0, 0))
    im.save(os.path.join(OUT, "artframe.png"))
    print("artframe: 20x20 slice 6")


# ---------- honey parchment specks: a see-through tile laid over a window's own gradient ----------
def specks():
    n = 32
    im = img(n, n)
    rnd = random.Random(17)
    for y in range(n):
        for x in range(n):
            r = rnd.random()
            if r < 0.05:
                im.putpixel((x, y), (120, 60, 20, 38))
            elif r < 0.09:
                im.putpixel((x, y), (255, 236, 190, 46))
    im.save(os.path.join(OUT, "specks.png"))
    print("specks: 32x32")


specks()
artframe()
icons()
