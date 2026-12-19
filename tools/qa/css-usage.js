// The style rules that never applied in the QA runs made with CSSUSE=<file> (redesign T22; see tools/qa/css-probe.js).
// node tools/qa/css-usage.js <file.json>...            per stylesheet: rules, never applied, share
// node tools/qa/css-usage.js <file.json>... --list x   the rules of css/x.css that never applied (index, media, selector)
// The last column, `nocode`, counts those whose selector names a class or id found nowhere in js/, index.html or
// test.html: they cannot apply in any state, visited or not (a class built from pieces, "st-" + kind, would also
// show here: look before deleting).
// A rule never applied in the runs is not proof it is dead: a state the runs never reached (an error, the TV, a
// sign-in) also shows as unused. Check each in the code before deleting it.
const fs = require("fs");
const args = process.argv.slice(2),
  li = args.indexOf("--list"),
  list = li >= 0 ? args[li + 1] : null,
  files = args.filter((a, i) => a.endsWith(".json") && (li < 0 || i !== li + 1));
const all = {},
  used = new Set();
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(f, "utf8"));
  Object.assign(all, d.all);
  d.used.forEach(u => used.add(u));
}
const path = require("path"),
  ROOT = path.resolve(__dirname, "../.."),
  code = [
    ...fs.readdirSync(path.join(ROOT, "js"), { recursive: true }).filter(f => f.endsWith(".js")).map(f => "js/" + f),
    "index.html",
    "test.html"
  ]
    .map(f => fs.readFileSync(path.join(ROOT, f), "utf8"))
    .join("\n");
// (a selector part can't apply when one of its own classes or ids is in no code; :not(...) is left out of the test)
const known = {};
// (a name built in code, `st-${st}` or "ph-" + phase, counts by its head)
const inCode = t =>
  (known[t] ??=
    code.includes(t) ||
    ((h => !!h && [h + "${", '"' + h + '" +', "'" + h + "' +", '"' + h + '"+'].some(x => code.includes(x)))(
      (/^(.+-)[\w]+$/.exec(t) || [])[1]
    )));
const partDead = part =>
  !/:(is|where|has)\(/.test(part) &&
  (part.replace(/:not\([^)]*\)/g, "").match(/[.#][\w-]+/g) || []).some(tok => !/^#[0-9a-f]{3,6}$/i.test(tok) && !inCode(tok.slice(1)));
// (split at top-level commas only, as in "a, :is(b, c)")
const parts = sel => sel.split(/,(?![^(]*\))/);
const noCode = id => parts(all[id][0]).every(partDead);
const by = {};
for (const id of Object.keys(all)) {
  const file = id.split("|")[0];
  (by[file] ||= { n: 0, dead: [] }).n++;
  if (!used.has(id)) by[file].dead.push(id);
}
if (list) {
  for (const id of by[list]?.dead || [])
    console.log(noCode(id) ? "nocode" : "      ", id.split("|")[1].padEnd(8), all[id][1] ? "@" + all[id][1] + " " : "", all[id][0]);
} else {
  const rows = Object.entries(by).sort((a, b) => b[1].dead.length - a[1].dead.length);
  let n = 0,
    d = 0,
    z = 0;
  console.log("sheet".padEnd(24), "rules", "never", "share", "nocode");
  for (const [f, r] of rows) {
    n += r.n;
    d += r.dead.length;
    const nc = r.dead.filter(noCode).length;
    z += nc;
    console.log(f.padEnd(24), String(r.n).padStart(5), String(r.dead.length).padStart(5), (Math.round((100 * r.dead.length) / r.n) + "%").padStart(5), String(nc).padStart(5));
  }
  console.log("all".padEnd(24), String(n).padStart(5), String(d).padStart(5), (Math.round((100 * d) / n) + "%").padStart(5), String(z).padStart(5));
}
