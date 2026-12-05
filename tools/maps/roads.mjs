// Every map's road, worked out by the game's own code (js/rules/road.js from js/data/roads.js), as JSON on stdout:
// { "<map>|<wide|tall>": { camp, fire, order, at, pin, path, bad } }, path the whole road as points and bad what
// checkRoad finds wrong. art/tools/mapgrid.py draws it over a painting.  node tools/maps/roads.mjs
globalThis.window = {};
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: {} };
globalThis.location = { search: "" };
const root = new URL("../../js/", import.meta.url);
const { MAPS } = await import(new URL("data/content.js", root));
const { checkRoad, roadOf } = await import(new URL("rules/road.js", root));
const out = {};
MAPS.forEach((M, mi) => {
  for (const sh of ["wide", "tall"]) {
    const A = M.art[sh],
      r = roadOf(mi, sh);
    out[M.id + "|" + sh] = {
      camp: r.camp,
      fire: r.fire,
      order: r.order,
      at: r.at,
      pin: r.pin,
      path: r.legs.flatMap(l => l.pts.map(p => p.map(v => Math.round(v * 10) / 10))),
      bad: checkRoad(mi, sh, A.w, A.h)
    };
  }
});
process.stdout.write(JSON.stringify(out));
