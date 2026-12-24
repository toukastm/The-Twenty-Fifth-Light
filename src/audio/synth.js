/* The sound factory: every sample in the town is computed here, once, from arithmetic. No game knowledge.
   Tonal instruments are drawn by an OfflineAudioContext, which works on its own thread; noises, strings and footsteps are
   plain loops, a few milliseconds each, handed out one job per idle slice (see brew). Playing a note is then one buffer
   source and one gain instead of a dozen oscillators, so forty voices ring for the price of five. */

/* own generator: the town's seeded one must not notice that sound exists */
export function seeded(a) {
  a = (a * 2654435761) | 1;
  return () => {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    return (a >>> 0) / 4294967296;
  };
}
const TAU = Math.PI * 2;
const OAC = () => window.OfflineAudioContext || window.webkitOfflineAudioContext;
export const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

/* finished samples. BANK: pitched, nearest note wins. TAKE: several takes of one noise. LOOP: seamless beds */
export const BANK = {},
  TAKE = {},
  LOOP = {};

let maker = null; // a one-sample context, only because old browsers have no AudioBuffer constructor
export function toBuffer(chans, rate) {
  maker ||= new (OAC())(1, 1, 44100);
  const b = maker.createBuffer(chans.length, chans[0].length, rate);
  chans.forEach((c, i) => b.getChannelData(i).set(c));
  return b;
}
function peak(chans, want) {
  let p = 1e-9;
  for (const c of chans) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i]));
  const k = want / p;
  for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= k;
  return chans;
}
/* instruments are matched by loudness, not by peak, or the bright ones would shout */
function level(chans, want, from, to) {
  let s = 0,
    n = 0;
  for (const c of chans)
    for (let i = from; i < Math.min(to, c.length); i++) {
      s += c[i] * c[i];
      n++;
    }
  const k = want / Math.sqrt(s / Math.max(1, n) + 1e-12);
  for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= k;
  return chans;
}
/* fold the last x samples over the first ones: equal power for noise, equal gain for tones */
function seam(chans, x, tonal) {
  return chans.map(c => {
    const n = c.length - x,
      o = c.slice(0, n);
    for (let i = 0; i < x; i++) {
      const u = i / x,
        a = tonal ? u : Math.sin((u * Math.PI) / 2),
        b = tonal ? 1 - u : Math.cos((u * Math.PI) / 2);
      o[i] = c[i] * a + c[n + i] * b;
    }
    return o;
  });
}
const fades = (d, a, z) => {
  for (let i = 0; i < a; i++) d[i] *= i / a;
  for (let i = 0; i < z; i++) d[d.length - 1 - i] *= i / z;
  return d;
};

/* ---------- small filters for the plain loops ---------- */
const pole = (hz, rate) => 1 - Math.exp((-TAU * hz) / rate);
function band(d, rate, hz, q) {
  const w = (TAU * hz) / rate,
    al = Math.sin(w) / (2 * q),
    a0 = 1 + al,
    b0 = al / a0,
    a1 = (-2 * Math.cos(w)) / a0,
    a2 = (1 - al) / a0,
    o = new Float32Array(d.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < d.length; i++) {
    const y = b0 * (d[i] - x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = d[i];
    y2 = y1;
    y1 = y;
    o[i] = y;
  }
  return o;
}
/* add one decaying partial: most small knocks in this file are three or four of these */
function mode(d, rate, at, hz, amp, t60, ph = 0) {
  const n0 = Math.floor(at * rate),
    n = Math.min(d.length - n0, Math.floor(t60 * rate)),
    k = Math.pow(0.001, 1 / (t60 * rate)),
    w = (TAU * hz) / rate;
  let e = amp;
  for (let i = 0; i < n; i++) {
    d[n0 + i] += Math.sin(w * i + ph) * e * Math.min(1, i / 24);
    e *= k;
  }
}
function burst(d, rate, at, len, amp, lo, hi, rng) {
  const n0 = Math.floor(at * rate),
    n = Math.min(d.length - n0, Math.floor(len * rate)),
    a = pole(hi, rate),
    b = pole(lo, rate);
  let l = 0,
    h = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    l += a * (rng() * 2 - 1 - l);
    h += b * (l - h);
    d[n0 + i] += (l - h) * amp * (1 - u) * (1 - u) * Math.min(1, i / 12);
  }
}

/* ---------- plucked harp: Karplus-Strong with a fractional delay, so the top octave is in tune ---------- */
export function harp(hz, rate = 24000) {
  const t60 = Math.min(4.2, 1.1 + 620 / (hz + 70)),
    len = Math.floor(rate * Math.min(3.6, t60 * 0.9 + 0.3)),
    period = rate / hz - 0.5, // the averaging filter below is itself half a sample long
    N = Math.max(2, Math.floor(period)),
    fr = period - N,
    ap = (1 - fr) / (1 + fr),
    q = new Float32Array(N),
    d = new Float32Array(len),
    rng = seeded(Math.round(hz * 7) + 3),
    rho = Math.pow(0.001, 1 / (hz * t60)),
    soft = pole(1500 + hz * 3.2, rate); // the pad of a finger, not a plectrum
  let lp = 0;
  for (let i = 0; i < N; i++) q[i] = lp += soft * (rng() * 2 - 1 - lp);
  /* plucked a fifth of the way along: the fifth partial and its family are missing */
  const cut = Math.max(1, Math.round(N / 5)),
    e = q.slice();
  let mean = 0;
  for (let i = 0; i < N; i++) mean += q[i] = e[i] - 0.85 * e[(i + N - cut) % N];
  mean /= N;
  for (let i = 0; i < N; i++) q[i] -= mean;
  let ix = 0,
    last = 0,
    ax = 0,
    ay = 0;
  for (let i = 0; i < len; i++) {
    const x = q[ix],
      f = rho * 0.5 * (x + last);
    last = x;
    ay = ap * (f - ay) + ax;
    ax = f;
    q[ix] = ay;
    d[i] = x;
    ix = (ix + 1) % N;
  }
  /* the soundboard: a little warmth at 190 Hz */
  const w = band(d, rate, 190, 0.8);
  for (let i = 0; i < len; i++) d[i] += w[i] * 0.55;
  return fades(d, Math.floor(rate * 0.0012), Math.floor(rate * 0.25));
}

