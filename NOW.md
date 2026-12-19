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

**Updated:** 2026-12-19 21:05 UTC, by the session on the owner's second account.

**Owner's last word:** asked for this file (switching accounts must be as easy as "pick up where I left off"), then
to continue T22's last step.

**Task now:** T22 (PINNACLE_REDESIGN_TODO.md), last step, approved by the owner: split the screen sheets over ~450
lines into their parts, and remove the properties inside rules that never win; nothing may change on screen.

**Done so far:** the 98 style layers are merged into 20 sheets, one per screen (commit 96e80d5, live). Proof tool:
`tools/qa/stylediff.js` (see the pinnacle-qa skill).

**Next step:** plan the split of the 13 sheets over ~450 lines (`node tools/check.js` lists them) and prove it with
`tools/qa/stylediff.js` SWAP (old sheets copied to `css-old/`, same page, same moment): zero differences allowed.

**Waiting on the owner:** nothing.

**Unfinished work:** none (everything is on `main`).
