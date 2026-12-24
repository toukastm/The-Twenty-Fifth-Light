/* The audio engine: one graph, built once, for everything that can be heard. No game knowledge (sound.js and
   ambience.js bring that).

     music ─ volume ─┬─────────────────► townBus ─► duck ─────┐
     cues ───────────┴► hall reverb ───────┘                  │
     effects ─────────────► volume ───────────────────────────┤
     outdoors, fireworks ► muffler (walls) ► volume ► duck ───┼─► glue ─► limiter ─► ceiling ─► master ─► speakers
     indoors beds ────────────────────────► volume ► duck ────┤
     choir and organ ─────► volume ───────────────────────────┤
     interface ───────────► volume ───────────────────────────┤
     every world sound ─ send ─► snow · street · room · minster ┘   (convolution; only the ones in use are connected)

   Loudness targets: music about -23 LUFS under the scene, effects peaking under -3 dBFS, master never above -1 dBTP. */
import { live } from '../core/live.js';
import { LOOP, TAKE, sample, seeded, toBuffer } from './synth.js';

export let AC = null,
  master = null,
  musBus = null,
  musWet = null,
  cardBus = null,
  sfxBus = null,
  outBus = null,
  ambBus = null,
  uiBus = null,
  choirBus = null,
  fwBus = null;
let offline = false;
const db = v => Math.pow(10, v / 20);

/* ---------- what the player chose, kept between visits ---------- */
const KEY = 'christmastown.sound.1';
export const VOL = { all: 1, music: 0.75, world: 0.75 };
live.muted = false;
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && typeof s === 'object') {
    for (const k in VOL) if (s[k] >= 0 && s[k] <= 1) VOL[k] = s[k];
    live.muted = !!s.muted;
  }
} catch (e) {}
export function keepSound() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...VOL, muted: live.muted }));
  } catch (e) {}
}
/* a slider moves in equal steps of loudness, not of amplitude */
const taper = v => (v <= 0 ? 0 : Math.pow(v, 1.7));
/* bus trims, set by measurement (tools/lab/listen.mjs) */
const TRIM = { music: db(2), cue: db(0), sfx: db(0), world: db(0), ui: db(0), choir: db(0), fw: db(11) };

/* ---------- the spaces: impulse responses written sample by sample ----------
   rt: seconds to fall by 60 dB below 250 Hz, up to 2.2 kHz, and above it. taps: early echoes [ms, gain, pan] */
