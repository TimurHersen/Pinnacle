# Greenvale's wall

One seamless 512x512 painting of broken granite in the style of Greenvale's summits (assets/themes/green/rock-low.png:
its ledges mossy; rock-high.png: the same picture with snow, used high up). Made 2026-12-08:
1. `grow-*`: a piece of the crag summit's rock in the middle of a blank canvas, the rest inpainted round it (25 gen).
   (`style512.png` was the first try with create_image_pro_from_style: it copied the mosaic layout, not used.)
2. `seam-*`: shifted by half, the edges' cross blanked and repainted so it tiles (25 gen).
3. `patch-*`: the pasted crag piece repainted, as it showed as a lighter block (10 gen) -> `final.png`.
4. `seam2-*`: one more shift-and-repaint of the cross (25 gen), then the large-scale light evened out (a wide blur of
   the brightness divided out) -> `even.png` = rock-high.png; its bright snow recoloured to moss -> rock-low.png.
The game lays it over the face (`tileCell` in js/scene/cliff.js), mossy below and snowy above a ragged line.

## The camps' plateau (assets/themes/green/ledge.png)
The camps are no longer a shelf stuck on the wall but a flat step in the mountain: the lower face rises to a level,
grassy top and the next face rises from its back. `plateau/`: the frame round Camp I (bg.png, wall.png), the outline
painted into it (paint.py: init.png, mask.png, 10 gen, seed 3 -> out3-0.png, comp3.png), cut out with the sky clear,
its bottom along a crack and its right end along another, so the wall carries on under it. It keeps the old ledge's
contract (right end 30 px into the upper face, its top the camp's ground), so tents and climbers stand where they did.
Camp II's snowy copy is made by the game (wintry in js/scene/art.js).

## Repair, 2026-12-11
`wrapfix-*`: the painting's top and bottom edges didn't meet over columns ~190-320 (a straight seam where the wall
repeats; found by the audit's frame captures). Shifted by half vertically, a wavy band over that stretch repainted
(10 gen), shifted back into `even.png`, and the moss copy remade.