/* ---------- foley ---------- */
/* snow is thousands of grains giving way: heel, then toe. Cold snow also squeaks */
function crunch(rate, rng, { grains, lo, hi, len = 0.26, thud = 0, squeak = 0 }) {
  const d = new Float32Array(Math.floor(rate * len));
  for (let i = 0; i < grains; i++) {
    const toe = rng() < 0.42,
      u = Math.pow(rng(), 1.4),
      at = toe ? 0.1 + u * 0.1 : 0.004 + u * 0.075,
      hz = lo * Math.pow(hi / lo, rng());
    mode(d, rate, at, hz, Math.pow(rng(), 2.6) * (toe ? 0.7 : 1), 0.003 + rng() * 0.009, rng() * TAU);
  }
  burst(d, rate, 0.002, 0.085, 0.55, lo * 0.7, hi * 0.6, rng);
  burst(d, rate, 0.105, 0.09, 0.36, lo, hi * 0.8, rng);
  if (thud) {
    mode(d, rate, 0.002, 92, thud, 0.07);
    mode(d, rate, 0.1, 118, thud * 0.4, 0.05);
  }
  if (squeak)
    for (let k = 0; k < 3; k++)
      mode(d, rate, 0.02 + rng() * 0.05, 700 + rng() * 620, squeak * rng(), 0.05, rng() * TAU);
  return fades(d, 20, 400);
}
function knock(rate, rng, { modes, len = 0.2, click = 0, clickHz = 3000, grit = 0, heel = 0.085 }) {
  const d = new Float32Array(Math.floor(rate * len));
  for (const [at, k] of [
    [0.001, 1],
    [heel * (0.9 + rng() * 0.25), 0.5]
  ]) {
    for (const [hz, a, t] of modes) mode(d, rate, at, hz * (0.95 + rng() * 0.1), a * k * (0.75 + rng() * 0.5), t);
    if (click) burst(d, rate, at, 0.006, click * k, clickHz * 0.4, clickHz * 1.8, rng);
  }
  for (let i = 0; i < grit; i++)
    mode(d, rate, rng() * 0.12, 1900 + rng() * 3600, rng() * rng() * 0.22, 0.004, rng() * TAU);
  return fades(d, 12, 300);
}
const SHOE = 32000;
const FOLEY = {
  fresh: r => crunch(SHOE, r, { grains: 240, lo: 1000, hi: 6800, squeak: 0.5, thud: 0.16, len: 0.3 }),
  packed: r => crunch(SHOE, r, { grains: 110, lo: 800, hi: 5200, squeak: 0.25, thud: 0.4, len: 0.24 }),
  cobble: r =>
    knock(SHOE, r, {
      modes: [
        [138, 0.36, 0.05],
        [410, 0.5, 0.035],
        [960, 0.32, 0.022],
        [2050, 0.18, 0.014]
      ],
      click: 0.6,
      grit: 26
    }),
  stone: r =>
    knock(SHOE, r, {
      modes: [
        [122, 0.34, 0.05],
        [380, 0.45, 0.045],
        [1180, 0.36, 0.03],
        [2600, 0.22, 0.018]
      ],
      click: 0.7,
      clickHz: 3800,
      grit: 5
    }),
  wood: r =>
    knock(SHOE, r, {
      modes: [
        [96, 0.6, 0.11],
        [182, 0.8, 0.09],
        [334, 0.42, 0.06],
        [610, 0.2, 0.04]
      ],
      click: 0.25,
      clickHz: 1700,
      grit: 0,
      len: 0.24
    }),
  ice: r =>
    knock(SHOE, r, {
      modes: [
        [236, 0.5, 0.12],
        [702, 0.26, 0.09],
        [2900, 0.3, 0.03],
        [4700, 0.18, 0.02]
      ],
      click: 0.5,
      clickHz: 5200,
      grit: 18,
      len: 0.26
    }),
  glide: r => {
    const d = new Float32Array(Math.floor(SHOE * 0.46));
    for (let i = 0; i < d.length; i++) {
      const u = i / d.length;
      d[i] =
        (r() * 2 - 1) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.6)), 1.6) * (0.8 + 0.2 * Math.sin(i * 0.02 + 3 * u));
    }
    const a = band(d, SHOE, 3600 + r() * 900, 1.3),
      b = band(d, SHOE, 1500 + r() * 300, 2.2);
    for (let i = 0; i < d.length; i++) a[i] += b[i] * 0.5;
    return fades(a, 200, 900);
  },
  cloth: r => {
    const d = new Float32Array(Math.floor(SHOE * 0.2));
    for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * Math.pow(Math.sin((Math.PI * i) / d.length), 2.2);
    const a = band(d, SHOE, 1500 + r() * 900, 0.7);
    return fades(a, 100, 600);
  },
  paper: r => {
    const d = new Float32Array(Math.floor(SHOE * 0.62));
    let e = 0,
      n = 0;
    for (let i = 0; i < d.length; i++) {
      if (--n < 0) {
        n = 60 + r() * 900;
        e = Math.max(e, Math.pow(r(), 2.4));
      }
      e *= 0.9986;
      d[i] = (r() * 2 - 1) * e * Math.sin((Math.PI * i) / d.length);
    }
    const a = band(d, SHOE, 3100, 0.55),
      b = band(d, SHOE, 6400, 0.9);
    for (let i = 0; i < d.length; i++) a[i] += b[i] * 0.6;
    return fades(a, 80, 800);
  },
  tick: r => {
    const d = new Float32Array(Math.floor(SHOE * 0.09));
    burst(d, SHOE, 0, 0.003, 0.8, 1500, 7000, r);
    mode(d, SHOE, 0, 2350 * (0.97 + r() * 0.06), 0.55, 0.02);
    mode(d, SHOE, 0, 3900, 0.3, 0.012);
    mode(d, SHOE, 0.001, 410, 0.42, 0.05);
    mode(d, SHOE, 0.001, 168, 0.3, 0.06);
    return fades(d, 4, 200);
  },
  latch: r => {
    const d = new Float32Array(Math.floor(SHOE * 0.3));
    for (const [at, k] of [
      [0.002, 0.6],
      [0.07, 1]
    ]) {
      burst(d, SHOE, at, 0.006, 0.8 * k, 900, 5200, r);
      mode(d, SHOE, at, 1240, 0.3 * k, 0.05);
      mode(d, SHOE, at, 2710, 0.2 * k, 0.03);
      mode(d, SHOE, at, 210, 0.45 * k, 0.08);
    }
    return fades(d, 8, 500);
  },
  thud: r => {
    const d = new Float32Array(Math.floor(SHOE * 0.42));
    mode(d, SHOE, 0.002, 74, 1, 0.2);
    mode(d, SHOE, 0.002, 131, 0.6, 0.15);
    mode(d, SHOE, 0.002, 268, 0.25, 0.1);
    burst(d, SHOE, 0.001, 0.05, 0.7, 120, 1500, r);
    burst(d, SHOE, 0.055, 0.008, 0.4, 900, 4200, r);
    return fades(d, 8, 900);
  },
  /* stick and slip: a hinge is a very slow violin */
  hinge: r => {
    const d = new Float32Array(Math.floor(SHOE * 0.7)),
      p = new Float32Array(d.length);
    let ph = 0;
    const f0 = 66 + r() * 34;
    for (let i = 0; i < d.length; i++) {
      const u = i / d.length,
        f = f0 * (1 + 0.8 * Math.sin(u * 2.4) + 0.12 * Math.sin(u * 31));
      ph += f / SHOE;
      if (ph > 1) {
        ph -= 1;
        p[i] = (0.5 + r() * 0.6) * Math.pow(Math.sin(Math.PI * u), 1.3);
      }
    }
    for (const [hz, q, a] of [
      [540, 9, 1],
      [1130, 12, 0.7],
      [2240, 14, 0.35]
    ]) {
      const b = band(p, SHOE, hz, q);
      for (let i = 0; i < d.length; i++) d[i] += b[i] * a;
    }
    return fades(d, 100, 1200);
  },
  /* an iron bracket in the wind */
  creak: r => {
    const n = Math.floor(SHOE * (0.55 + r() * 0.35)),
      d = new Float32Array(n),
      f0 = 640 + r() * 380,
      up = r() < 0.5 ? 1 : -1;
    let ph = 0,
      j = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      j += 0.002 * (r() * 2 - 1 - j);
      ph += (f0 * (1 + up * 0.16 * Math.sin(u * 3) + j * 1.4)) / SHOE;
      const e = Math.pow(Math.sin(Math.PI * u), 1.7) * (0.7 + 0.3 * Math.sin(u * 70));
      d[i] = (Math.sin(TAU * ph) + 0.45 * Math.sin(TAU * ph * 2.02) + 0.2 * Math.sin(TAU * ph * 3.1)) * e;
    }
    return fades(d, 60, 600);
  },
  /* a crack runs through pond ice: high frequencies outrun the low ones, so it arrives as a falling chirp */
  ping: r => {
    const n = Math.floor(SHOE * 0.9),
      d = new Float32Array(n),
      top = 3400 + r() * 1800,
      low = 150 + r() * 120;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SHOE;
      ph += (low + (top - low) * Math.exp(-t * 34)) / SHOE;
      d[i] = Math.sin(TAU * ph) * Math.exp(-t * 7.5) * Math.min(1, t * 900);
    }
    for (let k = 0; k < 5; k++) mode(d, SHOE, 0.03 + r() * 0.3, 900 + r() * 2400, 0.09 * r(), 0.12);
    return fades(d, 6, 2000);
  },
  /* a tawny owl's phrase: one long, a pause, then the wavering answer */
  owl: r => {
    const d = new Float32Array(Math.floor(SHOE * 3.4)),
      base = 345 + r() * 40;
    for (const [at, len, f, v] of [
      [0.05, 0.75, 1, 0],
      [1.6, 0.13, 0.96, 0],
      [1.86, 0.13, 0.98, 0],
      [2.12, 1.05, 1.02, 1]
    ]) {
      const n0 = Math.floor(at * SHOE),
        n = Math.floor(len * SHOE);
      let ph = 0;
      for (let i = 0; i < n && n0 + i < d.length; i++) {
        const u = i / n,
          t = i / SHOE;
        ph += (base * f * (1 + 0.05 * Math.sin(Math.PI * u) - 0.05 * u + v * 0.018 * Math.sin(TAU * 11 * t))) / SHOE;
        const e =
          Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 1.2) * (1 - v * 0.35 * (0.5 + 0.5 * Math.sin(TAU * 11 * t)));
        d[n0 + i] =
          (Math.sin(TAU * ph) + 0.16 * Math.sin(2 * TAU * ph) + 0.05 * Math.sin(3 * TAU * ph) + 0.03 * (r() - 0.5)) * e;
      }
    }
    return fades(d, 60, 800);
  }
};
const TAKES = {
  fresh: 6,
  packed: 6,
  cobble: 5,
  stone: 5,
  wood: 5,
  ice: 4,
  glide: 3,
  cloth: 4,
  paper: 3,
  tick: 4,
  latch: 1,
  thud: 2,
  hinge: 2,
  creak: 4,
  ping: 4,
  owl: 2
};

