---
name: pinnacle-gameplay-review
description: "The gameplay review": the owner's review of Pinnacle as a game (fun, clarity, pacing, fairness, feedback, onboarding, two-player cooperation), with bots that play like real players, a balance simulation of js/rules, recorded play judged against game-design heuristics, and a feedback page for real players. Use only when the owner asks for "the gameplay review" (it costs many tokens); it changes no code until the owner picks changes.
---

# The gameplay review

Planned with the owner on 2026-12-05, saved for when there are tokens to spare. The code audit is a separate skill
(`pinnacle-big-review`). This one asks whether the climb is clear and fun. It changes no code: findings go into a
report, and changes come after the owner picks them. No plugin reviews gameplay (the catalogue was searched); the
Anthropic **Design** plugin's design-critique and accessibility-review skills help with the screens if installed.

## The owner's own findings (2026-12-05, from playing on a phone): start from these

1. **The helping items are not discoverable**: players don't see that the hook, chalk and hint exist or what they
   do. Check where they are shown, when they are first explained, and whether a new player would use them unprompted.
2. **Too much text on screen at times**. Example: the summit reveal on a phone shows at once the stage line, the
   question, four answers, the LESS button, "BOTH RIGHT! UP TO THE SUMMIT. Watch them top out.", "+20 points · +100
   for the summit", the fact line and the button, over the scene. Count the words per screen state and find what can
   go, wait, or become a picture.
3. **Weak feedback on actions**, for example getting a question right. Check every action for a clear,
   immediate response in sight, sound and motion (game feel / "juice"): answering, right, wrong, the rope jerk,
   using an item, reaching camp, the summit.

## Pass 1: bots that play like people

Extend a copy of `tools/qa/play.js` (in the scratchpad first) so the players answer instead of forcing results:
a strong player (about 85% right), an average one (60%), a weak one (35%), and an uneven pair. They use the hook,
chalk and hint as a sensible player would, and choose at camp. Record per game: rounds and minutes to the summit,
rope jerks, falls, items used, time spent waiting or reading, and where a pair gets stuck.

## Pass 2: balance simulation

`js/rules` has no DOM, so thousands of games run in Node in seconds (as `test/rules.test.js` loads it). Chart how
accuracy and partner gap change the length of a climb, the number of setbacks, and the chance of a comeback.
The rope jerk stays strong (the owner's decision): measure it, don't argue it.

## Pass 3: watching the play

Record full games on phone and desktop with `tools/qa/capture.js` and `tools/qa/screens.js`, and read them as contact
sheets (see `pinnacle-qa`). Judge against: is it clear what just happened and why; does each action answer the
player (the owner's point 3); dead time; text load (point 2); the first five minutes of a new player, including the
items (point 1); cooperation between the two players; the pull to play one more; Turkish text fitting everywhere.

## Pass 4: real players

A short feedback page (an artifact) the owner and friends fill in after a game: what was confusing, what felt good,
what they skipped, whether they used the items. Compare their answers with what the bots and recordings showed.

## Report

One report, published as an artifact: what works, what breaks pacing or fairness or clarity, and a ranked list of
changes, each with the evidence (numbers, frames or quotes). Note in the WORKLOG which ones were made later.
