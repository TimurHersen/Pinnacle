# uikit4.py: the redesign's slim parchment kit (owner's brief and decision, 2026-12-16: "slim parchment with small
# gold studs replaces the wooden, leafy frames; the kit's structure stays").
#   python3 art/tools/uikit4.py   ->  assets/ui/kit4/*.png
# Every piece keeps the size and nine-slice cut of its kit3 namesake (art/tools/uikit3.py), so css/kit-tokens.css only
# points the kit's material names (--wki-*) at the new pictures and nothing that places a box has to move. Drawn at
# 2 screen pixels per art pixel. Colours sampled from docs/redesign/references/00 and 01: cream parchment, a thin
# gold rim between dark brown lines, round gold studs at the corners, a few worn chips in the rim.
# New pieces with no kit3 namesake: btn-gold (selected), btn-grey (disabled), frame-hollow (the title menu's window),
# lock (a locked slot or stop).
import os, random
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assets", "ui", "kit4")
OLD = os.path.join(ROOT, "assets", "ui", "kit3")
os.makedirs(OUT, exist_ok=True)


def hx(s, a=255):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


CLEAR = (0, 0, 0, 0)
INK = hx("#3d281a")  # the outline round every piece
LINE = hx("#8a6440")  # the dark line between the rim and the parchment
RIM = {"dk": hx("#9a7048"), "md": hx("#bc9466"), "lt": hx("#d8b888"), "hi": hx("#ead2aa")}
PARCH = hx("#f3dfba")
PARCH_SPECK = [hx("#eed8b0"), hx("#f7e6c8"), hx("#f0dbb4")]
PARCH_EDGE = [hx("#d4b48a"), hx("#dfc39c"), hx("#e8d0ac"), hx("#efd9b6")]
STUD = {"ink": hx("#3d281a"), "lo": hx("#5a3e28"), "md": hx("#7a5a3c"), "hi": hx("#a88a66")}


def img(w, h):
    return Image.new("RGBA", (w, h), CLEAR)


def put(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), c)


def save(im, name, note):
    im.save(os.path.join(OUT, name + ".png"))
    print(f"{name}: {im.width}x{im.height} {note}")


def speckle(im, box, base, specks, rate, seed, period):
    """fill box with base and scattered specks repeating every period pixels, so a `round` tile has no seam"""
    x0, y0, x1, y1 = box
    rnd = random.Random(seed)
    cells = {}
    for y in range(y0, y1):
        for x in range(x0, x1):
            k = ((x - x0) % period[0], (y - y0) % period[1])
            if k not in cells:
                cells[k] = rnd.choice(specks) if rnd.random() < rate else base
            im.putpixel((x, y), cells[k])


def ring(im, x0, y0, x1, y1, c, sides="tblr"):
    """a one-pixel rectangle outline (inclusive corners), only on the named sides"""
    for x in range(x0, x1 + 1):
        if "t" in sides:
            put(im, x, y0, c)
        if "b" in sides:
            put(im, x, y1, c)
    for y in range(y0, y1 + 1):
        if "l" in sides:
            put(im, x0, y, c)
        if "r" in sides:
            put(im, x1, y, c)


def chamfer(im, W, H, n=2):
    """cut the outer corners n pixels deep, with the outline following the cut"""
    for (x, y, sx, sy) in ((0, 0, 1, 1), (W - 1, 0, -1, 1), (0, H - 1, 1, -1), (W - 1, H - 1, -1, -1)):
        for i in range(n):
            for j in range(n - i):
                put(im, x + sx * i, y + sy * j, CLEAR)
        for i in range(n):
            put(im, x + sx * i, y + sy * (n - i), INK)
            put(im, x + sx * (n - i), y + sy * i, INK)


def stud(im, cx, cy, r=2):
    """a round gold rivet: dark rim, gold body, a light glint up-left, shade down-right"""
    for y in range(-r - 1, r + 2):
        for x in range(-r - 1, r + 2):
            d = x * x + y * y
            if d <= r * r:
                c = STUD["md"]
                if x + y >= r:
                    c = STUD["lo"]
                if x + y <= -r and d < r * r:
                    c = STUD["hi"]
                put(im, cx + x, cy + y, c)
            elif d <= (r + 1) * (r + 1):
                put(im, cx + x, cy + y, STUD["ink"])


def small_stud(im, x, y):
    """a two-by-two gold dot for buttons, too small for a round rivet"""
    put(im, x, y, STUD["hi"])
    put(im, x + 1, y, STUD["md"])
    put(im, x, y + 1, STUD["md"])
    put(im, x + 1, y + 1, STUD["lo"])


