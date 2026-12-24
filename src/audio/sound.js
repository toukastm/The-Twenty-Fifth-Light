import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { R, RI, clamp, rand } from '../core/kit.js';
import { camera } from '../engine/renderer.js';
import { P } from '../player/input.js';

/* ---------- sound (all synthesised, no files) ---------- */
export let AC = null;
export let master = null;
export let musBus = null;
export let sfxBus = null;
export let cardBus = null;
live.muted = false;
export let noiseBuf = null;
const KS = {};
export function impulse(sec) {
  const sr = AC.sampleRate,
    n = (sr * sec) | 0,
    b = AC.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++)
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8) * (i < sr * 0.01 ? i / (sr * 0.01) : 1);
  }
  return b;
}
export function audioInit() {
  if (AC) {
    if (AC.state !== 'running') AC.resume().catch(() => {});
    return;
  }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    return;
  }
  master = AC.createGain();
  master.gain.value = live.muted ? 0 : 0.9;
  master.connect(AC.destination);
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.connect(master);
  /* the card's room: a dry path and a soft convolution reverb */
  const dry = AC.createGain();
  dry.gain.value = 0.85;
  dry.connect(comp);
  const cv = AC.createConvolver();
  cv.buffer = impulse(3.4);
  const wet = AC.createGain();
  wet.gain.value = 0.42;
  cv.connect(wet);
  wet.connect(comp);
  /* townBus: everything the town plays (background music, gift carols) passes here, so the cathedral can fade it */
  cardBus = AC.createGain();
  live.townBus = AC.createGain();
  cardBus.connect(live.townBus);
  live.townBus.connect(dry);
  live.townBus.connect(cv);
  musBus = AC.createGain();
  musBus.gain.value = 0.7;
  musBus.connect(cardBus);
  sfxBus = AC.createGain();
  sfxBus.gain.value = 0.55;
  sfxBus.connect(comp);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(late.musicTick, 75);
  AC.resume().catch(() => {});
}
export function tone(f, t0, dur, vol, type, dest) {
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type || 'sine';
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(dest || sfxBus);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}
export function bell(f, t0, vol, dest) {
  tone(f, t0, 1.5, vol, 'sine', dest);
  tone(f * 2.005, t0, 0.6, vol * 0.32, 'sine', dest);
  tone(f * 3.99, t0, 0.22, vol * 0.1, 'sine', dest);
}
export function noise(t0, dur, vol, freq, type, dest) {
  const s = AC.createBufferSource();
  s.buffer = noiseBuf;
  const f = AC.createBiquadFilter();
  f.type = type || 'lowpass';
  f.frequency.value = freq;
  const g = AC.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f);
  f.connect(g);
  g.connect(dest || sfxBus);
  s.start(t0);
  s.stop(t0 + dur + 0.05);
}
export const ok = () => AC && !live.muted && AC.state === 'running';
export function chime() {
  if (!ok()) return;
  const t = AC.currentTime;
  bell(1046.5, t, 0.12);
  bell(1568, t + 0.09, 0.1);
}
export function wishSound() {
  if (!ok()) return;
  const t = AC.currentTime;
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, t + i * 0.07, 0.08));
}
export function stepSound() {
  if (!ok()) return;
  const t = AC.currentTime;
  if (P.house) tone(R(150, 190), t, 0.07, 0.05, 'triangle');
  else noise(t, 0.09, 0.07, R(700, 1300));
}
export function jumpSound() {
  if (!ok()) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.frequency.setValueAtTime(330, t);
  o.frequency.exponentialRampToValueAtTime(660, t + 0.14);
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  o.connect(g);
  g.connect(sfxBus);
  o.start(t);
  o.stop(t + 0.25);
}
function busBell() {
  if (!ok()) return;
  const t = AC.currentTime;
  bell(1318, t, 0.1);
  bell(1318, t + 0.22, 0.1);
}

/* fireworks: a rising whistle at launch; at the burst a crack, a deep thump, a rolling boom with an echo, and often a crackle.
   Loudness and left/right follow where the burst is from the camera, and far bursts are heard a moment late. */
export let fwBus = null,
  fwVerb = null,
  noiseLong = null;
