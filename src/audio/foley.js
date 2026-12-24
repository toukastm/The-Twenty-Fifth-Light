/* What bodies and things sound like: footsteps on whatever is underfoot, cloth, landing, doors, paper, the tram's bell.
   Hers come from the player module; everything else is noticed here, by watching the state other modules already keep. */
import { late, provide } from '../core/late.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $, clamp } from '../core/kit.js';
import { pavement } from '../world/streets.js';
import { ALL_BUILDINGS } from '../world/houses.js';
import { NPCS } from '../characters/townsfolk.js';
import { P, player } from '../player/input.js';
import { BUS } from '../world/bus.js';
import { AC, LIMIT, earPan, earTo, place, sfxBus, strike, take } from './engine.js';
import { harp, ok } from './sound.js';

/* ---------- what is underfoot ---------- */
/* each surface is one or two takes laid over each other: trodden snow over setts is both */
const GROUND = {
  fresh: [['fresh', 0.62]],
  walk: [
    ['packed', 0.6],
    ['fresh', 0.16]
  ],
  road: [
    ['cobble', 0.3],
    ['packed', 0.42]
  ],
  square: [
    ['cobble', 0.42],
    ['packed', 0.26]
  ],
  stone: [['stone', 0.5]],
  wood: [['wood', 0.6]],
  ice: [['ice', 0.42]]
};
export function groundAt(x, z) {
  if (P.dom) return 'stone';
  if (P.house) return 'wood';
  if (P.onIce) return 'ice';
  if (P.region && P.base > 0.2) return 'square'; // a doorstep
  const h = pavement(x, z);
  if (h === 0) return 'fresh';
  if (h > 0.2) return 'wood'; // the gazebo's boards
  if (h >= 0.18) return 'walk';
  return x * x + z * z < 574 || h < 0.054 ? 'square' : 'road';
}
function tread(kind, out, vol, rate, pan, pri) {
  const t = AC.currentTime;
  for (const [name, v] of GROUND[kind])
    take(name, out, t, v * vol * (0.86 + Math.random() * 0.28), rate * (0.95 + Math.random() * 0.1), { pan, pri });
}
/* how loud her own feet are from where the camera hangs */
const close = () => 0.72 * Math.min(1, 7 / (3.5 + earTo(player.x, P.baseShow + 0.4, player.z)));
export function footfall() {
  if (!ok()) return;
  const side = Math.sign(Math.sin(player.phase)) || 1,
    fast = clamp((player.speed - 1.2) / 7, 0, 1),
    v = close() * (0.5 + 0.5 * fast),
    pan = earPan(player.x, P.baseShow, player.z) * 0.6 + side * 0.13;
  if (P.onIce && player.speed > 1.2) {
    take('glide', sfxBus, AC.currentTime, 0.34 * v, 0.88 + fast * 0.3 + side * 0.03, { pan, pri: 2 });
    return;
  }
  tread(groundAt(player.x, player.z), sfxBus, v, 1 + side * 0.025 + fast * 0.06, pan, 2);
  if (player.speed > 3.2)
    take('cloth', sfxBus, AC.currentTime + 0.05, 0.11 * v, 0.9 + fast * 0.3, { pan: pan * 0.5, pri: 0 });
}
/* off the ground: a push, a rustle, and two notes from the harp, because she enjoys it */
export function leap() {
  if (!ok()) return;
  const v = close(),
    t = AC.currentTime;
  tread(groundAt(player.x, player.z), sfxBus, v * 0.5, 1.12, 0, 2);
  take('cloth', sfxBus, t, 0.3 * v, 1.1, { pri: 1 });
  harp(392, t, 0.028, sfxBus);
  harp(587.33, t + 0.06, 0.03, sfxBus);
}
let top = 0,
  foot = 0;
/* in a scene the story walks her about, and the player module is not there to say so */
function staged() {
  const s = Math.sign(Math.sin(player.phase));
  if (s !== foot && s !== 0) {
    foot = s;
    if (player.speed > 0.4 && player.y < 0.02) footfall();
  }
}
function landing() {
  if (player.y > 0.02) top = Math.max(top, player.y);
  else if (top > 0) {
    if (top > 0.15 && ok()) {
      const v = close() * clamp(0.6 + top * 0.35, 0.6, 1.3),
        k = groundAt(player.x, player.z);
      tread(k, sfxBus, v * 1.15, 0.9, -0.1, 3);
      tread(k, sfxBus, v * 0.8, 0.95, 0.12, 2);
      take('thud', sfxBus, AC.currentTime, 0.1 * v * Math.min(2, top), 1.5, { pri: 1, hz: 400 });
      take('cloth', sfxBus, AC.currentTime + 0.04, 0.2 * v, 0.85, { pri: 0 });
    }
    top = 0;
  }
}

