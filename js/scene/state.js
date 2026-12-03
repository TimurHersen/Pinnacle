import { ALT } from "../data/content.js";
/* ============================== SCENE ==============================
   The climb as true pixel art. The canvas holds one pixel per art pixel and the browser scales it up by a whole
   number with hard edges, so every pixel on screen (sky, rock, sprites, text) is the same size. Nothing is
   antialiased: shapes are filled pixel rows, lines are stepped, text is thresholded.
   World units are art pixels: x = 0 is the cliff's left edge, y = 0 the base-camp meadow, negative going up.
   The valley (sky, clouds, ranges, lake, forest) is screen-space parallax that sinks as the team climbs.
   Event animations play off round.result, so both partners see the same climb. */
export const WK = 0.8,
  HS = 16,
  CHK = 128;
export const WY = a => -(a - ALT.base) * WK,
  TOPY = WY(ALT.top);
export const IDX_C1 = Math.round(-WY(ALT.c1) / HS),
  IDX_C2 = Math.round(-WY(ALT.c2) / HS),
  IDX_TOP = Math.round(-TOPY / HS);
export const RM = matchMedia("(prefers-reduced-motion: reduce)");
export const INK = "#141018",
  PXFONT = '"Pinnacle Pixel",monospace',
  PXSIZE = 16; // (Jersey 10 at its own pixel size: every pixel lands whole)
export const FX = {
  cv: null,
  g: null,
  W: 1,
  H: 1,
  px: 3,
  vw: 1,
  vh: 1,
  ox: 0,
  raf: 0,
  last: 0,
  time: 0,
  dt: 0,
  ch: { main: 0 },
  tw: [],
  A: null,
  exp: null,
  mode: "",
  state: null,
  cam: null,
  area: null,
  areaAt: 0,
  focus: "me",
  shake: 0,
  parts: [],
  pops: [],
  chunks: new Map(),
  lit: { c1: 1, c2: 1 },
  litAt: {},
  rope: null,
  pins: [],
  visible: true,
  birds: [],
  nextBird: 2,
  label: null,
  layers: null,
  base: null,
  camps: {},
  text: new Map(),
  poofs: []
};
export const DEMO = { choice: ["A", "A"] };
