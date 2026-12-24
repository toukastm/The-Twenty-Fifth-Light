/* From a tune and its chords to parts for a small orchestra. Pure arithmetic on lists of events; nothing here makes sound.
   An event is { t, k, f, d, v, lv }: start and length in beats, voice, pitch in hertz, strength 0..1, and the level of
   the story at which the part joins in (see player.js). Voices are the instruments of synth.js. */
import { midiHz } from './synth.js';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = n => {
  const m = n.match(/^([A-G])(#|b)?(\d)$/);
  return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
export const NOTE = n => midiHz(midi(n));
export const CH = {
  C: ['C', 'E', 'G'],
  D: ['D', 'F#', 'A'],
  Em: ['E', 'G', 'B'],
  F: ['F', 'A', 'C'],
  'F#m': ['F#', 'A', 'C#'],
  G: ['G', 'B', 'D'],
  A: ['A', 'C#', 'E'],
  Am: ['A', 'C', 'E'],
  Bb: ['Bb', 'D', 'F'],
  Bm: ['B', 'D', 'F#'],
  Dm: ['D', 'F', 'A'],
  C7: ['C', 'E', 'Bb'],
  G7: ['G', 'B', 'F'],
  D7: ['D', 'F#', 'C'],
  A7: ['A', 'C#', 'G'],
  Gsus: ['G', 'C', 'D']
};
const pc = n => midi(n + '4') % 12;
/* 'C/E' is a C chord over E */
const parse = c => {
  const [a, b] = c.split('/');
  return { tones: CH[a].map(pc), root: pc(b || CH[a][0]) };
};
/* "E5:1 G5:.5 R:2" → events. Every line is shaped a little: strong beats lean, high notes glow, repeats step back */
export function mel(str, { k = 'cel', v = 0.5, up = 0, t0 = 0, bpb = 0, pick = 0, legato = 1, lv = 0 } = {}) {
  const ev = [];
  let t = 0,
    last = 0;
  const toks = str.trim().split(/\s+/),
    ns = toks.map(q => q.split(':')).filter(q => q[0] !== 'R'),
    hi = Math.max(...ns.map(q => midi(q[0]))),
    lo = Math.min(...ns.map(q => midi(q[0])));
  for (const tok of toks) {
    const [n, d] = tok.split(':');
    if (n !== 'R') {
      const m = midi(n),
        beat = bpb ? (((t - pick) % bpb) + bpb) % bpb : 1,
        lean = beat === 0 ? 1.08 : beat % 1 ? 0.88 : 0.97,
        glow = 0.86 + (0.2 * (m - lo)) / Math.max(1, hi - lo);
      ev.push({ t: t0 + t, k, f: midiHz(m + up), d: +d * legato, v: v * lean * glow * (m === last ? 0.93 : 1), lv });
      last = m;
    }
    t += +d;
  }
  return { ev, len: t };
}
/* chords in n parts between lo and hi, each part moving as little as it can */
export function voice(bars, lo, hi, n = 3) {
  let prev = null;
  return bars.map(c => {
    const { tones } = parse(c),
      pool = [];
    for (let m = lo; m <= hi; m++) if (tones.includes(m % 12)) pool.push(m);
    let best = null,
      cost = 1e9;
    const walk = (from, set) => {
      if (set.length === n) {
        const kinds = new Set(set.map(m => m % 12)).size;
        let q = (Math.min(3, n) - kinds) * 9;
        if (prev) set.forEach((m, i) => (q += Math.abs(m - prev[i]) * (i === n - 1 ? 1.3 : 1)));
        else q += Math.abs(set[0] - lo - 2) + Math.abs(set[n - 1] - hi + 4) * 0.3;
        for (let i = 1; i < n; i++) if (set[i] - set[i - 1] < 3) q += 3;
        if (q < cost) {
          cost = q;
          best = set.slice();
        }
        return;
      }
      for (let i = from; i < pool.length; i++) walk(i + 1, [...set, pool[i]]);
    };
    walk(0, []);
    return (prev = best || prev);
  });
}
/* held chords: a part that does not move is not struck again */
export function pad(
  bars,
  bpb,
  { k = 'str', lo = 55, hi = 74, n = 3, v = 0.2, t0 = 0, lv = 0, swell = 0.12, over = 0.25 } = {}
) {
  const V = voice(bars, lo, hi, n),
    ev = [];
  for (let p = 0; p < n; p++) {
    let i = 0;
    while (i < bars.length) {
      let j = i + 1;
      while (j < bars.length && V[j][p] === V[i][p] && (j - i) * bpb < 12) j++;
      const arc = 1 + swell * Math.sin((Math.PI * (i + j)) / 2 / bars.length);
      ev.push({ t: t0 + i * bpb, k, f: midiHz(V[i][p]), d: (j - i) * bpb + over, v: v * arc, lv });
      i = j;
    }
  }
  return ev;
}
/* the bass of each bar, kept low but never muddy */
export const low = (c, lo = 36) => {
  const r = parse(c).root;
  let m = lo;
  while (m % 12 !== r) m++;
  return m;
};
export function bass(bars, bpb, { k = 'harp', v = 0.4, lo = 38, t0 = 0, lv = 0, d = 0 } = {}) {
  let at = lo + 9;
  return bars.map((c, i) => {
    let m = low(c, lo);
    if (m + 12 <= lo + 14 && Math.abs(m + 12 - at) < Math.abs(m - at)) m += 12;
    at = m;
    return { t: t0 + i * bpb, k, f: midiHz(m), d: d || bpb + 0.1, v: v * (i % 4 === 0 ? 1.06 : 0.96), lv };
  });
}
export const transpose = (bars, s) => {
  const N = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
    up = n => N[(pc(n) + s) % 12];
  return bars.map(c => {
    const [a, b] = c.split('/'),
      [, r, q] = a.match(/^([A-G][#b]?)(.*)$/);
    return up(r) + q + (b ? '/' + up(b) : '');
  });
};
export const lift = (ev, semis) => ev.map(e => (e.f ? { ...e, f: e.f * Math.pow(2, semis / 12) } : e));
/* accompaniments for the harp or the low teeth of a music box */
export function figure(style, bars, bpb, { k = 'harp', v = 0.2, lo = 55, hi = 72, t0 = 0, lv = 0 } = {}) {
  const V = voice(bars, lo, hi, 3),
    ev = [];
  bars.forEach((c, i) => {
    const t = t0 + i * bpb,
      s = V[i],
      put = (o, m, w, d = 1.5) => ev.push({ t: t + o, k, f: midiHz(m), d, v: v * w, lv });
    if (style === 'waltz') {
      for (const o of [1, 2]) s.forEach((m, j) => put(o + j * 0.02, m, o === 1 ? 1 : 0.86));
    } else if (style === 'lull') {
      [s[0], s[1], s[2], s[1] + 12, s[2], s[1]].forEach((m, j) => j && put(j * 0.5, m, j === 3 ? 0.95 : 0.8, 2));
    } else if (style === 'roll') {
      [low(c, 43), s[0], s[1], s[2], s[0] + 12, s[1] + 12].forEach((m, j) =>
        put(j * (bpb / 6), m, j ? 0.78 + 0.05 * j : 1.15, 2.5)
      );
    } else if (style === 'march') {
      for (const o of [1, 3]) s.forEach((m, j) => put(o + j * 0.018, m, o === 1 ? 1 : 0.9));
      put(2, low(c, 43) + 7, 1.2);
    } else if (style === 'box') {
      /* what the second row of teeth does: a bass, then the chord broken upwards */
      put(0, low(c, 48), 1.25, 2);
      for (let o = 1; o < bpb; o++) put(o, s[(o - 1) % 3], 0.9);
    }
  });
  return ev;
}
export function sleighbells(n, bpb, { t0 = 0, v = 0.3, off = true, lv = 0 } = {}) {
  const ev = [];
  for (let b = 0; b < n * bpb; b++) {
    ev.push({ t: t0 + b, k: 'jing', v: v * (b % bpb === 0 ? 1 : 0.6), lv });
    if (off) ev.push({ t: t0 + b + 0.5, k: 'jing', v: v * 0.32, lv });
  }
  return ev;
}
export const later = (ev, t) => ev.map(e => ({ ...e, t: e.t + t }));
/* put a piece together. bar: beats to a bar, for changes that wait for one. trim: decibels, set by measurement */
export const piece = (parts, o) => ({ spb: 0.5, bar: 4, trim: 0, ...o, ev: parts.flat().sort((a, b) => a.t - b.t) });
