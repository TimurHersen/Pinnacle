import { LS } from "../core/store.js";
import { ALIAS, BANK, GROUPS } from "./sfx-bank.js";
import { MARK, SPRITES } from "./sfx-sprites.js";
import { synthSfx } from "./sfx-synth.js";
/* ---------- the sound engine: one audio context, the mix, and the effects ----------
   Four layers, each with its own gain, all through one gentle limiter so a big moment can never clip:
     music     the soundtrack (music.js plays into SND.musicOut; it dips for a moment under the biggest effects)
     amb       the environment: wind, birds, rain (ambience.js plays into SND.amb)
     sfx       gameplay effects (SND.out)
     ui        taps and panels (SND.ui, a little under the effects, which it feeds)
   (the environment's spot sounds, a bird or a gust, are effects played on the ambience layer)
   The Effects, Music and Ambience volumes in the settings set them. The effects are rendered sound files (assets/sfx,
   one sprite per group of sounds, every variation in it; art/sfx/build.py makes them), fetched after the first tap
   (browsers allow sound only after one); until a sprite has arrived its sounds are played synthesised
   (sfx-synth.js). How each sound plays (level, variation, cooldown, priority): sfx-bank.js. */
// each layer's level at full volume (the files are levelled by build.py; this is the mix between the layers)
const LEVEL = { fx: 0.5, ui: 0.8, amb: 0.16 }; // (the ambience about 10 dB under the music)
export const SND = {
  ctx: null,
  out: null,
  ui: null,
  amb: null,
  musicOut: null,
  noise: null,
  on: LS.get("sound", true),
  last: {},
  buf: {}
};
export function sndVolumes() {
  const c = SND.ctx,
    on = SND.on,
    set = (n, v) => n && (c ? n.gain.setTargetAtTime(v, c.currentTime, 0.03) : (n.gain.value = v));
  set(SND.out, on ? LEVEL.fx * LS.get("sfxVol", 1) : 0);
  set(SND.musicOut, on ? LS.get("musicVol", 1) : 0);
  set(SND.amb, on ? LEVEL.amb * LS.get("ambVol", 1) : 0);
}
export function sndStart() {
  if (SND.ctx || !SND.on) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    const c = (SND.ctx = new AC({ latencyHint: "interactive" })),
      lim = c.createDynamicsCompressor();
    lim.threshold.value = -6;
    lim.knee.value = 6;
    lim.ratio.value = 8;
    lim.attack.value = 0.003;
    lim.release.value = 0.2;
    lim.connect(c.destination);
    SND.out = c.createGain();
    SND.out.connect(lim);
    SND.ui = c.createGain();
    SND.ui.gain.value = LEVEL.ui;
    SND.ui.connect(SND.out);
    SND.amb = c.createGain();
    SND.amb.connect(lim);
    SND.duck = c.createGain();
    SND.duck.connect(lim);
    SND.musicOut = c.createGain();
    SND.musicOut.connect(SND.duck);
    sndVolumes();
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    SND.noise = nb;
  } catch (e) {
    SND.ctx = null;
  }
}
// (a sound file's address with the art version, as base.js's asset() gives it: base.js can't be imported here, it
// imports what imports this file)
const asset = p => (window.AV ? `${p}?${window.AV}` : p);
/* --- the files: Ogg Vorbis where the browser plays it, AAC (m4a) otherwise, or if the Ogg won't decode --- */
const FMT = (() => {
  try {
    return document.createElement("audio").canPlayType('audio/ogg; codecs="vorbis"') ? ["ogg", "m4a"] : ["m4a", "ogg"];
  } catch (e) {
    return ["m4a", "ogg"];
  }
})();
const decode = (c, ab) =>
  new Promise((ok, no) => {
    const p = c.decodeAudioData(ab, ok, no); // (the callback form: older Safari has no promise)
    if (p && p.catch) p.catch(no);
  });
