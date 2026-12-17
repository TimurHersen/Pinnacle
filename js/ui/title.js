import { LANG, tt } from "../core/i18n.js";
import { asset } from "../core/base.js";
import { sfx } from "../audio/sfx.js";
import { TFX } from "./title-fx.js";
import { RM } from "../scene/state.js";
/* ============================== TITLE SCREEN ==============================
   The home screen as the owner's reference picture draws it (docs/redesign/references/00): a bright day valley with
   the peak and its red flag, the rope team on a cliff at the right (assets/title-day.png, made from the reference with
   PixelLab), the PINNACLE sign (assets/ui/title/logo.png) at the top left, and under it the four big buttons with an
   icon each, New expedition in red first. "2 Players" (joining a team) sits in the bottom left corner, the version
   and the fullscreen button in the bottom right. Everything else (how to play, the app, the account, the profile,
   the big screen) is reached from Settings and Join. Also here: PF, the small 5-pixel font the climb's canvas uses. */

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

// the painting, and whether the screen is tall (a phone held upright: the sign and menu centred, css/title-ref.css)
function titleScale() {
  const home = document.getElementById("home");
  if (!home) return;
  const bg = document.getElementById("menubg"),
    src = asset("assets/title-day.png");
  if (bg && bg.dataset.src !== src) {
    bg.dataset.src = src;
    bg.src = src;
  }
  home.classList.toggle("tall", innerHeight > innerWidth * 1.1);
}
addEventListener("resize", () => titleScale());

// the menu's icons (assets/ui/title), by item
const ICONS = { secNew: "mtn", secCont: "play", secWard: "hanger", secSet: "gear" };
const icon = n => `<img class="picon" src="${asset("assets/ui/title/" + n + ".png")}" alt="" aria-hidden="true">`;

// the title screen; items are [{id,label,sub}], corner is {id,label} for the bottom left button, and onPick(id)
// opens that part of the menu
let HOME_N = 0;
export async function showHome(items, onPick, corner) {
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
  const ver = "v1.0." + String(window.V || "").replace(/\D/g, "");
  home.innerHTML = `<div class="tlogo"><img src="${asset("assets/ui/title/logo.png")}" alt="Pinnacle"></div><nav class="pmenu" aria-label="${tt("Main menu")}"></nav>${corner ? `<button class="tcorner tplayers" type="button" data-id="${corner.id}">${icon("players")}<span>${corner.label}</span></button>` : ""}<div class="tcorner tver"><span>${ver}</span><button class="tfull" type="button" aria-label="${tt("Fullscreen")}">${icon("full")}</button></div>`;
  const nav = home.querySelector(".pmenu");
  const pick = (b, id) => {
    sfx("nav");
    home.querySelectorAll("[data-id]").forEach(x => x.setAttribute("aria-current", x === b));
    onPick(id);
  };
  for (const it of items) {
    const b = document.createElement("button");
    b.className = "pbtn";
    b.dataset.id = it.id;
    b.setAttribute("aria-label", it.sub ? it.label + ". " + it.sub : it.label);
    // (the reference's buttons carry one word each: a line such as where Continue goes is told on hover and to readers)
    b.innerHTML = `${ICONS[it.id] ? icon(ICONS[it.id]) : ""}<span class="plabel">${it.label}</span>`;
    if (it.sub) b.title = it.sub;
    b.onclick = () => pick(b, it.id);
    nav.appendChild(b);
  }
  const pl = home.querySelector(".tplayers");
  if (pl) pl.onclick = () => pick(pl, corner.id);
  // (the corner's fullscreen button does what the bar's does)
  home.querySelector(".tfull").onclick = () => document.getElementById("fsBtn")?.click();
  titleScale();
  // (the menu's items rise in one after another, once the painting is there; seen before, straight away)
  nav.querySelectorAll(".pbtn").forEach((b, i) => b.style.setProperty("--i", i));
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
// the title theme's first downbeat: the logo flashes and bounces on it
addEventListener("music:start", e => {
  const h = document.getElementById("home");
  if (!h) return;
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
  if (on) h.querySelectorAll("[data-id]").forEach(x => x.removeAttribute("aria-current"));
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