/* ---------- fireworks ---------- */
function boomTake(k) {
  const rate = 32000,
    r = seeded(900 + k),
    n = Math.floor(rate * 2.6),
    d = new Float32Array(n),
    f0 = 84 + r() * 26;
  let ph = 0,
    lp = 0,
    lp2 = 0,
    hp = 0;
  const roll = 1.7 + r() * 0.8;
  for (let i = 0; i < n; i++) {
    const t = i / rate,
      w = r() * 2 - 1;
    ph += (33 + (f0 - 33) * Math.exp(-t * 9)) / rate;
    const cut = pole(170 + 2300 * Math.exp(-t * 5.2), rate);
    lp += cut * (w - lp);
    lp2 += cut * (lp - lp2);
    hp += 0.35 * (w - hp);
    d[i] =
      Math.sin(TAU * ph) * Math.exp(-t * 6.4) * 0.8 * Math.min(1, t * 380) +
      lp2 * (1.9 * Math.exp(-t * 3.3) + 0.75 * Math.exp(-t * roll) * (0.75 + 0.25 * Math.sin(t * 17 + k))) +
      (w - hp) * 1.7 * Math.exp(-t * 48);
  }
  return fades(d, 10, 6000);
}
function crackleTake(k) {
  const rate = 32000,
    r = seeded(400 + k),
    d = new Float32Array(Math.floor(rate * 1.9));
  for (let i = 0; i < 95; i++) {
    const at = 0.02 + Math.pow(r(), 0.8) * 1.75;
    burst(d, rate, at, 0.004 + r() * 0.018, Math.pow(r(), 1.8) * (1.1 - at * 0.45), 1700, 9000, r);
  }
  return fades(d, 10, 2000);
}
function whistleTake(k) {
  const rate = 32000,
    r = seeded(500 + k),
    n = Math.floor(rate * 1.5),
    d = new Float32Array(n);
  let ph = 0,
    lp = 0;
  const a = 620 + r() * 260,
    b = 2000 + r() * 700,
    trill = 15 + r() * 8;
  for (let i = 0; i < n; i++) {
    const u = i / n,
      t = i / rate,
      e = Math.min(1, u * 7) * Math.pow(1 - u, 0.7);
    ph += (a * Math.pow(b / a, u) + 30 * Math.sin(TAU * trill * t)) / rate;
    lp += (0.05 + 0.2 * u) * (r() * 2 - 1 - lp);
    d[i] = Math.sin(TAU * ph) * 0.22 * e + lp * 1.6 * Math.exp(-t * 3.4) * Math.min(1, t * 60);
  }
  return fades(d, 40, 1200);
}

