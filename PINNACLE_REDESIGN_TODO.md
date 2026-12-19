# Pinnacle — redesign to-do and decisions

The owner's review of what to improve next (brief of 2026-12-18). Claude proposes, the owner decides **one task at a
time**; nothing is built until the whole list has been reviewed and the owner says to start. Every decision is
recorded here as it is made, so a later session can carry on. The owner's way (2026-12-18): one short yes/no
question per task that sums it up; details only when asked.

Statuses: `[ ]` not reviewed · `[x]` approved · `[-]` skipped · `[~]` postponed · `[!]` needs modification ·
`[✓]` completed

## Progress

| Total | Approved | Skipped | Postponed | Needs change | Completed | Not reviewed |
|---|---|---|---|---|---|---|
| 26 | 1 | 1 | 0 | 0 | 20 | 4 |

Now reviewing: **T22**.

## What works and stays

- The pixel-art identity: the day paintings, the rugged wall, the small Onyx and Ember, the summit paintings.
- The title as it is now (2026-12-18): the wooden menu planks (`.mplank`), account plate, trophy and gear, the
  zoomed-out phone scene.
- The level map's paper cards with stars and corner badges, and the mountain card after the Pine Knoll reference.
- The climb HUD (portraits, hearts, altitude, gear chips), the "Correct!" banner, the strong rope jerk (standing
  decision).
- The wardrobe cabin, the climber select, English and Turkish, relaxed timer and text size.

## What the analysis found (2026-12-18)

From a capture of every screen at phone, sideways phone and desktop size (`tools/qa/screens.js`, `climbshot.js`):

1. **Two looks side by side.** The title and the map now use wood planks and paper cards; every panel behind them
   (New expedition, Settings, Account, Join, Leaderboards, Team menu, Camp) is still the older cream card. The panels
   sit docked at the bottom of a phone over an empty painting of a far peak, and the Account panel is cut off.