const SPACES = {
  /* new snow swallows nearly everything; what comes back comes from far off */
  snow: {
    sec: 1.5,
    pre: 0.012,
    rise: 0.01,
    rt: [0.7, 0.5, 0.22],
    mix: [0.6, 1, 0.5],
    level: 0.3,
    taps: [
      [96, 0.35, -0.7],
      [171, 0.24, 0.8],
      [262, 0.14, -0.3]
    ]
  },
  /* two rows of house fronts, ten metres apart */
  street: {
    sec: 1.7,
    pre: 0.016,
    rise: 0.02,
    rt: [1.25, 1.0, 0.5],
    mix: [0.6, 1, 0.75],
    level: 0.42,
    taps: [
      [19, 0.8, -0.9],
      [31, 0.75, 0.9],
      [52, 0.5, -0.6],
      [68, 0.42, 0.65],
      [97, 0.28, -0.3],
      [139, 0.2, 0.35]
    ]
  },
  /* boards, beams, a rug */
  room: {
    sec: 0.7,
    pre: 0.003,
    rise: 0.003,
    rt: [0.55, 0.42, 0.24],
    mix: [0.8, 1, 0.6],
    level: 0.4,
    taps: [
      [5, 0.8, -0.5],
      [8.5, 0.7, 0.6],
      [13, 0.5, 0.1],
      [19, 0.35, -0.4]
    ]
  },
  /* a hundred and forty metres of stone. Dark: the air itself takes the top away */
  minster: {
    sec: 7.4,
    pre: 0.042,
    rise: 0.09,
    rt: [8.2, 6.4, 2.3],
    mix: [0.8, 1, 0.42],
    level: 0.75,
    taps: [
      [47, 0.3, -0.8],
      [63, 0.28, 0.8],
      [128, 0.22, 0.2],
      [211, 0.16, -0.35]
    ]
  },
  /* where the music is played: no place in the town */
  hall: {
    sec: 3.3,
    pre: 0.024,
    rise: 0.03,
    rt: [2.6, 2.7, 1.5],
    mix: [0.45, 1, 0.8],
    level: 0.5,
    taps: [
      [27, 0.3, -0.7],
      [39, 0.28, 0.7],
      [58, 0.2, 0]
    ]
  }
};
function impulseOf(S, rate, seed) {
  const n = Math.floor(S.sec * rate),
    pre = Math.floor(S.pre * rate),
    rise = Math.max(1, Math.floor(S.rise * rate)),
    k1 = 1 - Math.exp((-Math.PI * 2 * 250) / rate),
    k2 = 1 - Math.exp((-Math.PI * 2 * 2200) / rate),
    k0 = 1 - Math.exp((-Math.PI * 2 * 45) / rate),
    d = S.rt.map(t => Math.pow(0.001, 1 / (t * rate)));
  return [0, 1].map(c => {
    const o = new Float32Array(n),
      r = seeded(seed + c * 31);
    let lo = 0,
      mid = 0,
      dc = 0,
      [a, b, h] = S.mix;
    for (let i = 0; i + pre < n; i++) {
      const w = r() * 2 - 1;
      lo += k1 * (w - lo);
      mid += k2 * (w - mid);
      const y = lo * 2.2 * a + (mid - lo) * b + (w - mid) * h;
      dc += k0 * (y - dc);
      o[pre + i] = (y - dc) * (i < rise ? i / rise : 1);
      a *= d[0];
      b *= d[1];
      h *= d[2];
    }
    for (const [ms, g, pan] of S.taps) {
      const at = Math.floor((ms / 1000) * rate),
        v = g * 7 * (c ? 0.5 + pan / 2 : 0.5 - pan / 2);
      for (let i = 0; i < rate * 0.0016 && at + i < n; i++)
        o[at + i] += v * (r() * 2 - 1) * Math.exp(-i / (rate * 0.0005));
    }
    for (let i = 0; i < rate * 0.05; i++) o[n - 1 - i] *= i / (rate * 0.05);
    return o;
  });
}
const ROOMS = {},
  TUNED = {},
  USUAL_RATE = 48000,
  seedOf = i => 50 + i * 7;
/* The echoes of six rooms take a sixth of a second to work out, and sound may only begin with a click. So they are worked
   out beforehand, one at a time (engine/warm.js), for the usual rate; at 44.1 kHz a room is then a twelfth larger. */
export function* tuneRooms() {
  for (const [i, name] of Object.keys(SPACES).entries()) {
    TUNED[name] ||= impulseOf(SPACES[name], USUAL_RATE, seedOf(i));
    yield;
  }
}
export let spaceIn = null,
  hallIn = null;