# ---------- the window: thin gold rim, parchment with a darker worn edge, studs at the corners ----------
def frame(name, W=76, s=14, hollow=False):
    """rows from outside in: outline, rim (dark, lit, light, mid, dark), a dark line, then a parchment edge darker
    toward the rim. Chips in the rim repeat every middle-tile length, so `round` keeps them in step."""
    edge = W - 2 * s
    im = img(W, W)
    speckle(im, (0, 0, W, W), PARCH, PARCH_SPECK, 0.07, 11, (edge, edge))
    rim_top = [INK, RIM["dk"], RIM["hi"], RIM["lt"], RIM["md"], RIM["dk"], LINE]
    rim_bot = [INK, RIM["dk"], RIM["md"], RIM["lt"], RIM["md"], RIM["dk"], LINE]
    for i, c in enumerate(rim_top):
        ring(im, i, i, W - 1 - i, W - 1 - i, c, "tl")
    for i, c in enumerate(rim_bot):
        ring(im, i, i, W - 1 - i, W - 1 - i, c, "br")
    n = len(rim_top)
    for i, c in enumerate(PARCH_EDGE):
        ring(im, n + i, n + i, W - 1 - n - i, W - 1 - n - i, c)
    # a stain or two in the worn edge, and chips in the rim: same pattern on every side, every `edge` pixels
    rnd = random.Random(4)
    marks = [(rnd.randrange(edge), rnd.choice((2, 3))) for _ in range(3)]
    for (k, ln) in marks:
        for d in range(ln):
            p = s + (k + d) % edge
            for (x, y) in ((p, 3), (p, W - 4), (3, p), (W - 4, p)):
                put(im, x, y, RIM["dk"])
            for (x, y) in ((p, n), (p, W - 1 - n), (n, p), (W - 1 - n, p)):
                put(im, x, y, PARCH_EDGE[0])
    chamfer(im, W, W, 2)
    for (x, y) in ((5, 5), (W - 6, 5), (5, W - 6), (W - 6, W - 6)):
        stud(im, x, y, 2)
    if hollow:
        # the title menu's window draws its own honey parchment behind; keep the rim and a soft shade inside it
        shade = {PARCH_EDGE[i]: (70, 30, 8, a) for i, a in enumerate((110, 70, 40, 18))}
        for y in range(n, W - n):
            for x in range(n, W - n):
                c = im.getpixel((x, y))
                if c in shade:
                    im.putpixel((x, y), shade[c])
                elif c == PARCH or c in PARCH_SPECK:
                    im.putpixel((x, y), CLEAR)
    save(im, name, f"slice {s}")


# ---------- buttons: outline, a tan paper rim lit from above (the owner's paper look, 2026-12-18), a face, a lip below; corner dots ----------
FACE = {
    "red": dict(body="#c8282a", specks=["#bc2224", "#d23230"], hi="#ec5a4a", lo="#8e1a18"),
    "cream": dict(body="#f6e4c0", specks=["#f2dfb8", "#f9e9c9"], hi="#fff4dc", lo="#d8bc90"),
    "gold": dict(body="#f6b236", specks=["#f0a82e", "#fabc44"], hi="#ffe08a", lo="#c07a1a"),
    "green": dict(body="#5e9a34", specks=["#56922e", "#68a43a"], hi="#a6d060", lo="#3a6a1c"),
    "wood": dict(body="#9c5a2c", specks=["#924f26", "#a66234"], hi="#d08a50", lo="#6a3418"),
    "grey": dict(body="#a89c94", specks=["#a0948c", "#b0a49c"], hi="#d4ccc4", lo="#766c66"),
}


