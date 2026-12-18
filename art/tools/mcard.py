"""The mountain card's pixel pieces (the owner's Pine Knoll reference, 2026-12-18: a paper card with a plaque, a red
close button, the mountain's picture with a flag on its top, three facts, a description, "Expedition Rewards" on a
wooden ribbon over three reward boxes, and a red button with gold studs). Light from the upper left, a dark outline,
hard edges, no half-transparent pixels. Each picture is small and drawn at a whole-number scale by css/mountain-card.css.

    python3 -I art/tools/mcard.py [--sheet out.png]   -> assets/ui/ref/mc-*.png
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / "assets/ui/ref"

INK = (42, 24, 8)
GOLD = [(122, 74, 16), (181, 116, 28), (255, 207, 51), (255, 246, 200)]  # dark, shade, mid, light
RED = [(120, 22, 18), (170, 36, 28), (214, 56, 40), (240, 98, 72)]  # dark, shade, mid, light
WOOD = [(70, 38, 16), (110, 62, 28), (150, 92, 46), (186, 124, 68), (214, 156, 96)]
PAPER = [(150, 104, 56), (204, 160, 104), (244, 222, 178), (255, 244, 216)]  # edge, shade, fill, light
WHITE = (255, 255, 255)
CLEAR = (0, 0, 0, 0)


def grid(rows, pal):
    """A picture from rows of letters, each letter a colour of pal ('.' clear)."""
    w = len(rows[0])
    assert all(len(r) == w for r in rows), [len(r) for r in rows]
    im = Image.new("RGBA", (w, len(rows)), CLEAR)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != ".":
                im.putpixel((x, y), pal[ch] + (255,))
    return im


def poly(w, h, pts):
    """A mask (set of pixels) of a polygon."""
    m = Image.new("1", (w, h), 0)
    ImageDraw.Draw(m).polygon(pts, fill=1)
    return {(x, y) for y in range(h) for x in range(w) if m.getpixel((x, y))}


def outline(im, mask, col=INK):
    """A one-pixel outline round mask (4 neighbours), on im."""
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if (x, y) in mask:
                continue
            if any((x + dx, y + dy) in mask for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                im.putpixel((x, y), col + (255,))


# ---------- the close button: a red tile in a gold rim with a white X ----------
def close_btn():
    N = 20
    im = Image.new("RGBA", (N, N), CLEAR)
    for y in range(N):
        for x in range(N):
            a, b = min(x, N - 1 - x), min(y, N - 1 - y)
            if a + b < 2:
                continue
            if a == 0 or b == 0 or a + b == 2:
                c = INK
            elif a <= 2 or b <= 2 or a + b <= 4:
                # (the gold rim: light along the top and left, dark along the bottom and right)
                c = GOLD[3] if (y < N / 2 and b <= 2 and y <= 2) or (x <= 2 and a <= 2 and y < N - 4) else GOLD[2]
                if (y >= N - 3 and b <= 2) or (x >= N - 3 and a <= 2):
                    c = GOLD[1] if a > 1 and b > 1 else GOLD[0]
            elif a == 3 or b == 3:
                c = RED[0]
            else:
                c = RED[3] if y <= 5 else RED[2] if y <= 13 else RED[1]
            im.putpixel((x, y), c + (255,))
    for i in range(6, 14):
        for dx in (0, 1):
            for x, y in ((i + dx, i), (N - 1 - i - dx, i)):
                if 0 <= x < N:
                    im.putpixel((x, y + 1), RED[0] + (255,))
    for i in range(6, 14):
        for dx in (0, 1):
            im.putpixel((i + dx, i), WHITE + (255,))
            im.putpixel((N - 1 - i - dx, i), WHITE + (255,))
    return im


# ---------- the red button: a nine-slice, 7 px corners ----------
def red_btn():
    W, H = 30, 22
    im = Image.new("RGBA", (W, H), CLEAR)
    for y in range(H):
        for x in range(W):
            a, b = min(x, W - 1 - x), min(y, H - 1 - y)
            if a + b < 2:
                continue
            if a == 0 or b == 0 or a + b == 2:
                c = INK
            elif a <= 2 or b <= 2 or a + b <= 4:
                c = GOLD[3] if y <= 2 else GOLD[1] if y >= H - 3 else GOLD[2]
                if y >= H - 2 and b == 1:
                    c = GOLD[0]
            elif a == 3 or b == 3 or a + b <= 6:
                c = RED[0]
            else:
                c = RED[3] if y <= 5 else RED[1] if y >= H - 6 else RED[2]
            im.putpixel((x, y), c + (255,))
    return im


def stud():
    return grid(
        ["...K...", "..KgK..", ".KgWgK.", "KgWWgsK", ".KgggK.", "..KsK..", "...K..."],
        {"K": INK, "g": GOLD[2], "W": GOLD[3], "s": GOLD[1]},
    )


# ---------- the wooden ribbon: a plank with notched tails, 10 px ends ----------
def ribbon():
    W, H = 60, 13
    im = Image.new("RGBA", (W, H), CLEAR)
    body = poly(W, H, [(9, 1), (W - 10, 1), (W - 10, H - 3), (9, H - 3)])
    tails = poly(W, H, [(0, 3), (10, 3), (10, H - 1), (0, H - 1), (3.5, 7)]) | poly(
        W, H, [(W - 1, 3), (W - 11, 3), (W - 11, H - 1), (W - 1, H - 1), (W - 4.5, 7)]
    )
    tails -= body
    for x, y in tails:
        im.putpixel((x, y), (WOOD[2] if y < 7 else WOOD[1]) + (255,))
    for x, y in body:
        c = WOOD[4] if y <= 2 else WOOD[3] if y <= 5 else WOOD[2] if y <= 8 else WOOD[1]
        im.putpixel((x, y), c + (255,))
    # (grain: a few short dark streaks, fixed so the middle repeats)
    for x0, y0, n in [(13, 3, 5), (22, 6, 6), (31, 4, 4), (38, 7, 6), (45, 5, 3), (16, 8, 4)]:
        for i in range(n):
            im.putpixel((x0 + i, y0), WOOD[1] + (255,))
    # (where a tail folds behind the plank: a dark shadow line)
    for y in range(3, H):
        for x in (9, W - 10):
            if (x, y) in tails or (x, y) in body:
                im.putpixel((x, y), WOOD[0] + (255,))
    outline(im, body | tails)
    for x, y in [(12, 3), (W - 13, 3), (12, H - 5), (W - 13, H - 5)]:
        im.putpixel((x, y), GOLD[3] + (255,))
    return im


# ---------- paper boxes: the facts and rewards (light) and the description (inset), 7 px corners ----------
def box(fill, edge, light, shade, tacks=True):
    W = H = 24
    im = Image.new("RGBA", (W, H), CLEAR)
    for y in range(H):
        for x in range(W):
            a, b = min(x, W - 1 - x), min(y, H - 1 - y)
            if a + b < 1:
                continue
            if a == 0 or b == 0 or a + b == 1:
                c = edge
            elif (y == 1 or x == 1) and a + b > 2:
                c = light
            elif y == H - 2 or x == W - 2:
                c = shade
            else:
                c = fill
            im.putpixel((x, y), c + (255,))
    for x, y in [(3, 3), (W - 4, 3), (3, H - 4), (W - 4, H - 4)] if tacks else []:
        im.putpixel((x, y), shade + (255,))
    return im


# ---------- icons ----------
def mountain(face, snow=None):
    """A mountain, 15 x 11: a light left face, a dark right face, a snow cap if given."""
    W, H = 15, 11
    im = Image.new("RGBA", (W, H), CLEAR)
    m = poly(W, H, [(7, 0.5), (13.6, 9.6), (0.4, 9.6)])
    for x, y in m:
        c = face[2] if x < 7 else face[1] if x == 7 else face[0]
        if snow and y <= 3:
            c = snow[1] if x < 7 or (x == 7 and y < 2) else snow[0]
        if snow and y == 4 and x in (5, 9):
            c = snow[1] if x < 7 else snow[0]
        im.putpixel((x, y), c + (255,))
    outline(im, m)
    return im


def pine_mask():
    """A pine of three tiers, 15 x 21, and its trunk."""
    W, H, c = 15, 21, 7
    m = set()
    for top, bot, half in [(1, 8, 3.6), (4, 13, 5.2), (8, 18, 6.8)]:
        m |= poly(W, H, [(c + 0.5, top), (c + 0.5 + half, bot), (c + 0.5 - half, bot)])
    trunk = {(x, y) for x in (6, 7, 8) for y in range(17, 20)}
    return W, H, m, trunk


def pine():
    W, H, m, trunk = pine_mask()
    im = Image.new("RGBA", (W, H), CLEAR)
    GREEN = [(28, 74, 40), (44, 112, 56), (70, 148, 64), (120, 190, 88)]
    for x, y in m:
        # (light on the left, each tier's lower edge a step darker where the tier above overhangs it)
        edge = (x, y + 1) not in m or y in (8, 13)
        c = GREEN[3] if x < 6 and not edge else GREEN[2] if x <= 7 else GREEN[1]
        if edge and y in (7, 8, 12, 13):
            c = GREEN[0] if x > 7 else GREEN[1]
        im.putpixel((x, y), c + (255,))
    for x, y in trunk - m:
        im.putpixel((x, y), (110, 66, 32) + (255,))
    outline(im, m | trunk, (22, 46, 26))
    return im


def pines_faint():
    """Three pine silhouettes in a paler ink, for the description box's corners."""
    W, H, m, trunk = pine_mask()
    one = Image.new("RGBA", (W, H), CLEAR)
    for p in m | trunk:
        one.putpixel(p, (214, 182, 132, 255))
    im = Image.new("RGBA", (34, 22), CLEAR)
    small = one.resize((10, 14), Image.NEAREST)
    im.alpha_composite(small, (0, 8))
    im.alpha_composite(one, (9, 1))
    im.alpha_composite(small, (23, 8))
    return im


