# Pinnacle

A two-player pixel-art quiz climb (see README.md).

**The owner switches between two Claude accounts mid-task. If they say "pick up where I left off" (or anything like
it), pull `main` and read `NOW.md` first: it says what is under way and the next step. Keep `NOW.md` current and
pushed as you work (its top says when), since a session can end at any moment.**

Before any work:

0. Read `HANDOFF.md`: how the owner likes to work, the game's visual identity, and where the work stands.
1. Read `WORKLOG.md`: what has been done, standing decisions (e.g. the rope jerk stays strong), and what is open.
2. Use the project skills in `.claude/skills/` instead of re-deriving things:
   `pinnacle-codebase` (where things are), `pinnacle-qa` (ready-made visual and glitch checks),
   `pinnacle-release` (commit checklist), `pinnacle-map-roads` (map progression and roads), `pinnacle-climber` (making or fixing a
   climber with PixelLab), `pinnacle-animation-standard` (how everything that moves is made and checked),
   `pinnacle-big-review` (the full code audit) and
   `pinnacle-gameplay-review` (is the game clear and fun), both only when the owner asks.
   **Anything that moves** (a character or clip, a bird or animal, an object, the rope, the camera, parallax, weather,
   an effect, a reward, animated UI): load `pinnacle-animation-standard` first and follow `ANIMATION_BIBLE.md`; the owner
   should never have to explain animation quality, pixel consistency or timing again.
3. After committing, add a short entry to the top of the worklog's Log.
4. The game speaks English and Turkish. Every word a player reads goes through `tt("English phrase",{slots})`
   (never `t`: much of the code calls the team `t`), and each new phrase gets its Turkish in `js/lang/tr.js`.
   `node tools/i18n/missing.js` lists phrases without a translation. Map, mountain and climber names stay English.

## Code rules (keep the code easy to find your way in)

- **Check what exists first.** The `pinnacle-codebase` skill maps every file; a file's import lines say what it uses
  and where that lives. Reuse a helper before writing a new one; `grep -rn "export .*name" js/` finds it.
- **One job per file, about 400 lines at most.** A new job gets a new file in the folder of its kind: `js/core`
  plumbing, `js/data` content, `js/rules` how a climb works (no DOM, tested), `js/net` the database and accounts,
  `js/ui` screens and panels, `js/scene` the canvas climb, `js/audio` sound. A file that grows past ~400 lines is
  split where its parts do separate jobs. css: a rule goes in the file of its screen (the list in `index.html`).
- **Modules, no globals.** Import what you use, export what others use. A variable is only assigned in its own file
  (others call a setter). Lower layers don't import upward (core/data/rules → ui or scene): it tangles the layers
  and can start a file before what it needs has run. A few old ones remain (`tools/check.js` lists them); add none,
  and move one down when you touch it. New js files go in `MODS` in `index.html`.
- **Formatted by Prettier**, comments in plain prose saying why. Refactors change no behaviour, and say so.
- Before committing: `node test/rules.test.js`, `node tools/check.js` (fails on a broken structure, starts the game),
  `node tools/i18n/missing.js`, then the `pinnacle-release` checklist.

Players only get `main`. The owner wants work committed straight to `main` (no session branch): commit there and push.