def button(kind, pressed=False, W=20, H=20, T=5, B=7, S=6, tab=False):
    """T/B/S are the slice (top, bottom, side) of the kit3 piece of the same role. Pressed: the face sinks, so the
    lit edge goes dark and the lip shrinks to one row. A tab has no lip and an open bottom edge."""
    f = FACE[kind]
    body, hi, lo = hx(f["body"]), hx(f["hi"]), hx(f["lo"])
    im = img(W, H)
    speckle(im, (0, 0, W, H), body, [hx(c) for c in f["specks"]], 0.08, 3, (8, 8))
    lip = 0 if tab else (1 if pressed else 2)
    bottom = H - 1 - lip
    # the gold rim: lit on top and left, darker on the right and bottom
    ring(im, 1, 1, W - 2, bottom - 1, RIM["md"] if pressed else RIM["hi"], "tl")
    ring(im, 1, 1, W - 2, bottom - 1, RIM["dk"], "br")
    ring(im, 2, 2, W - 3, bottom - 2, RIM["dk"] if pressed else RIM["lt"], "tl")
    ring(im, 2, 2, W - 3, bottom - 2, RIM["md"], "br")
    # the face's own light: a bright row under the rim, a shaded row above the bottom rim
    for x in range(3, W - 3):
        put(im, x, 3, lo if pressed else hi)
        put(im, x, bottom - 3, lo)
    for i in range(lip):
        for x in range(1, W - 1):
            put(im, x, bottom + i, RIM["dk"] if i == 0 else LINE)
    ring(im, 0, 0, W - 1, H - 1, INK, "tlr" if tab else "tlbr")
    if tab:
        for x in range(1, W - 1):
            put(im, x, H - 1, body)
        put(im, 0, H - 1, INK)
        put(im, W - 1, H - 1, INK)
    if tab:
        for (x, y) in ((0, 0), (W - 1, 0)):
            put(im, x, y, CLEAR)
        put(im, 1, 1, INK)
        put(im, W - 2, 1, INK)
    else:
        chamfer(im, W, H, 1)
        if not pressed:
            small_stud(im, 3, 3)
            small_stud(im, W - 5, 3)
    name = ("tab" if tab else "btn-" + kind) + ("-on" if tab and kind == "gold" else "") + ("-down" if pressed else "")
    save(im, name, f"slice {T} {S} {B} {S}")
    return im


# ---------- item slots: a sunk cream well; picked gold, worn green, the typing gold ----------
def slot(name, ring_c=None, fill="#f1dcb6", W=18):
    im = img(W, W)
    speckle(im, (0, 0, W, W), hx(fill), [hx("#ecd5ac"), hx("#f6e4c4")], 0.06, 9, (8, 8))
    ring(im, 0, 0, W - 1, W - 1, hx("#96704a"))
    ring(im, 1, 1, W - 2, W - 2, hx("#cdb08a"), "tl")  # in shadow under the top and left edge (sunk)
    ring(im, 2, 2, W - 3, W - 3, hx("#e2cba6"), "tl")
    ring(im, 1, 1, W - 2, W - 2, hx("#fbefd8"), "br")
    if ring_c:
        a, b = ring_c
        ring(im, 0, 0, W - 1, W - 1, hx(a))
        ring(im, 1, 1, W - 2, W - 2, hx(b))
        ring(im, 2, 2, W - 3, W - 3, hx(a))
    chamfer(im, W, W, 1)
    save(im, name, "slice 5")


# ---------- the inner card: lighter parchment, a thin tan edge ----------
def card(name, fill="#fbe0b0", edge="#c9945a", hi="#fff2d4", lo="#efc890", W=16):
    im = img(W, W)
    speckle(im, (0, 0, W, W), hx(fill), [hx(lo), hx(hi)], 0.05, 5, (8, 8))
    ring(im, 0, 0, W - 1, W - 1, hx(edge))
    ring(im, 1, 1, W - 2, W - 2, hx(hi), "t")
    ring(im, 1, 1, W - 2, W - 2, hx(lo), "b")
    chamfer(im, W, W, 1)
    for (x, y) in ((0, 0), (W - 1, 0), (0, W - 1), (W - 1, W - 1)):
        put(im, x, y, CLEAR)
    for (x, y) in ((1, 0), (0, 1), (W - 2, 0), (W - 1, 1), (1, W - 1), (0, W - 2), (W - 2, W - 1), (W - 1, W - 2)):
        put(im, x, y, hx(edge))
    save(im, name, "slice 4")


