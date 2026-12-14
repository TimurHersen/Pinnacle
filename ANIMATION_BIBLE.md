# Pinnacle animation bible

One animation language for the whole game: the climbers, the rope, the camera, the valley, the birds, the gift box,
the weather, the effects and the cards. Everything that moves in Pinnacle follows this document, and every new
animated thing is made and checked by it. The project skill `pinnacle-animation-standard` (.claude/skills) is how an
agent applies it; this file is the reference it points to. Written 2026-12-14 from an audit of the game as it is
(section 12); the numbers below are the game's real values, with the file each one lives in.

Contents: 1 principles · 2 the clock and tempo · 3 pixel art · 4 characters · 5 the rope · 6 the camera ·
7 parallax and depth · 8 the environment · 9 effects and rewards · 10 UI motion · 11 making a new animated asset ·
12 quality control · 13 the 2026-12-14 audit

---

## 1. Principles

These hold for every animated thing. Frame counts and speeds may differ between things; the quality may not.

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
(`--t-panel`) for most changes (css/motion.css). Nothing UI moves while idle except a deliberate attention cue (the
gear row's nudge before first use, the waiting card's glow). `prefers-reduced-motion` turns UI animation off.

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
   describing the motion, not the look; 8 frames for a cycle. For a character, the pinnacle-climber skill's skeleton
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
