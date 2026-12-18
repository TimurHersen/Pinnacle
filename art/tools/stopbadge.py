"""The badges on the level map's stop cards (the owner's reference, 2026-12-18): a round badge at the card's top right
corner, a gold ring with a dark outline round a green disc with a white tick (a mountain climbed) or a dark disc with
a silver padlock (one not open yet). Light from the upper left, hard edges, no half-transparent pixels.

    python3 art/tools/stopbadge.py      -> assets/ui/ref/badge-done.png, badge-lock.png (15x15, drawn at 2x)
"""

from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "assets/ui/ref"
N, C = 15, 7

INK = (42, 24, 8)
GOLD = [(122, 74, 16), (181, 116, 28), (255, 207, 51), (255, 246, 200)]  # dark, shade, mid, light
GREEN = [(28, 84, 30), (52, 128, 46), (86, 170, 66)]  # shade, mid, light
DARK = [(38, 22, 12), (62, 40, 24), (84, 58, 36)]
WHITE, TICK_SHADE = (255, 255, 255), (20, 62, 22)
SILVER = [(70, 74, 86), (150, 156, 170), (214, 218, 226), (255, 255, 255)]  # outline, shade, mid, light


def lit(x, y):
    """-1 lit (upper left), 1 shaded (lower right), 0 between."""
    s = (x - C) + (y - C)
    return -1 if s < -3 else 1 if s > 3 else 0


def disc(inner):
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    for y in range(N):
        for x in range(N):
            d = ((x - C) ** 2 + (y - C) ** 2) ** 0.5
            if d > 7.4:
                continue
            if d > 6.4:
                col = INK
            elif d > 4.6:
                # the gold ring: a highlight up left, a dark edge down right, a thin inner shade
                l = lit(x, y)
                col = GOLD[3] if l < 0 and d > 5.6 else GOLD[0] if l > 0 and d > 5.6 else GOLD[2] if d > 5.4 else GOLD[1]
            else:
                l = lit(x, y)
                col = inner[2] if l < 0 else inner[0] if l > 0 else inner[1]
            im.putpixel((x, y), col + (255,))
    return im


def done():
    im = disc(GREEN)
    # a thick tick, its shadow one pixel down
    tick = [(10, 4), (10, 5), (9, 5), (9, 6), (8, 6), (8, 7), (7, 7), (7, 8), (6, 8), (6, 9),
            (4, 7), (4, 8), (5, 8), (5, 9), (6, 10)]
    for x, y in tick:
        if (x, y + 1) not in tick:
            im.putpixel((x, y + 1), TICK_SHADE + (255,))
    for p in tick:
        im.putpixel(p, WHITE + (255,))
    return im


def lock():
    im = disc(DARK)
    px = lambda x, y, c: im.putpixel((x, y), c + (255,))
    # the shackle
    for x in (6, 7, 8):
        px(x, 3, SILVER[2])
    for y in (4, 5):
        px(5, y, SILVER[2])
        px(9, y, SILVER[1])
    px(6, 3, SILVER[3])
    # the body: lit top row, shaded right column and foot, a keyhole
    for y in range(6, 11):
        for x in range(4, 11):
            c = SILVER[2]
            if y == 6:
                c = SILVER[3]
            if x == 10 or y == 10:
                c = SILVER[1]
            px(x, y, c)
    px(7, 8, SILVER[0])
    px(7, 9, SILVER[0])
    return im


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, im in (("badge-done", done()), ("badge-lock", lock())):
        im.save(OUT / f"{name}.png")
        print(OUT / f"{name}.png", im.size)
