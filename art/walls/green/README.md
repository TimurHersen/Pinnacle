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
