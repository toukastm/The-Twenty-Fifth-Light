import './streets.js'; // evaluation order: the loader awaits that module first
import { MAP } from '../../core/collision.js';
import { A } from '../../engine/lighting.js';

import { FIELD, fire, place } from './field.js';
import { ANY, DOOR, ROAD, STORY, TAKEN, WALL, free, mark } from './ground.js';

/* ---------- The ground between the houses ----------
   Gardens, orchards and yards laid out by hand block by block, so that each corner of the town is somewhere. Whatever the
   plan of the ground has no room for is left out, and open snow is left on purpose between one place and the next. */
const { rng } = A.utils,
  Q = Math.PI / 2;

/** stand one thing if its ground is free. w, d: half its footprint in its own frame */
function set(id, x, z, ry = 0, w = 0.4, d = w, o = {}) {
  if (!free(x, z, w, d, ry, o.mask ?? ANY)) return false;
  place(id, x, z, ry, o);
  mark(TAKEN, x, z, w, d, ry);
  return true;
}
/** a run of pieces along a line: hedge, wall or fence, with openings [from, to] in metres left in it */
function run(kinds, x0, z0, x1, z1, len, o = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    n = Math.round(L / len),
    dx = (x1 - x0) / L,
    dz = (z1 - z0) / L,
    ry = Math.atan2(-dz, dx),
    d = L / n,
    list = Array.isArray(kinds) ? kinds : [kinds];
  let last = false;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * d,
      x = x0 + dx * t,
      z = z0 + dz * t,
      gap = (o.gaps || []).some(([a, b]) => t > a && t < b) || !free(x, z, d / 2 - 0.35, 0.12, ry, ANY & ~TAKEN);
    if (!gap) {
      place(list[i % list.length], x, z, ry + (i % 2 && !o.sided ? Math.PI : 0), { shade: !!o.shade });
      mark(TAKEN, x, z, d / 2 - 0.3, 0.3, ry);
    }
    if (o.end && !gap !== last) place(o.end, x0 + dx * i * d, z0 + dz * i * d, ry, { solid: false });
    last = !gap;
  }
  if (o.end && last) place(o.end, x1, z1, ry, { solid: false });
}
const hedge = (x0, z0, x1, z1, o) => run(['hedge-1', 'hedge-2', 'hedge-3'], x0, z0, x1, z1, 1.78, o);
const tall = (x0, z0, x1, z1, o) => run('hedge-tall', x0, z0, x1, z1, 2.15, o);
const wall = (x0, z0, x1, z1, o) => run(['drywall-1', 'drywall-2'], x0, z0, x1, z1, 2, { end: 'wall-end', ...o });
const hurdles = (x0, z0, x1, z1, o) => run('snow-fence', x0, z0, x1, z1, 2.05, { sided: true, ...o });

/* bare trees: the wood's own broadleaves, pruned down to orchard size */
for (const [id, far] of [
  ['fruit-tree', 120],
  ['linden', 150]
])
  FIELD.define(id, k => (k.model = A.createTree('linden', { lod: 1 })), {
    near: 30,
    far,
    coarse: () => A.createTree('linden', { lod: 2 }),
    foot: [[0, 0, 0.5, 0.5]]
  });

