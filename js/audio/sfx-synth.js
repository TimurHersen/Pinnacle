/* ---------- the first sounds, synthesised on the fly: now only a stand-in ----------
   Pinnacle's effects are rendered sound files (assets/sfx, made by art/sfx/build.py, played by sfx.js). Until a
   sound's file has loaded (the first seconds after the first tap, or on a connection that fails to fetch it), sfx.js
   plays this synthesised version of it instead, so nothing is ever silent. c: the audio context, out: the effects
   bus, noise: a buffer of white noise. */
export function synthSfx(kind, c, out, noise) {
  const now = c.currentTime;
  const osc = (type, f, f2, v, a, d, at = 0) => {
    const o = c.createOscillator(),
      gn = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, now + at);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + at + a + d);
    gn.gain.setValueAtTime(0, now + at);
    gn.gain.linearRampToValueAtTime(v, now + at + a);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + at + a + d);
    o.connect(gn);
    gn.connect(out);
    o.start(now + at);
    o.stop(now + at + a + d + 0.05);
  };
  const hiss = (f, q, v, d, at = 0) => {
    const s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      gn = c.createGain();
    s.buffer = noise;
    b.type = "bandpass";
    b.frequency.value = f;
    b.Q.value = q;
    gn.gain.setValueAtTime(v, now + at);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + at + d);
    s.connect(b);
    b.connect(gn);
    gn.connect(out);
    s.start(now + at, Math.random());
    s.stop(now + at + d + 0.05);
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  // (a hiss whose band sweeps from f to f2: a scrape, a whoosh)
  const sweep = (f, f2, q, v, d, at = 0) => {
    const s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      gn = c.createGain();
    s.buffer = noise;
    b.type = "bandpass";
    b.Q.value = q;
    b.frequency.setValueAtTime(f, now + at);
    b.frequency.exponentialRampToValueAtTime(f2, now + at + d);
    gn.gain.setValueAtTime(0, now + at);
    gn.gain.linearRampToValueAtTime(v, now + at + d * 0.25);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + at + d);
    s.connect(b);
    b.connect(gn);
    gn.connect(out);
    s.start(now + at, Math.random());
    s.stop(now + at + d + 0.05);
  };
  if (kind === "grab") {
    hiss(1600, 1.5, 0.2, 0.05);
    osc("sine", 170 + Math.random() * 50, 110, 0.1, 0.003, 0.08);
  }
  // a footstep: on grass and grit, a soft low thump and a short scuff, a little different every time
  else if (kind === "step") {
    hiss(rnd(500, 800), 0.9, 0.05, 0.05);
    osc("sine", rnd(80, 105), 55, 0.06, 0.004, 0.05);
  }
  // a boot finding the rock on the wall
  else if (kind === "scuff") hiss(rnd(1500, 2200), 1.4, 0.035, 0.05);
  // pulling over a ledge's lip: an effort breath, a scrape of boots and clothes over rock, a knee down
  else if (kind === "mantle") {
    sweep(700, 380, 0.9, 0.06, 0.22);
    sweep(1800, 900, 1.2, 0.07, 0.32, 0.18);
    osc("sine", 110, 70, 0.08, 0.004, 0.09, 0.42);
    hiss(600, 1, 0.05, 0.06, 0.42);
  }
  // a hook clipped into the wall: the gate of a carabiner snapping shut on metal, twice
  else if (kind === "clip") {
    osc("square", 2600, 2300, 0.025, 0.001, 0.03);
    hiss(5200, 4, 0.07, 0.03);
    osc("triangle", 3300, 3100, 0.05, 0.001, 0.09, 0.06);
    hiss(6400, 5, 0.05, 0.04, 0.06);
  }
  // the rope catching a fall: a deep twang and the thud of the harness taking the weight
  else if (kind === "catch") {
    osc("sawtooth", 98, 82, 0.06, 0.004, 0.4);
    osc("triangle", 196, 160, 0.1, 0.004, 0.35);
    osc("sine", 90, 50, 0.16, 0.004, 0.14);
    hiss(900, 1, 0.07, 0.08);
  }
  // air rushing past in a fall
  else if (kind === "woosh") sweep(500, 1600, 0.6, 0.11, 0.55);
  // tent work: a mallet on a peg, and the door's zip
  else if (kind === "hammer") {
    osc("sine", rnd(330, 380), 200, 0.1, 0.002, 0.05);
    hiss(2600, 2, 0.07, 0.03);
  } else if (kind === "zip") for (let i = 0; i < 7; i++) hiss(2600 + i * 260, 2.5, 0.035, 0.025, i * 0.032);
  // an answer locked in: two soft wooden knocks
  else if (kind === "lock") {
    osc("triangle", 540, 480, 0.09, 0.002, 0.07);
    osc("triangle", 810, 760, 0.08, 0.002, 0.11, 0.07);
  } else if (kind === "chalk") hiss(3200, 0.8, 0.05, 0.18);
  else if (kind === "hup") {
    osc("square", 330, 560, 0.045, 0.01, 0.13);
    hiss(900, 1, 0.06, 0.1);
  }
  // the rope coming tight: a short low creak of a loaded rope through a carabiner
  else if (kind === "creak") {
    sweep(260, 180, 6, 0.05, 0.22);
    osc("triangle", 118, 96, 0.035, 0.01, 0.2);
  } else if (kind === "whistle") osc("sine", 1150, 240, 0.08, 0.02, 0.75);
  else if (kind === "boing") {
    osc("triangle", 190, 85, 0.26, 0.005, 0.5);
    osc("sine", 380, 170, 0.07, 0.005, 0.32);
  } else if (kind === "thud") {
    osc("sine", 130, 60, 0.22, 0.005, 0.18);
    hiss(500, 1, 0.1, 0.08);
  } else if (kind === "crackle") hiss(2200 + Math.random() * 1800, 4, 0.04 + Math.random() * 0.05, 0.03);
  else if (kind === "pop") osc("sine", 520, 940, 0.06, 0.005, 0.1);
  else if (kind === "dot") osc("triangle", 1046, 0, 0.05, 0.002, 0.08);
  else if (kind === "tick")
    osc("square", 880, 0, 0.03, 0.002, 0.05); // a count before the clock starts, and its last seconds
  // the result: two bright notes up for a right answer, a low slide down for a wrong one
  else if (kind === "right") {
    osc("triangle", 660, 0, 0.1, 0.005, 0.12);
    osc("triangle", 990, 0, 0.1, 0.005, 0.22, 0.1);
    osc("sine", 1320, 0, 0.04, 0.005, 0.3, 0.1);
  } else if (kind === "wrong") {
    osc("sawtooth", 220, 130, 0.06, 0.01, 0.3);
    osc("triangle", 165, 98, 0.12, 0.01, 0.38, 0.04);
  } else if (kind === "tug") {
    osc("triangle", 260, 170, 0.13, 0.004, 0.14);
    hiss(1300, 2, 0.07, 0.06);
  } // a message arrives on the rope radio
  else if (kind === "restock") {
    [660, 880, 1100].forEach((f, i) => osc("triangle", f, 0, 0.08, 0.005, 0.12, i * 0.07));
    hiss(4200, 3, 0.06, 0.12, 0.05);
  } else if (kind === "fanfare" || kind === "summit") {
    const n = kind === "summit" ? [523, 659, 784, 1047, 880, 1047, 1319] : [392, 494, 587, 784];
    n.forEach((f, i) => {
      osc("square", f, 0, 0.045, 0.01, 0.15, i * 0.11);
      osc("triangle", f / 2, 0, 0.09, 0.01, 0.2, i * 0.11);
    });
    osc("triangle", n[n.length - 1] / 4, 0, 0.12, 0.02, 0.6, n.length * 0.11);
  }
}
