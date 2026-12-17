import { LANG, tt } from "../core/i18n.js";
import { asset, esc } from "../core/base.js";
import { profile } from "../rules/profile.js";
import { profPoints, rankOf } from "../rules/points.js";
import { openProfile } from "./profile-panel.js";
import { SND, sfx } from "../audio/sfx.js";
import { MUSIC } from "../audio/music.js";
import { TFX } from "./title-fx.js";
import { RM } from "../scene/state.js";
/* ============================== TITLE SCREEN ==============================
   The home screen: a peak over the clouds (assets/title-wide.png 320x180, title-tall.png 180x320) fills the screen; the title, the slogan
   and the menu are pixel art drawn at the painting's own pixel size, so the whole screen reads as one picture. The
   logo is drawn in code (the wordmark with a banded fill, an outline and a 3D edge, the emblem above it, a rope with
   carabiners under it); the slogan and button labels use a small hand-made 5-pixel font. */
const BG_W = 384,
  BG_H = 216;

// a 5-pixel-high font: each glyph is five rows of "#" and "."
export const PF = (() => {
  const g = {
    A: ".##.|#..#|####|#..#|#..#",
    B: "###.|#..#|###.|#..#|###.",
    C: ".###|#...|#...|#...|.###",
    D: "###.|#..#|#..#|#..#|###.",
    E: "####|#...|###.|#...|####",
    F: "####|#...|###.|#...|#...",
    G: ".###|#...|#.##|#..#|.###",
    H: "#..#|#..#|####|#..#|#..#",
    I: "###|.#.|.#.|.#.|###",
    J: "..##|...#|...#|#..#|.##.",
    K: "#..#|#.#.|##..|#.#.|#..#",
    L: "#...|#...|#...|#...|####",
    M: "#...#|##.##|#.#.#|#...#|#...#",
    N: "#..#|##.#|#.##|#..#|#..#",
    O: ".##.|#..#|#..#|#..#|.##.",
    P: "###.|#..#|###.|#...|#...",
    R: "###.|#..#|###.|#.#.|#..#",
    S: ".###|#...|.##.|...#|###.",
    T: "###|.#.|.#.|.#.|.#.",
    U: "#..#|#..#|#..#|#..#|.##.",
    V: "#..#|#..#|#..#|.##.|.##.",
    W: "#...#|#...#|#.#.#|##.##|#...#",
    X: "#..#|#..#|.##.|#..#|#..#",
    Y: "#.#|#.#|.#.|.#.|.#.",
    Q: ".##.|#..#|#..#|#.#.|.#.#",
    Z: "####|..#.|.#..|#...|####",
    0: ".#.|#.#|#.#|#.#|.#.",
    1: ".#.|##.|.#.|.#.|###",
    2: "##.|..#|.#.|#..|###",
    3: "##.|..#|.#.|..#|##.",
    4: "#.#|#.#|###|..#|..#",
    5: "###|#..|##.|..#|##.",
    6: ".##|#..|###|#.#|###",
    7: "###|..#|.#.|.#.|.#.",
    8: "###|#.#|###|#.#|###",
    9: "###|#.#|###|..#|##.",
    ".": ".|.|.|.|#",
    "!": "#|#|#|.|#",
    "?": "##.|..#|.#.|...|.#.",
    " ": "..|..|..|..|.."
  };
  // (Turkish capitals: the base letter with a mark two rows above it (dots, a dot, a breve) or one below (a cedilla))
  const MARK = {
    Ç: ["C", null, ".#.."],
    Ş: ["S", null, ".#.."],
    Ö: ["O", "#..#", null],
    Ü: ["U", "#..#", null],
    İ: ["I", ".#.", null],
    Ğ: ["G", "#..#", null],
    Â: ["A", ".##.", null],
    Î: ["I", ".#.", null],
    Û: ["U", ".##.", null]
  };
  const rows = s => s.split("|");
  const up = t => String(t).toLocaleUpperCase(typeof LANG !== "undefined" && LANG === "tr" ? "tr-TR" : "en-GB"),
    base = ch => g[ch] || (MARK[ch] && g[MARK[ch][0]]) || g[" "];
  return {
    width(t) {
      let w = 0;
      for (const ch of up(t)) {
        const r = rows(base(ch));
        w += r[0].length + 1;
      }
      return Math.max(0, w - 1);
    },
    draw(c, t, x, y, col, shadow) {
      for (const pass of shadow ? [1, 0] : [0]) {
        let cx = x;
        c.fillStyle = pass ? shadow : col;
        for (const ch of up(t)) {
          const r = rows(base(ch)),
            m = MARK[ch];
          r.forEach((row, j) => {
            for (let i = 0; i < row.length; i++) if (row[i] === "#") c.fillRect(cx + i + pass, y + j + pass, 1, 1);
          });
          if (m) {
            if (m[1])
              for (let i = 0; i < m[1].length; i++) if (m[1][i] === "#") c.fillRect(cx + i + pass, y - 2 + pass, 1, 1);
            if (m[2])
              for (let i = 0; i < m[2].length; i++) if (m[2][i] === "#") c.fillRect(cx + i + pass, y + 5 + pass, 1, 1);
          }
          cx += r[0].length + 1;
        }
      }
    }
  };
})();

