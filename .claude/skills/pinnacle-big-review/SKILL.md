---
name: pinnacle-big-review
description: "The big review": the owner's full professional audit of the whole Pinnacle codebase (architecture, game logic, animation, rendering, multiplayer sync, performance, memory, security, reliability, tests, maintainability), in six passes with static tools, runtime measurement, parallel reviewer agents and a verifier. Use only when the owner asks for "the big review" (it costs many tokens); it changes no code until the owner approves fixes.
---

# The big review

Planned with the owner on 2026-12-05 and saved for when there are tokens to spare. It is expensive: many agents and
long runs. Start it only when the owner asks, and ask before using the `max` level of `/code-review`. The review
itself changes no code: findings go into a report, and fixes come after the owner picks them.

## Before starting

1. Check which plugins the owner has installed (ListPlugins). Recommended, from the Anthropic Directory:
   - **Claude Security** (Anthropic): threat model, attack-surface analysis, a scan by agents that challenge each
     finding.
   - **finecomb** (community, markdown only, read-only): an exhaustive checklist (46 dimensions, 78 specialties,
     evidence levels). Give it to every reviewer agent.
   - **code-review** (Anthropic, optional): multi-agent review with confidence scores, made for pull requests.
2. Ask the owner to allow subagents for the parallel passes.
3. Everything installed for the review lives in the scratchpad, never in the repository.

## Pass 1: automated baseline (objective, catches every instance of a pattern)

- `eslint` 10 (preinstalled) with `eslint-plugin-sonarjs` (smells, cognitive complexity, duplicate branches).
- `tsc --allowJs --checkJs --noEmit` (preinstalled) over `js/`: wrong arguments, null misuse, dead properties.
- `madge` over `js/main.js`: the import graph and cycles, and imports that go upward against the layer rule
  (core/data/rules must not import ui or scene); compare with what `tools/check.js` lists.
- `jscpd`: copied code. `lizard` (pip): per-function complexity. `semgrep` (pip): security and bug patterns, for
  example database values reaching `innerHTML`.
- A secret scan over the history (the Firebase web config is public by design; look for anything else).

## Pass 2: architecture

A Plan agent, using the madge graph and the `pinnacle-codebase` skill: layers, coupling, files over ~400 lines
(quiz.js, paint.js, moves.js, climber-art.js, title.js, map-panel.js, rig.js, camp-art.js), globals, the old upward
imports, and where state is assigned outside its own file.

## Pass 3: subsystem deep-dives (parallel agents, each with the finecomb checklist)

1. Climb rules and game logic: `js/rules` with `test/rules.test.js` (what the tests miss).
2. Multiplayer and the database: `js/net`, `database.rules.json` (races, two players writing at once, reconnects).
3. Scene, rendering and animation: `js/scene` (frame cost, caches that never empty, canvas state leaks).
4. UI and screens: `js/ui`, `css/`.
5. Audio: `js/audio`.
6. Language and content: `js/lang`, `js/data` (`node tools/i18n/missing.js`).
7. Tools, tests and the service worker: `tools/`, `test/`, `sw.js` (stale caches after a release).

## Pass 4: security

Claude Security's threat model and scan, plus the Firebase emulator (`firebase-tools` and
`@firebase/rules-unit-testing` from npm; Java is in the container) attacking `database.rules.json`: can a player
write the other team's score or position, forge leaderboard rows, read what they should not, or write unbounded data?

## Pass 5: runtime proof (pinnacle-qa scripts plus Chrome's debugging protocol)

- `tools/qa/play.js` playthroughs on desktop and phone, several seeds, with the frame monitor.
- A performance trace while climbing: frame times against a 16 ms budget, long tasks, garbage collection.
- A 30-minute soak with heap snapshots at the start and end: what keeps growing.
- Two browsers in one game with forced disconnects and reloads: does sync recover, does anyone get stuck.
- `tools/qa/screens.js` at all three sizes.

## Pass 6: verify and report

A separate verifier agent re-checks every finding: it needs a file and line and a way to trigger it, or a runtime
measurement, or it is dropped. The rest go into one report, ranked critical / high / medium / low with a suggested
order of fixes, published as an artifact for the owner. Note in the WORKLOG which findings were fixed later.