export function fwInit() {
  if (fwBus) return;
  const sr = AC.sampleRate;
  noiseLong = AC.createBuffer(1, (sr * 2.5) | 0, sr);
  const d = noiseLong.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    b = 0.97 * b + 0.03 * w;
    d[i] = w * 0.6 + b * 3;
  }
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.ratio.value = 6;
  comp.attack.value = 0.002;
  comp.release.value = 0.25;
  comp.connect(master);
  fwBus = AC.createGain();
  fwBus.gain.value = 0.95;
  fwBus.connect(comp);
  fwVerb = AC.createConvolver();
  fwVerb.buffer = impulse(2.8);
  const wet = AC.createGain();
  wet.gain.value = 0.5;
  fwVerb.connect(wet);
  wet.connect(comp);
}
const _fwv = new THREE.Vector3(),
  _fwr = new THREE.Vector3();
export function fwSpot(x, y, z) {
  _fwv.set(x - camera.position.x, y - camera.position.y, z - camera.position.z);
  const d = _fwv.length() || 1;
  camera.matrixWorld.extractBasis(_fwr, _m3u, _m3v);
  const pan = clamp(_fwv.dot(_fwr) / d, -1, 1) * 0.8;
  return { d, vol: clamp(30 / (d + 6), 0.12, 1), pan };
}
const _m3v = new THREE.Vector3(),
  _m3u = new THREE.Vector3();
