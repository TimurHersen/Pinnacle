"""The title's wooden planks (the owner's main-menu reference, 2026-12-18: "I want the buttons to look exactly like
this"): a warm tan plank with rough edges, a near-black outline, a dark brown rim inside it (thicker along the foot), a
light line under the top edge, a burnt orange band, a lighter middle, worn patches, grain and a few cracks. Each plank
is drawn whole at the size it is shown (whole screen pixels per art pixel), so nothing repeats or stretches.
Colours are sampled from the reference. Light from the top, hard edges, no half-transparent pixels.

    python3 -I art/tools/plank.py [--sheet out.png]
      -> assets/ui/title/plank-btn*.png (the menu's four buttons, 122 x 24), plank-acct.png (the account plate),
         plank-sq*.png (the trophy and gear squares), plank-pl.png (2 Players)
         assets/ui/title/mtn-blue.png, trophy.png, person.png, players-dark.png, caret.png, arrow.png (its icons)
"""

import random
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CLEAR = (0, 0, 0, 0)

INK = (30, 16, 18)
RIM = (106, 60, 42)  # the dark brown just inside the outline
RIM_TOP = (78, 52, 46)
HI = (250, 216, 153)  # the light line under the top edge
BURNT = (220, 150, 86)
EDGE = (246, 184, 112)
FILL = (252, 196, 124)
MID = (253, 204, 138)
FOOT = [(244, 176, 104), (226, 156, 88), (214, 144, 80)]  # the plank's lower edge, top to bottom


def profile(n, seed, bumps=0.28, nicks=True):
    """How far in an edge is at each step (0 or 1, now and then a 2-deep nick)."""
    r = random.Random(seed)
    e, run, v = [0] * n, 0, 0
    for i in range(n):
        if run <= 0:
            v = 1 if r.random() < bumps else 0
            run = r.randint(3, 7) if v else r.randint(5, 12)
        e[i] = v
        run -= 1
    if nicks:
        i = r.randint(14, 22)
        while i < n - 14:
            e[i] = e[i + 1] = 2
            i += r.randint(26, 40)
    return e