const r = rng(77);
/** rows of fruit trees with the odd ladder and basket */
function orchard(x0, z0, x1, z1, step = 4.6) {
  let i = 0;
  for (let x = x0; x <= x1; x += step)
    for (let z = z0 + (i & 1 ? step / 2 : 0); z <= z1; z += step) {
      i++;
      if (r() < 0.14) continue;
      set('fruit-tree', x + r(-0.5, 0.5), z + r(-0.5, 0.5), r(6), 0.8, 0.8, { s: r(0.4, 0.52) });
    }
}
/** kitchen gardens: beds in two rows, a shed at the end, what a gardener leaves out */
function allotment(x, z, ry, seed) {
  const q = rng(seed),
    c = Math.cos(ry),
    s = Math.sin(ry),
    at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const put = (id, a, b, t, w, d, o) => set(id, ...at(a, b), ry + t, w, d, o);
  put(q() < 0.6 ? 'shed-a' : 'shed-b', -2.6, -2.2, 0, 1.5, 1.2);
  put('raised-bed', 0.9, -1.5, 0, 1.1, 0.6);
  put('raised-bed', 0.9, 0.3, 0, 1.1, 0.6);
  put(q() < 0.5 ? 'bean-poles' : 'cold-frame', -1.7, 1.2, 0, 0.6, 0.5);
  put(q() < 0.5 ? 'scarecrow' : 'birdhouse', 2.9, -0.6, q(-0.6, 0.6), 0.3, 0.3);
  put('compost', 2.9, -2.4, 0, 0.55, 0.55);
  put(q() < 0.5 ? 'wheelbarrow' : 'leaf-barrel', -3.2, 0.2, 0.5, 0.4, 0.6);
  if (q() < 0.5) put('shrub-1', 3.1, 1.3, 0, 0.4, 0.4);
}

/* ================= 1 · the avenue, south gate to South Lane ================= */
wall(8.4, 69.5, 8.4, 79.5);
wall(8.4, 84, 8.4, 103.5);
wall(8.4, 106.5, 8.4, 117);
orchard(11, 85, 17.5, 103, 4.7);
allotment(14, 75, -Q, 3);
set('notice-board', 8.9, 111.2, -Q + 0.12, 1.3, 0.4, { mask: ROAD | STORY });
set('lantern-floor', 7.8, 118.4, 0, 0.2, 0.2, { mask: ROAD | STORY });
set('bench', 9.2, 115.2, -Q, 0.9, 0.4, { mask: ROAD | STORY });
hedge(-8.6, 88, -8.6, 117.5, { gaps: [[5, 7.5]] });
for (const [x, z] of [
  [-12.5, 91],
  [-14.8, 97.4],
  [-12.2, 104],
  [-15.5, 110.5]
])
  set('field-fir', x, z, r(6), 0.9, 0.9, { s: r(0.8, 1.2) });
set('sledge', -10.4, 113.8, 2.4, 0.4, 0.6);
set('half-snowman', -11.4, 115.4, 0.6, 0.7, 0.6);
set('handcart', 9.6, 121.4, 0.5, 0.6, 1.1, { mask: ROAD | STORY });

/* ================= 2 · the avenue, South Lane to the square ================= */
wall(8.4, 28.5, 8.4, 29.4);
wall(8.4, 32.6, 8.4, 41.5);
wall(8.4, 45, 8.4, 54.5);
/* the hut where skates are lent, facing the pond's west gate */
if (set('skate-hut', 14.2, 36, Q * 0.86, 2, 2.4)) {
  set('barrel-table', 17.4, 34.4, 0.3, 0.5);
  set('brazier', 16.4, 28.9, 0.2, 0.5);
  fire(16.4, 0.6, 28.9, 1);
  set('log-seat', 14.7, 28.3, 1.9, 0.8, 0.3);
  set('log-seat', 16.9, 27.0, -0.3, 0.8, 0.3);
  set('woodstack', 12.0, 38.6, Q * 0.86, 0.8, 0.3);
}
orchard(12, 46, 17.5, 54, 4.4);
hedge(-8.4, 24.8, -8.4, 32.4, { gaps: [[2.4, 4.6]] });
hedge(-8.4, 45.4, -8.4, 55.2);
set('laundry', -14.2, 47.6, 0.1, 2.4, 0.5);
set('henhouse', -20.6, 50.6, 0.8, 1, 1.3);
allotment(-14.5, 52, 0, 5);
set('well', -14, 27.4, 0.3, 1.2);

