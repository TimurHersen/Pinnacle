# Handoff: carrying on Pinnacle in a new session or account

Written 2026-12-19 at the end of the redesign session the owner called "the greatest one so far", so a new session (in
this account or another) works with the same mindset. Read this first, then `CLAUDE.md`, `WORKLOG.md` and
`PINNACLE_REDESIGN_TODO.md`. Where this file and the code disagree, the code and the worklog are newer: trust them.

## 1. The owner and how they like to work

- **Two accounts, one thread of work.** The owner switches Claude accounts when one runs out of tokens, often
  mid-task, and expects "pick up where I left off" to be enough. `NOW.md` is the bookmark: what is under way, the
  next step, the question waiting for the owner. Update and push it as you go (its top says when), never only at the
  end. Each account needs its own setup once: GitHub connected (https://claude.ai/connect-github) and, for art, a
  cloud environment allowing api.pixellab.ai with the owner's PixelLab key saved on it (never pasted in chat).
- **One short yes/no question per task.** In the redesign review (PINNACLE_REDESIGN_TODO.md, one task at a time),
  give one or two lines on what changes and where, then ask. Detail only if the owner asks.
- **"Yes" means build it, commit to `main`, push, then ask the next one.** No session branch, no asking before
  pushing: `main` is the live game (GitHub Pages) and the owner tests on their phone. Say in the report that it is live.
- **Before asking about a task, check its "Now" against the actual game.** Several were already done (T13, T15, T23)
  and only needed marking: say so and ask whether to mark it done.
- **Show, don't describe.** When the owner can't picture a change ("show me what you mean"), make a prototype or a
  before/after picture first. For anything visual, send screenshots or a contact sheet.
- **Be honest about value.** If asked "why is this needed?", say plainly what it adds and what it doesn't. Recommend,
  don't list every option. Never migrate the engine (it stays plain JavaScript and Canvas) without approval.
- **The owner reports what they see in plain words** ("behind new components you can see the old ones"). Find the
  real cause by measuring (record frame by frame, inspect), fix that, and explain in plain words what it was.
- **Owner's standing calls** (also in WORKLOG.md "Decisions"): the rope jerk stays strong, never soften it; the rugged
  wall stays; map stops are cards only, no trail; real progression with locks; motion only with a purpose.
- If several Claude sessions work at once: claim files in WORKLOG.md's "Working now" and message the other sessions
  before each commit (check with list_sessions first; usually there are none).

## 2. The visual identity (the most important part)

The target is the owner's reference pictures in `docs/redesign/references/` (`00-master-ui-reference.png` first,
`01-component-sheet.png` for the parts). **Match their style exactly, built from the game's own content**: the owner
wants the references' look ("I won't accept anything else"), but rejected a title that pasted the reference picture
and showed children who aren't in the game. Draw everything ourselves, in the reference's materials.

- **Pixel art, always crisp.** Whole device pixels per art pixel, `image-rendering: pixelated`, hard edges, a dark
  outline, light from the upper left. Never scale pixel art by a fraction, not even in an animation (it blurs every
  edge). Hand-drawn Python pixel art (art/tools/\*.py) is preferred over generation.
- **Warm old paper everywhere there is paper.** Big windows and the question card: torn, warm yellow-orange paper with
  a burnt orange band and a dark torn outline (`art/tools/qpaper.py`: qcard.png, paper-big.png). Small paper (map
  cards, plaques, small boxes) is calm: straight sides, softly cut corners, a one-pixel dark brown outline, a faint
  warm edge, no tears or specks. The owner toned small paper down twice: keep it quiet.
- **The kit's materials** (art/tools/refkit.py, art/tools/uikit4.py, assets/ui/ref, assets/ui/kit4): dark brown
  outlines, tan paper rims (not gold), cream parchment faces, small dark nail heads, a white gleam on the red, gold and
  green buttons, brown section lines. Buttons, tabs, tiles and slots keep their own look on the paper.
- **Stars** are the paper stars: fat, rounded, gold with a dark outline, light upper left, orange lower right; stars
  not won are faded into the paper.
- **Type:** condensed titles and buttons (Barlow Condensed), Barlow Semi Condensed for reading, the round face
  ("Pinnacle Round", Fredoka) for names on the map's plaques. Fonts are self-hosted; add none.