/* ---------- loops ---------- */
function windLoop() {
  const rate = 24000,
    n = rate * 13,
    out = [];
  for (let c = 0; c < 2; c++) {
    const r = seeded(71 + c),
      d = new Float32Array(n);
    let a = 0,
      b = 0,
      g = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      a += 0.055 * (w - a);
      b += 0.16 * (w - b);
      g += 0.02 * (a - g); // nothing below 75 Hz: it would only be a rumble
      d[i] = (a - g) * 3 + b * 0.6 + w * 0.05;
    }
    out.push(d);
  }
  return [level(seam(out, rate * 1.5), 0.2, 0, n), rate];
}
/* falling snow is not silence: it is the softest hiss, with here and there a flake on a collar */
function hushLoop() {
  const rate = 32000,
    n = rate * 9,
    out = [];
  for (let c = 0; c < 2; c++) {
    const r = seeded(131 + c),
      d = new Float32Array(n);
    let a = 0,
      s = 0.5;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      a += 0.42 * (w - a);
      s += 0.00012 * (r() - s);
      d[i] = (w - a) * 0.12 * (0.7 + 40 * Math.abs(s - 0.5));
    }
    const b = band(d, rate, 5200, 0.6);
    for (let i = 0; i < 240; i++) mode(b, rate, r() * 8.8, 3000 + r() * 6000, 0.02 * r() * r(), 0.003, r() * TAU);
    out.push(b);
  }
  return [level(seam(out, rate), 0.06, 0, n), rate];
}
function fireLoop() {
  const rate = 24000,
    n = rate * 10,
    r = seeded(211),
    d = new Float32Array(n);
  let a = 0,
    b = 0,
    f = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    a += 0.08 * (w - a);
    b += 0.025 * (a - b);
    f += 0.0009 * (r() * 2 - 1 - f);
    d[i] = (a - b) * (0.2 + 5 * Math.abs(f));
  }
  for (let i = 0; i < 150; i++) {
    const at = r() * 9.9,
      big = r() < 0.12;
    burst(d, rate, at, big ? 0.012 : 0.003 + r() * 0.004, (big ? 1.4 : 0.75) * Math.pow(r(), 1.3), 700, 7000, r);
    if (big) mode(d, rate, at, 240 + r() * 200, 0.25, 0.05);
  }
  return [level(seam([d], rate), 0.08, 0, n), rate];
}
/* harness bells at a trot: two beats strong, two beats light. The tail is folded over the start, so the loop has no seam */
function harnessLoop() {
  const rate = 32000,
    n = Math.floor(rate * 1.92),
    r = seeded(307),
    d = new Float32Array(n),
    tmp = new Float32Array(n * 2);
  for (let k = 0; k < 8; k++) {
    const at = k * 0.24 + (k % 2 ? 0.012 : 0) + r() * 0.012,
      v = [1, 0.35, 0.7, 0.3, 0.9, 0.4, 0.62, 0.45][k];
    for (let p = 0; p < 6; p++) {
      const f = 2350 + 330 * p + r() * 160,
        t = at + r() * 0.03;
      mode(tmp, rate, t, f, 0.3 * v * (0.4 + r()), 0.3, r() * TAU);
      mode(tmp, rate, t, f * 1.52, 0.18 * v * r(), 0.2, r() * TAU);
      mode(tmp, rate, t, f * 2.31, 0.1 * v * r(), 0.12, r() * TAU);
    }
    burst(tmp, rate, at, 0.012, 0.1 * v, 4000, 12000, r);
  }
  for (let i = 0; i < tmp.length; i++) d[i % n] += tmp[i];
  return [level([d], 0.09, 0, n), rate];
}
function runnerLoop() {
  const rate = 24000,
    n = rate * 4,
    r = seeded(331),
    d = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    s += 0.004 * (r() * 2 - 1 - s);
    d[i] = (r() * 2 - 1) * (0.6 + 8 * Math.abs(s));
  }
  const a = band(d, rate, 2100, 0.8),
    b = band(d, rate, 480, 0.9);
  for (let i = 0; i < n; i++) a[i] += b[i] * 0.8;
  for (let i = 0; i < 160; i++) mode(a, rate, r() * 3.9, 1200 + r() * 3600, 0.09 * r() * r(), 0.006, r() * TAU);
  return [level(seam([a], rate * 0.5), 0.09, 0, n), rate];
}
/* the little tram: motor hum, a gear's whine and snow under the wheels */
function tramLoop() {
  const rate = 22050,
    n = rate * 4,
    r = seeded(353),
    d = new Float32Array(n);
  let a = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    let v = 0;
    for (const [k, g] of [
      [1, 0.5],
      [2, 0.62],
      [3, 0.3],
      [4, 0.2],
      [6, 0.1],
      [8, 0.05]
    ])
      v += g * Math.sin(TAU * 55 * k * t + 0.25 * Math.sin(TAU * 0.5 * t * k));
    v += 0.045 * Math.sin(TAU * 418 * t + 0.8 * Math.sin(TAU * 6.25 * t));
    a += 0.14 * (r() * 2 - 1 - a);
    d[i] = v * (0.86 + 0.14 * Math.sin(TAU * 1.5 * t)) + a * 0.75;
  }
  for (let k = 0; k < 8; k++) mode(d, rate, k * 0.5 + (k % 2 ? 0.09 : 0), 190, 0.35, 0.06);
  return [level(seam([d], Math.floor(rate * 0.25)), 0.1, 0, n), rate];
}
/* a room at night: almost nothing, and low */
function roomLoop() {
  const rate = 12000,
    n = rate * 7,
    out = [];
  for (let c = 0; c < 2; c++) {
    const r = seeded(401 + c),
      d = new Float32Array(n);
    let a = 0,
      b = 0;
    for (let i = 0; i < n; i++) {
      a += 0.07 * (r() * 2 - 1 - a);
      b += 0.045 * (a - b);
      d[i] = a - b;
    }
    out.push(d);
  }
  return [level(seam(out, rate), 0.05, 0, n), rate];
}
const LOOPS = {
  wind: windLoop,
  hush: hushLoop,
  fire: fireLoop,
  harness: harnessLoop,
  runner: runnerLoop,
  tram: tramLoop,
  room: roomLoop
};

