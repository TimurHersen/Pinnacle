/* ---------- the sound bank: how each effect is played (the sounds themselves: assets/sfx, art/sfx/build.py) ----------
   One line per kind:
     bus  "sfx" gameplay or "ui" interface (both under the Effects volume; ui sits a little lower), "amb" the
          environment (under the Ambience volume)
     g    gain on top of the file's own level (the files are levelled by weight in build.py: a hand on rock far under
          the summit), set by measuring the game's own output against the music (2026-12-04): hands and feet about
          10 dB under it, taps 7-9 under, a right answer 5 over, a camp 7, the summit 10
     p    random pitch spread, in semitones either way; v: random level spread in dB, down only
     cd   ms before the same kind may sound again (a duplicated event, two calls in one frame, plays once)
     max  how many of this kind may ring at once (more: the oldest is let go)
     pri  1-5: when many sounds are already playing, the least important new ones are skipped
     duck dB the music drops under it for a moment (only the biggest moments)
     dense  the hands and feet: when many come close together, each is quieter, so a fast climb never turns into
          a rattle
     syn  the synthesised stand-in (sfx-synth.js) played until the files have loaded; none: silent until then
   The old names the code still uses go to the new sounds: ALIAS. */
export const BANK = {
  // the wall
  grab: { bus: "sfx", g: 1.33, p: 1.5, v: 4, cd: 40, max: 3, pri: 1, dense: 1, syn: "grab" },
  scuff: { bus: "sfx", g: 1.1, p: 1.5, v: 4, cd: 60, max: 2, pri: 1, dense: 1, syn: "scuff" },
  step: { bus: "sfx", g: 1.05, p: 1.2, v: 3, cd: 110, max: 2, pri: 1, dense: 1, syn: "step" },
  stepsnow: { bus: "sfx", g: 1.3, p: 1.2, v: 3, cd: 110, max: 2, pri: 1, dense: 1, syn: "step" },
  mantle: { bus: "sfx", g: 1.3, p: 0.8, v: 1.5, cd: 300, max: 2, pri: 3, syn: "mantle" },
  hup: { bus: "sfx", g: 1.35, p: 0.8, v: 1.5, cd: 300, max: 2, pri: 2, syn: "hup" },
  chalk: { bus: "sfx", g: 0.9, p: 1, v: 2, cd: 150, max: 2, pri: 2, syn: "chalk" },
  thud: { bus: "sfx", g: 0.9, p: 1, v: 2, cd: 90, max: 2, pri: 3, syn: "thud" },
  pebbles: { bus: "sfx", g: 0.55, p: 1.5, v: 3, cd: 200, max: 2, pri: 2 },
  // the rope and its gear
  clip: { bus: "sfx", g: 0.9, p: 0.6, v: 1.5, cd: 120, max: 2, pri: 3, syn: "clip" },
  creak: { bus: "sfx", g: 0.8, p: 1, v: 2, cd: 600, max: 1, pri: 2, syn: "creak" },
  catch: { bus: "sfx", g: 1, p: 0.6, v: 1, cd: 250, max: 2, pri: 4, syn: "catch" },
  jerk: { bus: "sfx", g: 1, p: 0.3, v: 0, cd: 800, max: 1, pri: 5, syn: "boing" },
  woosh: { bus: "sfx", g: 0.75, p: 1, v: 1.5, cd: 250, max: 2, pri: 3, syn: "woosh" },
  fallsting: { bus: "sfx", g: 0.67, p: 0, v: 0, cd: 1200, max: 1, pri: 4 },
  restock: { bus: "sfx", g: 0.9, p: 0, v: 0, cd: 1500, max: 1, pri: 3, syn: "restock" },
  // camp
  hammer: { bus: "sfx", g: 1, p: 1, v: 2.5, cd: 90, max: 2, pri: 2, syn: "hammer" },
  tentup: { bus: "sfx", g: 0.9, p: 0.5, v: 1, cd: 500, max: 1, pri: 3, syn: "thud" },
  zip: { bus: "sfx", g: 0.9, p: 0.5, v: 1, cd: 600, max: 1, pri: 3, syn: "zip" },
  fabric: { bus: "sfx", g: 1.3, p: 0.8, v: 2, cd: 300, max: 1, pri: 2 },
  // the summit prize (js/scene/delivery.js and before it the summit cache): a latch, a lid's hinge, a bundle untied
  latch: { bus: "sfx", g: 1, p: 0.5, v: 1.5, cd: 800, max: 1, pri: 4, syn: "clip" },
  lid: { bus: "sfx", g: 1, p: 0.5, v: 1, cd: 800, max: 1, pri: 3, syn: "creak" },
  untie: { bus: "sfx", g: 1.1, p: 0.6, v: 2, cd: 250, max: 2, pri: 3 },
  pack: { bus: "sfx", g: 0.9, p: 0.8, v: 2, cd: 300, max: 1, pri: 2 },
  tentpole: { bus: "sfx", g: 1.2, p: 0.8, v: 2, cd: 200, max: 2, pri: 2 },
  stove: { bus: "sfx", g: 0.8, p: 0, v: 0, cd: 2000, max: 1, pri: 2 },
  // the question
  count: { bus: "ui", g: 1.4, p: 0, v: 0, cd: 300, max: 1, pri: 2, syn: "tick" },
  tick: { bus: "ui", g: 1.35, p: 0, v: 0, cd: 300, max: 1, pri: 3, syn: "tick" },
  qcard: { bus: "ui", g: 0.67, p: 0.5, v: 1, cd: 1500, max: 1, pri: 2 },
  pick: { bus: "ui", g: 1.7, p: 0.8, v: 1, cd: 50, max: 2, pri: 2, syn: "pop" },
  lock: { bus: "ui", g: 1, p: 0, v: 0, cd: 400, max: 1, pri: 4, syn: "lock" },
  partner: { bus: "ui", g: 0.9, p: 0, v: 0, cd: 1500, max: 1, pri: 3 },
  timeup: { bus: "sfx", g: 0.65, p: 0, v: 0, cd: 3000, max: 1, pri: 4 },
  hint: { bus: "ui", g: 0.9, p: 0.3, v: 0, cd: 800, max: 1, pri: 3, syn: "chalk" },
  right: { bus: "sfx", g: 1.25, p: 0, v: 0, cd: 1500, max: 1, pri: 5, duck: 2.5, syn: "right" },
  wrong: { bus: "sfx", g: 0.85, p: 0, v: 0, cd: 1500, max: 1, pri: 5, duck: 2.5, syn: "wrong" },
  // moments
  word: { bus: "ui", g: 0.7, p: 1, v: 1, cd: 120, max: 2, pri: 2, syn: "pop" },
  camp: { bus: "sfx", g: 1.25, p: 0, v: 0, cd: 5000, max: 1, pri: 5, duck: 4 },
  summit: { bus: "sfx", g: 1, p: 0, v: 0, cd: 8000, max: 1, pri: 5, duck: 5, syn: "summit" },
  award: { bus: "sfx", g: 1, p: 0, v: 0, cd: 2500, max: 1, pri: 4, duck: 3, syn: "fanfare" },
  join: { bus: "sfx", g: 0.95, p: 0, v: 0, cd: 2500, max: 1, pri: 4, duck: 2, syn: "fanfare" },
  radio: { bus: "ui", g: 0.85, p: 0.4, v: 1, cd: 500, max: 1, pri: 3, syn: "tug" },
  storm: { bus: "sfx", g: 0.7, p: 1, v: 1, cd: 4000, max: 1, pri: 3 },
  loose: { bus: "sfx", g: 0.85, p: 0.5, v: 1, cd: 4000, max: 1, pri: 3 },
  calm: { bus: "sfx", g: 0.85, p: 0, v: 0, cd: 4000, max: 1, pri: 3 },
  // the interface
  pop: { bus: "ui", g: 1.1, p: 0.7, v: 1.5, cd: 50, max: 2, pri: 2, syn: "pop" },
  nav: { bus: "ui", g: 0.85, p: 0.7, v: 1.5, cd: 50, max: 2, pri: 1, syn: "pop" },
  confirm: { bus: "ui", g: 0.9, p: 0, v: 0, cd: 300, max: 1, pri: 3, syn: "pop" },
  back: { bus: "ui", g: 0.8, p: 0, v: 0, cd: 150, max: 1, pri: 2, syn: "pop" },
  toggleon: { bus: "ui", g: 0.8, p: 0, v: 0, cd: 80, max: 1, pri: 2, syn: "pop" },
  toggleoff: { bus: "ui", g: 0.8, p: 0, v: 0, cd: 80, max: 1, pri: 2, syn: "pop" },
  page: { bus: "ui", g: 0.8, p: 0.6, v: 1, cd: 150, max: 1, pri: 2, syn: "pop" },
  // a bead of the map's trail lighting up, a step higher each (8 pitches, chosen by the caller)
  dot: { bus: "ui", g: 1.0, p: 0, v: 0, cd: 30, max: 3, pri: 2, syn: "dot" },
  pin: { bus: "ui", g: 0.8, p: 0.4, v: 1, cd: 120, max: 1, pri: 2, syn: "pop" },
  // the environment's spot sounds (ambience.js plays them now and then, on the ambience layer)
  bird: { bus: "amb", g: 1, p: 1.5, v: 4, cd: 5000, max: 1, pri: 1 },
  coo: { bus: "amb", g: 1, p: 1, v: 4, cd: 5000, max: 1, pri: 1 },
  hawk: { bus: "amb", g: 0.9, p: 1, v: 4, cd: 5000, max: 1, pri: 1 },
  icecreak: { bus: "amb", g: 1, p: 1.5, v: 4, cd: 5000, max: 1, pri: 1 },
  rumble: { bus: "amb", g: 1, p: 1, v: 3, cd: 5000, max: 1, pri: 1 },
  shimmer: { bus: "amb", g: 0.9, p: 0, v: 4, cd: 5000, max: 1, pri: 1 },
  gust: { bus: "amb", g: 1, p: 1, v: 3, cd: 5000, max: 1, pri: 1 }
};
// the names the code used before the bank, kept working
export const ALIAS = {
  boing: "jerk",
  whistle: "fallsting",
  fanfare: "award",
  tug: "radio",
  lockin: "lock",
  peg: "hammer"
};
// the sprites in the order they are fetched: what a climb needs first, the rarer moments after
export const GROUPS = ["ui", "quiz", "move", "rope", "camp", "moment"];