- **The title** is the game's own living scene (js/ui/title-scene.js): Greenvale's valley, the real small Onyx and
  Ember (Ash on her pack), small purposeful life (mist, a hawk, birds, the summit flag); the menu on the left.
- **The climbers** are the small chibi ones (~2.7 heads, 56-58 px): Onyx and Ember (with Ash). Birch and Juniper were
  removed. Prizes are worn on these small bodies.
- **The map** is a close-up card of the map's painting in a wooden frame; each stop is a small paper card centred on
  its mountain top with its name and three stars; a gold arrow (no plate) to the next map.
- **Motion** (ANIMATION_BIBLE.md, the pinnacle-animation-standard skill): windows rise 12 px over 240 ms but are solid
  within ~90 ms (never see-through over what's behind); they leave in 180 ms; no scaling; reduced motion respected.
  Climbers need enough poses (in-betweens), never a figure jumping between a few frames.
- **Words:** every word a player reads goes through `tt()` with Turkish in js/lang/tr.js; check Turkish fits.

## 3. How the work is done here

- Skills in `.claude/skills/` (codebase map, QA, release checklist, animation standard, climber, map art, map roads).
- QA scripts in tools/qa (screens.js every screen at 3 sizes, `SMALL=1` small phones, `QALANG=tr` Turkish;
  climbshot.js the climb's states; play.js glitches; beforeafter.js; prize.js). Look at contact sheets.
- Before committing: `node test/rules.test.js`, `node tools/check.js`, `node tools/i18n/missing.js`, Prettier on
  touched files, raise `window.V` (code) or `window.AV` (art) in index.html, a WORKLOG.md Log entry, the TODO's
  decisions log for redesign tasks, then commit to `main` and push.
- Dead css: any QA script with `CSSUSE=<file>` records which rules apply and which win; `node tools/qa/css-usage.js`.
- A css change that should show nothing different: `tools/qa/stylediff.js` (every element's final style in 116
  states; `SWAP` compares old and new sheets on the same page). css/ is one sheet per screen since T22.
- **PixelLab**: reached through the connected service at api.pixellab.ai (the proxy adds the key) with
  `art/tools/px.py`; downloads via `https://api.pixellab.ai/mcp/images/<job>/download`. Never ask for, paste or store
  the owner's PixelLab token. Few generations remain until the monthly reset (about 13 on 2026-12-19, reset
  2026-12-30): spend them only on what can't be drawn by hand.
- **Privacy:** photos the owner shares (of themselves, of their cat) are for looking at only: never upload them to
  PixelLab or any other service.

## 4. Where things stand (2026-12-19)

Redesign review (PINNACLE_REDESIGN_TODO.md): 20 tasks done, 1 skipped, T22 under way, 4 left.

- **T22 · Retire the old style layers (under way).** Done: windows no longer show what's behind them (pictures loaded
  behind the loading screen, windows solid in ~90 ms); 994 dead rules deleted in two proven cuts; the remaining
  layers merged into one sheet per screen (98 files → 20, proven identical in 116 states with tools/qa/stylediff.js
  SWAP). Left, as the owner approves: (1) properties inside live rules that never win; (2) the screen files over
  ~450 lines split by part; (3) rules only seen in states the QA runs never reach (TV, daily climb): keep unless
  shown dead.
- **T23 · New-version prompt:** already built (js/ui/update-check.js: checks every ten minutes, offers a reload bar,
  never reloads by itself). Check it looks like the paper kit and never shows during a question, then ask to mark it.
- **T24 · Faster first load:** needs the owner's decision (a release script that bundles the files).
- **T25 · Keyboard and focus:** Tab reaches every button, a focus ring in the paper style, Escape closes sheets.
- **T26 · First climb walkthrough:** play a first climb as a new player; rewrite or drop tips that no longer match.

Also open (details in WORKLOG.md "Open"):

- **2026-12-30, after the PixelLab reset:** the climbers turned slightly toward the wall (3/4 back view), starting
  with one Onyx test clip for the owner's approval.
- Owner actions: publish `database.rules.json` in the Firebase console (leaderboard faces need it); listen through
  `sounds.html` and give notes per sound; fact-checks and a native Turkish read-through.
- Known small leftovers: "Continue with Google" button is white; the wardrobe's Equip button is red; Greenvale's
  three extra summits; notches/safe areas not yet emulated in QA.
