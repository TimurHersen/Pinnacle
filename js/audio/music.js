import { LS } from "../core/store.js";
import { SND } from "./sfx.js";
/* ---------- the soundtrack: synth music composed for Pinnacle, played live through the sound engine (audio.js) ----------
   One theme runs through all of it: the ascent motif, a rise of a third and a step (5–7–8) leaping on to the tenth and
   falling back, taken from the opening of the original climbing tune. The title states it; "The Climb" builds the game
   on it; each map sings it in its own scale and instruments; the summit brings it back in a major key.
     Title       "Pinnacle"          D minor, 100 BPM: cinematic synthwave, bells, a soaring lead, a chorus that lifts
     Climb       "The Climb"         B minor, 100 BPM: the original pluck pattern and melody, developed; it grows with
                                     the stage (level 0–2), and ticks in a question's last seconds
     Greenvale   "Greenvale"         G major, 92 BPM: marimba, flute, a broken beat with shaker and rim
     Jade Peaks  "Jade Peaks"        E minor pentatonic, 84 BPM: koto plucks, a breathy bamboo lead, taiko drums
     Sunstone    "Sunstone"          D phrygian dominant, 96 BPM: twanging plucks, a reed lead, tribal toms
     Frostreach  "Frostreach"        F# minor, 78 BPM: crystal arpeggios, ice pads, half-time, wind
     Emberlands  "Emberlands"        C minor, 104 BPM: a growling bass, brass lead, driving drums
     Aurora      "Aurora Reach"      A minor, 112 BPM: the final ascent, a choir pad, a big supersaw lead, a climax
     Summit      "Top of the World"  D major, 104 BPM: the title's theme, now in major, in full
     Camp        "Night at Camp"     G major, 70 BPM: electric piano and bells
   A piece is a list of sections (an intro once, then a loop), each a few bars with its chords and the parts that
   play: pad, arpeggio, bass, drums, lead, a counter-line, and transitions (crash, riser, fill, drop, a filter that
   opens). Notes are scale degrees (1 is the key's root, 8 its octave; # or b to alter), eight eighths a bar, "." to
   hold, "-" to rest, "5_6" for two sixteenths. Everything goes through one song chain: a sidechain duck under the
   kick, an echo, a hall reverb and a sweepable low-pass, kept well under the sound effects. */
