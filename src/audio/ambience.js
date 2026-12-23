/* The town breathing: wind, falling snow, people at the market, fires, clocks, the pond, an owl, the tram, the sleigh.
   Everything here obeys STORY.flow, the speed of the world's clock. At 0 the town is held: no wind, no snow, no fire, only
   a thin high tone and whatever she herself does, dry, with hardly an echo. When time runs again (chapter three) the
   layers come back one behind another: snow, then wind, then the near things, then the far ones. */
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $, clamp } from '../core/kit.js';
import { BND, MAP } from '../core/collision.js';
import { TICKS } from '../core/culling.js';
import { camera, perf } from '../engine/renderer.js';
import { A } from '../engine/lighting.js';
import { pavement } from '../world/streets.js';
import { STALLS } from '../world/scenery.js';
import { POND, GAZEBO } from '../world/parks.js';
import { HOUSES } from '../world/houses.js';
import { P, player } from '../player/input.js';
import { BUS } from '../world/bus.js';
import {
  AC,
  EAR,
  G,
  LIMIT,
  airSlot,
  ambBus,
  bed,
  duck,
  earTo,
  endBed,
  freeSlot,
  listen,
  moveSlot,
  outBus,
  place,
  setSpace,
  setWalls,
  strike,
  take
} from './engine.js';
import { foleyFrame } from './foley.js';
import { ok } from './sound.js';

const step = (x, a, b) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
const between = (a, b) => a + (b - a) * Math.random();

/* ---------- beds: loops without a place ---------- */
const BEDS = {};
let beddedIn = null; // the context they were made in; the laboratory makes new ones
function filterTo(out, type, hz, q) {
  const f = AC.createBiquadFilter(),
    g = G(0);
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  f.connect(g);
  g.connect(out);
  return { f, g, v: 0, hz };
}
function set(b, v, tau) {
  if (Math.abs(v - b.v) < 0.002 && !(v === 0 && b.v !== 0)) return;
  b.v = v;
  b.g.gain.setTargetAtTime(v, AC.currentTime, tau);
}
function tune(b, hz, tau) {
  if (Math.abs(hz - b.hz) < b.hz * 0.02) return;
  b.hz = hz;
  b.f.frequency.setTargetAtTime(hz, AC.currentTime, tau);
}
function bedFor(name, loop, out) {
  const b = BEDS[name];
  if (b) return b;
  return (BEDS[name] = bed(loop, out));
}
/* one wind, heard three ways: its body, the hiss in the branches, and the note it finds at a corner */
function wind() {
  if (BEDS.wind) return BEDS.wind;
  const s = bed('wind', outBus);
  if (!s) return null;
  const w = {
    s,
    body: filterTo(outBus, 'lowpass', 300, 0),
    hiss: filterTo(outBus, 'bandpass', 2600, 0.6),
    note: filterTo(outBus, 'bandpass', 620, 7)
  };
  s.g.disconnect();
  s.g.gain.value = 1;
  for (const k of ['body', 'hiss', 'note']) s.g.connect(w[k].f);
  return (BEDS.wind = w);
}
/* the held minute: a fifth, very high and very quiet, two of its three partials almost in tune with each other */
function held() {
  if (BEDS.held) return BEDS.held;
  const g = G(0),
    os = [];
  g.connect(ambBus);
  for (const [f, v] of [
    [1760, 0.5],
    [2637, 0.3],
    [2637.4, 0.3],
    [5274, 0.08]
  ]) {
    const o = AC.createOscillator(),
      m = G(v);
    o.frequency.value = f;
    o.connect(m);
    m.connect(g);
    o.start();
    os.push(o);
  }
  return (BEDS.held = { g, os, v: 0, idle: 0 });
}
/* once time runs it is not needed again for a long while */
function letGo(b, dt) {
  set(b, 0, 1.2);
  if ((b.idle += dt) < 9) return;
  for (const o of b.os) o.stop();
  b.g.disconnect();
  delete BEDS.held;
}

/* ---------- things with a place ----------
   LOOPED ones are given a panner while they are near enough and among the few most audible; the others speak now and then */
const LOOPED = [],
  SPOKEN = [];
