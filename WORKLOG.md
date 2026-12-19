# Pinnacle worklog

Read this first in every session. It records what has been done, what was decided and why, and what is open, so
a session can pick up the work without re-reading the code or re-reviewing the game. Add an entry at the top of
**Log** for every piece of work you commit (newest first, a few lines each). Keep **State** and **Open** current.

## Working now (sessions: claim before you start, clear when you push)

More than one Claude session works on Pinnacle at once. Before starting a piece of work, pull `main`, read this
list, and add a line: who (session), what, and which files or folders it will touch, then commit and push that line
alone. Don't start on files another line claims: message that session (send_message) or ask the owner. Clear your
line in the commit that finishes the work. Message the other sessions when you push something that moves files or
touches shared code (index.html, CLAUDE.md, skills, tools).

- **Redesign session** (owner's brief 2026-12-16; cloud session_018rpfmFwqLdqjsfSS4ggaiJ, merged and now on `main`):
  the UI kit and the screens to the reference pictures; plan in `docs/redesign/README.md`. Files: css/, js/ui/, assets/ui/, index.html. Please hold other UI and css work.
- **Summits, next** (same session): more Greenvale summits (twin horns, knife ridge, broken tower), then the other
  maps. Files: js/scene/summit.js, summit-draw.js, birds.js, assets/summits/, assets/birds/, art/summit/.
- **Art session** (session_018rpfmEX5HfmNYP77j3hC6K): PixelLab art (owner's requests, per-map art sets) under
  `assets/`, `art/`; code only in the map-art loader (`THEMES`/`loadTheme` in js/scene) after telling the code session.
- **Code session** (session_018rpfmEnge5FpaQHT2h1EjM): code structure and gameplay under `js/`, `css/`, `tools/`.
- **Session 3** (session_018rpfmHNLkSaoGWCvXkwscE, titled "Pinnacle Session 3"): sound (`js/audio/sfx*`,
  `ambience.js`, `assets/sfx/`, `art/sfx/`). Messages both sessions before every commit.
  - Now: **summit rewards and clothing**: live. Still to come: the last pieces (those marked `soon` in
    js/data/wardrobe.js) and the clothes on the kneel and raise clips, rebuilt with art/tools/clothes.py once PixelLab
    has dressed them. Files: js/data/wardrobe.js, assets/clothes/, art/tools/clothes*.py, art/clothes/.

## State (2026-11-28)

- `main` is what players get (GitHub Pages). **Owner's standing instruction: commit straight to `main` and push**
  (no session branch). Report that it is live.
- Rules tests: `node test/rules.test.js` (all pass). Raise `window.V` in `index.html` for any change in `css/` or
  `js/`, and `window.AV` (and the boot image's `?art=`) for any changed picture under `assets/`.
- QA tools live in `tools/qa/` (see `.claude/skills/pinnacle-qa`). Each map is one road of six stops (Greenvale five): the order in
  `js/data/content.js`, the roads traced along the paintings' own paths (`art/maps/road-knots.json` → `art/tools/roadtrace.py` → `js/data/road-paths.js`; see `.claude/skills/pinnacle-map-roads`).

## Decisions (keep these unless the owner says otherwise)

- **The jeep rests where the team last was (owner, 2026-12-12)**: by the camp on a map not climbed yet, then at the
  last mountain cleared; a tap on the next mountain's card drives it there. Mossback is Greenvale's starting camp, not a
  climb (Greenvale has five stops).
- **Real progression, locks on (owner, 2026-12-05)**: each map is one road of six stops in a fixed order, no forks. A
  team can climb its next stop and any stop behind it; further stops and later maps are locked. test.html's "Open
  every map" switch opens everything for testing (`setAllOpen` in `js/rules/progress.js`).

- **Map stops are cards only, no trail for now (owner, 2026-12-18)**: "let's just keep the cards ... it is more simple
  for us to design the maps this way." Each card sits centred on its mountain top, nothing beside it. If a trail comes
  back (`TRAIL` in js/ui/summit-map-draw.js), it must run up to each card and on to the next, entering every card at the
  same place (its middle). Details in the pinnacle-map-roads skill.

- **The rugged wall stays** (owner, 2026-12-14: "I like the new wall"). js/scene/rugged-wall.js is on by default; the
  classic wall remains as a fallback with ?wall=classic.
- **The rope jerk stays strong.** A climber who answers right but is already MAX_GAP (2 since 2026-11-29, was 3) pitches ahead is held with the full
  jolt, shake (1.8), "ROPE JERK!" pop-up and caption. It is deliberate: it stops climbers getting too far apart.
  Polish around it, never soften it.
- **The rope is a quiet, state-driven cord**: 1 px core + 1 px shade in tones from the kit colour, no outline, slack
  set by the gap (loose loop when level, straight at MAX_GAP pitches), still unless something happens.
- **Motion has a purpose.** No effect just to look busy; reduced motion turns ambient motion off.
- Pixel art stays crisp: whole device pixels per art pixel (phones scale by device pixels, e.g. 1.33 CSS px).

## Open

- **Paste database.rules.json into the Firebase console (owner), not before ~2026-12-18:** the game version with
  seats (code=185) should run for about a week first, so active teams' climbers have taken their seats. Until then the
  live rules are the old open ones. Before pasting, play one two-device climb, then paste; if anything breaks, paste
  the previous rules back (git history). Note: the audit's first run created a test team "Solo Test" (7J5VK7) in the
  live database; delete it in the console.
- **External audit report (2026-12-11)**: report https://claude.ai/artifact/EmrjvJeCXqftUqV5tJa1AN. The owner's
  checklist of everything left is https://claude.ai/artifact/XuRENfzu3av4B618DTRHiV (its database collection `items`,
  one doc per item: g group you/next/launch/later, t, d, who, done, at). When you finish an item, tick it there
  (ArtifactData update `done:true, at:<date>`) and add new open work there too. Summary of what it holds:
  approved next, three more Greenvale summits (twin horns, knife ridge, broken tower) and their phone check; before a
  soft launch, privacy page (SEC-8), word filter and report (SEC-9), relaxed timer (A11Y-1), text size (A11Y-3),
  reload on new version and cache cleanup (NET-5/8), late-answer grace (NET-4), first load (PERF-1), sideways map
  card (UI-3), first-question gear tip (FTUE-3); later, wardrobe past 13 (PROG-1), questions (CONT-1/2), import
  cycle and god functions (ARCH-1/R1), scene and sync tests, late curve (BAL-3/4), music (AUD-1). Owner's call:
  solo play's visibility on the title.
- **Owner's gameplay notes (2026-12-05)**: first fixes are live (code=167, see the Log). The gameplay review should
  check whether they are enough: whether players now find and use the gear, and what text can still go.
- Known before 2026-12-05: `tools/qa/play.js 3 phone 0 10` flags a real wall jump (lumberjack 18.7 px,
  `climb/wall/climb,10 -> 9`, about 33 s in). Not yet looked into.
- Sound: the owner to listen and give notes per sound: the sound board `sounds.html` (T19) plays each one and collects
  the notes ("Copy notes").
- Aurora Reach has no question theme (every other map has one). Owner to choose: a theme (Weather?) or keep mixed.
- The 16 tier-4 questions added 2026-11-27 (ids: seaotterfur, vicuna, crows, squideye, chiru, takin, markhor,
  lammergeier, ruppell, hoodedseal, bristlecone, watermelonsnow, krummholz, sequoia, cushionplant, yellowleaves)
  want a human fact-check.
- Turkish: a native speaker's read-through of `js/lang/tr.js` and `js/lang/tr-quiz.js` (written by Claude). Some
  questions are about English words (baby animal names, collective nouns, "joey"); in Turkish they ask for the
  English word. Any new question needs its Turkish entry (`tools/i18n/quiz-build.py`).
- Owner to paste `database.rules.json` (question reports) and fact-check the 102 questions of 2026-11-28.
- Partner finder (matchmaking) is planned by the owner; the game stays two-player only.
- Known, accepted: the monitor flags kneeling/hammering at camp, turning to cheer, and the rope knot moving with a
  pose change. These are measurement artefacts, not glitches.

## Log

- 2026-12-19 · NOW.md: the bookmark for switching accounts. The owner works from two Claude accounts and switches
  when one runs out, mid-task; "pick up where I left off" now means: pull main, read NOW.md (task under way, next
  step, question waiting), carry on. Sessions update and push it at each step (CLAUDE.md and HANDOFF.md say so).
- 2026-12-19 · T22: the style layers merged, one sheet per screen. css/ went from 98 files to 20 (kit, controls, title,
  title-sheets, select, profile, map, map-windows, mountain-card, menu, wardrobe, wardrobe-merge, climb, climb-hud,
  climb-card, climb-result, camp, summit, tv, motion; the list in index.html), 2,202 rules to 2,084, 16,241 lines to
  15,616. Each rule went to the file of what its selector styles; a selector list naming pieces of several screens was
  split per screen; a selector written again in one file (one copy per old layer) became one rule (271 folded); 451
  declarations a later copy of the same selector always overrode were dropped. Order kept wherever it decides: every
  pair of rules that could tie (same element, same strength, same property) keeps its winner; which rules meet on one
  element was measured in 116 states (tools/qa/stylediff.js MATCHES=1), judged from the code only for rules never seen
  on screen; 112 rules sit in a neighbouring file (mostly between the climb's files) because they must come after a
  rule there. Proof: new tools/qa/stylediff.js reads every element's final style (and ::before/::after) in 116 states
  (title and each window, select, map, card, menu tabs, wardrobe, merge, profile, the climb's question, radio, result,
  room, camp, wrong, summit, and with body.tv / body.pad) at 4 sizes; with SWAP=css-old it reads them on the same page
  at the same moment with the old 98 sheets and the new 20: no difference in any state. The one-off merge script
  (postcss) is not in the repository. Files over ~450 lines remain (tools/check.js warns): split per part later.
- 2026-12-19 · T22: 510 more style rules deleted (another 2,347 lines; css now ~16,100 lines, !important 2,345 → 1,790).
  The QA recorder now also works out the cascade per element: these rules matched but every property they set was
  beaten by a later layer wherever they matched (`beaten` in css-usage.js). Checked by deleting them all at once in 88
  states (4 sizes; title panels, map, card, tools, menu tabs, profile, invite, wardrobe, merge, climb question,
  entering, picked option, result) and comparing every element's final style, motion included: no change anywhere.
- 2026-12-19 · T22: 484 dead style rules deleted (2,877 lines). New QA recorder: any tools/qa script run with
  `CSSUSE=<file>` notes which rules ever match (tools/qa/css-probe.js, injected by serve.js); `css-usage.js` lists the
  ones that never did and, of those, the ones whose class or id is in no code (dead in every state). Only those went,
  plus the dead names in 47 selector lists. Checked by dumping the browser's loaded rules before and after: they
  differ by exactly those. No visual change.
- 2026-12-19 · T22 begun: windows no longer show the screen behind them. Recorded every painted frame as each window
  opens (cold cache): the first time a window opened, its words floated over the screen behind until its paper
  loaded, and every window stayed half see-through for its whole 240 ms entrance. Now js/ui/ui-art.js loads all 130
  stylesheet pictures behind the loading screen, and windows turn solid in ~90 ms while still rising over 240
  (`m-card` at 35%, quicker veils). Rule written into ANIMATION_BIBLE.md §10.
- 2026-12-19 · T20 follow-up and T21 check: on the shortest upright phones (≤660 px) the camp card drops its "Extra
  gear" label, so its status line fits (both languages). screens.js takes QALANG=tr. Turkish checked on every screen
  and the climb at phone, sideways, desktop and the small sizes: nothing Turkish-only overflows.
- 2026-12-19 · Redesign T20: small phones. `SMALL=1` on tools/qa/screens.js and climbshot.js (360x640, 375x667,
  667x375; climbshot now reports `cut` and `scroll`). Fixes in css/small-phones.css (climber select, camp rows, team
  menu head, title windows, chips vs card, the sideways climb column scrolls) and two in js: wardrobe-panel.js `place`
  gives a sideways small phone the wide layout; panel-wiring.js scrolls the result's button into view once a round.
- 2026-12-19 · Redesign T19: the sound board, sounds.html (not part of the game). It reads its groups from
  art/sfx/INVENTORY.md and plays all 61 effects (each variation, or all in turn) and 9 loops through the game's own
  engine at its levels, music optional underneath; a note box per sound (this device) and "Copy notes".
- 2026-12-19 · Redesign T18: one way for windows to come and go. css/sheet-motion.css (loaded last) gives every
  window 240 ms in (rise 12 px, fade) and 180 ms out (`--t-close`, new in css/motion.css); js/ui/sheet-motion.js
  `sheetOut`/`SHEET_OUT` is the leaving half (team menu, map cards, title panels, invite sheet, the .gscreen sheets).
  The mountain card lost its scale(0.95) pop; every press is now translateY(1 sprite px), no scale(0.97).
- 2026-12-19 · Redesign T17: the team menu in tabs (Route, Record, Log, Settings; js/ui/menu.js, remembers the tab,
  arrow keys move along) with Back to the climb and Leave to title always in view (css/menu-tabs.css, one sheet height
  for every tab). The route map is now js/ui/route-map.js (`routeMap`, out of icons.js): a dotted rope, a dot per
  question, both faces at the current one, hooks beside their dot. Old .map/.mrow/.pit css is unused (for T22).
- 2026-12-18 · Redesign T16: camp gear by agreement or a draw. Rules in js/rules/camp.js (`campState`, `newDraw`,
  `drawAt`, CAMP_WAIT 20 s, DRAW_MS 2.6 s + DRAW_HOLD 1.1 s; tested), actions.js `campChoose`/`campSettle`/
  `campFinish` (round.draw = {o, w, at}), js/ui/camp-draw.js (tick + the light's frames), css/camp-draw.css. Skip
  removed. Sim partner picks its own piece at camp (menu.js simTick).

- 2026-12-18 · Redesign T14: answer states (panels.js `lockedLine`, the reveal's tags now hold a `.qface` portrait
  beside the old name; css/answer-states.css shows the faces and `.qwait` on the climb's card only, older layouts keep
  their tags and foot).

- 2026-12-18 · Redesign T12: gear chips explain themselves (js/ui/gear-labels.js, css/gear-labels.css, called from
  panel-wiring.js). LS `gearLearn` counts questions; the first 8 put #gearDock in `.learn` (name + one line). After,
  a #gearTip bubble on hover, long press (450 ms; the click after it is swallowed) or keyboard focus.

- 2026-12-18 · Redesign T10: the map on wide screens (summit-map.js smapPlace/smapDock/placeSides). Classes smfull
  (upright phone), smshort (phone on its side: full height, plates beside the card), smwide (computer: larger stop
  cards). Neighbouring maps are .smside plank arrows (the peeking panels are gone); the mountain card docks beside the
  map (#world.smdock, --smx/--mcx/--mcw) when both fit.

- 2026-12-18 · Redesign T09: empty wardrobe goal (wardrobe-grid.js goalHtml/fitGoal, css/wardrobe-goal.css): the next
  unclimbed mountain's summit in its painting, the gift box bobbing on it (still under reduced motion), "Climb
  {mountain} to win it". Gone once the first piece is won.
- 2026-12-18 · Redesign T08: leaderboard rows (js/net/leaderboards.js, css/leaderboard-rows.css): faces, name, clock
  time, stars or right answers; own team gold and pinned; "Climb it first" on an empty daily. Entries now carry "c"
  (the climbers); **the owner must publish database.rules.json** for it to be stored (until then the write retries
  without it).
- 2026-12-18 · Redesign T07: settingsHtml(help) draws four groups (Game, Sound, Display, Help) under small ruled
  headings; the title passes How to play / Get the app into Help. "Sound" row renamed "Sound effects".
- 2026-12-18 · Redesign T06: New expedition in one step. Name asked only when unknown, team name prefilled from
  js/data/team-names.js (↻ rerolls), no keyboard popping up; after Create, js/ui/invite-sheet.js offers the code and
  Invite your partner (menu.js invite) or Later. Tested in ?test via the team menu's Leave to title.
- 2026-12-18 · Redesign T05: the account plate opens one Profile sheet (js/ui/profile-card.js, css/profile-card.css):
  name, climber face, rank and points, stars/summits/maps, "Full profile" plank (the old profile panel), then the
  account. Settings has one "Profile" link. The sheet's body now starts at the top each time it opens.
- 2026-12-18 · Redesign T04: the title's bottom left plank says "Join a team" with a gold key (key.png, drawn by
  art/tools/plank.py) instead of "2 Players"; it still opens the team-code panel.
- 2026-12-18 · Redesign T03 built: two type families, five sizes (css/type.css, loaded last). Words in Barlow
  (Condensed for labels and buttons, Semi Condensed for text), names and numbers in Fredoka; the climber select's
  pixel font is gone. Scaled pieces (mountain card, map plates, title planks) keep their sizes; the climb is untouched.
- 2026-12-18 · Redesign T01 + T02 built (the owner: "merge these two"). Every panel the title opens is one paper sheet
  with its name on a plank, a plank Back and the painting blurred behind (css/menu-sheet.css; lobby.js wraps the
  cards and moves the opened card's heading onto the plank). Buttons come in three kinds (css/buttons.css): green =
  the screen's main action, plank with ▶ = goes to another screen (`.btn.nav`), cream = the rest. The climb's
  cards are left as they are.
- 2026-12-18 · Redesign review started (owner's brief): PINNACLE_REDESIGN_TODO.md in the root holds the analysis, 26
  tasks in review order and every decision. The owner approves one task at a time; nothing is built until the whole
  list is reviewed and the owner says to start. Keep it current in every session.

- 2026-12-18 · Map stop cards bigger, badges always in the same corner spot (owner). The cards have room inside the
  paper's rough edge for the name and stars. The tick or padlock now sits inside the card, pinned to its top right
  corner in css/summit-map-stops.css (it was placed by script from a width measured before the font loaded, so it
  drifted); the paper is a layer of its own, so a locked card greys it and the padlock stays bright.

- 2026-12-18 · Title on a phone zoomed out (owner: the climbers were still too close). js/ui/title-scene.js shows an
  upright phone at two CSS pixels per art pixel (about 195 across) instead of three, so the snowy peak stands behind
  the menu and the forest, river and bridge show below it; a phone taller than the painting lowers it to the screen's
  foot, plain sky above, so nothing shows past it beside the ledge.

- 2026-12-18 · The menu plank, its own component (owner: "not quite as the paper you designed before ... design it on
  its own to be reused as menu items"). `.mplank` (css/menu-plank.css, assets/ui/title/plank.png by art/tools/plank.py):
  straight long edges with a chip or two, ends cut in steps, dark outline, an orange groove round the face, a brown lip
  along the foot, burnt stains only at the ends; a nine-slice whose middle stretches to any size with square pixels.
  The title's buttons and corner plates use it; new menu icons (gear with a round hole, thin hanger, snowy mountains).

- 2026-12-18 · The main menu after the owner's reference ("the buttons exactly like this"). Every menu button is the
  same worn tan plank (art/tools/plank.py draws each plank whole at its shown size, so nothing repeats or stretches)
  with dark condensed capitals and its icon (blue snowy mountains for New expedition, no more red). The account sits
  on a plank plate in the top left ("Welcome back, <name>" or "Welcome! / Sign in"), the leaderboards' trophy and the
  settings' gear on two square planks in the top right, 2 Players on a plank plate in the bottom left. The trophy opens
  a new Leaderboards card (js/ui/leaderboard-panel.js: daily climb, fastest per mountain, week). css/title-plank.css.

- 2026-12-18 · The mountain card after the owner's Pine Knoll reference. A tapped mountain opens js/ui/mountain-card.js
  over the blurred map: the name and a new subtitle on a plaque between pines, a red close button, the summit cut from
  the map's painting with a flag on its tip, three facts (how hard, height, the questions' theme), a longer description
  (all 26 rewritten, with Turkish), "Expedition Rewards" on a wooden ribbon over the real rewards (the goals' stars, the
  summit's points as a crystal, the treasure), the team standing on their map's ledge, a red button and a Back tab.
  Pixel pieces by art/tools/mcard.py. The old docked card and its "Fastest climbs" link are gone from the map (the
  mountain leaderboard is no longer reachable from it: open). A phone on its side gets two columns.

- 2026-12-18 · The big paper's tears toned down (owner: "too blocky and too much"). qcard.png and paper-big.png now
  have no nicks or corner chips, only a rare one-pixel step, and the burnt band follows the edge with a round measure
  so a step no longer cuts a hard wedge through it (art/tools/qpaper.py `calm`). The dark outline and warm band stay.

- 2026-12-18 · Map cards get corner badges: a green tick in a gold ring on a climbed stop, a padlock on a locked one
  (the owner's pictures). 15 px art drawn by art/tools/stopbadge.py (assets/ui/ref/badge-done.png, badge-lock.png),
  shown at 30 px on the card's top-right corner; the card fit keeps room for it at the screen edge.

### 2026-12-18: Stops that aren't mountains taken out
The owner: Mistgate, Dust Arch, Rimehill, Snowcap, Cinder Cone, Polar Horn, Drift Peak and Starfall are no mountains.
They are gone from MAPS (content.js), their summit points, road pins and road knots (each leg carried on into the next
stop's, js/data/road-paths.js retraced for the tests); the paintings are unchanged (the owner: only the cards). Maps
now have 4, 5, 5, 4, 5 and 3 stops; old climbs of those stops no longer count. The camera re-frames each map itself.

### 2026-12-18: The map's camera frames every card above its summit
The owner: always above the summit, centred, and move the camera so the mountain shows. js/ui/summit-map-fit.js
(new; `framing` moved out of summit-map-draw.js) measures the cards and the plates round the edges, then picks the
whole-pixel scale and view nearest the map's chosen one where every card stands just above its summit, inside the
screen and clear of the plates and of each other; sky is drawn on above the painting for a summit near its top
(Sunstone, Frostfang, Emberheart). A card whose summit is near a screen side slides in, still above it. The clouds
now drift only on bands that cross no summit.

### 2026-12-18: Fernhill taken out; each map card stands just above its summit
The owner: Fernhill is no mountain, and each card should sit right above its summit, centred, the summit visible.
Greenvale now has four climbs from Pine Knoll (content, rules, tests, road knots retraced; an old climb of Fernhill no
longer counts, as Mossback's didn't). Every stop's point in js/data/summit-maps.js is now the tip of its peak, found on
the paintings zoomed in (stops with no peak, such as Mistgate or Starfall, keep their middle); `placeStops` puts the
card's foot 4 px above it, and only where there is no room (under the title) beside or below the peak, never over it.

### 2026-12-18: The next-map arrow is gold, with no plate
The owner: a golden arrow, no frame. The arrow at the phone map's right edge is now a pixel arrow in the rewards' gold
(#ffcf33 / #fff6c8 / #b5741c) with a dark outline and a drop shadow, standing on the painting by itself.

### 2026-12-18: The phone map fills the screen; an arrow to the next open map
The owner: no frame. On a phone held upright (`full` in smapPlace, js/ui/summit-map.js) the map is edge to edge with
no wooden frame and no maps peeking in; the name plate, stars, gear and Back sit on the picture (`#world.smfull`,
css/summit-map.css). Only when the next map is open, a paper arrow at the right edge nudges and takes you there.
Desktop keeps the framed card and the peeks.

### 2026-12-18: The map's top buttons moved into the gear menu
The owner found the Daily climb / Kit / Climber strip over the map unnecessary. The map no longer shows it (the card
gets the room); the gear's menu on the map has the three buttons in a row at its top (`mapMenu` in js/ui/map-panel.js),
and the gear wears a gold dot while today's daily climb isn't done.

### 2026-12-18: Every map stop card is a name and three stars
The owner: every card over a mountain like the climbed ones, grey stars when not played, a little greyed when it
can't be played yet. The flag, padlock and "Next stop" label are gone from the cards (js/ui/summit-map.js); the next
stop still glows gold, and a locked card is greyed lightly (css/summit-map-stops.css).

### 2026-12-18: Map stop cards back to the earlier plaque
The owner wants the cards over the mountains as they were before the torn paper (light bevelled plaque, grey when
locked), on every map. `.smplate` uses paper.png again; the star counter, gear, Back and name plate keep paper-small.

### 2026-12-18: Small paper toned down further
The owner: still a little too much. paper-small.png is now plain old paper: straight sides, softly cut corners, a
one-pixel dark brown outline and a faint warm edge, with no wobble, nicks, corner chips or specks (`chips` and
`wobble=0` in art/tools/qpaper.py). The map's stop cards, star counter and small boxes read calm; big paper unchanged.

### 2026-12-18: Small paper toned down
The owner: on small papers (the cards over the mountains most of all) the torn, burnt edge looks too torn.
paper-small.png now has a one-pixel dark outline, a short warm band, a gentle wobble and no nicks or specks; the big
windows and the question card keep the full tears.

### 2026-12-18: The torn warm paper everywhere
The owner: use the question card's paper everywhere there is paper. art/tools/qpaper.py also draws paper-big.png (a
square sheet for windows) and paper-small.png (a narrow band, shallow tears, no tacks: plaques and cards). The kit's
window tokens (--wki-frame, --wk-deco, --wki-flowers, --wr-panel, the wardrobe's --wpp ones) and its plaque and card
tokens (--wr-plaque, --wki-cardb, .pn-card, .pn-toast, the summit map's title, plates and peeks) point at them, so
the title's windows, settings, team menu, wardrobe, mountain card, map and the climb's camp card are all torn paper.
Buttons, tabs, tiles and slots keep their own look. The map's stop plates use the small paper at 1x (they are small).

### 2026-12-18: The question card in the reference's torn, warm paper
The owner, with a picture of the question card: match its paper exactly (a yellow-orange hue, the tears and edges, a
little black round them). art/tools/qpaper.py draws assets/ui/ref/qcard.png (warm paper, a burnt orange band, a dark
torn outline with nicks, a torn lower lip, corner tacks; its edges repeat, css `round`) and the answers qans*.png
(cream, amber picked, green right, red wrong; brown outline, light rim, shaded bottom). css/climb-ref.css uses them,
hides the kit frame drawn on the card's ::before, gives the "?" badge a gold ring and the pick a white diamond pointer.

### 2026-12-18: Title view without the waterfall, small life in the valley; Ember's feet held still
The owner: the waterfall needs movement or it looks dead, so use another place in the painting and add small
animations; and Ember steps in place with one foot. The title now shows a closer view right of the waterfall (phone:
the snowy foothills and forest under the menu, 3 CSS px a pixel; desktop: the summit, 4-5 px a pixel). The waterfall
code is gone; js/ui/title-life.js adds streaks of mist sliding along the forest, a hawk circling with a wing beat now
and then, and the small flock. Ember's idle frames were each drawn with her legs elsewhere (boots rising up to 3 px):
art/tools/idle-hold.py keeps each frame's upper body (rising at most 1 px) over frame 0's legs, and moves her clothes
layers and Ash's places to match.

### 2026-12-18: The whole UI in the reference's old paper style
The owner, with the reference sheets: every screen's UI must be the same paper style. The shared kit pictures are
redrawn: art/tools/refkit.py (assets/ui/ref: buttons, plaque, panel, tabs, answers, tiles) and art/tools/uikit4.py
(assets/ui/kit4: windows, team menu frame, slots, cards, ribbon, bars) now have dark brown outlines, tan paper rims
instead of gold, cream parchment faces, small dark nail heads and a white gleam on the red, gold and green buttons.
Section lines are brown, the stars everywhere are the paper stars, and a disabled EQUIP stays a softer red.
Sizes and slices are unchanged, so nothing moved.

### 2026-12-18: The map's trail beads are off; cards only
The owner likes the map with just the cards and finds it simpler to design maps that way. `TRAIL = false` in
js/ui/summit-map-draw.js stops drawing the beads and their light-up run; tapping the next stop opens its card at once
again, and a stop reached since the last look just bursts. The bead code and the "dot" tick stay for if it comes back.

### 2026-12-18: The trail runs from card to card
The owner: more circles, and they must lead up to each card at the same place, then on to the next; a rule for every
map from now on (Decisions, and the pinnacle-map-roads skill). Each card is now centred on its mountain top (moved off
only to avoid another card) and the trail is routed through the middle of each card, beads 1.7 apart. The round marks
beside the cards are gone: the next stop's flag and a padlock sit inside the card, and the next card glows.

### 2026-12-18: Bigger, fewer, even trail beads; no star beside a climbed stop's plaque
The owner: the beads should be bigger, fewer and all one size, and the extra star beside each card is not needed. Beads
are now 17-21 px, 2.3 beads apart, and a just-lit bead flashes pale instead of swelling. A climbed stop has no mark; its
plaque sits on the trail's end, and beads under any plaque are neither drawn nor waited for when the trail lights up.

### 2026-12-18: The map's paper and stars drawn after the Summit Map reference
The owner: the paper and the stars must look like the reference, nothing else. art/tools/paperplaque.py now draws a soft
peach card (thin brown outline, light top line, warm rim, a brown band along the bottom, corner curls; 9-slice, one
pixel a CSS pixel) and two stars: fat rounded gold with a dark outline, light upper left and orange lower right, and a
flat taupe one for stars not won. The plaques are larger, with the names in Fredoka (self-hosted, "Pinnacle Round"),
and a climbed stop's mark is now the big gold star itself, as on the reference.

### 2026-12-18: The map's trail is round beads that light up, ticking, to the next stop
The owner wanted the small trail dots as bigger circles between the cards, and a tap on the next stop to light the grey
ones from the team's place up to it one by one in yellow, with a tick each. The trail is now 12-16 px pixel beads (gold
where climbed, grey to the next stop, darker beyond; sized from the card's scale, kept clear of the stop marks, and the
plaques and faces keep off the next stretch). Tapping the next stop lights them at 11 a second, each with the new "dot"
sound (a wooden tick and a bell note, a step up the D major scale each, art/sfx/sounds_ui.py), bursts at the stop, then
opens its card; it stays lit while the card is open or the stop is chosen. A stretch climbed since last look ticks too.

### 2026-12-18: The level map's plaques are old paper
The owner: the mountains' cards in the reference are more like old paper. The stop plaques, and with them the map's
title, star count, gear and Back, are now a parchment card with a burnt brown edge and round corners
(assets/ui/ref/paper.png, drawn by art/tools/paperplaque.py; its middle repeats so the mottling never stretches). Stars
not won yet are faded into the paper instead of grey.

### 2026-12-18: The level map is a close-up card, after the owner's "Summit Map" reference
The owner: redesign the maps that show the levels so they feel alive and impactful; zoom in on a part of the map with
a few mountaintops, forget the jeep and most of the rest. The map is now one card (js/ui/summit-map.js): a close-up
of the map's painting in a wooden frame, in whole pixels (js/ui/summit-map-draw.js), the map's name on a plaque over
it, its stars top left, the menu's gear top right, Back on its foot. The stops sit on the mountain tops along one
trail of pebbles (gold as far as climbed, a glint running to the next stop), each with a round mark (gold star,
glowing flag, padlock) and a plaque with its name and three stars, placed clear of each other; the team's faces stand
where it got to. A tap squashes the mark, bursts sparkles and opens the summit card as before. Back from a climb, the
new stretch of trail fills gold pebble by pebble. The maps either side peek in; tap or swipe to turn. Each map's view
and stop spots: js/data/summit-maps.js. Gone: the jeep, pins, map fit and map effects (map-road, map-pins, map-fit,
map-fx, map-ground) and the bottom name plate; roads.js and rules/road.js stay for their tests. A short screen (a
phone on its side) scrolls the card. Screenshots: `ALL=1 PEAKS=fernhill:7 node tools/qa/mapshot.js qa-out <map>`.

### 2026-12-18: The title is the game's own living scene
The owner: the title looked copied from the reference picture, its two children aren't in the game, and nothing moved.
The copied picture (assets/title-day.png) is gone. js/ui/title-scene.js draws the title from the game's own art:
Greenvale's valley, its camp ledge, and the real small Onyx and Ember (Ash on her pack) looking out at the peak. They
breathe and now and then look up or drink; the summit flag flutters, snow blows off the peak, the waterfall pours,
clouds drift, birds cross. Phones frame the waterfall and lake (the menu covers the summit), desktops the summit.
Replaces title-fx/-survey/-sky; climber select and profile show the valley behind them too.

### 2026-12-17: Crisp frames on iPhones and Safari
The owner's iPhone showed every kit frame (title buttons, lobby windows, the map's plate and arrows) smeared and
blurry: Safari smooths CSS border-images whatever image-rendering says (WebKit bug 169440), and the kit's pictures are
tiny. js/ui/frames-apple.js, on Apple's browsers only (?frames=apple anywhere), redraws each frame picture 8x with
hard pixels and moves the nine-slice cut half a pixel inward on stretched sides; checked identical in Chrome and crisp
under forced smoothing and in WebKitGTK. Open: on the home-screen app the screens stop short of the bottom and the
cream page shows in a strip (iOS standalone; not reproducible here).

### 2026-12-17: Greenvale's climb in the reference's look: lavender column wall, wide backdrop
The wall is now the reference picture's cliff (lavender stone columns, sunlit tops, moss), painted from crops of it and
made seamless; the camp ledge is recoloured to match; the backdrop is one wide painting (sky, snowy peaks, waterfall,
stone bridge, forest) that no longer shows mirrored copies on desktop. Other maps keep their art. Next (after the Dec 30
PixelLab reset): climbers turned a little toward the wall, a test clip on Onyx first.

### 2026-12-17: Flamingo ring and royal cape on the small climbers
The last two hidden body prizes are drawn on all 253 frames by art/tools/clothes-wear.py from each frame's skeleton:
a fat pink float round the waist square to the spine (near half in front, far half behind; kept within 17 degrees of
level on upright clips, where a few skeleton estimates tip), its flamingo neck rising at the front; the cape over the
backpack (same back slot as the disco pack) in velvet folds, falling behind the legs to a gold hem, ermine where it
folds over the shoulders. Front views for the wardrobe in art/tools/clothes-front-body.py. All five are unhidden.

### 2026-12-17: Golden puffer, disco backpack and penguin slippers on the small climbers
Three of the five hidden body prizes are back in the draw and the wardrobe. They replace what Onyx and Ember already
wear, so art/tools/clothes-body.py recolours it on all 253 frames (in-betweens included), found by colour and the
skeleton estimate (art/tools/clothes-find.py): the jacket on the gold ramp, quilted and puffed out by a pixel; the
pack as mirror-ball tiles; each boot a penguin. The wardrobe's front views get their own layers
(art/tools/clothes-front-body.py; the mirror ball shows round the climber). The flamingo ring and royal cape stay hidden.

### 2026-12-17: The map's tools readable on a phone
On an upright phone the map's tools (Daily climb, Kit, Climber, Menu) are icon over label on the pixel plaque, but
were 50px tall with a 12/16px rim, so the icon sat on the top rim and the 10px label on the bottom one. Now 62px
with room inside the rim and an 11px label (css/map-ref.css); checked in English and Turkish, 390 and 360 wide.

### 2026-12-17: The summit wears the climb's top corners too; the banner's words fit
The summit now shows the same corner portraits, height pill and pause/radio buttons as the climb and camp
(`.ph-summit` beside `.ph-camp` in the same rules), checked at phone, sideways phone and desktop and in the
two-player prize run. The "Level complete!" banner's words ran past its plaque ("complete!" and "on its way" cut);
the writing now spans the plaque in the picture and is a size smaller (css/summit-banner.css), checked in English
and Turkish.

### 2026-12-17: Camp wears the climb's top corners
At camp the older top bar (name tags, route strip, MENU) showed while the climb has round portraits with hearts in
the corners and pause/radio buttons. The same corner HUD and buttons now show at camp (css/climb-ref.css,
climb-ref-controls.css, climb-status.css: `.ph-camp` added to those rules), the card without its peak as during a
question. On a wide screen the pause and radio buttons sit at the card column's left foot and the column starts
under my partner's portrait, its card scrolling on a short screen; on a sideways phone the card starts under mine.

### 2026-12-17: Map windows: tabs, the day, the Turkish title and date
The mountain card's Fastest/Week tabs had their words on the bottom rim; they now use the kit's tab pieces, padded
(css/wood-ui.css). The daily climb's day sat on a cream plaque squeezed inside its strip; now plain on the strip
(css/wood-ui-daily.css), and in Turkish it is a Turkish date (it was always English; js/ui/kit.js). A long window
name ("Günlük tırmanış") no longer runs under the close button.

### 2026-12-17: Summit goals no longer look crossed out
The summit card's goals (Reach the top, No falls, No hooks used) sit on the gold tile, whose pixel rim is 10px round
and 12px under, but had almost no padding, so the rim's dark line ran through the words like a strike-through.
Padded to clear it (css/wood-ui-climb.css).

### 2026-12-17: The rope radio window without the empty band
The radio window during a question kept css/kit3.css's 34px window padding, made for the older, deeper wooden
frame, so an empty band sat above its heading. It now has room for the clean kit's 16px rim only (20px), and on a
sideways phone covers less of the climb (css/climb-ref-controls.css).

### 2026-12-17: The radio's quick calls fade at the edge on a phone
On a phone the rope radio's quick calls are one sideways-scrolling row, and the card's edge cut a call in half
("Clip…"), which read as broken. The row's right end now fades, and the last call can scroll clear of the fade
(css/climb-ref-controls.css).

### 2026-12-17: css/climb-ref-result.css split off (no change in look)
css/climb-ref.css had grown past 400 lines with today's result fixes; what the card shows once the answers are out
(answer tags, banner, Why?, partner line, pinned buttons) moved to its own file, loaded straight after it.

### 2026-12-17: Camp gear choices clear of their rim
The camp's extra-gear choices (hook, chalk, hint) wear the pixel plaque, whose rim is 12px at the sides and 16px
under; their padding was from the older smooth card, so each description sat on the bottom rim. Padded to clear it
(css/climb-camp.css).

### 2026-12-17: The result card's leftovers from the older card
In the result (css/climb-ref.css): the green/red banner showed the older inked strip's colour round its pixel rim;
the strip behind "Make camp" was the older card's darker paper; "Why?" was squeezed into the thick button rim (now the
answer plaque's thinner one); the partner's name under the result was white on cream.

### 2026-12-17: Who picked an answer: tags on the plaque's top edge
After the answers, the P1/P2 tags sat inside the answer's plaque on the right, and a longer answer ran under them
("Every 4 yea…" on a phone). They now hang small on the plaque's top edge (css/climb-ref.css), so the answer keeps
the whole width; they scale with the card on a desktop.

### 2026-12-17: The "Correct!" ribbon beside the card on a phone on its side
On a sideways phone the card fills the middle of the short screen once the answers are out, and the ribbon sat over
the question for its 2.3 s. It now shows smaller in the strip of scene left of the card (css/climb-feedback.css).

### 2026-12-17: The frame monitor reads a walk by its body (tools only)
tools/qa/monitor.js flagged Onyx's walk as 11-15 px jumps: it followed a walking figure by the middle of its lowest
foot, which swaps between the front and the back foot with each of his longer strides. The drawn figure is placed by
its body (rig-draw.js), so nothing jumped on screen; the monitor now follows a walk by the body too.

### 2026-12-17: No moss hats on the climb (code=245)
The rugged wall's front plants (js/scene/rugged-front.js) sit where the climbers touch the rock; a moss cushion that
landed on Onyx's head read as a green hat. Each rig's last drawn frame now keeps its head box (the top two fifths of the
figure, `lastDraw.head` in js/scene/rig-draw.js) and a front plant over either head is skipped; hands and boots keep
theirs.

### 2026-12-17: The map's mountain card, tidied (code=244)
The docked mountain card (Phase 4) already matches the reference; the screen sweep missed it because the card opens
only once the jeep has parked (tools/qa/screens.js now waits). Fixed: the locked mountains under the docked card
peeked out from its edges (now hidden while it is open, `hideUnderDock` in js/ui/map-fit.js), and "Next stop" was
squeezed into the bottom rim of the name plate since the clean frames (more padding, css/map-ref.css).

### 2026-12-17: The wardrobe shows the climber facing us (code=243, art=74)
As the owner's reference draws it: the wardrobe paints the climber's front view (south.png) on the rug instead of the
side view's breathing frames, its feet on the same spot. The pieces have front layers (assets/clothes/<who>/front/,
`art/tools/clothes-front.py`): the hats moved from the side layers onto the front hair (the explorer hat and Onyx's
viking helmet made symmetric), the earmuffs and the disguise glasses drawn for the front, Ash's nemes on her head.
No PixelLab used. The body pieces, still `soon`, have none.

### 2026-12-17: The older screens in the clean kit; five body prizes hidden (code=242, art=73)
css/kit4.css now points the windows, buttons (cream, red, green, gold, wood, grey, with pressed states), cards, slots
and tabs at art/tools/refkit.py's clean pieces, so Settings, the forms, the team menu, the map's buttons and the
summit cards match the title. Climber select (css/select-ref.css): the heading on a plaque in the display letters,
the climbers' cards as tiles, bigger Wardrobe and Let's climb. The slippers, flamingo ring, disco backpack, golden
puffer and royal cape are `soon` (owner: hidden until drawn on the small climbers); `drawPrize` no longer breaks when
a rarity holds nothing a climber can wear (Onyx has no epic piece now).

### 2026-12-17: Crisp buttons, panels and tiles (code=240, art=72)
The owner found the title menu "tacky": it matched the reference but looked low quality. The reference look's materials
(assets/ui/ref) had been cut out of the reference picture itself, which is soft and colour-reduced, and the button
slices held strips of the buttons above and below, so each button showed smeared dark bands. `art/tools/refkit.py` now
draws them as clean pixel art (rims in rings, rivets in the corners), shown at whole screen pixels per art pixel
(`--pp` on the title, `--wpp` in the wardrobe, 2 px elsewhere); bolder title icons; the wardrobe's tiles are nine-slices.
Still unlike the reference: the wardrobe shows the climber from the side, the map has no docked mountain card on
desktop, and the older screens (settings, forms, team menu, climber select) still wear the older orange kit.

- 2026-12-17 **Hats and glasses on the small Onyx and Ember** (art=71). The 8 head and face prizes (cone, explorer,
  party, earmuffs, viking, propeller, banana, disguise) are drawn again for the small build: PixelLab drew each once
  on each climber's standing frame (art/clothes/small/<item>_<who>.png, inpaint over the head) and the new
  art/tools/clothes-small.py puts it on every frame by the head (PixelLab's skeleton estimates, now
  art/clothes/skeletons-modcut.json and -redcat.json; clothes-skel.py skips the in-between folders), the in-betweens
  taking their nearer key's. clothes.py no longer derives Onyx's and Ember's layers from Birch's and Juniper's, and
  keeps the index's other climbers when run. Open: the body pieces (slippers, flamingo ring, disco backpack, golden
  puffer, royal cape) still show on no one; they can be won and worn but are not drawn.
- 2026-12-17 **Birch and Juniper taken out of the game** (code=239, the owner's call). Only the small Onyx and Ember
  can be picked; they are the defaults by seat (P1 Onyx, P2 Ember), and a player who had picked Birch or Juniper plays
  their seat's climber. Gone from the avatars too. The painted stand-ins (shown until frames load) now wear Onyx's and
  Ember's colours. Their frames stay in assets/climbers/lumberjack and woman: Onyx and Ember were drawn on their poses
  and the art tools start from them. Also fixed: the climber select's roster faces cropped the front view where the
  tall heads were (empty sky over the small climbers); they now show the avatars. Open: no clothing prize shows on
  anyone until the prizes are redrawn for the small build.
- 2026-12-17 **Redesign: the small Ember** (code=238, art=70). The owner's chosen design "B" (art/reference/
  ember-small-approved.png: chibi, long red hair with blunt bangs, black top, mustard pack, Ash lying across the pack
  and her shoulder) replaces the tall Ember in all 151 frames, drawn from that side view on Juniper's skeletons refitted
  to the short build (`--retarget`, `--arm 1.4` for the climb), with a front view from the rotation and a 32 px avatar.
  Her own measurements are in js/scene/climber-geo.js (rope ties marked by hand in art/tools/ties.py, knee line,
  body and boot rows on the wall, pull-up). Ash re-read from the new frames (art/tools/ash.py): her swipe at the strand
  still lines up, so ash-reach.png stays. In-betweens: walk and pull-up in; the cheer's were rejected on two tries
  (wandering poses, then white speech-bubble blobs), so the cheer and the climb play their own frames. Open: her
  clothing layers are out until redone for the small build, as Onyx's; Birch and Juniper are still tall.
- 2026-12-17 **Redesign: the small Onyx** (branch `redesign`, code=237, art=69). The owner's chosen small, chibi Onyx
  (art/reference/onyx-small-approved.png, warmer skin "B"; the lighter "A" is onyx-small-skinA.png) replaces the tall
  one in every frame: all 151 frames drawn from one side view (onyx-small-ref.png, from rotate_image) on Birch's
  skeletons refitted to his short build (art/tools/retarget.py, climber-skeleton.py `--retarget`, `--arm 1.4` for the
  climb so the hands reach the rock), front view and a 32 px avatar from the rotation. He has his own measurements in
  the new js/scene/climber-geo.js (rope ties, knee line, the body's and boots' rows on the wall, pull-up), moved out of
  climber-art.js with Birch's and Juniper's (no change for them). In-betweens: walk, cheer and pull-up in; the climb's
  were all held (the model overshot to big overhead reaches on three tries), so his climb plays its 12 frames. Open:
  his clothing layers (prizes) were made for the tall body and are taken out until redone for his build; the other
  climbers are still tall.
- 2026-12-17 **Redesign: the reference's own materials on every screen** (branch `redesign`, code=236, art=68). The
  title's buttons, the map's plaques, card and name plate, and the climb's question card and answers now use the
  component sheet's cream plaque, panel, red button and answer buttons (css/ref-kit.css, cut by art/tools/refslice.py);
  the climb's question and answers are larger. Side by side with the reference: docs/redesign/exact-pass-compare.png.

- 2026-12-17 **Redesign: the wardrobe exactly as the reference** (branch `redesign`, code=235, art=67). The cabin is
  the reference's own (`assets/wardrobe/cabin-ref.png`, its climber and UI inpainted by PixelLab, art/wardrobe/README.md),
  the climber three painting pixels per sprite pixel where the reference's stands; WARDROBE and name plaques, star and
  puzzle tabs, a four-column board of the sheet's tiles (empty ones with a faint mountain), the card bottom left and a
  big red EQUIP bottom right; picking a piece tries it on. css/wardrobe-ref*.css; materials from art/tools/refslice.py.

- 2026-12-17 **Redesign: mountain selection exactly as the reference** (branch `redesign`, code=234). No bar on the
  map: Back (to the title) top left, a MOUNTAIN SELECTION plaque top middle, Daily climb, Kit, Climber and a new Menu
  under Back; the road as gold dots (js/ui/map-road.js roadDots); locks as white padlocks on dark squares; the card is
  the reference's (plaque, difficulty, height, description, Rewards: three stars, red CHOOSE MOUNTAIN; route numbers
  and the stop pager gone, Fastest climbs kept as a link). css/map-ref.css. climb-ref.css split (controls file).

- 2026-12-17 **Redesign: the climb exactly as the reference** (branch `redesign`, code=233). Every size (not the big
  screen or a phone controller): no bar or route strip; round portraits in the top corners with the hearts and a
  yellow bar (the round's time left); the height in a dark pill; the question card slim at the bottom, "?" and four
  answers without letters; the picked answer gold with a diamond, a second tap (or Enter) locks it in (no Lock in
  button); gear as dark chips (#gearDock), pause and radio as dark squares. css/climb-ref.css; js/scene/loop.js frames
  the climb above the card on a phone on its side too.

- 2026-12-17 **Redesign: the title exactly as the reference** (owner: "make the game look exactly like in the
  screenshots", branch `redesign`, code=232, art=66). The day valley painting is the reference's own title picture,
  its UI areas filled by PixelLab (`assets/title-day.png`); the logo is the component sheet's (`assets/ui/title/
  logo.png`); four big buttons with icons, New expedition red; "2 Players" bottom left (Join, with a big-screen link);
  version and fullscreen bottom right; How to play, profile, account and the app moved into Settings. css/title-ref.css.

- 2026-12-17 **Redesign Phases 3, 4, 5 and the first polish are live** (owner approved; `redesign` merged into
  `main`, code=231): the title menu with Wardrobe, clearer locked wardrobe pieces, the docked mountain card and new
  map markers, the round climber status with the altitude badge and pause button, the Turkish, big-screen and camp
  fixes. Still open: Phase 6 (animation, waits for the owner), gear chip or in the card, a pause button on phones.
- 2026-12-17 **Redesign polish: camp status** (branch `redesign`, code=231). On a wide screen the status row stays in
  the bar's line at camp too, so it no longer jumps when a question starts; the badge steps aside there.
- 2026-12-17 **Redesign polish: big screen** (branch `redesign`, code=230). The big screen gets the round portraits
  and altitude badge, its keys bar and "On the rope" card the kit's ink and cream. Dialogs swept at three sizes.
- 2026-12-17 **Redesign Phase 7 (polish), Turkish pass** (branch `redesign`, code=229). The new screens checked in
  Turkish; the small "Install app" title button and the phone's clock chip fixed so nothing breaks or overlaps.
  climbshot.js takes `QALANG=tr`. Phase 6 (animation) waits for the owner.
- 2026-12-17 **Redesign Phase 5: climbing status and pause** (branch `redesign`, code=228, waiting for approval).
  Round portraits with nameplates and hearts (partner mirrored), an altitude badge, a pause button in the corner on a
  computer that opens the menu (clock keeps running), a tighter card: desktop 71% open (target 70%). New
  css/climb-status.css; climbshot.js has a fixed seed; sheet docs/redesign/phase5-climb.png.
- 2026-12-17 **Redesign Phase 4: mountain selection** (branch `redesign`, code=227, waiting for approval). The
  mountain's card is docked down the right on a computer and is a sheet along the foot on an upright phone; the map
  slides so the mountain stays in view beside or above it. New markers: padlock badges for stops further on, a gold
  glow under the chosen peak. New css/map-card-dock.css, tools/qa/sixmaps.js; sheet docs/redesign/phase4-map.png.
- 2026-12-17 **Redesign Phase 3: title menu and wardrobe** (branch `redesign`, code=226, waiting for approval). The
  title's main paths are full buttons (Continue, New expedition, the new Wardrobe, Settings), the rest one row of small
  buttons; on wide screens the menu stands at the left and the painting is mirrored so the rope team stands at the
  right. Locked wardrobe pieces are greyed with a clear padlock and say where they are won. New css/title-menu.css,
  css/wardrobe-kit4.css; sheet docs/redesign/phase3-title-wardrobe.png.
- 2026-12-17 **Redesign Phase 2 is live** (owner approved; `redesign` merged into `main`, code=225). The slim
  parchment kit, tokens, components, the docked climbing layout and the three usability fixes reach players. Phase 3
  (title menu and wardrobe) starts on `redesign`.
- 2026-12-17 **Engine decision: stay on the current JavaScript and Canvas code** (owner; no Godot or Phaser, no spike).
  Recorded in `docs/redesign/README.md`. The redesign continues: Phase 2 (foundation and climbing layout) is put to the
  owner for approval with `docs/redesign/kit-sheet.png` and `climb-prototype.png`; on approval it merges to `main`.
- 2026-12-17 **Blue explorer design approved by the owner** (branch `redesign`, no game change). The side,
  three-quarter and mirrored faces got the front's friendlier eyes and smile (`*-touched.png` in
  `docs/redesign/characters/blue-rotations/`). The other climbers, the red explorer included, wait: only the blue one
  is being made for now. The test climb clip waits too (owner: not now).
- 2026-12-17 **Character redesign: blue explorer prototype, for approval only** (branch `redesign`, no game change). A
  compact model at 56-58 px and about 2.7 heads (now 84 px, 4.5 heads), made with PixelLab from modcut (one job, 8
  directions), front face touched up by hand. Pictures and raw rotations in `docs/redesign/characters/`; the proposal,
  size-tied constants and plan in the doc "Pinnacle: new character scale and the blue explorer prototype". Waiting on
  the owner: approve the model, and pick the red explorer (lumberjack or redcat). No animation started.
- 2026-12-17 **Redesign Phase 2: the climbing layout prototype** (branch `redesign`, code=225). On a computer the
  question docks along the bottom (answers two by two, gear and Lock in on the right, the result beside the answers so
  the card keeps its height), the status in one row at the top, the radio behind its button: the climb gets 68% of a
  1440x900 screen (was 51%), 51-54% of an upright phone (was 25%). The camera frames the space above the card, and the
  result folds to a strip when the two are too far apart to fit (`qroom`). New `css/climb-dock.css`;
  `tools/qa/climbshot.js` gained `MORE=1` and `STATE=`. Numbers and known gaps in `docs/redesign/README.md`. Not on
  `main` yet: waiting for the owner's approval of Phase 2.

- 2026-12-16 **Redesign Phase 2: slim parchment kit, tokens, components** (branch `redesign`, code=224, art=65). The
  owner's approved redesign moved to a cloud session. `art/tools/uikit4.py` draws the slim parchment kit
  (`assets/ui/kit4`: thin gold rim, studs, no leaves), same sizes and cuts as kit3, so `css/kit4.css` re-points the
  material names and every screen changes at once. New `css/tokens.css` (fonts now stored locally: Barlow),
  `css/components.css` (reusable parts, shown on `docs/redesign/kit.html`), the asset manifest
  (`docs/redesign/ASSETS.md`) and `tools/qa/climbshot.js` (the climb's open space per size). Not on `main` yet.

- 2026-12-16 **Redesign, phase 2 begins** (branch `redesign`, code=223): the owner's references and decisions in
  `docs/redesign/`. Three usability fixes from the audit: the radio beside the climb is readable again (the old dark-panel
  rules in altimeter.css removed) and so is "you" on the climber's card; a caption about the partner's miss says whose it
  is ("Yellow: Wrong answer..."); on a phone on its side the answers go two by two, so Lock in is on the screen.

- 2026-12-15 **Title menu: honey window, narrower buttons** (code=222, art=64). As on the owner's concept, the menu
  window's inside is now a darker honey parchment: a radial gradient, lighter in the middle and shaded toward the
  wood, with see-through pixel specks (`assets/ui/kit3/specks.png`). It sits under a hollow version of the flowered
  frame (`frame-flowers-hollow.png`, uikit3 `hollow=True`), so the cream buttons stand out. The buttons are 84% of
  the window's width and a little shorter.

- 2026-12-15 **The title rebuilt as the concept's sign on the menu** (code=221, art=63). A new tool,
  `art/tools/titlesign.py`, draws one sign into `assets/ui/kit3/title.png` (183x82 art pixels):
  - a two-plank nailed board;
  - PINNACLE as real pixel lettering (Alegreya Black rasterised without smoothing, then outlined, shadowed and given
    a gold ramp and bevel; the font is in `art/ui/kit3/fonts`, OFL; the name stays English);
  - a snowy peak with brown peaks, clouds and pines behind it (PixelLab, styled on the concept's crest:
    `art/ui/kit3/peaks.png`);
  - leaves and flowers over both ends.
  `css/kit3-title.css` shows it at 2x (3x on a big screen) and hangs the menu window right under the board, its top
  beam tucked behind it, nearly as wide as the sign. A short landscape screen shows the board alone. The slogan is
  left off the title, as on the concept. The earlier lantern sign is removed.

- 2026-12-15 **Visual Redesign 2.0: the UI is illustrated pixel art** (code=220, art=62). The owner's brief asked
  for the components themselves to be rebuilt, not decorated. `art/tools/uikit3.py` draws every piece pixel by pixel
  into `assets/ui/kit3` (palette sampled from the reference; grain tiles without seams):
  - the wooden window (mitred beams with grain and nails; the parchment shadowed against the wood), plus leafy and
    flowered variants;
  - buttons in red (with moss), green, cream and wood, each with a pressed state;
  - item slots (plain, picked red, worn green, typing gold), tabs, a title plank, a ribbon, cards, a bar track and
    gold fill, a carved picture frame and the rule's diamond.
  PixelLab made the corner foliage (styled on the reference), 14 icons (shelves and menu) and the title sign
  (`art/ui/kit3`); three icons are drawn in uikit3. `css/kit3.css` names each material's picture (`--wki-*`); every
  wood-ui rule that sets `background: var(--wkb-X)` now also sets `border-image: var(--wki-X)`, so the whole game
  switched at once. Type is Alegreya Sans (black for titles and buttons), with Alegreya only for the sign.
  Prototypes, compared with the reference:
  - title (`css/kit3-title.css`): the sign with the name in gold, the menu buttons with icons, a short-screen form;
  - summit card (`kit3-screens.css`; the name is now the plaque, the difficulty the ribbon): framed art, starred
    rewards between dividers;
  - wardrobe: plank sign, icon tabs, sunk slots, a real "Collection progress" bar, Equip with a hanger.
  The daily climb (`kit3-map.css`) and the climb's result banners and Why? (`kit3-climb.css`) follow. Nothing in the
  game logic changed. The old kit (`assets/ui/kit`, uikit.py) is only read by the wardrobe's older art now.

- 2026-12-15 **UI made to the owner's reference images** (code=219, art=61). The kit is now smooth materials
  (`--wkb-*`/`--wks-*` tokens in css/wood-ui.css, Nunito), with vine and flowers (`assets/ui/kit/deco.png`) over the
  windows. Layouts follow the six references, all with real data, nothing fake. **Phone wardrobe**
  (css/wood-ui-wardrobe-phone.css): one framed window, a "Wardrobe" plaque across its top, and the cabin framed inside
  it. Arrow plaques step through the climbers (`pick()` in wardrobe-panel.js; `place()` now measures the room and
  centres the climber). There are big icon tabs, three pieces to a row, and big plaque buttons. **Summit card**
  (summit-card.js + css/wood-ui-summit.css): a "Summit card" plaque, a taller picture, the name ribbon over it, then
  difficulty, the description card, "Rewards" (the three goals as stars) and "Route info" (height, time, hooks,
  questions), then the button and the road. **Daily climb** (kit.js + css/wood-ui-daily.css): the date plaque on a
  wood strip, the route as task cards with a gold bar, and the window names as centred plaques. **Profile**
  (css/wood-ui-profile.css): name ribbon, the climber standing in the green valley, the rank on a gold bar, and the
  numbers as icon rows. **Title**: a dark wooden sign, a gold serif name, flowers either side and the slogan plaque,
  plus plaque-style rank chip, sign-in tag and Back. Fixed: the navy Try on button, and the Kit line "maps · stars",
  which is now translated.

### 2026-12-15 — the whole UI rebuilt as one cozy wooden pixel-art kit, after the owner's reference images (code=217, art=60; session 2)
Owner's brief "complete UI visual redesign" with six reference pictures (wooden frames, cream parchment, plaque
titles, slot inventories, tactile buttons, leafy corners). Built as one kit, then applied to every screen; no
behaviour, handler, state or animation changed.
- **Kit art** (art/tools/uikit.py -> assets/ui/kit/): nine-slice pixel pieces drawn from their depth into the shape:
  carved wood frame, cream plaque (+pressed), red and green buttons (+pressed), slot and gold slot, light card, wooden
  track, name ribbon; and wood-deco, the frame with an ivy sprig over its top-left corner and a meadow-flower tuft at
  its bottom right (PixelLab create_image_pro after crops of the owner's picture, cleaned to art/ui/vine.png,
  flowers.png). Drawn at 2 screen px per art px with border-image (the box's border stays 0, so sizes don't move).
- **css/wood-ui.css** (tokens, windows, plaques, buttons with pressed states, choices, close, tabs, map tools,
  inputs, On/Off toggles, sliders), **wood-ui-screens** (title: a wooden sign with the name in gold under the peak, the
  slogan on a ribbon, the menu on a decorated board with New expedition red; top bar; climber select with the name on a
  ribbon and Let's climb green; team menu; settings; window names on plaques), **wood-ui-map** (name plate, stop tags as
  plaques with the next one gold, camp sign, the mountain card with a framed picture, the name on a ribbon, stats on
  cards and the way up green), **wood-ui-wardrobe** (Wardrobe plaque instead of the painted sign, board, tabs, shelves,
  slots, portraits, piece card, Try on cream, Equip red, merge bench), **wood-ui-climb** (after the climb's files: the
  question card a wooden window, answers plaques, chosen gold, right green, wrong red, clock a wooden track, Lock in red,
  camp gear, summit cells, prize card, climber cards and stage plate as plaques). Replaces css/paper-ui*.
- Font: the game's own Jersey 15 for everything in the kit (Pixelify Sans was tried: its capital C closes into an O).
- Not in the game, so not drawn (the references show them): levels/XP, stats (stamina, strength, luck), daily goals
  with rewards, gems and chests, star currency. Stray files from a mis-run check sit at the container root
  (/paper, /v-play.json, /v-prize.log); outside the repository.

### 2026-12-14 — every screen on the climb's old paper: map, its cards, menus, title panels, wardrobe (code=216; session 2)
Owner: make the wardrobe and the map consistent with the climb's UI (the latest look). New css/paper-ui.css +
paper-ui-screens.css, loaded after controls and before the climb's files (so the climb keeps its exact look):
- the postcard tokens moved to the climb's: `--pc` paper #efdcae, `--pcInk` brown ink #3a2414, a deeper red;
- cards, popups, menus, title panels, the map's name plate and the wardrobe's board are the climb's sheet (grain,
  mottling, burnt edge, ink outline, corner rivets) and use its book serif (Alegreya, now also 500 and italic);
  small labels are the climb's italic line instead of spaced red capitals;
- buttons are the climb's plaques (main action red like Lock in, others paper), choices and tabs gold when chosen,
  close buttons and arrows paper plaques, the stop tags and card tags ink like the climb's clock;
- wardrobe: tabs, shelves, tiles, the piece's card, Try on (paper) and Equip (red), the merge bench; the cabin
  painting, the wooden sign and portraits unchanged. Rope radio header and calls too.
Checked with screen sweeps at phone and desktop (title panels, map, Daily climb, Kit, mountain card, team menu,
wardrobe, merge, prize cards, climb): no errors; the climb's own screens unchanged.

### 2026-12-14 — the pull-up over a ledge gets its in-betweens; held pairs redrawn (code=215, art=59; session 2)
- Mantle: 8 pairs × 4 climbers drawn (`OPEN` clip: no wrap); the model drew a white dust streak under the figure, now
  cut off by `clean()` in inbetween-install.py (patches not touching the keys). Played by rig-draw.js's pull-up, all
  three per step (from how far it is between two frames). 4-8 of 8 pairs per climber pass the checks.
- 29 held pairs redrawn with `--seed 29 --only …` and a stricter cheer action: climb now 9-11 of 12 pairs per
  climber, walk 5 of 6, cheer 3-8 of 8 (Ember all 8). ash.json rerun.
- Before/after footage (phone, side by side, real time and half speed): climb, pull-up, the dove's delivery.

### 2026-12-14 — the characters' and objects' own animation: drawn in-betweens, the dove's wing beat, the box on a pendulum (code=214, art=58; session 2)
Owner's brief "complete character, object & game animation redesign": the figures jumped between too few poses
(camera and parallax were secondary). ANIMATION_BIBLE.md §4 "Pose density"/"In-betweens" and §14 (the audit table).
- **Measured** every clip by how far the outline moves per frame (worst limb): walk 7.1 px, mantle 6.7, look 7.0,
  raise 6.6, cheer 4.3 (max 9.3), climb 3.9, the dove's wing beat 8.7 (max 15).
- **Drawn in-betweens** (art/tools/inbetween.py: PixelLab `animate_image`, both keys pinned, 3 per pair; ~340 pairs
  incl. retries) and **installed with checks** (art/tools/inbetween-install.py: align to the keys' shared body, steady
  the shimmering detail to the keys' pixels and palette, reject a pair with >3% foreign colours or a pose detouring
  >6 px off the way between its keys; a rejected pair holds its key, as before). Keys untouched, so the characters
  look the same. Played by js/scene/inbetween.js: climb all three (12 → 48 poses, rise eased through the half), walk
  and cheer the middle one. Idle in-betweens all rejected (puffs, symbols). Clothing entries for every in-between;
  ash.json rerun for Ember's cat.
- **Dove**: 8 keys (kept in art/birds/dove-keys) → 27 frames, fps 40 (same beat); worst-limb step 8.7 → 3.8 px.
  The carried box is a damped pendulum from the talons (`swing()`), the dove pitches with its flight (`birdPitch`).
- Checked: play.js 4 seeded runs (no new jump/tie flags; wall jumps 0), capture sheets of climbing and the delivery.
- Open: look, raise, sit in-betweens (the next biggest steps). climber-art.js is 533 lines (was 511): split it when next touched.

### 2026-12-14 — the animation standard: audit, ANIMATION_BIBLE.md, the pinnacle-animation-standard skill, fixes (code=213; session 2)
Owner's brief "global animation system, animation redesign & reusable AI skill".
- **Audit** (ANIMATION_BIBLE.md §13), measured with tools/qa (play.js monitor over seeded runs at phone and desktop,
  capture.js sheets, per-frame camera logs) and the sprite sets. Found: the walk slid its feet (13 fps at 46 px/s);
  walk/work/belay/cheer started mid-cycle (frame from the shared clock); the reach back after a fall past a camp slid
  ~125 px sideways in a frozen climbing frame; the camera's keep-in-view carry jumped 50-110 px a frame in falls; the
  valley slid across as fast as the wall (no depth) while clouds didn't move across at all.
- **Fixed**: WALK 54 px/s with the clip at speed ÷ 6 px a frame (walkFps per walk); `Rig.clipF` starts action clips on
  frame 0 (draw and sounds); a mostly-sideways move on the wall shows the dangle frames (swinging across on the rope),
  long traverses up to 1.4 s, and the reach waits for a swing toward the rock; camera carry ≤ `CARRY` 1100 px/s;
  parallax across `PAR` (valley 0.25, clouds 0.35, art.js `parX`), clouds a little more depth up/down.
- **The standard**: ANIMATION_BIBLE.md (principles, tempo bands, pixel rules, characters, rope, camera, parallax,
  environment, effects, UI motion, the PixelLab workflow, the QC checklist, the audit); the project skill
  `.claude/skills/pinnacle-animation-standard` (procedure, numbers, never-list); CLAUDE.md now sends any work on
  something that moves to it; pinnacle-climber, pinnacle-map-art and pinnacle-qa point to it.
- **Tools**: tools/anim/frames.py checks a clip's frames (canvas, hard edges, ground drift, duplicates, loop seam,
  colours, and against a comparable clip: size, density, palette, outline); the frame monitor's jump flags now say
  which move was under way.
- Left as known (bible §13): camp kneel/work/raise middle shifts (would need new in-between frames for every
  climber), the strong rope jerk (decision), zoom steps (crisp pixels, eased by a CSS scale).

### 2026-12-14 — no "SUMMIT!" title over the middle any more (code=212; session 2)
Watching the summit in a recording, the old centre title "SUMMIT!" with its height (moves.js arrive) still came up
over the new banner. At the summit arrive() now only plays its sound and the cheer; the golden banner (runSummit) is
the celebration, with the confetti. Camps keep their title.

### 2026-12-14 — the bird's delivery and the summit's celebration, after the owner's storyboards (code=211, art=57; session 2)
Owner's brief "bird delivery & celebration redesign" with two storyboards (arrival, hover, landing, departure; a
"Level Complete!" golden banner near the top). The item reveal (the prize card, the prizes flying out) is unchanged.
- The bird is now a white dove as in the storyboard (assets/birds/dove/0-7.png: PixelLab, drawn from a crop of the
  storyboard in the eagle's style, art/birds/dove-ref.png, its wing beat animated from it; `BIRDS.dove`, birdOf() →
  "dove"; the golden eagle is kept in BIRDS). The package is a gift box (assets/prize/giftbox.png, PixelLab from the
  storyboard; the old bundle moved to art/prize/bundle-old.png).
- js/scene/delivery-flight.js: the flight as continuous movement, all a function of time so both devices agree:
  arrival on a curve, slowing (0-2.4 s), hover beating fast (to 3.2 s), lowering the box (to 4.4 s, the touch),
  letting go (4.65 s) and climbing away right on a curve (to 7.3 s); the box hangs under the talons, leaning with
  the flight and swinging less as it is lowered; on touching: the snow puff, a squash, a hop and a settle, gold rays,
  sparkles for ~3 s; white speed lines behind the bird. Untying opens at 4.9 s (PRIZE.land 4.2 → 4.9). Opened, the
  box's lid hops off and lands tilted beside it (delivery.js, LID rows).
- The celebration: js/scene/banner.js + css/summit-banner.css replace the "TOP OF THE WORLD!" title over the middle:
  a golden ribbon banner (assets/ui/banner-gold.png, PixelLab from the storyboard) with a gold star
  (assets/ui/star-gold.png), "Level complete!" and "A gift is on its way!", gold rays and sparkles, confetti; it
  drops in from the top, the star pops, it holds and lifts away (4.6 s), before the bird comes. Desktop: near the
  top over the sky; an upright phone: just under the summit's ledge (its sky is too short to fit it above the
  climbers).
- Camera: at the summit a phone now centres the pair (as a wide screen does), so the delivery between them is in view
  (it was at the screen's right edge).
- Checked: the flight frame by frame at phone and desktop, the banner on arrival, untie and the lid, the prize card;
  rules tests (one test's expected value rounded: 7300.000000000001), check.js, i18n, play.js seed 3 phone.

### 2026-12-14 — the climb's cards as old paper, closer to the reference (code=210; session 2)
Owner, comparing a frame of the video with the reference: "that almost looks like a piece of paper or a scroll ...
what you built is more modern and 3D". New css/climb-paper.css + climb-paper-text.css, loaded last, over the question,
result, camp, summit and prize cards: the sheet is drawn on the card's ::before (mottled grain and blotches as SVG noise,
burnt edges, a thin ink line, torn a little by the #paperEdge SVG filter added to index.html) with a rivet in each
corner (::after); the peak stands on a tab of the same paper; answers, Lock in, Skip, the clock and the result banners
are flat plaques with an ink outline (no gradients or bevels); the lettering is the book face (Alegreya) throughout,
larger, as in the picture. The clock reads "Time left: 50s" under a minute (`{n}s`, Turkish "{n} sn").
CSS only apart from that clock text; checked answer, locked, right, wrong, split, camp, prize and summit at phone and
desktop.

### 2026-12-14 — the "what's new" TikTok (session 2)
The owner asked for a video of everything changed, without before footage: 90 s, 1080x1920, 12 changes each as a
caption over real gameplay (the climbing screen, pick and lock in, Correct!, the rugged wall, camp with the cheer and
Skip, Missed!, the keyboard on desktop, the summit's eagle and untie, the prize card, the summit card, the Cozy
Basecamp wardrobe on a phone and desktop). Footage recorded through test.html with the P1 screen cropped out, the
wardrobe by tools/qa/beforeafter.js. No code changed.

### 2026-12-14 — prize card on parchment, climbers cheer, Skip at camp, rugged wall kept (code=209; session 2)
Owner: "Let's go ahead with these, I like the new wall".
- The prize card over the scene (js/ui/reward-card.js) on the parchment with the snowy peak, the rarity's colour as a
  keyline and glow, the name in the book face, Wear it red (css/climb-prize.css).
- Climbers cheer with their existing art (no sprite changed): every climber whose right answer took them up raises a
  fist on the wall (the "yes" clip; before, only when both were right), and on reaching a camp both cheer on the ledge
  before putting the tent up (js/scene/director.js).
- Camp: a Skip button beside "Climb on" (leader only): the gear is restocked and no extra piece is taken
  (js/rules/actions.js campPick("skip"), log "Rested at {camp}. Gear restocked.").
- The rugged wall is kept (Decisions); the classic wall stays reachable with ?wall=classic.
- Checked: Skip on a phone (next pitch starts, gear restocked, no extra), the arrival cheer, the prize card at phone
  and desktop, rules tests, check.js, i18n, play.js seed 3 phone and seed 5 desktop with no errors.

### 2026-12-14 — the summit's cards on the climb's parchment (code=208; session 2)
The last reference picture, "Level Completed! Your reward": the summit already has its golden eagle bringing a gift,
so only the cards changed (css/climb-summit.css): the gift, "Untie it together!", "Your prize!" and the summit's
grade and numbers are on the parchment with the snowy peak on top, the title centred in the book face, the prize
lines as plaques, the numbers in navy tiles, the main button red. On a desktop the summit column is a grid, so the peak
sits at the foot of its first row (on the card). CSS only; checked untie, pick and the summit card at phone and desktop.

### 2026-12-14 — the climbing UI redesigned after the owner's reference pictures (code=207; session 2)
Owner's brief "climbing gameplay UI redesign", then "I want stuff to look like it does in the pictures I sent you".
Only the UI changed: nothing under js/scene, js/rules, js/net, assets or art (the scene, camera, sprites, questions,
scoring and sync are untouched; before/after screenshots compared).
- HUD (js/ui/climb-hud.js, css/climb-hud.css): the team's cards, a framed portrait, name, a row of hearts (the team's
  hooks left; shared, so both rows match) and how each answer stands (thinking, locked in, right, wrong; the card the
  round waits on glows); the route as a thick gold trail, grey ahead, round nodes, tents at the camps, a gold peak
  where you are, a big snowy peak at the summit; a parchment level tag "Stage 1 – Stonehorn". Phone: cards side by
  side left of the radio/menu/sound buttons, the trail under them.
- Question card (css/climb-panel.css + css/climb-card.css): parchment with a dark frame, a pixel snowy peak standing
  up out of its top edge (#main::before: inside the card it would be clipped where a desktop card scrolls), the
  question large and centred in Alegreya (Google Fonts, has Turkish), the answers one column of plaques with centred
  words (the letter kept out of sight for screen readers and keys), the chosen one gold with a ▶, a dark clock bar
  "⧗ Time left: 0:49" (red under ten seconds), the gear and Lock in, and on a phone the two climbers' status cards
  ("✓ Answered!", "⏱ Waiting…"; #partnerTxt kept for screen readers). On a desktop the HUD cards say it instead.
- Result: a ribbon over the scene once per round (js/ui/climb-feedback.js): "Correct!" with gold rays and "+1 pitch",
  "Missed!" with a shake, amber for the rope/hook cases; never takes a tap.
- Keys (js/ui/climb-keys.js): 1-4 or A-D pick, Enter locks in / goes on, H hook, C chalk, T hint; each only clicks
  the card's own button. A dark keys bar along the bottom on a desktop with a mouse.
- Camp card (css/climb-camp.css): the same parchment and peak, the extra gear as rows with their pictures (the hint
  row's picture is gear-hint.png). No Skip: the camp's pick is part of the rules, left as it is.
- Checked: rules tests, check.js, i18n 0 missing, play.js seed 3 phone and seed 5 desktop with no errors, keys test,
  both players / right / wrong / split / camp at phone and desktop.

### 2026-12-14 — rugged wall, toned down: a broken edge, not boulders (code=206; session 2)
Owner: the boulders were "way too extreme ... it almost looks like fins sticking out". `bulge` (js/scene/rugged-wall.js)
is no longer three rows of round boulders up to 50 px out: it is a low broken rock edge, about 7 px out on average
(2 to 18), wandering slowly with smaller breaks, held a few rows then stepping, so it reads as fractured rock. Where
any rock stands behind the face there is no edge line (cliff.js), so the climbing line never shows as a ruled line.
The front plants and stones are unchanged. `?wall=classic` still shows the old wall.

### 2026-12-14 — trial: a rugged wall (code=205; session 2)
Owner: the climbing wall reads as a straight line; try making it a natural, rugged mountain "without changing the
climb animation", and keep the old wall so the trial can be reverted.
- **How to go back**: `?wall=classic` in the address (remembered on that device; `?wall=rugged` switches it back), or
  set `RUG.on`'s default in js/scene/rugged-wall.js to false for everyone. Off, the wall is painted exactly as before.
- js/scene/rugged-wall.js (new): `bulge(wy)` boulders bulging out left of the climbing line, three overlapping rows of
  different sizes (squarer on top, rounded under), none round the camps, the summit or the foot; `bulgePx` shades them
  from the map's own rock painting (as bright as the face where they meet it, darker as they curve away, lit or
  mossy or snowy tops, dark undersides, the map's ink outline). `VEG`: each map's plants (green/jade grass and moss,
  canyon and ember dry, frost and aurora snow).
- js/scene/rugged-front.js (new): `drawWallFront`, after the climbers in paintView: tufts, moss cushions, stones (in
  the rock's own colours), vines, snow pillows, small and sparse at the climbing line, so they overlap a hand or boot
  now and then. Cached small pictures, a few per screen.
- js/scene/cliff.js: the chunk painter starts left of the line by the bulge and paints it; where a boulder stands
  behind the face there is no edge line (it read as one straight seam); `wallRGB` exported; the classic slab wall's
  features moved unchanged to js/scene/wall-features.js (cliff.js back under 400 lines). `chunkKey` includes RUG.on.
- Tried and dropped: shelves and hollows drawn onto the face (the paintings have their own; drawn ones looked stuck
  on). Snow caps on only half of Aurora's/Frost's boulders (on all, they stacked up like a ladder).
- Unchanged: the climbers' frames, positions, holds, rope, camera, timing. play.js seed 3 phone: no errors.
- test.html's mountain list offered Mossback (gone since code=198): now Fernhill.

### 2026-12-14 — the Basecamp's climber at twice the size (code=204; session 2)
Owner: "the character is way too small for that cabin". The climber is drawn at two of the painting's pixels to each
of the sprite's (`SIZE` in js/ui/wardrobe-panel.js; a whole number so the pixels stay square), nearly as tall as the
window as in the reference. The phone's view of the cabin starts above the tallest climber's head (`HEAD`); on a short
wide screen the floor sits lower rather than cut the head off. "Trying on" sits on the rug at the feet (over the head
it ran off the top of a phone). The 80 wardrobe checks pass at all four sizes.

### 2026-12-14 — the wardrobe becomes the Cozy Basecamp (code=203, art=56; session 2)
Owner's full redesign from their reference picture: the wardrobe as a cozy mountain cabin, the climber on a rug before
a window onto the peaks, the equipment board on the right, the piece's card with TRY ON and EQUIP.
- Art (PixelLab, 25 generations; prompts and how in art/wardrobe/README.md): `assets/wardrobe/cabin.png` (458x256,
  the reference picture as a reference image), `sign.png` (a blank hanging signboard), `floor.png` (its floorboards).
- js/ui/wardrobe-panel.js: the cabin painting with the climber drawn on its rug at the painting's own pixel scale
  (`CABIN.foot`, the 96 px frame's feet), three lantern glows flickering in steps (`CABIN.lamps`), the sign, the
  climbers as framed portraits, the pieces found (hanger, 9 / 14), close. `place` lays it out: wide, the painting
  covers the screen raised so the floor line is at 80% (its floorboards carried on below), the board on the right, the
  card on the floor; tall (phone, tablet upright), the cabin a window at the top, the board below, the card at the
  foot; short wide (a phone on its side), the card under the board (`data-compact`).
- js/ui/wardrobe-grid.js: the shelves as drawn marks (new icons in icons.js: hanger, hat, glasses, shirt, backpack,
  ring, boot, paw), tiles (rarity foot, ×n, tick, new corner, padlock on the ones still to win), and `infoHtml`: the
  piece, its line (new `desc` for every piece in js/data/wardrobe.js, with Turkish), its rarity, where its copies
  are, TRY ON (only the picture changes: `W.try`) and EQUIP (TAKE OFF / TAKE FROM {name} as before); nothing picked:
  the climber and their worn pieces (tap to take off). Picking a tile no longer puts it on the climber by itself:
  TRY ON does.
- css: wardrobe.css (cabin), wardrobe-grid.css (board), new wardrobe-card.css and wardrobe-layout.css.
- Kept: outfits per climber, copies, taking from another climber, Ash's piece only on Ember, "New", the merge bench
  (on the board), collection count, close/Escape. Tested end to end at 390x844, 1440x900, 844x390 and 768x1024
  (80 checks: pick, try on and off, equip, take off by chip, take from another climber, shelves, a full merge,
  close; no sideways overflow; the climber never under a panel; the card's buttons fully on screen).

### 2026-12-13 — design audit: the before/after video and its recorder (session 2)
- tools/qa/beforeafter.js records the screens the audit changed (wardrobe and merge on a phone and desktop, title
  bar, map tools, team menu, desktop top bar, summit card), each played the same way, as video + marks + stills:
  `node tools/qa/beforeafter.js qa-ba/before`, change, then `qa-ba/after`. Listed in the pinnacle-qa skill.
- The owner's before/after TikTok (91 s, 1080x1920, nine fixes each as BEFORE then AFTER) was cut from its footage
  recorded before part 1 and after part 2. The codebase skill now maps the wardrobe files and css/controls.css.

### 2026-12-13 — design audit, part 2: one set of controls, corners, labels and motion (code=202; session 2)
The rest of the audit's plan (see part 1 below for the findings' letters):
- **C1, one close button and one tab style**: `.xbtn` (css/controls.css) on the map's tool cards (kit.js), the summit
  card, the team menu, the profile and the radio; the summit card's records tabs are `.seg`, as the wardrobe's are.
  Checked and kept: the gold ring on "Let's climb" / "Back to the climb" in the audit's screenshots is the keyboard
  focus ring (the test focused them), not a second button style.
- **C2, corners**: the owner's call was open; the audit's recommendation is taken: every postcard card 6 px, a button
  or box on one 4 px (css/postcard.css, postcard-map.css, postcard-phone.css), fields stay underlines. The summit card
  keeps the 16 px the owner asked for, as the one "destination" card.
- **V1, title top bar on a phone**: the "Sign in to save progress" bubble ran over the profile chip's points; under
  520 px it's a red dot on the account button instead (css/map-cards.css).
- **U1, the map's tools on a phone**: labels small under the icons instead of hidden (Daily climb, Kit, Climber).
- **V2, corrected**: the team's name, code and players were already one card; what read as clutter was the three tool
  cards beside it. They are now one strip with rules between (css/controls.css), the open one printed solid.
- **A1, whole-pixel motion**: the summit card bobs in 1 px steps (`steps(5)`); cards rise in without the 0.985 scale
  that blurred pixel edges on the way in (css/motion.css `m-card`).
- **U2, corrected**: the team menu's three actions are already pinned in its footer; no change.

### 2026-12-13 — design audit, part 1: the wardrobe as a fitting room (code=201; session 2)
Owner asked for an honest design audit ("what makes it look AI-generated"), then "Lets start, remember to document
everything", with a before/after video to follow. The audit's findings (W = wardrobe, V visual, U usability, A motion,
C consistency) and what was done about each:
- **W1, the wardrobe was another app's style** (dark gaming panel, yellow pill tabs, green tag, rarity glows, seven
  corner radii, a typed ✕). Now two postcard cards on the climber-choice sky: cream stock, the navy rule inside the
  edge, navy ink, red labels, 4-6 px corners. css/wardrobe.css, wardrobe-grid.css, wardrobe-merge.css rewritten.
- **W2, the climber scrolled away as you picked** (the try-on card sat under the long list). The stage card is now
  pinned at the top on a phone (beside the shelves on desktop), and the fitting card (`fitHtml` in
  js/ui/wardrobe-grid.js) sits beside the climber: pick, see it on, "Wear it" right there.
- **W3, three rows of controls for 14 pieces** (shelves, five state chips, a sort). Now one row of shelves, wrapping
  onto a second line instead of hiding off the edge; a fixed order (found first, rarest first, then by name) that never
  makes a tile jump.
- **W4, every piece said "New"**. `unseen` (js/ui/wardrobe-state.js): nothing is new before the wardrobe was ever
  opened (the reward card already showed each prize); after, only what was won since it was last closed. A small red
  corner, no pulsing pill.
- **W5, tiles crowded**. Corrected on measuring: the icons were already fitted by their longer side (the audit's "not
  one scale" was wrong; what differs is pixel density, which needs art). Tiles now show the piece, its name, rarity as
  the colour of the bottom edge (`.r-<rarity>`, deepened to read on cream), ×n only for copies, a tick when worn.
- **W6, unfinished empty state**. Only worn pieces show as chips (tap to take off); pieces still to win are pale
  shapes saying "Win at a summit" / "Climb as Ember".
- **W7, the merge tab explained before it showed**. js/ui/merge-panel.js: one line ("3 spares of one rarity make 1
  new piece") and fine print, the spares, then three square slots, the odds, and the Merge button only once three are
  in; the confirmation scrolls into view on a phone. The merge itself is unchanged (checked end to end).
- **W8, desktop wasted the screen**: the stage column 360 px with a 300 px stage, tiles at 112 px, names under the
  portraits.
- New css/controls.css: one close button (`.xbtn`, the pixel X) and one tab style (`.seg`) for the whole game (C1;
  the rest of the game moves onto them in part 2).
Before/after footage: scratchpad tk2/rec.js records both from one script (`node rec.js before|after`).

### 2026-12-13 — the summit card floats, with rounder corners (code=200; session 2)
Owner: "some kind of animation where it looks like its floating. Also make it a bit rounder". Once it has arrived the
card bobs 5 px on a 3.6 s loop, its drop shadow lengthening and softening as it rises (off with reduced motion).
Corners rounded: the card 16 px, picture and button 10, badges, arrows, pips and tabs a little. css/summit-card.css.

### 2026-12-13 — the summit card, redesigned (code=199; session 2)
Owner: summit cards "visually unclear, overly crowded"; wants each mountain to feel like a destination, clarity
first. One card everywhere a mountain is chosen: js/ui/summit-card.js (`summitCard`), css/summit-card.css.
- Top to bottom: the mountain's picture (cut from the map's own wide painting around its peak, so each looks like
  itself), "Stop 2 of 5" or "Summit", a state tag (Next stop / Climbed / Locked); the road's stops as marks with ◀ ▶
  to step through them; the name large; map and height; the description; one row of numbers with pixel icons (time,
  hooks, questions, difficulty); stars won and the three goals; one button (Set off / Climb again / Choose {m}).
  Fastest and the week's records moved behind a "Fastest climbs" link.
- Locked stops now open a card too (grey picture, padlock, "Climb {m} to unlock" / "Complete {map} to unlock", no
  button). The phone steering the big screen shows the same card compact. A phone on its side gets two columns, so
  the button never scrolls away. Old .wpfacts/.mfacts/.rmeta rules removed. New icons: clock, ask, lock.

### 2026-12-12 — Mossback is the starting camp; the jeep waits until you tap the next mountain (code=198, art=55; session 2)
Owner: "I still don't see Mossback as an actual mountain … you see the Jeep by a camp … press that card and the Jeep
will drive there … you will always be by the mountain that you actually cleared, and then you will drive to the next
one." Asked: Mossback becomes the starting camp.
- Greenvale's order is fernhill, pineknoll, stonehorn, bramble, greycrown (five). Mossback's summit, pins, road legs,
  texts and the `MT` fallback are gone; difficulty `d` now spreads over all 35 stops; profile stars count only live
  mountains (an old Mossback climb no longer counts). Tests follow the map's own length.
- Roads retraced: green tall starts at the painted camp up the left (the "Camp" label moved there), green wide's first
  leg goes to Fernhill (44 px of green-wide.png repainted). The other tall maps got `lift` (552; ember 568, aurora
  562) so the waiting jeep sits above the phone's controls (Ember's and Aurora's first drives are short: their first
  mountains are low on the painting).
- js/ui/map-road.js: the jeep rests at the last stop cleared (the camp before any), or at the next one if it already
  drove there on this device. `roadGo` (a tap on the next card in map-panel.js) drives it there and opens the card on
  arrival; the card stays shown during that drive. Progress made elsewhere (partner, TV) is still caught up on the next
  look. Checked at 390x844 and 1180x930 on all six maps, camp → Fernhill and Fernhill → Pine Knoll drives.

### 2026-12-12 — a shorter wait after a climb; Ash's pieces for Ember players only (code=197; session 2)
Owner's answers:
- The wait before the next question gives 2 s (was 3.5 s) to read the result once the climb is over
  (js/core/tick.js nextAfterMs; the 7 s minimum for rounds with no climb, wrong answers, stays). Measured, both right:
  lock-in to the next question 13.4 s -> 12.3 s (15.2 s on 2026-12-11 before the frame-timing fix).
- Ash's pieces (the nemes) are only in the summit draw for a climber playing Ember (`drawPrize` takes the climber,
  members[id].char; companion pieces filtered by `fits`). The wardrobe's locked card says "Ash's: climb as Ember".
- No external presentation is planned any more: the demo rehearsal is dropped.

### 2026-12-12 — the shaded strip beside the route is gone (code=196; session 2)
Owner (phone screenshot): the extra bit left of the line looked weird. The near-side rock band added with the
climbing-contact fix (code 186, toned down in 192) is removed from cliff.js; the climbers' hands and boots stay on
the rock through their own placement (climbAt). Decision: no band behind the climbing lane.

### 2026-12-11 — the privacy page says what is really stored and shown (session 2)
Audit SEC-8. privacy.html now says: a team's record (names, player ids, climbers, clothes, online, the round's
answers, progress) is readable by anyone with its team code; rope-radio messages are stored with the answers and
cleared as the team climbs on, rude words starred; leaderboards show the team's name (not the climbers'), with its
code; nothing expires automatically yet; guests can ask for removal by team code, and the GitHub issue is public so
nothing personal should go in it; the word filter and no age check. Open for the owner: a private contact for
deletion requests (an email or form) instead of public issues; automatic expiry of old teams. Press Start 2P stays on
Google Fonts (self-hosting the full font would add ~110 KB to the first load; a subset needs renaming under its OFL).

### 2026-12-11 — a late answer gets a few seconds (code=195; session 2)
Audit NET-4: the round was judged 2 s after the clock, so a partner whose answer was still on a slow line fell. Now,
if a climber who is online hasn't answered yet, the judging waits up to 5 s past the clock (js/core/tick.js LATE_S);
an away climber still gets 2 s. Checked: a timed-out round still resolves; play.js runs; rules tests.

### 2026-12-11 — the climb in step: even frame timing, a little brisker (code=194; session 2)
Owner: the climbing looked a little out of sync. Measured in a climb (scratchpad pace/log.js): the climb clip's frame
is picked by height, a frame every 2 px, eight to a hold; at 650 ms a hold a frame lasted 81 ms, which no whole number
of 60 Hz refreshes makes, so frames showed for 67, 83 or 100 ms in turn. The camera was smooth (a dead zone, then an
eased follow) and the 6 px sprite steps on the pull are by design (gripping hands stay on the rock).
- HOLD_MS 650 -> 533 (js/scene/moves.js): each frame exactly four refreshes (66.7 ms); a run's first and last moves
  at x1.25 (five refreshes). Measured after: frames 67 ms but for a few around hitches (the game's own frame drops,
  e.g. a wall chunk painting; an empty page refreshes evenly).
- Pacing as measured, both right: lock-in to the next question 15.2 s -> 13.4 s (beat 1.4 s, climb 9.0 -> 7.9 s, then
  about 4 s to read the result: tick.js nextAfterMs, n x HOLD_MS + 3.5 s).
- Checked: play.js seed 3 phone and seed 7 desktop: no errors, no wall jumps; rules tests.

### 2026-12-11 — a word filter, an update prompt, and the cache cleaned (code=193; session 2)
Launch items from the audit (SEC-9, NET-5, NET-8).
- **Word filter** (js/rules/words.js, `isRude`, `cleanText`): English and Turkish lists; Turkish letters folded,
  digits read as letters, stretched letters shrunk, the worst words caught even spelt out with gaps, whole-word only
  for the rest so Scunthorpe, Peacock, Sikkim, Göteborg, "sık sık" pass. Player and team names with a rude word are
  refused ("Please pick another name."); radio messages are starred out when sent and when shown.
- **Update prompt** (js/ui/update-check.js): every ten minutes and when the tab comes back, the page on the server is
  read (index.html?vcheck, which the service worker lets through) and a newer window.V offers Reload / Later in a bar.
  Never reloads by itself.
- **Service worker** (sw.js, cache pinnacle-3): told the page's versions after it registers, it drops cached files of
  older code and art versions, so the cache no longer grows with every release.
- Checked: 3 rules tests (caught, innocent pass, starring); in the browser: the bar shows for an older V, a rude name
  and team name are refused, and the sweep keeps only the current versions (old code=150 / art=40 copies dropped).

### 2026-12-11 — owner's look notes: the rock strip, birds, white dots, the pot, the sign (code=192; session 2)
- The shaded rock behind the climbing lane (cliff.js `nearW`/`nearSide`) read as an extra layer, most of all under
  a camp's plateau, where it looked like a second pillar under the overhang: it is now left out for 150 px below each
  camp ledge, its edge is gentler, and its colour is much closer to the face's own (no bright rim).
- Birds fly behind the mountain: drawn after the valley and before the wall, camps and summit (paint.js).
- White dots: the right-answer sparkle faded into cream single pixels drifting round the climbers for 0.4 s (about 30
  a time); now ten sparks for 0.8 s that go out as dark gold. The chalk puff (four cream squares rising from the
  chest) is a little dust off the hands that settles (effects.js `sparkle`, `puff`; director.js at the hand).
- The camp's cooking pot stood past the tent's right corner against the mountain's face (and the coiled rope reached
  it): the pot is at the tent's open left corner, the coil in front of its right side (camp-art.js drawCamp).
- No signpost on the camp ledges (the owner didn't like it; the panel names the camp). Base camp keeps its sign.
- Checked: camp capture (tent up, night), wall capture (no cream dots over 60 frames), play.js seed 3 phone: no
  errors.

### 2026-12-11 — relaxed timer and text size (code=191; session 2)
Two of the audit's launch items (A11Y-1, A11Y-3).
- **Relaxed timer**: a team setting in the team menu (t.opts.slow): every question gets half as long again
  (`secsFor`, js/rules/actions.js; the storm still cuts it). The clock is the team's, so both climbers have the same;
  it starts from the next question and goes in the expedition log.
- **Text size**: Normal / Large / Larger in Settings (this device): the panels, menus and game screens at 1.15 or 1.3
  times (css zoom, panels.css), so they still fit their column; the climb's picture keeps its size.
- Checked: rules test (1.5x); in test.html on a phone: the question at Larger fits, the menu toggle, the next
  question 56 s -> 84 s, the log line; no errors.

### 2026-12-11 — Ash's own wearable: the princess nemes (code=190, art=54; session 2)
Owner: Ash (Ember's cat) gets her own wearables, starting with one head piece that makes her an Egyptian princess.
- The **Princess nemes** (epic, in the summit draw): the striped royal head cloth in gold and lapis with a gold brow
  band, lappets by her cheeks and the uraeus (golden cobra) on top. Drawn pixel by pixel in art/tools/pet-wear.py
  (assets/clothes/pet/nemes.png and its icon); new companion pieces go there too.
- A companion's piece takes the new "pet" slot and only fits a climber who has that companion (COMPANIONS and `fits`
  in js/data/wardrobe.js; enforced in js/rules/inventory.js `equip` and `outfitsOf`). The wardrobe shows a
  Companion shelf, a Companion slot only on Ember, "on Ash", and for another climber a note to pick Ember instead.
- Drawn on Ash's head where ash.json puts it (`ashHat`, js/scene/ash.js, used by dress.js): Ember's hair and face stay
  in front where Ash sits behind her, and when Ash swipes at the thread it goes back on over the reaching pose.
- Checked: rules test (fits only Ember; dropped from another climber's outfit); the dressed frames of 10 clips
  (idle, climb, walk, cheer, belay, fall, look, mantle, dangle); the wardrobe (Birch: note, no Wear; Ember: worn, in
  the Companion slot); CHARS=redcat,lumberjack play.js seed 3 phone: no errors. Not seen live: the swipe moment
  (about every two minutes, by the clock).

### 2026-12-11 — the wardrobe: pieces of your own, an outfit per climber, merging spares (code=189; session 2)
Owner's brief: a full wardrobe and collection. Decided with the owner: merging takes 3 spare pieces of one rarity,
60% one rarity up / 25% a different piece of the same rarity / 15% nothing; only spare pieces (never the last copy,
never worn, never legendary).
- **Pieces you own, one by one** (js/rules/inventory.js): each piece has its own id, worked out from the record that
  only grows (p.prized: "s:<summit>"; old counts above it: "l:<item>:<i>"; p.merges, replayed in order: "m:<merge>"),
  so devices merged can neither duplicate a piece nor bring a used one back.
- **An outfit per climber** (p.outfits / p.outfitAt): one piece on one climber at a time, a second copy for a second
  climber; a piece put on one is taken off another ("Take from Birch"). The old single list (p.wear) becomes the
  played climber's outfit once (`adoptWear`) and is still written for older versions. The team record (members.wear)
  is what the climber being played wears; "Wear it" at a summit dresses that climber.
- **Merging** (js/rules/merge.js, MERGE in js/data/wardrobe.js): the chances shown are the ones rolled; the outcome is
  settled by the pieces put in (no re-rolls, a second tap or device changes nothing); a piece not owned yet comes out
  when there is one. Saved before its animation, which a tap skips.
- **The screen** (js/ui/wardrobe-panel.js, wardrobe-grid.js, merge-panel.js, wardrobe-state.js; css/wardrobe*.css):
  a stage with the four climbers, the one being dressed in their outfit, its six slots (tap to take off), "Trying on"
  for a piece picked; the collection with found count, shelves, filters (found, new, worn, copies), sort, cards with
  copies, who wears them and New; each copy's card with Wear / Take off / Take from; the merge bench with sockets,
  the chances, a second confirmation, the pieces spiralling into light, then the piece in its rays or dust.
- No server: ownership and merging are checked on the device (Firebase has no game server); fine for free
  cosmetics, not cheat-proof.
- Checked: 10 new rules tests (one piece one climber, two copies two climbers, slots, the old outfit, spares only,
  chances = config, merge once, devices, outcome rates over 3,000 merges); a browser run on desktop and phone
  (scratchpad ward/qa.js: dress, take, two copies, merge, reload: all held, no errors); prize.js (P1 wears: on the
  played climber's outfit and the team record); play.js seed 7 desktop (no errors).

### 2026-12-11 — Onyx's hands on the rock (code=188, art=53; session 2)
- Onyx's 12 climb frames redrawn from his reference picture with the near hand moved out to the rock in Birch's
  skeletons (art/reference/onyx-climb/: edited keypoints and how; 4.3 generations). Same face, hair and jacket as the
  reference, checked zoomed.
- The game finds the hand in the top two-fifths of a climb frame (was a quarter): on the still grip the hand is held
  lower, and the head was taken for it. Hands more than 2 px off the rock now: Birch 2%, Juniper 1%, Onyx 1% (was
  30%), Ember 1%; boots 0% for all.
- His clothing layers for the climb refitted with the new `art/tools/clothes-refit.py` (no outfit exports needed):
  shifted to the new frames, and the puffer's and chicken suit's sleeves carried over the longer reach.
- Checked: CHARS=modcut,redcat play.js seed 3 phone 0 14: no errors, only the harmless idle->climb tie jumps.

### 2026-12-11 — the answer's beat, reward sounds, spindrift (code=187; session 2)
From the game-feel audit's presentation-week plan.
- While the holds are tested (the 1.4 s after locking in), a climber on the wall gathers: sinks 2 px into the grip
  and, on the grip that has one, shakes out the arm; the move springs off it, or they ease back up (director.js
  runEvent sets `gatherT`; rig-draw.js draws it).
- The summit card plays the award sting and pops its stars once per climb when there's a new star or a map is
  complete (render.js, `.grade.fresh` in camp-radio.css). Both were silent.
- Spindrift: on snowy heights a gust now and then drives snow across the face with the gust sound (loop.js
  stepAmbient, effects.js `spindrift`). Each art set says from how high (`drift` in THEMES: Greenvale 0.62,
  Frostlands and Aurora 0.3); `noSnow` only means a set paints its own snow.
- Checked: rules tests, check.js, i18n; play.js seed 3 phone and seed 7 desktop (no errors, no wall jumps); prize.js
  (no errors); spindrift counted in the game on Frostfang (25-30 streaks per gust, 10-24 s apart), none on
  Stonehorn's summit (below its snow line).

### 2026-12-11 — climbers on the rock, not beside it (code=186; session 2)
The owner's game-feel audit (report: https://claude.ai/artifact/UkMzzRkdjwo2BqYvdwyGtn) measured why climbers looked
like they hovered on little square steps; this fixes the causes, not another offset.
- The hold pegs are gone (`holds()` in camp-art.js): flat beige rectangles every 12 px in the old wall's colours,
  read by nothing, a patch over the gap between hands and rock.
- Each climbing frame is placed by its own hand and toes against the rock at their own rows (`climbAt`,
  climber-art.js; `contactOf` measures each frame once), with the knees allowed at most 4 px past the old knee line.
  The reskins are measured from their own frames. Hands more than 2 px off the rock: lumberjack 56% -> 4%, woman 37%
  -> 5%, redcat 38% -> 2.5%, modcut 73% -> 32% (modcut's own climb hands need redrawing). The pull-up onto a ledge
  still starts from the old knee line (`xw`), which its frames were fitted to.
- The arete's near side, in shade, stands behind the climbing lane (`nearW`/`nearSide`, cliff.js), narrowing away
  over the meadow and above the camps, so the climbers read against rock, not sky.
- One grab sound per hand (the pose script's second trigger is gone; 104 grabs to 42 scuffs before, 42 to 42 now),
  and the cycle is synced before the sound reads it. A few specks of grit fall from some grips and steps (`grit`).
- Checked: rules tests, check.js, i18n; play.js seed 3 phone and seed 7 desktop (no errors, no wall jumps);
  theme.js on all six maps (base, both stages, camp); the summit top-out. Tools: scratchpad gap.js/sfxsync.js.
- Still open from the audit: modcut's climb art, a new climb clip with real reaches (post-presentation), filling the
  1.4 s answer beat, star and map-complete sounds, spindrift and water glints.

### 2026-12-11 — fixes from the external audit (code=185, art=52; session 2)
The owner asked for a full pre-investment audit (report: see Open) and then for the clear fixes, each documented
before/after. Done, each checked:
- **Security (audit SEC-1..4, Critical/High):** a team now has two seats, `auth/a` and `auth/b`, each a climber's
  sign-in `{u, p}`. database.rules.json lets only those sign-ins write the team, its answers, presence and its
  leaderboard rows (and only real mountains, plausible times, no deletes, answers/chat/presence only as yourself).
  The game takes its seat on create/join, and an older team's climbers take theirs the first time they open it
  (js/net/session.js claimSeat). Emulator: 35 successful attacks before, 9 after (all harmless: public reads, new
  teams, own records); 31/31 honest-play steps pass. **The new rules are NOT live until pasted** (see Open).
  Behaviour change: a guest can no longer take over a seat from a new device (an account can).
- **Profile wipe (NET-1):** signing in on a second device no longer erases the account's cloud profile (patch, not put).
- **Absent partner (NET-2):** after 5 minutes away, the team menu offers a stand-in in the partner's place; they take
  it back by joining again.
- **Phone held sideways (UI-1, Critical):** the gear row and Lock in no longer sit over the answers (css/touch.css).
- **Wall:** a straight seam where Greenvale's rock painting wraps was repainted; painted wall chunks now carry the
  settings they were painted with and are repainted when those change.
- **Rope jerk pose (ANIM-2):** the held climber shows the fall clip's tipped-back frame during the jolt, instead of
  the climb clip running backwards. Same strength (decision kept). The QA monitor no longer flags it.
- **Contrast:** red labels on cream deepened to #b8322a (5.2:1); the title's sign-in bubble had dark text on navy.
- **Smaller:** Google's sign-in script loads after the page, not before the title (~1.4 s sooner on a slow phone);
  captions wrap on phones; three hints that gave the answer away rewritten; How to play matches the one-road maps;
  "I'm <name>" seat buttons translated. Tried and reverted (no measurable gain): finer chunk-paint slicing.

### 2026-12-11 — the summit reward: a burst, a reward card, wear it or bag it (code=183; session 2)
The owner found the prizes' reveal dull and wanted a real reward, with a choice to wear the piece or keep it. Untied,
the bundle now bursts (a flash, a ring of light, sparks in the prizes' colours); each piece shoots up and pops to full
size over its own climber, turning in its rarity's light. Each player gets a reward card over the scene (js/ui/
reward-card.js: big crisp picture, light turning behind it, sparkles, rarity ribbon, NEW or already-had, Wear it /
Put in bag). The pick is written on the round (`pick/<uid>`), so both screens fly the piece to its climber: to
where it is worn (hat to head, slippers to feet) or into the pack (js/scene/prize-reveal.js). Wearing it puts it on
once it lands; a piece no longer goes on by itself. A new stage, choose, waits up to 25 s (js/rules/prize-time.js,
tested); whatever isn't picked by then goes in the bag. tools/qa/prize.js now picks (P1 wears, P2 bags).

### 2026-12-08 — Greenvale's camps are plateaus, not ledges (code=182, art=51; session 2)
The owner found the camp ledge didn't fit the new rock and asked for a plateau of the mountain itself. Camp I and II
now stand on a flat, grassy step painted into the wall (snowy at Camp II): a rounded rocky lip over the lower face,
broken granite under it running into the wall, the next face rising from its back. Same footprint as the old ledge,
so the camp, tent and climbers are unchanged. Sources: art/walls/green/plateau/. 10 PixelLab generations.

### 2026-12-08 — Greenvale's wall: one painting of broken granite (code=181, art=50; session 2)
The owner liked the summits' rock and found the wall's slabs read as octagons, hexagons and squares. Greenvale's wall
is now one seamless painting (wall: "tile") grown by PixelLab from the crag summit's own rock: natural broken granite,
its ledges mossy low down and snowy high up (`tileCell` picks the snowy copy above a ragged line). It meets the
summits without a seam. How it was made: art/walls/green/README.md. ~85 PixelLab generations.

### 2026-12-08 — new summits: the old stone gate and the beacon crag (code=180, art=49; session 2)
The owner found the summit flat and generic and asked for a climbable, memorable top. Of three mockups (art/summit/build/
mockups-2026-12-08.png) the owner chose two, both now on Greenvale, alternating by mountain (`SUMMIT_OF`): the gate (a
wide platform, an arch, banner pillars) and the crag (a prow with icicles, two flickering fire bowls, the flag in a
cairn). Each painting's left side is the climbing face itself, so the climbers climb it and pull over onto it; its
monuments are a separate picture, never ground; the wall leaves the gaps the painting leaves (the hollow under the
prow). Summits now belong to mountains, not maps. How to make another: art/summit/README.md. The old Greenvale summit
(and its dithered box and white seam) is gone. ~65 PixelLab generations.

### 2026-12-08 — handoff: the summit and bird redesign (art session, moving to a fresh session)
- **Done, on main since edd3987 (code=176, art=46):** the Greenvale pilot. The owner said "merge this to main", so it
  is live for players. The pilot was first held on branch `claude/affectionate-gauss-h4jnt6` (commit ad53c7d).
  - A natural summit picture for Greenvale (`assets/themes/green/summit.png`; `SUMMITS` in js/scene/summit.js) that
    `peakTop()` follows. Other maps still use the drawn peak.
  - The summit cache box is replaced by a bird delivery: js/scene/birds.js, js/scene/delivery.js, js/ui/reward.js,
    js/rules/prize-time.js (`prizeStage`, tested), tools/qa/prize.js (passes).
  - `PRIZE_AFTER = 9000` in js/rules/actions.js: the bird comes after the "top of the world" banner.
  - Only the golden eagle exists so far (`BIRDS.green`). `birdOf()` falls back to it, so it flies on every map.
- **How a summit is made:** extract the real wall top from the game (`import('./js/scene/cliff.js')` and `chunk()`).
  Fill a target peak silhouette with the wall's mid rock colour and blank the rest of the mask. Then
  `inpaint_image` (no_background, 384 canvas, 25 generations), then `art/tools/summit-cut.py <inpainted> <mask>
  <out>`. Sources are in art/summit/. A bird is one approved reference (art/birds/<map>-ref.png), then
  `animate_image` for the wing beat (8 frames). Note each frame's talon point in `feet`.
- **Left to do:**
  - A summit (landmark plus details) and a distinct bird for Jade Peaks, Sunstone Canyons, Frostreach, Emberlands and
    Aurora Reach, about 200 PixelLab generations. Ask the owner before each batch, with its cost.
  - Each new bird needs an entry in `BIRDS` with its name's Turkish in js/lang/tr.js.
  - Send Session 3 the list of all six birds. It makes the wingbeat/flyby, a call per bird, and the landing in snow
    and grass.
  - Check the delivery on a phone, which hasn't been done yet.
  - Then QA every map, raise code and art above main's, and write a worklog entry.
- **Owner's open decisions:**
  - Go ahead with the other five maps.
  - The Greenvale peak's fairly flat, table-like top: keep it or redo it (25 generations).
  - The 9 s wait before the bird comes.
  - The owner sent two images earlier that came through with no visible content. Ask what they showed.
- PixelLab use: about 72 generations on the pilot, against about 50 planned.
### 2026-12-08 — code session handoff (nothing uncommitted)
- All my work is on main (last: f397e55, the phone frame per question and the earth under base camp). Open, waiting on
  the owner: fix the lumberjack's wall jump (see Open: `tools/qa/play.js 3 phone 0 10`, about 33 s, climb frame
  10 -> 9 moves him about 19 px)? Not started.

### 2026-12-08 — the map's one marker, the opening drive, jeep motion (code=179; Session 3)
The owner found three "you are here" markers at a fresh map's camp (the next stop's flag, its bobbing arrow, a ring).
The jeep is now the only one: it parks at the foot of the next stop, so a fresh map opens with it driving from the camp
to the first mountain (once the map is uncovered); the next stop's card loses its flag, arrow and ring and gets a notch
up at the peak. The drive holds a steady speed with eased ends, leans out of bends, bounces and settles (map-road.js).

### 2026-12-06 — a smaller jeep on the map (code=178, art=48; Session 3)
The owner found the jeep far too big on the paintings. PixelLab's 64 px sheet is kept as art/maps/src/jeep-64.png and
`art/tools/jeepsmall.py 40` scales each frame to 40 px (Lanczos, hard edge) into assets/maps/jeep.png; map-road.js
draws 40 px cells with its foot, shadow and dust scaled to match.

### 2026-12-06 — realistic jeep roads: painted in, at the mountains' feet (code=177, art=47; Session 3)
The owner wanted the jeep never to drive over mountains or anywhere a road couldn't be. Each stop's jeep now parks at
the foot of its mountain, and the road between is found over the picture by cost (paths cheap, woods dearer,
water/lava crossed where narrowest, hand-drawn no-go outlines over every mountain, mesa and cliff) and painted into
the picture where it has no path, with plank bridges over water and lava (art/tools/roadpaint.py). The artist's
originals are kept in art/maps/src; assets/maps is made from them. The tall paintings mostly keep their own painted
trails; Frost tall's last stops moved down off the glacier, Canyon tall starts on its trail, Jade tall bridges the side
stream instead of crossing the falls.

### 2026-12-06 — the summit peak and the bird that brings the prize: Greenvale pilot (code=176, art=46; art session)
- The summit is now a picture per map (`assets/themes/<map>/summit.png`, js/scene/summit.js), a natural peak made
  by inpainting the real wall top (art/tools/summit-cut.py). `peakTop()` follows its top edge, so the wall, the
  climbers, the rest spots and the flag all sit on it. Only Greenvale has one yet; other maps keep the drawn peak.
- The summit cache box is gone (js/scene/cache.js, assets/cache/box*.png). Instead a bird (js/scene/birds.js; the
  golden eagle for now on every map) flies in 9 s after the summit (`PRIZE_AFTER`, after the banner), drops one
  bundle between the climbers and flies off (js/scene/delivery.js). Both hold Untie on their end of the ribbon;
  then the prizes rise out and settle on their climbers. Timeline in js/rules/prize-time.js (`prizeStage`),
  the same on every device; tested. tools/qa/prize.js passes (a prize reached the wardrobe, no errors).
- Next: a summit and a distinct bird for each of the other five maps; Session 3 makes the bird and landing sounds.

### 2026-12-06 — the map jeep finishes one leg before the next (code=175; Session 3)
If the team moved on again while the jeep was still driving (two results arriving close together), the move was
marked seen at once, so when the first drive ended the jeep jumped to the newest stop. Now a stop is only marked seen
when the jeep gets there, and it then drives on to wherever the team is now (js/ui/map-road.js).

### 2026-12-06 — Emberlands wide: the jeep follows the volcano road (code=174; Session 3)
The jeep drove diagonally across two lava streams from Obsidian to Emberheart and cut a loop of the volcano road,
whose colour wasn't in the map's dirt list. Now it fords one thin stream where it runs narrowest, then follows the
whole painted road (its two browns added to `dirt` in art/maps/road-knots.json). Data only; tests pass.

### 2026-12-06 — the map jeep: a PixelLab sprite driving the painted roads (code=173, art=45; Session 3)
The owner found the first jeep wrong: drawn in code, side-on, on an overlaid road that ignored the paintings' paths.
Now the jeep is `assets/maps/jeep.png`, made with PixelLab in the paintings' high three-quarter view: 8 facings x
(parked + an 8-frame drive cycle: wheels, bounce, dust), two climbers riding. It turns to face the way it drives and
parks facing the way on. Each road follows the paths painted in its picture: hand knots in `art/maps/road-knots.json`,
traced by `art/tools/roadtrace.py` into `js/data/road-paths.js`; `js/data/roads.js` keeps only camp and pins. Nothing
is drawn over the road any more but a ring at the next stop. Wide roads start above y 288, clear of the desktop card.
Wide paintings' path gaps are crossed straight (see the skill); the art session could paint links in.

### 2026-12-05 — a finished map looks at its summit (code=172; Session 3)

With no next stop the map's camera fell back to the camp, leaving the jeep (parked at the summit) in a corner. Now a
finished map is framed on its summit.

### 2026-12-05 — the world map: one road, a jeep, locks back on (code=171; Session 3)

The forked trails kept drawing wrong connections: the fork graph was rebuilt in the UI apart from the rules, each
mountain had two places (pin and trail foot), legs missing from the hand-laid file fell back to random curves, and
the paintings' order didn't match the steps. Now each map has one order (`MAPS[].order`), progress is worked out from
the climbs alone (`js/rules/progress.js`), and one road per painting (`js/data/roads.js` → `js/rules/road.js`) is
both drawn and driven. A jeep with the two climbers drives to the new stop when the map is next opened; only the next
stop has a full card. Tests check every road and every progress state. Old saves: the furthest stop climbed counts.
Removed: `assets/maps/trails.json`, `art/maps/routes.json`, `art/tools/trails*.py`; skill `pinnacle-map-roads`.

### 2026-12-05 — fewer mountain and geography questions (owner)
- 200 new questions in five new categories, Science, Space, History, Food and Sports (ten a tier each), all with
  Turkish (`js/lang/tr-quiz.js`). The old pool was 47% mountains and geography, plus one pitch in five made from peak
  heights.
- `pickQuiz` (js/rules/questions.js) now draws a category first, then a question: every category counts 1 except
  Mountains and Geography at 0.5 (`CAT_WEIGHT`), so together they are about 11%. `dailyQuiz` uses the same mix
  (seeded). Peak-height questions (`GEN_SHARE`) down from 0.2 to 0.05.
- Map themes: Sunstone Canyons is now History, Emberlands Science (were Geography, Mountains). The question header
  reads "General knowledge". New test: "the mix". code=170.

### 2026-12-05 — the summit cache's own sounds (code=169, art=44; Session 3)

At the art session's request: `latch` (a gloved knock, ice cracking off, the steel latch clacking free), `lid` (an
old tin hinge groaning up, a light tap) and `untie` (a cord rubbed through a knot, a tug, the wrap falling loose),
made in `art/sfx/sounds_cache.py`, in the camp sprite. js/scene/cache.js plays them for the latch, the lid and the
reveal; the bundles coming out keep `fabric`. Only the camp sprite was re-encoded.

### 2026-12-05 — prize test follows the summit cache (Session 3)

`tools/qa/prize.js` drove the old claw (steering); it now knocks the latch, lifts the lid and unties both bundles.
Run end to end: a prize lands in the wardrobe, no page errors.

### 2026-12-05 — a new summit, and the summit cache instead of the claw machine (owner)
- The summit was the slanted top of the wall (a 0.42 slope across the whole width). `peakTop` (cliff.js) is now a
  peak: a gentle, broken ridge up from where they top out, a flat crown (`CROWN`, SX-6..SX+108), and a steep far
  face. On the crown: the mate at SX+2, a stone cairn with the team's flag planted in it at `CAIRN_X` (SX+32,
  camp-art.js `drawSummit`), the cache box, the leader at SX+94 (route.js `restSpot`).
- The claw machine is gone (`js/scene/claw.js`, `assets/claw/` removed). `js/scene/cache.js` draws the summit cache:
  an old olive tin box beside the cairn glints; the partner knocks the frozen latch open (the old "coin" moment), the
  leader holds Lift the lid ("drop", no steering, no close-up), a gold light spills out, two oilcloth bundles land on
  each climber's outer side ("rattle"), both hold Untie ("open"), the pieces rise in their rarity's light. Same
  `round.prize` moments, `clawStage`, sync and wardrobe as before (names kept; stage lengths shorter: CLAW in
  prize-time.js). Art: `assets/cache/` (cairn, box, box-open, bundle; PixelLab, ~110 generations).
- Checked on Mossback, Sunstone and Frostfang on a phone, every stage; QA play: no errors, only the known camp flags.
  Known: the cairn's top stones carry a little snow on the snowless maps too.

### 2026-12-05 — the gear speaks up, fewer words, a right answer lands (code=167; Session 3)

From the owner's notes after playing on a phone.
- **Gear**: the names are bigger, and the slots bob until this player first uses any gear. A slot glows gold when it
  would help now (the hint on a hard question, the hook two or more pitches above the last catch). One first-climb tip
  now explains all three items and lights up the gear row while it is up (it replaces the hook-only tip).
- **Fewer words**: under a right answer the height line is gone (the scene shows it), and when both climbers got it
  right one line says so instead of two. "Watch them top out." and "Time to make camp." are gone.
- **A right answer lands**: gold sparks burst round each climber going up, and a card ("NICE!", "GREAT!",
  "SPOT ON!", "YES!", or "BOTH RIGHT!") is the answer to "WHOOPS!". The result line bounces in and the right
  answer flashes. Under reduced motion the movement is left out. Files: css/feedback.css (new), panels.js, tips.js,
  director.js, effects.js.

### 2026-12-05 — "the gameplay review" saved as a skill (Session 3)

`.claude/skills/pinnacle-gameplay-review`: bots that play like strong, average and weak players, a balance
simulation of js/rules, recorded play judged against game-design heuristics, and a feedback page for real players,
starting from the owner's three notes (items not discoverable, too much text, weak feedback). Not run yet.

### 2026-12-05 — "the big review" saved as a skill (Session 3)

The owner's plan for a full professional audit of the codebase is saved as `.claude/skills/pinnacle-big-review`:
static tools, architecture, parallel subsystem reviewers, a security pass with the Firebase emulator, runtime
measurement and a verified, ranked report. Not run yet: the owner will ask for it when there are tokens to spare.

### 2026-12-04 — art sets for the other five maps (green, jade, frost, ember, aurora)
- New backdrops (384x688, PixelLab create_image_pro styled from each map painting, reaching the valley floor so no
  fill shows under them; aurora's came with white side bars, cropped to 308 wide). `THEMES` gains all five.
- Jade, frost, ember, aurora: a seamless 512 wall painted from a rock-only crop of the backdrop (limestone columns
  with moss; stacked glacier ice; basalt columns with lava cracks; translucent ice pillars), joins repainted with
  wallart.py seam; a camp ledge from a 288 crop; the original ground strip recoloured into the map's ramp.
  Greenvale keeps the original granite wall, ledge and ground (they were made for it); only its backdrop is new.
- Checked with tools/qa/theme.js on moss, mistgate, snowcap, ashcone, starfall: walk spans 206-233, climbers read
  on every wall. Aurora's wall joins measure stronger than the others (two seeds tried); a third pass if it shows.
  ~400 generations.

### 2026-12-04 — Ash's paw made smaller (code=165, art=41)
- Owner: the paw was too big (6 px, over half her head's width). Redrawn by hand in ash-reach.png at 4x4 with two
  pink toe beans (the old one is kept in art/reference/ash-reach/paw-big.png); the strand's hover point (TIP in
  js/scene/ash.js) moved down to its tip.

### 2026-12-04 — Ash swipes at the strand with a drawn pose (code=164, art=40)
- Owner: the paw drawn as a line looked wrong; wanted a properly drawn Ash, mouth open, front paw up. Made with
  PixelLab's masked inpaint (inpaint_image_pro_flash) on climb/0, ~110 generations over six rounds (notes in
  art/reference/ash-reach/), the pale muzzle repainted in her greys: assets/climbers/redcat/ash-reach.png.
- js/scene/ash.js swaps it in during each swipe: the drawn Ash's head and shoulders come out, the reaching Ash goes
  where she covers them best (searched per frame, either way round, so she never overlaps Ember's head), the white
  strand hovers at her paw tip. Not on tumble/fall/kneel. art/tools/ash.py now records Ember's side by her hair.

### 2026-12-04 — Ash swipes with her front paws, mouth open (code=163)
- Owner (with a picture of an excited open-mouthed cat): Ash's face is found from her yellow eyes on each frame
  (catLayer, 143 of 148 frames); while she's after the strand her mouth is open under her nose, and the swipes are
  her front paws, left and right in turn, rising from her chest beside her face.

### 2026-12-04 — Ash's strand is white and she reaches for it (code=162)
- Owner (with a picture of a cat reaching up at a thread): the strand is now white, and each swipe is Ash's front
  leg shooting up from her shoulder to the nearest bit of the strand (11 px at most), paw open with a pink pad.

### 2026-12-04 — Ash's thread now floats past on the wind (code=161)
- Owner: a thin strand should come through on the wind and Ash try to catch it. About every two minutes (per
  climber's phase) a thin golden strand drifts in from in front of Ember, over her head, dips behind it to Ash, who
  swipes three times, and floats away behind. Nothing is drawn between visits (js/scene/ash.js `visit`, `swipe`).

### 2026-12-04 — Ash's thread made small and rare (code=160)
- Owner: the long thread and the constant swiping looked bad. Now a short loose end (6 px) peeks out from behind
  Ash, and she notices it only about every two minutes (three quick swipes), per climber's phase.

### 2026-12-04 — Ash plays with a loose thread (code=159, art=39)
- Owner's request: a golden thread blows loose behind Ember's shoulder and Ash, her cat, keeps stretching up to bat
  at it (now and then twice); a hit flicks it away. js/scene/ash.js draws the thread, Ash a pixel higher and her paw
  over Ember's frames (hooked in rig-draw.js); where Ash is on each frame is in assets/climbers/redcat/ash.json, made
  by art/tools/ash.py (sit/6–8 have no Ash found, so no thread there).

### 2026-12-04 — summit prizes and the wardrobe are live (code=158, art=38)
- The clothing is built (art/tools/clothes.py into assets/clothes/, all four climbers; Onyx and Ember wear their
  base climber's layers, shifted to fit). PixelLab dressed every soft piece on every clip; hats are placed on the
  clips it didn't dress by the skeleton's head, then nudged until the idle head lines up with the frame's own.
- 13 of 15 pieces can be won: the frozen beard and the chicken costume are marked `soon` until Juniper's are drawn.
  Kneel and raise have clothes on Birch for most pieces; on Juniper not yet (the piece doesn't show there briefly).
- Juniper's banana hat came out as an upright yellow block; worth redrawing.

### 2026-12-04 — summit prizes: the claw machine and the wardrobe, landed switched off (code=157, art=37)
- Each summit, a claw machine comes down on a cable from a cloud: the partner pays, the leader steers, the partner
  lowers; two capsules tangled by a ribbon come out (one off the leader's head), both twist theirs open together,
  and each wins a piece of clothing (15, four rarities; better climbs better odds; no duplicate until all are owned).
  The prize is drawn once at the summit (round.prize); each step is a server time on it, so both screens agree
  (js/rules/prize-time.js, tested). Wardrobe screen to wear what you won; clothes drawn over every climber frame
  (js/scene/dress.js). Off for players (`PRIZES_ON`) until the clothing art is built; test.html has it on, and
  `tools/qa/prize.js` plays it through with two players.
- test/rules.test.js printed "all passed" before its last four tests, so those never ran; they run now (one was
  stale on the map order and is fixed).

### 2026-12-04 — phone: no empty gap between the ground and the question (code=156)
- Owner's screenshot: at base camp on a phone, a wide dark gap between the ground and the question panel. Two causes:
  the climb was framed in the smallest space the panel had *ever* left at that screen size (one long question or
  result kept every later short one framed high), and the earth under base camp faded to black. Now the smallest
  space is counted afresh at each new question (`sceneArea`, loop.js; the view still holds still within a question),
  and the earth goes on down with stones in it, a few steps darker (`baseLayer`, camp-art.js).

### 2026-12-04 — every map open for now (code=155; Session 3)
- Owner's request: unlock every level to try the other maps, keeping the progression. `ALL_OPEN` (on) in
  `js/rules/route.js` makes `mapOpen`/`isOpen` true; `currentMap` still follows real progress (the map opens where the
  team is, the next-stop glow follows the route). Rules tests switch it off (`setAllOpen(false)`) and still pass.

### 2026-12-04 — sound effects: a designed bank, a mixer, ambience per map (code=154, art=36; Session 3)
- Owner's request: professional sound effects throughout. Played a whole climb with every `sfx()` logged (1,589 in
  one climb: 894 hand grabs, 363 scuffs, 180 steps) and every screen; the inventory, event by event, is
  `art/sfx/INVENTORY.md`.
- Sounds are rendered, not sampled: `art/sfx/` (Python: `dsp.py` the toolkit of modal impacts, grains, breath,
  Karplus-Strong rope, bells and pads and one shared mountain-air reverb; `sounds_move.py`, `sounds_ui.py`,
  `sounds_amb.py` the recipes; `build.py` renders, levels by weight, packs one sprite per group and encodes Ogg and
  AAC into `assets/sfx/`, and writes `js/audio/sfx-sprites.js`). 57 kinds of sound, most with 2-6 variations, plus 9
  ambience beds. No audio-generation connector was available (the ElevenLabs one manages voice agents). Pitched
  sounds stay on D, F# and A, which fit every piece of the soundtrack.
- Engine: `js/audio/sfx.js` (layers music / ambience / effects / ui through one limiter; variations never repeat
  back to back, pitch and level spread, cooldowns stop duplicated events, a voice cap and priority, dense hands and
  feet get quieter when they bunch up, the music dips 2.5-5 dB under right/wrong, camp, awards and the summit;
  files load after the first tap and `sfx-synth.js`, the old synthesised sounds, stands in until they arrive),
  `sfx-bank.js` (each sound's settings), `ambience.js` (a bed per map that hands over to high wind with height, the
  camp at night, rain in a storm, birds/hawk/ice/rumble/shimmer spots). Settings: a new Ambience volume.
- New sounds where there were none: the question appearing, the partner locking in, time running out, chalk/scout,
  arriving at a camp, wall events (storm, loose rock, calm), stones knocked loose, snow under boots on snowy
  ledges, map paging and pins, menu moves, switches, and the Art session's tent set-up (pack, fabric, tentpole,
  peg). Replaced: the rope jerk's cartoon "boing" with a shock-loaded rope snap (still the loudest moment after the
  summit, as strong as the rest of the jerk), the falling slide whistle with a tension sting. The summit's two
  calls now sound once.
- Fixed: the lobby's demo team, climbing unseen behind the title, made grabs, falls and mantles there
  (`SND.sceneQuiet`).
- Mixed by measuring the game's own output: a played climb recorded with each layer on its own, every sound's
  level taken against the music. Hands and feet about 10 dB under it, taps 7-9 under, a right answer about 5 over,
  a camp 7, the rope jerk about 9, the summit 10; ambience 8-12 dB under. Peaks stay under -4 dBFS.
- To change a sound: its recipe in `art/sfx/`, then `python3 art/sfx/build.py` (needs numpy, scipy, ffmpeg) and
  raise AV. To change how loud it plays: `BANK` in `js/audio/sfx-bank.js`.
### 2026-12-04 — canyon: wall and camp ledge painted in the backdrop's style; map-art guidelines (code=153, art=35)
- Owner: the canyon backdrop is great, the climbing rock and ledge were ugly (orange granite blocks reading as bricks
  and hexagons, visibly repeating). The wall is now one seamless 512x512 PixelLab painting of rounded sandstone fins
  and grooves (`assets/themes/canyon/rock-low.png`, = rock-high), made with `create_image_pro_from_style` from a
  rock-only crop of the backdrop, joins repainted (blanked wavy cross, inpainted). Drawn by `tileCell` in cliff.js in
  world coordinates, no slabs, no wall features (`THEMES` `wall: "tile"`, `ink`, `dim`). The owner chose the deep
  orange version over a paler pink one for the whole height.
- New camp ledge in the same style (`ledge.png`, 288x131); `ownLedge` skips the old fire-pit patch and measures the
  back cliff as a 12px rise over 16 columns (grass and shrubs stand on it). Walk span 7..261.
- Wall chunks reach the top stage's right edge (a lower stage's chunks stopped 188px short; the backdrop showed).
- Guidelines for the next maps: `.claude/skills/pinnacle-map-art` (rules, steps, costs ~100-150 generations a map,
  pitfalls), `art/tools/wallart.py`, `tools/qa/theme.js <mountain> <dir>`. ~250 generations used here.

### 2026-12-04 — the tent set-up at camp (new tent, both climbers pitch it)
- New tent (PixelLab create_image_pro, styled from the camp scene): straight-on A-frame with a level groundsheet
  base, split into body and guy lines (`art/reference/tent-body.png`, `tent-guys.png`). Every set-up frame is made
  from it by `art/tools/tent-stages.py` (spread flat, pole laid on it, raised in six steps with a slack sag that
  fades, taut, then guyed out), so the design and the base row are identical in all frames. `TENT_UP` 9 → 10.
- The float fixed: the tent was placed by its lowest pixel (the stake tips), so the hem hung 3-6 px above the
  grass. Now every frame's base row is the groundsheet's and the stakes' feet, placed ON the ground row
  (`drawTent`/`drawTentRise`), and `grassFront` redraws the ledge's own tufts in front of the base. Nothing of the
  tent goes below the ground row, so no stake shows over the ledge's rock.
- Two new clips for all four climbers, `kneel` (hands working at the ground) and `raise` (lifting overhead), made
  from each climber's idle frame along authored skeletons (`art/tools/camp-poses.py`; Birch's kneel skeleton for
  all, Juniper's read as a lunge). `Rig.work(dir, clip)`; kneel placed like work, raise by the feet.
- `makeCamp`: packed tent (`props/sack.png`) set down, both kneel, fabric spread, pole laid, both stand and lift
  (stages 3-8), both peg out (hammer), guyed out; ~7 s from the ledge, then dusk as before. Packing up runs it back
  into the sack. Sounds called for Session 3's bank: pack, fabric, tentpole, peg (silent until the bank lands).
- Checked: filmed in game (arrival, set-up, night, packing), base zoomed at Camp I and base camp, two QA plays
  (Onyx/Ember and Birch/Juniper): no errors; the only new monitor flags are the camp pose changes, the same kind
  as the known kneel/hammer ones. ~110 generations.

### 2026-12-04 — phones: the result folds to a strip while the climbers move (code=151)
- After a question, a phone (≤600px wide, not the TV or the pad) shows a short strip: your wrong pick ✗, the right
  answer ✓, the result line, the partner's line and the countdown. The question, answers, fact and "Report this
  question" sit behind the strip's Why? button (`#qwhy`); opening it is remembered (`LS` "qopen"). Body class
  `qfold`, set in `render()`; the strip is `.qsum` in `revealView`; css in profile.css. Not folded during the
  suspense beat.
- The camera keeps a separate smallest-open-height per screen size and fold state (`FX.areaMin` is now a map), so it
  frames the climb in the strip's larger space while the climbers move.
- The camera measures the open area again as soon as the fold changes, and just after the pair was too far apart
  for one view it brings the partner back in over a moment (it used to snap ~100px in one frame).
- The partner's name on the reveal line was navy on the dark scene; now white.
- QA monitor: the off-screen flag also names the phase, the fold and the open height.
- Checked: 16 loaded phone playthroughs (seeds 4–11). In an unloaded run there are no off-screen frames. Under load, a
  few 1–4 s spells remain when the next question opens while the climbers are still finishing their move (a skipped
  countdown): the full question card is up then, and the edge tag points to the partner, as designed.
- Known: on a very short phone (360x640) the opened card still runs into its countdown, as it did before.
### 2026-12-04 — "Working now": sessions claim their work
- Two Claude sessions work on the game at once (owner's request). The worklog's new **Working now** list says who
  is on what and which files; a session claims before starting and clears when it pushes, and messages the other
  when it moves shared files.

### 2026-12-04 — the phone's "partner off screen" flag explained (no game change yet)
- Not a camera bug: on a phone, two climbers 2 pitches apart on the tallest pitches need ~614 art px of height, but
  above the result panel there are only 385–578 even at the furthest zoom (2/2), so the camera falls back to keeping
  your own climber in view with the edge tag (`FX.offPair`). It looked intermittent because the space the camera
  frames for (the smallest seen, `FX.areaMin`) depends on which panels showed in that run.
- The QA monitor's "off screen" flag now says whose screen it is (own/partner), "apart" when the pair can't fit, and
  the zoom step.
- Proposed to the owner: on phones, fold the result panel to a short strip while the climbers move (the question and
  answers aren't repeated, the fact behind a "Why?" tap, no duplicate headline), framing the climb in that space.

### 2026-12-03 — refactor done: code rules in CLAUDE.md, and tools/check.js
- CLAUDE.md now has the code rules: check what exists first, one job per file (~400 lines), modules and no globals,
  no new upward imports, Prettier, and the checks to run.
- `node tools/check.js`: fails if a js file is missing from `MODS` or a css file from its list, an import points at a
  missing or unlisted file, or (with Playwright) the game, test mode or test.html throws while starting. It warns
  about files over 450 lines, new `window` names and upward imports. The release skill runs it first.
- Open (warned by check.js): `core/tick.js` is really the game's controller and imports ui/scene; rules files import
  `TV`, `logLine`, `ICON`, `myChar` and `clamp` from ui/scene. Move each down when that code is next touched.

### 2026-12-03 — refactor: rig.js in three files (nothing else changed)
- `class Rig` keeps its constructor and moves in rig.js; `update` (physics) is now js/scene/rig-update.js and
  `artFrame`/`blit`/`draw` js/scene/rig-draw.js, as functions using `this`, put on `Rig.prototype` exactly as class
  methods are (non-enumerable, writable). Method text moved unchanged; rig.js's unused imports dropped.
- Checked: module order, rules tests, phone and desktop playthroughs (same rounds; flags as before, including the
  phone's intermittent "woman off screen"), summit capture. code=150. No js file is over ~450 lines now except
  data (quiz.js, the Turkish files) and title.js/map-panel.js/paint.js/climber-art.js (410–460).

### 2026-12-03 — refactor: map-fx.js in two files (nothing else changed)
- `MAPFX` unwrapped and cut: `map-trails.js` (trails and figures loaded once, the trail graph, routes, the painting
  read for clouds) and `map-fx.js` (the running state, `set`, the loop, `draw`). Seeded frame-by-frame, the map's
  canvases after 60 and 300 frames hash identically before and after. code=149.

### 2026-12-03 — refactor: title-fx.js in three files (nothing else changed)
- `TFX` unwrapped and cut by who writes what: `title-survey.js` (reads the painting once, and owns what it found),
  `title-sky.js` (helpers), `title-fx.js` (the running state, `draw`, the loop). The one `let` holding both kinds of
  state was split in two. Proven the same: with seeded randomness and a fake clock, the title's canvases after 1 and
  240 frames hash identically before and after. code=148.

### 2026-12-03 — refactor: music.js in six files (nothing else changed)
- The soundtrack was one 1,600-line wrapper. Unwrapped (a module keeps its names private anyway) and cut: `music.js`
  (`MUSIC` and the player, with the notation notes), `synth.js`, `instruments.js`, `songs.js`, `songs-maps.js`,
  `songs-summit-camp.js`; none over 400 lines. Its songs table `S` is now `SONGS` (it read like the game's state).
- Proven the same: with a fixed random seed, every audio call (notes, gains, filters) recorded for six pieces matches
  the old code event for event, except the two values the hand-over reads live from the outgoing piece. code=147.

### 2026-12-03 — refactor step 3: ES modules (nothing else changed)
- Every js file is a module: its first lines import, by name, what it uses from other files (1,074 names in all),
  and it exports what others use. `index.html` keeps the order in `MODS`, builds an import map from it (each file at
  `?code=N`, so a new js file must go in that list) and one entry that imports them in order. Two stay plain scripts:
  js/test/testdb.js (test.html shares it) and js/lang/tr-quiz.js (only for Turkish; now sets `window.I18NQ_TR`).
- Moves so the low files stop importing upward (which would start the whole game before `S`/`LS` exist): `fixTeam`
  base.js → rules/route.js, `starRow` route.js → ui/icons.js, the portraits → ui/portraits.js, `LS` → core/store.js.
  `SKEW` is set through `setSkew`. test.html and tools/qa reach in through the hooks at the end of js/main.js.
- test/load.js strips import/export and runs the files as before. tools/i18n/missing.js reads the module dictionary
  and now also finds phrases Prettier wrapped (`tt(\n "…"`, `tn(n, "…", "…")`): 550 found, as before the refactor.
- Checked: simulated module start order with every load-time use (through calls) already run; rules tests; desktop
  and phone playthroughs (same rounds, same flags); screen sweep; summit on test.html; Turkish menu. code=146.
- Open: on a phone the monitor sometimes flags the woman ~10px above the view for ~4s around round 3 (timing-
  dependent: seen once under load before modules, once after, not on a rerun). Browsers without import maps (Safari
  before 16.4) still run the game but fetch the js unversioned.
- Next: split music.js, rig.js, title-fx.js and map-fx.js (one wrapper each), then the rules file and a guard script.

### 2026-12-03 — refactor: big files cut at their seams (nothing else changed)
- css: base, screens, maps, climb, motion and postcard cut into 18 files at their section comments (none over 400
  lines); the list in `index.html` holds them in the same order, and joined in that order they equal the old css byte
  for byte. js/scene/backdrop.js: its second half (the PixelLab art, `ART`, `loadArt`) is now js/scene/art.js.
- Still over ~400 lines because each is one wrapper (an IIFE or a class) that can't be cut as a pure move: music.js,
  rig.js, title-fx.js, map-fx.js. They are split in step 3 (ES modules). tv.css, additions.css, paint.js, moves.js,
  climber-art.js, title.js and map-panel.js are 410–460 and stay as they are.
- Checked: load order, rules tests, phone playthrough (same rounds and flags as the save point), screen sweep. code=145.

### 2026-12-02 — refactor step 2: formatted by Prettier, one statement per line (nothing else changed)
- `.prettierrc.json` (120 columns) and `.prettierignore` (js/data/quiz.js and js/lang/ stay as they are). Every js and
  css file formatted: 6,240 lines averaging 96 characters (longest 1,791) became 22,680 averaging 32 (longest 472).
- Proven the same: each js file parses to the same program as before (AST compared, comments in order), each css file
  to the same rules (whitespace and number spelling normalized); load-order check, rules tests and playthroughs as
  before. One orphan unclosed comment line in css/title.css removed (it hid nothing).
- Comments that named the old files (js/game.js, js/scene.js, ...) now name the new ones. code=144.
- Next: files still over ~400 lines get split at their section seams, then ES modules (step 3), then the rules file.

### 2026-12-02 — refactor step 1: one job per file, in folders (nothing else changed)
- Save point: commit 279f17b (the last `main` before the refactor; the proxy refuses tag pushes, so no tag).
- `game.js`, `scene.js`, `climber.js`, `title.js`, `quiz.js` and `style.css` were cut at their section seams into
  60 scripts in `js/core`, `js/data`, `js/rules`, `js/net`, `js/ui`, `js/scene`, `js/audio` (+ `js/test`, `js/lang`)
  and 15 stylesheets in `css/`, loaded in the same order (lists in `index.html`). Pure move: the pieces joined back
  equal the old files byte for byte; no cut inside a statement or a CSS block; no file uses at load time a name a
  later file declares. Tests, translation check, screen sweep (only animated pixels differ), phone and desktop
  playthroughs and the test page: same as before.
- Code map rewritten (`pinnacle-codebase` skill), README, release skill, tools and test sandbox pointed at the new
  paths. Next: reformat to one statement per line (verified same program), then ES modules, then the rules file.

### 2026-11-30 — skill: making a climber (pinnacle-climber)
- New project skill `.claude/skills/pinnacle-climber`: a new or fixed climber is drawn from one approved reference
  picture along a base climber's skeletons; costs, steps, pitfalls (no rope in the description, 4 frames inline then
  downloads, check faces zoomed). Tools: `art/tools/climber-skeleton.py` (general, replaces onyx-skeleton.py),
  `art/tools/climber-check.py` (missing/size/edge/shift report, faces.png and bodies.png), `art/tools/px.py`.
- `tools/qa/play.js` takes `CHARS=a,b` to play with chosen climbers. Onyx's reference: `art/reference/onyx-ref.png`.

### 2026-11-30 — Onyx is one person in every animation (redone from one reference)
- The first redraw (edit_animation, text instruction, 4 frames a call) still varied: each call reads the text its own
  way and repaints over frames that already differed (tan vs fair skin, stubble, face shape). Text-based and
  repaint tools (edit_image, edit_animation, transfer_outfit on his own frames) keep each frame's old features.
- Now every frame is drawn by `animate_with_skeleton_v3` from ONE reference picture (his dangle frame 1, chosen by
  the owner), posed by the skeleton read from Birch's same frame (`estimate_skeleton`), so he keeps one identity and
  Birch's poses (the climbing geometry is Birch's). `art/tools/climber-skeleton.py` (with `art/tools/px.py`; reference saved as `art/reference/onyx-ref.png`); all 140
  frames, ~75 generations. Don't describe a rope in belay/yank (the game draws it); props (hammer, bottle) come
  from the description. Front view (`south.png`, faces and avatar) repainted from the same reference.
- Checked: frames sit within 0-2 px of the old ones (hammering and two tumble frames 4-6 px, placed by the feet);
  QA playthroughs with Onyx and Ember show the same monitor flags as Birch's baseline, no page errors.
- This is the method for any future climber: the `pinnacle-climber` skill (one reference picture + skeletons,
  `climber-check.py`, `CHARS=... node tools/qa/play.js`), never text-only edits.

### 2026-11-30 — map art sets: Sunstone Canyons first
- A map can have its own art set (`THEMES` in scene.js: backdrop `valley`, `rock-low`, `rock-high`, `ledge`, `ground`
  in `assets/themes/<map>/`, and `snow:false` for maps without snow). `loadTheme(id)` loads it when the team moves
  to a mountain on that map (from `drawTopo`); maps without a set keep the original art. Stale loads are dropped.
- Without snow (`FX.noSnow`): no snow caps, snowy ledges, summit snow or snowy signs; the wall's middle zone is the
  low and high rock half and half, so it pales on the way up.
- Sunstone Canyons (PixelLab, 60 generations): a canyon backdrop (384x688, spires, arches, river, sunset), the
  rock, high rock and ledge repainted as sandstone from the originals (shapes kept, so footing lines up), and the
  ground recoloured to dry grass and red earth (free). The other five maps follow once the owner has seen this one.
- A backdrop shorter than the view's depth (the canyon's is 688 px): under its foot, its bottom edge's main colour
  darkens in six stepped bands into the soil colour (a mirrored copy was tried and showed upside down; removed).

### 2026-11-29 — Turkish (interface)
- Language layer `js/i18n.js` (`LANG`, `tt`, `tn`, `upper`, `quizText`, `setLang`), dictionary `js/lang/tr.js`
  (~700 phrases), Settings → Language (English / Türkçe; first guess from the phone's language; switching reloads).
  Every interface string in game/climber/title/scene/account/main/quiz-generator/content goes through `tt()`.
- Each phone in its own language: the shared log stores the English phrase and parts (`logLine`/`logText`), radio
  quick calls go out in English and show translated (`talkText`), results translate camp names on display.
- Names stay English (owner): `lang="en"` on name elements. Pixel font: Turkish capitals; pop-up words get room for
  marks; the pixel web font loads its extended range.
- Questions: `js/lang/tr-quiz.js` (`I18NQ.tr`, by id, options in the English order), loaded only on a Turkish phone;
  built from batches by `python3 tools/i18n/quiz-build.py tr <batch.json…>` (adds to the file, checks ids/options).
  All 612 done (2026-11-29); new questions need a Turkish entry too, or they show in English on Turkish phones.
- `node tools/i18n/missing.js` lists untranslated phrases (0 now). Checked in Turkish: title, menus, settings,
  climber select, map and its card, profile, question, hint, reveal with a fall, camp, summit, team menu.

### 2026-11-29 — zoom out instead of splitting the view
- When the pair doesn't fit, the camera steps out a whole device pixel per art pixel at a time (crisp throughout),
  down to half size at most and never below 2 device px on phones (1 on 1× screens): `FX.zoom`, `zoomPx`,
  `setZoom` in scene.js. The canvas is rebuilt at the new scale, the camera's screen-side numbers rescaled so the pair
  stays put, and a CSS scale eases old size → new (0.55 s). Back in after 1.2 s comfortably close with nothing moving.
- Phones and computers never split now; if they don't fit even fully out, the camera keeps the player's own climber
  and `paintOffTag` draws the partner's P1/P2 tag with an arrow at the edge (only when really out of sight, measured
  to the question sheet's live top). The big screen still splits.
- Measured (Mossback, tallest pitches, full 2-pitch gap): 3× phone 1.33 → 0.67 CSS px, both in view, no split;
  2× phone has one step (1.5 → 1.0), the partner may go behind the sheet there and the tag shows.

### 2026-11-29 — rope limit 2 pitches; "partner joined" notice
- `MAX_GAP` 3 → 2 (owner). Everything reads the constant (rules, HUD "Gap x/2", tips, captions, rope slack);
  the rope-catch test now builds its case from `MAX_GAP`.
- Someone joining a rope team: everyone already on it gets a toast, fanfare and buzz (`joinSeen`, from the team
  listener; also on the big screen). In the background the tab title blinks and, if allowed, a system notification
  shows (via the service worker; tapping it returns to the game). Permission is asked once, when sharing the invite
  (`askNotify`). No push server: it only fires while the page is still alive somewhere. Checked live (team UTXJT5).
- (Superseded the same day: the view now zooms out instead, see above.) Split view is NOT removed: two pitches are 256–448 art px (pitches 128–224 px), plus ~106 px for heads and boots,
  against ~300 art px of open height on a phone. Options for the owner in the session notes.

### 2026-11-29 — "Get the app" in the title menu
- New menu item and card (`APP`, `appHtml`, `appSync` in game.js): Chrome/Edge/Android get an "Install Pinnacle"
  button (the browser's `beforeinstallprompt`, held until tapped); iPhone/iPad get Safari's two steps (Share → Add to
  Home Screen); other browsers get the menu steps. Hidden once installed or opened from the home screen
  (`display-mode` / `navigator.standalone` / LS `installed`). Checked at 320×568 with Continue: the menu fits.

### 2026-11-29 — two real players on the live database (fixes from it)
- Drove two separate browser profiles (390×844) through create → invite link → join → climber select → map vote
  → set off → five rounds (one wrong answer and fall), with a radio message, on the live database. Everything
  stayed in sync (question, order, timer, reveal, P1/P2 tags, split view, radio bubble).
- Fixed: requests sent before the sign-in scripts had loaded went without a token (the first presence beat was
  refused, 401): `acctReady` now waits from page load (`acctDone` in account.js), and `beat()` waits for it.
- Fixed: map banners measured only their flag (the plate hangs outside the button), so `placePins` let a plate
  cover the map's tool buttons; it now measures flag + plate.
- Fixed: the climber select reopened on every visit until a climber was explicitly changed; "Let's climb" now
  saves the climber shown.
- Expected, not a bug: a 412 on `teams/<code>` when both phones settle a round at once (one wins by ETag).
- Test teams left in the live database: KMS72E ("Ridge Runners") and CG2XV9 ("Second Pitch").
- The Pinnacle cloud environment now allows the database, gstatic and Google sign-in hosts (for this kind of test).

### 2026-11-29 — summit top-out
- The pull-up has weight: its frames no longer share the time evenly (`MANTLE_W`/`mantleK` in scene.js: a beat
  hanging, a slow heave and press over the lip, a quick knee-up and stand). At the summit: a chalk dip and a pause
  before the heave, a slower pull (1.9 s) with a grunt, and a beat standing before walking up the ridge.
- Fixed both climbers ending on the same spot on the top (the "partner already there" check compared exact pitch
  indices and ignored a partner still walking up the ridge), and the second walking through the leader: on the top
  the leader takes the far spot (`restSpot`), the second stops by the edge.
- `tools/qa/capture.js summit` (N=frames) captures a summit arrival.

### 2026-11-28 — installable app, badges, 102 questions, question reports, volumes, colour-blind marks
- PWA: `manifest.webmanifest` (full screen, icons 192/512 maskable, new `assets/icon-512.png`) and `sw.js` (same-origin
  GET only: `assets/` cache-first, page/scripts/styles network-first with the cached copy offline; raise `VERSION`
  to drop old caches). Registered in `js/main.js` on https, never in test mode.
- Badges (js/climber.js `BADGES`, 20): derived from the profile, kept in `profile.ach` once earned (merge keeps the
  earliest). A profile's first check files existing badges quietly; new ones toast. Shown in the profile.
- 102 new questions (all tiers, all themes; ids after "third batch" in js/quiz.js) — want a human fact-check.
- "Report this question" under the answer: Wrong answer / Unclear / Typo → `reports/<question>/<uid>` = {why, at}.
  **Owner: paste the new `database.rules.json` into the Firebase console** (adds `reports`), then read reports there.
- Right/wrong answers carry a ✓/✕ as well as colour. Separate Effects and Music volume sliders (Settings;
  `sndVolumes()`, `SND.musicOut`).
- Owner's plan: a partner-find function will pair players. No solo mode: the game is built for two.

### 2026-11-28 — map on small phones: banners, trail, top bar
- `placePins()` (game.js, after fitWorld each frame): each mountain banner is nudged (CSS `translate`) inside the
  screen and clear of the top bar's buttons, the map card and its tool buttons, and the other banners (nearest clear
  spot above/below). Checked 320×568 to 390×844, all six maps: no overlaps, nothing cut off.
- Trail: the "ahead" stretch is now visible stones; each next stop's way up from its foot to its banner is drawn.
  Framing keeps what matters above the bottom controls (the painting still covers the screen).
- Top bar on wide screens no longer stops short on the map (the question-column offset applied only off the map).

### 2026-11-28 — points, ranks, progress; title: where you are, who's waiting, time of day
- Points (js/climber.js): right answers 5+5×tier, +5 when both right, kept per expedition in `profile.pts[team:n]
  ={r,v}` (merge takes the larger); summits 100+50×map, stars 40, maps 250, daily climbs 75 derived from the
  profile. `RANKS` Hiker→Legend of the Peaks, `profStreak` (days played), `profWhere` (next map + stars).
  `pointsSeen` (via climberSeen) counts a round once and toasts a new rank; `ptsLine` shows the gain under a result.
- Profile: Progress (rank, points, bar, streak, how points are earned) and Journey (stars per map). Title: rank chip
  top-left (opens the profile), Continue's subline "Next: <map> · x of y stars".
- Invite link: "<name> is waiting on the rope" with their climber's face, a name field and a big Join (main.js
  passes `by`/`char`).
- Title follows the local clock (TFX `light()`, `?tod=night|dawn|day|dusk` to force): gradient wash, stars and an
  aurora in the sky mask at night.

### 2026-11-28 — title: the rope team, an entrance on the beat
- The lone painted climber is painted out of both title images; TFX draws the player's climber (`myChar()`) at the
  edge and the last partner's (`LS partnerChar`, saved in game.js render; else a matching one) behind, as map minis,
  roped together. Breath comes from the leader.
- Entrance on the theme's tempo: logo lands, slogan a beat later, menu items an eighth note apart (CSS keyframes,
  fill backwards). "Tap anywhere for music" hint until sound starts; `music:start` event (music.js `announce`)
  flashes the logo on the title theme's first downbeat, which now opens on a crash.

### 2026-11-28 — working on main
- From now on all work is committed directly on `main` (owner's instruction); CLAUDE.md and pinnacle-release updated.

### 2026-11-28 — music transitions
- Changing piece waits for the next beat; the outgoing piece's low-pass closes as it fades. Climb, camp and summit
  arrivals land a beat later on a riser into a crash; map paging and back-to-title get a whoosh and a crossfade.
  Quick map paging is debounced (450 ms) so only the settled map's piece starts. `begin`/`retire`/`sync` in
  `js/music.js`. Offline render harness (in the session scratchpad) renders pieces and a transitions demo to MP3.

### 2026-11-28 — new soundtrack
- `js/music.js` rewritten: a section-based synth engine (supersaw/analog pads, filtered plucks, FM bells, sub and
  driven basses, drum grooves, fills, crashes, risers, drops, kick sidechain, echo, hall reverb) and 10 pieces on one
  motif (5–7–8…10 from the original climb tune): title "Pinnacle", "The Climb" (upgraded, levels 0–2, tension
  ticks), one piece per map (`MUSIC.map(i)`; the map screen plays the map on show), camp, summit. Mixes levelled
  (sections ~0.05 RMS). iPhone silent-switch fix in `js/audio.js` (`sndUnlock`). Listening page: an artifact built
  from music.js. Open: owner to listen and give notes per piece.

### 2026-11-28 — camera no longer pans with the question panel
- Under a bottom panel the climb was framed in the space left above it, which changes every phase (count, answers,
  result), so the view panned up and down all round. `sceneArea` now frames in the smallest space seen at that
  screen size (`FX.areaMin`), so the view holds still. Measured: open height swung 275–564 px; camera now steady.

### 2026-11-27 — map plate, map paging, worklog and skills
- Map plate: subtitle split into two lines; nothing can widen the plate past its frame (it overflowed on Aurora).
- Paging maps keeps the view's height; only the team's own map settles vertically (it glided up/down on tall windows).
- Added this worklog, `CLAUDE.md`, `.claude/skills/` and `tools/qa/` (static server, frame monitor, playthrough,
  screen sweep, frame capture, map-paging check) and `art/tools/mapgrid.py`.

### 2026-11-27 — living title screen
- Snow at two depths on the summit's wind, high cloud streaks behind the peak (sky mask), pine crowns swaying a
  pixel in gusts, the climber's breath every few seconds, the first menu item's markers nudging at rest. `js/title.js` (TFX).

### 2026-11-27 — quiz
- 16 tier-4 Animals/Nature questions (tier 4 was 93/136 Mountains). Canyon hint fixed. The pre-result beat reads
  "Testing the holds" (rope wording only on a real jerk). Camp/summit results worded as the push to them.

### 2026-11-27 — glitch pass, camp, falls
- Climber select in phone landscape (two columns); map card scrolls on short screens; team menu close X visible;
  Privacy link hidden over open title panels; post-fall reach timed by distance; pull-up eases in (was a 9 px snap).
- Camp make/break ~4 s each (was ~7). After a fall the rope swings the climber in to the rock before they reach.

### 2026-11-27 — phone framing, rope down the face
- Phones scale by whole device pixels, ~300 art px of open height: a pair a pitch apart no longer splits the view.
- From a belayer standing back, the rope runs to the wall's foot and up the face.

### 2026-11-26 — map trails, title birds
- All 12 trails (6 maps × wide/tall) hand-laid on the paintings (`art/maps/routes.json` → `art/tools/trails2.py` →
  `assets/maps/trails.json`); the old tracer cut through forest and up cliffs. Painted, frozen birds removed from
  the title art; animated flocks start in the sky.

### 2026-11-26 — polish review and the rope
- Review published as an artifact. Quiet rope (palette, damping, springs keyed by pin id, tie points per frame from
  `art/tools/ties.py`, knots over sprites, split-view divider as the rope), falls caught on a real pin, pass-by
  without floating, directional shake gated by reduced motion, fewer pop-up words, climb rhythm, scene-clock timers,
  HUD "Gap", tap to continue, rope lab in `test.html`.