// a sound file, fetched and decoded once; null if it can't be had (the stand-in plays instead)
const LOADING = {};
export function loadBuf(name) {
  if (LOADING[name]) return LOADING[name];
  return (LOADING[name] = (async () => {
    for (const ext of FMT) {
      try {
        const r = await fetch(asset(`assets/sfx/${name}.${ext}`));
        if (!r.ok) continue;
        return await decode(SND.ctx, await r.arrayBuffer());
      } catch (e) {}
    }
    LOADING[name] = null; // (another try later, e.g. back online)
    return null;
  })());
}
// a sprite opens with a click at MARK seconds; where the decoder put it says how much it padded the start, so every
// sound is cut exactly where build.py put it
export async function loadSprite(g) {
  if (SND.buf[g]) return;
  const b = await loadBuf(g);
  if (!b || SND.buf[g]) return;
  const d = b.getChannelData(0),
    n = Math.min(d.length, Math.round((MARK + 0.2) * b.sampleRate));
  let k = 0;
  for (let i = 1; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i;
  SND.buf[g] = { b, off: k / b.sampleRate - MARK };
}
let loaded = false;
async function loadBank() {
  if (loaded || !SND.ctx) return;
  loaded = true;
  for (const g of GROUPS) await loadSprite(g); // (one after another: the first matter most, and the line stays free)
  for (const g of GROUPS) if (!SND.buf[g]) loaded = false; // (anything missing is fetched again at the next tap)
}
// (iPhones silence web audio while the ring/silent switch is on silent, unless the page plays as media: the first
// tap asks for the playback audio session where there is one, and starts a silent looping audio element, which
// switches older iPhones over too)
let SND_MEDIA = null;
function sndUnlock() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback";
  } catch (e) {}
  if (!SND_MEDIA) {
    const n = 8000,
      buf = new ArrayBuffer(44 + n * 2),
      v = new DataView(buf),
      w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF");
    v.setUint32(4, 36 + n * 2, true);
    w(8, "WAVEfmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true);
    v.setUint32(28, 16000, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    w(36, "data");
    v.setUint32(40, n * 2, true);
    try {
      SND_MEDIA = new Audio(URL.createObjectURL(new Blob([buf], { type: "audio/wav" })));
      SND_MEDIA.loop = true;
      SND_MEDIA.setAttribute("playsinline", "");
    } catch (e) {}
  }
  if (SND_MEDIA && SND_MEDIA.paused) SND_MEDIA.play().catch(() => {});
}
function wake() {
  if (SND.on) sndUnlock();
  sndStart();
  if (SND.ctx && SND.ctx.state === "suspended") SND.ctx.resume();
  loadBank();
}
addEventListener("pointerdown", wake, { passive: true });
addEventListener("keydown", wake, { passive: true });
/* --- playing --- */
const QUIET_IN_LOBBY = new Set(["move", "rope", "camp"]);
const VOICES = []; // what is ringing now: { k, src, g, end }
const DENSE = []; // when the last hands and feet sounded
const lastVar = {};
function letGo(v, now) {
  try {
    v.g.gain.setTargetAtTime(0, now, 0.015);
    v.src.stop(now + 0.08);
  } catch (e) {}
  v.end = 0;
}
// the music steps back for a moment under a big effect, then returns
function duck(db, len) {
  const c = SND.ctx,
    g = SND.duck && SND.duck.gain;
  if (!g) return;
  const now = c.currentTime;
  g.cancelScheduledValues(now);
  g.setTargetAtTime(Math.pow(10, -db / 20), now, 0.06);
  g.setTargetAtTime(1, now + Math.min(len, 3) * 0.55, 0.7);
}
// sfx("kind"), with o (all optional): v which variation, pan -1..1, gain a factor, at a delay in seconds
export function sfx(kind, o) {
  kind = ALIAS[kind] || kind;
  if (kind === "step" && SND.snow) kind = "stepsnow"; // (on a snowy ledge the boots crunch; ambience.js knows the ground)
  if (window.__SFXLOG) window.__SFXLOG.push([Math.round(performance.now()), kind]); // (for the QA scripts)
  const c = SND.ctx,
    B = BANK[kind];
  if (!c || !SND.on || c.state !== "running" || !B) return;
  o = o || {};
  const now = c.currentTime;
  if (SND.last[kind] != null && (now - SND.last[kind]) * 1000 < B.cd) return;
  // (the lobby's demo team climbs unseen behind the title: its moves make no sound)
  if (SND.sceneQuiet && (kind === "word" || QUIET_IN_LOBBY.has(SPRITES[kind] && SPRITES[kind].g))) return;
  for (let i = VOICES.length - 1; i >= 0; i--) if (VOICES[i].end <= now) VOICES.splice(i, 1);
  if (VOICES.length >= 20 && B.pri <= 2) return;
  SND.last[kind] = now;
  const S = SPRITES[kind],
    spr = S && SND.buf[S.g];
  if (!spr) {
    if (B.syn) synthSfx(B.syn, c, SND.out, SND.noise);
    return;
  }
  // the variation: the one asked for, or any but the last one
  const nv = S.v.length;
  let i = o.v != null ? Math.max(0, Math.min(nv - 1, o.v)) : Math.floor(Math.random() * nv);
  if (o.v == null && nv > 1 && i === lastVar[kind]) i = (i + 1 + Math.floor(Math.random() * (nv - 1))) % nv;
  lastVar[kind] = i;
  const [t0, d] = S.v[i];
  let gain = B.g * Math.pow(10, (-Math.random() * B.v) / 20) * (o.gain == null ? 1 : o.gain);
  if (B.dense) {
    while (DENSE.length && now - DENSE[0] > 0.35) DENSE.shift();
    DENSE.push(now);
    gain /= Math.sqrt(1 + 0.45 * Math.max(0, DENSE.length - 2));
  }
  const rate = Math.pow(2, ((Math.random() * 2 - 1) * B.p) / 12);
  try {
    const src = c.createBufferSource(),
      g = c.createGain(),
      at = now + (o.at || 0);
    src.buffer = spr.b;
    src.playbackRate.value = rate;
    g.gain.value = gain;
    src.connect(g);
    let tail = g;
    if (o.pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      g.connect(p);
      tail = p;
    }
    tail.connect(B.bus === "ui" ? SND.ui : B.bus === "amb" ? SND.amb : SND.out);
    src.start(at, Math.max(0, t0 + spr.off), d);
    const v = { k: kind, src, g, end: at + d / rate };
    src.onended = () => {
      v.end = 0;
      try {
        tail.disconnect();
        g.disconnect();
      } catch (e) {}
    };
    // (too many of one kind at once: the oldest goes)
    const same = VOICES.filter(x => x.k === kind && x.end > now);
    if (same.length >= B.max) letGo(same[0], now);
    VOICES.push(v);
    if (B.duck) duck(B.duck, d);
  } catch (e) {}
}

/* ---------- haptics: a short buzz under the thumb at the moments that matter (on phones that can; iPhones can't) ----------
   a right answer: one short tap; wrong or a fall: one longer; the rope jerking: a hard double; the last seconds: a
   tick; locking in and choosing: the lightest touch. The big screen never buzzes. Off with the sound. */
const BUZZ = {
  right: [18],
  wrong: [70],
  fall: [40, 30, 90],
  jerk: [90, 40, 90],
  catch: [50],
  tick: [8],
  lock: [12],
  pick: [6],
  arrive: [25, 40, 25, 40, 60]
};
export function buzz(kind) {
  if (!SND.on || !navigator.vibrate || document.body.classList.contains("tv")) return;
  if (!matchMedia("(pointer:coarse)").matches) return;
  try {
    navigator.vibrate(BUZZ[kind] || [10]);
  } catch (e) {}
}
