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

# the owner's paper look (2026-12-18, the eight reference sheets: "I need the UI to be the same paper style"): dark brown
# outlines, warm tan paper rims instead of gold ones, cream paper faces, small dark nail heads in the corners and a white
# gleam on the coloured buttons
INK = (61, 40, 26)
GOLD = dict(hi=(255, 233, 150), lt=(246, 200, 82), md=(222, 156, 44), dk=(166, 96, 24), dd=(112, 60, 18))
TANRIM = ((214, 180, 132), (180, 140, 94))
CREAM = dict(hi=(251, 239, 214), fill=(246, 228, 192), sh=(236, 212, 170))
PARCH = dict(hi=(247, 232, 202), fill=(243, 223, 186), sh=(236, 212, 172))
RED = dict(hi=(242, 112, 92), fill=(212, 44, 42), sh=(178, 30, 32))
GOLDFILL = dict(hi=(255, 233, 146), fill=(247, 192, 68), sh=(232, 158, 44))
TAN = dict(hi=(244, 228, 196), fill=(240, 222, 188), sh=(230, 208, 170))
PALE = PARCH
GREEN = dict(hi=(160, 214, 104), fill=(98, 170, 62), sh=(64, 128, 42))
WOOD = dict(hi=(192, 136, 82), fill=(156, 100, 54), sh=(120, 74, 38))
GREY = dict(hi=(214, 210, 202), fill=(184, 180, 172), sh=(150, 146, 140))
GREYRIM = [(INK, INK), ((206, 202, 196), (128, 124, 118)), ((128, 124, 118), (96, 92, 88))]
LIP = (168, 124, 80)
NAIL = ((140, 104, 70), (74, 50, 32))  # a nail head: its light pixel and its dark ones
WHITE = (255, 252, 240)


def piece(w, h, ring, fill, cut=2, lip=0, rivet=None, lipc=None, gleam=None):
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

    # the lip: the face's silhouette pushed down, in ink and the paper's dark tan (its thickness)
    for y in range(h):
        for x in range(w):
            if lip and y >= lip:
                d = depth(x, y - lip, fh)
                if d >= 0:
                    px[x, y] = INK + (255,) if d == 0 else (lipc or LIP) + (255,)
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
        # a small nail head in each corner (the reference's dark dots): a light pixel up and left, dark below
        k = rivet[0]
        for cx, cy in ((k, k), (w - 2 - k, k), (k, fh - 2 - k), (w - 2 - k, fh - 2 - k)):
            px[cx, cy] = NAIL[0] + (255,)
            px[cx + 1, cy] = px[cx, cy + 1] = px[cx + 1, cy + 1] = NAIL[1] + (255,)
    if gleam:
        # the coloured buttons' white gleam on the upper left, inside the corner (it never stretches)
        for gx, gy in gleam:
            px[gx, gy] = WHITE + (255,)
    return im


def rim(edge=2, face=None):
    # outline, the paper's tan rim (light above and left, dark below and right) and, for a coloured face, a lighter
    # and a darker line of its own colour inside it
    band = [TANRIM] * (edge - 1)
    if face:
        band.append((face['hi'], face['sh']))
    else:
        band.append(((236, 212, 170), (226, 198, 152)))
    return [(INK, INK)] + band


def colour_rim(face):
    # a coloured button: outline, a warm golden-brown frame, then its own light and dark edge
    return [(INK, INK), ((214, 150, 70), (164, 100, 42)), (face['hi'], face['sh'])]


def pressed(make, w, h, lip):
    # the pressed button: the face without its lip, pushed down by it, so the slice keeps the same size
    face = make(w, h - lip)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    im.alpha_composite(face, (0, lip))
    return im