// a canvas of the given native size, shown scaled up by whole pixels (see titleScale)
function pixCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.className = "pix";
  c.dataset.w = w;
  c.dataset.h = h;
  return c;
}

// the title, as in the concept: PINNACLE in thin pixel capitals spaced wide, a line out to each side
const TITLE_G = {
  P: ["#####.", "#....#", "#....#", "#####.", "#.....", "#.....", "#.....", "#....."],
  I: ["###", ".#.", ".#.", ".#.", ".#.", ".#.", ".#.", "###"],
  N: ["#....#", "##...#", "#.#..#", "#.#..#", "#..#.#", "#..#.#", "#...##", "#....#"],
  A: ["..##..", ".#..#.", "#....#", "#....#", "######", "#....#", "#....#", "#....#"],
  C: [".####.", "#....#", "#.....", "#.....", "#.....", "#.....", "#....#", ".####."],
  L: ["#.....", "#.....", "#.....", "#.....", "#.....", "#.....", "#.....", "######"],
  E: ["######", "#.....", "#.....", "#####.", "#.....", "#.....", "#.....", "######"]
};
function drawTitle() {
  const word = "PINNACLE",
    gap = 5,
    line = 16,
    sp = 7;
  let w = 0;
  for (const ch of word) w += TITLE_G[ch][0].length + gap;
  w -= gap;
  const W = w + 2 * (line + sp),
    H = 10,
    c = pixCanvas(W + 1, H + 1),
    g = c.getContext("2d");
  const put = (col, dx, dy) => {
    g.fillStyle = col;
    let x = line + sp + dx;
    for (const ch of word) {
      const G = TITLE_G[ch];
      G.forEach((r, y) => {
        for (let i = 0; i < r.length; i++) if (r[i] === "#") g.fillRect(x + i, y + 1 + dy, 1, 1);
      });
      x += G[0].length + gap;
    }
    g.fillRect(dx, 5 + dy, line, 1);
    g.fillRect(W - line + dx, 5 + dy, line, 1);
  };
  put("rgba(36,44,104,.45)", 1, 1);
  put("#fbf6ec", 0, 0);
  return c;
}
// the logo: emblem, wordmark, rope and slogan, as one pixel-art picture
const SLOGAN = tt("SAME ROPE. SAME ANSWER.");
async function drawLogo() {
  try {
    await Promise.race([document.fonts.load('24px "Press Start 2P"'), new Promise(r => setTimeout(r, 1500))]);
  } catch (e) {}
  const word = "PINNACLE",
    FS = 24,
    WW = word.length * FS,
    sw = PF.width(SLOGAN),
    W = Math.max(WW + 28, sw + 4),
    H = 98,
    c = pixCanvas(W, H),
    g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  // the wordmark as a hard-edged mask (the font is drawn, then every half-covered pixel is kept and the rest dropped)
  const m = document.createElement("canvas");
  m.width = WW;
  m.height = FS;
  const mg = m.getContext("2d");
  mg.font = FS + 'px "Press Start 2P"';
  mg.textBaseline = "top";
  mg.fillStyle = "#000";
  mg.fillText(word, 0, 0);
  const md = mg.getImageData(0, 0, WW, FS).data,
    on = (x, y) => x >= 0 && y >= 0 && x < WW && y < FS && md[(y * WW + x) * 4 + 3] > 128;
  const wx = (W - WW) >> 1,
    wy = 48,
    DEPTH = 4;
  // emblem above, its foot tucked behind the letters
  const em = new Image();
  em.src = asset("assets/emblem.png");
  await new Promise(r => {
    em.onload = em.onerror = r;
  });
  if (em.width) g.drawImage(em, (W - em.width) >> 1, wy - em.height + 10);
  // outline around the letters and their 3D edge, then the edge, then the banded face with a lit top edge
  const solid = (x, y) => {
    for (let d = 0; d <= DEPTH; d++) if (on(x, y - d)) return true;
    return false;
  };
  g.fillStyle = "#1d0c04";
  for (let y = -1; y < FS + DEPTH + 1; y++)
    for (let x = -1; x <= WW; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) g.fillRect(wx + x, wy + y, 1, 1);
    }
  for (let y = 0; y < FS + DEPTH; y++)
    for (let x = 0; x < WW; x++)
      if (solid(x, y) && !on(x, y)) {
        g.fillStyle = on(x, y - DEPTH) && !on(x, y - DEPTH + 1) ? "#5e2a10" : "#8a3f18";
        g.fillRect(wx + x, wy + y, 1, 1);
      }
  const band = y => (y < 6 ? "#fff2c6" : y < 12 ? "#ffd86a" : y < 18 ? "#f6a93a" : "#e27a26");
  for (let y = 0; y < FS; y++)
    for (let x = 0; x < WW; x++)
      if (on(x, y)) {
        g.fillStyle = !on(x, y - 1) ? "#ffffff" : band(y);
        g.fillRect(wx + x, wy + y, 1, 1);
      }
  // the rope: a two-tone twist between two carabiners
  const ry = wy + FS + DEPTH + 4,
    rx0 = wx - 6,
    rx1 = wx + WW + 5;
  for (let x = rx0; x <= rx1; x++) {
    const k = (x - rx0) % 4;
    g.fillStyle = k < 2 ? "#f08a46" : "#a9481f";
    g.fillRect(x, ry, 1, 1);
    g.fillStyle = k < 2 ? "#a9481f" : "#f08a46";
    g.fillRect(x, ry + 1, 1, 1);
  }
  g.fillStyle = "#1d0c04";
  g.fillRect(rx0, ry + 2, rx1 - rx0 + 1, 1);
  for (const cx of [rx0 - 4, rx1 + 1]) {
    const art = [".###.", "#...#", "#...#", "#...#", "#...#", ".###."];
    art.forEach((row, j) => {
      for (let i = 0; i < 5; i++)
        if (row[i] === "#") {
          g.fillStyle = i > 2 ? "#7f8aa3" : "#dfe5ef";
          g.fillRect(cx + i, ry - 2 + j, 1, 1);
        }
    });
  }
  // the slogan, pale on a dark drop shadow
  const sx = (W - sw) >> 1,
    sy = ry + 9;
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [1, 1]
  ])
    PF.draw(g, SLOGAN, sx + dx, sy + dy, "#141c30");
  PF.draw(g, SLOGAN, sx, sy, "#cfeee6");
  return c;
}
// a menu button's label in the pixel font
function labelCanvas(text) {
  const w = PF.width(text),
    c = pixCanvas(w + 1, 6),
    g = c.getContext("2d");
  PF.draw(g, text, 0, 0, "#f4e6c4", "#05080f");
  return c;
}

