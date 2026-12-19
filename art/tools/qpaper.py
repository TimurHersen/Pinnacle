# qpaper.py : the question card's torn paper (owner, 2026-12-18, with a reference picture of the question card: "match the
# paper and looks of the questions exactly ... a hue to it, almost a little yellow or orange, the tears and the edges and
# a little black around the edges"). Draws, in assets/ui/ref:
#   qcard.png  the card: warm yellow paper, a burnt orange band along its edges darkening into a near-black torn
#              outline with small chips and nicks, a torn lower lip, and a small tack in each corner;
#   paper-big.png, paper-small.png  the same paper for every other window (css/kit-tokens.css --wki-frame, css/kit-tokens.css
#              --wr-panel) and every plaque and card (--wr-plaque, --wki-cardb, .pn-card, the summit map's plates); owner,
#              2026-12-18: "let's use this paper style everywhere";
#   qans.png, qans-gold.png, qans-green.png, qans-red.png  the answers: printed paper plaques with a brown outline, a
#              light top edge, a shaded bottom edge, chipped corners and a step of shadow under them (the chosen one
#              amber, and after the round the right one green and a wrong one red).
# Colours are sampled from the reference. The card is a nine-slice whose edge strips repeat (css `round`), so the torn
# edge's pattern is drawn to repeat seamlessly and meets the corners on a plain stretch. The paper inside the card is
# one flat colour (the css adds a soft lighter middle), so the centre stretches without smearing.
# Usage, from the repository root: python3 -I art/tools/qpaper.py [--sheet out.png]
import sys
import random
import numpy as np
from PIL import Image
from scipy import ndimage

OUT = "assets/ui/ref/"
rng = random.Random(23)

# ---------- the card ----------
W, H = 216, 84  # the picture; the corner slices below
SL, ST, SB = 14, 14, 16
PAPER = (246, 210, 150)
# from the outline inward (the reference's left edge: near-black, dark brown, then a band of burnt orange into paper)
RIM = [(22, 13, 6), (64, 38, 14), (150, 98, 56), (196, 142, 88), (216, 158, 94), (224, 166, 98), (227, 172, 104),
       (231, 180, 112), (235, 188, 122), (239, 196, 132), (243, 203, 141)]
# (a small piece, a plaque or a card: the same outline, a narrower burnt band)
# (owner, 2026-12-18, twice: on small papers the tears and burn read as too torn, so they are toned right down: a
# one-pixel dark brown outline, a faint warm edge, straight sides and plain rounded corners)
RIM_SMALL = [(74, 46, 22), (226, 180, 118), (241, 203, 142)]
SPECK = (150, 96, 50)
TACK = ((252, 240, 214), (92, 60, 32))


