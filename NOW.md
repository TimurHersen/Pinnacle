# NOW: where the work stands this minute

The owner works from two Claude accounts and switches when one runs out of tokens, often in the middle of a task.
This file is how the next session picks up exactly where the last one stopped. **When the owner says "pick up where
I left off" (or anything like it): pull `main`, read this file, then HANDOFF.md, and carry on from "Next step"
without asking them to repeat anything.** Say in one or two lines where you are picking up, then continue.

**Keeping it current (every session, both accounts):** a session can end at any moment without warning, so this file
is updated and pushed to `main` as the work goes, not at the end:

- when the owner answers (record their words under "Owner's last word"),
- when a task starts (its plan in a few lines),
- after each step that took real work (what is done, what is next),
- before asking the owner a question (the question, word for word, under "Waiting on the owner"),
- when the task is finished.

Keep it short: it is a bookmark, not a log (finished work goes in WORKLOG.md). Unfinished work that is not safe on
`main` yet goes on a branch `wip/<task>` pushed at each step, named under "Unfinished work"; finished work goes to
`main` as always, and the branch is deleted.

---

**Updated:** 2026-12-19 22:10 UTC, by the session on the owner's second account.

**Owner's last word:** asked for this file (switching accounts must be as easy as "pick up where I left off"), then
to continue T22's last step.

**Task now:** T22 (PINNACLE_REDESIGN_TODO.md), last step, approved by the owner: split the screen sheets over ~450
lines into their parts, and remove the properties inside rules that never win; nothing may change on screen.

**Done so far:** the 98 style layers merged into 20 sheets (commit 96e80d5, live). The split into 68 parts (largest
444 lines, `index.html` list and V=309, comments naming the new files) is written, on branch `wip/t22-split`, not yet
proven.

**Next step:** prove the split with `tools/qa/stylediff.js` SWAP: copy the 98 old sheets of commit 95b617b into
`css-old/` (kept out of git by .git/info/exclude), then
`SHOTS=1 SWAP=css-old SWAPLIST=<the 98 names, comma-separated> node tools/qa/stylediff.js <dir>`; only the climb-wrong
countdown text ("Next question · N") may differ. Then the checks, merge to `main`, push, delete the branch. After
that: remove properties that never win (`tools/qa/css-usage.js --beaten`), same proof.

**Waiting on the owner:** nothing.

**Unfinished work:** branch `wip/t22-split`.
