import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { QUIZ } from "../data/quiz.js";
import { genById } from "./quiz-gen.js";
import { MT, stageTiers } from "./route.js";
import { clamp } from "../scene/pixels.js";
/* ============================== QUESTION PICK ============================== */
// the pitch's question: from this mountain's pool at the pitch's difficulty (set by the route: easy at the foot of
// the wall, hardest on the summit push), one the team hasn't had lately
export function tierAt(exp, p) {
  const T = [...stageTiers(exp, 0), ...(stageTiers(exp, 1) || []), ...(stageTiers(exp, 2) || [])];
  return clamp((T[p] || 3) + MT(exp).tier, 1, 4);
}
/* a question of the pitch's tier, one the team hasn't had lately. Each map leans on its own theme (Greenvale on nature,
   Jade Peaks on animals…): about half the questions come from it, while there are fresh ones */
const THEME_SHARE = 0.5;
export function pickQuiz(tier, used, theme) {
  const pool = QUIZ.filter(q => q.tier === tier);
  let fresh = pool.filter(q => !used.includes(q.id));
  if (!fresh.length) fresh = pool;
  if (theme && Math.random() < THEME_SHARE) {
    const th = fresh.filter(q => q.cat === theme);
    if (th.length) fresh = th;
  }
  return fresh[Math.floor(Math.random() * fresh.length)];
}
export const themeOf = exp => (exp.daily ? "" : (MAPS[MT(exp).map] || {}).theme || "");
export const quizById = id =>
  typeof id === "string" && id.startsWith("gen:") ? genById(id) : QUIZ.find(q => q.id === id);
/* the daily climb: one short route a day, the same for every team: the same mountain, the same way up (no route to
   choose at the camps) and the same questions in the same order (the nth question of a tier is the same for all).
   The day is the UTC date, so it changes at the same moment everywhere. */
export const DAILY = { len: 0.4, route: ["A", "A"] };
export const dayOf = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
function seedOf(str) {
  let h = 2166136261;
  for (const c of str) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// (a medium mountain from the second to the fourth map, so it's a fair test whoever climbs it)
export function dailyMtn(day) {
  const ks = Object.keys(MOUNTAINS).filter(k => MOUNTAINS[k].map >= 1 && MOUNTAINS[k].map <= 3);
  return ks[seedOf("m" + day) % ks.length];
}
export function dailyQuiz(day, tier, k) {
  const pool = QUIZ.filter(q => q.tier === tier),
    R = seeded(seedOf(day + ":" + tier)),
    a = pool.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a[k % a.length];
}
/* wall events: now and then a pitch comes with something on the wall, the same for both climbers
     storm  less time on the clock
     loose  loose rock: hooks clipped within two pitches below won't hold, so a fall goes further
     calm   a calm spell: the hint is shown for free
   Never on a climb's very first pitch, nor on a daily climb */
export const EVENTS = {
  storm: { name: tt("Storm"), text: tt("A storm rolls in: less time on the clock."), cut: 0.6 },
  loose: { name: tt("Loose rock"), text: tt("Loose rock: hooks in the last two pitches won't hold a fall.") },
  calm: { name: tt("Calm spell"), text: tt("A calm spell: the hint is free.") }
};
const EVENT_SHARE = 0.15;
export function rollEvent(exp) {
  if (!exp.pitch || exp.daily || Math.random() >= EVENT_SHARE) return null;
  const k = Object.keys(EVENTS);
  return k[Math.floor(Math.random() * k.length)];
}
// about one pitch in five gets a question made from real peaks' heights (see genQuiz)
export const GEN_SHARE = 0.2;
// the four options in a fresh order for a round: order[i] is the option shown in slot i (option 0 is the right one)
export function shuffled4(n = 4) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const LETTERS = "ABCD";