2. **Buttons have no system.** Red (Create rope team, Make camp, Choose Mountain), green (Let's climb), cream, plank
   and gold: the same job looks different on different screens.
3. **Three or four type faces** (Barlow Condensed, Fredoka "Pinnacle Round", a serif on the question and "Correct!",
   Nunito), with no fixed sizes.
4. **Entry points are unclear.** "2 Players" opens Join a team, though every expedition is for two players; New
   expedition asks for your name again even when the account plate knows it.
5. **Empty states teach nothing**: an empty wardrobe is 12 identical locked tiles, empty leaderboards one sentence.
6. **Desktop wastes room**: the map is a narrow card with the next map dimmed beside it; the question card is small at
   the bottom left of a large screen.
7. **Technical**: 85 stylesheets in load order, where each screen has 5-17 layers overriding each other (one has
   131 `!important`s), which makes every UI change slow and risky; 113 module files fetched one by one on first
   load; no prompt to reload when a new version is out (audit NET-5/8).

## Tasks, in review order (most impact first)

### Overall visual identity and UI consistency

- [✓] **T01 · One menu sheet for every panel.**
  Now: the panels are older cream cards docked at the bottom of the phone, over an empty far-peak painting; on
  desktop small cards in the middle; the Account panel is cut off at the bottom.
  Change: one shared "menu sheet": a parchment sheet with a plank header for its title and a plank Back button,
  centred, as tall as the screen needs, scrolling inside itself; opened over the title scene (blurred and dimmed
  behind it), not a different painting. New expedition, Join, Settings, Account, Leaderboards and the team menu use it.
  Why: the single largest inconsistency left; every non-game screen gets the title's look at once.
  Complexity: Large. Depends on: none (the `.mplank` component exists). Affects: css of those panels and the
  lobby's panel opening (js/ui/lobby.js); no game logic.

- [✓] **T02 · Three kinds of button, used the same everywhere.**
  Now: red, green, cream, plank and gold buttons doing the same jobs on different screens.
  Change: plank = moving between screens (menu items, Back); one bold colour for the screen's main action (green
  "go": Create rope team, Let's climb, Choose Mountain, Make camp); cream paper = secondary actions. One css file
  defines them; screens use the classes.
  Why: players learn once what a button does by how it looks. Complexity: Medium. Depends on: T01.

- [✓] **T03 · Two type faces, fixed sizes.**
  Now: Barlow Condensed, Fredoka, a serif and Nunito mixed, sizes picked per screen.
  Change: Barlow Condensed for labels, buttons and headings (as the planks); Fredoka for names and numbers on paper
  (as the map cards); the question keeps one readable face. Five sizes as tokens.
  Why: the screens read as one game. Complexity: Medium. Depends on: T01, T02.

### Main menu

- [✓] **T04 · "2 Players" becomes "Join a team".**
  Now: the bottom left plate says "2 Players" but opens Join a team (team code, big screen).
  Change: label "Join a team" with a key or code icon; same place, same plank.
  Why: says what it does; every expedition is two-player already. Complexity: Small.

### Account and player profile

- [✓] **T05 · The account plate opens a profile, not only a sign-in form.**
  Now: Account shows sign-in fields; the climber profile is a separate button inside Settings.
  Change: one Profile sheet behind the plate: your name (editable), climber, stars, summits, rank; signed out it
  shows what signing in keeps (teams, stars) above the sign-in buttons.
  Why: the plate promises "you"; one place for everything about the player. Complexity: Medium. Depends on: T01.

### New expedition

- [✓] **T06 · New expedition in one short step.**
  Now: two cards: "Your name" and "Rope team name", then Create rope team.
  Change: your name filled in from the profile (asked only the first time), the team name optional with a suggested
  one ("Pine Rope" etc.), one Create button, then straight to inviting the partner.
  Why: fewer fields before the fun. Complexity: Medium. Depends on: T01, T05. Affects: lobby flow, not the team
  record.

### Settings

- [✓] **T07 · Settings grouped.**
  Now: one long list (How to play, Climber profile, Account, Get the app, language, tips, sounds, volumes, text size,
  fullscreen, privacy).
  Change: four groups with small headings: Game (language, tips, relaxed timer), Sound (switches and volumes),
  Display (text size, fullscreen), Help and links (how to play, get the app, privacy). Profile moves out (T05).
  Why: easier to find things on a phone. Complexity: Small. Depends on: T01.

### Leaderboards

- [✓] **T08 · Leaderboard rows worth looking at.**
  Now: tabs and one sentence when empty; plain rows when filled.
  Change: rows with both climbers' faces, team name, time and stars, your team highlighted and pinned at the bottom
  if off the list; empty: "No one has climbed today's daily yet" with a button to start it.
  Why: makes competing visible and inviting. Complexity: Medium. Depends on: T01.

### Wardrobe and equipment

- [✓] **T09 · An empty wardrobe that points somewhere.**
  Now: a new player sees 12 identical locked tiles.
  Change: the first locked prize shown large with "Climb Pine Knoll to win it" and the mountain's picture; the grid
  below it.
  Why: turns an empty screen into a goal. Complexity: Small.

### Climber selection

- (No task: it works. P1/P2 tags, the partner's choice and Let's climb are clear.)

### Mountain selection map

- [✓] **T10 · The map uses a desktop screen and a sideways phone.**
  Now: on desktop a narrow card with the next map dimmed beside it; sideways phones are cramped (audit UI-3).
  Change: on wide screens the map fills the height with its cards larger; the next and previous maps become plank
  arrows; the mountain card docks beside it instead of over it.
  Why: desktop players see most of the game here. Complexity: Medium.

### Mountain information cards

- [-] **T11 · The climbers on the mountain card wear their clothes.**
  Now: the two little climbers on the ledge are drawn without what they wear.
  Change: draw them with their worn pieces, as the climb does.
  Why: small, but prizes should show everywhere. Complexity: Small.

### Climbing gameplay interface

- [✓] **T12 · Gear chips that explain themselves.**
  Now: three icons with counts (hook x3, chalk x1, hint x1) and no words; the first-question tip is open (FTUE-3).
  Change: the first time, each chip has a short label and a one-line tip; afterwards a long press or hover names it.
  Why: players don't use gear they don't understand. Complexity: Medium.

- [✓] **T13 · The question card sized for desktop.**
  Now: on desktop the question card is small at the bottom left of a big screen.
  Change: centred at the bottom, wider, larger type, the scene still filling most of the screen.
  Why: easier to read at desk distance. Complexity: Small.

### Question and answer interface

- [✓] **T14 · Clear answer states.**
  Now: cream answer plaques; picked, partner picked and waiting look much alike.
  Change: your pick outlined in your colour, your partner's mark shown on their pick once revealed, "waiting for
  Ember" under the card; letters A-D on the plaques.
  Why: the two-player moment is the heart of the game. Complexity: Medium. Depends on: T02.

### Correct and incorrect answer feedback

- [✓] **T15 · "Missed!" as clear as "Correct!".**
  Now: the right answer gets a banner with rays; a wrong one or a rope jerk is told mostly in the text below.
  Change: a matching banner for a miss and for the jerk that says what happened ("Ember slipped: a hook held her").
  The jerk itself stays as strong as it is.
  Why: players must understand why they didn't climb. Complexity: Medium.

### Camp and resting screens

- [✓] **T16 · Camp: tap the gear to choose it.**
  Now: three gear cards and a greyed "Pick a piece of gear" button plus Skip.
  Change: tapping a gear card chooses it (the partner's vote shows on it); the button disappears; Skip stays.
  Why: one tap less, no dead button. Complexity: Small. Depends on: T01.

### Team management

- [✓] **T17 · Team menu in tabs.** (built 2026-12-19, code=301)
  Now: one long sheet: route map, record, log, settings, three buttons.
  Change: tabs Route, Record, Log, Team; the route as little mountain and camp icons instead of numbered boxes;
  Back to the climb as the main button.
  Why: shorter, easier to scan mid-climb. Complexity: Medium. Depends on: T01, T02.

### Animations and game feel

- [✓] **T18 · One way for sheets to open and close.** (built 2026-12-19, code=302)
  Now: panels arrive in different ways on different screens.
  Change: every sheet slides up and fades in (240 ms), closes the same way; plank buttons press down a pixel.
  Why: the game feels like one piece. Complexity: Small. Depends on: T01.

### Sound effects and music

- [✓] **T19 · A sound board for the owner's listening pass.** (built 2026-12-19: sounds.html)
  Now: the owner's notes per sound are still open (art/sfx/INVENTORY.md), and hard to give from inside a climb.
  Change: a small test page that plays every sound by name, so you can listen and write notes in one sitting.
  Why: unblocks the sound polish. Complexity: Small.

### Mobile responsiveness

- [✓] **T20 · Every screen checked on a small phone.** (built 2026-12-19, code=303)
  Now: tested at 390x844; small phones (360x640, iPhone SE) and notches not checked screen by screen.
  Change: add those sizes to the screen capture, fix what overflows or overlaps.
  Why: many players have small phones. Complexity: Medium. Depends on: T01.

### Desktop responsiveness

- (Covered by T01, T10 and T13.)

### Language

- [✓] **T21 · Turkish fits.**
  Now: new UI checked mostly in English; Turkish words are often longer.
  Change: capture every screen in Turkish and fix overflowing labels.
  Why: half of the game's language. Complexity: Small.

### Performance and technical improvements

- [x] **T22 · Retire the old style layers.** (in progress: see the decisions log)
  Now: 98 stylesheets (2,345 `!important`s); each screen's look is several layers overriding each other, up to 131 `!important`s in one
  file.
  Change: for each screen, keep only the rules that are actually seen, in one file per screen; delete the dead
  layers. No visual change, checked by before/after screenshots.
  Why: every later UI change becomes faster and less risky. Complexity: Large. Best done after T01-T03.

- [ ] **T23 · Tell players when a new version is out.**
  Now: an open tab can keep running an old version (audit NET-5/8).
  Change: check the version now and then; when it changed, a small plank "New version: tap to reload" (never during
  a question).
  Why: fewer "old bug" reports, both partners on the same version. Complexity: Small.

- [ ] **T24 · Faster first load.**
  Now: 113 js files and 85 css files fetched one by one (audit PERF-1).
  Change (needs your decision, changes how releases work): a release script that joins them into one file each
  before pushing; the source stays as it is.
  Why: much quicker first start on phones. Complexity: Medium. Affects: the release process.

### Accessibility

- [ ] **T25 · Keyboard and focus on the new UI.**
  Now: the new planks and cards are checked with the mouse and touch only.
  Change: every button reachable with Tab, a visible focus ring in plank style, Escape closes sheets.
  Why: desktop players and accessibility. Complexity: Small.

### Onboarding

- [ ] **T26 · First climb walkthrough checked end to end.**
  Now: first-time tips exist but were written before the redesign.
  Change: play a first climb as a new player, rewrite or drop tips that no longer match the screens.
  Why: the first five minutes decide if players stay. Complexity: Small. Depends on: T12.

## Decisions log

(Each decision with its date, newest first.)

- 2026-12-19 · **T22: the layers merged** ("Yes, merge them"). 98 stylesheets → 20, one per screen (plus kit,
  controls, TV, motion); every cascade outcome kept and proven: tools/qa/stylediff.js read every element's final
  style in 116 states at 4 sizes with the old sheets and the new on the same page: identical. Left of T22: properties
  inside live rules that never win, and the screen files over ~450 lines split by part.
- 2026-12-19 · **T22 approved** ("Yes, … behind new components you can actually see the old ones still when
  rendering"). Recorded frame by frame: a window opened the first time showed its words over the screen behind until
  its paper loaded, and every window stayed see-through for its 240 ms entrance. Fixed (pictures loaded behind the
  loading screen; windows solid within ~90 ms). Then 994 dead style rules deleted in two proven cuts: 484 that name
  no class in the code, 510 always overridden; no visual change (checked in 88 states). Left: properties inside live
  rules that never win, merging the layers into one file per screen, and 522 rules only seen in states the QA runs
  never reach (kept).
- 2026-12-19 · **T21 marked done** ("Yes"). Checked in Turkish: title, team menu, question, result and camp at phone,
  sideways, desktop and the three small phones; nothing Turkish-only overflows. The camp line on the smallest upright
  phones was fixed with T20 (both languages).
- 2026-12-19 · **T20 approved and built** ("Yes"). Checked at 360x640, 375x667 (iPhone SE) and 667x375 / 640x360
  sideways, every screen and the climb (question, result, camp). Fixed: the climber select's buttons off screen; the
  wardrobe's board collapsed on a sideways small phone (now the wide layout); Make camp out of reach sideways (the
  column scrolls and brings it into view); the camp card, team menu and title windows tightened on short screens; the
  gear chips clear of the question card. Notches (safe areas) not emulated: the existing safe-area padding stands.
- 2026-12-19 · **T19 approved and built** ("Yes"): sounds.html, every sound by name in the inventory's groups,
  each variation, the loops, music underneath, a note per sound and "Copy notes" to send them.
- 2026-12-19 · **T18 approved and built** ("Yep, do it."). Every window (team menu, invite sheet, climber select,
  profile, wardrobe, mountain card, map tool windows, title panels) rises 12 px and fades in over 240 ms and sinks
  and fades out over 180 ms; the team menu no longer vanishes in one frame. Buttons sink one sprite pixel when
  pressed, with no scaling (a fraction of a scale blurred the pixel art).
- 2026-12-19 · **T17 approved and built**, with the route drawn as the owner picked from a mock: "I like that idea of
  how you drew it". The menu has tabs Route, Record, Log, Settings (Settings holds the relaxed timer, the invite, the
  simulated partner and the device settings); "Back to the climb" and "Leave to title" always at the foot. The route
  is a dotted rope with a dot per question, gold once climbed, both faces on the current one, a hook beside its dot.
- 2026-12-18 · **T16 changed by the owner and built**: "they actually have to agree on what to pick. If they ... pick
  two different things, then it gets randomized ... we need to visualize this". Both climbers tap a piece (their face
  shows on it); the same piece is taken; two different ones are drawn between, a gold light flicking between the two
  cards on both screens, slowing and landing on the winner. A lone pick stands after 20 s so a quiet partner can't
  block the camp; a climber alone picks alone. The greyed button and Skip are gone (taking a free extra piece is
  never worse). The simulated partner now picks its own piece, half the time a different one.