/* ================= 3 · south of the parks and out to the rings ================= */
hedge(22, 106.6, 42, 106.6, { gaps: [[9, 12]] });
orchard(23, 110, 42, 121, 4.8);
set('hayrick', 47.5, 112, 0, 1.3);
set('hayrick', 50.6, 109.2, 1, 1.2, 1.2, { s: 0.86 });
hurdles(46.5, 105.2, 56.6, 105.2);
hedge(-42, 106.6, -22, 106.6, { gaps: [[9, 12]] });
for (const [x, z] of [
  [-25, 111],
  [-29.6, 116.4],
  [-35, 111.6],
  [-40.4, 117.2],
  [-46.5, 110.4]
])
  set('field-fir', x, z, r(6), 1, 1, { s: r(0.85, 1.3) });
set('beehives', -51, 113.4, 0.4, 1.2, 0.5);
allotment(-51, 96, Q, 8);
allotment(-51, 84.5, Q, 9);
wall(-57.4, 78.5, -57.4, 102, {
  gaps: [
    [7, 9.4],
    [17.6, 20]
  ]
});
hurdles(28.8, 71.6, 33.4, 71.6);
orchard(14, 70, 32, 79.5, 4.8);

/* ================= 4 · either side of the ponds ================= */
wall(57.3, 20.5, 57.3, 46, { gaps: [[9.4, 11.8]] });
orchard(47.5, 23.5, 55.5, 42, 4.7);
set('shed-b', 48.6, 45.6, 0, 1.2, 1.1);
hurdles(29.5, 46.6, 44.5, 46.6, { gaps: [[6, 8.4]] });
set('shed-a', 35, 51.4, Math.PI, 1.6, 1.3);
set('compost', 38.6, 52.8, 0, 0.6);
set('raised-bed', 41.6, 49.6, 0, 1.2, 0.6);
set('raised-bed', 41.6, 51.5, 0, 1.2, 0.6);
set('scarecrow', 44.6, 50.4, -0.4, 0.3);
set('fruit-tree', 31.2, 51.8, 1, 0.8, 0.8, { s: 0.5 });
set('fruit-tree', 30.9, 55, 2, 0.8, 0.8, { s: 0.44 });
allotment(-51, 48.8, 0, 12);
hedge(-46.3, 45.6, -46.3, 55, { gaps: [[3, 5]] });
set('snowballs', -26.5, 45.4, 0, 0.4);
set('shrub-2', -21.4, 45.6, 0, 0.6);

/* ================= 5 · north of the square, on the way to the minster ================= */
set('fountain', -13.4, -29.4, 0, 2.3);
for (const a of [0.9, 2.3, 3.9, 5.4]) {
  const x = -13.4 + Math.sin(a) * 4.1,
    z = -29.4 + Math.cos(a) * 4.1;
  set('bench', x, z, Math.atan2(-13.4 - x, -29.4 - z), 0.9, 0.4);
}
for (const [x, z] of [
  [-19.8, -25.6],
  [-19.6, -33],
  [-9, -24.9],
  [10, -33],
  [16.6, -33],
  [10.4, -25.4]
])
  set('linden', x, z, r(6), 0.7, 0.7, { s: r(0.62, 0.74) });
set('notice-board', 13.2, -31.6, 0, 1.3, 0.4);
set('pump', 12.6, -27.6, 0.4, 0.6);
set('postbox', 8.4, -29, -Q, 0.35, 0.35, { mask: ROAD | STORY | TAKEN });
hedge(-26.6, -33, -26.6, -14, { gaps: [[7.4, 9.6]] });
allotment(-43, -28, 0, 21);
set('laundry', -40, -20.8, 0.2, 2.4, 0.5);
set('shed-b', 27.8, -14.5, -Q, 1.2, 1.1);
set('garden-fir', 28.6, -20, 0, 0.8);
hedge(46.2, -31.6, 46.2, -22.4);
allotment(51.8, -28, 0, 22);

