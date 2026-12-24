import * as THREE from 'three';
import { live } from '../../core/live.js';
import '../forest.js'; // evaluation order: the loader awaits that module first
import { rand } from '../../core/kit.js';
import { colBox, colCircle } from '../../core/collision.js';
import { GlowPoints, softTex } from '../../core/glow-points.js';
import { TICKS } from '../../core/culling.js';
import { scene } from '../map.js';
import { camera, perf, renderer } from '../../engine/renderer.js';
import { A, Vec, addSource } from '../../engine/lighting.js';
import { pavement, streetRoot } from '../streets.js';
import { PropField } from '../../assets/props/field.js';
import { defineYard } from '../../assets/props/yard.js';
import { defineGarden } from '../../assets/props/garden.js';
import { defineMarket } from '../../assets/props/market.js';
import { defineLandmarks } from '../../assets/props/landmarks.js';

/* ---------- The town's one field of props: everything that is neither a house, a tree nor a person ----------
   scenery.js, lamps-and-gates.js, parks.js and the modules in this folder stand things in it while loading; finish.js then
   builds it. Only seeded generators of our own are used here: the shared rand() belongs to the houses and the people. */
export const FIELD = new PropField();
for (const define of [defineYard, defineGarden, defineMarket, defineLandmarks]) define(FIELD);

/** keep the shared generator where the older props left it, so that no house, lamp or person moves */
export const burn = n => {
  while (n--) rand();
};