def star():
    W = H = 16
    im = Image.new("RGBA", (W, H), CLEAR)
    import math

    cx, cy, R, r = 7.5, 8.2, 7.6, 3.3
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = R if i % 2 == 0 else r
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    m = poly(W, H, pts)
    for x, y in m:
        s = (x - cx) + (y - cy)
        c = GOLD[3] if s < -5 else GOLD[2] if s < 3 else GOLD[1]
        im.putpixel((x, y), c + (255,))
    outline(im, m, GOLD[0])
    for p in [(6, 5), (6, 6), (5, 7)]:
        if p in m:
            im.putpixel(p, WHITE + (255,))
    return im


def gem():
    rows = [
        "....KKKKK....",
        "...KlLLLmK...",
        "..KlLLLLmmK..",
        ".KlLWLLLmmmK.",
        "KKKKKKKKKKKKK",
        "KllLLLmmmmddK",
        ".KlLLLmmmddK.",
        "..KlLLmmmdK..",
        "...KlLmmddK..",
        "....KlmmdK...",
        ".....KmdK....",
        "......KK.....",
    ]
    # (the facet line across the crown, drawn a step lighter than the outline)
    rows[4] = "KmmmmmmmmmmmK"
    return grid(
        rows,
        {"K": (62, 22, 100), "W": WHITE, "L": (238, 196, 255), "l": (214, 150, 250), "m": (172, 90, 226),
         "d": (116, 44, 172)},
    )