const FIRE = { loop: 'fire', ref: 1.7, range: 24, pri: 3, wet: 0.35, vol: 0.55 };
const add = (o, x, y, z, more) => LOOPED.push({ ...o, x, y, z, d: 0, want: 0, b: null, s: null, rate: 1, ...more });
const tram = { x: 0, y: 1, z: 0, d0: 0 },
  sleigh = { x: 0, y: 0, z: 0, v: 0, on: 0, d0: 0 };
let hearthOf = null,
  hearthFloor = -1;
function layout() {
  for (const k of [1, 3]) add(FIRE, STALLS[k].x, 1.1, STALLS[k].z, { fuel: 'market', vol: 0.34 }); // hot wine, chestnuts
  add({ loop: 'tram', ref: 4.5, range: 60, pri: 4, wet: 0.4, vol: 0 }, 0, 1, 0, { of: tram, fuel: 'tram' });
  add({ loop: 'harness', ref: 7, range: 150, pri: 6, wet: 0.45, vol: 0 }, 0, 1, 0, { of: sleigh, fuel: 'harness' });
  add({ loop: 'runner', ref: 3.5, range: 40, pri: 4, wet: 0.2, vol: 0 }, 0, 0.2, 0, { of: sleigh, fuel: 'runner' });
  for (let i = 0; i < 2; i++) add(FIRE, 0, 1, 0, { fuel: 'hearth', off: true, bus: true });
  for (const h of HOUSES)
    if (h.special)
      SPOKEN.push({ kind: 'sign', x: h.doorPos.x, y: 3.4, z: h.doorPos.z, range: 19, next: between(2, 14) });
  for (const g of MAP.gates) SPOKEN.push({ kind: 'sign', x: g.x, y: 8.2, z: g.z, range: 30, next: between(2, 10) });
  SPOKEN.push({ kind: 'chime', x: GAZEBO.x, y: 2.6, z: GAZEBO.z, range: 24, next: 4 });
  SPOKEN.push({ kind: 'ping', x: POND.x, y: 0, z: POND.z, range: 46, next: 6 });
  for (const q of live.soundSpots || []) {
    if (q.kind === 'fire') add(FIRE, q.x, q.y, q.z, { fuel: 'fire' });
    else if (q.kind === 'crowd') CROWDS.push(q);
    else if (q.kind === 'water') SPOKEN.push({ kind: 'drip', x: q.x, y: q.y, z: q.z, range: 14, next: 1 });
    else if (q.kind === 'owl') OWLS.push([q.x, q.y, q.z]);
    else SPOKEN.push({ kind: q.kind, x: q.x, y: q.y, z: q.z, range: q.kind === 'clock' ? 9 : 20, next: between(0, 8) });
  }
}
const CROWDS = [];
const OWLS = [
  [BND.x0 - 16, 11, -40],
  [BND.x0 - 14, 12, 58],
  [BND.x1 + 15, 11, 20],
  [BND.x1 + 18, 13, -96],
  [-46, 12, BND.z1 + 15],
  [58, 11, BND.z1 + 17]
];
/* the fires of the house she is in, on the floor she is on */
function hearths() {
  if (P.house === hearthOf && P.floor === hearthFloor) return;
  hearthOf = P.house;
  hearthFloor = P.floor;
  const h = P.house,
    c = h ? Math.cos(h.ry) : 0,
    s = h ? Math.sin(h.ry) : 0;
  let boxes = [];
  if (h) boxes = h.asset.userData.wallColliders.filter(w => w.tag === 'hearth' && w.floor === P.floor);
  let i = 0;
  for (const e of LOOPED) {
    if (e.fuel !== 'hearth') continue;
    const b = boxes[i++];
    e.off = !b;
    if (!b) continue;
    const x = (b.box.min.x + b.box.max.x) / 2,
      z = (b.box.min.z + b.box.max.z) / 2;
    e.x = h.x + x * c + z * s;
    e.z = h.z - x * s + z * c;
    e.y = b.box.min.y + 0.5;
    if (e.s) moveSlot(e.s, e.x, e.y, e.z);
  }
}

