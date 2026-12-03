/* ============================== LANGUAGES ==============================
   The game is written in English; every phrase a player reads goes through tt() (not t: much of the game calls the
   rope team t). With another language chosen, tt() looks the English phrase up in that language's dictionary (js/lang/<code>.js, I18N[code]) and falls back to the
   English when there is no entry yet, so a missing translation never breaks anything. Phrases carry their changing
   parts as {name} slots: tt("Join {name}",{name}) (word order differs between languages, so the slot moves with it).
   Questions are translated by id (I18NQ[code][id] = {q,o,hint,x}, see quizText), each phone in its own language: two
   partners can climb in different languages, since a question is chosen by id and the right answer by position.
   Map and mountain names stay as they are in every language (the owner's choice): they are names, like the game's.
   The language is this device's choice (Settings), first guessed from the phone's own language. */
export const LANGS = [
  { id: "en", name: "English" },
  { id: "tr", name: "Türkçe" }
];
export const I18N = {},
  I18NQ = { tr: window.I18NQ_TR || {} }; // (js/lang/tr-quiz.js, loaded before the game only for Turkish)
export const LANG = (() => {
  let v = null;
  try {
    v = JSON.parse(localStorage.getItem("pinnacle.lang"));
  } catch (e) {}
  if (LANGS.some(l => l.id === v)) return v;
  const n = ((typeof navigator !== "undefined" && (navigator.languages || [navigator.language])) || []).map(x =>
    String(x || "").toLowerCase()
  );
  return n.some(x => x.startsWith("tr")) ? "tr" : "en";
})();
if (typeof document !== "undefined" && document.documentElement) document.documentElement.lang = LANG;
export function tt(s, vars) {
  const d = I18N[LANG];
  let o = (d && d[s]) || s;
  if (vars) o = o.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return o;
}
// a count with its noun: tn(n,"{n} pitch","{n} pitches") (Turkish nouns don't take a plural after a number, so its
// dictionary gives the same phrase for both)
export const tn = (n, one, many, vars) => tt(n === 1 ? one : many, { n, ...(vars || {}) });
// capitals the language's own way (Turkish: i → İ, ı → I)
export const upper = s => String(s).toLocaleUpperCase(LANG === "tr" ? "tr-TR" : "en-GB");
// a question in this phone's language, where it has been translated (the options in the same order as the English)
export function quizText(q) {
  const x = q && (I18NQ[LANG] || {})[q.id];
  if (!x) return q;
  return {
    ...q,
    q: x.q || q.q,
    o: x.o && x.o.length === q.o.length ? x.o : q.o,
    hint: x.hint || q.hint,
    x: x.x || q.x
  };
}
export function setLang(id) {
  if (!LANGS.some(l => l.id === id) || id === LANG) return;
  try {
    localStorage.setItem("pinnacle.lang", JSON.stringify(id));
  } catch (e) {}
  location.reload();
}