const SPACE = { snow: 1, street: 0, room: 0, minster: 0, wet: 1, echo: 0 }; // what is wanted now
function makeRoom(name, seed) {
  const S = SPACES[name],
    into = AC.createGain(),
    cv = AC.createConvolver(),
    out = AC.createGain();
  const ready = Math.abs(AC.sampleRate / USUAL_RATE - 1) < 0.1 && TUNED[name];
  cv.buffer = toBuffer(ready || impulseOf(S, AC.sampleRate, seed), AC.sampleRate);
  delete TUNED[name];
  into.gain.value = name === 'hall' ? 1 : 0;
  out.gain.value = S.level;
  into.connect(cv);
  cv.connect(out);
  return { into, cv, out, w: 0, on: name === 'hall', idle: 0, sec: S.sec };
}
/* cross-fade the world's reverberation. A convolver nobody needs is taken out of the graph once its tail has rung out */
export function setSpace(snow, street, room, minster, wet, dt) {
  if (!AC) return;
  SPACE.snow = snow;
  SPACE.street = street;
  SPACE.room = room;
  SPACE.minster = minster;
  SPACE.wet = wet;
  for (const k in ROOMS) {
    if (k === 'hall') continue;
    const r = ROOMS[k],
      want = SPACE[k] * wet;
    if (Math.abs(want - r.w) > 0.004 || (want === 0 && r.w !== 0)) {
      r.w = want;
      r.into.gain.setTargetAtTime(want, AC.currentTime, 0.35);
    }
    if (want > 0.002) {
      r.idle = 0;
      if (!r.on) {
        r.on = true;
        spaceIn.connect(r.into);
        r.out.connect(MIX.in);
      }
    } else if (r.on && (r.idle += dt) > r.sec + 2) {
      r.on = false;
      spaceIn.disconnect(r.into);
      r.out.disconnect();
    }
  }
  const e = 0.75 * street + 0.35 * snow;
  if (Math.abs(e - SPACE.echo) > 0.01) echo.gain.setTargetAtTime((SPACE.echo = e), AC.currentTime, 0.5);
}