- 2026-12-18 · **T15 already done** ("Yeah, you can mark that as done"): a miss already has its red "Missed!" ribbon
  in the same shape as "Correct!", the rope holding you back an amber one beside the ROPE JERK! pop and caption
  (kept as strong as they are). Only gap left alone: the rope ribbon's title is a sentence, not one word.

- 2026-12-18 · **T14 approved and built** ("Sounds good"): once locked in, "✓ Locked in · waiting for {partner}…"
  under the answers (just "Locked in" when both are in); at the result each climber's round face sits on the answer
  they picked (mine in a gold ring) instead of a name tag. Letters A-D left out: the owner's reference has none.

- 2026-12-18 · **T13 already done** ("Yep, move on"): measured, the card is centred at the bottom, 54% of the width,
  its question 27-40 px from 1280 to 1920 wide (the climbing screen redesign sized it by the screen). No change.

- 2026-12-18 · **T12 approved and built** ("Yeah, this is a great idea"): for a player's first 8 questions on a
  device the gear chips show their name and one line ("Hook · Stops a fall where you hang", "Chalk · Wipes out two
  wrong answers", "Hint · A clue for this question"). After that, hovering, a long press (which does not use the
  piece) or keyboard focus names the chip in a small bubble. The old first-climb gear tip, which could not find the
  chips since they moved into the dock, no longer tries.

