// The structure check: run before committing (node tools/check.js). It fails (exit 1) on what breaks the game or its
// cache versions, and warns about what makes the code harder to work in. No dependencies; when Playwright is there
// (as in Claude's cloud sessions) it also loads the game and test.html and fails on any error while they start.
//   - every js file is a module in index.html's MODS list (except the two plain scripts), every css file in its list
//   - every import points at a file that exists and is in MODS; the rules tests' list (test/load.js) exists
//   - warnings: files over ~450 lines (data and translations excepted); new names put on `window`; core, data or
//     rules files importing from ui or scene
const fs = require("fs"),
  path = require("path");
const ROOT = path.resolve(__dirname, "..");
process.chdir(ROOT);
const errors = [],
  warnings = [];
const walk = d =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const html = fs.readFileSync("index.html", "utf8");

// the modules and the plain scripts
const PLAIN = ["js/lang/tr-quiz.js", "js/test/testdb.js"];
const mods = (html.match(/const MODS=\[([\s\S]*?)\];/) || [, ""])[1].match(/"[^"]+"/g).map(s => `js/${JSON.parse(s)}.js`);
const jsFiles = walk("js").filter(f => f.endsWith(".js"));
for (const f of jsFiles) if (!mods.includes(f) && !PLAIN.includes(f)) errors.push(`${f} is not in index.html's MODS list`);
for (const f of mods) if (!fs.existsSync(f)) errors.push(`MODS lists ${f}, which does not exist`);
if (new Set(mods).size !== mods.length) errors.push("MODS lists a file twice");

// the stylesheets
const css = JSON.parse((html.match(/for\(const c of (\[[^\]]*\])\)document\.write\('<link/) || [, "[]"])[1]);
for (const f of fs.readdirSync("css")) if (!css.includes(f.replace(/\.css$/, ""))) errors.push(`css/${f} is not in index.html's stylesheet list`);
for (const c of css) if (!fs.existsSync(`css/${c}.css`)) errors.push(`the stylesheet list names css/${c}.css, which does not exist`);

// imports
for (const f of jsFiles) {
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/^import\s+(?:[^;]*?\s+from\s+)?"([^"]+)";/gm)) {
    const target = path.normalize(path.join(path.dirname(f), m[1]));
    if (!fs.existsSync(target)) errors.push(`${f} imports ${m[1]}, which does not exist`);
    else if (!mods.includes(target)) errors.push(`${f} imports ${target}, which is not in MODS (it would load unversioned)`);
  }
  if (PLAIN.includes(f) && /^(import|export) /m.test(s)) errors.push(`${f} is loaded as a plain script and cannot import or export`);
}
const load = fs.readFileSync("test/load.js", "utf8").match(/for\(const f of (\[[^\]]*\])\)vm\.runInContext/);
if (load) for (const f of JSON.parse(load[1])) if (!fs.existsSync(`js/${f}.js`)) errors.push(`test/load.js lists js/${f}.js, which does not exist`);

// lower layers importing upward (warned: a few old ones remain, listed so they stay in view)
for (const f of jsFiles.filter(f => /^js\/(core|data|rules)\//.test(f)))
  for (const m of fs.readFileSync(f, "utf8").matchAll(/^import\s+\{([^}]*)\}\s+from\s+"(\.\.\/(?:ui|scene)\/[^"]+)";/gm))
    warnings.push(`${f} imports upward from ${m[2].slice(3)}: ${m[1].replace(/\s+/g, " ").trim()}`);

// size and globals
const EXEMPT = /js\/data\/quiz\.js|js\/lang\//;
for (const f of [...jsFiles, ...fs.readdirSync("css").map(c => "css/" + c)]) {
  if (EXEMPT.test(f)) continue;
  const n = fs.readFileSync(f, "utf8").split("\n").length;
  if (n > 450) warnings.push(`${f} has ${n} lines: split it where its parts do separate jobs (one job per file)`);
}
const KNOWN = new Set(["TEST", "TESTDB", "TESTFB", "I18NQ_TR", "AV", "V", "__MON"]);
for (const f of jsFiles)
  for (const m of fs.readFileSync(f, "utf8").matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=[^=]/g))
    if (!KNOWN.has(m[1])) warnings.push(`${f} puts ${m[1]} on window: import and export it instead`);

const report = () => {
  for (const w of warnings) console.log("warn  " + w);
  for (const e of errors) console.log("FAIL  " + e);
  console.log(errors.length ? `${errors.length} problem(s)` : `structure OK (${mods.length} modules, ${css.length} stylesheets)`);
  process.exit(errors.length ? 1 : 0);
};

// the game, started for real
let chromium = null;
try {
  ({ chromium } = require("playwright"));
} catch (e) {}
if (!chromium || process.argv.includes("--static")) {
  if (!chromium) console.log("(Playwright not found: the game was not started; the checks above are the static ones)");
  report();
} else
  (async () => {
    const port = 8300 + Math.floor(Math.random() * 500),
      srv = await require("./qa/serve.js")(port),
      b = await chromium.launch();
    for (const u of ["index.html", "index.html?test&as=p1", "test.html"]) {
      const p = await b.newPage();
      p.on("pageerror", e => errors.push(`${u}: ${e.message}`));
      p.on("console", m => m.type() === "error" && errors.push(`${u}: ${m.text()}`));
      await p.goto(`http://localhost:${port}/${u}`);
      await p.waitForTimeout(3500);
      await p.close();
    }
    await b.close();
    srv.close();
    report();
  })();
