# Draws the reference look's materials (assets/ui/ref) as clean pixel art: the cream and red buttons, the plaque, the
# big panel, the tabs, the answers and the wardrobe's tiles. They used to be cut out of the owner's reference picture
# (art/tools/refslice.py), which is an upscaled, colour-reduced painting: its rims were soft, and the button slices
# held strips of the buttons above and below them, so every stretched button showed smeared bands (owner, 2026-12-17:
# "it matches the references but it does not look good in terms of quality").
#
# Each piece is a small nine-slice, drawn in rings counted from its edge, so every edge row and column is one colour
# along its length and stretches without smearing; the detail (rounded corners, rivets) sits in the corners. The css
# shows each art pixel as a whole number of screen pixels (--pp), so the pixels stay square and even.
# Usage, from the repository root: python3 -I art/tools/refkit.py [--sheet out.png]
import sys
from PIL import Image

OUT = 'assets/ui/ref/'

INK = (58, 34, 18)
GOLD = dict(hi=(255, 233, 150), lt=(246, 200, 82), md=(222, 156, 44), dk=(166, 96, 24), dd=(112, 60, 18))
CREAM = dict(hi=(255, 246, 222), fill=(246, 224, 178), sh=(230, 200, 146))
RED = dict(hi=(244, 110, 92), fill=(214, 38, 44), sh=(166, 20, 30))
GOLDFILL = dict(hi=(255, 236, 150), fill=(250, 196, 66), sh=(226, 156, 34))
TAN = dict(hi=(242, 214, 168), fill=(226, 190, 136), sh=(206, 164, 108))
PALE = dict(hi=(255, 249, 232), fill=(250, 236, 204), sh=(236, 212, 168))
GREEN = dict(hi=(156, 214, 104), fill=(96, 170, 62), sh=(62, 128, 42))
WOOD = dict(hi=(192, 136, 82), fill=(156, 100, 54), sh=(120, 74, 38))
GREY = dict(hi=(214, 210, 202), fill=(184, 180, 172), sh=(150, 146, 140))
GREYRIM = [(INK, INK), ((206, 202, 196), (128, 124, 118)), ((128, 124, 118), (96, 92, 88))]


def piece(w, h, ring, fill, cut=2, lip=0, rivet=None, lipc=None):
    """A rounded box. ring: colours from the outside in, each (top-left, bottom-right); fill: hi (the row under the
    top rim), fill, sh (the row over the bottom rim). lip: rows of darker rim under the face, so a button stands up.
    rivet: (inset, colours) for a 3x3 stud in each corner."""
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = im.load()
    fh = h - lip

    def depth(x, y, hh):
        a, b = min(x, w - 1 - x), min(y, hh - 1 - y)
        return min(a, b, a + b - cut)

    def lower(x, y, hh):
        # which half of the rim a pixel is in: the bottom and right sides are in shade
        a, b = min(x, w - 1 - x), min(y, hh - 1 - y)
        if b <= a:
            return y > hh / 2
        return x > w / 2

    # the lip: the face's silhouette pushed down, in ink and dark gold
    for y in range(h):
        for x in range(w):
            if lip and y >= lip:
                d = depth(x, y - lip, fh)
                if d >= 0:
                    px[x, y] = INK + (255,) if d == 0 else (lipc or GOLD['dd']) + (255,)
    for y in range(fh):
        for x in range(w):
            d = depth(x, y, fh)
            if d < 0:
                continue
            if d < len(ring):
                c = ring[d][1 if lower(x, y, fh) else 0]
            else:
                inner = d - len(ring)
                a, b = min(x, w - 1 - x), min(y, fh - 1 - y)
                c = fill['fill']
                if inner == 0 and b == d and y < fh / 2:
                    c = fill['hi']
                elif inner == 0 and b == d:
                    c = fill['sh']
            px[x, y] = c + (255,)
    if rivet:
        # a round stud in each corner: a bright top-left, a dark lower-right and an ink shadow under it
        k, (hi, lt, dk) = rivet
        stud = [[None, lt, lt, None], [lt, hi, lt, dk], [lt, lt, dk, dk], [None, dk, dk, INK]]
        for cx, cy in ((k, k), (w - 4 - k, k), (k, fh - 4 - k), (w - 4 - k, fh - 4 - k)):
            for j in range(4):
                for i in range(4):
                    if stud[j][i]:
                        px[cx + i, cy + j] = stud[j][i] + (255,)
    return im


