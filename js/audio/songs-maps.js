import { SONGS } from "./songs.js";
import { MOTIF } from "./instruments.js";
/* the six maps' pieces, each the ascent motif in its own scale and instruments (notation: js/audio/music.js) */
SONGS.green = {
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
SONGS.jade = {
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
SONGS.canyon = {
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
SONGS.frost = {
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
SONGS.ember = {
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
SONGS.aurora = {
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
