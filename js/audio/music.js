import { LS } from "../core/store.js";
import { SONGS } from "./songs.js";
import "./songs-maps.js"; // (adds the six maps' pieces to SONGS, after the title's and the climb's)
import { chain, chord, ctxOf, fx, hit, noise, note, part, send, tonal, voice } from "./synth.js";
import { ARP, BASS, DR, PR, hz } from "./instruments.js";
import { SND } from "./sfx.js";
import { MAPSONG } from "./songs-summit-camp.js";
/* ---------- the soundtrack: synth music composed for Pinnacle, played live through the sound engine (audio.js) ----------
   One theme runs through all of it: the ascent motif, a rise of a third and a step (5–7–8) leaping on to the tenth and
   falling back, taken from the opening of the original climbing tune. The title states it; "The Climb" builds the game
   on it; each map sings it in its own scale and instruments; the summit brings it back in a major key.
     Title       "Pinnacle"          D minor, 100 BPM: cinematic synthwave, bells, a soaring lead, a chorus that lifts
     Climb       "The Climb"         B minor, 100 BPM: the original pluck pattern and melody, developed; it grows with
                                     the stage (level 0–2), and ticks in a question's last seconds
     Greenvale   "Greenvale"         G major, 92 BPM: marimba, flute, a broken beat with shaker and rim
     Jade Peaks  "Jade Peaks"        E minor pentatonic, 84 BPM: koto plucks, a breathy bamboo lead, taiko drums
     Sunstone    "Sunstone"          D phrygian dominant, 96 BPM: twanging plucks, a reed lead, tribal toms
     Frostreach  "Frostreach"        F# minor, 78 BPM: crystal arpeggios, ice pads, half-time, wind
     Emberlands  "Emberlands"        C minor, 104 BPM: a growling bass, brass lead, driving drums
     Aurora      "Aurora Reach"      A minor, 112 BPM: the final ascent, a choir pad, a big supersaw lead, a climax
     Summit      "Top of the World"  D major, 104 BPM: the title's theme, now in major, in full
     Camp        "Night at Camp"     G major, 70 BPM: electric piano and bells
   A piece is a list of sections (an intro once, then a loop), each a few bars with its chords and the parts that
   play: pad, arpeggio, bass, drums, lead, a counter-line, and transitions (crash, riser, fill, drop, a filter that
   opens). Notes are scale degrees (1 is the key's root, 8 its octave; # or b to alter), eight eighths a bar, "." to
   hold, "-" to rest, "5_6" for two sixteenths. Everything goes through one song chain: a sidechain duck under the
   kick, an echo, a hall reverb and a sweepable low-pass, kept well under the sound effects. */
/* --- the player: what is playing, what should be, and the next bar --- */
export let want = false,
  on = LS.get("music", true),
  cur = null,
  nextId = "title",
  mapIx = 0,
  level = 1,
  tension = false,
  timer = null;