def chest():
    rows = [
        "...KKKKKKKKKKKK...",
        "..KgGGGGGGGGGGgK..",
        ".KgrhhhhhhhhhhrgK.",
        ".KgrhrrrrrrrrrrgK.",
        "KgGrrrrrrrrrrrrGgK",
        "KoggggggGGggggggoK",
        "KoooooooKKoooooooK",
        "KgdrrrrKGgKrrrrdgK",
        "KgdrrrrKgoKrrrrdgK",
        "KgdrrrrrKKrrrrrdgK",
        "KgddrrrrrrrrrrddgK",
        "KgddddddddddddddgK",
        "KoggggggggggggggoK",
        "KKKKKKKKKKKKKKKKKK",
    ]
    return grid(
        rows,
        {"K": INK, "g": GOLD[2], "G": GOLD[3], "o": GOLD[1], "r": (176, 50, 40), "h": (214, 84, 62),
         "d": (126, 30, 28)},
    )


def flag():
    return grid(
        [
            "KKK.......",
            "KwRRRK....",
            "KwRRRRRKK.",
            "KwRRRRRRRK",
            "KwrRRRRRK.",
            "KwrrrRRK..",
            "KwKKKrK...",
            "Kw...K....",
            "Kw........",
            "Kw........",
            "Kw........",
            "Kw........",
            "KK........",
        ],
        {"K": INK, "w": (232, 222, 200), "R": RED[2], "r": RED[1]},
    )


# (the questions' themes: Nature a pine, Animals a paw, History a scroll, Weather a cloud and sun, Science a flask,
# and every kind a compass star)
def paw():
    return grid(
        [
            "..KK..KK..",
            ".KbbKKbbK.",
            ".KbbKKbbK.",
            "KK.KKKK.KK",
            "KbKKbbKKbK",
            "KbKbbbbKbK",
            ".KKbbbbKK.",
            "..KbbbbbK.",
            "..KbbbbbK.",
            "...KKKKK..",
        ],
        {"K": INK, "b": (150, 96, 56)},
    )


