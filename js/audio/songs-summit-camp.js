import { SONGS } from "./songs.js";
import { MOTIF } from "./instruments.js";
/* the summit's and the camp's pieces, and which piece plays on each map */
SONGS.summit = {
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
SONGS.camp = {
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
export const MAPSONG = ["green", "jade", "canyon", "frost", "ember", "aurora"];
