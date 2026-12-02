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
function pix(rows) {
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
const ICON = {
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
  x: pix(["c.....c", ".c...c.", "..c.c..", "...c...", "..c.c..", ".c...c.", "c.....c"]),
  star: pix([
    "....y....",
    "....y....",
    "...yyy...",
    "yyyyyyyyy",
    ".yyyyyyy.",
    "..yyyyy..",
    "..yyyyy..",
    ".yyy.yyy.",
    ".y.....y."
  ]),
  starOff: pix([
    "....g....",
    "....g....",
    "...ggg...",
    "ggggggggg",
    ".ggggggg.",
    "..ggggg..",
    "..ggggg..",
    ".ggg.ggg.",
    ".g.....g."
  ]),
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
// a head-and-shoulders portrait cut from the climber's front view (or, until that loads, its painted standing sprite)
const PORT = new Map();
function portrait(L) {
  if (PORT.has(L)) return PORT.get(L);
  const art = L.art && L.art.ready,
    c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d");
  g.fillStyle = "#4479c6";
  g.fillRect(0, 0, 24, 24);
  g.fillStyle = "#7cafe0";
  g.fillRect(0, 16, 24, 8);
  if (art) {
    const im = L.art.front,
      b = boxOf(im);
    g.drawImage(im, ((b.x0 + b.x1) >> 1) - 12, b.y0 - 2, 24, 24, 0, 0, 24, 24);
  } else g.drawImage(pixelSprite(L, "stand", {}), SPR.hx - 9, SPR.hy - 45, 24, 24, 0, 0, 24, 24);
  const u = c.toDataURL();
  if (art) PORT.set(L, u);
  return u;
}
// the expedition as a map: base camp to summit through both camps, every pitch's state
function mapHtml(t) {
  const e = t.exp,
    L = lens(e),
    tot = total(e),
    at = e.pitch,
    dim = ["s0", "s1", "s2"],
    camps = campStops(e);
  const pit = (gi, n, live) =>
    `<span class="pit ${live ? (gi < at ? "done" : gi === at ? "now" : "") : ""}">${n}${live && (e.hooks || []).includes(gi + 1) ? ICON.hook : ""}</span>`;
  const stop = (icon, name, alt, i) =>
    `<div class="mrow">${icon}<div class="mstop ${i === at ? "here" : ""}">${name}<small>${fmt(alt)} m${i === at ? " · " + tt("you are here") : ""}${e.anchor === i && i > 0 ? " · " + tt("falls stop here") : ""}</small></div></div>`;
  const stage = (s, start) => {
    let h = "";
    if (s === 0)
      h = `<div class="mopt"><b>${tt("Approach")}</b>${stageTiers(e, 0)
        .map((k, i) => pit(start + i, i + 1, 1))
        .join("")}</div>`;
    else {
      const opt = FORKS[s - 1].A,
        live = !!e.choice[s - 1];
      h = `<div class="mopt"><b>${tt(opt.name)}</b>${stageTiers(e, s, "A")
        .map((k, i) => pit(start + i, i + 1, live))
        .join("")}</div>`;
    }
    return `<div class="mstage ${dim[s]}">${h}</div>`;
  };
  const c1 = L[0],
    c2 = L[0] + (L[1] || 0);
  return `<h3>${tt("Route map")}</h3><div class="map">
    ${stop(ICON.flag, tt("Summit"), mAlt(e, ALT.top), e.choice[1] ? tot : -1)}${stage(2, c2)}
    ${stop(ICON.tent, tt("Camp II"), mAlt(e, ALT.c2), e.choice[0] ? c2 : -1)}${stage(1, c1)}
    ${stop(ICON.tent, tt("Camp I"), mAlt(e, ALT.c1), c1)}${stage(0, 0)}
    ${stop(ICON.tent, tt("Base camp"), mAlt(e, ALT.base), 0)}</div>
    <div class="mlegend"><span><span class="pit done"></span> ${tt("climbed")}</span><span><span class="pit now" style="animation:none"></span> ${tt("this pitch")}</span><span>${ICON.hook} ${tt("hook")}</span></div>`;
}
const stars = run => {
  const n = ascentStars(run);
  return `<span class="stars" role="img" aria-label="${tt("{n} of 3 stars", { n })}">${ICON.star.repeat(n)}${ICON.starOff.repeat(3 - n)}</span>`;
};
