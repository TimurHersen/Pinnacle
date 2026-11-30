# Pinnacle

A two-player pixel-art quiz climb (see README.md). Before any work:

1. Read `WORKLOG.md`: what has been done, standing decisions (e.g. the rope jerk stays strong), and what is open.
2. Use the project skills in `.claude/skills/` instead of re-deriving things:
   `pinnacle-codebase` (where things are), `pinnacle-qa` (ready-made visual and glitch checks),
   `pinnacle-release` (commit checklist), `pinnacle-map-trails` (map routes), `pinnacle-climber` (making or fixing a
   climber with PixelLab).
3. After committing, add a short entry to the top of the worklog's Log.
4. The game speaks English and Turkish. Every word a player reads goes through `tt("English phrase",{slots})`
   (never `t`: much of the code calls the team `t`), and each new phrase gets its Turkish in `js/lang/tr.js`.
   `node tools/i18n/missing.js` lists phrases without a translation. Map, mountain and climber names stay English.

Players only get `main`. The owner wants work committed straight to `main` (no session branch): commit there and push.