/* what each kind of fire, wheel and runner is doing at this moment: 0 silent … 1 */
function fuel(e, flow, lit) {
  switch (e.fuel) {
    case 'market':
      return flow * lit;
    case 'fire':
      return flow * (0.3 + 0.7 * lit) * (P.active ? 0.5 : 1);
    case 'hearth':
      return e.off ? 0 : step(flow, 0.3, 0.9);
    case 'tram':
      return P.dom || late.STORY.lock ? 0.15 : (0.12 + 0.62 * clamp(BUS.speed / 6.2, 0, 1)) * (0.25 + 0.75 * flow);
    case 'harness':
      return sleigh.on * (0.1 + 0.62 * clamp(sleigh.v / 14, 0, 1));
    case 'runner':
      return sleigh.on * clamp(sleigh.v / 12, 0, 1) * clamp(1 - sleigh.y / 2.5, 0, 1) * 0.8;
  }
  return 0;
}
/* pitch from speed, and from whether it is coming or going */
function pitchOf(e, dt) {
  const o = e.of;
  if (!o) return 1;
  const go = clamp((e.d - e.dWas) / Math.max(dt, 0.01), -26, 26),
    bend = 340 / (340 + go * 1.4);
  if (e.fuel === 'tram') return (0.62 + 0.42 * clamp(BUS.speed / 6.2, 0, 1)) * bend;
  if (e.fuel === 'harness') return (0.78 + 0.3 * clamp(sleigh.v / 20, 0, 1)) * bend;
  return (0.8 + 0.5 * clamp(sleigh.v / 20, 0, 1)) * bend;
}
const byWant = (a, b) => b.want - a.want;
function looped(dt, flow, lit) {
  for (const e of LOOPED) {
    if (e.of) {
      e.x = e.of.x;
      e.y = e.of.y + 1;
      e.z = e.of.z;
    }
    e.dWas = e.d;
    e.d = earTo(e.x, e.y, e.z);
    const v = e.d < e.range ? fuel(e, flow, lit) : 0;
    e.now = v * clamp((e.range - e.d) / (e.range * 0.25), 0, 1);
    e.want = (e.now * (e.vol || 1) * e.ref) / Math.max(e.ref, e.d);
  }
  LOOPED.sort(byWant);
  for (let i = 0; i < LOOPED.length; i++) {
    const e = LOOPED[i],
      on = i < LIMIT.loops && e.want > 0.004;
    if (on && !e.s) {
      e.s = place(e.x, e.y, e.z, { bus: e.bus ? ambBus : outBus, ref: e.ref, wet: e.wet, held: true, pri: e.pri });
      if (e.s) e.b = bed(e.loop, e.s.in);
      if (e.s && !e.b) {
        freeSlot(e.s); // its sample is not made yet
        e.s = null;
      }
    }
    if (!e.s) continue;
    airSlot(e.s, e.d, e.wet);
    if (on) {
      e.b.v0 = e.now * (e.of ? 0.8 : e.vol);
      if (Math.abs(e.b.v0 - e.b.v) > 0.004) {
        e.b.v = e.b.v0;
        e.b.g.gain.setTargetAtTime(e.b.v, AC.currentTime, 0.2);
      }
      if (e.of) {
        const r = pitchOf(e, dt);
        if (Math.abs(r - e.rate) > 0.004) {
          e.rate = r;
          e.b.s.playbackRate.setTargetAtTime(r, AC.currentTime, 0.12);
        }
      }
    } else {
      endBed(e.b, 0.25);
      e.s.held = false;
      e.s.until = AC.currentTime + 1.6;
      e.s = e.b = null;
    }
  }
}

/* now and then */
const GLASS = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
let owlIn = 18,
  bellIn = 95;
