/* The small sounds, all synthesised: chimes, bells, fireworks, and the tools other modules make their own cues with.
   Volumes are amplitudes, times are seconds; `dest` is a bus from engine.js (cardBus rings in the hall with the music,
   sfxBus in the place where she stands). Until its sample is ready an instrument falls back to plain sines. */
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import {
  AC,
  G,
  attach,
  awake,
  begin,
  cardBus,
  earPan,
  earTo,
  fwBus,
  panned,
  sfxBus,
  strike,
  reap,
  take,
  uiBus
} from './engine.js';
import { brew, midiHz, seeded, toBuffer } from './synth.js';

export { AC, cardBus, sfxBus, uiBus };
export const ok = () => awake() && !live.muted;
let hissBuf = null;

/* ---------- waking up ----------
   Browsers give a page no sound until someone touches it, and phones take it away again after a call or a lock screen. So
   every touch and key looks at the context, for as long as the page lives. */
const wake = () => {
  if (AC && !live.muted && !document.hidden && AC.state !== 'running' && AC.resume) AC.resume().catch(() => {});
};
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
  addEventListener(e, wake, { capture: true, passive: true });
addEventListener('pageshow', wake);
export function audioInit() {
  if (AC) return wake();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  let c;
  try {
    c = new Ctx({ latencyHint: 'interactive' });
  } catch (e) {
    return; // no sound device: the story is complete without it
  }
  attach(c);
  brew();
  setInterval(beat, 75);
  c.resume().catch(() => {});
}
/* thirteen times a second: the music's scheduler, and the world's sound wherever no frame loop drives it */
let beats = 0,
  quiet = 0;
function beat() {
  if (!awake()) return;
  /* muted sound costs nothing: once it has faded the whole graph stops, and the music waits where it was */
  if (live.muted) {
    if (++quiet > 8) AC.suspend().catch(() => {});
    return;
  }
  quiet = 0;
  late.musicTick();
  late.soundIdle();
  if (++beats % 40 === 0) reap();
}
/* the samples take a second or two in the background; begin while the cover is still being looked at */
addEventListener('townready', () => window.__TEST !== 'lab' && setTimeout(brew, 400));

/* ---------- building blocks ---------- */
export function tone(f, t0, dur, vol, type, dest) {
  const o = AC.createOscillator(),
    g = G(0);
  o.type = type || 'sine';
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(dest || sfxBus);
  begin(o, g, t0, t0 + dur + 0.05);
}
export function noise(t0, dur, vol, freq, type, dest) {
  if (!hissBuf) {
    const r = seeded(5),
      d = new Float32Array(66150);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    hissBuf = toBuffer([d], 44100);
  }
  const s = AC.createBufferSource(),
    f = AC.createBiquadFilter(),
    g = G(0);
  s.buffer = hissBuf;
  s.loop = true;
  f.type = type || 'lowpass';
  f.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f);
  f.connect(g);
  g.connect(dest || sfxBus);
  begin(s, g, t0, t0 + dur + 0.05, 1, [f], Math.random());
}
/* a note on one of the struck instruments, or two sines if it is not ready yet */
function note(name, f, t, vol, dur, dest) {
  if (strike(name, f, t, vol, dest, dur) !== null) return;
  tone(f, t, Math.min(1.6, dur || 1.5), vol * 0.6, 'sine', dest);
  tone(f * 3.98, t, 0.2, vol * 0.08, 'sine', dest);
}
export const bell = (f, t0, vol, dest) => note('bell', f, t0, vol * 1.5, 0, dest || sfxBus);
export const glass = (f, t0, vol, dest) => note('glass', f, t0, vol * 1.5, 0, dest || sfxBus);
export function cel(f, when, vel, dur, dest) {
  if (ok()) note('cel', f, AC.currentTime + when, vel * 1.5, dur > 1.5 ? 0 : dur, dest || cardBus);
}
export const harp = (f, t0, vol, dest) => note('harp', f, t0, vol * 1.5, 0, dest || cardBus);
export function jingle(vel, pan, dest, delay) {
  if (!ok()) return;
  const g = G(1),
    t = AC.currentTime + (delay || 0),
    v = strike('jing', midiHz(100 + Math.random() * 4.9), t, vel * 1.7, g, 0, 1);
  if (!v) return;
  const p = panned(g, pan);
  p.connect(dest || sfxBus);
  (v.extra ||= []).push(g);
  if (p !== g) v.extra.push(p);
}