export function fwOut(pan, verb) {
  const g = AC.createGain();
  let node = g;
  if (AC.createStereoPanner) {
    const p = AC.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(fwBus);
    if (verb) {
      const s = AC.createGain();
      s.gain.value = verb;
      p.connect(s);
      s.connect(fwVerb);
    }
  } else {
    g.connect(fwBus);
    if (verb) {
      const s = AC.createGain();
      s.gain.value = verb;
      g.connect(s);
      s.connect(fwVerb);
    }
  }
  return node;
}
export function fwNoise(t0, dur, vol, type, f0, f1, out, attack) {
  const s = AC.createBufferSource();
  s.buffer = noiseLong;
  const f = AC.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, t0);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + (attack || 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f);
  f.connect(g);
  g.connect(out);
  s.start(t0, Math.random() * 0.4);
  s.stop(t0 + dur + 0.05);
}
export function whoosh(r) {
  if (!ok()) return;
  fwInit();
  const sp = fwSpot(r.x, 8, r.z),
    t = AC.currentTime,
    out = fwOut(sp.pan, 0.25),
    dur = r.fuse * 0.95;
  fwNoise(t, 0.5, 0.12 * sp.vol, 'bandpass', 900, 2600, out, 0.02); // the launch "fssh"
  if (rand() < 0.55) {
    const o = AC.createOscillator(),
      g = AC.createGain(),
      lfo = AC.createOscillator(),
      lg = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(R(700, 1000), t + 0.05);
    o.frequency.exponentialRampToValueAtTime(R(2200, 3000), t + dur);
    lfo.frequency.value = R(16, 24);
    lg.gain.value = 40;
    lfo.connect(lg);
    lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05 * sp.vol, t + 0.15);
    g.gain.setValueAtTime(0.05 * sp.vol, t + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }
}
export function boom(r) {
  if (!ok()) return;
  fwInit();
  const sp = fwSpot(r.x, r.y, r.z),
    v = sp.vol,
    t = AC.currentTime + Math.min(sp.d / 340, 0.35),
    out = fwOut(sp.pan, 0.55);
  fwNoise(t, 0.09, 0.9 * v, 'highpass', 1400, 0, out, 0.001); // the crack
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(R(95, 120), t);
  o.frequency.exponentialRampToValueAtTime(34, t + 0.5);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1.0 * v, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.8);
  fwNoise(t, R(1.6, 2.2), 0.75 * v, 'lowpass', R(1800, 2600), 200, out, 0.006); // the rolling boom
  if (rand() < 0.6) {
    const n = RI(22, 40);
    for (let k = 0; k < n; k++) {
      const tk = t + R(0.35, 1.9);
      fwNoise(tk, R(0.012, 0.035), R(0.06, 0.22) * v, 'highpass', R(2500, 5000), 0, out, 0.001);
    }
  }
} // crackle
/* the card's instruments: a plucked string (Karplus-Strong), a celesta and sleigh bells */
function ksBuf(f) {
  const key = f.toFixed(2);
  if (KS[key]) return KS[key];
  const sr = AC.sampleRate,
    N = Math.max(2, Math.round(sr / f)),
    T60 = Math.max(1.4, 3.4 - f / 350),
    len = Math.floor(sr * Math.min(4.5, T60 + 0.4));
  const b = AC.createBuffer(1, len, sr),
    d = b.getChannelData(0),
    q = new Float32Array(N);
  let lp = 0;
  for (let i = 0; i < N; i++) {
    lp += (Math.random() * 2 - 1 - lp) * 0.5;
    q[i] = lp;
  }
  const rho = Math.pow(0.001, 1 / (f * T60));
  let ix = 0,
    pk = 0;
  for (let i = 0; i < len; i++) {
    const a = q[ix],
      nx = q[(ix + 1) % N];
    d[i] = a;
    q[ix] = rho * 0.5 * (a + nx);
    ix = (ix + 1) % N;
    const v = Math.abs(a);
    if (v > pk) pk = v;
  }
  const fo = sr * 0.25;
  for (let i = 0; i < len; i++) {
    let g = 1 / (pk || 1);
    if (i < sr * 0.003) g *= i / (sr * 0.003);
    if (i > len - fo) g *= (len - i) / fo;
    d[i] *= g;
  }
  return (KS[key] = b);
}
export function pluck(f, vel, pan, delay, bright, dest) {
  if (!ok()) return;
  const s = AC.createBufferSource();
  s.buffer = ksBuf(f);
  const lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = (900 + f * 3.2) * bright;
  lp.Q.value = 0.4;
  const body = AC.createBiquadFilter();
  body.type = 'peaking';
  body.frequency.value = 220;
  body.gain.value = 4;
  body.Q.value = 1;
  const g = AC.createGain();
  g.gain.value = vel;
  s.connect(lp);
  lp.connect(body);
  body.connect(g);
  if (AC.createStereoPanner) {
    const p = AC.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    g.connect(p);
    p.connect(dest);
  } else g.connect(dest);
  s.start(AC.currentTime + delay);
}
export function cel(f, when, vel, dur, dest) {
  if (!ok()) return;
  const t = AC.currentTime + when;
  [
    [1, 1, dur],
    [2, 0.32, dur * 0.5],
    [4, 0.09, dur * 0.25]
  ].forEach(([m, a, d]) => {
    const o = AC.createOscillator(),
      g = AC.createGain();
    o.type = 'sine';
    o.frequency.value = f * m * (m > 1 ? 1.002 : 1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * a, t + 0.004);
    g.gain.exponentialRampToValueAtTime(vel * a * 0.35, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + d + 0.05);
  });
}
export function jingle(vel, pan, dest, delay) {
  if (!ok()) return;
  const t0 = AC.currentTime + (delay || 0);
  let out = dest;
  if (AC.createStereoPanner) {
    const p = AC.createStereoPanner();
    p.pan.value = pan;
    p.connect(out);
    out = p;
  }
  const n = 3 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const t = t0 + Math.random() * 0.045,
      f = 2600 + Math.random() * 1700;
    [
      [1, 1, 0.22],
      [1.51, 0.55, 0.16],
      [2.34, 0.3, 0.1],
      [3.1, 0.15, 0.07]
    ].forEach(([m, a, d]) => {
      const o = AC.createOscillator(),
        g = AC.createGain();
      o.type = 'sine';
      o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(((vel * a) / n) * 1.6, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + d + 0.03);
    });
  }
  noise(t0, 0.07, vel * 0.35, 6500, 'highpass', out);
}
export function giftChime() {
  if (!ok()) return;
  [698.46, 880, 1046.5, 1396.91, 1760].forEach((f, i) => cel(f, i * 0.06, 0.06, 1.2, cardBus));
  jingle(0.1, 0, cardBus);
}

/* reached from modules that load before this one */
provide({
  busBell,
  whoosh,
  boom
});
