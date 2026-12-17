---
name: pinnacle-climber
description: How to make a new playable climber for Pinnacle, or fix one whose frames don't look like one person, with PixelLab - one approved reference picture drawn into every frame along a base climber's skeletons (art/tools/climber-skeleton.py), checked with art/tools/climber-check.py, then registered in the game. Use for any new character, reskin, or "this climber looks different in some frames".
---

# Making a climber (the one-reference way)

A climber is 18 animations, 140 frames (assets/climbers/<id>/<clip>/<i>.png, plus south.png, the front view). The
game's climbing geometry (where hands and boots land, the rope tie, the ledge pull-up) belongs to a **base**
climber: Birch (`lumberjack`) or Juniper (`woman`). A new climber reuses a base's poses and geometry and only looks
different.

## The rule that matters

**Every frame is drawn from ONE reference picture, posed by a skeleton. Never repaint frames from a text
description.** Text-based or repaint tools (edit_image / edit_animation with a description, transfer_outfit on the
climber's own frames) work a few frames per call, each call reads the text its own way, and each frame keeps what it
already had, so the character drifts: skin tone, stubble, hair length, face. Onyx went through ~300 wasted
generations of this (2026-11-20 to 11-30) before `animate_with_skeleton_v3` fixed him in one pass.

## Costs (ask the owner before spending; say the number; check `get_balance` first)

| Step | Tool | Generations |
|---|---|---|
| Reference picture (new character) | edit_image on one base frame, text + iterate with the owner | ~10 a try |
| Poses | estimate_skeleton, every base frame | 0.1 each, ~14 for 140 |
| Animations | animate_with_skeleton_v3, one call per clip | 3 (4-14 frames), 4 (15); ~55 for all 18 |
| Front view | edit_image in reference mode on the base's south.png | ~10 |

A whole climber: about 80-90 generations once the reference is approved.

## Steps

1. **Reference picture.** One side-view (facing right/east), transparent PNG at the base's frame scale, with
   everything the climber always has (hair, clothes, backpack, harness) and nothing a clip adds (no hammer, no
   bottle, no rope). For an existing climber, the owner picks their best frame. For a new one, repaint one plain base
   frame (e.g. `dangle/1` or `idle/0`) with edit_image and iterate until the owner approves it. **The approved picture
   is the character**; save it in `art/reference/<id>-ref.png`.
2. **Test first** (about 12 generations): three clips that are hard in different ways, e.g. `rest work drink`.
   ```
   python3 -I art/tools/climber-skeleton.py --char <id> --base lumberjack --ref art/reference/<id>-ref.png \
     --out /tmp/climber-<id> --look "a young man with fair light skin, short pitch-black mod-cut hair and a clean-shaven face, a navy track jacket with white stripes down the sleeves, light blue jeans, brown hiking boots, an olive backpack with a rolled blue sleeping mat on top, a climbing harness with silver carabiners" rest work drink
   python3 -I art/tools/climber-check.py --base lumberjack --new /tmp/climber-<id> --ref art/reference/<id>-ref.png
   ```
   Show the owner `faces.png` (zoomed heads) at full size. Go on only when every face is the reference's.
3. **All clips**: run the same command without clip names (runs one clip at a time, skips finished ones, can run in
   the background). Then `climber-check.py` again and look at `faces.png` and `bodies.png`.
4. **Front view**: edit_image with `image_urls` = the base's `south.png`, `reference_image_url` = the reference on a
   96 px canvas, a description of the look ("exactly the young man in the reference picture: the same skin, hair,
   clean-shaven..."). Check it beside the reference; it feeds the climber select, portraits and the avatar.
5. **Into the game**: copy `<out>/<clip>-<i>.png` to `assets/climbers/<id>/<clip>/<i>.png`, south.png likewise;
   avatar = `south.png` cropped `(38,7,58,27)` to `assets/avatars/<id>.png`.
5b. **Camp moves**: a climber also needs `kneel` and `raise` (6 frames each, 128 px) for pitching the tent:
   `art/tools/camp-poses.py` (add the climber's look and base to its LOOK/BASE), about 6 generations.
6. **Register** (new climbers only): `CHARS` in `js/ui/climber-select.js` gets `{id,name,base,desc:tt("...")}` (the base's
   CLIMB_GEO/MANTLE_SK/TIE_GEO are copied from it in js/scene/climber-art.js); add the id to `AVATARS`; put the description's
   Turkish in `js/lang/tr.js` (names stay English). Raise `window.AV` and the boot image's `?art=` in index.html.
7. **Play-test**: `CHARS=<id>,redcat PORT=8131 node tools/qa/play.js 3 phone 0 14` (and once with the base pair on
   the same seed for comparison). Same flags as the base = fine; see the pinnacle-qa skill for the harmless ones.
7b. **Clothing** (summit prizes): any new or redrawn climber frame needs the clothing layers rebuilt with
   `art/tools/clothes.py` (it matches every game frame to PixelLab's stored animation frames); tell the session
   that owns clothing, or run it.
8. Commit per the pinnacle-release skill; worklog entry.

## A climber of another build (the small chibi climbers, 2026-12-17)

The redesign's climbers are small and chibi (big head, short limbs); the small Onyx was the first. Drawn on the
base's skeletons as they are, such a climber comes out stretched to the base's build, so:
- **`--retarget`** on climber-skeleton.py refits every base skeleton to the reference's bone lengths
  (art/tools/retarget.py: each bone keeps the base's direction, takes the reference's length; the hips are scaled
  about the base's ground point by the leg ratio, so standing boots stay on the ground line). Check the refitted
  skeletons as stick figures before drawing (they are written to `<out>/kp/<clip>.retargeted.json`).
- The front view can come from `rotate_image` on the approved reference (1 generation, 8 directions; index 7 of a
  south-east start is south), placed on a 96 px canvas with the boots at row 90.
- He has **his own measurements** in `js/scene/climber-geo.js` (a base's are shared only by a climber without its
  own): `TIE_GEO` from art/tools/ties.py with his own hand-marked ANCHORS; `CLIMB_GEO` with `wall` (the knee line:
  the rightmost pixel in the rows 55-80% down each climb frame), `pelv` (the rope tie's row in a climb frame) and
  `boot` (the boots' row); `MANTLE_SK` (sole = each pull-up frame's lowest row + 1, step = sole - 1, foot = middle of
  its lowest 4 rows, off from the still climb frame).
- His clothing layers (summit prizes) need the clothes redone for his build; until then he has none in
  assets/clothes/index.json (the game then simply draws no piece on him).
- The avatar is cut 32x32 around the head (a chibi head is wider than the old 20 px crop); it is shown scaled.
- In-betweens (inbetween.py) for a chibi often overshoot (big overhead reaches); inbetween-install.py holds those
  pairs, which then play the clip's own frames. Retry held pairs with `--seed N --only who/clip/k,...` into a fresh
  folder. A held clip still gets its `<clip>x/` folder of copies (the loader asks for every file; copies play as
  the clip alone, missing files would 404). Look at what is installed, not only at the judge's verdict: it passed
  white speech-bubble blobs over a cheer because the keys have a few white pixels (a quick check: count pixels with
  every channel over 225 in each in-between).
- **Clothing** for a small climber: a head or face piece is drawn once by PixelLab on the standing frame
  (`inpaint_image_pro_flash` over the head of idle/0, 5 generations; keep it in art/clothes/small/<item>_<who>.png)
  and placed on every frame with `python3 -I art/tools/clothes-small.py <who> <item> <that picture> --sheet out.png`,
  which needs the climber's skeleton estimates (`art/tools/clothes-skel.py <who>`, 0.1 generation a frame). Body
  pieces (shoes, waist, back, tops) have no such tool yet.
  The wardrobe shows the climber's front view (south.png): its pieces come from `python3 -I art/tools/clothes-front.py
  --sheet out.png` (hats moved from the side layers, earmuffs and glasses drawn; a new climber needs its head, ears and
  eyes in that file's FRONT, and a new piece its name in FRONT_PIECES in js/ui/wardrobe-panel.js).
- **Ember's Ash** comes with the frames: after redrawing them run `python3 art/tools/ash.py` (needs scipy) so
  assets/climbers/redcat/ash.json follows her, then check her swipe (js/scene/ash.js places ash-reach.png by her head
  on every frame) and her pet pieces.

## Pitfalls

- **Never describe the rope** (belay, yank): the game draws it; a described one is drawn in the hands and doubles it.
  Clip props come from the description (`--work`, `--drink` defaults: hammer and piton, water bottle).
- The description is what the climber LOOKS like (a noun phrase); the motion comes from the skeletons.
- `get_image` returns only the first 4 frames inline; px.py downloads the rest from
  `https://api.pixellab.ai/mcp/images/<job>/download?index=N`. A clip with fewer frames than its base means a
  download failed: rerun.
- At most 15 frames a call; clips are 4-12 now.
- The reference is centred on a canvas the clip's size (96/120/128) with its own skeleton (cached per size).
- Expected check output: walk frames touch the bottom edge by 1 px (as Birch's do); kneeling `work` frames sit a
  few px left (placed by the feet). Anything else on the edge, or a shift on `climb`/`mantle`, is real.
- Look at faces zoomed (`faces.png`), not small figures: drift shows in the face and is invisible at sprite size.

## Files

`art/tools/climber-skeleton.py` (the run), `art/tools/climber-check.py` (the check), `art/tools/px.py` (PixelLab MCP
client: `call`, `skeleton`, `images`, `durl`; the key comes from the network proxy, never in files),
`art/reference/` (approved references).

Animation quality (frame counts, timing, placement, checks): follow the `pinnacle-animation-standard` skill and ANIMATION_BIBLE.md; check new frames with `python3 tools/anim/frames.py <frames> --loop --ground --ref assets/climbers/<base>/<clip>`.