# ---------- the title plaque (kit3's plank): a cream plaque in a gold rim with a stud at each end ----------
def plank(W=46, H=16):
    im = img(W, H)
    speckle(im, (0, 0, W, H), PARCH, PARCH_SPECK, 0.07, 7, (16, 16))
    ring(im, 1, 1, W - 2, H - 2, RIM["hi"], "tl")
    ring(im, 1, 1, W - 2, H - 2, RIM["dk"], "br")
    ring(im, 2, 2, W - 3, H - 3, RIM["md"])
    ring(im, 3, 3, W - 4, H - 4, LINE)
    ring(im, 4, 4, W - 5, H - 5, PARCH_EDGE[2], "tl")
    ring(im, 0, 0, W - 1, H - 1, INK)
    chamfer(im, W, H, 2)
    stud(im, 4, H // 2, 1)
    stud(im, W - 5, H // 2, 1)
    save(im, "plank", "slice 6 7 6 7")


# ---------- the name ribbon: a cream band with folded tan tails ----------
def ribbon(W=34, H=14):
    im = img(W, H)
    body = (8, 2, W - 9, H - 3)
    speckle(im, (body[0], body[1], body[2] + 1, body[3] + 1), PARCH, PARCH_SPECK, 0.06, 13, (16, 16))
    ring(im, body[0], body[1], body[2], body[3], INK, "tb")
    ring(im, body[0], body[1] + 1, body[2], body[3] - 1, RIM["lt"], "t")
    ring(im, body[0], body[1] + 1, body[2], body[3] - 1, RIM["md"], "b")
    tail = hx("#d9a466")
    for side in (0, 1):
        for y in range(4, H):
            for x in range(0, 9):
                notch = abs(y - (H + 3) // 2) + x < 4  # the swallow-tail cut
                if notch:
                    continue
                xx = x if side == 0 else W - 1 - x
                edge = x == 0 or y in (4, H - 1) or abs(y - (H + 3) // 2) + x == 4
                put(im, xx, y, INK if edge else tail)
        for y in range(body[1], body[3] + 1):  # the fold's shadow where the band meets its tail
            put(im, 8 if side == 0 else W - 9, y, INK if y in (body[1], body[3]) else hx("#b07a44"))
    save(im, "ribbon", "slice 4 9 4 9")


# ---------- the bar: a dark sunk track, a gold fill ----------
def bar():
    W, H = 14, 8
    t = img(W, H)
    speckle(t, (0, 0, W, H), hx("#5a3a24"), [hx("#543620")], 0.05, 2, (7, 8))
    ring(t, 1, 1, W - 2, H - 2, hx("#3a2214"), "t")
    ring(t, 0, 0, W - 1, H - 1, INK)
    chamfer(t, W, H, 1)
    t.save(os.path.join(OUT, "bar-track.png"))
    f = img(W, H)
    rows = ["#2a1610", "#fff0a0", "#ffd860", "#f6b836", "#e8a02a", "#d08620", "#a8621a", "#2a1610"]
    for y, c in enumerate(rows):
        for x in range(W):
            f.putpixel((x, y), hx(c))
    ring(f, 0, 0, W - 1, H - 1, INK, "lr")
    chamfer(f, W, H, 1)
    save(f, "bar-fill", "slice 3 (track the same)")


# ---------- the section rule's end: a small gold stud ----------
def diamond():
    im = img(7, 7)
    stud(im, 3, 3, 2)
    save(im, "diamond", "7x7")


# ---------- the picture frame (summit card, wardrobe): a gold rim with studs ----------
def artframe(W=20):
    im = img(W, W)
    for i, c in enumerate([INK, RIM["hi"], RIM["lt"], RIM["md"], LINE]):
        ring(im, i, i, W - 1 - i, W - 1 - i, c, "tl")
    for i, c in enumerate([INK, RIM["dk"], RIM["md"], RIM["dk"], LINE]):
        ring(im, i, i, W - 1 - i, W - 1 - i, c, "br")
    for y in range(5, W - 5):  # the middle stays see-through: the picture shows there
        for x in range(5, W - 5):
            im.putpixel((x, y), CLEAR)
    chamfer(im, W, W, 1)
    for (x, y) in ((2, 2), (W - 3, 2), (2, W - 3), (W - 3, W - 3)):
        stud(im, x, y, 1)
    save(im, "artframe", "slice 6")


# ---------- the padlock on a locked slot or stop ----------
def lock():
    rows = [
        "..kkk..",
        ".k...k.",
        ".k...k.",
        "kkkkkkk",
        "kgGGGgk",
        "kgGkGgk",
        "kgGkGgk",
        "kgggggk",
        "kkkkkkk",
    ]
    pal = {"k": INK, "g": STUD["lo"], "G": STUD["md"]}
    im = img(7, 9)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal:
                im.putpixel((x, y), pal[ch])
    save(im, "lock", "7x9")


if __name__ == "__main__":
    frame("frame")
    frame("frame-hollow", hollow=True)
    for k in ("red", "cream", "gold", "green", "wood", "grey"):
        button(k)
        button(k, pressed=True)
    button("cream", W=18, H=16, T=5, B=3, S=5, tab=True)
    button("gold", W=18, H=16, T=5, B=3, S=5, tab=True)
    slot("slot")
    slot("slot-sel", ("#a8601c", "#f6b840"))
    slot("slot-on", ("#2e5a16", "#7cc040"))
    slot("slot-gold", ("#a8601c", "#f6c050"), fill="#f8e6c4")
    card("card", fill="#f6e6c6", edge="#c4a274", hi="#fff6e2", lo="#ead6b0")
    card("card-dark", fill="#e8d0a8", edge="#a88058", hi="#f2dfbc", lo="#d8bc92")
    plank()
    ribbon()
    bar()
    diamond()
    artframe()
    lock()
    Image.open(os.path.join(OLD, "specks.png")).save(os.path.join(OUT, "specks.png"))
