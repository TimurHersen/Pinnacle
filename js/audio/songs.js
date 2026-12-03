import { MOTIF } from "./instruments.js";
/* --- the pieces (notation: see js/audio/music.js): the table, the title's theme and "The Climb" --- */
export const SONGS = {};
SONGS.title = {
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
SONGS.climb = {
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