/* ---------- other people's feet: only the few who are close ---------- */
const WALKERS = [];
let look = 0;
function neighbours(dt) {
  if ((look -= dt) < 0) {
    look = 0.35;
    WALKERS.length = 0;
    for (const n of NPCS) {
      if (WALKERS.length >= 5) break;
      if (n.c.root.visible && !n.house && earTo(n.c.x, 1, n.c.z) < 13) WALKERS.push(n);
    }
  }
  for (const n of WALKERS) {
    const s = Math.sin(n.c.phase) >= 0;
    if (s !== n.tread && n.c.speed > 0.3 && !P.active) {
      const h = pavement(n.c.x, n.c.z),
        v = 3 / (4 + earTo(n.c.x, 0.5, n.c.z));
      tread(
        h === 0 ? 'fresh' : h >= 0.18 ? 'walk' : 'road',
        sfxBus,
        v * 0.6,
        n.age === 'child' ? 1.18 : 0.94,
        earPan(n.c.x, 0.5, n.c.z) * 0.8,
        0
      );
    }
    n.tread = s;
  }
}

/* ---------- doors ---------- */
const DOOR = new Float32Array(ALL_BUILDINGS.length);
function doors() {
  for (let i = 0; i < DOOR.length; i++) {
    const h = ALL_BUILDINGS[i],
      k = h.doorK;
    if (k === DOOR[i]) continue;
    const was = DOOR[i];
    DOOR[i] = k;
    if ((was > 0 && k > 0) || !ok()) continue;
    const big = h.isDom,
      x = big ? h.x : h.doorPos.x,
      z = big ? h.z + 26.5 : h.doorPos.z,
      s = place(x, 1.4, z, { bus: sfxBus, ref: big ? 5 : 3, wet: 0, dur: 1.6, pri: 2 }),
      t = AC.currentTime;
    if (!s) continue;
    if (k > 0) {
      take('latch', s.in, t, big ? 0.34 : 0.26, big ? 0.6 : 1, { pri: 2 });
      take('hinge', s.in, t + 0.06, big ? 0.24 : 0.09 + Math.random() * 0.06, big ? 0.62 : 0.95 + Math.random() * 0.3, {
        pri: 1
      });
      /* shops keep a bell over the door */
      if (h.special)
        for (const [f, d, v] of [
          [2093, 0.12, 0.05],
          [2637, 0.2, 0.035],
          [2093, 0.31, 0.02]
        ])
          strike('bell', f, t + d, v, s.in, 1.4, 1);
    } else take('thud', s.in, t, big ? 0.6 : 0.34, big ? 0.55 : 1, { pri: 2 });
  }
}

/* ---------- paper: letters, notes, the journal, the guest book, the postbag ---------- */
const SHEETS = ['#letter', '#note', '#journal', '#guest', '#bag']
  .map(id => ({ el: $(id), on: false }))
  .filter(s => s.el);
let turn = 0;
function paper(dt) {
  if ((turn -= dt) > 0) return;
  turn = 0.1;
  for (const s of SHEETS) {
    const on = !s.el.hidden;
    if (on === s.on) continue;
    s.on = on;
    if (ok()) take('paper', sfxBus, AC.currentTime, on ? 0.2 : 0.12, on ? 0.95 : 1.18, { pri: 2 });
  }
}

/* ---------- the tram driver rings twice ---------- */
function busBell() {
  if (!ok()) return;
  const s = place(BUS.x, 2.4, BUS.z, { ref: 6, wet: 0.5, dur: 4, pri: 3 }),
    t = AC.currentTime,
    out = s ? s.in : sfxBus;
  strike('bell', 1318.5, t, 0.24, out, 0, 3);
  strike('bell', 1318.5, t + 0.24, 0.27, out, 0, 3);
}

export function foleyFrame(dt) {
  if (late.STORY.lock || late.TOUR.phase !== 'idle') {
    top = 0;
    staged();
  } else landing();
  if (LIMIT.voices > 40) neighbours(dt);
  doors();
  paper(dt);
}

/* reached from modules that load before this one */
provide({ footfall, leap, busBell });