def blotches(W, H, seed, cell=6):
    """A soft value-noise field (0..1) for the worn, mottled wood."""
    r = random.Random(seed)
    gw, gh = W // cell + 2, H // cell + 2
    g = [[r.random() for _ in range(gw)] for _ in range(gh)]
    out = [[0.0] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            fx, fy = x / cell, y / cell
            ix, iy = int(fx), int(fy)
            tx, ty = fx - ix, fy - iy
            a = g[iy][ix] * (1 - tx) + g[iy][ix + 1] * tx
            b = g[iy + 1][ix] * (1 - tx) + g[iy + 1][ix + 1] * tx
            out[y][x] = a * (1 - ty) + b * ty
    return out


# (one step darker for each band: worn patches and grain are drawn a step down, never in a new colour)
DARKER = {MID: FILL, FILL: EDGE, EDGE: BURNT, HI: EDGE, BURNT: FOOT[2]}


def plank(W, H, seed=5):
    """A whole plank W x H (drawn at its size, so nothing repeats or stretches): rough edges, worn patches, grain."""
    r = random.Random(seed * 31 + W)
    te = profile(W, seed)
    be = profile(W, seed + 1)
    le = profile(H, seed + 2, 0.5, False)
    re = profile(H, seed + 3, 0.5, False)
    # (the corners: the plank's end boards stand a pixel proud, with a notch where they meet the long side)
    for i in range(8):
        for e in (te, be):
            e[i] = e[W - 1 - i] = 0
    for i in range(4):
        for e in (le, re):
            e[i] = e[H - 1 - i] = 0
    for x, d in [(1, 1), (6, 1), (7, 1)]:
        te[x] = d
        te[W - 1 - x] = d
    for x, d in [(1, 1), (5, 1), (6, 1)]:
        be[x] = d
        be[W - 1 - x] = d
    for y, d in [(1, 1), (5, 1)]:
        le[y] = d
        re[y] = d
    for y, d in [(2, 1), (6, 1)]:
        le[H - 1 - y] = d
        re[H - 1 - y] = d
    big = H >= 20
    foot = 5 if big else 3  # rows of the warm lower edge band, over the rim
    worn = blotches(W, H, seed + 7)
    im = Image.new("RGBA", (W, H), CLEAR)
    for y in range(H):
        for x in range(W):
            dt = y - te[x]
            db = (H - 1 - be[x]) - y
            dl = x - le[y]
            dr = (W - 1 - re[y]) - x
            if min(dt, db, dl, dr) < 0:
                continue
            if (dt == 0 or db == 0) and (dl == 0 or dr == 0):
                continue
            ds = min(dl, dr)
            # (the outline and the dark rim follow the rough edge; the bands inside it are level, by row and column,
            # so a bump in the edge never shifts the shading under it)
            ax, ay, ab = min(x, W - 1 - x), y, H - 1 - y
            if dt == 0 or db == 0 or ds == 0:
                c = INK
            elif db <= 2 and ab <= 3 and big:
                c = RIM
            elif db <= 1 and ab <= 2:
                c = RIM
            elif dt == 1:
                c = RIM_TOP if ds > 1 else RIM
            elif ds == 1:
                c = RIM
            elif ay <= 2 and ds > 2:
                c = HI
            elif ab <= foot:
                c = FOOT[min(2, foot - ab)] if ax > 2 else BURNT
            elif ax <= 2 or (ay <= 3 and big):
                c = BURNT
            elif ax <= 4 or ay <= (5 if big else 3):
                c = EDGE
            elif ay <= (7 if big else 4) or ab <= (7 if big else 5):
                c = FILL
            else:
                c = MID
            # (worn patches: darker where the noise is high, more so near the ends and edges than in the middle,
            # where the label sits)
            if c in DARKER and c != HI:
                edge = min(ax / 14, 1.0) * 0.6 + min(ay, ab) / H
                if worn[y][x] > 0.58 + 0.35 * edge:
                    c = DARKER[c]
            im.putpixel((x, y), c + (255,))
    px = im.load()
    inside = lambda x, y: 0 <= x < W and 0 <= y < H and px[x, y][3] and px[x, y][:3] in DARKER
    # (grain: short level streaks a step darker, a few to a plank)
    for _ in range(max(2, W // 14)):
        y = r.randint(4, H - 6)
        x0 = r.randint(6, W - 14)
        for x in range(x0, x0 + r.randint(3, 9)):
            if inside(x, y):
                px[x, y] = DARKER[px[x, y][:3]] + (255,)
    # (cracks: a few dark nicks running in from the top and bottom edges)
    for _ in range(max(1, W // 40)):
        x = r.randint(10, W - 12)
        down = r.random() < 0.5
        y = te[x] + 2 if down else H - 2 - be[x] - (3 if big else 2)
        for k in range(r.randint(2, 3)):
            yy = y + k if down else y - k
            if inside(x, yy):
                px[x, yy] = RIM + (255,)
            if r.random() < 0.4:
                x += r.choice((-1, 1))
    # (a few light specks)
    for _ in range(W // 10):
        x, y = r.randint(4, W - 5), r.randint(4, H - 6)
        if inside(x, y) and px[x, y][:3] in (FILL, EDGE):
            px[x, y] = HI + (255,)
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


def mtn_blue():
    # (two snowy peaks, the right one taller, blue faces lit from the left, a dark outline, as the reference's)
    return grid(
        [
            "..............K.........",
            ".............KWK........",
            "............KWWsK.......",
            "....K......KWWWssK......",
            "...KWK....KWWbWWssK.....",
            "..KWWsK..KWWbbbWsssK....",
            ".KWWbssKKWWbbbbbbsssK...",
            ".KWbbbssKWbbbbbbbbbssK..",
            "KWbbbbbsKbbbbBbbbbbdddK.",
            "KbbbbbbbsKbbBBbbbbbdddK.",
            "KbbbBbbbbKbBBBBbbbbddddK",
            "KbbBBbbbbbKBBBBBbbbddddK",
            "KKKKKKKKKKKKKKKKKKKKKKKK",
        ],
        {"K": DARK, "W": (255, 255, 255), "s": (200, 214, 236), "b": (74, 128, 200), "B": (52, 98, 172),
         "d": (34, 66, 130)},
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


def caret():
    return grid(["KKKKKKK", ".KKKKK.", "..KKK..", "...K..."], {"K": DARK})


def arrow():
    return grid(
        ["....K...", "....KK..", "KKKKKKK.", "KKKKKKKK", "KKKKKKK.", "....KK..", "....K..."], {"K": DARK}
    )


def main():
    P = {
        ROOT / "assets/ui/title/plank-btn.png": plank(122, 24, 5),
        ROOT / "assets/ui/title/plank-btn2.png": plank(122, 24, 11),
        ROOT / "assets/ui/title/plank-btn3.png": plank(122, 24, 17),
        ROOT / "assets/ui/title/plank-btn4.png": plank(122, 24, 23),
        ROOT / "assets/ui/title/plank-acct.png": plank(88, 20, 29),
        ROOT / "assets/ui/title/plank-sq.png": plank(24, 21, 37),
        ROOT / "assets/ui/title/plank-sq2.png": plank(24, 21, 41),
        ROOT / "assets/ui/title/plank-pl.png": plank(70, 17, 47),
        ROOT / "assets/ui/title/mtn-blue.png": mtn_blue(),
        ROOT / "assets/ui/title/trophy.png": trophy(),
        ROOT / "assets/ui/title/person.png": person(),
        ROOT / "assets/ui/title/caret.png": caret(),
        ROOT / "assets/ui/title/players-dark.png": players(),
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