/* ---------- instruments drawn by the offline renderer ---------- */
const osc = (c, hz, type) => {
  const o = c.createOscillator();
  if (type) o.type = type;
  o.frequency.value = hz;
  return o;
};
const gain = (c, v = 1) => {
  const g = c.createGain();
  g.gain.value = v;
  return g;
};
const filt = (c, type, hz, q, db) => {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  if (q !== undefined) f.Q.value = q;
  if (db) f.gain.value = db;
  return f;
};
function partials(c, out, hz, t, list) {
  const top = Math.min(13000, c.sampleRate * 0.48);
  for (const [m, a, t60, beat] of list) {
    if (hz * m > top) continue;
    /* struck metal is never quite round, so each partial is a pair a fraction of a hertz apart. Unequal, or it would go
       silent at every beat */
    for (const [s, part] of beat
      ? [
          [-0.25, 0.8],
          [0.75, 0.2]
        ]
      : [[0, 1]]) {
      const o = osc(c, hz * m + s * (beat || 0)),
        g = gain(c, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a * part, t + 0.0025);
      g.gain.setTargetAtTime(0, t + 0.0025, t60 / 6.9);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + t60);
    }
  }
}
let white = null; // half a second of white noise for hammers and breath, shared by all offline drawings
function hiss(c, out, t, len, amp, type, hz, q = 0.7) {
  const s = c.createBufferSource(),
    g = gain(c, 0),
    f = filt(c, type, hz, q);
  s.buffer = white;
  s.loop = len > 0.5;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(amp, t + 0.001);
  g.gain.setTargetAtTime(0, t + 0.001, len / 5);
  s.connect(f).connect(g).connect(out);
  s.start(t, (hz * 0.00013) % 0.4);
  s.stop(t + len);
}
/* three or more formants on a bright source: the shape of an open mouth */
const AH = [
  [700, 5.5, 1],
  [1120, 7, 0.62],
  [2650, 8, 0.36],
  [3500, 8, 0.24]
];
const ladder = (lo, hi, step) => {
  const a = [];
  for (let m = lo; m <= hi; m += step) a.push(m);
  return a;
};
const INSTR = {
  /* steel plates over wooden boxes, struck with felt */
  cel: {
    notes: ladder(55, 96, 4),
    len: 3,
    rate: 24000,
    draw(c, hz, t, o) {
      const T = 2.9 * Math.pow(523 / hz, 0.42);
      partials(c, o, hz, t, [
        [1, 1, T, 0.5],
        [2.003, 0.13, T * 0.55],
        [3.96, 0.24, T * 0.36],
        [6.9, 0.05, T * 0.16],
        [9.7, 0.05, T * 0.07]
      ]);
      hiss(c, o, t, 0.02, 0.16, 'bandpass', 700 + hz * 0.4, 1.1);
    }
  },
  /* a comb of clamped steel teeth: the second partial sits 6.27 times above the first */
  box: {
    notes: ladder(48, 91, 4),
    len: 2.4,
    rate: 24000,
    draw(c, hz, t, o) {
      const T = 2.1 * Math.pow(523 / hz, 0.34);
      partials(c, o, hz, t, [
        [1, 1, T, 0.35],
        [2.001, 0.24, T * 0.6],
        [3.004, 0.1, T * 0.4],
        [6.27, 0.2, T * 0.17],
        [17.5, 0.05, 0.05]
      ]);
      hiss(c, o, t, 0.012, 0.22, 'highpass', 4200);
      hiss(c, o, t, 0.05, 0.12, 'bandpass', 420, 2);
    }
  },
  /* lantern glass: a rim touched with a fingernail */
  glass: {
    notes: ladder(67, 100, 5),
    len: 2.4,
    rate: 24000,
    draw(c, hz, t, o) {
      partials(c, o, hz, t, [
        [1, 1, 2.2, 0.8],
        [2.32, 0.34, 1.1, 1.3],
        [4.25, 0.16, 0.5],
        [6.63, 0.07, 0.24]
      ]);
      hiss(c, o, t, 0.008, 0.12, 'highpass', 5200);
    }
  },
  /* a hand bell met by a mitten: prime and twelfth, the metal only hinted at */
  bell: {
    notes: ladder(60, 96, 4),
    len: 3.4,
    rate: 24000,
    draw(c, hz, t, o) {
      const T = 3.4 * Math.pow(523 / hz, 0.4);
      partials(c, o, hz, t, [
        [0.5, 0.12, T * 0.9],
        [1, 1, T, 0.7],
        [2.005, 0.2, T * 0.5],
        [3.01, 0.34, T * 0.42, 1.6],
        [4.18, 0.1, T * 0.2],
        [5.43, 0.07, T * 0.12]
      ]);
      hiss(c, o, t, 0.03, 0.2, 'lowpass', 900);
    }
  },
  /* the great bell of the minster, hum note A2: the minor third above the prime is C, so it agrees with the story's key */
  toll: {
    notes: [45],
    len: 11,
    rate: 22050,
    draw(c, hz, t, o) {
      partials(c, o, hz, t, [
        [1, 0.46, 12, 0.24],
        [2.0, 0.6, 7.5, 0.42],
        [2.4, 0.46, 6, 0.55],
        [3.0, 0.2, 3.8, 0.7],
        [4.02, 0.5, 3.4, 0.9],
        [5.02, 0.12, 1.8],
        [6.03, 0.26, 1.7, 1.4],
        [8.1, 0.17, 1.1, 2],
        [10.9, 0.06, 0.5],
        [13.8, 0.04, 0.3]
      ]);
      hiss(c, o, t, 0.12, 0.35, 'lowpass', 520);
      hiss(c, o, t, 0.02, 0.1, 'bandpass', 2300, 0.8);
    }
  },
  timp: {
    notes: [43],
    len: 1.9,
    rate: 16000,
    draw(c, hz, t, o) {
      for (const [m, a, T] of [
        [1, 1, 1.7],
        [1.504, 0.55, 1.2],
        [1.98, 0.3, 0.8],
        [2.44, 0.16, 0.5],
        [0.62, 0.3, 0.25]
      ]) {
        const s = osc(c, hz * m),
          g = gain(c, 0);
        s.frequency.setValueAtTime(hz * m * 1.03, t);
        s.frequency.setTargetAtTime(hz * m, t, 0.04);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(a, t + 0.008);
        g.gain.setTargetAtTime(0, t + 0.008, T / 6.9);
        s.connect(g).connect(o);
        s.start(t);
        s.stop(t + T);
      }
      hiss(c, o, t, 0.09, 0.5, 'lowpass', 340);
    }
  },
  /* four pellets in a brass shell, a different shake each time */
  jing: {
    notes: [100, 101, 102, 103, 104],
    takes: true,
    len: 0.45,
    rate: 32000,
    draw(c, hz, t, o, i) {
      const r = seeded(610 + i);
      for (let k = 0; k < 5; k++)
        partials(c, o, 2450 + r() * 1750, t + r() * 0.045, [
          [1, 0.3 * (0.5 + r()), 0.34],
          [1.51, 0.17, 0.24],
          [2.34, 0.09, 0.15],
          [3.1, 0.05, 0.1]
        ]);
      hiss(c, o, t, 0.06, 0.14, 'highpass', 7000);
    }
  },
  /* nine desks playing together, none quite the same */
  str: {
    notes: ladder(36, 91, 5),
    len: 4.6,
    fold: 0.9,
    rate: 24000,
    ch: 2,
    loop: true,
    draw(c, hz, t, o, i) {
      const r = seeded(700 + i),
        body = filt(c, 'peaking', 320, 0.9, 3),
        air = filt(c, 'lowpass', Math.min(6500, 1500 + hz * 3.4), 0.3),
        low = filt(c, 'highpass', Math.max(40, hz * 0.7), 0.5);
      body.connect(air).connect(low).connect(o);
      for (let k = 0; k < 9; k++) {
        const s = osc(c, hz, 'sawtooth'),
          v = osc(c, 4.7 + r() * 1.3),
          vg = gain(c, 4 + r() * 5),
          g = gain(c, 0.12);
        s.detune.value = (k - 4) * 2.9 + (r() - 0.5) * 2.4;
        v.connect(vg).connect(s.detune);
        s.connect(g);
        if (c.createStereoPanner) {
          const p = c.createStereoPanner();
          p.pan.value = (((k * 5) % 9) - 4) * 0.17;
          g.connect(p).connect(body);
        } else g.connect(body);
        for (const q of [s, v]) {
          q.start(t + r() * 0.012);
          q.stop(t + 4.6);
        }
      }
    }
  },
  /* the hand in the bell: round, dark, a formant near 480 Hz. Brightness is added by the player as it swells */
  horn: {
    notes: ladder(43, 79, 4),
    len: 3,
    fold: 0.7,
    rate: 24000,
    loop: true,
    draw(c, hz, t, o, i) {
      const N = 20,
        re = new Float32Array(N),
        im = new Float32Array(N);
      for (let n = 1; n < N; n++) {
        const f = n * hz;
        im[n] =
          (Math.pow(0.68, n - 1) * (0.55 + 1.1 * Math.exp(-Math.pow((f - 480) / 330, 2)))) /
          (1 + Math.pow(f / 2600, 3));
      }
      const w = c.createPeriodicWave(re, im),
        v = osc(c, 4.9),
        vg = gain(c, 5);
      v.connect(vg);
      for (const [dt, a] of [
        [-0.6, 0.86],
        [3.4, 0.14]
      ]) {
        const s = osc(c, hz),
          g = gain(c, a);
        s.setPeriodicWave(w);
        s.detune.value = dt;
        vg.connect(s.detune);
        s.connect(g).connect(o);
        s.start(t);
        s.stop(t + 3);
      }
      v.start(t);
      v.stop(t + 3);
    }
  },
  /* nine singers on one vowel */
  ah: {
    notes: ladder(41, 86, 5),
    len: 5,
    fold: 1.1,
    rate: 24000,
    ch: 2,
    loop: true,
    draw(c, hz, t, o, i) {
      const r = seeded(800 + i),
        src = [gain(c, 1), gain(c, 1)],
        shift = hz > 330 ? 1.12 : hz < 170 ? 0.92 : 1; // smaller heads sing higher vowels
      src.forEach((s, side) => {
        const p = c.createStereoPanner ? c.createStereoPanner() : gain(c);
        if (p.pan) p.pan.value = side ? 0.62 : -0.62;
        for (const [f, q, a] of AH) {
          const b = filt(c, 'bandpass', Math.max(f * shift, hz * (f < 900 ? 1 : 0.5)), q),
            g = gain(c, a);
          s.connect(b).connect(g).connect(p);
        }
        const chest = gain(c, 0.1),
          lp = filt(c, 'lowpass', hz * 1.5, 0.5);
        s.connect(lp).connect(chest).connect(p);
        p.connect(o);
      });
      for (let k = 0; k < 9; k++) {
        const s = osc(c, hz, 'sawtooth'),
          v = osc(c, 4.3 + r() * 1.6),
          vg = gain(c, 0),
          g = gain(c, 0.1 + r() * 0.04);
        vg.gain.setValueAtTime(3, t);
        vg.gain.linearRampToValueAtTime(9 + r() * 5, t + 1);
        s.detune.value = (r() - 0.5) * 22;
        v.connect(vg).connect(s.detune);
        s.connect(g).connect(src[k % 2]);
        for (const q of [s, v]) {
          q.start(t + r() * 0.02);
          q.stop(t + 5);
        }
      }
    }
  }
};
/* a square full of people, words worn away by distance */
const CROWD = {
  sec: 14,
  rate: 22050,
  draw(c, out) {
    for (let k = 0; k < 15; k++) {
      const r = seeded(1500 + k),
        man = k % 2,
        f0 = man ? 95 + r() * 45 : 185 + r() * 80,
        s = osc(c, f0, 'sawtooth'),
        g = gain(c, 0),
        a = filt(c, 'bandpass', 600, 4),
        b = filt(c, 'bandpass', 1500, 6),
        bg = gain(c, 0.5),
        far = filt(c, 'lowpass', 900 + r() * 1500, 0.3),
        p = c.createStereoPanner ? c.createStereoPanner() : gain(c);
      if (p.pan) p.pan.value = r() * 1.8 - 0.9;
      s.connect(a).connect(g);
      s.connect(b).connect(bg).connect(g);
      g.connect(far).connect(p).connect(out);
      let t = r() * 1.5;
      while (t < 14) {
        const words = 4 + Math.floor(r() * 11),
          loud = 0.25 + r() * 0.5;
        for (let w = 0; w < words && t < 14; w++) {
          const d = 0.1 + r() * 0.16;
          s.frequency.setTargetAtTime(f0 * (1.12 - (0.22 * w) / words + (r() - 0.5) * 0.24), t, 0.04);
          a.frequency.setTargetAtTime(320 + r() * 520, t, 0.03);
          b.frequency.setTargetAtTime(950 + r() * 1350, t, 0.03);
          g.gain.setTargetAtTime(loud * (0.5 + r() * 0.5), t, 0.02);
          g.gain.setTargetAtTime(0.0001, t + d * 0.7, 0.035);
          t += d;
        }
        t += 0.5 + r() * 2.6;
      }
      s.start(0);
      s.stop(14);
    }
  }
};