function playBar(X, at) {
  const song = X.song,
    secName = song.form[X.fi],
    sec = song.sec[secName],
    b = X.bar,
    st = X.st,
    BAR = st * 16,
    full = song !== SONGS.climb,
    lvSave = level;
  if (full) level = 2;
  try {
    if (b === 0) {
      if (sec.open) {
        X.lp.frequency.cancelScheduledValues(at);
        X.lp.frequency.setValueAtTime(sec.open[0], at);
        X.lp.frequency.exponentialRampToValueAtTime(sec.open[1], at + sec.n * BAR * 0.9);
      } else {
        X.lp.frequency.setTargetAtTime(14000, at, 0.3);
      }
      if (/crash/.test(sec.fx || "")) fx(X, "crash", at, BAR);
    }
    const lastBar = b === sec.n - 1,
      drop = lastBar && /drop/.test(sec.fx || ""),
      fill = lastBar && /fill/.test(sec.fx || "");
    if (lastBar && /rise/.test(sec.fx || "")) fx(X, "rise", at, BAR);
    const chs = sec.ch.split(" "),
      tok = chs[b % chs.length].split(","),
      H = tok.length;
    tok.forEach((ct, h) => {
      const C = chord(song, ct),
        t = at + (h * BAR) / H,
        len = BAR / H,
        steps = 16 / H,
        s0 = h * steps;
      if (sec.pad) for (const m of C) voice(X, song.pr.pad, m, t, len * 0.98);
      const ap = part(sec.arp);
      if (ap) {
        const tones = [C[0], C[1], C[2], C[0] + 12, C[1] + 12, C[2] + 12, C[0] + 24],
          P = ARP[ap.v] || ARP.up16,
          pr = ap.pr || song.pr.arp,
          up = PR[pr] && PR[pr].fm ? 24 : 12;
        for (let k = 0; k < steps; k++) {
          const ix = P[(s0 + k) % 16];
          if (ix < 0) continue;
          voice(X, pr, tones[ix] + up, t + k * st, st * 0.9, (s0 + k) % 4 === 0 ? 1 : 0.8);
        }
      }
      const bp = part(sec.bass);
      if (bp && !(drop && h === H - 1)) {
        const tones = [C[0] - 12, C[1] - 12, C[2] - 12, C[0]],
          pr = bp.pr || song.pr.bass;
        for (const [s, ix, l] of BASS[bp.v] || BASS.long) {
          if (s < s0 || s >= s0 + steps) continue;
          if (drop && s >= 12) continue;
          voice(X, pr, tones[ix], at + s * st, Math.min(l, s0 + steps - s) * st * 0.95, s % 4 === 0 ? 1 : 0.85);
        }
      }
    });
    // drums: the groove, a fill in the last bar of a section, nothing in a drop's last half bar
    const dp = part(sec.dr);
    if (dp) {
      const G = DR[dp.v] || {};
      for (const [k, line] of Object.entries(G))
        for (let s = 0; s < 16; s++) {
          const ch = line[s];
          if (ch === "." || !ch) continue;
          if (fill && s >= 12) continue;
          if (drop && s >= 8) continue;
          hit(X, k, at + s * st, ch);
        }
      if (fill) {
        hit(X, "s", at + 12 * st, "o");
        hit(X, "s", at + 13 * st, "x");
        hit(X, "t", at + 14 * st, "x");
        hit(X, "s", at + 14 * st, "X");
        hit(X, "t", at + 15 * st, "X");
      }
    }
    // the tune and its counter-line
    for (const key of ["lead", "cnt"]) {
      const lp = part(sec[key]);
      if (!lp) continue;
      const mel = song.mel[lp.v];
      if (!mel) continue;
      const pr = lp.pr || song.pr[key],
        toks = mel[b % mel.length].split(" ");
      for (let k = 0; k < toks.length; k++) {
        const tk = toks[k];
        if (tk === "." || tk === "-") continue;
        if (drop && k >= 6) continue;
        let l = 1;
        while (toks[k + l] === ".") l++;
        const sub = tk.split("_");
        sub.forEach((q, j) => {
          const m = note(song, q);
          if (m == null) return;
          const n = sub.length,
            dur = (j < n - 1 ? 2 / n : 2 / n + (l - 1) * 2) * st;
          voice(
            X,
            pr,
            m + 12 + (key === "cnt" && PR[pr] && PR[pr].fm ? 12 : 0),
            at + (k * 2 + (j * 2) / n) * st,
            dur * 0.95,
            key === "cnt" ? 0.8 : 1
          );
        });
      }
    }
    // a question's last seconds on the climb: a ticking hat and a low pulse
    if (tension && song === SONGS.climb) {
      for (let i = 0; i < 16; i++)
        noise(X, at + i * st, { f: 8500, type: "highpass", q: 0.7, vol: i % 4 === 0 ? 0.028 : 0.014, dec: 0.03 });
      for (let q = 0; q < 16; q += 4) tonal(X, at + q * st, hz(song.key - 12), hz(song.key - 12), 0.3, 0.15);
    }
  } finally {
    level = lvSave;
  }
  // on to the next bar, the next section, and from the end back to the loop
  if (++X.bar >= sec.n) {
    X.bar = 0;
    X.fi++;
    if (X.fi >= song.form.length) X.fi = song.loop;
  }
}
function pump() {
  const c = ctxOf();
  if (!c || !cur) return;
  if (cur.t0 < c.currentTime - 0.05) cur.t0 = c.currentTime + 0.05;
  while (cur.t0 < c.currentTime + 0.7) {
    const X = cur;
    playBar(X, X.t0);
    X.t0 += X.st * 16;
  }
}
function fade(g, to, s) {
  const c = ctxOf(),
    now = c.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(g.gain.value, now);
  g.gain.linearRampToValueAtTime(to, now + s);
}
/* changing piece. The first piece just fades in. After that a change waits for the next beat of the piece that is
     playing; from that beat its sound closes down (the low-pass falls) as it fades, and the new piece comes in under
     it. Setting off on a climb, arriving at camp and reaching the summit are moments: the new piece lands a beat
     later, on a riser into a crash. Anything else (paging the maps, back to the title) is a whoosh and a crossfade.
     A run of quick changes, such as flipping through the maps, waits until it settles, so only the last one plays. */