- 2026-12-18 · **T11 skipped** ("Yep, let's move on"): the ledge climbers are tiny and hidden on a sideways phone, and
  worn pieces already show on the climb, the summit and in the wardrobe. Revisit only if the mismatch is noticed.

- 2026-12-18 · **T10 approved and built** ("Yes"): on a computer the map card fills the height with larger stop
  cards; the maps either side are plank arrows with their names (greyed with a padlock until reached); the mountain
  card docks beside the map, which moves left for it, wherever both fit (1024 wide and up). A phone on its side
  shows the whole map at full height with its name, stars, gear and Back beside it; there the mountain card still
  opens over the map (no room beside it). The upright phone is unchanged.

- 2026-12-18 · **T09 approved and built** ("Yesss"): an empty wardrobe shows "Your first prize · Climb Pine Knoll to
  win it" over the grid, with a window on that summit in its map painting and the gift box on it. Prizes are drawn
  at random at any summit, so it names the next mountain, not a given piece.

- 2026-12-18 · **T08 approved and built** ("Yessss"): leaderboard rows as cream plaques with place (gold, silver,
  bronze), both climbers' faces, team name, time as a clock, ★★★ or right answers on the daily; your team gold,
  pinned under the list when off it; an empty daily board has a green "Climb it first". The faces need the
  database rules in database.rules.json (new optional "c" on lb, lbw, lbd entries) published by the owner; until
  then entries are written without faces and rows show Onyx and Ember.

