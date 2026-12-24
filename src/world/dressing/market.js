import * as THREE from 'three';
import { late } from '../../core/late.js';
import { live } from '../../core/live.js';
import '../parks.js'; // evaluation order: the loader awaits that module first
import { CULL, TICKS } from '../../core/culling.js';
import { colCircle } from '../../core/collision.js';
import { scene } from '../map.js';
import { A, Vec, addSource } from '../../engine/lighting.js';
import { pavement } from '../streets.js';
import { freezeBranch } from '../forest.js';
import { FIELD, fire, glow, place } from './field.js';
import { mark, TAKEN } from './ground.js';
import {
  bulbString,
  carouselFrame,
  carouselHorse,
  carouselRotor,
  pyramidFrame,
  pyramidRotor
} from '../../assets/props/market.js';

/* ---------- The market round the great tree ----------
   South of the tree belongs to the story: the gifts, the postman, the old sleigh and the place it lands stay open. The
   rest of the ring is a market: four chalets with their keepers, three unattended barrows, a candle pyramid to the west
   and a children's roundabout to the east. Both turn with the town's clock, so they stand still while it is stopped. */
const DEG = Math.PI / 180,
  ring = (deg, r) => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r],
  inward = (x, z) => Math.atan2(-x, -z);

for (const [id, deg, r] of [
  ['cart-toys', 337, 16.6],
  ['cart-wool', 200, 15.5],
  ['cart-candles', 293, 15]
]) {
  const [x, z] = ring(deg, r);
  place(id, x, z, inward(x, z) + (id === 'cart-toys' ? -0.25 : 0.2));
}
/* where people linger: fires with log seats, barrels to put a mug on */
const [bx, bz] = ring(247, 13.4),
  [cx, cz] = ring(24, 15.2);
for (const [x, z, seats] of [
  [bx, bz, [30, 150, 270]],
  [cx, cz, [80, 200, 320]]
]) {
  place('brazier', x, z, 0.4);
  fire(x, pavement(x, z) + 0.6, z, 1);
  for (const a of seats) {
    const sx = x + Math.cos(a * DEG) * 1.65,
      sz = z + Math.sin(a * DEG) * 1.65;
    place('log-seat', sx, sz, Math.atan2(x - sx, z - sz));
  }
}
for (const [x, z, a] of [
  [-13.4, 8.2, 0.3],
  [-12.9, 5.9, 2.1],
  [-15.6, 6.4, 4]
])
  place('barrel-table', x, z, a);
place('barrels', -12.6, 11.4, 2.3);
place('crates', 12.6, 11.4, -2.2);
place('sacks', 11.6, -12.7, 0.6);
place('woodstack', 13.2, -11.3, -0.79);
place('crates', -11.4, -12.9, 0.7);
place('handcart', -14.2, -12.6, 0.9);
place('milk-churns', 11.4, 12.7, 1);
place('sledge', 8.2, 11.6, -0.9);
place('tree-seller', 1.4, -16.2, 0);
place('door-tree', -2.6, -16.4, 1);
place('basket-fir', 3.4, -15.4, 0);
place('fruit-crates', 14.2, 12.4, -0.9);

/* ---- strings of bulbs: from mast to mast, stall to stall, and in to the tree ---- */
{
  const H = 4.98,
    masts = [24, -24, -66, -114, 156, 204].map(d => {
      const [x, z] = ring(d, 17.1);
      place('mast', x, z, inward(x, z));
      return [x, H, z];
    }),
    stall = d => {
      const [x, z] = ring(d, 14.2);
      return [x, 3.72, z];
    },
    tree = (deg, y) => {
      const [x, z] = ring(deg, 3.4 - (y - 6) * 0.22);
      return [x, y, z];
    },
    [e1, e2, n1, n2, w1, w2] = masts,
    [se, sw, nw, ne] = [45, 135, 225, 315].map(stall),
    strings = [
      [se, e1],
      [e1, e2],
      [e2, ne],
      [ne, n1],
      [n1, n2],
      [n2, nw],
      [nw, w2],
      [w2, w1],
      [w1, sw],
      [e1, tree(24, 7.4)],
      [e2, tree(-24, 8.2)],
      [n1, tree(-66, 7.4)],
      [n2, tree(-114, 8.2)],
      [w2, tree(204, 7.4)],
      [w1, tree(156, 8.2)]
    ],
    bulbs = [];
  FIELD.define(
    'market-strings',
    k => {
      for (const [a, b] of strings) bulbString(k, a, b, { step: 0.62 });
    },
    { near: 70, far: 140, still: true, foot: [] }
  );
  place('market-strings', 0, 0, 0, { y: 0 });
  for (const [a, b] of strings) bulbs.push(...bulbString(new A.utils.Kit(), a, b, { step: 0.62 }));
  bulbs.forEach(([x, y, z], i) => glow(x, y, z, 0.36, i % 9 === 4 ? 0xff7a4a : 0xffc46e, i % 3 > 0));
}

