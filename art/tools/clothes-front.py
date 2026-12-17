# The prizes on the small climbers' front views (assets/climbers/<who>/south.png), for the wardrobe, which shows the
# climber facing us as the owner's reference does (2026-12-17). Each piece is one layer the size of the front view,
# assets/clothes/<who>/front/<item>.png, drawn over it by js/ui/wardrobe-panel.js.
#
# The hats come from the side view's layer on idle/0 (assets/clothes/<who>/<item>.png and index.json): moved so they sit
# on the front view's hair as on the side view's, centred on its head; the explorer hat (and Onyx's viking helmet) are
# made symmetric from their back half, since from the front the brim shows the same on both sides. The earmuffs and the
# disguise glasses sit differently from the front, so they are drawn here: the muffs over both ears on a strap along
# the hair, the glasses round both eyes with the big nose and the moustache under them. Ash's nemes goes on her head
# on Ember's shoulder, hidden where Ember's hair is in front of it.
# Usage, from the repository root: python3 -I art/tools/clothes-front.py [--sheet out.png]
import json
import sys
from collections import deque

import numpy as np
from PIL import Image

IX = json.load(open('assets/clothes/index.json'))
WHO = ['modcut', 'redcat']
HATS = ['cone', 'party', 'explorer', 'propeller', 'banana', 'viking']
# where each front view's head is: the top of the hair, twice its centre (so a half pixel works), the ears' x and
# height for the muffs, the eyes for the glasses (x ranges and rows), the nose's x; Ash's head on Ember's shoulder
FRONT = {
    'modcut': dict(top=29, c2=89, ears=(33, 56, 45), eyes=((36, 41), (43, 48), (43, 46)), nose=42),
    'redcat': dict(top=31, c2=101, ears=(41, 60, 45), eyes=((44, 49), (51, 56), (43, 46)), nose=50, ash=(39, 36)),
}
SIDE_TOP = {'modcut': 33, 'redcat': 35}  # the top of the hair on idle/0
SYMMETRIC = {('modcut', 'explorer'), ('redcat', 'explorer'), ('modcut', 'viking')}


def arr(path):
    return np.array(Image.open(path).convert('RGBA')).astype(int)


def side_layer(who, item):
    sx, sy, w, h, dx, dy = IX[who][item]['idle/0']
    sh = Image.open(f'assets/clothes/{who}/{item}.png').convert('RGBA')
    out = Image.new('RGBA', (96, 96))
    out.alpha_composite(sh.crop((sx, sy, sx + w, sy + h)), (dx, dy))
    return np.array(out).astype(int)


def parts(a):
    # the 8-connected parts of a layer, biggest first
    h, w, _ = a.shape
    seen = np.zeros((h, w), bool)
    out = []
    for y in range(h):
        for x in range(w):
            if a[y, x, 3] == 0 or seen[y, x]:
                continue
            q, part = deque([(x, y)]), []
            seen[y, x] = True
            while q:
                cx, cy = q.popleft()
                part.append((cx, cy))
                for i in (-1, 0, 1):
                    for j in (-1, 0, 1):
                        nx, ny = cx + i, cy + j
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny, nx] and a[ny, nx, 3] > 0:
                            seen[ny, nx] = True
                            q.append((nx, ny))
            out.append(part)
    return sorted(out, key=len, reverse=True)


def clean(a, least=6):
    # the side layers carry a few stray pixels from their painting: drop the specks
    out = a.copy()
    for part in parts(a):
        if len(part) < least:
            for x, y in part:
                out[y, x] = 0
    return out


def shift(a, dx, dy):
    out = np.zeros_like(a)
    ys, xs = np.where(a[:, :, 3] > 0)
    for y, x in zip(ys, xs):
        if 0 <= y + dy < 96 and 0 <= x + dx < 96:
            out[y + dy, x + dx] = a[y, x]
    return out


def mirror_back(a, c2):
    # the half left of the axis (the back of the head, on a side view facing right) and its mirror image
    out = np.zeros_like(a)
    for x in range(96):
        if 2 * x < c2:
            out[:, x] = a[:, x]
            if 0 <= c2 - x < 96:
                out[:, c2 - x] = a[:, x]
        elif 2 * x == c2:
            out[:, x] = a[:, x]
    return out


def hat(who, item):
    L = clean(side_layer(who, item))
    ys, xs = np.where(L[:, :, 3] > 0)
    top = ys.min()
    row = np.where(L[top : top + 3, :, 3].max(0) > 0)[0]
    c2 = row.min() + row.max()  # the crown's centre, twice
    if (who, item) in SYMMETRIC:
        L = mirror_back(L, c2)
    f = FRONT[who]
    return shift(L, round((f['c2'] - c2) / 2), f['top'] - SIDE_TOP[who])


