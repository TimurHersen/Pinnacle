// Every picture the stylesheets draw (paper, planks, buttons, frames) is fetched while the loading screen is up.
// Without this, a window opened for the first time showed its words and buttons floating over the screen behind it
// until its paper arrived a moment later (redesign T22, the owner: "behind new components you can see the old ones").
// The loading screen (js/main.js) waits for `uiArtReady`, within its own time limit.

const URL_RE = /url\(\s*["']?([^"')]+\.(?:png|jpe?g|webp|gif))/gi;

function rulesOf(sheet) {
  try {
    return sheet.cssRules || [];
  } catch {
    return []; // (another site's sheet, such as the fonts', cannot be read and holds no pictures of ours)
  }
}

// the pictures named in a sheet's rules, nested media and support rules included, as full addresses
function collect(rules, base, out) {
  for (const r of rules) {
    if (r.cssRules) collect(r.cssRules, base, out);
    if (!r.style) continue;
    for (const m of r.style.cssText.matchAll(URL_RE)) {
      try {
        out.add(new URL(m[1], base).href);
      } catch {}
    }
  }
}

// (kept, so the decoded pictures stay in memory)
const KEEP = [];
let left = 0,
  started = false;
function start() {
  started = true;
  const urls = new Set();
  for (const s of document.styleSheets) if (s.href) collect(rulesOf(s), s.href, urls);
  left = urls.size;
  for (const u of urls) {
    const im = new Image();
    im.onload = im.onerror = () => left--;
    im.src = u;
    KEEP.push(im);
  }
}

// true once every stylesheet picture has loaded (or failed: a missing picture must not hold the game back)
export function uiArtReady() {
  if (!started) start();
  return left <= 0;
}

start();
