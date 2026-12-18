---
name: pinnacle-codebase
description: A map of Pinnacle's code (which file holds each system and its key functions), so a change can go straight to the right file instead of reading or searching everything. Use before reading or editing anything under js/ or css/.
---

# Where things are

Plain HTML/CSS/JS, no build. One job per file. The js files are ES modules: **the import lines at the top of a file
say exactly what it uses and where that lives**, so read those instead of searching. `index.html`'s `MODS` list is the
order they start in (a module's own imports run first); a file may only use, while it loads, what has already run.
To find a name: `grep -rn "export .*\bname\b" js/`.

**js/core/** the plumbing
- `i18n.js` (loaded first): `LANG`, `tt(phrase,{slots})`, `tn`, `upper`, `quizText`, `setLang`.
- `store.js`: `LS` (this device's settings in local storage). `base.js`: state `S`, `$`, `esc`, `fmt`, `asset`, `say`,
  `toast`, `now`/`setSkew` (the database's clock), `fb` (database REST + listen), `conn`.
- `tick.js`: the quarter-second tick, `nextAfterMs`, `autoNext`.

**js/data/** what the game is made of: `content.js` (route `FORKS`/`ALT`, `MAPS` with each map's `order`, `MOUNTAINS`), `roads.js` (`ROADS`: each painting's camp and the stops' card pins), `road-paths.js` (`ROAD_PATHS`: the painted roads as traced by art/tools/roadtrace.py; generated), `quiz.js` (`QUIZ`:
id, tier 1–4, cat, q, o[0] right, hint, x). **js/lang/**: `tr.js` (interface), `tr-quiz.js` (questions).

**js/rules/** how a climb works (tested by `node test/rules.test.js`)
- `progress.js`: where a team is on the maps (`progress`, `stopState`, `isOpen`, `mapDone`, `currentMap`), from its climbs
  alone; `road.js`: each map's road worked out from `data/road-paths.js` (`roadOf`, `drive`, `checkRoad`).
- `route.js`: stages, pitches, `MT`, `posOf`, `MAX_GAP`, `newExp`, `fixTeam` (a team record's shape),
  `GOALS`, `ascentStars`, `fmtDur`.
- `questions.js`: `pickQuiz`, `quizById`, daily climb, `EVENTS`. `quiz-gen.js`: `PEAKS`, `genQuiz`, `genById`.
- `judge.js`: `judge`, `applyOutcome` (a round's result). `actions.js`: `guarded`, `startPitch`, `advance`, hooks,
  chalk, scout, camp votes, choosing mountains, `submit`, `tryResolve`.
- `profile.js` (the climber's own record, merge), `points.js` (`RANKS`, `rankOf`, `pointsSeen`), `badges.js`.

**js/net/**: `session.js` (presence, `openTeam`, `openScreen`, answers), `account.js` (sign-in), `leaderboards.js`.

**js/ui/** what the player sees
- `title.js` (title menu `showHome`, `PF` 5-pixel font, logo). `title-scene.js` (`TSC`): the living scene behind it,
  from the game's own art (Greenvale's valley seen right of its waterfall, its flag, snow, clouds, and the small Onyx
  and Ember on a ledge); `title-life.js` (`LIFE`): the valley's mist, circling hawk and flock.
- `lobby.js` (`renderLobby`, create/join), `leaderboard-panel.js` (the title trophy's Leaderboards card), `settings.js` (settings rows, install card `APP`, log lines), `qr.js`.
- `render.js` (`renderBar`, `render`, `renderPanel`), `panels.js` (`answerView`, `outcomeOf`,
  `revealView`), `panel-wiring.js` (`wirePanel`, `updateDynamic`), `camp-summit.js` (camp, summit, share card).
- The climb's UI (owner's reference pictures, 2026-12-14): `climb-hud.js` (`renderHud`: the team's cards with hearts =
  hooks left, the gold route, the level tag; `answerState`, `teamStatusHtml` the cards under the question),
  `climb-feedback.js` (`showFeedback`: the "Correct!"/"Missed!" ribbon once per round), `climb-keys.js` (`renderKeys`:
  1-4/A-D, Enter, H/C/T, and the desktop keys bar). css: `climb-hud`, `climb-panel` (parchment base, banners),
  `climb-card` (peak, serif question, plaques, clock bar, status cards, keys bar), `climb-feedback`, `climb-camp`,
  `climb-summit` (the gift, prize and summit cards), `climb-prize` (the prize card over the scene), `climb-paper` + `climb-paper-text` (the old-paper look over all of them: sheet, torn edge via #paperEdge in index.html, ink plaques).
- Map: `map-panel.js` (`renderWorld`, `renderPop`, `lookMap`), the level map as a card after the owner's "Summit Map"
  reference: `summit-map.js` (`SMAP`, the card, stops, plaques placed clear of each other, the maps either side, swipe),
  `summit-map-draw.js` (`SMD`, `framing`: the close-up of the painting in whole pixels, the pebble trail, clouds,
  sparkles, the new stretch filling gold), data in `js/data/summit-maps.js` (each map's view and stop spots; css/summit-map.css;
  screenshots: `ALL=1 PEAKS=fernhill:7 node tools/qa/mapshot.js qa-out <map index>`). Wardrobe (the Cozy Basecamp cabin): `wardrobe-panel.js` (`openWardrobe`, `CABIN` the
  painting's measures, `place` the layout, `putOn`/`takeOff`/`tryOn`), `wardrobe-grid.js` (shelf marks, tiles, `infoHtml`
  the piece's card), `merge-panel.js` (the merge bench), `wardrobe-state.js` (art: art/wardrobe/README.md), `mountain-card.js` (`mountainCard`, `fitMountainCard`: the card a tapped mountain opens over the
  blurred map, after the owner's Pine Knoll reference; css/mountain-card.css + mountain-card-foot.css, pictures
  assets/ui/ref/mc-*.png by art/tools/mcard.py), `summit-card.js` (`summitCard`: the compact card on the phone steering
  the TV; `mayGo`, `cardState`, `unlockText`; css/summit-card.css).
- `menu.js` (team menu, simulated partner, invite), `icons.js` (`ICON`, `pix`, `starRow`, route map), `portraits.js`,
  `radio.js`, `report.js`, `tips.js` (`TIPS`, `coach`), `join-notice.js`.
- Profile and kit: `profile-panel.js`, `profile-summary.js`, `climber-select.js` (`charScreen`, `CHARS`), `kit.js`.

**js/scene/** the climb on a canvas
- `state.js` (`FX`, constants), `pixels.js` (palette `C`, `rect`, `pline`, sprites), `backdrop.js` (painted valley),
  `art.js` (`ART`, `THEMES`, `loadArt`: the PixelLab art and map themes),
  `cliff.js` (rock chunks; `wall-features.js` the slab wall's cracks and ledges), `rugged-wall.js` +
  `rugged-front.js` (the rugged wall, kept: a broken rock edge behind the climbing line, plants and stones in front
  of the climbers; `?wall=classic` turns it off), `route.js` (`holdXY`, `restSpot`, `rigTargets`, roles).
- Climbers: `climber-art.js` (`CYC_*`, `MANTLE_*` timing, `tieOf`, `climbAt`, `loadClimber`), `climber-geo.js`
  (each climber's measured numbers: `TIE_GEO`, `CLIMB_GEO`, `MANTLE_SK`, `shareBase`), `climber-pose.js` (`POSES`,
  `pixelSprite`), `rig.js` (`class Rig` and its moves),
  `rig-update.js` (`Rig.update`: physics each frame), `rig-draw.js` (`artFrame`, `blit`, `draw`); the last two are
  plain functions using `this`, put on `Rig.prototype` at the end of rig.js. `inbetween.js` (the drawn in-between
  poses beside the climb, walk, cheer and mantle clips, `assets/climbers/<who>/<clip>x/`: `USE`, `artAt`, `climbX`,
  `loadInb`; made with art/tools/inbetween.py and inbetween-install.py, ANIMATION_BIBLE.md §4 and §14).
- `rope.js` (`class Rope`), `effects.js` (particles, pop-up words), `camp-art.js` (tents, signs, summit),
  `loop.js` (`ensureScene`, `sceneArea`), `camera.js` (`updateCam`, zoom), `paint.js` (rope pins, `frame`, `paint`,
  `paintView`), `overlays.js` (title cards, captions), `moves.js` (camp, `climbRig`, `fallRig`), `director.js`
  (`DIR`, `runEvent`, `runSummit`, `drawTopo`), `summit.js` (`SUMMITS` and `SUMMIT_OF`: each mountain's own summit
  painting, its ground and gaps; how to make one: art/summit/README.md), `summit-draw.js` (the painting, its monuments,
  flames, flag and sign).
- The summit prize on the scene: `birds.js` (`BIRDS`: the white dove that brings it, the golden eagle kept; `feet`
  per frame), `delivery-flight.js` (the flight as functions of time: `talons`, `boxPose`, `wingFrame`, arrival /
  hover / lower / touch / let go; landing sparkles, speed lines), `delivery.js` (`drawDelivery`, the gift box, its lid
  opening, the cues), `prize-reveal.js` (the prizes out of the box); `banner.js` (`banner`: the summit's golden
  "Level complete!" ribbon near the top, css/summit-banner.css).

**js/audio/**: effects: `sfx.js` (the audio context, the mix layers music/ambience/effects/ui, `sfx(kind, opts)`,
`buzz`, `SND`), `sfx-bank.js` (`BANK`: each sound's level, variation, cooldown, priority), `sfx-sprites.js` (made by
`art/sfx/build.py`: where each sound sits in `assets/sfx/<group>`), `sfx-synth.js` (the stand-in until the files load),
`ambience.js` (`AMB.scene`, `ambAt`: wind beds per map, night at camp, rain, spot sounds). The sounds are designed in
`art/sfx/` (Python; `INVENTORY.md` lists every event and its sound). The soundtrack: `music.js` (`MUSIC`, the player,
and the notation explained at its top), `synth.js` (song chain, voices, notes, drums), `instruments.js` (`PR`, `ARP`,
`BASS`, `DR`, `MOTIF`), `songs.js` (`SONGS`: title, climb), `songs-maps.js`, `songs-summit-camp.js` (`MAPSONG`). **js/main.js**: boot.
**js/test/testdb.js**: the in-memory database for `?test`.

**css/** in load order, each layer building on the ones before (later rules win): `base` (fonts, kit, frame, top
bar), `panels` (play column, HUD, panels, buttons, timer), `reveal-camp` (reveal, camp, lobby, route map), `overlays`,
`phone` (narrow layout), `climb`, `camp-radio`, `map`, `menu-phone`, `title`, `touch`, `tv`, `maps`, `map-full`
(full-screen map, plate), `map-cards` (account, goals, events, leaderboards, kit, profile cards), `select` (climber
select), `profile`, `title-look`, `sheets`, `postcard`, `postcard-map`, `postcard-phone`, `altimeter`, `motion`,
`motion-quiz` (question, toasts, reduced motion), `bigscreen`, `reward`, `wardrobe` (the cabin, sign, climbers),
`wardrobe-grid` (the board, shelf marks, tiles), `wardrobe-card` (the piece's card, buttons), `wardrobe-layout` (wide and
tall), `wardrobe-merge`, `additions`, `feedback`, `map-stops`, `summit-card`, `menu-plank` (`.mplank`, the reusable wooden menu plank; `title-plank` puts it on the title),
`controls` (the shared `.xbtn` close button, `.seg` tabs and the map's tool strip), `wood-ui` and `kit3` (the UI kit; kit3 names each material's pixel nine-slice from assets/ui/kit3, drawn by art/tools/uikit3.py, as `--wki-*`, and the type; `kit3-title`, `kit3-screens` (summit card, wardrobe), `kit3-map`, `kit3-climb` its screens: wooden
windows, cream plaques, red/green buttons, slots, tabs, tracks, ribbons as nine-slice border images from
assets/ui/kit, drawn by art/tools/uikit.py, now mostly smooth materials as `--wkb-<name>` background and `--wks-<name>` box-shadow tokens, with `--wk-deco` (vine and flowers) over the windows; the font is Nunito, `--wk-font`), `wood-ui-screens` (title sign and menu,
top bar, climber select, team menu, settings), `wood-ui-map` (name plate, stop tags, mountain card), `wood-ui-summit` (the summit card's reference layout),
`wood-ui-daily` (daily climb and kit windows), `wood-ui-profile`, `wood-ui-wardrobe`, `wood-ui-wardrobe-phone` (the phone wardrobe's one-window layout), then the climb's UI (`climb-hud`,
`climb-panel`, `climb-card`, `climb-feedback`, `climb-camp`, `climb-summit`, `climb-prize`, `climb-paper`, `climb-paper-text`, then `wood-ui-climb`, the kit on the climb's cards, last). Corners: a card 6 px, what
sits on it 4 px (css/postcard.css). A rule goes in the file of its screen;
mind that a later file may override it. The list in `index.html` is the order.

**Languages**: shared data stays English and is translated when shown (the log: `logLine`/`logText`; radio calls:
`CALLS`/`talkText`; camp names in results). Names (maps, mountains, climbers) stay English with `lang="en"`.