- 2026-12-18 · **T07 approved and built** ("Yes"): settings in four groups (Game, Sound, Display, Help) with small
  ruled headings, on the title's sheet and in the team menu; How to play and Get the app moved into Help, the Profile
  link left (the plate opens it). The relaxed timer stays in the team menu's own team settings.

- 2026-12-18 · **T06 approved and built** ("Yess"): New expedition asks your name only the first time (then
  "Climbing as {name} · Change"), the team name comes filled with a suggestion (↻ for another; js/data/team-names.js),
  and Create is followed by a "Rope team ready!" sheet with the code and a green Invite your partner
  (js/ui/invite-sheet.js).

- 2026-12-18 · **T05 approved and built** ("Yes"): the account plate opens a Profile sheet: your name, your climber's
  face with rank, points and who you climb as, stars / summits / maps, a plank to the full profile, then the
  account (sign-in when a guest). Settings links to it as "Profile" (Climber profile and Account were two links).

- 2026-12-18 · **T04 approved and built** ("Yes sure"): the bottom left plank says "Join a team" (Turkish "Takıma
  katıl") with a gold key icon (assets/ui/title/key.png, drawn in art/tools/plank.py).

- 2026-12-18 · **T03 approved and built** ("Ok looks good go") after a before/after of six phone screens:
  css/type.css holds five sizes as tokens (--fs-xs 12, -s 14, -m 16, -l 20, -xl 26) and the families: Barlow
  Condensed for words, Semi Condensed for running text, Fredoka (--pn-name) for names and numbers. The mountain
  card, the map plates and the title's planks keep their own scaled sizes (only the family changes there); the
  climb's cards are untouched.

- 2026-12-18 · **T01 and T02 built** at the owner's word ("merge these two", ahead of the rest of the review):
  css/menu-sheet.css (the sheet, plank title, plank Back, blurred title behind) and css/buttons.css (green
  `.btn.rope` and the mountain card's button, plank `.btn.nav`, cream for the rest, all in the display face).
  The climb's own cards (`#main.game2`: Lock in, Next, Make camp) keep the look made after the owner's reference
  there; say if they should follow too. "Continue with Google" stays white.
- 2026-12-18 · **T02 approved** after a prototype and before/after of six phone screens (New expedition, Settings,
  Account, climber select, mountain card, team menu).

- 2026-12-18 · **T01 approved** ("Go ahead") after a prototype and before/after of New expedition, Settings, Account
  and Leaderboards (the real panels restyled in the browser: paper-big sheet, plank title, plank Back, the title
  scene blurred and dimmed behind, the sheet scrolling inside itself).