function spoken(dt, flow, gust) {
  const out = !P.active;
  for (const e of SPOKEN) {
    if (earTo(e.x, e.y, e.z) > e.range) continue;
    if ((e.next -= dt * (e.kind === 'sign' || e.kind === 'chime' ? 0.3 + 1.6 * gust : 1)) > 0) continue;
    const near = step(flow, 0.55, 0.95);
    if (e.kind === 'sign') {
      e.next = between(5, 17);
      if (near < 0.5 || !out) continue;
      const s = place(e.x, e.y, e.z, { ref: 2.6, wet: 0.5, dur: 1.2, pri: 1 });
      if (s) take('creak', s.in, AC.currentTime, between(0.035, 0.075), between(0.8, 1.2), { pri: 1, hz: 3000 });
    } else if (e.kind === 'chime') {
      e.next = between(6, 15);
      if (near < 0.5 || !out) continue;
      const s = place(e.x, e.y, e.z, { ref: 3, wet: 0.7, dur: 4, pri: 1 });
      if (s)
        for (let i = 0, n = 2 + Math.floor(Math.random() * 3), t = AC.currentTime; i < n; i++, t += between(0.12, 0.5))
          strike('glass', GLASS[Math.floor(Math.random() * GLASS.length)] * 2, t, between(0.02, 0.05), s.in, 0, 1);
    } else if (e.kind === 'ping') {
      e.next = between(8, 23);
      if (near < 0.5 || !out) continue;
      const s = place(e.x + between(-6, 6), 0, e.z + between(-6, 6), { ref: 6, wet: 0.9, dur: 1.4, pri: 1 });
      if (s) take('ping', s.in, AC.currentTime, between(0.05, 0.14), between(0.65, 1.15), { pri: 1 });
    } else if (e.kind === 'drip') {
      e.next = between(1.2, 4);
      if (near < 0.5 || !out) continue;
      const s = place(e.x, e.y, e.z, { ref: 1.6, wet: 0.5, dur: 0.5, pri: 0 });
      if (s) strike('glass', between(1400, 2300), AC.currentTime, 0.03, s.in, 0.12, 0);
    } else if (e.kind === 'clock') {
      e.next = 1;
      if (near < 0.5) continue;
      const s = place(e.x, e.y, e.z, { ref: 1.6, wet: 0.3, dur: 0.2, pri: 1 });
      if (s) take('tick', s.in, AC.currentTime, 0.14, 1, { pri: 1 });
    }
  }
  if (flow < 0.97 || late.STORY.lock) return;
  if ((owlIn -= dt) < 0) {
    owlIn = between(26, 64);
    let o = OWLS[0];
    for (const q of OWLS) if (earTo(q[0], q[1], q[2]) < earTo(o[0], o[1], o[2])) o = q;
    const d = earTo(o[0], o[1], o[2]);
    if (out && d < 95) {
      const s = place(o[0] + between(-14, 14), o[1], o[2] + between(-14, 14), { ref: 22, wet: 1, dur: 4.2, pri: 2 });
      if (s) take('owl', s.in, AC.currentTime, 0.2, between(0.92, 1.06), { pri: 2 });
    }
  }
  /* the minster keeps the quarters, for those who are out late */
  if ((bellIn -= dt) < 0) {
    bellIn = between(140, 210);
    if (!P.dom && late.STORY.phase !== 'tree' && late.TOUR.phase === 'idle') {
      const s = place(0, 46, MAP.plots.cathedral.z + 22, { ref: 62, roll: 0.8, wet: 1, dur: 12, pri: 3 });
      if (s) strike('toll', 110, AC.currentTime + 0.1, 0.3, s.in, 0, 3);
    }
  }
}

/* Grandpa Chen's shop: five clocks, none of which has ever agreed with another. They start again one at a time */
const CLOCKS = [
  [-2.2, 1.9, -1.6, 1, 1],
  [2.1, 2.2, -2.2, 0.5, 1.35],
  [-2.6, 1.2, 1.4, 0.62, 1.18],
  [1.2, 2.4, 1.9, 0.86, 0.82],
  [0.2, 1.0, -2.6, 0.41, 1.6]
].map(([x, y, z, T, rate], i) => ({ x, y, z, T, rate, at: i * 0.13, tock: 0 }));
let shop = null;
function clocks(dt, flow) {
  if (!shop) shop = HOUSES.find(h => h.type === 'toys');
  if (!shop || P.house !== shop) return;
  const awake = step(flow, 0.5, 1) * CLOCKS.length;
  for (let i = 0; i < CLOCKS.length; i++) {
    const k = CLOCKS[i];
    if (i >= awake || (k.at -= dt) > 0) continue;
    k.at += k.T;
    if (k.at < 0) k.at = k.T;
    k.tock ^= 1;
    const s = place(shop.x + k.x, P.base + k.y, shop.z + k.z, { bus: ambBus, ref: 1.9, wet: 0.35, dur: 0.12, pri: 1 });
    if (s) take('tick', s.in, AC.currentTime, 0.22, k.rate * (k.tock ? 1 : 0.88), { pri: 1 });
  }
}