/* what stops a walker: a radius, or half width and half depth, or several circles [x, z, r] */
const SOLID = {
  woodshelter: [1.2, 0.36],
  woodstack: [0.76, 0.26],
  'chopping-block': 0.3,
  'half-snowman': [[0, 0, 0.45]],
  'milk-churns': [[0.19, 0.03, 0.34]],
  'milk-stand': [0.65, 0.28],
  barrel: 0.32,
  barrels: [
    [0, 0, 0.3],
    [0.6, 0.15, 0.3]
  ],
  'rain-barrel': 0.36,
  crates: [
    [0, 0, 0.32],
    [0.6, 0.1, 0.28]
  ],
  sacks: [[0.2, 0.12, 0.42]],
  handcart: [0.52, 0.86],
  bicycle: [0.2, 0.8],
  wheelbarrow: [0.3, 0.7],
  'door-tree': 0.32,
  'garden-fir': 0.6,
  'field-fir': 0.7,
  'fruit-tree': 0.25,
  linden: 0.3,
  postbox: 0.3,
  bench: [0.85, 0.3],
  'bench-wood': [0.7, 0.3],
  'park-bench': [0.9, 0.32],
  'rocking-horse': [0.2, 0.42],
  laundry: [
    [-2.3, 0, 0.14],
    [2.3, 0, 0.14]
  ],
  kennel: [0.46, 0.55],
  birdhouse: 0.16,
  pump: [0.42, 0.36],
  'heap-2': [
    [-0.4, 0, 0.5],
    [0.4, 0, 0.5]
  ],
  'heap-4': [
    [-0.9, 0, 0.6],
    [0, 0, 0.65],
    [0.9, 0, 0.6]
  ],
  'hedge-1': [0.9, 0.36],
  'hedge-2': [0.9, 0.36],
  'hedge-3': [0.9, 0.36],
  'hedge-tall': [1.1, 0.44],
  'hedge-post': 0.36,
  'drywall-1': [1, 0.22],
  'drywall-2': [1, 0.22],
  'wall-end': 0.32,
  'snow-fence': [1, 0.12],
  'shrub-1': 0.4,
  'shrub-2': 0.54,
  planter: [0.46, 0.18],
  'raised-bed': [1.12, 0.57],
  'bean-poles': 0.45,
  'cold-frame': [0.7, 0.43],
  compost: [0.52, 0.52],
  scarecrow: 0.2,
  beehives: [
    [0, 0, 0.32],
    [0.72, 0.1, 0.32],
    [1.44, 0, 0.32]
  ],
  hayrick: 1.05,
  'shed-a': [1.45, 1.1],
  'shed-b': [1.1, 0.9],
  henhouse: [0.76, 0.6],
  well: 0.95,
  fountain: 2.05,
  'notice-board': [1.1, 0.16],
  milepost: 0.24,
  'fruit-crates': [
    [0.05, 0, 0.3],
    [0.6, 0, 0.3]
  ],
  'leaf-barrel': 0.3,
  'cart-toys': [0.98, 0.56],
  'cart-wool': [0.98, 0.56],
  'cart-candles': [0.98, 0.56],
  brazier: 0.42,
  'barrel-table': 0.42,
  'log-seat': [0.74, 0.22],
  mast: 0.22,
  'street-mast': 0.16,
  'tree-seller': [1.4, 0.4],
  'pond-post': 0.15,
  'skate-hut': [
    [-1, -0.5, 0.75],
    [0, -0.5, 0.8],
    [1, -0.5, 0.75],
    [-1.05, 0.4, 0.72],
    [0, 0.35, 0.75],
    [1.05, 0.4, 0.72],
    [-1.42, 1.6, 0.28],
    [1.42, 1.6, 0.28]
  ],
  nativity: [
    [-1.2, -0.3, 0.8],
    [0, -0.3, 0.85],
    [1.2, -0.3, 0.8],
    [-1.2, 0.8, 0.62],
    [0, 0.7, 0.6],
    [1.2, 0.8, 0.62]
  ],
  'advent-wreath': 1.75,
  'grave-cross': 0.28,
  'grave-arch': 0.3,
  'grave-iron': 0.2,
  lychgate: [
    [-1.25, -0.5, 0.24],
    [-1.25, 0, 0.24],
    [-1.25, 0.5, 0.24],
    [1.25, -0.5, 0.24],
    [1.25, 0, 0.24],
    [1.25, 0.5, 0.24]
  ],
  'ashlar-pile': [
    [0, 0, 0.6],
    [1.1, 0, 0.55],
    [2.15, 0.3, 0.3],
    [-0.95, 0.35, 0.4]
  ],
  'shear-legs': [
    [-1.25, -0.77, 0.14],
    [1.25, -0.77, 0.14],
    [0, 1.45, 0.14],
    [0, 0, 0.5],
    [-0.98, 0.5, 0.4]
  ],
  'snow-father': 0.9,
  'snow-mother': 0.7,
  'snow-child': 0.5,
  'gate-south': [
    [-6.1, 0, 0.8],
    [6.1, 0, 0.8]
  ],
  'gate-west': [
    [-6.1, 0, 0.8],
    [6.1, 0, 0.8]
  ]
};
/* halos of the flames inside things: [x, y, z, size, colour] */
const WARM = 0xffb765,
  GLOW = {
    'lantern-floor': [[0, 0.16, 0, 0.85, WARM]],
    'lantern-small': [[0, 0.11, 0, 0.65, WARM]],
    'hedge-post': [[0, 1.37, 0, 0.95, WARM]],
    'door-tree': [
      [0.16, 0.8, 0.2, 0.3, WARM],
      [-0.2, 1.0, 0.1, 0.28, WARM],
      [0.05, 1.3, 0.12, 0.24, WARM],
      [0, 1.66, 0, 0.5, 0xffd98a]
    ],
    'garden-fir': [
      [0, 2.56, 0, 0.6, 0xffd98a],
      [0.4, 0.9, 0.5, 0.34, WARM],
      [-0.5, 1.2, 0.3, 0.3, WARM],
      [0.1, 1.7, -0.45, 0.3, WARM],
      [-0.3, 0.6, -0.6, 0.34, WARM]
    ],
    'candle-arch': [[0, 0.16, 0.02, 0.55, WARM]],
    'grave-light': [[0, 0.09, 0, 0.42, 0xff5a34]],
    well: [[0.72, 1.72, 0.1, 0.7, WARM]],
    'notice-board': [[1.34, 0.15, 0.1, 0.8, WARM]],
    'barrel-table': [[0.05, 1.12, -0.12, 0.55, WARM]],
    mast: [[0, 5.24, 0, 1.25, 0xffc878]],
    lychgate: [[0, 2.0, 0, 0.9, WARM]],
    nativity: [
      [0, 3.57, 1.25, 1.3, 0xffd98a],
      [0, 2.1, 0.5, 0.8, WARM],
      [-2.05, 0.16, 1.3, 0.8, WARM],
      [2.05, 0.16, 1.3, 0.8, WARM]
    ],
    'skate-hut': [
      [0, 1.5, 0.4, 1.8, 0xffa552],
      [0.78, 1.2, 1.25, 0.6, WARM]
    ],
    'cart-toys': [[-0.92, 1.85, 0.58, 0.7, WARM]],
    'cart-wool': [[-0.92, 1.85, 0.58, 0.7, WARM]],
    'cart-candles': [
      [-0.92, 1.85, 0.58, 0.7, WARM],
      [-0.4, 1.12, 0.26, 0.5, WARM],
      [0.35, 1.2, 0.02, 0.5, WARM]
    ],
    'shed-a': [[0.72, 1.12, 1.14, 0.8, 0xff9a4a]]
  };