async function offline(ch, sec, rate, draw) {
  const C = OAC();
  let c;
  try {
    c = new C(ch, Math.ceil(sec * rate), rate);
  } catch (e) {
    c = new C(ch, Math.ceil(sec * 44100), 44100); // old Safari renders only at the common rates
  }
  draw(c);
  return new Promise((res, rej) => {
    c.oncomplete = e => res(e.renderedBuffer);
    const p = c.startRendering();
    if (p && p.catch) p.catch(rej);
  });
}
async function cook(name) {
  const I = INSTR[name],
    ch = I.ch || 1,
    step = I.len + 0.05;
  const all = await offline(ch, step * I.notes.length, I.rate, c => {
    const lid = gain(c, 0.5);
    lid.connect(c.destination);
    I.notes.forEach((m, i) => I.draw(c, midiHz(m), i * step + 0.002, lid, i));
  });
  const rate = all.sampleRate,
    n = Math.floor(I.len * rate);
  BANK[name] = I.notes.map((m, i) => {
    const at = Math.floor((i * step + 0.002) * rate);
    let c = Array.from({ length: ch }, (_, k) => all.getChannelData(k).slice(at, at + n));
    if (I.loop) {
      /* skip the first instants, where the filters are still filling, then fold the end over the start */
      const skip = Math.floor(rate * 0.06);
      c = seam(
        c.map(d => d.subarray(skip)),
        Math.floor(I.fold * rate),
        false
      );
      level(c, 0.13, 0, c[0].length);
    } else {
      c.forEach(d => fades(d, 2, Math.floor(rate * 0.12)));
      level(c, name === 'jing' ? 0.16 : 0.2, 0, Math.floor(rate * 0.25));
    }
    return { hz: midiHz(m), buf: toBuffer(c, rate), loop: !!I.loop };
  });
}

