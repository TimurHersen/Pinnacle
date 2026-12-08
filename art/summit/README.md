# Summits

Each summit is a painting of a mountain's top (`assets/summits/<name>.png`, the rock the climbers stand on) and its
monuments (`<name>-deco.png`, drawn behind the climbers). `SUMMITS` and `SUMMIT_OF` in `js/scene/summit.js` say where
each sits and which mountain has it. Now: `gate` (old stone gate) and `crag` (beacon crag) on Greenvale.

## Making one (about 25 PixelLab generations)

1. **The frame.** A 640x560 picture of the game's own backdrop (`build/bg.png`) and wall round the top, made in the
   game (`drawValley` and `chunk()` drawn onto a canvas; the face's x in every row is saved in `build/frame.json`).
   The climbing face is at x~296, the top of the climb (TOPY) at y=250.
2. **The outline** (`build/outlines.py`): the rock as polygons (its left side exactly on the climbing face, a platform
   about at y=250, wide enough for two) and the monuments as rough shapes in flat colours. Leave out the flag: the
   game plants the team's own flag (`flag` in `SUMMITS`).
3. **Paint it** (`build/paint.py`): `inpaint_image` on the 340x340 crop at (280, 80), 15 generations.
4. **Mend it** (`build/fix.py`): a second inpaint (340x190, 10 generations) over the seam into the wall and any part
   of the face that isn't on the climbing line.
5. **Split it**: `python3 art/tools/summit-layers.py art/summit/build <name>` writes `<name>.png` (the rock) and
   `<name>-deco-layer.png` (the monuments); copy them to `assets/summits/<name>.png` and `<name>-deco.png`.
6. **Place it** in `SUMMITS` (rest spots, flag, drop, fires, in the painting's pixels) and give mountains it in
   `SUMMIT_OF`. Check it with `tools/qa/prize.js` and a climb of the last pitch.

The painting matches Greenvale's granite. Another map's rock needs its own frame (its own wall and backdrop).