for (let i = 0; i < 4; i++)
  GLOW['stall-' + i] = [
    [-1.2, 2.12, 0.86, 0.75, WARM],
    [1.2, 2.12, 0.86, 0.75, WARM],
    [-1.8, 2.86, 0, 0.7, 0xffc878],
    [1.8, 2.86, 0, 0.7, 0xffc878]
  ];
for (const g of ['gate-south', 'gate-west'])
  GLOW[g] = [-1, 1].flatMap(f => [
    ...[-6.1, 6.1].map(x => [x, 1.8, f * 0.72, 1.0, WARM]),
    ...[-1.5, 1.5].map(x => [x, 7.12, f * 1.05, 0.8, WARM])
  ]);

export const HALOS = new GlowPoints();
let halo = 0;
/** a small warm light at a point; phase below 0 burns steadily */
export const glow = (x, y, z, size = 0.3, colour = WARM, steady = true) =>
  HALOS.add(x, y, z, colour, size, steady ? -1 : (halo = (halo + 0.618) % 1));

/* what would come between the lens and the person it follows: [radius, height] */
const BULK = {
    'skate-hut': [1.9, 3.1],
    'shed-a': [1.7, 2.6],
    'shed-b': [1.35, 2.7],
    nativity: [2, 3.2],
    'pyramid-frame': [2.1, 5],
    'carousel-frame': [2.8, 4.4],
    hayrick: [1.1, 2.3],
    'hedge-tall': [0.9, 1.5]
  },
  bulky = [];
for (const k of ['stall-0', 'stall-1', 'stall-2', 'stall-3']) BULK[k] = [1.75, 3.5];
for (const k of ['cart-toys', 'cart-wool', 'cart-candles']) BULK[k] = [1.05, 2.5];
export function behindProp(x, y, z) {
  if (y > 5) return false;
  for (const b of bulky) if (y < b.h && (x - b.x) ** 2 + (z - b.z) ** 2 < b.r2) return true;
  return false;
}

const _p = new THREE.Vector3();
const shades = [];
/** stand a prop on the ground. o: { y, s: scale, rx, rz: tilt, color, solid: false to let people through } */
export function place(id, x, z, ry = 0, o = {}) {
  const y = o.y ?? pavement(x, z),
    m = A.utils.placeAt(x, y, z, { ry, rx: o.rx, rz: o.rz, s: o.s }),
    s = o.s || 1,
    item = FIELD.put(id, m, o.color);
  if (o.y === undefined && o.shade !== false) shades.push([item, x, y, z, ry, s]);
  for (const [gx, gy, gz, size, colour] of GLOW[id] || []) {
    _p.set(gx, gy, gz).applyMatrix4(m);
    glow(_p.x, _p.y, _p.z, size * s, colour);
  }
  if (BULK[id]) bulky.push({ x, z, r2: (BULK[id][0] * s) ** 2, h: y + BULK[id][1] * s });
  if (SOLID[id] && o.solid !== false) solid(SOLID[id], x, z, ry, s, id);
  return item;
}
function solid(shape, x, z, ry, s, tag) {
  const c = Math.cos(ry),
    n = Math.sin(ry),
    circle = (lx, lz, r) => colCircle(x + (lx * c + lz * n) * s, z + (lz * c - lx * n) * s, r * s, tag);
  if (typeof shape === 'number') return circle(0, 0, shape);
  if (Array.isArray(shape[0])) return shape.forEach(q => circle(...q));
  const [w, d] = shape;
  if (Math.abs(n) < 0.02 || Math.abs(c) < 0.02) {
    const [a, b] = Math.abs(c) > 0.5 ? [w, d] : [d, w];
    return colBox(x - a * s, z - b * s, x + a * s, z + b * s, tag);
  }
  const r = Math.min(w, d),
    L = Math.max(w, d) - r,
    k = Math.max(1, Math.ceil(L / (r * 0.8)));
  for (let i = -k; i <= k; i++) circle(w > d ? (i * L) / k : 0, w > d ? 0 : (i * L) / k, r);
}