/* ================= 6 · the minster: crib and wreath on the plaza, churchyard west, masons east ================= */
set('nativity', -24.4, -64.6, 0.26, 2.2, 2, { mask: STORY | TAKEN | WALL });
set('advent-wreath', 24.6, -63.6, 0, 1.9, 1.9, { mask: STORY | TAKEN | WALL });
for (const [x, z] of [
  [-29.4, -65],
  [-19.2, -65.4],
  [20.2, -66],
  [29.4, -65.4]
])
  set('garden-fir', x, z, r(6), 0.6, 0.6, { mask: STORY | TAKEN | WALL, s: 1.05 });
{
  const X0 = -46,
    X1 = -25,
    Z0 = -118,
    Z1 = -74.5;
  wall(X0, Z1, X1, Z1, { gaps: [[9.2, 11.8]] });
  wall(X0, Z0, X1, Z0);
  wall(X0, Z0, X0, Z1);
  wall(X1, Z0, X1, Z1);
  set('lychgate', (X0 + X1) / 2, Z1, 0, 1.6, 0.8, { mask: ANY & ~TAKEN });
  mark(TAKEN, (X0 + X1) / 2, (Z0 + Z1) / 2, 1.3, 21);
  const kinds = ['grave-cross', 'grave-arch', 'grave-iron', 'grave-arch', 'grave-cross'];
  for (let row = 0; row < 9; row++)
    for (let col = 0; col < 6; col++) {
      const x = X0 + 2.6 + col * 2.5 + (col > 2 ? 3.2 : 0) + r(-0.2, 0.2),
        z = Z1 - 4.2 - row * 4.3 + r(-0.2, 0.2);
      if (r() < 0.2) continue;
      if (set(kinds[r.int(0, 4)], x, z, r(-0.09, 0.09), 0.5, 1, { s: r(0.9, 1.1) }) && r() < 0.45)
        place('grave-light', x + 0.35, z + 0.5, 0, { shade: false });
    }
  for (const [x, z, s] of [
    [X0 + 1.7, Z1 - 2, 1.3],
    [X1 - 1.7, Z1 - 2, 1.4],
    [X0 + 1.8, Z0 + 2.2, 1.5],
    [X1 - 1.8, Z0 + 2.2, 1.35],
    [X1 - 1.6, -97, 1.25]
  ])
    set('field-fir', x, z, r(6), 0.9, 0.9, { s });
  set('bench', X0 + 1.2, -96, Q, 0.9, 0.4);
}
{
  /* the masons have worked here for as long as anyone remembers */
  set('shed-a', 31.6, -84, -Q, 1.6, 1.3);
  set('shed-b', 32, -88.4, -Q, 1.2, 1.1);
  set('ashlar-pile', 27.2, -90.6, 0.4, 1.8, 0.8);
  set('ashlar-pile', 34.6, -96.4, 1.9, 1.8, 0.8);
  set('ashlar-pile', 27.6, -101.6, -0.3, 1.8, 0.8);
  set('shear-legs', 31.2, -93.4, 0.3, 1.6, 1.7);
  set('handcart', 27.4, -86, 0.7, 0.6, 1.1);
  set('ladder', 33.6, -88.4, Q, 0.4, 0.4, { mask: WALL });
  set('barrel', 28.8, -83.2, 0, 0.35);
  set('sledge', 29.6, -98, 1.2, 0.4, 0.6);
  hurdles(24.6, -78.6, 40.6, -78.6, { gaps: [[6, 9]] });
  hurdles(40.8, -79.6, 40.8, -104.5);
  for (const [x, z] of [
    [26.2, -110],
    [32, -114.5],
    [38, -109.5],
    [28.6, -121],
    [36.4, -122.6]
  ])
    set('linden', x, z, r(6), 0.8, 0.8, { s: r(0.7, 0.9) });
}
hedge(-38, -141.6, 40, -141.6, {
  gaps: [
    [14, 17],
    [45, 48]
  ]
});
for (let i = 0; i < 12; i++)
  set('field-fir', -36 + i * 6.6 + r(-1.6, 1.6), -137.4 + r(-1.6, 1.6), r(6), 1, 1, { s: r(0.9, 1.5) });