/* ---------- building the graph ---------- */
const MIX = {};
let echo = null;
/* a DynamicsCompressor always adds make-up gain, by the formula in the specification; this takes it off again */
const unmake = (threshold, ratio) => Math.pow(10, (threshold * (1 - 1 / ratio) * 0.6) / 20);
function compressor(threshold, ratio, knee, attack, release) {
  const c = AC.createDynamicsCompressor(),
    g = AC.createGain();
  c.threshold.value = threshold;
  c.ratio.value = ratio;
  c.knee.value = knee;
  c.attack.value = attack;
  c.release.value = release;
  g.gain.value = unmake(threshold + knee * 0.5, ratio);
  c.connect(g);
  return { in: c, out: g };
}
export const G = (v = 1) => {
  const g = AC.createGain();
  g.gain.value = v;
  return g;
};
export const awake = () => !!AC && (offline || AC.state === 'running');
/* attach(ctx): build everything in a context. The game does it once; the laboratory does it again for each rendering */
export function attach(ctx) {
  AC = ctx;
  offline = typeof ctx.startRendering === 'function';
  VOICES.clear();
  SLOTS.length = 0;
  /* the way out: glue, limiter, and a curve that bends the last peaks under -1 dBTP whatever happens */
  const glue = compressor(-22, 1.7, 12, 0.02, 0.28),
    lim = compressor(-5, 20, 0, 0.0015, 0.11),
    curve = AC.createWaveShaper(),
    N = 2049,
    t = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * 2 - 1,
      a = Math.abs(x);
    t[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.25 * Math.tanh((a - 0.6) / 0.25));
  }
  curve.curve = t;
  curve.oversample = '4x';
  master = G(live.muted ? 0 : taper(VOL.all));
  MIX.in = glue.in;
  glue.out.connect(lim.in);
  lim.out.connect(curve);
  curve.connect(master);
  master.connect(AC.destination);

  /* reverberation */
  spaceIn = G();
  for (const [i, k] of Object.keys(SPACES).entries()) ROOMS[k] = makeRoom(k, seedOf(i));
  hallIn = ROOMS.hall.into;

  /* music and musical cues. townBus is what the minster fades when its own music takes over */
  live.townBus = G();
  MIX.musicDuck = G();
  live.townBus.connect(MIX.musicDuck);
  MIX.musicDuck.connect(MIX.in);
  ROOMS.hall.out.connect(live.townBus);
  musBus = G(taper(VOL.music) * TRIM.music);
  musWet = G(taper(VOL.music) * TRIM.music);
  musBus.connect(live.townBus);
  musWet.connect(hallIn);
  cardBus = G(TRIM.cue); // not under the music's slider: the story's bells must be heard to be answered
  cardBus.connect(live.townBus);
  const cs = G(0.5);
  cardBus.connect(cs);
  cs.connect(hallIn);

  /* effects near the player, and the interface */
  sfxBus = G(TRIM.sfx);
  sfxBus.connect(MIX.in);
  const ss = G(0.34);
  sfxBus.connect(ss);
  ss.connect(spaceIn);
  uiBus = G(TRIM.ui);
  uiBus.connect(MIX.in);
  const us = G(0.22);
  uiBus.connect(us);
  us.connect(hallIn);

  /* the world outside, heard through walls when she is indoors; and the world inside */
  MIX.world = G(taper(VOL.world) * TRIM.world);
  MIX.worldDuck = G();
  MIX.world.connect(MIX.worldDuck);
  MIX.worldDuck.connect(MIX.in);
  MIX.wall = AC.createBiquadFilter();
  MIX.wall.type = 'lowpass';
  MIX.open = Math.min(20000, AC.sampleRate * 0.49);
  MIX.wall.frequency.value = MIX.open;
  MIX.wall.Q.value = 0;
  MIX.wallGain = G();
  outBus = G();
  outBus.connect(MIX.wall);
  MIX.wall.connect(MIX.wallGain);
  MIX.wallGain.connect(MIX.world);
  ambBus = G();
  ambBus.connect(MIX.world);

  /* choir and organ: their own bus, so the town can fall silent round them */
  choirBus = G(TRIM.choir);
  choirBus.connect(MIX.in);

  /* fireworks: a bus of their own with the echo off the house fronts, three walls at three distances */
  fwBus = G(TRIM.fw);
  const fc = compressor(-12, 4, 6, 0.003, 0.25);
  fwBus.connect(fc.in);
  MIX.fwOut = G(1.7);
  fc.out.connect(MIX.fwOut);
  MIX.fwOut.connect(MIX.wall);
  echo = G((SPACE.echo = 0.4));
  fc.out.connect(echo);
  for (const [sec, hz, g, pan] of [
    [0.19, 1500, 0.34, -0.75],
    [0.34, 1000, 0.24, 0.8],
    [0.61, 640, 0.16, -0.2]
  ]) {
    const d = AC.createDelay(1),
      f = AC.createBiquadFilter(),
      v = G(g);
    d.delayTime.value = sec;
    f.type = 'lowpass';
    f.frequency.value = hz;
    echo.connect(d);
    d.connect(f);
    f.connect(v);
    panned(v, pan).connect(MIX.wall);
  }
  for (let i = 0; i < 16; i++) SLOTS.push(makeSlot());
  MIX.duck = { m: 1, w: 1 };
  MIX.inside = -1;
}
/* a node panned left or right, where the browser can do it */
export function panned(node, pan) {
  if (!pan || !AC.createStereoPanner) return node;
  const p = AC.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  node.connect(p);
  return p;
}

/* ---------- volume, ducking, walls ---------- */
export function setVolumes() {
  if (!AC) return;
  const t = AC.currentTime;
  master.gain.setTargetAtTime(live.muted ? 0 : taper(VOL.all), t, 0.05);
  for (const b of [musBus, musWet]) b.gain.setTargetAtTime(taper(VOL.music) * TRIM.music, t, 0.08);
  MIX.world.gain.setTargetAtTime(taper(VOL.world) * TRIM.world, t, 0.08);
}
/* duck(music, world): 1 is open. Down in a quarter of a second, back up slowly */
export function duck(m, w) {
  if (!AC) return;
  const D = MIX.duck,
    t = AC.currentTime;
  if (Math.abs(D.m - m) > 0.01) {
    MIX.musicDuck.gain.setTargetAtTime(m, t, m < D.m ? 0.14 : 0.65);
    D.m = m;
  }
  if (Math.abs(D.w - w) > 0.01) {
    MIX.worldDuck.gain.setTargetAtTime(w, t, w < D.w ? 0.16 : 0.8);
    D.w = w;
  }
}
/* 0 outdoors, 1 in a house with the door shut, a little more in the minster */
export function setWalls(k) {
  if (!AC || Math.abs(MIX.inside - k) < 0.01) return;
  MIX.inside = k;
  const t = AC.currentTime;
  MIX.wall.frequency.setTargetAtTime(MIX.open * Math.pow(0.019, Math.min(1, k)), t, 0.12);
  MIX.wallGain.gain.setTargetAtTime(1 - 0.62 * Math.min(1.2, k), t, 0.12);
}

