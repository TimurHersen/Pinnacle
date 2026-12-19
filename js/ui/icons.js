import { tt } from "../core/i18n.js";
import { asset } from "../core/base.js";
import { ascentStars } from "../rules/route.js";
/* ============================== PIXEL UI ART ==============================
   Small pixel icons drawn from character grids (one letter per pixel), a pixel vignette for each pitch type,
   and climber portraits cropped from the same sprites the scene uses. */
const PXPAL = {
  k: "#0a0d17",
  c: "#efe3c4",
  y: "#f2b233",
  Y: "#b5741c",
  o: "#e8792b",
  r: "#d23c2a",
  R: "#8c2a1d",
  g: "#7a8396",
  G: "#c7ccd4",
  b: "#8a5a34",
  B: "#5a3a22",
  w: "#ffffff",
  n: "#3c7a3c",
  N: "#7ccf5a",
  s: "#9fd0f0",
  S: "#3c78b4"
};
export function pix(rows) {
  const h = rows.length,
    w = rows[0].length;
  let r = "";
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (PXPAL[ch]) r += `<rect x="${x}" y="${y}" width="1.05" height="1.05" fill="${PXPAL[ch]}"/>`;
    })
  );
  return `<svg class="px" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}
export const ICON = {
  // a hook (a bold gold crook), and a spent one in grey
  // a hook: a carabiner, its gate in gold (and a spent one in grey)
  hook: pix([
    "...kkkk...",
    "..kGGGGk..",
    ".kGkkkkGk.",
    ".kGk..kGk.",
    "kGk...kyk.",
    "kGk...kyk.",
    "kGk...kyk.",
    "kGk...kGk.",
    "kGk...kGk.",
    ".kGk.kGk..",
    ".kGkkGk...",
    "..kGGk....",
    "...kk....."
  ]),
  hookUsed: pix([
    "...kkkk...",
    "..kggggk..",
    ".kgkkkkgk.",
    ".kgk..kgk.",
    "kgk...kgk.",
    "kgk...kgk.",
    "kgk...kgk.",
    "kgk...kgk.",
    "kgk...kgk.",
    ".kgk.kgk..",
    ".kgkkgk...",
    "..kggk....",
    "...kk....."
  ]),
  anchor: pix([
    "...kkkk...",
    "..kGGGGk..",
    "..kGkkGk..",
    "..kGGGGk..",
    "...kGGk...",
    "..kkGGkk..",
    ".kGk..kGk.",
    ".kGk..kGk.",
    "..kGGGGk..",
    "...kkkk..."
  ]),
  rope: pix([
    "..kkkkk...",
    ".kooooook.",
    "kokkkkkok.",
    "kok...kok.",
    "kokkkkkok.",
    ".kooooook.",
    "..kkkkokk.",
    "......ok..",
    "......kok.",
    ".......k.."
  ]),
  tent: pix([
    ".....k....",
    "....kok...",
    "...kooRk..",
    "..koooRRk.",
    ".kooook.Rk",
    "kooook.kRk",
    "kooook.kRk",
    "kkkkkkkkkk"
  ]),
  flag: pix([
    "k.........",
    "krrrrr....",
    "krrrrrrr..",
    "krrrrr....",
    "kR........",
    "k.........",
    "k.........",
    "kkk......."
  ]),
  up: pix([
    "....kk....",
    "...kNNk...",
    "..kNNNNk..",
    ".kNNNNNNk.",
    "kkkNNNNkkk",
    "...kNNk...",
    "...kNNk...",
    "...kkkk..."
  ]),
  heart: pix([".kk...kk.", "krrk.krRk", "krwrkrrRk", "krrrrrrRk", ".krrrrRk.", "..krrRk..", "...kRk...", "....k...."]),
  heartUsed: pix([
    ".kk...kk.",
    "kggk.kgGk",
    "kgggkggGk",
    "kggggggGk",
    ".kggggGk.",
    "..kggGk..",
    "...kGk...",
    "....k...."
  ]),
  mtn: pix([
    "....k.....",
    "...kck....",
    "..kcckk...",
    "..kcSkSk..",
    ".kSSkSSSk.",
    ".kSSSSSSSk",
    "kSSSSSSSSk",
    "kkkkkkkkkk"
  ]),
  // a pocket watch (the time to answer), a question card and a padlock, for the summit cards
  clock: pix(["..kkkkk..", ".kcckcck.", "kccckccck", "kccckccck", "kccckkkck", "kccccccck", ".kccccck.", "..kkkkk.."]),
  ask: pix([
    "kkkkkkkkk",
    "kcckkkcck",
    "kckccckck",
    "kccccckck",
    "kccckkcck",
    "kccckccck",
    "kccccccck",
    "kccckccck",
    "kkkkkkkkk"
  ]),
  lock: pix([
    "..kkkk..",
    ".k....k.",
    ".k....k.",
    "kkkkkkkk",
    "kGGGGGGk",
    "kGGGkGGk",
    "kGGGkGGk",
    "kGGGGGGk",
    "kkkkkkkk"
  ]),
  // the wardrobe: a hanger (the EQUIP button, the card), drawn in one ink (css sets it)
  hanger: pix([
    "....kk....",
    "...k..k...",
    "......k...",
    ".....k....",
    "....kk....",
    "...k..k...",
    "..k....k..",
    ".k......k.",
    "kkkkkkkkkk"
  ]),
  // the climber being dressed (the wardrobe's name plaque) and the merge bench's tab, in one ink like the hanger
  person: pix([
    "...kkkk...",
    "..kkkkkk..",
    "..kkkkkk..",
    "..kkkkkk..",
    "...kkkk...",
    "..........",
    ".kkkkkkkk.",
    "kkkkkkkkkk",
    "kkkkkkkkkk",
    "kkkkkkkkkk"
  ]),
  puzzle: pix([
    "....kkk....",
    "....kkk....",
    "kkkkkkkkk..",
    "kkkkkkkkk..",
    "kkkkkkkkkkk",
    "kkkkkkkkkkk",
    "kkkkkkkkkkk",
    "kkkkkkkkk..",
    "kkkkkkkkk..",
    "kkkk.kkkk..",
    "kkk...kkk.."
  ]),
  x: pix(["c.....c", ".c...c.", "..c.c..", "...c...", "..c.c..", ".c...c.", "c.....c"]),
  // the stars: the paper look's fat outlined gold star and the flat taupe one not won (art/tools/paperplaque.py; the
  // owner, 2026-12-18: the stars like the reference's), as pictures so they keep their pixels
  star: `<img class="px pstar" src="${asset("assets/ui/ref/star-on.png")}" alt="" aria-hidden="true" style="image-rendering:pixelated">`,
  starOff: `<img class="px pstar off" src="${asset("assets/ui/ref/star-off.png")}" alt="" aria-hidden="true" style="image-rendering:pixelated">`,
  radio: pix([
    "..c......",
    "..c......",
    "..c......",
    ".ccccccc.",
    ".cgggggc.",
    ".cgyyygc.",
    ".cgggggc.",
    ".cgcgcgc.",
    ".cgggggc.",
    ".ccccccc."
  ])
};
export const stars = run => {
  const n = ascentStars(run);
  return `<span class="stars" role="img" aria-label="${tt("{n} of 3 stars", { n })}">${ICON.star.repeat(n)}${ICON.starOff.repeat(3 - n)}</span>`;
};
export const starRow = n =>
  `<span class="srow" role="img" aria-label="${tt("{n} of 3 stars", { n })}">${[0, 1, 2].map(i => (i < n ? ICON.star : ICON.starOff)).join("")}</span>`;
