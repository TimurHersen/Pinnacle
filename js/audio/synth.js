import { SND } from "./sfx.js";
import { PR, R, SC, hz } from "./instruments.js";
import { level } from "./music.js";
/* --- the engine: the song chain (duck, echo, hall, low-pass) and the voices, notes, chords and drum hits it plays --- */
let IR = null; // (the hall's echo, made once: see hall)
export const ctxOf = () => SND.ctx;
// a hall: three seconds of stereo noise dying away and darkening, made once
function hall(c) {
  if (IR) return IR;
  const n = (c.sampleRate * 2.8) | 0,
    b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const x = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.45 * k);
      x[i] = lp * Math.pow(1 - k, 2.6);
    }
  }
  return (IR = b);
}
export function chain(c, song) {
  const bus = c.createGain();
  bus.gain.value = 0;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 14000;
  lp.Q.value = 0.5;
  const mix = c.createGain();
  mix.gain.value = song.mix;
  bus.connect(lp);
  lp.connect(mix);
  mix.connect(SND.musicOut || SND.out);
  const duck = c.createGain();
  duck.connect(bus);
  const drum = c.createGain();
  drum.gain.value = 0.9;
  drum.connect(bus);
  const st = 60 / song.bpm / 4,
    echoIn = c.createGain(),
    dl = c.createDelay(2),
    fb = c.createGain(),
    dull = c.createBiquadFilter(),
    ew = c.createGain();
  dl.delayTime.value = st * 3;
  fb.gain.value = 0.36;
  dull.type = "lowpass";
  dull.frequency.value = 2400;
  ew.gain.value = 0.5;
  echoIn.connect(dl);
  dl.connect(dull);
  dull.connect(fb);
  fb.connect(dl);
  dull.connect(ew);
  ew.connect(bus);
  const verbIn = c.createGain(),
    cv = c.createConvolver();
  cv.buffer = hall(c);
  const vw = c.createGain();
  vw.gain.value = 0.5;
  verbIn.connect(cv);
  cv.connect(vw);
  vw.connect(bus);
  ew.connect(verbIn);
  const X = {
    song,
    bus,
    lp,
    duck,
    drum,
    echoIn,
    verbIn,
    st,
    fi: 0,
    bar: 0,
    t0: c.currentTime + 0.15,
    last: {},
    nodes: []
  };
  if (song.wind) {
    const s = c.createBufferSource();
    s.buffer = SND.noise;
    s.loop = true;
    const f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = "bandpass";
    f.frequency.value = 520;
    f.Q.value = 0.9;
    g.gain.value = song.wind;
    const l = c.createOscillator(),
      lg = c.createGain();
    l.frequency.value = 0.07;
    lg.gain.value = 260;
    l.connect(lg);
    lg.connect(f.frequency);
    s.connect(f);
    f.connect(g);
    g.connect(bus);
    s.start();
    l.start();
    X.nodes.push(s, l);
  }
  return X;
}
// a scale degree (1 = the key's root; 8 its octave; # or b to alter) as a MIDI note
function deg(song, d) {
  const sc = SC[song.sc],
    i = d - 1;
  return song.key + sc[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
}
export function note(song, tok) {
  const m = /^([#b]?)(\d+)$/.exec(tok);
  if (!m) return null;
  return deg(song, +m[2]) + (m[1] === "#" ? 1 : m[1] === "b" ? -1 : 0);
}
// a chord on a degree: its triad, M or m forcing the third, s a suspended second, 7 a seventh, ^ an added ninth
export function chord(song, tok) {
  const m = /^(\d+)([Mms7^]*)$/.exec(tok) || [0, "1", ""],
    d = +m[1],
    f = m[2],
    r = deg(song, d);
  let t = f.includes("s") ? deg(song, d + 1) : deg(song, d + 2);
  if (f.includes("M")) t = r + 4;
  if (f.includes("m")) t = r + 3;
  const n = [r, t, deg(song, d + 4)];
  if (f.includes("7")) n.push(deg(song, d + 6));
  if (f.includes("^")) n.push(deg(song, d + 8));
  return n;
}
// a part's setting for this section and level: "name" always; "a/b/c" by level; "name|2" only from that level; "x@preset"
export function part(v) {
  if (!v) return null;
  if (v === 1) return { v: 1 };
  let [x, min] = String(v).split("|");
  if (min && level < +min) return null;
  if (x.includes("/")) {
    const o = x.split("/");
    x = o[Math.min(level, o.length - 1)];
  }
  const [name, pr] = x.split("@");
  return { v: name, pr };
}
function wav(n) {
  const k = n || 3,
    cv = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = i / 128 - 1;
    cv[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return cv;
}
// one note of an instrument
export function voice(X, pr, m, at, len, vel = 1) {
  const c = ctxOf(),
    p = PR[pr];
  if (!p) return;
  const sendE = p.echo,
    sendV = p.verb,
    dest = p.duck && X.song.pump ? X.duck : X.bus,
    f0 = hz(m);
  if (p.fm) {
    const car = c.createOscillator(),
      mod = c.createOscillator(),
      mg = c.createGain(),
      g = c.createGain();
    car.frequency.value = f0;
    mod.frequency.value = f0 * p.fm;
    mg.gain.setValueAtTime(f0 * p.idx, at);
    mg.gain.exponentialRampToValueAtTime(f0 * p.idx * 0.04 + 1, at + p.mdec);
    mod.connect(mg);
    mg.connect(car.frequency);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(p.vol * vel, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + p.dec);
    car.connect(g);
    g.connect(dest);
    if (sendE) send(c, g, X.echoIn, sendE);
    if (sendV) send(c, g, X.verbIn, sendV);
    car.start(at);
    mod.start(at);
    car.stop(at + p.dec + 0.05);
    mod.stop(at + p.dec + 0.05);
    return;
  }
  const fl = c.createBiquadFilter();
  fl.type = "lowpass";
  fl.Q.value = p.q || 0.7;
  if (p.fenv) {
    fl.frequency.setValueAtTime(p.cut + p.fenv, at);
    fl.frequency.exponentialRampToValueAtTime(p.cut, at + p.fdec);
  } else if (p.fslow) {
    fl.frequency.setValueAtTime(p.cut * 0.45, at);
    fl.frequency.linearRampToValueAtTime(p.cut, at + Math.max(0.3, len * 0.6));
  } else fl.frequency.value = p.cut;
  let head = fl;
  if (p.hp) {
    const h = c.createBiquadFilter();
    h.type = "highpass";
    h.frequency.value = p.hp;
    h.connect(fl);
    head = h;
  }
  const g = c.createGain(),
    pk = p.vol * vel * R(0.92, 1.04),
    end = at + len,
    t1 = at + p.a;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(pk, t1);
  if (!p.s) {
    g.gain.exponentialRampToValueAtTime(0.0001, t1 + p.d);
  } else {
    const t2 = Math.min(t1 + p.d, Math.max(t1 + 0.01, end));
    g.gain.linearRampToValueAtTime(pk * p.s, t2);
    g.gain.setValueAtTime(pk * p.s, Math.max(t2, end));
    g.gain.linearRampToValueAtTime(0, Math.max(t2, end) + p.r);
  }
  let tail = fl;
  if (p.drive) {
    const ws = c.createWaveShaper();
    ws.curve = wav(p.drive);
    fl.connect(ws);
    tail = ws;
  }
  tail.connect(g);
  g.connect(dest);
  if (sendE) send(c, g, X.echoIn, sendE);
  if (sendV) send(c, g, X.verbIn, sendV);
  const stop = (p.s ? Math.max(end, t1) + p.r : t1 + p.d) + 0.1;
  let lg = null;
  if (p.vib) {
    const l = c.createOscillator();
    lg = c.createGain();
    l.frequency.value = p.vib[0];
    lg.gain.setValueAtTime(0, at);
    lg.gain.linearRampToValueAtTime(p.vib[1], at + Math.min(0.5, len * 0.6));
    l.connect(lg);
    l.start(at);
    l.stop(stop);
  }
  const from = p.glide && X.last[pr] && Math.abs(X.last[pr] - f0) < f0 * 0.7 ? X.last[pr] : null;
  X.last[pr] = f0;
  p.w.forEach((w, i) => {
    const o = c.createOscillator();
    o.type = w;
    o.detune.value = p.det[i] || 0;
    if (from) {
      o.frequency.setValueAtTime(from, at);
      o.frequency.exponentialRampToValueAtTime(f0, at + p.glide);
    } else o.frequency.setValueAtTime(f0, at);
    if (lg) lg.connect(o.detune);
    o.connect(head);
    o.start(at);
    o.stop(stop);
  });
  if (p.breath) noise(X, at, { f: f0 * 2, q: 1.5, vol: p.vol * p.breath, dec: 0.12, to: dest });
}
export function send(c, from, to, amt) {
  const s = c.createGain();
  s.gain.value = amt;
  from.connect(s);
  s.connect(to);
}
export function noise(X, at, { f, q = 1, type = "bandpass", vol, dec, to, sweep }) {
  const c = ctxOf(),
    s = c.createBufferSource(),
    b = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = SND.noise;
  b.type = type;
  b.Q.value = q;
  if (sweep) {
    b.frequency.setValueAtTime(f, at);
    b.frequency.exponentialRampToValueAtTime(sweep, at + dec);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + dec * 0.95);
    g.gain.linearRampToValueAtTime(0, at + dec);
  } else {
    b.frequency.value = f;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dec);
  }
  s.connect(b);
  b.connect(g);
  g.connect(to || X.drum);
  s.start(at, Math.random() * 1.5);
  s.stop(at + dec + 0.05);
  return g;
}
export function tonal(X, at, f0, f1, dec, vol, to) {
  const c = ctxOf(),
    o = c.createOscillator(),
    g = c.createGain();
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(f1, at + dec * 0.4);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dec);
  o.connect(g);
  g.connect(to || X.drum);
  o.start(at);
  o.stop(at + dec + 0.05);
  return g;
}
export function hit(X, k, at, acc) {
  const c = ctxOf(),
    v = acc === "X" ? 1.15 : acc === "o" ? 0.45 : 1;
  if (k === "k") {
    tonal(X, at, 150, 44, 0.34, 0.55 * v);
    noise(X, at, { f: 3000, type: "highpass", vol: 0.05 * v, dec: 0.012 });
    if (X.song.pump) {
      X.duck.gain.setValueAtTime(0.3, at);
      X.duck.gain.setTargetAtTime(1, at + 0.03, 0.09);
    }
  } else if (k === "s") {
    tonal(X, at, 200, 150, 0.12, 0.12 * v);
    const g = noise(X, at, { f: 1900, q: 0.7, vol: 0.16 * v, dec: 0.2 });
    send(c, g, X.verbIn, 0.35);
  } else if (k === "c") {
    for (let i = 0; i < 3; i++) {
      const g = noise(X, at + i * 0.011, { f: 1300, q: 1, vol: 0.13 * v, dec: i === 2 ? 0.18 : 0.02 });
      if (i === 2) send(c, g, X.verbIn, 0.4);
    }
  } else if (k === "h") noise(X, at, { f: 8200, type: "highpass", q: 0.7, vol: 0.035 * v, dec: 0.035 });
  else if (k === "o") noise(X, at, { f: 7500, type: "highpass", q: 0.7, vol: 0.03 * v, dec: 0.2 });
  else if (k === "t") {
    tonal(X, at, R(130, 150), 78, 0.3, 0.32 * v);
    noise(X, at, { f: 700, vol: 0.04 * v, dec: 0.06 });
  } else if (k === "r") {
    const g = tonal(X, at, R(800, 860), 790, 0.06, 0.09 * v);
    send(c, g, X.verbIn, 0.3);
  } else if (k === "sh") noise(X, at, { f: 6200, q: 0.8, vol: 0.03 * v, dec: 0.07 });
}
export function fx(X, kind, at, bar) {
  const c = ctxOf();
  if (kind === "crash") {
    const g = noise(X, at, { f: 4500, type: "highpass", q: 0.5, vol: 0.05, dec: 2.2 });
    send(c, g, X.verbIn, 0.5);
    tonal(X, at, 70, 34, 1.1, 0.22);
  }
  if (kind === "rise") {
    const g = noise(X, at, { f: 350, q: 1.4, vol: 0.07, dec: bar, sweep: 7500 });
    send(c, g, X.verbIn, 0.6);
  }
}