/* ---------- the listener ---------- */
export const EAR = { x: 0, y: 0, z: 0, set: false };
const face = { x: 0, y: 0, z: -1, ux: 0, uy: 1, uz: 0 };
/* position and orientation glide towards the camera's, except on a cut. Writes numbers only: nothing is allocated */
export function listen(x, y, z, fx, fy, fz, ux, uy, uz, dt) {
  if (!AC) return;
  const cut = !EAR.set || Math.hypot(x - EAR.x, y - EAR.y, z - EAR.z) > 12,
    k = cut ? 1 : 1 - Math.exp(-14 * dt),
    L = AC.listener;
  EAR.set = true;
  EAR.x += (x - EAR.x) * k;
  EAR.y += (y - EAR.y) * k;
  EAR.z += (z - EAR.z) * k;
  face.x += (fx - face.x) * k;
  face.y += (fy - face.y) * k;
  face.z += (fz - face.z) * k;
  face.ux += (ux - face.ux) * k;
  face.uy += (uy - face.uy) * k;
  face.uz += (uz - face.uz) * k;
  if (L.positionX) {
    L.positionX.value = EAR.x;
    L.positionY.value = EAR.y;
    L.positionZ.value = EAR.z;
    L.forwardX.value = face.x;
    L.forwardY.value = face.y;
    L.forwardZ.value = face.z;
    L.upX.value = face.ux;
    L.upY.value = face.uy;
    L.upZ.value = face.uz;
  } else {
    L.setPosition(EAR.x, EAR.y, EAR.z); // Firefox
    L.setOrientation(face.x, face.y, face.z, face.ux, face.uy, face.uz);
  }
}
export const earTo = (x, y, z) => Math.hypot(x - EAR.x, y - EAR.y, z - EAR.z);
/* left -1 … right 1, for things too far or too many for a panner each */
export function earPan(x, y, z) {
  const rx = face.y * face.uz - face.z * face.uy,
    ry = face.z * face.ux - face.x * face.uz,
    rz = face.x * face.uy - face.y * face.ux;
  return ((x - EAR.x) * rx + (y - EAR.y) * ry + (z - EAR.z) * rz) / (earTo(x, y, z) || 1);
}

/* ---------- places in the world: a pool of panners ---------- */
const SLOTS = [];
export const LIMIT = { hrtf: 6, voices: 72, loops: 6, near: 14 }; // lowered on weaker machines (ambience.js)
function makeSlot() {
  const s = {
    in: G(),
    air: AC.createBiquadFilter(),
    pan: AC.createPanner(),
    send: G(0),
    until: -1,
    held: false,
    pri: 0,
    bus: null,
    fine: false
  };
  s.air.type = 'lowpass';
  s.air.Q.value = 0;
  s.pan.panningModel = 'equalpower';
  s.pan.distanceModel = 'inverse';
  s.in.connect(s.air);
  s.air.connect(s.pan);
  s.air.connect(s.send);
  s.send.connect(spaceIn);
  return s;
}
export function moveSlot(s, x, y, z) {
  const p = s.pan;
  if (p.positionX) {
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
  } else p.setPosition(x, y, z);
}
/* how far off something is decides its colour and how much of it arrives by way of the walls */
export function airSlot(s, d, wet) {
  s.air.frequency.value = Math.max(700, 19000 * Math.exp(-d / 55));
  s.send.gain.value = wet * Math.min(1, s.pan.refDistance / Math.max(s.pan.refDistance, d * 0.45));
}
/* place(): a panner for one sound (or `held` for a continuing one). Near sounds get the head-related model, far ones the
   cheap one. ref is the distance at which the sound has its own loudness; it halves with each doubling beyond */
