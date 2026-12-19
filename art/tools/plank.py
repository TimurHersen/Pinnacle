"""The menu plank (the owner's main-menu reference, 2026-12-18: "design it on its own to be reused as menu items"):
a light tan plank with straight long edges and a chip or two, its ends cut in steps at the corners, a near-black
outline, a thin orange groove all round the face a pixel inside the edge, a light line under the top, a brown lip and
black line along the foot, and burnt stains only in the corners. Colours are sampled from the reference.

It is a nine-slice (css/buttons-small.css, class .mplank): the ends (9 columns) and the top and foot (7 and 8 rows) are
drawn once, and every row and column between them is alike, so css stretches the plank to any width and height
(at least 18 x 15 of its pixels) and its pixels stay square.

    python3 -I art/tools/plank.py [--sheet out.png]
      -> assets/ui/title/plank.png (30 x 24)
         assets/ui/title/mtn-blue.png, menu-gear.png, menu-hanger.png, trophy.png, person.png, players-dark.png, key.png, caret.png, arrow.png (the title's icons)
"""

import random
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CLEAR = (0, 0, 0, 0)

# (colours sampled from the owner's reference buttons, edge inwards)
INK = (28, 14, 17)
BROWN = (142, 84, 52)  # the plank's thickness: its ends and its foot
LIGHT_TOP = (250, 193, 121)
LIGHT_BOT = (249, 200, 135)
GROOVE = (227, 160, 93)  # the thin line all round the face, a pixel inside the edge
WARM = (251, 195, 124)  # the face near its edges
FACE = (253, 206, 143)  # the face's light middle
STAIN = (243, 178, 108)
STAIN2 = (230, 162, 96)

# (the plank is a nine-slice: ends of CAP columns, top and foot of TOP / BOT rows; the middle rows and columns are
# all alike, so css can stretch them to any size and the pixels stay square)
CAP, TOP, BOT = 9, 7, 8
W, H = 30, 24
# (how far in each end stands, row by row: the ends are cut in steps at their corners and chipped halfway down, as
# the reference's)
LEFT = [5, 4, 4, 2, 1] + [0] * 6 + [1, 1] + [0] * 7 + [1, 2, 4, 4]
RIGHT = [4, 4, 3, 2, 1] + [0] * 7 + [1] + [0] * 7 + [2, 2, 3, 5]
# (a small chip in the top edge in the right end and in the foot in the left end: (column, depth))
NICK_TOP = {W - 7: 1, W - 6: 1}
NICK_BOT = {6: 1}


