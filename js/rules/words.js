/* Words kept out of what players write for each other: names, team names and rope-radio messages (the audit's
   SEC-9: a family-friendly game with free text and no filter). English and Turkish. No DOM here: tested in
   test/rules.test.js.
   Text is read as a player might disguise it: Turkish letters folded (ş to s), look-alike digits and signs read as
   letters (sh1t, @), and letters stretched out shrunk back (fuuuck). Two lists:
     - JOINED: words so distinctive they're caught inside any word, and the worst of them (GAPS) even spelt out
       with gaps (f.u.c.k, f u c k);
     - WHOLE: words caught only as a whole word, so innocent ones that contain them pass (Scunthorpe, Peacock,
       Sikkim, Göteborg, Class).
   It can't catch everything; it keeps the plain and the lightly disguised out. */
const JOINED = [
  "fuck",
  "nigger",
  "nigga",
  "faggot",
  "motherfuck",
  "orospu",
  "siktir",
  "yarrak",
  "pezevenk",
  "amcik",
  "gotveren",
  "dalyarak",
  "asshole",
  "bullshit",
  "wanker"
];
// (spelt out across gaps, f u c k, only these: ones like asshole would catch innocent pairs, "Glass Holes")
const GAPS = ["fuck", "nigger", "nigga", "faggot", "orospu", "siktir", "yarrak", "pezevenk", "amcik"];
const WHOLE = [
  "shit",
  "shitty",
  "cunt",
  "cunts",
  "bitch",
  "bitches",
  "bastard",
  "dick",
  "dicks",
  "cock",
  "cocks",
  "pussy",
  "whore",
  "slut",
  "fag",
  "fags",
  "twat",
  "wank",
  "retard",
  "retarded",
  "rape",
  "rapist",
  "nazi",
  "nazis",
  "hitler",
  "kike",
  "spic",
  "chink",
  "porn",
  "sik",
  "sikik",
  "sikis",
  "sikerim",
  "got",
  "ibne",
  "kahpe",
  "oc",
  "aq",
  "amk",
  "gavat",
  "pust",
  "tasak",
  "pic",
  "surtuk",
  "kaltak",
  "serefsiz",
  "yarak"
];
// (a few are told apart only by their Turkish letters: göt, oç and piç are rude where got, oc and pic are not, and
// sik is rude where sık, "often", is not. For these the word must match as written, digits read as letters.)
const EXACT = { got: "göt", oc: "oç", pic: "piç", sik: "sik", sikik: "sikik", sikis: "sikiş" };
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i", "|": "i" };
const fold = s =>
  s
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[c])
    .replace(/[01345@$!|7]/g, c => LEET[c]);
const shrink = s => s.replace(/(.)\1{2,}/g, "$1$1");
const once = s => s.replace(/(.)\1+/g, "$1");
// the bad words in a text: [{word, at, len}] over the text as written (for masking), plus joined finds (at: -1)
function hits(text) {
  const raw = String(text || ""),
    out = [];
  const re = /[\p{L}\p{N}@$!|]+/gu;
  let m;
  while ((m = re.exec(raw))) {
    const tok = m[0],
      f = shrink(fold(tok)),
      plain = tok.toLocaleLowerCase("tr");
    const bad = WHOLE.some(w => {
      if (f !== w && once(f) !== once(w)) return false;
      return !EXACT[w] || shrink(plain.replace(/[01345@$!|7]/g, c => LEET[c])) === EXACT[w];
    });
    if (bad || JOINED.some(w => f.includes(w) || once(f).includes(once(w)))) out.push({ at: m.index, len: tok.length });
  }
  const joined = once(fold(raw).replace(/[^a-z]/g, ""));
  if (!out.length && GAPS.some(w => joined.includes(once(w)))) out.push({ at: -1, len: 0 });
  return out;
}
export const isRude = text => hits(text).length > 0;
// a message with its bad words starred out (a word spelt out with gaps stars the whole message)
export function cleanText(text) {
  const raw = String(text || ""),
    h = hits(raw);
  if (!h.length) return raw;
  if (h.some(x => x.at < 0)) return "★".repeat(Math.min(8, raw.length));
  let s = raw;
  for (const x of [...h].reverse()) s = s.slice(0, x.at) + "★".repeat(x.len) + s.slice(x.at + x.len);
  return s;
}
