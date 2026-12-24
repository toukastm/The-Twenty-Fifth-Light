/* The player: one piece at a time, looped without a seam, scheduled a little ahead of the clock. A change of piece waits
   for the next bar line of the one that is playing, so the new tune comes in on a beat; silence is immediate. */
import { AC, awake, musBus, musWet, panned, strike, sustain } from './engine.js';
import { midiHz } from './synth.js';

/* the seats of the orchestra: [left..right, how much of it goes to the hall, loudness, how it is played, whose samples] */
const SEATS = {
  cel: [0.16, 0.5, 1, 'strike'],
  box: [-0.06, 0.42, 1, 'strike'],
  glass: [0.3, 0.8, 1.15, 'strike'],
  bell: [-0.22, 0.6, 0.8, 'strike'],
  harp: [-0.32, 0.4, 0.82, 'strike'],
  timp: [0.22, 0.6, 1.4, 'strike'],
  jing: [0.34, 0.3, 1.4, 'strike'],
  toll: [0, 0.9, 1, 'strike'],
  str: [0, 0.55, 1, { a: 0.42, r: 0.7 }],
  slow: [0, 0.7, 1, { a: 1.5, r: 1.6 }, 'str'], // the same players, bowing as if not to wake someone
  horn: [0.24, 0.62, 1.7, { a: 0.16, r: 0.35, open: 2100 }],
  ah: [0, 0.9, 1, { a: 0.5, r: 0.8 }],
  oo: [0, 0.95, 0.6, { a: 0.7, r: 0.9, open: 760 }, 'ah'] // the choir with lips nearly closed
};
const AHEAD = 0.45;
export const DECK = { now: null, going: [] };
const db = v => Math.pow(10, v / 20);

function table(sg, start, tau) {
  const dry = AC.createGain(),
    wet = AC.createGain();
  dry.connect(musBus);
  wet.connect(musWet);
  dry.gain.value = wet.gain.value = 0;
  for (const q of [dry, wet]) q.gain.setTargetAtTime(db(sg.trim || 0), start, tau);
  return { sg, start, i: 0, loop: 0, stop: Infinity, dead: Infinity, dry, wet, seats: {} };
}
function seat(p, k) {
  if (p.seats[k]) return p.seats[k];
  const [pan, send, vol] = SEATS[k],
    g = AC.createGain(),
    s = AC.createGain(),
    o = panned(g, pan);
  g.gain.value = vol;
  s.gain.value = send;
  o.connect(p.dry);
  o.connect(s);
  s.connect(p.wet);
  return (p.seats[k] = { g, s, o });
}
function clear(p) {
  for (const k in p.seats) {
    const { g, s, o } = p.seats[k];
    g.disconnect();
    s.disconnect();
    if (o !== g) o.disconnect();
  }
  p.dry.disconnect();
  p.wet.disconnect();
}
/* no two bars are played quite alike: a few milliseconds and a few per cent, from the note's own number */
const human = n => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};
function note(p, e, at, n) {
  const [, , , how, as] = SEATS[e.k],
    out = seat(p, e.k).g,
    h = human(n),
    v = e.v * (1 + h * 0.12);
  if (how === 'strike')
    strike(e.k, e.f || midiHz(100 + (h + 0.5) * 4.9), at + (h + 0.5) * 0.009, v, out, 0, 2); // bells: any of the five shakes
  else sustain(as || e.k, e.f, at + (h + 0.5) * 0.012, e.d * p.sg.spb, v, out, how);
}
function run(p, until) {
  const { sg } = p,
    now = AC.currentTime;
  for (let guard = 0; guard < 500; guard++) {
    const e = sg.ev[p.i],
      at = p.start + (p.loop * sg.len + e.t) * sg.spb;
    if (at > until || at >= p.stop - 0.02) break;
    if (at >= now - 0.1 && !(e.lv && sg.level && sg.level() < e.lv)) note(p, e, at, p.i + p.loop * 997);
    p.i++;
    if (p.i >= sg.ev.length) {
      p.i = 0;
      p.loop++;
    }
  }
}
/* the next bar line of the piece that is playing, or its next beat if the bar is too long to wait for */
function nextLine(p, from) {
  const line = n => p.start + Math.ceil((from - p.start) / (n * p.sg.spb) - 1e-6) * n * p.sg.spb,
    b = line(p.sg.bar);
  return b - from < 1.3 ? b : line(1) - from < 1.3 ? line(1) : from;
}
export function playPiece(sg) {
  if (!AC) return;
  const now = AC.currentTime,
    old = DECK.now;
  let t = now + 0.12;
  if (old) {
    if (sg && awake()) t = Math.max(now + 0.02, nextLine(old, now + 0.1));
    else t = now;
    old.stop = t;
    for (const q of [old.dry, old.wet]) q.gain.setTargetAtTime(0, t, sg ? 0.42 : 0.55);
    old.dead = t + 4;
    DECK.going.push(old);
  }
  DECK.now = sg ? table(sg, t, old ? 0.16 : 0.05) : null;
  if (DECK.now) DECK.now.start = t + 0.02;
}
export function tickPlayer() {
  const now = AC.currentTime;
  for (let i = DECK.going.length - 1; i >= 0; i--) {
    const p = DECK.going[i];
    if (now < p.stop) run(p, now + AHEAD);
    else if (now > p.dead) {
      clear(p);
      DECK.going.splice(i, 1);
    }
  }
  if (DECK.now) run(DECK.now, now + AHEAD);
}
/* a new context has no use for the old one's gains */
export function dropPlayer() {
  DECK.now = null;
  DECK.going.length = 0;
}