def rim(edge=2):
    # outline, a gold band (light above and left, dark below and right) and a thin dark line inside it
    band = [(GOLD['lt'], GOLD['dk'])] * edge
    band[0] = (GOLD['hi'], GOLD['md'])
    return [(INK, INK)] + band + [(GOLD['dk'], GOLD['dd'])]


def pressed(make, w, h, lip):
    # the pressed button: the face without its lip, pushed down by it, so the slice keeps the same size
    face = make(w, h - lip)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    im.alpha_composite(face, (0, lip))
    return im


def pieces():
    rv = (GOLD['hi'], GOLD['lt'], GOLD['dk'])
    out = {}
    # buttons: slice 6 (7 at the bottom with the lip): css "6 6 8 6"
    out['cream'] = piece(18, 20, rim(2), CREAM, lip=2, rivet=(2, rv))
    out['red'] = piece(18, 20, rim(2), RED, lip=2, rivet=(2, rv))
    # the older screens' kit (css/kit4.css): the same button in every colour, each with its pressed state
    # (css "6 6 8 6" up, "8 6 6 6" down), the window (the panel) and the cards
    for name, fill, ring in (
        ('cream', CREAM, rim(2)),
        ('red', RED, rim(2)),
        ('green', GREEN, rim(2)),
        ('gold', GOLDFILL, rim(2)),
        ('wood', WOOD, rim(2)),
        ('grey', GREY, GREYRIM),
    ):
        studs = None if name == 'grey' else (2, rv)
        out['btn-' + name] = piece(18, 20, ring, fill, lip=2, rivet=studs)
        out['btn-' + name + '-down'] = pressed(lambda w, h: piece(w, h, ring, fill, rivet=studs), 18, 20, 2)
    out['card'] = piece(12, 12, [(INK, INK), (GOLD['lt'], GOLD['dk'])], PALE, cut=1)
    # the plaque (names, titles): slice 6
    out['plaque'] = piece(18, 18, rim(2), CREAM, rivet=(2, rv))
    # the big panel: slice 8, a wider rim and bigger studs
    out['panel'] = piece(22, 22, rim(3), PALE, cut=3, rivet=(4, rv))
    # the tabs: slice 5 (7 at the bottom)
    out['tab'] = piece(16, 18, rim(1), CREAM, lip=2)
    out['tab-gold'] = piece(16, 18, rim(1), GOLDFILL, lip=2)
    # the answers: slice 4 (5 at the bottom)
    out['ans'] = piece(14, 15, [(INK, INK), (GOLD['lt'], GOLD['dk']), (GOLD['dk'], GOLD['dd'])], PALE, cut=1, lip=1)
    out['ans-gold'] = piece(
        14, 15, [(INK, INK), (GOLD['hi'], GOLD['md']), (GOLD['md'], GOLD['dk'])], GOLDFILL, cut=1, lip=1
    )
    # the wardrobe's tiles: slice 5; a plain tan one, the picked one in gold, the empty one sunk and paler
    tile_ring = [(INK, INK), ((150, 102, 58), (120, 78, 42)), (TAN['hi'], TAN['sh'])]
    out['tile'] = piece(14, 15, tile_ring, TAN, cut=2, lip=1, lipc=(120, 78, 42))
    out['tile-gold'] = piece(14, 15, rim(2), GOLDFILL, cut=2, lip=1)
    empty_ring = [((112, 82, 54), (112, 82, 54)), ((196, 160, 116), (222, 190, 146))]
    out['tile-empty'] = piece(14, 14, empty_ring, dict(hi=(206, 170, 124), fill=(214, 180, 134), sh=(214, 180, 134)))
    # the faint mountain on an empty tile, shown over it at the same pixel size
    m = Image.new('RGBA', (16, 12), (0, 0, 0, 0))
    mp = m.load()
    for y in range(12):
        for x in range(16):
            peak = abs(x - 6) <= y * 0.62 or abs(x - 11) <= (y - 4) * 0.7
            if peak:
                mp[x, y] = (176, 140, 102, 255)
    for x, y in ((6, 0), (5, 1), (6, 1), (7, 1), (5, 2), (6, 2)):
        mp[x, y] = (232, 212, 182, 255)
    out['tile-mtn'] = m
    return out


