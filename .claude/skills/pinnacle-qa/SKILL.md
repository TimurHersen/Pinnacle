---
name: pinnacle-qa
description: Check Pinnacle's game visually and for glitches with the ready-made scripts in tools/qa (playthrough with a frame monitor, every-screen sweep, frame capture, map paging). Use whenever reviewing the game, verifying a visual or animation change, or hunting bugs, instead of writing new Playwright scripts.
---

# Pinnacle QA

All scripts serve the repository themselves (no long-running server: starting one in the background is refused in
cloud sessions). Run from the repository root. Pass `PORT=81xx` to run two at once. Output dirs `qa-out/` and
`qa-frames/` are git-ignored.

| Need | Command | Read |
|---|---|---|
| Glitches in play | `PORT=8131 node tools/qa/play.js <seed> <desktop\|phone> <startPitch> <rounds>` | one JSON line: `errs`, `mon[].log` |
| Same, with chosen climbers | `CHARS=modcut,redcat PORT=8131 node tools/qa/play.js ...` (P1,P2) | `chars` shows who played |
| Every screen, 3 sizes | `node tools/qa/screens.js qa-out` | `qa-out/sheet_phone.png`, `sheet_land.png`, `sheet_desk.png` |
| Same on small phones (360x640, iPhone SE 375x667, SE sideways 667x375); in Turkish: `QALANG=tr` | `SMALL=1 node tools/qa/screens.js qa-out` | `sheet_small.png`, `sheet_se.png`, `sheet_seland.png` |
| The climb's room per size | `node tools/qa/climbshot.js qa-out` (`MORE=1` adds 1280x720, 1024x768; `STATE=reveal\|radio\|camp\|room`) | `open`/`visible` share per size, `cut` (out of reach) and `scroll` (reached only by scrolling the column) per size, `qa-out/climb_<size>[_state].png`; `SMALL=1` the small phones |
| Before/after video footage (wardrobe, merge, title bar, map tools, menu, desktop bar, summit card) | `node tools/qa/beforeafter.js qa-ba/before` before a change, `qa-ba/after` after | a .webm, marks and stills per scene |
| Summit prize, two players | `PORT=8139 node tools/qa/prize.js qa-prize` (untie, burst, reward cards: P1 wears, P2 bags) | panels per step, screenshots |
| Motion frame by frame | `node tools/qa/capture.js qa-frames wall,jerk,hook,fall` then `python3 tools/qa/sheet.py out.png 'qa-frames/climb_*.png' 3 30 0 230 400 1 10` | contact sheet |
| Map paging stays level | `node tools/qa/mapnav.js` | one `top` value per size |
| Rules | `node test/rules.test.js` | `all passed` |
| A css change shows nothing different (every element's final style, 116 states: each screen and window, the climb's phases, 4 sizes) | `node tools/qa/stylediff.js qa-out/st/before` from a git worktree of the old version, then `qa-out/st/after`, then `--diff before after [before2]`; surest: copy the old css/ to `css-old/` and run with `SWAP=css-old SWAPLIST=<old list>` (same page, same moment, both sets of sheets; `SHOTS=1` pictures of each) | per state the elements and properties that differ (`<state>.swap.txt` with SWAP) |
| Which style rules ever apply (dead css) | any of the scripts above with `CSSUSE=<dir>/<name>.json`, then `node tools/qa/css-usage.js <dir>/*.json` (`--list <sheet>` for one file) | per sheet: rules, never applied, `nocode` (names no class/id in the code: dead in every state), `beaten` (matched, but every property overridden wherever it matched; `--beaten <sheet>` lists them) |

Look at contact sheets, not single full screenshots: one sheet image costs about the same as one screenshot.

## Monitor flags (tools/qa/monitor.js)
`jump <who> Npx` = the drawn figure moved more than plausible in one frame; `tie jump` = the rope's knot did;
`off screen`; `camera jump`; `non-finite position`.

Known harmless (do not chase): `stand -> work` / `work -> work` (kneeling and the mallet at camp), `cheer -> cheer`
tie jumps (turning round), `idle -> climb` tie jump (knot moves with the pose). Anything on the wall (`climb/wall`)
or a `mantle` transition is real.

## In-page hooks
In a game frame: `FX` (scene state: `FX.A.me/mate` rigs, `FX.rope`, `FX.pins`, `FX.cam`, `FX.zoom` (0 = full size), `FX.offPair` (partner out of view), `FX.split` (big screen only)), `S` (game
state, `S.team`), `DIR` (sequence queue). `test.html` controls: `#goPitch`, `[data-force=both|jerkL|jerkB|wrong|time]`,
`#withHook`, `[data-size=phone]`, `[data-view=p1]`, and the scene lab `[data-lab=".25"|pause]`, `#labStep`.
Set `S.tipsOff=true` and click `.cskip` so first-climb tips don't cover the scene.

Judging an animation: the checklist is ANIMATION_BIBLE.md §12 (skill `pinnacle-animation-standard`); sprite frames: `python3 tools/anim/frames.py <frames> --loop [--ground] [--ref <comparable>]`. Jump flags now also say which move was under way (`mv dx,dy in Ns`).
