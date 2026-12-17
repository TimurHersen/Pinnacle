---
name: pinnacle-map-art
description: How to make a map's climbing art for Pinnacle (the backdrop, the wall the climbers climb, the camp ledge, the ground) so it matches in style and never shows tiles, with PixelLab and art/tools/wallart.py, then check it in the game with tools/qa/theme.js. Use for any new map art set, or when a map's wall or ledge looks wrong.
---

# A map's climbing art

Each map can have its own art set: `THEMES` in `js/scene/art.js`, files in `assets/themes/<map id>/`. Maps without
one use the original granite (`assets/*.png`). Sunstone Canyons (`canyon`) is the worked example and the reference
for every map after it.

| file | what it is | how it's drawn |
|---|---|---|
| `valley.png` (384x688) | the backdrop behind the climb | parallax, its bottom colour fills below it |
| `rock-low.png`, `rock-high.png` (512x512) | the wall | with `wall: "tile"`: one seamless painting laid over the face in world coordinates (both files the same picture). Without it: the old granite slab mosaic (only for granite-like rock) |
| `ledge.png` (288 wide) | the camp platform, Camp I and II | its flat top is measured for where the tent and climbers stand |
| `ground.png` (400x80) | base camp's ground strip | tiled sideways |

## The rules that matter (learned on the canyon)

1. **The backdrop sets the style; everything else is painted from it.** Make or choose the backdrop first, and when
   the owner likes it, paint the wall and ledge with `create_image_pro_from_style` using a crop of that backdrop as
   the style reference. Never recolour the original granite for a new rock: the canyon's first wall did that, and
   orange granite blocks with dark seams read as bricks and hexagons ("ugly, repetitive", the owner).
2. **Each rock type has its own structure.** Granite: blocks and slabs. Sandstone: tall rounded fins and buttresses,
   deep vertical grooves, long streaks, a few broken ledges with sunlit tops. Basalt: hexagonal columns. Ice: smooth
   sheets and blue crevasses. Say the structure in the prompt; the style reference supplies colour and line.
3. **Style reference = rock only.** Crop a square of the backdrop that is all near cliff, no sky, arch, path, stairs
   or river: a crop that includes scenery gets the scenery copied (the canyon's first 512 try drew the backdrop's
   arch and path). The output canvas is the crop's size: a 256 crop gives 256, a 512 needs a 512 style image
   (upscaling the style image makes the rock bigger, not more detailed).
4. **One painting, no slabs.** The wall is drawn straight from the seamless texture (`tileCell` in cliff.js). Cutting
   a painting into cells is what makes it look tiled. The face steps sideways at each camp, so each stage climbs a
   different part of the 512 texture; with a 512 texture the repeat is hard to spot.
5. **Make it tile by repainting, not blending.** Shift the texture by half so its edges meet in a cross in the
   middle, **blank** a wavy band along the cross to one flat colour, and inpaint that band. Two traps: a straight
   mask band gives a straight groove and a straight ledge across the whole wall (reads as a seam); and if the old
   pixels are left visible under the mask the model keeps the old hard joins. Try two seeds, pick the one where the
   fins run through.
6. **Colours: what the owner likes, kept the same up the whole wall** unless asked. The canyon's paler pink "high"
   version was rejected in favour of the deep orange with dark maroon shadows. `dim` (0.92) darkens the wall a touch
   so the climbers (black outlined) stand out; don't push it lower without a screenshot.
7. **The ledge: a flat, level top, thin, as wide as the picture, back end at the right.** The game reads its top row
   at the middle (`ledgeTop`), the walkable span (wants 200+ px, the tent stands at the outer end), and cuts off a
   cliff piece rising at the back. With `ownLedge: true` grass and shrubs on top are fine (only a rise of 12+ px over
   16 columns counts as the back cliff). Crop the generated picture to its own height (`wallart.py crop`).

## Steps (about 100-150 PixelLab generations a map; check `get_balance`)

From `art/tools` (`px.py` is the client; the proxy adds the key):

```
python3 wallart.py style ../../assets/themes/<id>/valley.png X Y 512 /tmp/s512.png   # rock-only square, look at it
python3 wallart.py wall  /tmp/s512.png /tmp/wall "tall rounded sandstone fins ..."   # 25 gen; try 2 seeds
python3 wallart.py seam  /tmp/wall-0.png /tmp/seam "sandstone cliff face: rounded fins, grooves, streaks" 8  # 25 gen
python3 wallart.py tiled /tmp/seam-0.png /tmp/tiled.png                               # look: no joins in the middle
python3 wallart.py style ../../assets/themes/<id>/valley.png X Y 288 /tmp/s288.png   # a crop with a ledge in it
python3 wallart.py ledge /tmp/s288.png /tmp/ledge "with dry golden grass and two small shrubs" 5   # 15 gen
python3 wallart.py crop  /tmp/ledge-0.png ../../assets/themes/<id>/ledge.png
```

Copy the seamless texture to `rock-low.png` and `rock-high.png`, add the map to `THEMES`
(`{ dir, snow, wall: "tile", ink: "<the darkest outline colour of the backdrop>", dim: 0.92, ownLedge: true }`),
raise `window.AV` (pictures) and `window.V` (code) in index.html, then:

```
node tools/qa/theme.js <a mountain on that map> /tmp/<id>      # base, stage 1, stage 2, camp + sheet.png
```

Look at the sheet at full size: seams (straight lines running the whole height or width), the ledge's walk span (the
script prints it), the climbers readable against the rock, nothing of the old granite left. Show the owner the sheet
before committing; they judge the look.

## Greenvale after the owner's reference (2026-12-17), and doing it on a small budget

- **Wall from the reference itself:** `create_image_pro` 256x256 (10 gen) with crops of the reference picture's cliff as
  `reference_images`, then `wallart.py seam ... flash` (Pro Flash, 9 gen at 256). A leftover patch of sky on an edge:
  repaint just that with a 96 px `inpaint_image_pro_flash` crop (5 gen). The game tiles a 256 painting as well as a 512.
- **Ledge to match, free:** `python3 -I ledgegrade.py <rock.png> <old ledge.png> <out.png>` recolours an existing ledge
  into the new rock's colours.
- **Wide backdrop:** a valley picture wider than tall (688x384, `create_image_pro`, 25 gen) is placed by `valleyY` with
  its foot at the meadow and sinks by half its height up the climb, the sky colour (its top row) deepening in bands
  above it. One copy covers a desktop view, so it no longer shows mirrored copies. The tall 384x688 kind still works.

## The rugged wall (a trial, 2026-12-14)

Over a map's wall, js/scene/rugged-wall.js paints boulders bulging out behind the climbing line from the map's own
rock painting, and js/scene/rugged-front.js puts the map's plants (`VEG`, by theme id: add a new map there) and stones
in front of the climbers. `?wall=classic` shows the wall without it, to compare.

## Pitfalls seen

- An apparent "patch" of different rock can be the backdrop showing through where no wall is painted: switch the
  backdrop off (`ART.valley = null` in the page) to tell. Wall chunks now reach the top stage's right edge.
- Inpainting a rectangle repaints only lightly; blank the area first when it must change.
- `create_image_pro_from_style` with the texture itself as style reproduces its layout almost exactly (good for a
  recolour, useless for variety).

Anything in the map art that moves (weather, water, plants, parallax layers): follow the `pinnacle-animation-standard` skill and ANIMATION_BIBLE.md (§7 parallax shares, §8 environment).