/* layout: the logo and the menu are measured in the painting's pixels and given the largest whole-pixel size at
   which they can't touch. Normally the logo sits at the top and the menu below it (stacked); on a short, wide
   screen (a phone on its side) they sit side by side instead. Sizes below are in native pixels. */
const MENU_GAP = 5,
  BTN_H = 13,
  TOP = 6,
  BOTTOM = 14,
  BETWEEN = 10,
  EDGE = 16;
function titleScale() {
  const home = document.getElementById("home");
  if (!home) return;
  const W = innerWidth,
    H = innerHeight,
    tall = H >= W;
  // (the painting for the screen's shape: tall on a phone held upright, wide otherwise)
  const bg = document.getElementById("menubg"),
    src = asset(tall ? "assets/title-tall.png" : "assets/title-wide.png");
  if (bg && bg.dataset.src !== src) {
    bg.dataset.src = src;
    bg.src = src;
  }
  const t = home.querySelector(".tlogo canvas");
  if (t) {
    const k = Math.max(2, Math.floor(Math.min((W * 0.82) / t.width, (H * 0.075) / t.height)));
    t.style.width = t.width * k + "px";
    t.style.height = t.height * k + "px";
  }
  // (the menu sits over the clouds, below the peak: lower on a tall screen, where the peak takes the upper middle)
  home.style.setProperty("--mtop", tall ? "44%" : "41%");
}
addEventListener("resize", () => titleScale());