/* ---------- the brewing queue ---------- */
const JOBS = [];
const job = (name, fn) => JOBS.push({ name, fn, state: 0 });
/* in order of need: what the first minute of the story uses comes first */
job('white', () => {
  const r = seeded(17),
    d = new Float32Array(22050);
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  white = toBuffer([d], 44100);
});
const noiseJobs = k => {
  for (let i = 0; i < TAKES[k]; i++)
    job(k + i, () => {
      const d = FOLEY[k](seeded(k.charCodeAt(0) * 97 + k.length * 13 + i * 7 + 5));
      (TAKE[k] ||= []).push(toBuffer(peak([d], 0.8), SHOE));
    });
};
const SOON = ['tick', 'fresh', 'packed', 'cobble', 'paper'];
SOON.forEach(noiseJobs);
for (const k of ['cel', 'jing', 'glass', 'bell']) job(k, () => cook(k));
/* harp strings are plain loops: a few to a slice */
const HARP = ladder(36, 91, 3);
for (let i = 0; i < HARP.length; i += 5)
  job('harp' + i, () => {
    BANK.harp ||= [];
    for (const m of HARP.slice(i, i + 5)) {
      const d = level([harp(midiHz(m))], 0.2, 0, 6000);
      BANK.harp.push({ hz: midiHz(m), buf: toBuffer(d, 24000) });
    }
  });