def menu_plank(seed=3):
    inside = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if x < LEFT[y] or x > W - 1 - RIGHT[y]:
                continue
            if y < NICK_TOP.get(x, 0) or y > H - 1 - NICK_BOT.get(x, 0):
                continue
            inside[y][x] = True
    ins = lambda x, y: 0 <= x < W and 0 <= y < H and inside[y][x]

    def run(x, y, dx, dy):
        n = 0
        while ins(x + dx * (n + 1), y + dy * (n + 1)):
            n += 1
        return n

    # (distance to the outside over all eight neighbours, so the groove turns the stepped corners unbroken)
    d8 = [[0] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if not inside[y][x]:
                continue
            k = 0
            while all(ins(x + i, y + j) for i in range(-k - 1, k + 2) for j in range(-k - 1, k + 2)):
                k += 1
            d8[y][x] = k
    r = random.Random(seed)
    im = Image.new("RGBA", (W, H), CLEAR)
    for y in range(H):
        for x in range(W):
            if not inside[y][x]:
                continue
            db, dt = run(x, y, 0, 1), run(x, y, 0, -1)
            ds = min(run(x, y, -1, 0), run(x, y, 1, 0))
            d = d8[y][x]
            if d == 0:
                c = INK
            elif db == 1:
                c = BROWN
            elif d == 1:
                c = BROWN if ds == 1 else LIGHT_TOP
            elif db == 2:
                c = LIGHT_BOT
            elif d == 2 or db == 3:
                c = GROOVE
            elif dt <= 4 or db <= 5 or ds <= 4:
                c = WARM
            else:
                c = FACE
            im.putpixel((x, y), c + (255,))
    px = im.load()
    # (burnt stains at the ends, where the reference has them: soft blobs in the corners and a few down each end;
    # the middle columns css stretches stay clean)
    for cx, cy, n in [(4, 4, 16), (W - 5, 4, 16), (4, H - 7, 16), (W - 5, H - 7, 16), (4, 11, 6), (W - 5, 12, 6)]:
        for _ in range(n):
            x, y = cx + r.randint(-3, 3), cy + r.randint(-2, 2)
            if CAP <= x < W - CAP:
                continue
            if 0 <= x < W and 0 <= y < H and px[x, y][:3] in (WARM, FACE, STAIN):
                hot = px[x, y][:3] == STAIN or r.random() < 0.2
                px[x, y] = (STAIN2 if hot else STAIN) + (255,)
    return im


def grid(rows, pal):
    w = len(rows[0])
    assert all(len(r) == w for r in rows), [len(r) for r in rows]
    im = Image.new("RGBA", (w, len(rows)), CLEAR)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ".":
                im.putpixel((x, y), pal[ch] + (255,))
    return im


DARK = (44, 28, 26)
ICON_INK = (52, 30, 26)  # the menu icons, the labels' dark brown


def mtn_blue():
    """New expedition's icon, as the reference draws it: a big snowy peak with a smaller one in front of it at the
    left, blue faces lit from the left, white snow caps with a jagged foot, a dark outline."""
    w, h = 26, 16
    big, small = (15, 0, 4, 25), (7, 5, 0, 14)  # apex x, apex y, base left x, base right x (base on the last row)

    def inside(p, x, y):
        ax, ay, l, r = p
        if y < ay or y > h - 1:
            return False
        t = (y - ay) / (h - 1 - ay)
        return ax - (ax - l) * t - 0.5 <= x <= ax + (r - ax) * t + 0.5

    owner = lambda x, y: small if inside(small, x, y) else big if inside(big, x, y) else None
    im = Image.new("RGBA", (w, h), CLEAR)
    for y in range(h):
        for x in range(w):
            p = owner(x, y)
            if not p:
                continue
            edge = any(owner(x + i, y + j) is None for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            seam = p is small and owner(x + 1, y) is big
            ax, ay = p[0], p[1]
            lit = x < ax + (y - ay) * 0.2
            snow = y < ay + (7 if p is big else 4) + (1 if x % 3 == 1 else 0)
            if edge or seam or y == h - 1:
                c = DARK
            elif snow:
                c = (255, 255, 255) if lit else (196, 212, 236)
            else:
                c = (84, 138, 210) if lit else (42, 84, 164)
            im.putpixel((x, y), c + (255,))
    return im


def gear():
    """The settings gear, as the reference's: eight square teeth, a solid ring and a round hole."""
    import math

    n, c = 18, 8.5
    im = Image.new("RGBA", (n, n), CLEAR)
    for y in range(n):
        for x in range(n):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy)
            # (square teeth: a short bar out along each of eight directions)
            tooth = False
            for k in range(8):
                t = math.radians(k * 45)
                u, v = dx * math.cos(t) + dy * math.sin(t), -dx * math.sin(t) + dy * math.cos(t)
                tooth |= 5 <= u <= 8.6 and abs(v) <= 1.7
            if (r <= 6.3 or tooth) and r > 2.9:
                im.putpixel((x, y), ICON_INK + (255,))
    return im


def hanger():
    """Wardrobe's hanger, in thin lines as the reference draws it: a curled hook, sloping shoulders and a bar."""
    return grid(
        [
            "........KKK..........",
            ".......K...K.........",
            "...........K.........",
            "..........K..........",
            "..........K..........",
            ".........K.K.........",
            "........K...K........",
            ".......K.....K.......",
            "......K.......K......",
            ".....K.........K.....",
            "...KK...........KK...",
            ".KK...............KK.",
            "K...................K",
            "KKKKKKKKKKKKKKKKKKKKK",
        ],
        {"K": ICON_INK},
    )


def trophy():
    return grid(
        [
            "..KKKKKKKKKK..",
            "KKKgGGGGGgoKKK",
            "K.KgGGGGGgoK.K",
            "K.KgGGGGgooK.K",
            ".KKgGGGGgooKK.",
            "...KgGGgooK...",
            "....KggooK....",
            ".....KgoK.....",
            "......Ko......",
            ".....KgoK.....",
            "....KKKKKK....",
            "...KgGGgooK...",
            "...KKKKKKKK...",
        ],
        {"K": DARK, "G": (255, 236, 140), "g": (255, 200, 51), "o": (196, 126, 26)},
    )


def person():
    return grid(
        [
            ".....KKKK.....",
            "....KppppK....",
            "...KppppppK...",
            "...KppppppK...",
            "...KppppppK...",
            "....KppppK....",
            ".....KKKK.....",
            "...KKKKKKKK...",
            "..KppppppppK..",
            ".KppppppppppK.",
            "KppppppppppppK",
            "KppppppppppppK",
            "KKKKKKKKKKKKKK",
        ],
        {"K": DARK, "p": (52, 62, 80)},
    )


def players():
    # (two people side by side, the one behind a step darker)
    return grid(
        [
            "...KKKK.......KKKK...",
            "..KqqqqK.....KppppK..",
            "..KqqqqK.....KppppK..",
            "..KqqqqK.....KppppK..",
            "...KKKK.......KKKK...",
            ".KKKKKKKK...KKKKKKKK.",
            "KqqqqqqqqK.KppppppppK",
            "KqqqqqqqqKKppppppppppK"[:21],
            "KqqqqqqqKppppppppppppK"[:21],
            "KKKKKKKKKKKKKKKKKKKKK",
        ],
        {"K": DARK, "p": (52, 62, 80), "q": (78, 90, 112)},
    )


def key():
    """Join a team's icon: a gold key lying on its side, the bow at the left with its hole, two teeth under the tip."""
    return grid(
        [
            ".KKKKK..............",
            "KgGGGgK.............",
            "KGKKKgKKKKKKKKKKKKK.",
            "KGK.KggGGGGGGGGGGGgK",
            "KGKKKgoooooooooooooK",
            "KggggoKKKKKKKKoKKoKK",
            ".KoooK.......KoK.KoK",
            "..KKK........KKK.KKK",
        ],
        {"K": DARK, "G": (255, 236, 140), "g": (255, 200, 51), "o": (196, 126, 26)},
    )


def caret():
    return grid(["KKKKKKK", ".KKKKK.", "..KKK..", "...K..."], {"K": DARK})


def arrow():
    return grid(
        ["....K...", "....KK..", "KKKKKKK.", "KKKKKKKK", "KKKKKKK.", "....KK..", "....K..."], {"K": DARK}
    )


def main():
    P = {
        ROOT / "assets/ui/title/plank.png": menu_plank(),
        ROOT / "assets/ui/title/mtn-blue.png": mtn_blue(),
        ROOT / "assets/ui/title/menu-gear.png": gear(),
        ROOT / "assets/ui/title/menu-hanger.png": hanger(),
        ROOT / "assets/ui/title/trophy.png": trophy(),
        ROOT / "assets/ui/title/person.png": person(),
        ROOT / "assets/ui/title/caret.png": caret(),
        ROOT / "assets/ui/title/players-dark.png": players(),
        ROOT / "assets/ui/title/key.png": key(),
        ROOT / "assets/ui/title/arrow.png": arrow(),
    }
    for p, im in P.items():
        im.save(p)
    if "--sheet" in sys.argv:
        z = 6
        S = Image.new("RGBA", (2400, 420), (120, 180, 240, 255))
        x = 10
        for im in P.values():
            big = im.resize((im.width * z, im.height * z), Image.NEAREST)
            S.alpha_composite(big, (x, 10))
            x += big.width + 16
        S.save(sys.argv[sys.argv.index("--sheet") + 1])


main()
