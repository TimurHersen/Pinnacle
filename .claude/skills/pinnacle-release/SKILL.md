---
name: pinnacle-release
description: The checklist for committing a change to Pinnacle: tests, cache versions, worklog entry, commit style, and how changes reach players. Use before every commit to this repository.
---

# Committing a Pinnacle change

1. `node tools/check.js` must say `structure OK` (every file listed, imports sound, the game starts without an
   error), and `node test/rules.test.js` must say `all passed` (required for any change under `js/rules/`, `js/data/` or
   `js/core/`).
2. Cache versions in `index.html`: raise `window.V="code=N"` for any change in `css/` or `js/`; raise
   `window.AV="art=N"` **and** the boot image's `?art=N` for any changed picture under `assets/` (trails.json too).
   (Every js file is a module fetched at `?code=N` through the import map `index.html` builds from its `MODS` list, so a
   **new js file goes in that list** — and in `test/load.js` if the rules tests need it — or it loads unversioned.)
3. Verify visually with the `pinnacle-qa` skill when the change is visible.
4. Add an entry at the top of `WORKLOG.md` → Log (date, title, 2–4 lines), and update State/Open if they changed.
5. Commit message: a short title, then a few prose lines on what was wrong and what changed (see `git log`),
   ending with the attribution lines the session gives.
6. Commit straight on `main` and `git push origin main` (no session branch; the owner asked for this). If the
   push is rejected because `main` moved, `git pull --rebase origin main` and push again.

Code style: no build step; ES modules (a file imports by name what it uses from another and exports what others use;
nothing is shared through `window` except the hooks at the end of `js/main.js` for test.html and tools/qa); formatted by Prettier (`.prettierrc.json`: 120 columns, one statement per line), comments
in plain prose explaining why. After editing, format what you touched: `npx prettier@3 --write <files>` (js/data/quiz.js
and js/lang/ are left as they are, see `.prettierignore`).
