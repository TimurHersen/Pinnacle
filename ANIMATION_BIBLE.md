# Pinnacle animation bible

One animation language for the whole game: the climbers, the rope, the camera, the valley, the birds, the gift box,
the weather, the effects and the cards. Everything that moves in Pinnacle follows this document, and every new
animated thing is made and checked by it. The project skill `pinnacle-animation-standard` (.claude/skills) is how an
agent applies it; this file is the reference it points to. Written 2026-12-14 from an audit of the game as it is
(section 12); the numbers below are the game's real values, with the file each one lives in.

Contents: 1 principles · 2 the clock and tempo · 3 pixel art · 4 characters · 5 the rope · 6 the camera ·
7 parallax and depth · 8 the environment · 9 effects and rewards · 10 UI motion · 11 making a new animated asset ·
12 quality control · 13 the 2026-12-14 audit · 14 the character and object redesign

---

## 1. Principles

These hold for every animated thing. Frame counts and speeds may differ between things; the quality may not.

**The first priority is the characters and objects themselves**: how many distinct poses a climber, a bird or the
box goes through, and how close each pose is to the next. A smooth camera or parallax never makes up for a figure
that jumps between a few poses. Fix the drawn motion first (section 4, "Pose density"), then everything around it.

1. **Fluid.** Movement reads as continuous. Enough real poses (never duplicated frames) for the motion, and
   positions computed every frame from time (eased), never stepped by timers.
2. **Anticipation.** An important move is prepared: the climber gathers into the grip before a reach (`gatherT`), a
   swing reaches the rock before the grab, the dove slows and hovers before lowering the box.
3. **Follow-through and settle.** Nothing stops dead: the box squashes, hops and settles; a climb ends on the grip of
   the half it was in (`Rig.settle`); the jolt springs back; a banner lifts away.
4. **Weight and momentum.** Falls accelerate (450 px/s²), the rope stretches and holds, a carried box swings and leans
   with the flight, things ease in and out (`smooth`, springs), never linear starts and stops for bodies.
5. **Consistent timing.** Related things share a tempo (section 2). A clip's frame rate matches the movement it
   draws (a walk's frame rate follows its speed so the boots stay planted).
6. **Natural transitions.** A clip starts on its first frame when its action starts (`Rig.clipF`); a change of clip
   keeps the boots (standing) or the body's middle where they were and eases the rest over `BLEND_S` (0.24 s); the
   camera never jumps; screen cuts are only for real cuts (a new scene).
7. **Purposeful.** Motion has a reason (a decision in WORKLOG.md). No effect only to look busy; ambient motion is
   quiet and stops under `prefers-reduced-motion` (`RM.matches` in js/scene/state.js).
8. **One pixel universe.** Every sprite is hard-edged pixel art at the same pixel density, with a dark outline and
   the same light (from the upper left), drawn at whole-pixel positions (`R0`). Nothing is scaled by a fraction.

---

## 2. The clock and tempo

- One clock: `FX.time` (seconds), advanced in `frame()` (js/scene/paint.js). Drawing and sounds read the same clock.
- Everything shared between the two players' screens is a function of server time from a moment both know (the
  prize's `t0`, the round's start), never of local timers, so both screens show the same moment.
- Positions are whole pixels on screen (`R0`); the camera keeps the followed climber's sub-pixel (`FX.sub`) so they
  don't flicker.

Tempo bands (frames per second of a sprite clip; pick the band, then the exact value from the motion):

| Band | fps | Used by |
|---|---|---|
| breath | 4-5 | idle (4 frames @ 4), belay (6 @ 5), kneel (6 @ 5) |
| work | 6-8 | work/mallet (6 @ 7), raise (6 @ 7, once), dangle (9 @ 7), small sky birds (4 @ 7), pennants (4 @ 6) |
| locomotion | from speed | walk: fps = speed ÷ 6 px (9 @ 54 px/s); climbing: frame from the body's height, not the clock |
| lively | 10-12 | cheer (8 @ 12), tumble (8 @ 10), fall flail (11), dove wing beat (8 @ 12; ×1.5 hovering, ×1.25 leaving), eagle (8 @ 11) |
| one-shots | by duration | rest/yes shake-out 9 frames in `REST_MS` 1700; look/drink 9 in `STAND_MS` 2000; land 5 in `LAND_MS` 900; slump 9 in `SLUMP_MS` 1500 |