# the title menu's marks, 16 x 16, two-pixel strokes so they read at a glance like the reference's
def icons():
    D = (44, 30, 22, 255)
    W = (255, 255, 255, 255)
    G = (196, 210, 226, 255)

    def blank():
        return Image.new('RGBA', (16, 16), (0, 0, 0, 0))

    def grid(rows, cols):
        # a picture from rows of characters, centred down the 16 x 16 square
        m = blank()
        top = (16 - len(rows)) // 2
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in cols:
                    m.putpixel((x, top + y), cols[ch])
        return m

    out = {}
    # the mountain: white with a dark outline, a grey peak behind
    out['mtn'] = grid(
        [
            ".....##.........",
            "....#ww#........",
            "....#ww#..##....",
            "...#wwww##gg#...",
            "...#wwww#gggg#..",
            "..#wwwwww#gggg#.",
            "..#wwwwwww#ggg#.",
            ".#wwwwwwwww#ggg#",
            ".#wwwwwwwwwwgggg#"[:16],
            "#wwwwwwwwwwwwggg",
            "################",
        ],
        {"#": D, "w": W, "g": G},
    )
    # play: a solid triangle
    m = blank()
    p = m.load()
    for y in range(2, 14):
        for x in range(3, 14):
            if x - 3 <= (6 - abs(y - 7.5)) * 1.6:
                p[x, y] = D
    out['play'] = m
    # the hanger: hook, shoulders and bar in two-pixel strokes
    out['hanger'] = grid(
        [
            "......##........",
            ".....####.......",
            ".....#..##......",
            "........##......",
            ".......##.......",
            "......####......",
            ".....##..##.....",
            "....##....##....",
            "...##......##...",
            "..##........##..",
            ".##..........##.",
            "################",
            "################",
        ],
        {"#": D},
    )
    # the gear: eight teeth, a solid ring and a hole
    m = blank()
    p = m.load()
    import math

    for y in range(16):
        for x in range(16):
            dx, dy = x - 7.5, y - 7.5
            r = math.hypot(dx, dy)
            a = math.atan2(dy, dx) + math.pi / 8
            tooth = math.cos(a * 8) > -0.2
            if (r <= 5.8 or (tooth and r <= 7.8)) and r > 2.6:
                p[x, y] = D
    out['gear'] = m
    return out


def main():
    ps = pieces()
    for n, im in ps.items():
        im.save(OUT + n + '.png')
    ic = icons()
    for n, im in ic.items():
        im.save('assets/ui/title/' + n + '.png')
    if '--sheet' in sys.argv:
        S = 6
        items = list(ps.values()) + list(ic.values())
        W = sum(i.width * S + 12 for i in items)
        H = max(i.height for i in items) * S
        sh = Image.new('RGBA', (W, H + 12), (60, 90, 140, 255))
        x = 6
        for i in items:
            sh.alpha_composite(i.resize((i.width * S, i.height * S), Image.NEAREST), (x, 6))
            x += i.width * S + 12
        sh.save(sys.argv[sys.argv.index('--sheet') + 1])
    print('drew', ', '.join(ps), 'and', ', '.join(ic))


main()
