/* The minster's own music: Silent Night for organ and choir. The notes, the pipes and the voices; who stands where, and
   what their mouths do, is in world/choir.js. */
import { live } from '../core/live.js';
import { AC, G, begin, choirBus, panned, spaceIn, sustain } from './engine.js';
import { noise } from './sound.js';

/* Silent Night (Gruber, 1818; public domain), C major, 3/4. [midi, beats] per note, bar by bar */
export const HYMN = {
  beat: 0.66,
  bars: 24,
  rest: 1,
  mel: [
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [74, 2],
    [74, 1],
    [71, 3],
    [72, 2],
    [72, 1],
    [67, 3],
    [69, 2],
    [69, 1],
    [72, 1.5],
    [71, 0.5],
    [69, 1],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [69, 2],
    [69, 1],
    [72, 1.5],
    [71, 0.5],
    [69, 1],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [74, 2],
    [74, 1],
    [77, 1.5],
    [74, 0.5],
    [71, 1],
    [72, 3],
    [76, 3],
    [72, 1],
    [67, 1],
    [64, 1],
    [67, 1.5],
    [65, 0.5],
    [62, 1],
    [60, 6]
  ],
  /* chord per bar: C, G7, F */
  chords: 'C C C C G G C C F F C C F F C C G G C C C G C C'.split(' '),
  CH: {
    C: { org: [48, 52, 55], ch: [55, 60, 64], bass: 36 },
    G: { org: [47, 50, 53], ch: [53, 59, 62], bass: 43 },
    F: { org: [48, 53, 57], ch: [53, 57, 60], bass: 41 }
  },
  /* the words, line by line (four bars each), three verses in turn */
  verses: [
    [
      ['平安夜，圣善夜', 'Silent night, holy night'],
      ['万暗中，光华射', 'All is calm, all is bright'],
      ['照着圣母也照着圣婴', 'Round yon virgin mother and child'],
      ['多少慈祥也多少天真', 'Holy infant so tender and mild'],
      ['静享天赐安眠', 'Sleep in heavenly peace'],
      ['静享天赐安眠', 'Sleep in heavenly peace']
    ],
    [
      ['平安夜，圣善夜', 'Silent night, holy night'],
      ['牧羊人，在旷野', 'Shepherds quake at the sight'],
      ['忽然看见了天上光华', 'Glories stream from heaven afar'],
      ['听见天军唱哈利路亚', 'Heavenly hosts sing Alleluia'],
      ['救主今夜降生', 'Christ the Saviour is born'],
      ['救主今夜降生', 'Christ the Saviour is born']
    ],
    [
      ['平安夜，圣善夜', 'Silent night, holy night'],
      ['神子爱，光皎洁', 'Son of God, love’s pure light'],
      ['救赎宏恩的黎明来到', 'Radiant beams from thy holy face'],
      ['圣容发出来荣光普照', 'With the dawn of redeeming grace'],
      ['耶稣我主降生', 'Jesus, Lord, at thy birth'],
      ['耶稣我主降生', 'Jesus, Lord, at thy birth']
    ]
  ]
};
HYMN.bar = HYMN.beat * 3;
HYMN.loop = HYMN.bar * (HYMN.bars + HYMN.rest);
HYMN.events = (() => {
  const ev = [];
  let t = 0;
  for (const [m, d] of HYMN.mel) {
    ev.push({ t: t * HYMN.beat, k: 'mel', m, d: d * HYMN.beat });
    t += d;
  }
  let i = 0;
  while (i < HYMN.bars) {
    let j = i;
    while (j + 1 < HYMN.bars && HYMN.chords[j + 1] === HYMN.chords[i] && (j + 1) % 4 !== 0) j++;
    ev.push({ t: i * HYMN.bar, k: 'chord', c: HYMN.CH[HYMN.chords[i]], d: (j - i + 1) * HYMN.bar });
    i = j + 1;
  }
  return ev.sort((a, b) => a.t - b.t);
})();

/* ---------- the organ and the choir in Web Audio ----------
   Two places in the nave: the singers on their steps, the pipes on the west gallery behind you as you walk in. Both feed
   the minster's seven seconds of echo. Through the closed doors only the low half gets out */
let orgBus = null,
  back = null,
  orgIn = null,
  choirIn = null,
  door = null;
