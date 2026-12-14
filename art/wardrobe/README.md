# The wardrobe's art: the Cozy Basecamp

The wardrobe is a log cabin (the owner's design, 2026-12-13, from their reference picture). Its pictures, made with
PixelLab through `art/tools/px.py` (the proxy adds the key):

| file | what | how |
|---|---|---|
| `assets/wardrobe/cabin.png` (458x256) | the cabin: a window onto the peaks with an empty rug in front, gear shelves, lanterns, crates | `create_image_pro`, 458x256 (16:9, 15 generations, one candidate), `no_background: false`, with the owner's reference picture (its scene part, scaled to 458 wide) as a reference image: "the composition, warm lantern light, palette and level of detail of this cozy cabin interior; ignore the character and the signboard". Source kept as `art/wardrobe/cabin-src.png`. |
| `assets/wardrobe/sign.png` (116x48) | the blank hanging signboard the word WARDROBE is set on | `create_image_pro`, 176x48, transparent, the cabin as style image (palette, outline, shading); cropped to what it shows |
| `assets/wardrobe/floor.png` (458x20) | the cabin's floorboards, carried on below the painting where it is raised | rows 236-255 of `cabin.png` |

The cabin's prompt: "Cozy pixel-art interior of a rustic wooden mountain cabin seen from the side, warm evening
lantern light. On the left half: a large open wooden-framed window showing snowy purple and blue mountain peaks and pine
trees outside; in front of it an EMPTY plank floor with a small red woven rug, no people, no animals. Right of the
window: wooden wall shelves with climbing gear: wool hats, a backpack, coiled orange rope, carabiners, jackets hanging on
pegs, a row of leather boots on the lowest shelf. The right third of the picture is a plain log wall with one wall
lantern. Two hanging oil lanterns glowing warm yellow, log walls, plank floor, heavy ceiling beams, a wooden crate and a
small potted plant in a corner. No text, no signs, no characters."

The gear painted on the shelves is scenery, not the player's pieces: those are the board's tiles, from
`js/data/wardrobe.js`.

## If the cabin is repainted

`CABIN` at the top of `js/ui/wardrobe-panel.js` holds its measures in the painting's pixels: `foot` (the middle of the
rug and the floor line the climber's feet stand on) and `lamps` (each lantern's middle and the radius of its glow).
The climber is drawn at `SIZE` (2) painting pixels per sprite pixel.
Measure them on the new picture, raise `window.AV` and the boot image's `?art=`, and look with
`node tools/qa/beforeafter.js qa-ba/now wdphone,wddesk`.