export function place(x, y, z, { bus = outBus, ref = 3, roll = 1, wet = 0.5, dur = 1, pri = 1, held = false } = {}) {
  const now = AC.currentTime;
  let best = null;
  for (const s of SLOTS) {
    if (s.held) continue;
    if (s.until <= now) {
      best = s;
      break;
    }
    if (s.pri < pri && (!best || s.pri < best.pri || (s.pri === best.pri && s.until < best.until))) best = s;
  }
  if (!best) return null;
  const d = earTo(x, y, z);
  best.held = held;
  best.pri = pri;
  best.until = held ? Infinity : now + dur + 0.1;
  let fine = 0;
  for (const s of SLOTS) if (s !== best && s.fine && s.until > now) fine++;
  best.fine = d < LIMIT.near && fine < LIMIT.hrtf;
  const model = best.fine ? 'HRTF' : 'equalpower';
  if (best.pan.panningModel !== model) best.pan.panningModel = model;
  best.pan.refDistance = ref;
  best.pan.rolloffFactor = roll;
  if (best.bus !== bus) {
    if (best.bus) best.pan.disconnect();
    best.pan.connect(bus);
    best.bus = bus;
  }
  best.in.gain.cancelScheduledValues(0);
  best.in.gain.value = 1;
  moveSlot(best, x, y, z);
  airSlot(best, d, wet);
  return best;
}
export function freeSlot(s) {
  s.held = false;
  s.until = AC.currentTime + 0.5;
}

/* ---------- voices ----------
   Every source goes through here. When it ends its nodes are taken apart; when there are too many, the least important
   and oldest gives way, in thirty milliseconds, so that it is not a click */
export const VOICES = new Set();
export function begin(src, g, t0, end, pri = 1, extra = null, offset = 0) {
  if (VOICES.size >= LIMIT.voices) {
    let v = null;
    for (const o of VOICES)
      if (o.pri >= 0 && o.pri <= pri && (!v || o.pri < v.pri || (o.pri === v.pri && o.t0 < v.t0))) v = o;
    if (!v) {
      for (const n of [src, g, ...(extra || [])]) n.disconnect();
      return false;
    }
    hush(v);
  }
  const v = { src, g, extra, pri, t0, end };
  VOICES.add(v);
  src.onended = () => drop(v);
  src.start(t0, offset);
  if (end < 1e9) src.stop(end);
  return v;
}
function drop(v) {
  if (!VOICES.delete(v)) return;
  v.src.onended = null;
  v.src.disconnect();
  v.g.disconnect();
  if (v.extra) for (const n of v.extra) n.disconnect();
}
export function hush(v, tau = 0.012) {
  const t = AC.currentTime;
  if (v.t0 > t) {
    try {
      v.src.stop(t);
    } catch (e) {}
    drop(v);
    return;
  }
  v.pri = -1;
  v.g.gain.cancelScheduledValues(t);
  v.g.gain.setTargetAtTime(0, t, tau);
  try {
    v.src.stop(t + tau * 6);
  } catch (e) {
    drop(v);
  }
}
/* some browsers lose an `ended` event when a context is suspended; nothing may outlive its end by more than a few seconds */
export function reap() {
  if (!AC) return;
  const t = AC.currentTime;
  for (const v of VOICES) if (v.end + 3 < t) drop(v);
}