const seats = [];
export let ORGW = null;
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function standAt(x, y, z, ref) {
  const p = AC.createPanner();
  p.panningModel = 'equalpower';
  p.distanceModel = 'inverse';
  p.refDistance = ref;
  p.rolloffFactor = 0.55;
  if (p.positionX) {
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
  } else p.setPosition(x, y, z);
  return p;
}
export function orgInit(x = 0, z = -99.5) {
  if (!AC || (orgIn && orgIn.context === AC)) return;
  orgBus = G(0);
  door = AC.createBiquadFilter();
  door.type = 'lowpass';
  door.Q.value = 0;
  door.frequency.value = 480;
  orgBus.connect(door);
  door.connect(choirBus);
  orgIn = AC.createBiquadFilter();
  orgIn.type = 'lowpass';
  orgIn.frequency.value = 5600;
  orgIn.Q.value = 0.4;
  const pipes = standAt(x, 9, z + 22.7, 16),
    steps = standAt(x, 2.6, z + 1.4, 12),
    stone = G(0.3),
    air = G(0.44);
  choirIn = G();
  orgIn.connect(pipes);
  choirIn.connect(steps);
  pipes.connect(orgBus);
  steps.connect(orgBus);
  /* what the walls give back does not weaken as you walk away */
  back = G(0);
  orgIn.connect(stone);
  choirIn.connect(air);
  stone.connect(back);
  air.connect(back);
  back.connect(spaceIn);
  seats.length = 0;
  for (const pan of [-0.5, -0.18, 0.2, 0.52]) {
    const g = G();
    panned(g, pan).connect(choirIn);
    seats.push(g);
  }
  /* stops as harmonic recipes: principal chorus (8' 4' 2 2/3' 2' and a little mixture), a soft flute, a 16'+8' pedal */
  const wave = h => {
    const n = Math.max(...Object.keys(h).map(Number)) + 1,
      re = new Float32Array(n),
      im = new Float32Array(n);
    for (const k in h) im[k] = h[k];
    return AC.createPeriodicWave ? AC.createPeriodicWave(re, im) : null;
  };
  ORGW = {
    prin: wave({ 1: 1, 2: 0.55, 3: 0.2, 4: 0.34, 5: 0.05, 6: 0.13, 8: 0.15, 10: 0.035, 12: 0.05, 16: 0.035 }),
    flute: wave({ 1: 1, 2: 0.22, 3: 0.07, 4: 0.09 }),
    pedal: wave({ 1: 1, 2: 0.75, 3: 0.12, 4: 0.22, 6: 0.05 })
  };
}
export function orgNote(f, t0, dur, v, w, det) {
  const o = AC.createOscillator(),
    g = G(0);
  if (w && o.setPeriodicWave) o.setPeriodicWave(w);
  else o.type = 'triangle';
  o.frequency.value = f;
  if (det && o.detune) o.detune.value = det;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(v * 1.12, t0 + 0.045);
  g.gain.linearRampToValueAtTime(v, t0 + 0.13);
  g.gain.setValueAtTime(v, t0 + dur);
  g.gain.linearRampToValueAtTime(0, t0 + dur + 0.16);
  o.connect(g);
  g.connect(orgIn);
  begin(o, g, t0, t0 + dur + 0.2, 3);
}
/* the breath of air before a pipe speaks */
const orgChiff = (f, t0, v) => noise(t0, 0.07, v, Math.min(9000, f * 3), 'bandpass', orgIn);
/* one part of the choir: soprano, alto, tenor or bass, left to right */
export function choirVoice(f, t0, dur, v, part = f > 380 ? 0 : f > 250 ? 1 : f > 180 ? 2 : 3) {
  if (sustain('ah', f, t0, dur, v * 4.2, seats[part], { a: 0.34, r: 0.6, pri: 4 }) === null)
    orgNote(f, t0, dur, v * 0.5, ORGW.flute);
}
/* three verses: the choir almost alone; with the organ; with the full organ and a high voice above the tune */
function hymnEvent(e, at, verse) {
  const v = verse % 3,
    k = [0.55, 0.85, 1.1][v];
  if (e.k === 'mel') {
    const f = mf(e.m);
    orgNote(f, at, e.d * 0.96, 0.075 * k, v ? ORGW.prin : ORGW.flute);
    if (v) orgChiff(f, at, 0.03);
    choirVoice(f, at, e.d * 0.98, 0.062, 0);
    if (v === 2) choirVoice(f * 2 > 1300 ? f : f * 2, at, e.d * 0.98, 0.018, 1);
  } else {
    for (const m of e.c.org) {
      orgNote(mf(m), at, e.d * 0.985, 0.036 * k, ORGW.flute);
      orgNote(mf(m), at, e.d * 0.985, 0.016 * k, ORGW.flute, 5);
    }
    orgNote(mf(e.c.bass) / 2, at, e.d * 0.985, 0.062 * k, ORGW.pedal);
    e.c.ch.forEach((m, i) => choirVoice(mf(m), at, e.d * 0.97, 0.034, 3 - i));
  }
}
/* hymnTo(t): schedule whatever falls in the next half second of a hymn that has been going for t seconds. Its clock is
   the choir's own (their mouths and the floating words follow it), so it is told the time, not asked */
let sched = 0;
export function hymnTo(t, singing) {
  const end = t + 0.4;
  if (!singing || sched < t - 0.15 || sched > end + 1) sched = t;
  if (!singing || sched >= end) return;
  const now = AC.currentTime,
    L = HYMN.loop;
  for (let k = Math.floor(sched / L); k <= Math.floor(end / L); k++)
    for (const e of HYMN.events) {
      const ts = k * L + e.t;
      if (ts >= sched && ts < end) hymnEvent(e, now + Math.max(0.02, ts - t), k);
    }
  sched = end;
}
/* how much is heard (loud), how far inside the listener is (inside), and whether the doors stand open to the sound */
let said = -1,
  saidIn = null;
export function hymnLevel(loud, inside, open) {
  const key = Math.round(loud * 60) + Math.round(inside * 60) * 100 + (open ? 1e5 : 0);
  if (key === said && saidIn === AC) return;
  said = key;
  saidIn = AC;
  const t = AC.currentTime;
  live.townBus.gain.setTargetAtTime(1 - inside, t, 0.2);
  orgBus.gain.setTargetAtTime(loud, t, 0.2);
  back.gain.setTargetAtTime(loud * (0.12 + 0.88 * inside), t, 0.3);
  door.frequency.setTargetAtTime(open ? 2600 : 480 + 11000 * inside, t, 0.3);
}