def scroll():
    return grid(
        [
            ".KKKKKKKKK..",
            "KpPPPPPPPpK.",
            "KpKKpPPPPpK.",
            ".KpppPPPPpK.",
            "..KpKKKPPpK.",
            "..KpPPPPPpK.",
            "..KpKKKKPpK.",
            "..KpPPPPPpK.",
            "..KpPPPPKKpK",
            "..KKKKKKpppK",
            "........KKK.",
        ],
        {"K": INK, "P": (250, 232, 190), "p": (206, 160, 100)},
    )


def cloud():
    return grid(
        [
            "........KK....",
            ".......KyyK...",
            "......KyYYyK..",
            "...KKKKYYYyK..",
            "..KwWWWKYyyK..",
            ".KKwWWWWKKK...",
            "KwWWWWWWWWwK..",
            "KwWWWWWWWWwwK.",
            ".KssssssssssK.",
            "..KKKKKKKKKK..",
        ],
        {"K": (40, 48, 72), "W": WHITE, "w": (220, 230, 244), "s": (176, 190, 214), "Y": GOLD[2], "y": GOLD[1]},
    )


def flask():
    return grid(
        [
            "...KKKK...",
            "...KwwK...",
            "...KwwK...",
            "...KwwK...",
            "..KwwwwK..",
            ".KwwwwwwK.",
            ".KgGgggsK.",
            "KgGgggggsK",
            "KgggggggsK",
            ".KKKKKKKK.",
        ],
        {"K": INK, "w": (220, 236, 240), "g": (110, 200, 90), "G": (200, 250, 170), "s": (60, 140, 60)},
    )


def compass():
    return grid(
        [
            ".....K.....",
            "....KgK....",
            "....KgK....",
            "...KgGsK...",
            "KKKKgGsKKKK",
            "KgggGGGsssK",
            "KKKKsGgKKKK",
            "...KsgsK...",
            "....KsK....",
            "....KsK....",
            ".....K.....",
        ],
        {"K": INK, "g": GOLD[2], "G": GOLD[3], "s": GOLD[1]},
    )


def arrow():
    return grid(
        ["...K.....", "..KK.....", ".KKKKKKKK", "KKKKKKKKK", ".KKKKKKKK", "..KK.....", "...K....."],
        {"K": (58, 36, 20)},
    )


def bird():
    return grid(["K...K", ".K.K.", "..K.."], {"K": (52, 40, 44)})


DIFF = {  # how hard: Easy green, Medium amber, Hard orange-red, Expert purple (each dark, mid, light)
    1: [(28, 110, 48), (44, 150, 60), (120, 210, 100)],
    2: [(170, 110, 20), (214, 150, 30), (250, 208, 90)],
    3: [(160, 50, 30), (210, 80, 46), (244, 140, 96)],
    4: [(80, 40, 120), (120, 66, 170), (180, 130, 226)],
}


def main():
    P = {
        "mc-x": close_btn(),
        "mc-btn": red_btn(),
        "mc-stud": stud(),
        "mc-ribbon": ribbon(),
        "mc-box": box(PAPER[2], PAPER[0], PAPER[3], PAPER[1]),
        "mc-inset": box((240, 214, 164), (176, 128, 72), (226, 196, 144), (250, 232, 196), tacks=False),
        "mc-pine": pine(),
        "mc-pines": pines_faint(),
        "mc-alt": mountain([(36, 40, 66), (56, 62, 96), (96, 104, 150)], [(196, 206, 226), WHITE]),
        "mc-star": star(),
        "mc-gem": gem(),
        "mc-chest": chest(),
        "mc-flag": flag(),
        "mc-paw": paw(),
        "mc-scroll": scroll(),
        "mc-cloud": cloud(),
        "mc-flask": flask(),
        "mc-compass": compass(),
        "mc-arrow": arrow(),
        "mc-bird": bird(),
    }
    for d, cols in DIFF.items():
        P[f"mc-diff{d}"] = mountain(cols, [(214, 226, 236), WHITE] if d > 2 else None)
    for k, im in P.items():
        im.save(OUT / f"{k}.png")
    if "--sheet" in sys.argv:
        z, x, y, row = 5, 8, 8, 0
        S = Image.new("RGBA", (1400, 520), (60, 70, 120, 255))
        for k, im in P.items():
            big = im.resize((im.width * z, im.height * z), Image.NEAREST)
            if x + big.width > 1390:
                x, y, row = 8, y + row + 10, 0
            S.alpha_composite(big, (x, y))
            x += big.width + 12
            row = max(row, big.height)
        S.save(sys.argv[sys.argv.index("--sheet") + 1])


main()