def earmuffs(who, front):
    # the muff as drawn on Onyx (Ember's side view shows hers half behind her hair): its round part, the rows at least
    # four wide (the strap above is narrower)
    L = clean(side_layer('modcut', 'earmuffs'))
    pink = (L[:, :, 0] > 170) & (L[:, :, 1] < 190) & (L[:, :, 3] > 0)
    rows = [y for y in range(96) if pink[y].sum() >= 4]
    pink[: min(rows)] = False
    ys, xs = np.where(pink)
    muff = L[ys.min() - 1 : ys.max() + 2, xs.min() - 1 : xs.max() + 2]
    mh, mw = muff.shape[:2]
    dark, light = (150, 62, 92, 255), (246, 160, 182, 255)
    l, r, ey = FRONT[who]['ears']
    out = np.zeros((96, 96, 4), int)
    hair_top = lambda x: np.where(front[:, x, 3] > 0)[0].min()
    for x in range(l, r + 1):
        t = max(hair_top(x), 30 if who == 'modcut' else 0)  # (over Onyx's tuft, not up it)
        out[t - 1, x] = dark
        out[t, x] = light
    for x, inward in ((l, 1), (r, -1)):
        for y in range(hair_top(x) - 1, ey - mh // 2 + 1):
            out[y, x] = dark
            out[y, x + inward] = light
    for cx, flip in ((l, True), (r, False)):
        m = muff[:, ::-1] if flip else muff
        ox, oy = cx - mw // 2, ey - mh // 2
        for j in range(mh):
            for i in range(mw):
                if m[j, i, 3] > 0:
                    out[oy + j, ox + i] = m[j, i]
    return out


def disguise(who):
    INK, LENS = (28, 22, 26, 255), (220, 236, 245, 90)
    PINK, PINKD, PINKH, MUST = (236, 128, 136, 255), (186, 84, 96, 255), (255, 190, 190, 255), (40, 26, 20, 255)
    le, re, (y0, y1) = FRONT[who]['eyes']
    nx = FRONT[who]['nose']
    out = np.zeros((96, 96, 4), int)
    # the two rims, their corners rounded, the lenses a faint glint so the eyes show through
    for x0, x1 in (le, re):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if x in (x0, x1) and y in (y0, y1):
                    continue
                out[y, x] = INK if x in (x0, x1) or y in (y0, y1) else LENS
    for x in range(le[1], re[0] + 1):
        out[y0 + 1, x] = INK
    # the big nose, four wide and three tall, under the bridge
    for y in range(y1, y1 + 3):
        for x in range(nx - 2, nx + 2):
            if not (y == y1 + 2 and x in (nx - 2, nx + 1)):
                out[y, x] = PINK
    out[y1, nx - 1] = PINKH
    out[y1 + 2, nx - 1] = out[y1 + 2, nx] = PINKD
    # the moustache
    for x in range(nx - 4, nx + 4):
        out[y1 + 3, x] = MUST
    for x in [nx - 5, nx + 4] + list(range(nx - 3, nx + 3)):
        out[y1 + 4, x] = MUST
    return out


def nemes(who, front):
    # Ash's headdress: its own picture with its head point on Ash's head, hidden where Ember's red hair or her skin is
    # in front (the same test as js/scene/ash.js)
    art = Image.open('assets/clothes/pet/nemes.png').convert('RGBA')
    hx, hy = FRONT[who]['ash']
    L = Image.new('RGBA', (96, 96))
    L.alpha_composite(art, (hx - 6, hy - 7))
    a = np.array(L).astype(int)
    r, g, b, al = front[..., 0], front[..., 1], front[..., 2], front[..., 3]
    a[(al > 40) & (((r > 110) & (g < r * 0.55)) | ((r > 190) & (g > 140) & (b > 100)))] = 0
    return a


def main():
    made = []
    for who in WHO:
        front = arr(f'assets/climbers/{who}/south.png')
        layers = {item: hat(who, item) for item in HATS}
        layers['earmuffs'] = earmuffs(who, front)
        layers['disguise'] = disguise(who)
        if 'ash' in FRONT[who]:
            layers['nemes'] = nemes(who, front)
        for item, a in layers.items():
            Image.fromarray(a.astype('uint8')).save(f'assets/clothes/{who}/front/{item}.png')
            made.append((who, item, a))
    if '--sheet' in sys.argv:
        Z = 5
        sh = Image.new('RGBA', (9 * 48 * Z, 2 * 44 * Z), (90, 120, 170, 255))
        for who_i, who in enumerate(WHO):
            mine = [m for m in made if m[0] == who]
            for i, (_, _, a) in enumerate(mine):
                base = Image.open(f'assets/climbers/{who}/south.png').convert('RGBA')
                base.alpha_composite(Image.fromarray(a.astype('uint8')))
                t = base.crop((24, 8, 72, 52)).resize((48 * Z, 44 * Z), Image.NEAREST)
                sh.alpha_composite(t, (i * 48 * Z, who_i * 44 * Z))
        sh.save(sys.argv[sys.argv.index('--sheet') + 1])
    print('front layers:', ', '.join(f'{w}/{i}' for w, i, _ in made))


main()