Durations that set the game's pace: a climbing move `HOLD_MS` 533 ms per hold; clip blend `BLEND_S` 0.24 s; a
poof 0.5 s; the summit banner 4.6 s; the delivery 7.3 s (section 9); UI `--t-base` 240 ms, `--t-panel` 320 ms.

---

## 3. Pixel art

**Density.** One sprite pixel = one world pixel (sprites are drawn 1:1, js/scene/rig-draw.js `blit`). A climber is
about 80 px tall standing (idle canvas 96×96), birds about 37 px tall on a 64×64 canvas, the gift box 28×28, items and
icons 32×32. A new thing is sized against these, never scaled to fit.

**Canvas.** One canvas size per clip; clips of a character may differ (96, 116, 120, 128: the climbing and falling
clips need room) because the game places each frame by the figure in it (`figOf`, `clipX`), not by the canvas. Leave
a few transparent pixels round the figure; nothing touches the edge.

**Look.** Hard edges (no semi-transparent pixels), a dark outline (black or the darkest shade of the palette, 1 px),
light from the upper left, 2-4 shades per material, the game's palettes (the climbers' kit colours, the granite greys,
the moss greens, the gold of rewards #ffcf33 / #ffd770 / #b5741c). At most a few dozen colours a sprite.

**Frames.** Every frame a real pose. No duplicated frames (a hold is timing, not a copied frame). A loop's last frame
leads into its first like any other step and is never a copy of it. The figure's ground contact (boots) stays within
1 px across a standing clip; its body doesn't wander unless it moves.

**Files.** `assets/<kind>/<name>/<clip>/<i>.png` for clips (climbers: `assets/climbers/<who>/<clip>/0..n-1.png`;
birds: `assets/birds/<name>/0..n-1.png`), single sprites `assets/<kind>/<name>.png`. Sources and approved references
in `art/<kind>/` (`art/birds/<name>-ref.png`, `art/prize/…-src.png`). A new asset raises `window.AV` and the boot
image's `?art=` in index.html.

---

## 4. Characters

**States and clips** (climber-art.js `CLIP_N`, rig-draw.js `artFrame`): climb (12, two halves of 6: one hand reaching,
pulling, the feet stepping up), idle (4), walk (6), cheer (8), belay (6), work (6), kneel (6), raise (6), fall (6) with
dangle (9) and tumble (8), rest and yes (9 each, shake-out and fist on the wall), mantle (9, over a ledge), look,
drink, land, sit, slump. Add a state only when the game has a moment that needs it.

**Pose density.** A step from one frame to the next may move a limb a little, never teleport it. Measure it: the
share of the figure's pixels that change between neighbouring frames (section 14 has the numbers and the script).
The working limits for a character: a hand or foot moves at most about 6 px per frame; the silhouette changes by at
most about 20% of its area per frame for a looping clip that is on screen for long (climb, walk, cheer, the bird's
wing beat). A clip that breaks that gets more poses, not a different frame rate: playing a few poses slower or
faster only changes how long each jump is held.