/* ---------- interface ---------- */
export function chime() {
  if (!ok()) return;
  const t = AC.currentTime;
  note('cel', 1046.5, t, 0.13, 0, uiBus);
  note('cel', 1568, t + 0.09, 0.11, 0, uiBus);
  note('glass', 3136, t + 0.09, 0.02, 0, uiBus);
}
export function wishSound() {
  if (!ok()) return;
  const t = AC.currentTime;
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => note('bell', f, t + i * 0.075, 0.095 + i * 0.008, 0, uiBus));
}
export function giftChime() {
  if (!ok()) return;
  const t = AC.currentTime;
  [698.46, 880, 1046.5, 1396.91, 1760].forEach((f, i) => cel(f, i * 0.06, 0.06, 2, cardBus));
  [349.23, 440, 523.25, 698.46].forEach((f, i) => harp(f, t + i * 0.045, 0.06, cardBus));
  jingle(0.1, 0, cardBus);
}
export const stepSound = () => late.footfall();
export const jumpSound = () => late.leap();

/* ---------- fireworks ----------
   A whistle going up; then, later the further it is, a crack, a thump and a long roll, often with a crackle after it.
   The bus they share has the echo off the house fronts (engine.js). Five fixed positions from left to right serve them
   all: a finale is thirty shells at once */
const LANES = [];
function lane(x, y, z) {
  if (LANES.ctx !== AC) {
    LANES.length = 0;
    LANES.ctx = AC;
    for (let i = 0; i < 5; i++) {
      const g = G(1);
      panned(g, (i - 2) * 0.42).connect(fwBus);
      LANES.push(g);
    }
  }
  return LANES[Math.max(0, Math.min(4, Math.round(earPan(x, y, z) * 2.4) + 2))];
}
const loud = d => Math.max(0.1, Math.min(1, 34 / (d + 8)));
const late_ = d => AC.currentTime + Math.min(d / 340, 0.8);
export function whoosh(r) {
  if (!ok()) return;
  const d = earTo(r.x, 8, r.z);
  take('whistle', lane(r.x, 8, r.z), AC.currentTime, 0.11 * loud(d), 0.85 + Math.random() * 0.35, { hz: 9000 });
}
export function boom(r) {
  if (!ok()) return;
  const d = earTo(r.x, r.y, r.z),
    v = loud(d),
    t = late_(d),
    l = lane(r.x, r.y, r.z);
  take('boom', l, t, 0.85 * v, 0.88 + Math.random() * 0.26, { pri: 3, hz: 900 + 12000 * v });
  if (Math.random() < 0.55)
    take('crackle', l, t + 0.35 + Math.random() * 0.3, 0.5 * v, 0.9 + Math.random() * 0.25, { pri: 1 });
}
/* the small shells inside a big one, and strobes */
export function pop(x, y, z, v) {
  if (!ok()) return;
  const d = earTo(x, y, z);
  take('boom', lane(x, y, z), late_(d), 0.3 * v * loud(d), 1.7 + Math.random() * 0.5, { hz: 6000 });
}
export function crackle(x, y, z) {
  if (!ok()) return;
  const d = earTo(x, y, z);
  take('crackle', lane(x, y, z), late_(d), 0.5 * loud(d), 0.9 + Math.random() * 0.3);
}

/* reached from modules that load before this one */
provide({
  whoosh,
  boom
});