def pieces():
    out = {}
    nails = (1,)
    gl = [(3, 3), (4, 3), (5, 3), (3, 4)]  # the gleam, inside the top-left corner of a button
    cream_ring = rim(2)
    # buttons: slice 6 (7 at the bottom with the lip): css "6 6 8 6"
    out['cream'] = piece(18, 20, cream_ring, CREAM, lip=2, rivet=nails)
    out['red'] = piece(18, 20, colour_rim(RED), RED, lip=2, rivet=nails, gleam=gl)
    # the older screens' kit (css/kit-tokens.css): the same button in every colour, each with its pressed state
    # (css "6 6 8 6" up, "8 6 6 6" down), the window (the panel) and the cards
    for name, fill, ring, g in (
        ('cream', CREAM, cream_ring, None),
        ('red', RED, colour_rim(RED), gl),
        ('green', GREEN, colour_rim(GREEN), gl),
        ('gold', GOLDFILL, colour_rim(GOLDFILL), gl),
        ('wood', WOOD, colour_rim(WOOD), None),
        ('grey', GREY, GREYRIM, None),
    ):
        studs = None if name == 'grey' else nails
        out['btn-' + name] = piece(18, 20, ring, fill, lip=2, rivet=studs, gleam=g)
        out['btn-' + name + '-down'] = pressed(
            lambda w, h, ring=ring, fill=fill, studs=studs, g=g: piece(w, h, ring, fill, rivet=studs, gleam=g), 18, 20, 2
        )
    out['card'] = piece(12, 12, [(INK, INK), TANRIM], PARCH, cut=1)
    # the plaque (names, titles): slice 6
    out['plaque'] = piece(18, 18, cream_ring, CREAM, rivet=nails)
    # the big panel: slice 8, old paper with a wide warm rim darkening to its burnt edge, and nails in the corners
    panel_ring = [
        (INK, INK),
        ((150, 108, 68), (128, 90, 56)),
        ((204, 166, 116), (190, 150, 102)),
        ((226, 198, 154), (220, 190, 146)),
    ]
    out['panel'] = piece(22, 22, panel_ring, PARCH, cut=3, rivet=(3,))
    # the tabs: slice 5 (7 at the bottom)
    out['tab'] = piece(16, 18, cream_ring, CREAM, lip=2)
    out['tab-gold'] = piece(16, 18, colour_rim(GOLDFILL), GOLDFILL, lip=2, gleam=[(3, 3), (4, 3)])
    # the answers: slice 4 (5 at the bottom)
    out['ans'] = piece(14, 15, [(INK, INK), TANRIM], CREAM, cut=1, lip=1)
    out['ans-gold'] = piece(14, 15, [(INK, INK), ((214, 150, 70), (164, 100, 42))], GOLDFILL, cut=1, lip=1)
    # the wardrobe's tiles: slice 5; cream paper in a thin brown line, the picked one framed in orange gold, the empty
    # one sunk in a darker taupe
    tile_ring = [((150, 110, 70), (128, 92, 58)), ((236, 216, 180), (224, 200, 160))]
    out['tile'] = piece(14, 15, tile_ring, TAN, cut=2, lip=1, lipc=(196, 160, 116))
    gold_ring = [((168, 96, 28), (146, 82, 22)), ((248, 186, 64), (230, 156, 44)), ((255, 230, 160), (250, 214, 130))]
    out['tile-gold'] = piece(14, 15, gold_ring, TAN, cut=2, lip=1, lipc=(196, 140, 70))
    empty_ring = [((176, 150, 120), (176, 150, 120)), ((210, 188, 158), (220, 200, 172))]
    out['tile-empty'] = piece(14, 14, empty_ring, dict(hi=(214, 194, 164), fill=(218, 198, 168), sh=(218, 198, 168)))
    # the faint mountain on an empty tile, shown over it at the same pixel size
    m = Image.new('RGBA', (16, 12), (0, 0, 0, 0))
    mp = m.load()
    for y in range(12):
        for x in range(16):
            peak = abs(x - 6) <= y * 0.62 or abs(x - 11) <= (y - 4) * 0.7
            if peak:
                mp[x, y] = (188, 162, 132, 255)
    for x, y in ((6, 0), (5, 1), (6, 1), (7, 1), (5, 2), (6, 2)):
        mp[x, y] = (232, 216, 192, 255)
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
