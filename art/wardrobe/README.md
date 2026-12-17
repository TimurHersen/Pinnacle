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

## The cabin as the owner's reference (2026-12-17, the exact pass)

The wardrobe now uses `assets/wardrobe/cabin-ref.png` (599x401): the owner's reference wardrobe itself
(`docs/redesign/references/00`, crop 655,5 to 1262,418, then trimmed 3,4 to 602,405 to drop the screen's rounded
frame), with its climber and its buttons painted out. How: the crop scaled to 376x256, a mask of the UI rectangles and
the climber (WARDROBE 176,0-430,48; name 26,33-214,86; climber 92,82-232,346; board 294,46-600,342; card
32,337-316,413; EQUIP 423,340-607,413, in the crop's pixels, grown 2 px), then `inpaint_image_pro_flash` in two halves
(184x256 and 192x256, 9 generations each, seed 3) with the whole scaled room as `context_image` and the prompt "pixel art
interior of a warm wooden log cabin lit by hanging lanterns: plank walls with a framed map, wooden floor with a red
patterned rug, shelves and crates; continue the room seamlessly, empty room, no person, no text, no buttons, no UI". The
result, upscaled, fills only the mask (grown 3 px, blurred 2.5 px); everywhere else the reference's own pixels stay.
The right half drew a room of its own, which is hidden under the board; the strip between the card and EQUIP was
redrawn with the floor just right of it. `cabin-ref-floor.png` is its bottom 20 rows. The old `cabin.png`, `sign.png`
and `floor.png` stay in the repository, unused.

The board's materials (plaque, panel, tabs, red button, tiles) are cut from the owner's component sheet
(`docs/redesign/references/01`) by `art/tools/refslice.py` into `assets/ui/ref/`.

## If the cabin is repainted

`CABIN` at the top of `js/ui/wardrobe-panel.js` holds its measures in the painting's pixels: `foot` (the middle of the
rug and the floor line the climber's feet stand on) and `under` (the floor just under the rug, the phone room's foot) and `lamps` (each lantern's middle and the radius of its glow).
The climber is drawn at `SIZE` (3 on cabin-ref.png) painting pixels per sprite pixel.
Measure them on the new picture, raise `window.AV` and the boot image's `?art=`, and look with
`node tools/qa/beforeafter.js qa-ba/now wdphone,wddesk`.