/* ---------- who may speak: words come first ---------- */
const dlg = $('#dlg'),
  capEl = $('#cap'),
  letterEl = $('#letter');
function manners() {
  let m = 1,
    w = 1;
  if (!dlg.hidden) {
    m = 0.56;
    w = 0.6;
  } else if (capEl.classList.contains('on')) {
    m = 0.64;
    w = 0.66;
  } else if (!letterEl.hidden) {
    m = 0.75;
    w = 0.6;
  }
  if (live.speaking) {
    m = Math.min(m, 0.38);
    w = Math.min(w, 0.6);
  }
  duck(m, w);
}

/* ---------- five times a second: where are we, and what does it sound like there ---------- */
let slow = 0,
  clk = 0,
  tier = -1;
const sp = { snow: 1, street: 0, room: 0, minster: 0, wet: 1 };
/* 'town', or one of the small separate scenes: 'sky' (over the world), 'desk', 'memory' */
function scene() {
  if (!late.ALT) return 'town';
  const { phase, cp } = late.STORY;
  if (phase === 'world') return 'sky';
  if (phase === 'last') return cp === 'desk' || cp === 'envelope' || cp === 'reading' ? 'desk' : 'sky';
  return 'memory';
}
function budget() {
  if (tier === perf.tier) return;
  tier = perf.tier;
  LIMIT.hrtf = [6, 3, 0][tier];
  LIMIT.voices = [72, 52, 34][tier];
  LIMIT.loops = [6, 4, 3][tier];
}
function world(dt) {
  budget();
  const S = late.STORY,
    M = late.MOOD,
    where = scene(),
    flow = S.on ? clamp(S.flow, 0, 1) : 1,
    town = where === 'town',
    lit = town ? step(M.bulb * M.lamp, 0.25, 0.9) : 0,
    high = where === 'sky' ? 1 : Math.max(step(EAR.y, 9, 60), sleigh.on * 0.9 * step(sleigh.v, 5, 26));
  clk += dt * (0.2 + 0.8 * flow);
  /* gusts: three slow waves that never line up, on top of the weather the trees are bending to */
  const weather = live.wind ?? A.uniforms.uWind.value,
    g0 = 0.5 + 0.27 * Math.sin(clk * 0.31) + 0.17 * Math.sin(clk * 0.83 + 1.7) + 0.12 * Math.sin(clk * 1.9 + 0.4),
    gust = clamp(g0 * (0.55 + 0.75 * weather), 0, 1);

  /* the space. Held air does not carry an echo */
  const onIt = pavement(player.x, player.z),
    r = Math.hypot(player.x, player.z);
  let street = 0;
  if (town && !P.active) street = r < 24 ? 0.55 : onIt > 0 && P.region === null ? 0.8 : P.region ? 0.8 : 0.12;
  street *= 1 - step(EAR.y, 9, 40);
  const walk = (k, v) => (sp[k] += (v - sp[k]) * Math.min(1, dt * 3.2));
  walk('street', street);
  walk('snow', town && !P.active ? 0.95 - street * 0.6 : where === 'sky' ? 0.7 : 0);
  walk('room', (town && P.house) || where === 'desk' || where === 'memory' ? 0.9 : 0);
  walk('minster', town && P.dom ? 1 : 0);
  walk('wet', town && S.on ? 0.22 + 0.78 * flow : 1);
  setSpace(sp.snow, sp.street, sp.room, sp.minster, sp.wet, dt);
  const door = P.active && P.active.doorK ? P.active.doorK : 0;
  setWalls(town ? (P.house ? 1 - 0.5 * door : P.dom ? 1.05 : 0) : where === 'desk' ? 1 : 0);

  const w = wind();
  if (w) {
    const v =
      where === 'memory'
        ? 0
        : step(flow, 0.18, 0.85) *
          (0.24 + 0.76 * gust) *
          (0.5 + 0.35 * weather + 1.1 * high) *
          (where === 'desk' ? 0.35 : 1);
    set(w.body, v * 0.24, 0.7);
    tune(w.body, 210 + 420 * gust + 260 * high, 0.7);
    set(w.hiss, v * (0.04 + 0.2 * gust + 0.1 * high), 0.6);
    set(w.note, gust > 0.52 ? v * (gust - 0.5) * 0.7 : 0, 0.9);
    tune(w.note, 430 + 520 * gust, 1.1);
  }
  const h = bedFor('hush', 'hush', outBus);
  if (h) set(h, town || where === 'desk' ? step(flow, 0, 0.4) * 0.15 * (1 - 0.7 * high) : 0, 1.4);
  /* people: only where it is lit, and only while they are not holding their breath */
  const c = bedFor('crowd', 'crowd', outBus);
  if (c) {
    let near = town ? 1 - step(r, 15, 74) : 0;
    for (const q of CROWDS) near = Math.max(near, 0.7 * (1 - step(Math.hypot(player.x - q.x, player.z - q.z), 5, 26)));
    set(c, near * lit * step(flow, 0.9, 1) * (S.lock ? 0.5 : 1) * (1 - 0.8 * high) * 0.34, 2.4);
  }
  const q = bedFor('room', 'room', ambBus);
  if (q) set(q, P.active && town ? (P.dom ? 0.5 : 0.25) : where === 'desk' ? 0.4 : 0, 0.8);
  if (S.on && flow < 0.6) {
    const b = held();
    b.idle = 0;
    set(b, town ? (1 - step(flow, 0, 0.35)) * (P.active ? 0.008 : 0.0135) : 0, 1.6);
  } else if (BEDS.held) letGo(BEDS.held, dt);
  /* over the world the sleigh is under us all the time, so its bells need no direction */
  const n = bedFor('team', 'harness', ambBus);
  if (n) set(n, where === 'sky' && S.phase === 'world' ? 0.2 : 0, 0.8);

  if (town) {
    hearths();
    looped(dt, flow, lit);
    spoken(dt, flow, gust);
  } else if (LOOPED.some(e => e.s)) looped(dt, 0, 0);
  manners();
}

