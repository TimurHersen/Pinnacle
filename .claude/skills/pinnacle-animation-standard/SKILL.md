---
name: pinnacle-animation-standard
description: Pinnacle's animation standard - the rules, numbers, workflow and checks every animated thing in the game follows (climbers, rope, camera, parallax, valley, clouds, weather, birds and animals, the gift delivery, effects, particles, rewards and celebrations, animated UI). Use BEFORE creating or changing any animation, sprite, sprite sheet or clip, character, bird or animal, moving object, environmental or weather effect, particle, camera or parallax behaviour, reward animation or animated UI in Pinnacle, and to review one; it points to ANIMATION_BIBLE.md and the checking tools.
---

# Pinnacle animation standard

Pinnacle has one animation language. Before any animation work, read `ANIMATION_BIBLE.md` (repository root): the
principles, the tempo bands, the pixel rules, the parallax shares, the camera limits and the quality checklist are
there with the game's real numbers. This skill is the short form and the procedure; when the two differ, the bible
wins, and a new rule or number goes into the bible.

**First priority: the characters and objects themselves.** A figure that jumps between a few poses is the main
failure; camera and parallax polish never make up for it. For anything drawn that moves, measure its pose density
(bible §4 "Pose density", §14) and add in-betweens where steps are too big, before touching anything around it.

## The procedure (do not skip steps)

1. **See it in the game first.** Where will the new or changed motion appear? Capture it at phone and desktop size:
   `node tools/qa/capture.js qa-frames wall,jerk,hook,fall,summit` + `python3 tools/qa/sheet.py …` (contact sheets),
   or a short recording (Playwright `recordVideo` through test.html, the P1 iframe cropped). See the `pinnacle-qa` skill.
2. **Find the comparable asset** and measure it: `python3 tools/anim/frames.py <its frames> --loop` gives canvas,
   figure height, colours, outline. New bird → `assets/birds/dove`, `assets/birds/green`; new climber or clip →
   `assets/climbers/<who>/<clip>` (and the `pinnacle-climber` skill); effect → poof, sparkles
   (js/scene/delivery-flight.js), confetti (js/scene/overlays.js); UI → the motion tokens in css/kit-tokens.css.
3. **Decide states, frames, tempo** from the bible §2 (tempo bands) and §4 (characters). Only the states the game
   needs; enough real poses (loops mostly 4-8; a climbing cycle 12); fps from the band, and for anything that
   travels, fps = speed ÷ ground covered per frame.
4. **Make it** (PixelLab via `art/tools/px.py`, the proxy adds the key; bible §11):
   - reference first: `create_image_pro` at the final size, the comparable asset as `style_image` with
     `style_copy: outline, detail, shading`, the owner's picture as a labelled `reference_images` entry; pick from a
     contact sheet; keep it in `art/<kind>/<name>-ref.png`;
   - motion: `animate_image` with the reference as first AND last frame for a loop, the action described as movement;
     drop the repeated last frame; never duplicate frames to pad a count; characters: the pinnacle-climber skeleton
     method so every frame is the same person.
4b. **Enough poses?** Measure the outline step between neighbouring frames (bible §14; `step()` in
   art/tools/inbetween-install.py). A loop on screen for long should average under ~4 px (worst limb). If it
   doesn't: `python3 art/tools/inbetween.py <scratch-out> <climbers> <clips>` (PixelLab draws 3 in-betweens per
   pair, keys pinned; add an action text for a new clip, `OPEN` for a clip played once), then
   `python3 art/tools/inbetween-install.py <scratch-out> <climbers> <clips> --sheet <png>` (aligns, steadies,
   rejects pairs with foreign colours or wandering poses, writes clothing entries), look at the sheet, set `USE` in
   js/scene/inbetween.js (1 = middle only, 3 = all), rerun `python3 art/tools/ash.py` for Ember. Never invent
   in-betweens by blending, warping or duplicating.
5. **Check the frames**: `python3 tools/anim/frames.py <new frames> --loop [--ground] --ref <comparable>`. Fix every
   FAIL; look at every WARN and say why it's fine if you keep it.
6. **Wire it with the engine's conventions**:
   - motion as a function of time from a shared moment (server time for anything both players see), eased
     (`smooth`, springs, cubic curves), whole-pixel positions (`R0`);
   - looping action clips start on frame 0: `this.clipF(key, fps, n, t)` on a Rig; idle breath alone runs on the
     shared clock with the rig's phase;
   - a figure is placed by its boots, grip or middle, never by its canvas (`figOf`, `clipX`, `climbAt`); register
     anchor points per frame (e.g. `BIRDS[name].feet`);
   - a layer behind the wall moves by its parallax share (`PAR`, `parX` in js/scene/art.js); nothing moves the
     camera faster than `CARRY`; no camera jumps;
   - reduced motion (`RM.matches`, `prefers-reduced-motion`) stops ambient motion and holds a still frame.
7. **Test in the game, with everything moving together**: `PORT=81xx node tools/qa/play.js <seed> phone|desktop 0 10`
   (frame monitor: no new jump / tie jump / camera jump flags beyond the known-harmless list in pinnacle-qa), contact
   sheets of the moment, and a recording you actually look at frame by frame. Compare against the owner's reference
   if there is one.
8. **Quality checklist** (bible §12) all ticked: fluid, frames, timing, transitions, coherence, purpose, performance,
   recorded. Then WORKLOG entry, assets versioned (`window.AV`, boot `?art=`), the bible updated if a new number or
   rule was set, the `pinnacle-release` checklist.

## Numbers to keep in your head (details in the bible)

- 1 sprite px = 1 world px; climber ~80 px tall (canvas 96-128); birds ~37 px on 64×64; box 28×28; icons 32×32.
- Hard edges, dark 1 px outline, light from the upper left, a few dozen colours, no semi-transparent pixels.
- Tempo: breath 4-5 fps · work 6-8 · lively 10-12 · locomotion from speed (walk 6 px/frame: 54 px/s at 9 fps) ·
  climbing frame from the body's height, never the clock.
- Clip blend 0.24 s; climbing move 533 ms a hold; UI 240 / 320 ms; camera springs 2.8 across, 4 up/down; zoom eased
  0.55 s; carry ≤ 1100 px/s.
- Parallax across: sky 0 · clouds 0.35 · valley 0.25 · wall and everything on it 1.
- Gold of rewards #ffcf33 / #fff6c8 / #b5741c; sparkles are four-point stars; rays turn slowly.

## Never
- Leave a figure jumping between a few poses because the camera or the timing "looks fine".

- Duplicate or stretch frames to reach a frame count; interpolate by blurring; scale a sprite by a fraction.
- Start an action clip from the clock's frame; drive a climber sideways on the wall in a frozen pose.
- Move the camera or a layer in a jump; give the far valley the wall's speed.
- Add motion with no purpose, or ambient motion near the climbers or the card.
- Soften the rope jerk (a standing decision in WORKLOG.md), or change the climbers' look when only motion was asked.