for (const k of ['str', 'box', 'toll', 'horn', 'ah', 'timp']) job(k, () => cook(k));
for (const k in LOOPS)
  job(k, () => {
    const [c, rate] = LOOPS[k]();
    LOOP[k] = toBuffer(c, rate);
  });
Object.keys(TAKES)
  .filter(k => !SOON.includes(k))
  .forEach(noiseJobs);
for (let k = 0; k < 4; k++) job('boom' + k, () => (TAKE.boom ||= []).push(toBuffer(peak([boomTake(k)], 0.9), 32000)));
for (let k = 0; k < 3; k++)
  job('crackle' + k, () => (TAKE.crackle ||= []).push(toBuffer(peak([crackleTake(k)], 0.8), 32000)));
for (let k = 0; k < 3; k++)
  job('whistle' + k, () => (TAKE.whistle ||= []).push(toBuffer(peak([whistleTake(k)], 0.8), 32000)));
job('crowd', async () => {
  const b = await offline(2, CROWD.sec, CROWD.rate, c => CROWD.draw(c, c.destination)),
    c = [b.getChannelData(0), b.getChannelData(1)];
  LOOP.crowd = toBuffer(level(seam(c, Math.floor(b.sampleRate * 1.6)), 0.08, 0, 1e9), b.sampleRate);
});

/* brew(): works through the queue in the background, one job at a time, giving the page room to draw between them.
   Returns the same promise however often it is called; `hurry` drops the pauses (tests, the laboratory) */
let brewing = null,
  rush = false;
export const COST = {}; // milliseconds of main thread per job, for the laboratory
export function brew(hurry = false) {
  rush ||= hurry;
  return (brewing ||= (async () => {
    for (const j of JOBS) {
      const t = performance.now();
      try {
        const p = j.fn();
        COST[j.name] = performance.now() - t;
        if (p && p.then) await p;
      } catch (e) {
        console.warn('sound: ' + j.name + ' could not be made', e); // that voice stays simple; the rest go on
      }
      if (!rush)
        await new Promise(r =>
          window.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 24)
        );
    }
    white = null;
  })());
}
/* the nearest sample to a pitch */
export function sample(name, hz) {
  const b = BANK[name];
  if (!b || !b.length) return null;
  let best = b[0],
    d = 1e9;
  for (const s of b) {
    const q = Math.abs(Math.log(s.hz / hz));
    if (q < d) {
      d = q;
      best = s;
    }
  }
  return best;
}