/* ---------- each frame ---------- */
let laid = false,
  lastFrame = -1e9;
function ears(cam, dt, follow) {
  const m = cam.matrixWorld.elements;
  let x = m[12],
    y = m[13],
    z = m[14];
  /* in third person the ears are a third of the way from the lens to her: her steps are close, and turning still turns */
  if (follow) {
    x += (player.x - x) * 0.35;
    y += (P.baseShow + 1.4 - y) * 0.35;
    z += (player.z - z) * 0.35;
  }
  listen(x, y, z, -m[8], -m[9], -m[10], m[4], m[5], m[6], dt);
}
function frame(dt) {
  if (beddedIn !== AC) {
    beddedIn = AC;
    for (const k in BEDS) delete BEDS[k];
    for (const e of LOOPED) e.s = e.b = null;
    slow = 0;
  }
  if (!laid) {
    laid = true;
    layout();
  }
  const T = late.TOUR;
  /* the tram and the sleigh, where they are now */
  tram.x = BUS.x;
  tram.z = BUS.z;
  sleigh.on = T.phase !== 'idle' || late.STORY.riding ? 1 : 0;
  if (sleigh.on && dt > 0) {
    const v = Math.hypot(T.pos.x - sleigh.x, T.pos.y - sleigh.y, T.pos.z - sleigh.z) / dt;
    sleigh.v += ((v > 60 ? 0 : v) - sleigh.v) * Math.min(1, dt * 4);
  } else sleigh.v = 0;
  sleigh.x = T.pos.x;
  sleigh.y = T.pos.y;
  sleigh.z = T.pos.z;
  for (const e of LOOPED) if (e.of && e.s) moveSlot(e.s, e.of.x, e.of.y + 1, e.of.z);
  slow += dt;
  if (slow >= 0.12) {
    world(slow);
    slow = 0;
  }
}
TICKS.push(dt => {
  if (!ok()) return;
  lastFrame = performance.now();
  ears(camera, dt, !late.STORY.lock && !live.FP && !late.TOUR.cam && !P.dom && live.started);
  frame(dt);
  clocks(dt, late.STORY.on ? late.STORY.flow : 1);
  foleyFrame(dt);
});
/* the separate scenes (memories, the flight over the world, the desk) do not run TICKS; the music's timer keeps us going */
function soundIdle() {
  if (!ok() || !late.ALT || performance.now() - lastFrame < 160) return;
  ears(late.ALT.camera, 0.075, false);
  frame(0.075);
}

/* reached from modules that load before this one */
provide({ soundIdle });