/* ---- open fires: a few additive sheets each, all in one draw ---- */
const fires = [];
export function fire(x, y, z, size = 1) {
  fires.push([x, y, z, size]);
  addSource(new Vec(x, y + 0.5 * size, z), 0xff9a4c, 13 * size, 9, 1.6);
  glow(x, y + 0.25 * size, z, 1.7 * size, 0xff8a3c);
  (live.soundSpots ||= []).push({ kind: 'fire', x, y, z });
}
function fireMesh() {
  const im = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      A.utils.materialLibrary.fire.mat,
      fires.length * 3
    ),
    at = A.utils.placeAt;
  fires.forEach(([x, y, z, s], i) =>
    [
      [0, 0, 0.62],
      [-0.12, 0.08, 0.44],
      [0.13, -0.06, 0.48]
    ].forEach(([a, b, h], j) => im.setMatrixAt(i * 3 + j, at(x + a * s, y, z + b * s, { s: [h * s, h * s * 1.35, 1] })))
  );
  im.name = 'fires';
  im.renderOrder = 7;
  im.computeBoundingSphere();
  return im;
}

/* ---- soft contact shadows, one draw for the whole town ---- */
function shadeMesh() {
  const list = [];
  for (const [item, x, y, z, ry, s] of shades)
    for (const [fx, fz, w, d] of item.kind.foot) {
      const c = Math.cos(ry),
        n = Math.sin(ry);
      list.push([
        x + (fx * c + fz * n) * s,
        y,
        z + (fz * c - fx * n) * s,
        ry,
        (w * 1.18 + 0.42) * s,
        (d * 1.18 + 0.42) * s
      ]);
    }
  const im = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: softTex('rgba(14,16,44,0.62)', 'rgba(14,16,44,0)'),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      }),
      list.length
    ),
    at = A.utils.placeAt;
  list.forEach(([x, y, z, ry, w, d], i) => im.setMatrixAt(i, at(x, y + 0.014, z, { ry, s: [w, 1, d] })));
  im.name = 'contact shadows';
  im.frustumCulled = false;
  im.renderOrder = 1;
  return im;
}

const REACH = [1, 0.84, 0.62, 1.5]; // by tier; the last is for "full detail"
/** the last word: build every batch, light the halos and start choosing detail by distance */
export function buildField() {
  const root = new THREE.Group();
  root.name = 'dressing';
  root.add(FIELD.build(), shadeMesh(), fireMesh(), HALOS.build());
  root.traverse(o => {
    o.matrixAutoUpdate = false;
  });
  scene.add(root);
  root.updateMatrixWorld(true);
  /* a browser without multi-draw (Firefox) issues one call per visible prop instead of one per material */
  const reach = renderer.extensions.has('WEBGL_multi_draw') ? 1 : 0.6,
    seen = new Vec(1e9, 0, 0);
  let wait = 0,
    tier = -1;
  TICKS.push(dt => {
    root.visible = streetRoot.visible; // indoors the street is not drawn, and neither are the things in it
    wait -= dt;
    const key = perf.mode === 2 ? 3 : perf.tier;
    if (key === tier && wait > 0 && seen.distanceToSquared(camera.position) < 9) return;
    wait = 0.2;
    tier = key;
    seen.copy(camera.position);
    FIELD.look(seen.x, seen.y, seen.z, reach * REACH[key]);
  });
  return root;
}