export const MUSIC = (() => {
  const hz = m => 440 * Math.pow(2, (m - 69) / 12),
    R = (a, b) => a + Math.random() * (b - a);
  const SC = { min: [0, 2, 3, 5, 7, 8, 10], maj: [0, 2, 4, 5, 7, 9, 11], phd: [0, 1, 4, 5, 7, 8, 10] };
  const MOTIF = ["5 . 7 8 . . 10 .", "- . - . - . - .", "5 . 7 8 . . 12 .", "- . - . - . - ."];

  /* --- the instruments: oscillators and detune (cents), filter (cut, resonance, envelope), amp envelope, sends --- */
  const PR = {
    pad_super: {
      w: ["sawtooth", "sawtooth", "sawtooth", "sawtooth", "sawtooth"],
      det: [-18, -8, 0, 8, 18],
      cut: 2000,
      fslow: 1,
      q: 0.6,
      a: 0.5,
      d: 1,
      s: 0.85,
      r: 1.2,
      vol: 0.022,
      verb: 0.5,
      duck: 1
    },
    pad_warm: {
      w: ["sawtooth", "sawtooth", "triangle"],
      det: [-10, 10, 0],
      cut: 1200,
      fslow: 1,
      q: 0.7,
      a: 0.6,
      d: 1,
      s: 0.85,
      r: 1.3,
      vol: 0.03,
      verb: 0.5,
      duck: 1
    },
    pad_ice: {
      w: ["triangle", "triangle", "sine"],
      det: [-12, 12, 1200],
      cut: 3200,
      hp: 300,
      fslow: 1,
      a: 1.2,
      d: 1,
      s: 0.9,
      r: 1.6,
      vol: 0.05,
      verb: 0.7,
      duck: 0
    },
    pad_choir: {
      w: ["sawtooth", "sawtooth", "sawtooth"],
      det: [-12, 0, 12],
      cut: 1100,
      q: 3,
      fslow: 1,
      a: 0.8,
      d: 1,
      s: 0.9,
      r: 1.4,
      vol: 0.028,
      vib: [0.3, 9],
      verb: 0.65,
      duck: 1
    },
    pad_dark: {
      w: ["sawtooth", "sawtooth"],
      det: [-7, 7],
      cut: 650,
      fslow: 1,
      a: 0.5,
      d: 1,
      s: 0.9,
      r: 1,
      vol: 0.04,
      verb: 0.4,
      duck: 1
    },
    pad_dust: {
      w: ["sawtooth", "square"],
      det: [-6, 6],
      cut: 900,
      fslow: 1,
      a: 0.6,
      d: 1,
      s: 0.85,
      r: 1.2,
      vol: 0.03,
      verb: 0.5,
      duck: 0
    },
    pad_mist: {
      w: ["sawtooth", "sawtooth"],
      det: [-14, 14],
      cut: 850,
      q: 2,
      fslow: 1,
      a: 1,
      d: 1,
      s: 0.9,
      r: 1.5,
      vol: 0.034,
      vib: [0.25, 12],
      verb: 0.65,
      duck: 0
    },
    pluck_saw: {
      w: ["sawtooth", "square"],
      det: [0, 7],
      cut: 320,
      fenv: 2600,
      fdec: 0.18,
      q: 3,
      a: 0.003,
      d: 0.3,
      s: 0,
      r: 0.1,
      vol: 0.038,
      echo: 0.32,
      verb: 0.2,
      duck: 1
    },
    pluck_square: {
      w: ["square", "sawtooth"],
      det: [0, -10],
      cut: 400,
      fenv: 2200,
      fdec: 0.12,
      q: 5,
      a: 0.003,
      d: 0.22,
      s: 0,
      r: 0.08,
      vol: 0.03,
      echo: 0.25,
      verb: 0.15,
      duck: 1
    },
    koto: {
      w: ["triangle", "square"],
      det: [0, 1200],
      cut: 700,
      fenv: 3400,
      fdec: 0.1,
      q: 6,
      a: 0.002,
      d: 0.5,
      s: 0,
      r: 0.1,
      vol: 0.045,
      echo: 0.35,
      verb: 0.35
    },
    twang: {
      w: ["sawtooth"],
      det: [0],
      cut: 480,
      fenv: 3000,
      fdec: 0.24,
      q: 9,
      a: 0.003,
      d: 0.6,
      s: 0,
      r: 0.1,
      vol: 0.045,
      echo: 0.45,
      verb: 0.3
    },
    fm_marimba: { fm: 4, idx: 1.4, mdec: 0.12, dec: 0.4, vol: 0.07, verb: 0.25 },
    fm_bell: { fm: 3.5, idx: 2.2, mdec: 1.5, dec: 2.6, vol: 0.05, echo: 0.3, verb: 0.45 },
    fm_crystal: { fm: 7, idx: 1.6, mdec: 0.25, dec: 0.55, vol: 0.032, echo: 0.45, verb: 0.5 },
    fm_ep: { fm: 1, idx: 0.9, mdec: 0.8, dec: 1.6, vol: 0.07, verb: 0.35 },
    bass_round: {
      w: ["sawtooth", "sine"],
      det: [0, -1200],
      cut: 420,
      fenv: 700,
      fdec: 0.14,
      q: 1.2,
      a: 0.005,
      d: 0.2,
      s: 0.75,
      r: 0.08,
      vol: 0.11,
      duck: 1
    },
    bass_sub: { w: ["sine", "triangle"], det: [0, 0], cut: 500, a: 0.02, d: 0.3, s: 0.9, r: 0.2, vol: 0.16 },
    bass_growl: {
      w: ["sawtooth", "sawtooth"],
      det: [-10, 10],
      cut: 380,
      fenv: 1400,
      fdec: 0.12,
      q: 4,
      drive: 3,
      a: 0.004,
      d: 0.18,
      s: 0.7,
      r: 0.06,
      vol: 0.07,
      duck: 1
    },
    bass_drive: {
      w: ["sawtooth", "square"],
      det: [0, -1200],
      cut: 330,
      fenv: 1000,
      fdec: 0.08,
      q: 2,
      a: 0.003,
      d: 0.12,
      s: 0.5,
      r: 0.05,
      vol: 0.09,
      duck: 1
    },
    lead_saw: {
      w: ["sawtooth", "sawtooth", "square"],
      det: [-9, 9, 0],
      cut: 2100,
      fenv: 900,
      fdec: 0.3,
      q: 1,
      a: 0.02,
      d: 0.3,
      s: 0.75,
      r: 0.22,
      vib: [5, 10],
      glide: 0.05,
      vol: 0.038,
      echo: 0.32,
      verb: 0.25
    },
    lead_super: {
      w: ["sawtooth", "sawtooth", "sawtooth", "sawtooth", "sawtooth"],
      det: [-20, -9, 0, 9, 20],
      cut: 2600,
      fenv: 800,
      fdec: 0.3,
      a: 0.02,
      d: 0.3,
      s: 0.8,
      r: 0.25,
      vib: [5, 9],
      glide: 0.04,
      vol: 0.026,
      echo: 0.35,
      verb: 0.35
    },
    lead_air: {
      w: ["triangle", "sine"],
      det: [-5, 5],
      cut: 1900,
      a: 0.07,
      d: 0.3,
      s: 0.8,
      r: 0.25,
      vib: [4.8, 7],
      glide: 0.04,
      breath: 0.25,
      vol: 0.075,
      echo: 0.3,
      verb: 0.3
    },
    lead_flute: {
      w: ["sine", "triangle"],
      det: [0, 1200],
      cut: 2400,
      a: 0.06,
      d: 0.2,
      s: 0.8,
      r: 0.2,
      vib: [5.2, 9],
      breath: 0.4,
      vol: 0.06,
      echo: 0.3,
      verb: 0.35
    },
    lead_reed: {
      w: ["square", "sawtooth"],
      det: [0, 6],
      cut: 1500,
      q: 2,
      a: 0.04,
      d: 0.3,
      s: 0.8,
      r: 0.2,
      vib: [5.4, 12],
      glide: 0.06,
      vol: 0.035,
      echo: 0.4,
      verb: 0.3
    },
    lead_shaku: {
      w: ["triangle", "sine"],
      det: [-4, 4],
      cut: 1700,
      a: 0.12,
      d: 0.4,
      s: 0.8,
      r: 0.35,
      vib: [4.2, 15],
      glide: 0.12,
      breath: 0.5,
      vol: 0.075,
      echo: 0.4,
      verb: 0.45
    },
    lead_brass: {
      w: ["sawtooth", "sawtooth"],
      det: [-6, 6],
      cut: 900,
      fenv: 1700,
      fdec: 0.25,
      q: 1.5,
      a: 0.03,
      d: 0.3,
      s: 0.8,
      r: 0.2,
      vib: [5, 8],
      glide: 0.04,
      vol: 0.045,
      echo: 0.25,
      verb: 0.3
    }
  };
  /* --- patterns: arpeggios (chord tones over two octaves, -1 rest, a step a sixteenth), basslines ([step, chord tone,
     length]), and drum grooves (one lane a line: X accent, x hit, o ghost) --- */
  const ARP = {
    climb8: [0, -1, 2, -1, 3, -1, 1, -1, 2, -1, 0, -1, 3, -1, 2, -1],
    climb16: [0, 3, 2, 3, 3, 4, 1, 4, 2, 4, 0, 3, 3, 5, 2, 4],
    up16: [0, 1, 2, 3, 1, 2, 3, 4, 2, 3, 4, 5, 3, 4, 5, 6],
    updown: [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1],
    broken: [0, -1, 2, -1, -1, 3, -1, 1, 2, -1, -1, 4, -1, 2, -1, -1],
    ripple: [0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 2, 1, 3, 6, 3],
    koto: [3, -1, 2, -1, 1, -1, -1, 0, -1, -1, 2, 3, -1, -1, 4, -1],
    sparse: [0, -1, -1, 2, -1, -1, 4, -1, -1, 3, -1, -1, 1, -1, -1, -1],
    crystal: [4, 2, 5, 3, 6, 4, 5, 2, 4, 2, 5, 3, 6, 5, 4, 3],
    gallop: [0, -1, 2, 3, -1, 2, 0, -1, 2, 3, -1, 4, 0, -1, 2, 1]
  };
  const s16 = f => Array.from({ length: 16 }, (_, i) => f(i)).filter(Boolean);
  const BASS = {
    pulse8: s16(i => i % 2 === 0 && [i, 0, 2]),
    gallop: s16(i => i % 4 !== 1 && [i, 0, 1]),
    syncop: [
      [0, 0, 3],
      [3, 0, 3],
      [6, 2, 2],
      [8, 0, 3],
      [11, 0, 2],
      [14, 3, 2]
    ],
    octave16: s16(i => [i, i % 2 ? 3 : 0, 1]),
    drive16: s16(i => [i, 0, 1]),
    long: [[0, 0, 16]],
    half: [
      [0, 0, 6],
      [6, 2, 2],
      [8, 0, 8]
    ],
    walk: [
      [0, 0, 4],
      [4, 1, 4],
      [8, 2, 4],
      [12, 3, 4]
    ],
    tribal: [
      [0, 0, 2],
      [3, 0, 1],
      [6, 0, 2],
      [10, 2, 2],
      [12, 0, 3]
    ]
  };
  const DR = {
    softpulse: { k: "x.......x.......", sh: "..x...x...x...x." },
    half: { k: "x.........x.....", s: "........X.......", h: "x.x.x.x.x.x.x.x.", sh: "..x...x...x...x." },
    four: { k: "X...x...X...x...", c: "....X.......X...", h: "..x...x...x...x." },
    four16: { k: "X...x...X...x...", c: "....X.......X...", h: "xoxoxoxoxoxoxoxo", o: "..x...x...x...x." },
    drive: { k: "X...x...X...x..x", s: "....X.......X...", h: "xoxoxoxoxoxoxoxo", t: "..............x." },
    broken: { k: "x.....x...x.....", s: "....X.......X..o", h: "x.xox.x.x.xox.x.", r: "...x.....x....x." },
    taiko: { t: "X..x..x...X..x..", k: "x.......x.......", r: "....x.......x...", sh: "..x...x...x...x." },
    tribal: { t: "x..x..x.x..x..x.", k: "x.......x.......", c: "....x.......x...", sh: "x.x.x.x.x.x.x.x." },
    ice: { k: "x.........x.....", s: "........X.......", h: "....x.......x..." }
  };

  /* --- the pieces --- */
  const S = {};
  S.title = {
    name: "Pinnacle",
    key: 50,
    sc: "min",
    bpm: 100,
    pump: 1,
    mix: 0.64,
    pr: { pad: "pad_super", arp: "pluck_saw", bass: "bass_round", lead: "lead_saw", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      A: [
        "5 . 7 8 . . 10 .",
        "10 . 8 6 . . - .",
        "5 . 7 8 . . 10 .",
        "11 . 10 9 . 7 . .",
        "5 . 7 8 . . 12 .",
        "13 . 12 10 . . 8 .",
        "11 . 10 8 . 6 . 8",
        "9 . . #7 . 9 . ."
      ],
      B: [
        "5 7 8 10 . 8 7 .",
        "6 . 8 10 . 13 12 .",
        "12 . 10 8 . 10 12 .",
        "14 . 12 11 . 10 9 .",
        "8 10 12 15 . 12 10 .",
        "13 . 12 10 . 8 . .",
        "11 . 10 8 . 6 8 10",
        "9 . . . #7 . . ."
      ],
      C: [
        "10 . 12 13 . 12 10 .",
        "12 . 11 10 . 9 10 .",
        "8 . 10 12 . . 15 .",
        "15 . 14 12 . . - .",
        "10 . 12 13 . 12 10 .",
        "12 . 14 15 . 14 12 .",
        "12 . . 9 . #7 9 .",
        "8 . 9 #7 . . 5 ."
      ]
    },
    sec: {
      I: {
        n: 8,
        ch: "1 1 6 6 3 3 7 7",
        pad: 1,
        arp: "updown",
        bass: "long",
        cnt: "M",
        open: [450, 7000],
        fx: "crash rise"
      },
      A: { n: 8, ch: "1 6 3 7 1 6 4 5M", pad: 1, arp: "climb8", bass: "half", dr: "half", lead: "A", fx: "crash fill" },
      B: { n: 8, ch: "1 6 3 7 1 6 4 5M", pad: 1, arp: "up16", bass: "gallop", dr: "four", lead: "B", fx: "crash rise" },
      C: {
        n: 8,
        ch: "6 7 3 1 6 7 5M 5M",
        pad: 1,
        arp: "up16",
        bass: "octave16",
        dr: "four16",
        lead: "C@lead_super",
        cnt: "M",
        fx: "crash fill"
      },
      D: { n: 4, ch: "6 7 1 1", pad: 1, bass: "long", cnt: "M", open: [900, 12000], fx: "rise drop" }
    },
    form: ["I", "A", "B", "C", "D"],
    loop: 1
  };
  S.climb = {
    name: "The Climb",
    key: 47,
    sc: "min",
    bpm: 100,
    pump: 1,
    mix: 0.5,
    pr: { pad: "pad_warm", arp: "pluck_saw", bass: "bass_round", lead: "lead_air", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      B: [
        "5 . 7 8 . . 10 .",
        "7 . 5 4 . . 3 4",
        "3 . 4 5 . . 7 .",
        "9 . 8 9 . . 7 .",
        "5 . 7 8 . . 12 .",
        "13 . 12 10 . . 8 .",
        "11 . 10 8 . 6 . 8",
        "#7 . 9 . 12 . . ."
      ],
      C: [
        "10 . 12 13 . 12 10 8",
        "9 . 11 12 . 11 9 7",
        "10 . 12 15 . . 14 12",
        "12 . . 10 . . - .",
        "10 . 12 13 . 15 13 12",
        "14 . 12 11 . 9 11 .",
        "12 . #14 . 12 . 9 .",
        "#7 . 9 12 . . - ."
      ]
    },
    sec: {
      I: { n: 4, ch: "1 6 3 5M", pad: 1, arp: "climb8", bass: "long", open: [400, 8000], fx: "rise" },
      A: {
        n: 8,
        ch: "1 6 3 7 1 6 4 5M",
        pad: 1,
        arp: "climb8/climb16",
        bass: "syncop",
        dr: "softpulse/half",
        cnt: "M|1",
        fx: "fill"
      },
      B: {
        n: 8,
        ch: "1 6 3 7 1 6 4 5M",
        pad: 1,
        arp: "climb16",
        bass: "gallop",
        dr: "half/four/four16",
        lead: "B",
        fx: "crash rise"
      },
      C: {
        n: 8,
        ch: "6 7 3 3 6 7 5M 5M",
        pad: 1,
        arp: "up16",
        bass: "octave16",
        dr: "four/four/four16",
        lead: "C",
        cnt: "C@lead_super|2",
        fx: "crash fill"
      },
      D: { n: 4, ch: "6 7 6 5M", pad: 1, arp: "climb8", bass: "long", dr: "ice|1", cnt: "M", fx: "rise drop" }
    },
    form: ["I", "A", "B", "C", "D"],
    loop: 1
  };
  S.green = {
    name: "Greenvale",
    key: 55,
    sc: "maj",
    bpm: 92,
    mix: 0.55,
    pr: { pad: "pad_warm", arp: "fm_marimba", bass: "bass_round", lead: "lead_flute", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      A: [
        "5 . 7 8 . . 10 .",
        "9 . 8 7 . 5 . .",
        "5 . 6 8 . . 10 .",
        "11 . 10 8 . 6 . .",
        "5 . 7 8 . . 12 .",
        "12 . 9 . 11 9 7 .",
        "8 . 10 12 . 10 8 .",
        "9 . . 7 . 5 . ."
      ],
      B: [
        "10_11 12 . 10 8 . 6 .",
        "9_10 11 . 9 7 . 5 .",
        "10 . 12 . 14 12 10 .",
        "13 . 12 10 . . 8 .",
        "10_11 12 . 15 . 12 .",
        "14 . 12 11 . 9 . .",
        "12 . 10 . 8 . 10 12",
        "15 . . . - . - ."
      ]
    },
    sec: {
      I: { n: 4, ch: "1 5 6 4", pad: 1, arp: "broken", cnt: "M", open: [600, 9000], fx: "rise" },
      A: { n: 8, ch: "1 5 6 4 1 5 4 5", pad: 1, arp: "broken", bass: "syncop", dr: "broken", lead: "A", fx: "fill" },
      B: {
        n: 8,
        ch: "4 5 3 6 4 5 1 1",
        pad: 1,
        arp: "ripple",
        bass: "walk",
        dr: "broken",
        lead: "B",
        fx: "crash rise"
      },
      D: { n: 4, ch: "4 5 6 5", pad: 1, arp: "sparse", bass: "long", dr: "softpulse", cnt: "M", fx: "rise" }
    },
    form: ["I", "A", "B", "D"],
    loop: 1
  };
  S.jade = {
    name: "Jade Peaks",
    key: 52,
    sc: "min",
    bpm: 84,
    mix: 0.32,
    pr: { pad: "pad_mist", arp: "koto", bass: "bass_sub", lead: "lead_shaku", cnt: "koto" },
    mel: {
      M: MOTIF,
      A: [
        "5 . . 7 8 . . .",
        "10 . 8 7 . . 5 .",
        "8 . . 7 5 . . 4",
        "4 . . . - . - .",
        "5 . . 7 8 . . 10",
        "12 . 11 10 . . 8 .",
        "11 . . 10 8 . 7 .",
        "7 . . . - . - ."
      ],
      B: [
        "8 10 12 . 10 8 7 .",
        "7 8 11 . 8 7 5 .",
        "8 . 10 12 . 15 . .",
        "14 . 12 . 10 . 8 .",
        "8 10 12 . 15 . 12 .",
        "14 . 12 11 . . 7 .",
        "10 . 12 15 . 12 10 .",
        "12 . . . 5 . . ."
      ]
    },
    sec: {
      I: { n: 4, ch: "1 1 6 7", pad: 1, arp: "koto", open: [500, 8000], fx: "rise" },
      A: { n: 8, ch: "1 1 6 7 1 1 4 7", pad: 1, arp: "koto", bass: "half", dr: "taiko", lead: "A", fx: "fill" },
      B: {
        n: 8,
        ch: "6 7 1 1 6 7 3 5",
        pad: 1,
        arp: "updown",
        bass: "tribal",
        dr: "taiko",
        lead: "B",
        fx: "crash rise"
      },
      D: { n: 4, ch: "6 7 1 1", pad: 1, bass: "long", dr: "softpulse", cnt: "M", fx: "rise" }
    },
    form: ["I", "A", "B", "D"],
    loop: 1
  };
  S.canyon = {
    name: "Sunstone",
    key: 50,
    sc: "phd",
    bpm: 96,
    mix: 0.58,
    pr: { pad: "pad_dust", arp: "twang", bass: "bass_round", lead: "lead_reed", cnt: "twang" },
    mel: {
      M: MOTIF,
      A: [
        "5 . 7 8 . . 10 .",
        "9 . 8 9 . . 6 .",
        "8 . 10 12 . 10 9 8",
        "7 . . 5 . 4 . .",
        "5 . 7 8 . . 12 .",
        "13 . 12 . 9 . 11 .",
        "11 . 10 . 8 . 6 .",
        "8 . . . - . 5 ."
      ],
      B: [
        "4 . 6 8 . 6 4 .",
        "7 . 9 11 . 9 7 .",
        "8 . 10 12 . 15 . .",
        "14 13 12 . 10 . . .",
        "11 . 13 15 . 13 11 .",
        "16 . 13 . 12 . 9 .",
        "12 . 10 9 . 8 . .",
        "8 . . . 1 . . ."
      ]
    },
    sec: {
      I: { n: 4, ch: "1 2 1 7", pad: 1, arp: "sparse", bass: "long", open: [600, 9000], fx: "rise" },
      A: { n: 8, ch: "1 2 1 7 1 2 4 1", pad: 1, arp: "gallop", bass: "tribal", dr: "tribal", lead: "A", fx: "fill" },
      B: {
        n: 8,
        ch: "4 7 1 1 4 2 1 1",
        pad: 1,
        arp: "up16",
        bass: "gallop",
        dr: "tribal",
        lead: "B",
        fx: "crash rise"
      },
      D: { n: 4, ch: "1 2 1 2", pad: 1, bass: "long", dr: "softpulse", cnt: "M", fx: "rise" }
    },
    form: ["I", "A", "B", "D"],
    loop: 1
  };
  S.frost = {
    name: "Frostreach",
    key: 54,
    sc: "min",
    bpm: 78,
    mix: 0.3,
    wind: 0.022,
    pr: { pad: "pad_ice", arp: "fm_crystal", bass: "bass_sub", lead: "fm_bell", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      A: [
        "5 . . 7 8 . . .",
        "10 . . . 8 . . .",
        "5 . . 7 8 . . 10",
        "9 . . . 7 . . .",
        "5 . . 7 8 . . 12",
        "13 . 12 10 . . 8 .",
        "11 . . 10 8 . . 6",
        "4 . . . - . - ."
      ],
      B: [
        "10 . 12 13 . . 12 .",
        "11 . 12 14 . . 12 .",
        "12 . 15 . 14 12 10 .",
        "12 . . . 10 . . .",
        "10 . 12 13 . 15 13 .",
        "14 . 12 11 . 9 . .",
        "11 . 10 8 . 6 . 8",
        "9 . . . 5 . . ."
      ]
    },
    sec: {
      I: { n: 4, ch: "1 6 3 7", pad: 1, arp: "crystal", open: [700, 9000], fx: "rise" },
      A: { n: 8, ch: "1 6 3 7 1 6 4 4", pad: 1, arp: "crystal", bass: "long", dr: "ice", lead: "A", fx: "fill" },
      B: {
        n: 8,
        ch: "6 7 1 3 6 7 4 5",
        pad: 1,
        arp: "crystal",
        bass: "half",
        dr: "ice",
        lead: "B@lead_air",
        cnt: "M",
        fx: "crash rise"
      },
      D: { n: 4, ch: "6 7 1 1", pad: 1, arp: "sparse", bass: "long", fx: "rise" }
    },
    form: ["I", "A", "B", "D"],
    loop: 1
  };
  S.ember = {
    name: "Emberlands",
    key: 48,
    sc: "min",
    bpm: 104,
    pump: 1,
    mix: 0.4,
    pr: { pad: "pad_dark", arp: "pluck_square", bass: "bass_growl", lead: "lead_brass", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      A: [
        "5 . 7 8 . . 10 .",
        "10 . 8 6 . . 8 .",
        "11 . 10 8 . 6 . 4",
        "#7 . 5 #7 . 9 . .",
        "5 . 7 8 . . 12 .",
        "13 . 12 10 . . 8 .",
        "11 . 9 7 . 9 11 .",
        "12 . #14 . 12 . 9 ."
      ],
      B: [
        "13 . 13 12 . 13 15 .",
        "14 . 14 13 . 14 16 .",
        "15 . 12 10 . 8 10 12",
        "15 . . . - . - .",
        "13 . 15 17 . 15 13 .",
        "14 . 16 18 . 16 14 .",
        "15 . 13 11 . 13 15 .",
        "#14 . . . 12 . . ."
      ]
    },
    sec: {
      I: { n: 4, ch: "1 1 6 5M", pad: 1, bass: "long", dr: "taiko", open: [400, 8000], fx: "rise" },
      A: {
        n: 8,
        ch: "1 6 4 5M 1 6 7 5M",
        pad: 1,
        arp: "gallop",
        bass: "drive16",
        dr: "drive",
        lead: "A",
        fx: "crash fill"
      },
      B: {
        n: 8,
        ch: "6 7 1 1 6 7 4 5M",
        pad: 1,
        arp: "up16",
        bass: "octave16",
        dr: "drive",
        lead: "B",
        fx: "crash rise"
      },
      D: { n: 4, ch: "6 7 6 5M", pad: 1, bass: "long", dr: "taiko", cnt: "M", fx: "rise drop" }
    },
    form: ["I", "A", "B", "D"],
    loop: 1
  };
  S.aurora = {
    name: "Aurora Reach",
    key: 57,
    sc: "min",
    bpm: 112,
    pump: 1,
    mix: 0.7,
    wind: 0.016,
    pr: { pad: "pad_choir", arp: "fm_crystal", bass: "bass_drive", lead: "lead_super", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      A: [
        "5 . 7 8 . . 10 .",
        "10 . 8 6 . . 8 .",
        "5 . 7 8 . . 12 .",
        "11 . 9 7 . . 5 .",
        "5 . 7 8 . . 12 .",
        "13 . 12 10 . 8 . .",
        "11 . 10 8 . 6 . 4",
        "#7 . 9 . 12 . . ."
      ],
      B: [
        "10 . 12 13 . 12 10 8",
        "11 . 12 14 . 12 11 9",
        "12 . 15 . 14 12 10 .",
        "12 . . 10 . 12 . .",
        "13 . 15 17 . 15 13 .",
        "14 . 16 18 . 16 14 .",
        "16 . 15 #14 . 12 . .",
        "12 . . . - . - ."
      ],
      C: [
        "12 . . 14 15 . . .",
        "17 . . . 15 . 14 .",
        "12 . . 14 15 . . 19",
        "17 . 16 15 . . . .",
        "15 . . 14 13 . 11 .",
        "12 . . . #14 . . .",
        "15 . . . 12 . 10 .",
        "8 . . . - . - ."
      ]
    },
    sec: {
      I: { n: 8, ch: "1 1 6 6 3 3 7 7", pad: 1, arp: "crystal", bass: "long", cnt: "M", open: [400, 9000], fx: "rise" },
      A: {
        n: 8,
        ch: "1 6 3 7 1 6 4 5M",
        pad: 1,
        arp: "up16",
        bass: "drive16",
        dr: "four",
        lead: "A@lead_saw",
        fx: "crash fill"
      },
      B: {
        n: 8,
        ch: "6 7 1 3 6 7 5M 5M",
        pad: 1,
        arp: "up16",
        bass: "octave16",
        dr: "four16",
        lead: "B@lead_saw",
        fx: "crash rise"
      },
      C: {
        n: 8,
        ch: "6 7 3 1 4 5M 1 1",
        pad: 1,
        arp: "crystal",
        bass: "drive16",
        dr: "four16",
        lead: "C",
        fx: "crash fill"
      },
      D: { n: 4, ch: "6 7 6 5M", pad: 1, bass: "long", cnt: "M", fx: "rise drop" }
    },
    form: ["I", "A", "B", "C", "D"],
    loop: 1
  };
  S.summit = {
    name: "Top of the World",
    key: 50,
    sc: "maj",
    bpm: 104,
    pump: 1,
    mix: 0.62,
    pr: { pad: "pad_super", arp: "pluck_saw", bass: "bass_round", lead: "lead_super", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      A: [
        "5 . 7 8 . . 10 .",
        "9 . 8 7 . 5 . .",
        "5 . 6 8 . . 10 .",
        "11 . 10 8 . 6 . .",
        "5 . 7 8 . . 12 .",
        "12 . 11 9 . 7 . .",
        "8 . 10 12 . 13 12 .",
        "9 . . . - . 5 ."
      ],
      C: [
        "12 . 13 15 . 13 12 .",
        "12 . 14 16 . 14 12 .",
        "12 . 10 9 . 10 12 .",
        "13 . . . 12 . 10 .",
        "12 . 13 15 . 17 15 .",
        "16 . 14 12 . 14 16 .",
        "15 . . 12 . . 10 .",
        "8 . . . - . - ."
      ]
    },
    sec: {
      I: { n: 4, ch: "1 5 6 4", pad: 1, arp: "up16", cnt: "M", open: [700, 11000], fx: "rise" },
      A: { n: 8, ch: "1 5 6 4 1 5 4 5", pad: 1, arp: "up16", bass: "gallop", dr: "four", lead: "A", fx: "crash fill" },
      C: {
        n: 8,
        ch: "4 5 3 6 4 5 1 1",
        pad: 1,
        arp: "up16",
        bass: "octave16",
        dr: "four16",
        lead: "C",
        cnt: "M",
        fx: "crash rise"
      }
    },
    form: ["I", "A", "C"],
    loop: 1
  };
  S.camp = {
    name: "Night at Camp",
    key: 55,
    sc: "maj",
    bpm: 70,
    mix: 0.27,
    pr: { pad: "pad_warm", arp: "fm_ep", bass: "bass_sub", lead: "fm_bell", cnt: "fm_bell" },
    mel: {
      M: MOTIF,
      A: [
        "5 . . 7 8 . . .",
        "10 . . 8 . . 6 .",
        "5 . . 6 8 . . 10",
        "9 . . . 7 . . .",
        "5 . . 7 8 . . 12",
        "12 . 10 8 . . 6 .",
        "6 . 8 10 . . 12 .",
        "9 . . . - . - ."
      ]
    },
    sec: {
      A: { n: 8, ch: "1 6 4 5 1 6 4 5", pad: 1, arp: "sparse", bass: "long", lead: "A" },
      D: { n: 4, ch: "4 5 1 1", pad: 1, arp: "sparse", bass: "long", cnt: "M" }
    },
    form: ["A", "D"],
    loop: 0
  };
  const MAPSONG = ["green", "jade", "canyon", "frost", "ember", "aurora"];

  /* --- the engine --- */
  let want = false,
    on = LS.get("music", true),
    cur = null,
    nextId = "title",
    mapIx = 0,
    level = 1,
    tension = false,
    timer = null,
    IR = null;
  const ctxOf = () => SND.ctx;
  // a hall: three seconds of stereo noise dying away and darkening, made once
  function hall(c) {
    if (IR) return IR;
    const n = (c.sampleRate * 2.8) | 0,
      b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const x = b.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.45 * k);
        x[i] = lp * Math.pow(1 - k, 2.6);
      }
    }
    return (IR = b);
  }
  function chain(c, song) {
    const bus = c.createGain();
    bus.gain.value = 0;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 14000;
    lp.Q.value = 0.5;
    const mix = c.createGain();
    mix.gain.value = song.mix;
    bus.connect(lp);
    lp.connect(mix);
    mix.connect(SND.musicOut || SND.out);
    const duck = c.createGain();
    duck.connect(bus);
    const drum = c.createGain();
    drum.gain.value = 0.9;
    drum.connect(bus);
    const st = 60 / song.bpm / 4,
      echoIn = c.createGain(),
      dl = c.createDelay(2),
      fb = c.createGain(),
      dull = c.createBiquadFilter(),
      ew = c.createGain();
    dl.delayTime.value = st * 3;
    fb.gain.value = 0.36;
    dull.type = "lowpass";
    dull.frequency.value = 2400;
    ew.gain.value = 0.5;
    echoIn.connect(dl);
    dl.connect(dull);
    dull.connect(fb);
    fb.connect(dl);
    dull.connect(ew);
    ew.connect(bus);
    const verbIn = c.createGain(),
      cv = c.createConvolver();
    cv.buffer = hall(c);
    const vw = c.createGain();
    vw.gain.value = 0.5;
    verbIn.connect(cv);
    cv.connect(vw);
    vw.connect(bus);
    ew.connect(verbIn);
    const X = {
      song,
      bus,
      lp,
      duck,
      drum,
      echoIn,
      verbIn,
      st,
      fi: 0,
      bar: 0,
      t0: c.currentTime + 0.15,
      last: {},
      nodes: []
    };
    if (song.wind) {
      const s = c.createBufferSource();
      s.buffer = SND.noise;
      s.loop = true;
      const f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = "bandpass";
      f.frequency.value = 520;
      f.Q.value = 0.9;
      g.gain.value = song.wind;
      const l = c.createOscillator(),
        lg = c.createGain();
      l.frequency.value = 0.07;
      lg.gain.value = 260;
      l.connect(lg);
      lg.connect(f.frequency);
      s.connect(f);
      f.connect(g);
      g.connect(bus);
      s.start();
      l.start();
      X.nodes.push(s, l);
    }
    return X;
  }
  // a scale degree (1 = the key's root; 8 its octave; # or b to alter) as a MIDI note
  function deg(song, d) {
    const sc = SC[song.sc],
      i = d - 1;
    return song.key + sc[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
  }
  function note(song, tok) {
    const m = /^([#b]?)(\d+)$/.exec(tok);
    if (!m) return null;
    return deg(song, +m[2]) + (m[1] === "#" ? 1 : m[1] === "b" ? -1 : 0);
  }
  // a chord on a degree: its triad, M or m forcing the third, s a suspended second, 7 a seventh, ^ an added ninth
  function chord(song, tok) {
    const m = /^(\d+)([Mms7^]*)$/.exec(tok) || [0, "1", ""],
      d = +m[1],
      f = m[2],
      r = deg(song, d);
    let t = f.includes("s") ? deg(song, d + 1) : deg(song, d + 2);
    if (f.includes("M")) t = r + 4;
    if (f.includes("m")) t = r + 3;
    const n = [r, t, deg(song, d + 4)];
    if (f.includes("7")) n.push(deg(song, d + 6));
    if (f.includes("^")) n.push(deg(song, d + 8));
    return n;
  }
  // a part's setting for this section and level: "name" always; "a/b/c" by level; "name|2" only from that level; "x@preset"
  function part(v) {
    if (!v) return null;
    if (v === 1) return { v: 1 };
    let [x, min] = String(v).split("|");
    if (min && level < +min) return null;
    if (x.includes("/")) {
      const o = x.split("/");
      x = o[Math.min(level, o.length - 1)];
    }
    const [name, pr] = x.split("@");
    return { v: name, pr };
  }
  function wav(n) {
    const k = n || 3,
      cv = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 128 - 1;
      cv[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    return cv;
  }
  // one note of an instrument
  function voice(X, pr, m, at, len, vel = 1) {
    const c = ctxOf(),
      p = PR[pr];
    if (!p) return;
    const sendE = p.echo,
      sendV = p.verb,
      dest = p.duck && X.song.pump ? X.duck : X.bus,
      f0 = hz(m);
    if (p.fm) {
      const car = c.createOscillator(),
        mod = c.createOscillator(),
        mg = c.createGain(),
        g = c.createGain();
      car.frequency.value = f0;
      mod.frequency.value = f0 * p.fm;
      mg.gain.setValueAtTime(f0 * p.idx, at);
      mg.gain.exponentialRampToValueAtTime(f0 * p.idx * 0.04 + 1, at + p.mdec);
      mod.connect(mg);
      mg.connect(car.frequency);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(p.vol * vel, at + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, at + p.dec);
      car.connect(g);
      g.connect(dest);
      if (sendE) send(c, g, X.echoIn, sendE);
      if (sendV) send(c, g, X.verbIn, sendV);
      car.start(at);
      mod.start(at);
      car.stop(at + p.dec + 0.05);
      mod.stop(at + p.dec + 0.05);
      return;
    }
    const fl = c.createBiquadFilter();
    fl.type = "lowpass";
    fl.Q.value = p.q || 0.7;
    if (p.fenv) {
      fl.frequency.setValueAtTime(p.cut + p.fenv, at);
      fl.frequency.exponentialRampToValueAtTime(p.cut, at + p.fdec);
    } else if (p.fslow) {
      fl.frequency.setValueAtTime(p.cut * 0.45, at);
      fl.frequency.linearRampToValueAtTime(p.cut, at + Math.max(0.3, len * 0.6));
    } else fl.frequency.value = p.cut;
    let head = fl;
    if (p.hp) {
      const h = c.createBiquadFilter();
      h.type = "highpass";
      h.frequency.value = p.hp;
      h.connect(fl);
      head = h;
    }
    const g = c.createGain(),
      pk = p.vol * vel * R(0.92, 1.04),
      end = at + len,
      t1 = at + p.a;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(pk, t1);
    if (!p.s) {
      g.gain.exponentialRampToValueAtTime(0.0001, t1 + p.d);
    } else {
      const t2 = Math.min(t1 + p.d, Math.max(t1 + 0.01, end));
      g.gain.linearRampToValueAtTime(pk * p.s, t2);
      g.gain.setValueAtTime(pk * p.s, Math.max(t2, end));
      g.gain.linearRampToValueAtTime(0, Math.max(t2, end) + p.r);
    }
    let tail = fl;
    if (p.drive) {
      const ws = c.createWaveShaper();
      ws.curve = wav(p.drive);
      fl.connect(ws);
      tail = ws;
    }
    tail.connect(g);
    g.connect(dest);
    if (sendE) send(c, g, X.echoIn, sendE);
    if (sendV) send(c, g, X.verbIn, sendV);
    const stop = (p.s ? Math.max(end, t1) + p.r : t1 + p.d) + 0.1;
    let lg = null;
    if (p.vib) {
      const l = c.createOscillator();
      lg = c.createGain();
      l.frequency.value = p.vib[0];
      lg.gain.setValueAtTime(0, at);
      lg.gain.linearRampToValueAtTime(p.vib[1], at + Math.min(0.5, len * 0.6));
      l.connect(lg);
      l.start(at);
      l.stop(stop);
    }
    const from = p.glide && X.last[pr] && Math.abs(X.last[pr] - f0) < f0 * 0.7 ? X.last[pr] : null;
    X.last[pr] = f0;
    p.w.forEach((w, i) => {
      const o = c.createOscillator();
      o.type = w;
      o.detune.value = p.det[i] || 0;
      if (from) {
        o.frequency.setValueAtTime(from, at);
        o.frequency.exponentialRampToValueAtTime(f0, at + p.glide);
      } else o.frequency.setValueAtTime(f0, at);
      if (lg) lg.connect(o.detune);
      o.connect(head);
      o.start(at);
      o.stop(stop);
    });
    if (p.breath) noise(X, at, { f: f0 * 2, q: 1.5, vol: p.vol * p.breath, dec: 0.12, to: dest });
  }
  function send(c, from, to, amt) {
    const s = c.createGain();
    s.gain.value = amt;
    from.connect(s);
    s.connect(to);
  }
  function noise(X, at, { f, q = 1, type = "bandpass", vol, dec, to, sweep }) {
    const c = ctxOf(),
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = SND.noise;
    b.type = type;
    b.Q.value = q;
    if (sweep) {
      b.frequency.setValueAtTime(f, at);
      b.frequency.exponentialRampToValueAtTime(sweep, at + dec);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + dec * 0.95);
      g.gain.linearRampToValueAtTime(0, at + dec);
    } else {
      b.frequency.value = f;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dec);
    }
    s.connect(b);
    b.connect(g);
    g.connect(to || X.drum);
    s.start(at, Math.random() * 1.5);
    s.stop(at + dec + 0.05);
    return g;
  }
  function tonal(X, at, f0, f1, dec, vol, to) {
    const c = ctxOf(),
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dec * 0.4);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dec);
    o.connect(g);
    g.connect(to || X.drum);
    o.start(at);
    o.stop(at + dec + 0.05);
    return g;
  }
  function hit(X, k, at, acc) {
    const c = ctxOf(),
      v = acc === "X" ? 1.15 : acc === "o" ? 0.45 : 1;
    if (k === "k") {
      tonal(X, at, 150, 44, 0.34, 0.55 * v);
      noise(X, at, { f: 3000, type: "highpass", vol: 0.05 * v, dec: 0.012 });
      if (X.song.pump) {
        X.duck.gain.setValueAtTime(0.3, at);
        X.duck.gain.setTargetAtTime(1, at + 0.03, 0.09);
      }
    } else if (k === "s") {
      tonal(X, at, 200, 150, 0.12, 0.12 * v);
      const g = noise(X, at, { f: 1900, q: 0.7, vol: 0.16 * v, dec: 0.2 });
      send(c, g, X.verbIn, 0.35);
    } else if (k === "c") {
      for (let i = 0; i < 3; i++) {
        const g = noise(X, at + i * 0.011, { f: 1300, q: 1, vol: 0.13 * v, dec: i === 2 ? 0.18 : 0.02 });
        if (i === 2) send(c, g, X.verbIn, 0.4);
      }
    } else if (k === "h") noise(X, at, { f: 8200, type: "highpass", q: 0.7, vol: 0.035 * v, dec: 0.035 });
    else if (k === "o") noise(X, at, { f: 7500, type: "highpass", q: 0.7, vol: 0.03 * v, dec: 0.2 });
    else if (k === "t") {
      tonal(X, at, R(130, 150), 78, 0.3, 0.32 * v);
      noise(X, at, { f: 700, vol: 0.04 * v, dec: 0.06 });
    } else if (k === "r") {
      const g = tonal(X, at, R(800, 860), 790, 0.06, 0.09 * v);
      send(c, g, X.verbIn, 0.3);
    } else if (k === "sh") noise(X, at, { f: 6200, q: 0.8, vol: 0.03 * v, dec: 0.07 });
  }
  function fx(X, kind, at, bar) {
    const c = ctxOf();
    if (kind === "crash") {
      const g = noise(X, at, { f: 4500, type: "highpass", q: 0.5, vol: 0.05, dec: 2.2 });
      send(c, g, X.verbIn, 0.5);
      tonal(X, at, 70, 34, 1.1, 0.22);
    }
    if (kind === "rise") {
      const g = noise(X, at, { f: 350, q: 1.4, vol: 0.07, dec: bar, sweep: 7500 });
      send(c, g, X.verbIn, 0.6);
    }
  }

  function playBar(X, at) {
    const song = X.song,
      secName = song.form[X.fi],
      sec = song.sec[secName],
      b = X.bar,
      st = X.st,
      BAR = st * 16,
      full = song !== S.climb,
      lvSave = level;
    if (full) level = 2;
    try {
      if (b === 0) {
        if (sec.open) {
          X.lp.frequency.cancelScheduledValues(at);
          X.lp.frequency.setValueAtTime(sec.open[0], at);
          X.lp.frequency.exponentialRampToValueAtTime(sec.open[1], at + sec.n * BAR * 0.9);
        } else {
          X.lp.frequency.setTargetAtTime(14000, at, 0.3);
        }
        if (/crash/.test(sec.fx || "")) fx(X, "crash", at, BAR);
      }
      const lastBar = b === sec.n - 1,
        drop = lastBar && /drop/.test(sec.fx || ""),
        fill = lastBar && /fill/.test(sec.fx || "");
      if (lastBar && /rise/.test(sec.fx || "")) fx(X, "rise", at, BAR);
      const chs = sec.ch.split(" "),
        tok = chs[b % chs.length].split(","),
        H = tok.length;
      tok.forEach((ct, h) => {
        const C = chord(song, ct),
          t = at + (h * BAR) / H,
          len = BAR / H,
          steps = 16 / H,
          s0 = h * steps;
        if (sec.pad) for (const m of C) voice(X, song.pr.pad, m, t, len * 0.98);
        const ap = part(sec.arp);
        if (ap) {
          const tones = [C[0], C[1], C[2], C[0] + 12, C[1] + 12, C[2] + 12, C[0] + 24],
            P = ARP[ap.v] || ARP.up16,
            pr = ap.pr || song.pr.arp,
            up = PR[pr] && PR[pr].fm ? 24 : 12;
          for (let k = 0; k < steps; k++) {
            const ix = P[(s0 + k) % 16];
            if (ix < 0) continue;
            voice(X, pr, tones[ix] + up, t + k * st, st * 0.9, (s0 + k) % 4 === 0 ? 1 : 0.8);
          }
        }
        const bp = part(sec.bass);
        if (bp && !(drop && h === H - 1)) {
          const tones = [C[0] - 12, C[1] - 12, C[2] - 12, C[0]],
            pr = bp.pr || song.pr.bass;
          for (const [s, ix, l] of BASS[bp.v] || BASS.long) {
            if (s < s0 || s >= s0 + steps) continue;
            if (drop && s >= 12) continue;
            voice(X, pr, tones[ix], at + s * st, Math.min(l, s0 + steps - s) * st * 0.95, s % 4 === 0 ? 1 : 0.85);
          }
        }
      });
      // drums: the groove, a fill in the last bar of a section, nothing in a drop's last half bar
      const dp = part(sec.dr);
      if (dp) {
        const G = DR[dp.v] || {};
        for (const [k, line] of Object.entries(G))
          for (let s = 0; s < 16; s++) {
            const ch = line[s];
            if (ch === "." || !ch) continue;
            if (fill && s >= 12) continue;
            if (drop && s >= 8) continue;
            hit(X, k, at + s * st, ch);
          }
        if (fill) {
          hit(X, "s", at + 12 * st, "o");
          hit(X, "s", at + 13 * st, "x");
          hit(X, "t", at + 14 * st, "x");
          hit(X, "s", at + 14 * st, "X");
          hit(X, "t", at + 15 * st, "X");
        }
      }
      // the tune and its counter-line
      for (const key of ["lead", "cnt"]) {
        const lp = part(sec[key]);
        if (!lp) continue;
        const mel = song.mel[lp.v];
        if (!mel) continue;
        const pr = lp.pr || song.pr[key],
          toks = mel[b % mel.length].split(" ");
        for (let k = 0; k < toks.length; k++) {
          const tk = toks[k];
          if (tk === "." || tk === "-") continue;
          if (drop && k >= 6) continue;
          let l = 1;
          while (toks[k + l] === ".") l++;
          const sub = tk.split("_");
          sub.forEach((q, j) => {
            const m = note(song, q);
            if (m == null) return;
            const n = sub.length,
              dur = (j < n - 1 ? 2 / n : 2 / n + (l - 1) * 2) * st;
            voice(
              X,
              pr,
              m + 12 + (key === "cnt" && PR[pr] && PR[pr].fm ? 12 : 0),
              at + (k * 2 + (j * 2) / n) * st,
              dur * 0.95,
              key === "cnt" ? 0.8 : 1
            );
          });
        }
      }
      // a question's last seconds on the climb: a ticking hat and a low pulse
      if (tension && song === S.climb) {
        for (let i = 0; i < 16; i++)
          noise(X, at + i * st, { f: 8500, type: "highpass", q: 0.7, vol: i % 4 === 0 ? 0.028 : 0.014, dec: 0.03 });
        for (let q = 0; q < 16; q += 4) tonal(X, at + q * st, hz(song.key - 12), hz(song.key - 12), 0.3, 0.15);
      }
    } finally {
      level = lvSave;
    }
    // on to the next bar, the next section, and from the end back to the loop
    if (++X.bar >= sec.n) {
      X.bar = 0;
      X.fi++;
      if (X.fi >= song.form.length) X.fi = song.loop;
    }
  }
  function pump() {
    const c = ctxOf();
    if (!c || !cur) return;
    if (cur.t0 < c.currentTime - 0.05) cur.t0 = c.currentTime + 0.05;
    while (cur.t0 < c.currentTime + 0.7) {
      const X = cur;
      playBar(X, X.t0);
      X.t0 += X.st * 16;
    }
  }
  function fade(g, to, s) {
    const c = ctxOf(),
      now = c.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.linearRampToValueAtTime(to, now + s);
  }
  /* changing piece. The first piece just fades in. After that a change waits for the next beat of the piece that is
     playing; from that beat its sound closes down (the low-pass falls) as it fades, and the new piece comes in under
     it. Setting off on a climb, arriving at camp and reaching the summit are moments: the new piece lands a beat
     later, on a riser into a crash. Anything else (paging the maps, back to the title) is a whoosh and a crossfade.
     A run of quick changes, such as flipping through the maps, waits until it settles, so only the last one plays. */
  const BIG = { climb: 1, summit: 1, camp: 1 };
  // (the page hears when a piece starts and when its first downbeat lands, so the title can move with it)
  function announce(id, at) {
    try {
      window.dispatchEvent(
        new CustomEvent("music:start", { detail: { id, ms: Math.max(0, (at - ctxOf().currentTime) * 1000) } })
      );
    } catch (e) {}
  }
  function retire(old, at, len) {
    old.lp.frequency.cancelScheduledValues(at);
    old.lp.frequency.setValueAtTime(Math.min(14000, Math.max(400, old.lp.frequency.value)), at);
    old.lp.frequency.exponentialRampToValueAtTime(260, at + len);
    old.bus.gain.cancelScheduledValues(at);
    old.bus.gain.setValueAtTime(old.bus.gain.value || 1, at);
    old.bus.gain.linearRampToValueAtTime(0, at + len * 1.1);
    setTimeout(
      () => {
        for (const n of old.nodes)
          try {
            n.stop();
          } catch (e) {}
        try {
          old.bus.disconnect();
        } catch (e) {}
      },
      (at - ctxOf().currentTime + len * 1.1 + 0.8) * 1000
    );
  }
  function whoosh(X, at, len) {
    const c = ctxOf(),
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = SND.noise;
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(4500, at);
    f.frequency.exponentialRampToValueAtTime(380, at + len);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.05, at + len * 0.25);
    g.gain.linearRampToValueAtTime(0, at + len);
    s.connect(f);
    f.connect(g);
    g.connect(X.bus);
    send(c, g, X.verbIn, 0.5);
    s.start(at, Math.random());
    s.stop(at + len + 0.05);
  }
  function begin(id) {
    const c = ctxOf(),
      song = S[id],
      now = c.currentTime;
    if (!cur) {
      cur = chain(c, song);
      cur.id = id;
      const at = cur.t0;
      fade(cur.bus, 1, 1.4);
      if (!timer) timer = setInterval(pump, 100);
      pump();
      announce(id, at);
      return;
    }
    // the next beat of what is playing (bars are scheduled ahead, so count back from the next bar to the first beat
    // still to come)
    const old = cur,
      beat = old.st * 4;
    let b = old.t0;
    while (b - beat > now + 0.06) b -= beat;
    if (b < now + 0.06) b += beat;
    const big = BIG[id],
      start = big ? b + beat : b,
      X = chain(c, song);
    X.id = id;
    X.t0 = start;
    retire(old, b, big ? beat * 1.6 : 1.3);
    if (big) {
      fx(X, "rise", b, beat);
      fx(X, "crash", start, beat * 4);
      X.bus.gain.setValueAtTime(0, b);
      X.bus.gain.linearRampToValueAtTime(1, start + 0.05);
    } else {
      whoosh(X, b, 0.9);
      X.bus.gain.setValueAtTime(0, b);
      X.bus.gain.linearRampToValueAtTime(1, b + 1.2);
    }
    cur = X;
    if (!timer) timer = setInterval(pump, 100);
    pump();
    announce(id, start);
  }
  function stop() {
    clearTimeout(pend.tm);
    pend.id = null;
    if (!cur) return;
    clearInterval(timer);
    timer = null;
    const old = cur;
    cur = null;
    if (SND.ctx) retire(old, SND.ctx.currentTime, 1.4);
  }
  const target = () => (nextId === "map" ? MAPSONG[mapIx] || "green" : nextId);
  const pend = { id: null, tm: 0 };
  function sync() {
    const ready = want && on && SND.on && SND.ctx && SND.ctx.state === "running";
    if (!ready) {
      if (!want || !on || !SND.on) stop();
      return;
    }
    const id = target();
    if (cur && cur.id === id) {
      clearTimeout(pend.tm);
      pend.id = null;
      return;
    }
    if (!cur) {
      begin(id);
      return;
    }
    if (pend.id === id) return;
    // (a change of map waits a moment in case the player pages on; a change of screen goes on the next beat)
    clearTimeout(pend.tm);
    pend.id = id;
    pend.tm = setTimeout(
      () => {
        pend.id = null;
        if (cur && cur.id !== target()) begin(target());
      },
      MAPSONG.includes(id) && MAPSONG.includes(cur.id) ? 450 : 60
    );
  }
  // the game says which piece belongs on screen: home, map (the map on show), climb, camp or summit
  function mode(m) {
    nextId =
      m === "climb" ? "climb" : m === "camp" ? "camp" : m === "summit" ? "summit" : m === "map" ? "map" : "title";
  }
  addEventListener("pointerdown", () => setTimeout(sync, 60), { passive: true });
  setInterval(() => {
    if (want && (!cur || cur.id !== target()) && !pend.id) sync();
  }, 1000);
  return {
    want(v, m) {
      want = !!v;
      if (m) mode(m);
      sync();
    },
    sync,
    get playing() {
      return !!cur;
    },
    get piece() {
      return cur && cur.song.name;
    },
    // (which map is on show, for its own piece; how far up the route the team is, 0 to 2; a question's last seconds)
    map(i) {
      mapIx = Math.max(0, Math.min(MAPSONG.length - 1, i | 0));
      if (nextId === "map") sync();
    },
    level(n) {
      level = Math.max(0, Math.min(2, n | 0));
    },
    tension(v) {
      tension = !!v;
    },
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      LS.set("music", on);
      sync();
    },
    // (for the jukebox in test.html and the soundtrack page: play any piece, and see where it is)
    play(id) {
      if (!S[id]) return;
      want = true;
      nextId = id;
      sync();
    },
    where() {
      return cur ? { id: cur.id, name: cur.song.name, sec: cur.song.form[cur.fi], bar: cur.bar } : null;
    },
    list: () => Object.entries(S).map(([id, s]) => ({ id, name: s.name }))
  };
})();
