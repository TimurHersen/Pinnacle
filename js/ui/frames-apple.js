// Crisp pixel frames on Apple's browsers. The kit draws its windows, buttons, plaques and tiles from small pixel
// pictures cut into nine (CSS border-image). Safari, and every browser on an iPhone or iPad (all of them are Safari
// inside), smooths a border-image however image-rendering says (WebKit bug 169440), so an 18 px button picture
// stretched across a button turns into streaks with pointed ends and the windows go blurry (owner's iPhone,
// 2026-12-17). Chrome and Firefox keep them crisp, so only Apple's browsers are changed: each frame picture is
// redrawn several times larger with hard pixels, and wherever a part of it is stretched, the nine-slice cut moves
// half a pixel inward, so Safari's smoothing only ever blends a pixel with its own colour. The CSS stays as written;
// this rewrites the loaded rules once the pictures are ready. ?frames=apple turns it on in any browser, to check it.

const MAX = 2048; // (the largest redrawn picture's side: a big frame is enlarged fewer times)

export const smoothsFrames = () =>
  /frames=apple/.test(location.search) ||
  navigator.vendor === "Apple Computer, Inc." ||
  /iPhone|iPad|iPod/.test(navigator.userAgent);

// (the declarations that hold a frame: a custom property whose value is a picture followed by its cut, the
// border-image shorthand, and a lone border-image-source that swaps the picture of a frame cut elsewhere)
const FRAME = /^\s*url\((['"]?)([^'")]+\.png[^'")]*)\1\)\s+\d/;
const URL_IN = /url\((['"]?)([^'")]+)\1\)/;

function* styleRules(list) {
  for (const r of list) {
    if (r.style) yield r;
    if (r.cssRules) yield* styleRules(r.cssRules);
  }
}

// split at a separator outside brackets (calc(100vw / 640) holds a slash of its own)
function splitTop(s, sep) {
  const out = [];
  let depth = 0,
    cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth === 0 && (sep === " " ? /\s/.test(ch) : ch === sep)) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim()).filter(x => x !== "");
}
const four = a => [a[0], a[1] ?? a[0], a[2] ?? a[0], a[3] ?? a[1] ?? a[0]];

// one frame value, its picture swapped for the enlarged one and its cut scaled to it
function fixFrame(v, base, big) {
  const m = v.match(URL_IN);
  if (!m) return v;
  const B = big.get(new URL(m[2], base).href);
  if (!B) return v;
  const head = v.slice(0, m.index),
    rest = v.slice(m.index + m[0].length),
    rm = rest.match(/((?:stretch|repeat|round|space)(?:\s+(?:stretch|repeat|round|space))?)\s*$/),
    rep = rm ? rm[1] : "",
    parts = splitTop(rm ? rest.slice(0, rm.index) : rest, "/"),
    cut = parts[0] ? parts[0].split(/\s+/) : [],
    fill = cut.includes("fill"),
    nums = cut.filter(x => x !== "fill").map(Number);
  if (!nums.length || nums.some(isNaN)) return head + `url("${B.url}")` + rest;
  const reps = rep ? rep.split(/\s+/) : ["stretch"],
    hx = reps[0] === "stretch",
    hy = (reps[1] || reps[0]) === "stretch",
    widths = parts[1] ? four(splitTop(parts[1], " ")) : null,
    // (half a pixel more on a side whose neighbouring piece is stretched: only with widths given, which then grow
    // by the same half pixel; a width of auto or a plain number would not follow, so those are left as they are)
    canHalf = widths && widths.every(w => /px|calc\(/.test(w)),
    half = [hy, hx, hy, hx].map(h => h && canHalf),
    s = four(nums),
    cutN = s.map((x, i) => (x ? x * B.n + (half[i] ? B.n / 2 : 0) : 0)),
    wN = widths && widths.map((w, i) => (half[i] && s[i] ? `calc(${w} * ${(s[i] + 0.5) / s[i]})` : w));
  return (
    head +
    `url("${B.url}") ${cutN.join(" ")}${fill ? " fill" : ""}` +
    (wN ? ` / ${wN.join(" ")}` : "") +
    (parts[2] ? ` / ${parts[2]}` : "") +
    (rep ? ` ${rep}` : "")
  );
}

// the picture enlarged n times with hard pixels, as a blob URL
const enlarge = src =>
  new Promise(done => {
    const im = new Image();
    im.onload = () => {
      const n = Math.max(1, Math.min(8, Math.floor(MAX / Math.max(im.width, im.height))));
      if (n < 2) return done(null);
      const c = document.createElement("canvas");
      c.width = im.width * n;
      c.height = im.height * n;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(im, 0, 0, c.width, c.height);
      c.toBlob(b => done(b ? { url: URL.createObjectURL(b), n } : null));
    };
    im.onerror = () => done(null);
    im.src = src;
  });

export async function crispFrames() {
  const found = [];
  for (const sheet of document.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    const base = sheet.href || location.href;
    for (const r of styleRules(rules)) {
      const st = r.style;
      for (let i = 0; i < st.length; i++) {
        const name = st[i];
        if (name.startsWith("--") && FRAME.test(st.getPropertyValue(name))) found.push([st, name, base]);
      }
      if (URL_IN.test(st.getPropertyValue("border-image"))) found.push([st, "border-image", base]);
      else if (URL_IN.test(st.getPropertyValue("border-image-source"))) found.push([st, "border-image-source", base]);
    }
  }
  const srcs = new Set(found.map(([st, name, base]) => new URL(st.getPropertyValue(name).match(URL_IN)[2], base).href)),
    big = new Map();
  await Promise.all(
    [...srcs].map(async s => {
      const B = await enlarge(s);
      if (B) big.set(s, B);
    })
  );
  for (const [st, name, base] of found) {
    const v = st.getPropertyValue(name),
      nv = name === "border-image-source" ? swapOnly(v, base, big) : fixFrame(v, base, big);
    if (nv !== v) st.setProperty(name, nv, st.getPropertyPriority(name));
  }
}
const swapOnly = (v, base, big) => {
  const m = v.match(URL_IN),
    B = m && big.get(new URL(m[2], base).href);
  return B ? v.replace(m[0], `url("${B.url}")`) : v;
};

if (smoothsFrames()) {
  const go = () => crispFrames().catch(e => console.warn("frames", e));
  if (document.readyState === "complete") go();
  else addEventListener("load", go, { once: true });
}