// the title screen; items are [{id,label}], and onPick(id) opens that part of the menu
let HOME_N = 0;
export async function showHome(items, onPick) {
  const n = ++HOME_N;
  document.body.classList.add("home");
  let home = document.getElementById("home");
  if (!home) {
    home = document.createElement("div");
    home.id = "home";
    document.body.appendChild(home);
    const bg = document.createElement("img");
    bg.id = "menubg";
    bg.alt = "";
    document.querySelector(".scene").appendChild(bg);
    bg.addEventListener("load", () => {
      bg.classList.add("in");
      if (document.body.classList.contains("home")) TFX.start(bg);
      afterBoot(() => {
        const h = document.getElementById("home");
        if (h) requestAnimationFrame(() => h.classList.add("ready"));
      });
    });
  }
  home.hidden = false;
  home.innerHTML = `<div class="tlogo" role="img" aria-label="Pinnacle. ${SLOGAN.toLocaleLowerCase(LANG)}"><div class="tslogan">${SLOGAN}</div></div><nav class="pmenu" aria-label="${tt("Main menu")}"></nav>`;
  home.querySelector(".tlogo").prepend(drawTitle());
  // the climber's rank and points in the corner, with the way to the next rank; a tap opens the profile
  if (typeof profPoints === "function") {
    const pts = profPoints(profile()),
      R = rankOf(pts);
    home.insertAdjacentHTML(
      "beforeend",
      `<button class="rankchip" type="button" aria-label="${esc(tt("{rank}, {n} points. Open your profile", { rank: tt(R.name), n: pts }))}"><b>${esc(tt(R.name))}</b><span>${esc(tt("{n} pts", { n: pts.toLocaleString(LANG === "tr" ? "tr-TR" : "en-GB") }))}</span><i><u style="width:${Math.round(R.k * 100)}%"></u></i></button>`
    );
    home.querySelector(".rankchip").onclick = () => {
      sfx("pop");
      if (typeof openProfile === "function") openProfile();
    };
  }
  const nav = home.querySelector(".pmenu");
  // (the main items are big buttons; the ones marked small share one row of little buttons under them, as on the
  // owner's reference, where only the menu's main paths are full buttons)
  let row = null;
  for (const it of items) {
    const b = document.createElement("button");
    b.className = it.small ? "pmini" : "pbtn";
    b.dataset.id = it.id;
    b.setAttribute("aria-label", it.label);
    b.textContent = it.label;
    if (it.sub) {
      const s = document.createElement("small");
      s.className = "psub";
      s.textContent = it.sub;
      b.appendChild(s);
      b.setAttribute("aria-label", it.label + ". " + it.sub);
    }
    if (it.small) {
      if (!row) {
        row = document.createElement("div");
        row.className = "prow";
        nav.appendChild(row);
      }
      row.appendChild(b);
    } else nav.insertBefore(b, row);
    b.onclick = () => {
      sfx("nav");
      nav.querySelectorAll(".pbtn,.pmini").forEach(x => x.setAttribute("aria-current", x === b));
      onPick(it.id);
    };
  }
  titleScale();
  // browsers start sound only on a tap: until the music plays, a small hint invites one; when the theme starts, the
  // logo takes its first downbeat
  if (
    !home.querySelector(".taphint") &&
    !(SND.ctx && SND.ctx.state === "running") &&
    SND.on &&
    (typeof MUSIC === "undefined" || MUSIC.on)
  )
    home.insertAdjacentHTML(
      "beforeend",
      `<div class="taphint" aria-hidden="true">♪ ${tt("Tap anywhere for music")}</div>`
    );
  // (the menu's items rise in one after another, once the painting is there; seen before, straight away)
  nav.querySelectorAll(".pbtn,.pmini").forEach((b, i) => b.style.setProperty("--i", i));
  const bg = document.getElementById("menubg");
  if (bg && bg.complete && bg.naturalWidth) {
    bg.classList.add("in");
    TFX.start(bg);
    afterBoot(() => home.classList.add("ready"));
  }
  setTimeout(
    () =>
      afterBoot(() => {
        home.classList.add("ready");
        document.getElementById("menubg")?.classList.add("in");
      }),
    1500
  );
}
// the title theme's first downbeat: the logo flashes and bounces on it, and the music hint goes
addEventListener("music:start", e => {
  const h = document.getElementById("home");
  if (!h) return;
  h.querySelector(".taphint")?.classList.add("gone");
  if (e.detail.id !== "title" || RM.matches) return;
  setTimeout(() => {
    const l = h.querySelector(".tlogo");
    if (!l) return;
    l.classList.remove("hit");
    void l.offsetWidth;
    l.classList.add("hit");
  }, e.detail.ms);
});
// the menu steps aside for a panel (the painting stays), or the title screen goes away for the climb
// (a screen that opens over the title, such as the profile or the climber select: the menu and logo step aside as
// it comes in, and come back only once it has gone, so the two never show through each other; with a lobby panel
// still open underneath, they stay away)
// (returns whether the menu was on show, so the screen opening knows to wait for it to go)
export function homeAside(on) {
  if (!document.body.classList.contains("home")) return false;
  const m = document.getElementById("main"),
    h = document.getElementById("home");
  if (on) {
    const shown = !!h && !h.hidden && !h.classList.contains("away");
    homeMenu(false);
    return shown;
  }
  if (!m || m.hidden) homeMenu(true);
  return false;
}
// (the title's entrance plays once the loading screen has lifted, so it is seen, not hidden behind it)
function afterBoot(fn) {
  const up = () => {
    const b = document.getElementById("boot");
    return !b || b.classList.contains("out");
  };
  if (up()) return fn();
  const iv = setInterval(() => {
    if (up()) {
      clearInterval(iv);
      setTimeout(fn, RM.matches ? 0 : 200);
    }
  }, 40);
}
export function homeMenu(on) {
  const h = document.getElementById("home");
  if (!h) return;
  h.classList.toggle("away", !on);
  if (on) h.querySelectorAll(".pbtn,.pmini").forEach(x => x.removeAttribute("aria-current"));
}
export function hideHome() {
  HOME_N++;
  TFX.stop();
  document.body.classList.remove("home");
  const h = document.getElementById("home");
  if (h) {
    h.hidden = true;
    h.innerHTML = "";
  }
}