def edge_profile(n, ends, seed, nicks=True, deep=(1, 2, 2, 3), wobble=0.3):
    """How far in the edge is at each step along one side (0 or 1, now and then a nick 2-3 deep): a slow wobble plus
    nicks. `ends`: steps at each end kept at 0, so a strip meets its corners and repeats without a seam."""
    r = random.Random(seed)
    e = [0] * n
    run = 0
    for i in range(n):
        if run <= 0:
            v = 1 if r.random() < wobble else 0
            run = r.randint(4, 12) if v else r.randint(6, 16)
        e[i] = v
        run -= 1
    if nicks:
        i = r.randint(10, 24)
        while i < n - 8:
            d, w = r.choice(deep), r.choice([2, 3, 3])
            for k in range(w):
                # (a V: deepest in its middle)
                e[i + k] = max(e[i + k], d - abs(k - (w - 1) / 2) // 1)
            i += r.randint(28, 56)
    for i in list(range(ends)) + list(range(n - ends, n)):
        e[i] = 0
    return [int(x) for x in e]


def card(
    W=W, H=H, SL=SL, ST=ST, SB=SB, rim=RIM, seeds=(1, 2, 3, 4, 7), tacks=True, lip=True, specks=70, deep=(1, 2, 2, 3),
    wobble=0.3, nicks=True, chips=True, smooth=False
):
    """A sheet of the torn paper, W x H, its nine-slice corners SL (sides), ST (top), SB (bottom). rim: the colours
    from the outline inward; seeds: the four sides' tears and the lower lip's wave."""
    inside = np.zeros((H, W), bool)
    r = 4  # (the corners' rounding)
    for y in range(H):
        for x in range(W):
            a, b = min(x, W - 1 - x), min(y, H - 1 - y)
            if a < r and b < r and (r - a) ** 2 + (r - b) ** 2 > r * r + 1:
                continue
            inside[y, x] = True
    # the torn edges: each side's middle strip gets its own repeating profile; corners keep a few small chips
    top = edge_profile(W - 2 * SL, 3, seeds[0], deep=deep, wobble=wobble, nicks=nicks)
    bot = edge_profile(W - 2 * SL, 3, seeds[1], deep=deep, wobble=wobble, nicks=nicks)
    lef = edge_profile(H - ST - SB, 3, seeds[2], deep=deep, wobble=wobble, nicks=nicks)
    rig = edge_profile(H - ST - SB, 3, seeds[3], deep=deep, wobble=wobble, nicks=nicks)
    for i, d in enumerate(top):
        inside[:d, SL + i] = False
    for i, d in enumerate(bot):
        if d:
            inside[H - d :, SL + i] = False
    for i, d in enumerate(lef):
        inside[ST + i, :d] = False
    for i, d in enumerate(rig):
        if d:
            inside[ST + i, W - d :] = False
    # (chips in the corner pieces, the same in all four so the card reads as one sheet)
    for x, y in [(6, 0), (7, 0), (0, 7), (W - 8, 0), (W - 1, 8), (5, H - 1), (6, H - 1), (W - 7, H - 1), (0, H - 8), (W - 1, H - 9)] if chips else []:
        inside[y, x] = False
    # distance from the edge, in steps (a square measure, as pixel art draws a rim)
    # (padded, so the picture's own border counts as outside)
    if smooth:
        # (a round measure: a step in the edge fades into the band instead of drawing a hard wedge through it)
        d = np.ceil(ndimage.distance_transform_edt(np.pad(inside, 1))[1:-1, 1:-1] - 0.25)
    else:
        d = ndimage.distance_transform_cdt(np.pad(inside, 1), metric="chessboard")[1:-1, 1:-1]
    im = np.zeros((H, W, 4), np.uint8)
    for y in range(H):
        for x in range(W):
            if not inside[y, x]:
                continue
            k = int(d[y, x]) - 1
            c = rim[k] if k < len(rim) else PAPER
            im[y, x] = (*c, 255)
    # the torn lower lip: a wavy fold line a few pixels above the bottom, the paper below it darker and burnt
    wave = edge_profile(W - 2 * SL, 3, seeds[4], nicks=False, wobble=wobble)
    for x in range(W if lip else 0):
        i = x - SL
        yy = H - 7 - (wave[i] if 0 <= i < len(wave) else 0)
        if not inside[yy, x] or d[yy, x] < 3:
            continue
        im[yy, x, :3] = (206, 160, 118)
        im[yy + 1, x, :3] = (128, 84, 52)
        for y2 in range(yy + 2, H):
            if inside[y2, x] and d[y2, x] >= 3:
                im[y2, x, :3] = (240, 186, 122) if d[y2, x] > 4 else (214, 150, 90)
    # specks of grime in the burnt band (fixed, so the repeating strips carry them too)
    for _ in range(specks):
        x, y = rng.randrange(W), rng.randrange(H)
        if inside[y, x] and 2 <= d[y, x] <= 5:
            im[y, x, :3] = SPECK
    # a small tack in each corner
    for cx, cy in [(7, 7), (W - 8, 7), (7, H - 9), (W - 8, H - 9)] if tacks else []:
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                im[cy + dy, cx + dx, :3] = TACK[1] if abs(dx) + abs(dy) == 2 else TACK[0]
        im[cy + 1, cx + 1, :3] = TACK[1]
        for dx, dy in [(-2, 0), (2, 0), (0, -2), (0, 2)]:
            im[cy + dy, cx + dx, :3] = TACK[1]
    return Image.fromarray(im, "RGBA")


# ---------- the answers ----------
AW, AH = 24, 20  # slices 6 at the sides and top, 8 at the bottom
PLAQUES = {
    "qans": dict(out=(141, 107, 70), dark=(140, 103, 77), hi=(253, 238, 206), fill=(248, 222, 173), sh=(222, 184, 146), sh2=(198, 159, 128), drop=(214, 170, 122)),
    "qans-gold": dict(out=(92, 50, 6), dark=(120, 64, 18), hi=(255, 224, 117), fill=(242, 174, 73), sh=(247, 190, 94), sh2=(176, 112, 38), drop=(196, 134, 78)),
    "qans-green": dict(out=(40, 66, 18), dark=(46, 74, 22), hi=(176, 216, 112), fill=(118, 176, 62), sh=(96, 150, 48), sh2=(70, 116, 34), drop=(196, 150, 104)),
    "qans-red": dict(out=(90, 24, 14), dark=(96, 28, 16), hi=(244, 146, 118), fill=(214, 84, 60), sh=(186, 62, 44), sh2=(150, 44, 30), drop=(196, 150, 104)),
}


def plaque(c):
    im = Image.new("RGBA", (AW, AH), (0, 0, 0, 0))
    px = im.load()
    fh = AH - 1  # (the last row: a step of shadow on the card under it)
    r = 2
    for y in range(AH):
        for x in range(AW):
            a, b = min(x, AW - 1 - x), min(y, fh - 1 - y)
            if y == AH - 1:
                if 2 <= x <= AW - 3:
                    px[x, y] = (*c["drop"], 255)
                continue
            if a + b < r:  # (the rounded corner)
                continue
            if a == 0 or b == 0 or a + b == r:
                px[x, y] = (*(c["dark"] if y > fh / 2 else c["out"]), 255)
            elif y >= fh - 3:
                px[x, y] = (*c["sh2"], 255)
            elif y == fh - 4:
                px[x, y] = (*c["sh"], 255)
            elif y == 1 or a == 1:
                # (a light rim inside the outline, along the top and both sides)
                px[x, y] = (*c["hi"], 255)
            else:
                px[x, y] = (*c["fill"], 255)
    # chipped corners: a nick out of the outline at the top left and bottom right, as worn paper
    for x, y in [(3, 0), (AW - 4, fh - 1)]:
        px[x, y] = (0, 0, 0, 0)
        px[x, y + (1 if y == 0 else -1)] = (*c["out"], 255)
    return im


def main():
    # (owner, 2026-12-18, the big papers too: "too blocky and too much". No nicks or corner chips, and only now and then
    # a one-pixel step in the edge and the lower lip, so the sides read as worn rather than torn)
    calm = dict(wobble=0.06, nicks=False, chips=False, specks=25, smooth=True)
    pieces = {"qcard": card(**calm)}
    # the same paper for every other window and card in the game (owner, 2026-12-18: "let's use this paper style
    # everywhere"): a large square sheet for windows, whose sides repeat as well up as across, and a small one for
    # plaques and cards, with a narrow band, shallow tears and no tacks
    pieces["paper-big"] = card(216, 216, seeds=(11, 12, 13, 14, 17), **calm)
    pieces["paper-small"] = card(
        120, 48, 7, 7, 8, rim=RIM_SMALL, seeds=(21, 22, 23, 24, 27), tacks=False, lip=False, specks=0, wobble=0,
        nicks=False, chips=False
    )
    for k, c in PLAQUES.items():
        pieces[k] = plaque(c)
    for k, im in pieces.items():
        im.save(OUT + k + ".png")
    if "--sheet" in sys.argv:
        out = sys.argv[sys.argv.index("--sheet") + 1]
        z = 4
        S = Image.new("RGBA", (W * z + 20 + 4 * (AW * z + 10), H * z + 900), (60, 70, 120, 255))
        S.alpha_composite(pieces["paper-big"].resize((216 * 2, 216 * 2), Image.NEAREST), (0, H * z + 10))
        S.alpha_composite(pieces["paper-small"].resize((120 * 4, 48 * 4), Image.NEAREST), (460, H * z + 10))
        S.alpha_composite(pieces["qcard"].resize((W * z, H * z), Image.NEAREST), (0, 0))
        for i, k in enumerate(PLAQUES):
            S.alpha_composite(pieces[k].resize((AW * z, AH * z), Image.NEAREST), (W * z + 20 + i * (AW * z + 10), 0))
        S.save(out)


main()