/* one take of a noise. Never the same take twice running */
const lastTake = {};
export function take(name, out, t, vol, rate = 1, { pri = 1, pan = 0, hz = 0, type = 'lowpass' } = {}) {
  const a = TAKE[name];
  if (!a || !out) return null;
  let i = Math.floor(Math.random() * a.length);
  if (a.length > 1 && i === lastTake[name]) i = (i + 1) % a.length;
  lastTake[name] = i;
  const s = AC.createBufferSource(),
    g = G(vol),
    extra = [];
  s.buffer = a[i];
  s.playbackRate.value = rate;
  let head = s;
  if (hz) {
    const f = AC.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    s.connect(f);
    extra.push(f);
    head = f;
  }
  head.connect(g);
  const p = panned(g, pan);
  if (p !== g) extra.push(p);
  p.connect(out);
  begin(s, g, Math.max(t, AC.currentTime), t + a[i].duration / rate, pri, extra);
  return s;
}
/* a struck or plucked note. null: the instrument is not ready yet; false: too much is sounding already */
export function strike(name, hz, t, vol, out, dur = 0, pri = 2) {
  const q = sample(name, hz);
  if (!q) return null;
  const s = AC.createBufferSource(),
    g = G(vol),
    rate = hz / q.hz,
    end = t + (dur ? Math.min(dur, q.buf.duration / rate) : q.buf.duration / rate);
  s.buffer = q.buf;
  s.playbackRate.value = rate;
  if (dur && dur < q.buf.duration / rate) {
    g.gain.setValueAtTime(vol, Math.max(t, end - 0.16 - dur * 0.2));
    g.gain.setTargetAtTime(0, Math.max(t, end - 0.16 - dur * 0.2), 0.05 + dur * 0.04);
  }
  s.connect(g);
  g.connect(out);
  return begin(s, g, Math.max(t, AC.currentTime), end + 0.05, pri);
}
/* a bowed, blown or sung note: rises, holds, and is let go. open: the filter follows the breath */
export function sustain(name, hz, t, dur, vol, out, { a = 0.3, r = 0.5, open = 0, pri = 3 } = {}) {
  const q = sample(name, hz);
  if (!q) return null;
  const s = AC.createBufferSource(),
    g = G(0),
    rate = hz / q.hz,
    n = AC.currentTime,
    t0 = Math.max(t, n),
    up = Math.min(a, dur * 0.6),
    extra = [];
  s.buffer = q.buf;
  s.loop = true;
  s.playbackRate.value = rate;
  g.gain.setValueAtTime(0, t0);
  g.gain.setTargetAtTime(vol, t0, up / 2.6);
  g.gain.setTargetAtTime(0, t0 + dur, r / 3.2);
  let head = s;
  if (open) {
    const f = AC.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0;
    f.frequency.setValueAtTime(open * 0.32, t0);
    f.frequency.setTargetAtTime(open, t0, up / 1.8);
    f.frequency.setTargetAtTime(open * 0.3, t0 + dur * 0.8, r / 2);
    s.connect(f);
    extra.push(f);
    head = f;
  }
  head.connect(g);
  g.connect(out);
  return begin(s, g, t0, t0 + dur + r * 2.2, pri, extra, Math.random() * q.buf.duration * 0.9);
}
/* a bed: a loop that plays until told otherwise. rate and gain are the caller's to move */
export function bed(name, out) {
  const b = LOOP[name];
  if (!b) return null;
  const s = AC.createBufferSource(),
    g = G(0);
  s.buffer = b;
  s.loop = true;
  s.connect(g);
  g.connect(out);
  s.start(AC.currentTime, Math.random() * b.duration * 0.8);
  return { s, g, v: 0 };
}
export function endBed(b, tau = 0.4) {
  const t = AC.currentTime;
  b.g.gain.setTargetAtTime(0, t, tau);
  b.s.onended = () => {
    b.s.disconnect();
    b.g.disconnect();
  };
  b.s.stop(t + tau * 6);
}
/* for tests: everything that is measurable about the graph right now */
export const audioState = () => ({
  voices: VOICES.size,
  slots: SLOTS.filter(s => s.held || s.until > AC.currentTime).length,
  hrtf: SLOTS.filter(s => s.fine && s.until > AC.currentTime).length,
  rooms: Object.keys(ROOMS).filter(k => ROOMS[k].on)
});