/* ---- the two things that turn ---- */
function still(make, name, x, z) {
  const k = new A.utils.Kit();
  make(k);
  const g = k.toGroup(name);
  g.position.set(x, pavement(x, z), z);
  scene.add(g);
  return g;
}
const PYRAMID = [-14.2, 0],
  ROUND = [14.6, 0];
const pyramid = still(pyramidRotor, 'candle pyramid', ...PYRAMID);
FIELD.define('pyramid-frame', pyramidFrame, { near: 30, far: 130, cell: 0.12, drop: ['foliage', 'brass'] });
FIELD.define('carousel-frame', carouselFrame, { near: 30, far: 90, cell: 0.14 });
place('pyramid-frame', ...PYRAMID);
place('carousel-frame', ...ROUND);
colCircle(...PYRAMID, 2.35, 'pyramid');
colCircle(...ROUND, 2.95, 'roundabout');
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4;
  glow(PYRAMID[0] + Math.sin(a) * 2.3, 1.68, PYRAMID[1] + Math.cos(a) * 2.3, 0.75, 0xffb765, i % 2 > 0);
}
for (let i = 0; i < 9; i++)
  for (const [y, r] of [
    [2.42, 1.52],
    [3.7, 1.14]
  ]) {
    const a = ((i + 0.0) * Math.PI) / 4.5;
    glow(PYRAMID[0] + Math.sin(a) * r, y, PYRAMID[1] + Math.cos(a) * r, 0.3, 0xffc46e, i % 2 > 0);
  }
addSource(new Vec(PYRAMID[0] + 0.6, 2.4, PYRAMID[1]), 0xffb765, 16, 12, 1.5);
addSource(new Vec(ROUND[0], 2.5, ROUND[1]), 0xffc27a, 15, 11, 1.5);

const roundabout = still(carouselRotor, 'roundabout', ...ROUND);
const HORSES = 8,
  coats = ['#f3ead8', '#8a5a3a', '#d9d5cf', '#4a3a34', '#e8c99a', '#f3ead8', '#7b6a5e', '#c98a5a'],
  herd = [];
{
  const k = new A.utils.Kit();
  carouselHorse(k);
  const one = k.toGroup('horse'),
    c = new THREE.Color();
  for (const o of one.children) {
    const im = new THREE.InstancedMesh(o.geometry, o.material, HORSES);
    im.name = o.name;
    im.castShadow = im.receiveShadow = true;
    if (o.name === 'paint') coats.forEach((h, i) => im.setColorAt(i, c.set(h)));
    im.frustumCulled = false;
    roundabout.add(im);
    herd.push(im);
  }
}
freezeBranch(pyramid);
freezeBranch(roundabout);
CULL.add(pyramid, ...PYRAMID, 3, 105);
CULL.add(roundabout, ...ROUND, 3, 105);
const m = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  e = new THREE.Euler(0, 0, 0, 'YXZ'),
  p = new THREE.Vector3(),
  one = new THREE.Vector3(1, 1, 1),
  up = new THREE.Vector3(0, 1, 0);
function spin(g, x, z, a) {
  g.matrix.compose(p.set(x, g.position.y, z), q.setFromAxisAngle(up, a), one);
  g.matrixWorld.copy(g.matrix);
  for (const o of g.children) o.matrixWorld.copy(g.matrix);
}
let turned = 0,
  pace = 0;
function turn(dt) {
  if (!pyramid.visible && !roundabout.visible) return;
  /* the town's clock drives them: STORY.flow is 0 while midnight will not come */
  const want = late.STORY && late.STORY.on ? Math.min(1, late.STORY.flow) : 1;
  pace += (want - pace) * Math.min(1, dt * 0.5);
  if (pace < 0.002 && turned > 0) return;
  turned += dt * pace;
  if (pyramid.visible) spin(pyramid, ...PYRAMID, turned * 0.42);
  if (!roundabout.visible) return;
  spin(roundabout, ...ROUND, turned * 0.36);
  for (let i = 0; i < HORSES; i++) {
    const a = (i * Math.PI * 2) / HORSES,
      r = i & 1 ? 1.52 : 2.12;
    e.set(0, a, 0.05 * Math.sin(turned * 1.5 + i * 2.4 + 0.6));
    p.set(Math.sin(a) * r, 0.42 + 0.17 * Math.sin(turned * 1.5 + i * 2.4), Math.cos(a) * r);
    m.compose(p, q.setFromEuler(e), one);
    for (const im of herd) im.setMatrixAt(i, m);
  }
  for (const im of herd) im.instanceMatrix.needsUpdate = true;
}
pace = 1;
turn(0.001);
pace = 0;
TICKS.push(turn);
(live.soundSpots ||= []).push({ kind: 'crowd', x: 0, y: 1.4, z: -13 });
mark(TAKEN, 0, 0, 19.5);