**In-betweens.** More poses are made by drawing in-betweens between the existing keyframes, never by duplicating,
blending or warping them. The keys stay exactly as drawn (the look of the characters doesn't change), and the game
plays key, in-between, in-between, in-between, key:
- `python3 art/tools/inbetween.py <out> <climbers> <clips>` asks PixelLab for three in-betweens per neighbouring pair
  (`animate_image`, the two keys pinned as first and last frame, `frame_count` 4, the motion described per clip);
- look at every pair on a contact sheet; reject a clip where the model invents things (breath puffs, symbols, an
  object in a hand, a different pose: this happened to every idle) or flips a motion (it did on the dove's
  downstroke), and redraw those pairs with another seed and a stricter action text, or leave that step without
  in-betweens;
- `python3 art/tools/inbetween-install.py <out> <climbers> <clips> --sheet <png>` installs them as
  `assets/climbers/<who>/<clip>x/<k*3+j-1>.png`: cut to the clip's canvas, hard alpha, and *steadied* (the model
  redraws the whole figure for each in-between, so fine detail like plaid would shimmer; where both keys agree the
  key's pixel is kept, near-key pixels become the key's, the rest snap to the keys' palette), with clothing layers
  for every in-between shifted from the nearer key by how far its body part moved;
- js/scene/inbetween.js plays them: `USE` lists the clips that have them, `artAt` / `climbX` pick the art, the frame
  rate is multiplied so a cycle keeps its length (the walk's planted feet still follow its speed), and the original
  frame indices are kept for everything keyed to them (rope ties, sounds, clothing of the keys). A climber whose
  in-betweens fail to load plays the keys alone.
- The climbing cycle follows the body's height, so its in-betweens follow it too: `climbPhase(y, still, m)` returns
  the key `f`, the in-between `s` and an eased rise (0,0,0,0,0,0,0,3,6,9,12,12 px over a half), and `climbAt`
  interpolates the wall contact between the two keys.

Objects get the same treatment: the dove's 8 drawn wing positions (kept in art/birds/dove-keys) became 27 frames,
three in-betweens on each slow step and one or none at the bottom of the stroke, where a wing snaps through.

**Placement.** The game places a figure so a change of clip doesn't move it: standing clips by their boots
(`footKind`, `clipX`), climbing frames by their contact with the wall (`climbAt`, `contactOf`), others by the body's
middle; what's left of a gap eases over `BLEND_S`. A new clip must be drawn so its boots (or its grip) are where the
character's other clips have them.

**On the wall.** The climbing frame follows the body's height (`climbPhase`): moving up runs the cycle, stopping
finishes the half under way (`settle`) and holds the grip. So the hands and feet stay on the rock. Never move a
climber on the wall sideways by more than a few pixels without a pose that explains it (a swing on the rope, a
traverse clip); the frame cannot change on a purely sideways move.

**Locomotion.** A cycle's frame rate is its speed divided by the ground it covers per frame (walk: 6 px), so planted
feet stay planted (`Rig.walkTo` sets `walkFps`). A new walk, run or crawl measures its stride the same way.

**Starts.** An action clip starts on frame 0 when the action starts (`Rig.clipF(key, fps, n, t)`); only the idle
breath runs on the shared clock with a per-climber phase (`ph`), so the two never breathe in step.

**Two climbers.** Each has its own phase, its own clip starts, and moves on its own schedule; their shared moments
(a cheer, a jolt through the rope) come a beat apart, not mirrored.

**Weight.** A jolt snaps the body down and springs back over 0.35 s (`draw`, `joltA`); a fall accelerates; a landing
squashes into the land clip; a caught fall swings on the rope and comes to the rock before the reach back.

---

## 5. The rope

A quiet, state-driven cord (WORKLOG decision): 1 px core and 1 px shade in the kit colour, no outline, its slack set
by the gap between the climbers (a loose loop level, straight at `MAX_GAP` pitches), still unless something happens.
Verlet-simulated between the climbers' tie points and the clipped hooks (js/scene/rope.js, paint.js `ropeStep`);
the knot follows the harness in every pose. The rope jerk stays strong (WORKLOG decision): polish around it, never
soften it.

---

## 6. The camera

- Followed with critically damped springs (camera.js `damp`): across 2.8, up and down 4, the open area 6 (split
  panes 3 and 5). A dead zone of 6% of the view's height holds it still while a climber moves within it.
- Zoom changes by whole steps of pixel scale (crisp pixels); the change is eased by a CSS scale of the canvas over
  `ZOOM_EASE` 0.55 s from the point being kept, so it reads as a smooth zoom. Zooms in only after 1.2 s of calm.
- Keeping both climbers (or this player's own) in view may carry the camera, but never faster than `CARRY`
  (1100 px/s): no frame-to-frame jumps. Only a real cut (a new scene, > 900 px away) resets it at once.
- Shake only for impacts that deserve it (the rope jerk 1.8, a hard landing 0.5), decaying, mostly vertical, none
  with reduced motion.

---

## 7. Parallax and depth

Each layer moves by its share of the camera's movement, the same idea across and up and down:

| Layer | Across | Up/down | Where |
|---|---|---|---|
| sky colour | 0 | 0 | art.js `drawValley` |
| clouds | 0.35 + their own drift (1.2-2.7 px/s) | 0.08 | paint.js |
| valley painting | 0.25 | its height over the whole climb (≈0.1) | art.js `drawValley`, `valleyY` |
| sky birds | screen space, crossing | – | paint.js |
| wall, camps, summit, climbers, rope, the plants in front | 1 | 1 | paint.js |

`PAR` and `parX` (js/scene/art.js) hold the shares; a new layer takes a share between its neighbours' by its distance.
Nothing between the wall and the viewer moves at more than 1.

---

## 8. The environment

Ambient motion is slow, small and in the background: clouds drift a couple of pixels a second, sky birds cross on a
4-frame beat, spindrift on snowy heights, the storm's rain streaks, the night's dark and stars, the camp fire. None of
it near the climbers' faces or the card. The rugged wall's plants are still (they're rock dressing, not wind
effects). Weather is an event (a storm, a calm spell) with a start and an end, never a constant shimmer. Everything
ambient stops with reduced motion. Particles are capped at 300 (`FX.parts`).

---

## 9. Effects and rewards

- Effects are short and land on something: a poof (0.5 s) where a boot or box meets the snow, pebbles off the rock in
  a jerk, chalk dust off the hands, sparks round a climber going up, sparkles (four-point gold stars) round a reward.
- Reward gold: #ffcf33 with #fff6c8 highlights; rays as a slowly turning conic of gold behind the thing rewarded.
- The prize delivery (js/scene/delivery-flight.js), seconds from the prize's start: arrival 0-2.4 (curved, easing
  out, wings beating), hover to 3.2 (beating ×1.5, bobbing), lowering to 4.4 (the box's swing dying), touch 4.4 (poof,
  squash, hop, settle, gold rays, sparkles ~3 s), let go 4.65, climb away to 7.3; untying opens at 4.9.
- The summit banner (js/scene/banner.js): drops in 0.6 s with an overshoot, the star pops at 0.35 s, rays turn, holds,
  lifts away at 4.05 s.
- The answer ribbon (js/ui/climb-feedback.js): drops in, holds, lifts away over 2.3 s.

---

## 10. UI motion

Cards and banners move with the game's pixel feel: whole-pixel steps where a sprite is involved (`steps()` in CSS),
eased entrances (`--ease-out`), small overshoot for a pop (`--ease-pop`), 240 ms (`--t-base`) and 320 ms
(`--t-panel`) for most changes (css/kit-tokens.css). Nothing UI moves while idle except a deliberate attention cue (the
gear row's nudge before first use, the waiting card's glow). `prefers-reduced-motion` turns UI animation off.

A window (sheet, card, full screen) rises over 240 ms but is **solid within its first ~90 ms** (`--t-tap`; the `m-card`
keyframes reach full opacity at 35%), and a veil holding a window fades in as fast: a window that stays half
see-through for its whole entrance shows the screen behind it through its paper (the owner, 2026-12-19). Leaving may
fade over its 180 ms (`--t-close`): what shows through then is what comes back. Every picture a window is drawn with
is loaded behind the loading screen (js/ui/ui-art.js), so no window appears without its paper the first time.

---

## 11. Making a new animated asset

Before starting:
1. **Look at the game** where it will appear (tools/qa: `capture.js`, `play.js`, a recording), at both sizes.
2. **Look at a comparable existing asset** (a new bird: the dove and the eagle; a new climber: an existing one's
   clips; an effect: the poof and the sparkles) and note its canvas, figure height, palette, outline and fps.
3. **Read this file** and pick the states, the tempo band and the frame count (enough poses for the motion; most
   loops 4-8, a full climbing cycle 12).

Making it with PixelLab (art/tools/px.py; the proxy adds the key):
4. A reference picture first: `create_image_pro` at the final size, with the comparable asset as the style image
   (`style_copy`: outline, detail, shading) and any reference picture the owner gave as a labelled reference image.
   Pick from the candidates on a contact sheet; keep the pick in `art/<kind>/` as the reference.
5. Animate from it: `animate_image` with the reference as both first and last frame for a loop (so it closes),
   describing the motion, not the look; 8 frames for a cycle. Then measure the pose density (section 4) and add
   in-betweens between the keys where a step is too big (`art/tools/inbetween.py`). For a character, the pinnacle-climber skill's skeleton
   method keeps every frame the same person. Drop the repeated last frame; never pad with duplicates.
6. `python3 tools/anim/frames.py <frames> --loop [--ground] --ref <comparable>`: fix every FAIL, look at every WARN.
7. Register it: its frame count and fps (by section 2), its anchor points per frame (where it is held or stands:
   e.g. `BIRDS[name].feet`), its placement; motion as a function of time with easing.
8. **Test in the game**: watch it with the things around it (tools/qa `play.js` frame monitor, `capture.js` contact
   sheets, a short recording at phone and desktop size), and against section 12.

---

## 12. Quality control (every animation, before it is done)

- [ ] **Fluid**: no jump in the frame monitor (`play.js` jump / tie jump / camera jump flags) that isn't on the
      known-harmless list; positions eased; enough real poses.
- [ ] **Frames**: `tools/anim/frames.py` clean: one canvas size, hard edges, no duplicates, the loop seam like a step,
      ground contact steady.
- [ ] **Timing**: fps in its tempo band; a moving thing's frame rate matches its speed; both players' screens agree
      (shared timing from a shared moment).
- [ ] **Transitions**: starts on its first frame; no pop on entering or leaving; placement keeps boots / grip / middle.
- [ ] **Coherence**: the same density, outline, light and palette as its neighbours; right parallax share; doesn't
      cover the climbers or the card more than its moment needs.
- [ ] **Purpose**: it has a reason; ambient motion is quiet; reduced motion turns it off or holds a still frame.
- [ ] **Performance**: no per-frame allocation in hot paths, particles under the cap, art cached (chunks, `mk`).
- [ ] **Recorded**: a WORKLOG entry with what was made, the PixelLab ids/sources in art/, and this file updated if it
      set a new rule or number.

---

## 13. The 2026-12-14 audit

Measured with tools/qa (`play.js` monitor over four seeded playthroughs, phone and desktop; `capture.js` contact
sheets of climbing and falls; frame-by-frame camera logs) and the sprite sets themselves.

What was already right: the climbing cycle is driven by the body's height (no foot sliding on the wall); clip
changes keep the boots or the middle and ease the rest; camera springs and an eased zoom; the climbers' assets share
one density, outline and palette family; the summit delivery and the banner are time-based and shared.

Found and fixed:
1. **Walk foot-sliding.** The walk clip played at 13 fps while the body moved 46 px/s; its frames carry the body
   about 6 px each, so the feet slid forward under it (≈1.7×). Now `WALK` 54 px/s at 9 fps, and any slower walk
   plays the clip in proportion (`walkFps`). (js/scene/moves.js, rig.js, rig-draw.js, rig-update.js)
2. **Clips starting mid-cycle.** Walk, work, belay and cheer took their frame from the shared clock, so each began at
   a random point of its cycle. They now start on frame 0 when they begin (`Rig.clipF`), and the footstep and mallet
   sounds count the same frames.
3. **The reach back after a fall.** A climber caught after falling past a camp hangs by the face of the stage they
   fell from, and the holds of the stage below are on a face about 125 px along, so the reach back is a real
   traverse; it was done in 0.32 s in a frozen climbing frame (the frames follow height only), 8-16 jump flags a
   time. Now a mostly-sideways move on the wall shows the climber hanging on the rope and swinging across (the
   dangle frames), a long traverse takes up to 1.4 s instead of 0.9, and where the swing is toward the rock the reach
   waits for it to arrive (up to 1.2 s). (js/scene/rig-draw.js, moves.js)
4. **Camera jumps while carrying.** Keeping both climbers (or this player's own) in view moved the camera at once,
   50-110 px in a frame during falls. Now at most `CARRY` 1100 px/s. (js/scene/camera.js)
5. **Parallax across.** The valley painting slid across as far as the wall (no depth) while the clouds didn't move
   across at all. Now valley 0.25, clouds 0.35, matching the depth they already had up and down. (js/scene/art.js,
   paint.js)

Measured after the fixes (the same four seeded play.js runs, phone and desktop): jump flags on the wall 16 → 0;
the largest camera move in a frame 110 → 55 px (now the speed limit over the slow frames of a headless browser);
all flags other than "off screen" 130 → 102, the rest being the known camp transitions below; no errors.

Known and left (with the reason):
- Kneel / work / raise at camp are placed by the body's middle (they have no standing boots), so the monitor flags
  20-28 px middle shifts as a climber kneels or rises; on screen the body crouches and the blend eases it. A smoother
  kneel would need new in-between frames for every climber (PixelLab, the pinnacle-climber skill's skeleton method).
- The camp tie jumps on `cheer -> cheer` (turning round) and `idle -> climb` (the knot moves with the pose).
- The rope jerk's snap is deliberately strong (WORKLOG decision).
- Zoom steps are whole pixel scales eased by a CSS scale; a frame of the canvas is redrawn at the new scale under
  the easing, which is the price of crisp pixels.

---

## 14. The character and object redesign (2026-12-14, second pass)

The owner's brief: the camera and parallax pass (section 13) was not the main problem; the characters and objects
themselves jumped between too few poses. This pass measured every drawn clip and added real poses where the steps
were too big.

**How a clip is measured.** For each step from one frame to the next, how far the figure's outline moves: every
outline pixel's distance to the nearest outline pixel of the next frame, both ways, and the 95th percentile of those
(the limb that moves most). The PixelLab redraw noise floor is about 2 px; a smooth loop on screen for long should
average under about 4 px a step. The script is the `step()` of art/tools/inbetween-install.py (the same numbers are
quoted below).

**Audit (Birch's frames; the other climbers are drawn along the same skeletons and measure within about 1 px):**

| clip | frames | step, mean / max (px) | what was done |
|---|---|---|---|
| climb (loop, on screen most of the game) | 12 | 3.9 / 5.4 | 36 in-betweens per climber, all played: 48 poses |
| walk (loop, camps and summit) | 6 | 7.1 / 9.9 | 18 drawn; the middle one played: 12 poses |
| cheer (loop, summit and camp wins) | 8 | 4.3 / 9.3 | 24 drawn; the middle one played where the pair passed the checks |
| mantle (once, over every camp ledge) | 9 | 6.7 / 11.4 | 24 drawn (8 pairs, not looping), all played where they passed |
| idle (breath) | 4 | 1.6 / 2.0 | drawn and rejected: the model added breath puffs, symbols and other poses |
| fall | 6 | 9.2 / 16.0 | left: a fall is fast, and the body's own motion carries it |
| look / raise / sit | 9 / 6 / 9 | 7.0 / 6.6 / 5.8 | next candidates (one-off camp moments) |
| work / yank / drink / slump / land | 6-9 | 4.0-5.3 | left for now |
| belay / kneel / rest / yes / dangle / tumble | 6-9 | 1.9-4.0 | dense enough |
| white dove wing beat | 8 → 27 | 8.7 → 3.8 | three in-betweens on the slow steps, one or none at the snap of the downstroke |
| gift box while carried | (code) | | a real pendulum hanging from the talons (`swing()`), damped harder while lowered |
| dove's body | (code) | | pitches with its flight (`birdPitch`): nose down diving in, up as it brakes and hovers |

**What the in-betweens changed (outline step, mean / worst limb, px; four climbers):**
- climb: 1.0 / 3.9-4.4 → 0.9 / 2.6-3.0, four times the poses; the climb's rise now eases through the half
  (0,0,0,0,0,0,0,3,6,9,12,12 px) instead of stepping 6 px at a time;
- walk: 1.7-2.0 / 6.4-7.0 → (middle in-between) 4.9-5.8 worst limb; all three were drawn but wander (the legs go
  out and back between two keys), so only the middle one is played;
- dove: 2.8 / 8.7 → 1.5 / 3.8.

**What can go wrong with drawn in-betweens, and the guard for each** (all in art/tools/inbetween-install.py):
- *the whole figure 1-2 px off* (every pair had it): `align()` slides each in-between onto the body parts its two
  keys share;
- *fine detail shimmering* (plaid, straps redrawn each time): `steady()`;
- *things drawn beside the figure* (a white dust streak under every mantle step): `clean()` cuts off any patch that
  doesn't touch where the keys are;
- *invented things on the figure* (a white face on Ember's cheer, breath puffs on every idle): rejected by colour,
  more than 3% of the pixels foreign to both keys;
- *poses that wander or flip* (the dove's downstroke drew a full upstroke; walk legs going out and back): rejected by
  path, the outline's path through the played in-betweens more than 4 px longer than the step between the keys;
- a rejected pair holds its first key, which is exactly how the clip played before; a held pair is redrawn with
  `inbetween.py --seed N --only who/clip/k,...` and installed again (most retried climb pairs then passed; the
  cheer's big arm swings, pairs 2-5, mostly still wander and stay held).

Result per climber (pairs with in-betweens / pairs): climb 9-11 of 12, walk 5 of 6, cheer 3-8 of 8, mantle 4-8 of 8.
Footage: a side-by-side before/after recording of the climb, the pull-up and the delivery, made with the scratch
recorder pattern of tools/qa (test.html, phone size, P1 cropped) from a worktree of the commit before the change.

**Left unchanged on purpose:** the keyframes themselves (the characters look as they did), every clip's timing and
length, the rope (its ties are keyed to the original frames, in-betweens average their neighbours'), the camera,
parallax, split screen, layout and the mountain art; the rope jerk stays strong.