/* ================= 7 · the outer blocks, west and east alike: fields, sheds, orchards ================= */
for (const s of [-1, 1]) {
  const m = (x, z, ry) => [x * s, z, ry * s];
  /* between South Lane and King Street */
  orchard(...(s < 0 ? [-124, 25] : [83, 25]), ...(s < 0 ? [-102, 38] : [106, 38]), 5);
  tall(74.5 * s, 25, 74.5 * s, 34.5);
  hedge(80 * s, 42, 80 * s, 22, { gaps: [[8, 10.4]] });
  allotment(...m(92, 31, 0), s < 0 ? 31 : 32);
  set('hayrick', ...m(115, 24, 0), 1.3);
  set('beehives', ...m(113, 43.5, 0), 1.2, 0.5);
  /* the south corners */
  hurdles(80 * s, 90, 80 * s, 118, { gaps: [[9, 12]] });
  orchard(...(s < 0 ? [-124, 92] : [86, 92]), ...(s < 0 ? [-88, 118] : [122, 118]), 5.4);
  set('shed-a', ...m(97, 88, Math.PI), 1.6, 1.3);
  set('hayrick', ...m(84, 106, 0), 1.3);
  set('henhouse', ...m(101.5, 87.6, 2.6), 1, 1.3);
  /* between King Street and Plaza Street */
  hedge(76 * s, -28, 76 * s, -8, { gaps: [[9, 11.4]] });
  allotment(...m(122, -24, Q), s < 0 ? 41 : 42);
  set('shrub-2', ...m(97.5, -19, 0), 0.6);
  set('garden-fir', ...m(95, -14, 0), 0.8);
  /* between Plaza Street and North Lane */
  wall(80 * s, -63.4, 122 * s, -63.4, {
    gaps: [
      [12, 15],
      [30, 33]
    ]
  });
  orchard(...(s < 0 ? [-124, -82] : [86, -82]), ...(s < 0 ? [-88, -67] : [122, -67]), 5);
  allotment(...m(80.6, -90, Q), s < 0 ? 51 : 52);
  set('hayrick', ...m(121, -90, 0), 1.3);
  /* the north corners */
  for (let i = 0; i < 9; i++)
    set('field-fir', (80 + i * 5 + r(-1.5, 1.5)) * s, -136 - r(9), r(6), 1.1, 1.1, { s: r(0.9, 1.6) });
  hedge(78 * s, -128.6, 122 * s, -128.6, { gaps: [[18, 21]] });
  set('shed-b', ...m(84, -133, 0.3), 1.2, 1.1);
}

/* ================= 8 · along the pavements: heaps at the corners, a letterbox here and there ================= */
for (const p of MAP.roads)
  for (const c of MAP.roads) {
    if (p.ax === c.ax || p.ax === 'x') continue;
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const x = p.c + a * (p.w / 2 + 3.4),
          z = c.c + b * (c.w / 2 + 3.4),
          q = r();
        if (x < MAP.bounds.x0 || x > MAP.bounds.x1 || z < MAP.bounds.z0 || z > MAP.bounds.z1) continue;
        if (q < 0.34) set('heap-4', x, z, a * b > 0 ? Math.PI / 4 : -Math.PI / 4, 1.7, 0.6);
        else if (q < 0.62) set('heap-2', x, z, a * b > 0 ? Math.PI / 4 : -Math.PI / 4, 1.2, 0.6);
        else if (q < 0.76) set('milepost', x - a * 0.7, z - b * 0.7, 0, 0.3);
        else if (q < 0.9) set('bench', x, z, Math.atan2(-a, -b), 0.9, 0.4);
      }
  }
for (const [x, z, ry] of [
  [-57.2, 8.4, Q],
  [57.2, -8.6, -Q],
  [70.9, 55.2, Q],
  [-71, -47, Q],
  [71, -96.4, Q]
])
  set('postbox', x, z, ry, 0.35, 0.35, { mask: ROAD | STORY | TAKEN | WALL | DOOR });