const BIG = { climb: 1, summit: 1, camp: 1 };
// (the page hears when a piece starts and when its first downbeat lands, so the title can move with it)
function announce(id, at) {
  try {
    window.dispatchEvent(
      new CustomEvent("music:start", { detail: { id, ms: Math.max(0, (at - ctxOf().currentTime) * 1000) } })
    );
  } catch (e) {}
}
function retire(old, at, len) {
  old.lp.frequency.cancelScheduledValues(at);
  old.lp.frequency.setValueAtTime(Math.min(14000, Math.max(400, old.lp.frequency.value)), at);
  old.lp.frequency.exponentialRampToValueAtTime(260, at + len);
  old.bus.gain.cancelScheduledValues(at);
  old.bus.gain.setValueAtTime(old.bus.gain.value || 1, at);
  old.bus.gain.linearRampToValueAtTime(0, at + len * 1.1);
  setTimeout(
    () => {
      for (const n of old.nodes)
        try {
          n.stop();
        } catch (e) {}
      try {
        old.bus.disconnect();
      } catch (e) {}
    },
    (at - ctxOf().currentTime + len * 1.1 + 0.8) * 1000
  );
}
function whoosh(X, at, len) {
  const c = ctxOf(),
    s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = SND.noise;
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(4500, at);
  f.frequency.exponentialRampToValueAtTime(380, at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(0.05, at + len * 0.25);
  g.gain.linearRampToValueAtTime(0, at + len);
  s.connect(f);
  f.connect(g);
  g.connect(X.bus);
  send(c, g, X.verbIn, 0.5);
  s.start(at, Math.random());
  s.stop(at + len + 0.05);
}
function begin(id) {
  const c = ctxOf(),
    song = SONGS[id],
    now = c.currentTime;
  if (!cur) {
    cur = chain(c, song);
    cur.id = id;
    const at = cur.t0;
    fade(cur.bus, 1, 1.4);
    if (!timer) timer = setInterval(pump, 100);
    pump();
    announce(id, at);
    return;
  }
  // the next beat of what is playing (bars are scheduled ahead, so count back from the next bar to the first beat
  // still to come)
  const old = cur,
    beat = old.st * 4;
  let b = old.t0;
  while (b - beat > now + 0.06) b -= beat;
  if (b < now + 0.06) b += beat;
  const big = BIG[id],
    start = big ? b + beat : b,
    X = chain(c, song);
  X.id = id;
  X.t0 = start;
  retire(old, b, big ? beat * 1.6 : 1.3);
  if (big) {
    fx(X, "rise", b, beat);
    fx(X, "crash", start, beat * 4);
    X.bus.gain.setValueAtTime(0, b);
    X.bus.gain.linearRampToValueAtTime(1, start + 0.05);
  } else {
    whoosh(X, b, 0.9);
    X.bus.gain.setValueAtTime(0, b);
    X.bus.gain.linearRampToValueAtTime(1, b + 1.2);
  }
  cur = X;
  if (!timer) timer = setInterval(pump, 100);
  pump();
  announce(id, start);
}
function stop() {
  clearTimeout(pend.tm);
  pend.id = null;
  if (!cur) return;
  clearInterval(timer);
  timer = null;
  const old = cur;
  cur = null;
  if (SND.ctx) retire(old, SND.ctx.currentTime, 1.4);
}
const target = () => (nextId === "map" ? MAPSONG[mapIx] || "green" : nextId);
const pend = { id: null, tm: 0 };
function sync() {
  const ready = want && on && SND.on && SND.ctx && SND.ctx.state === "running";
  if (!ready) {
    if (!want || !on || !SND.on) stop();
    return;
  }
  const id = target();
  if (cur && cur.id === id) {
    clearTimeout(pend.tm);
    pend.id = null;
    return;
  }
  if (!cur) {
    begin(id);
    return;
  }
  if (pend.id === id) return;
  // (a change of map waits a moment in case the player pages on; a change of screen goes on the next beat)
  clearTimeout(pend.tm);
  pend.id = id;
  pend.tm = setTimeout(
    () => {
      pend.id = null;
      if (cur && cur.id !== target()) begin(target());
    },
    MAPSONG.includes(id) && MAPSONG.includes(cur.id) ? 450 : 60
  );
}
// the game says which piece belongs on screen: home, map (the map on show), climb, camp or summit
function mode(m) {
  nextId = m === "climb" ? "climb" : m === "camp" ? "camp" : m === "summit" ? "summit" : m === "map" ? "map" : "title";
}
addEventListener("pointerdown", () => setTimeout(sync, 60), { passive: true });
setInterval(() => {
  if (want && (!cur || cur.id !== target()) && !pend.id) sync();
}, 1000);
export const MUSIC = {
  want(v, m) {
    want = !!v;
    if (m) mode(m);
    sync();
  },
  sync,
  get playing() {
    return !!cur;
  },
  get piece() {
    return cur && cur.song.name;
  },
  // (which map is on show, for its own piece; how far up the route the team is, 0 to 2; a question's last seconds)
  map(i) {
    mapIx = Math.max(0, Math.min(MAPSONG.length - 1, i | 0));
    if (nextId === "map") sync();
  },
  level(n) {
    level = Math.max(0, Math.min(2, n | 0));
  },
  tension(v) {
    tension = !!v;
  },
  get on() {
    return on;
  },
  toggle() {
    on = !on;
    LS.set("music", on);
    sync();
  },
  // (for the jukebox in test.html and the soundtrack page: play any piece, and see where it is)
  play(id) {
    if (!SONGS[id]) return;
    want = true;
    nextId = id;
    sync();
  },
  where() {
    return cur ? { id: cur.id, name: cur.song.name, sec: cur.song.form[cur.fi], bar: cur.bar } : null;
  },
  list: () => Object.entries(SONGS).map(([id, s]) => ({ id, name: s.name }))
};
