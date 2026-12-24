import './field.js'; // evaluation order
import { MAP } from '../../core/collision.js';
import { ROAD_RECTS } from '../map.js';

/* ---------- Where things may stand ----------
   A half-metre plan of the town. Roads, pavements, walls, the way to every door and every place the story uses are marked
   before anything is put down, and each prop marks its own ground, so nothing can block a path or stand in something else. */
export const ROAD = 1,
  WALK = 2,
  WALL = 4,
  DOOR = 8,
  STORY = 16,
  PARK = 32,
  TAKEN = 64,
  ANY = 127;
const S = 0.5,
  X0 = -136,
  Z0 = -168,
  W = 544,
  H = 608,
  plan = new Uint8Array(W * H);

function cells(x, z, hw, hd, ry, fn) {
  const c = Math.cos(ry),
    s = Math.sin(ry),
    ex = Math.abs(hw * c) + Math.abs(hd * s),
    ez = Math.abs(hw * s) + Math.abs(hd * c);
  for (let j = Math.floor((z - ez - Z0) / S); j <= Math.floor((z + ez - Z0) / S); j++)
    for (let i = Math.floor((x - ex - X0) / S); i <= Math.floor((x + ex - X0) / S); i++) {
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const dx = X0 + (i + 0.5) * S - x,
        dz = Z0 + (j + 0.5) * S - z,
        lx = dx * c - dz * s,
        lz = dx * s + dz * c;
      if (Math.abs(lx) <= hw + 0.2 && Math.abs(lz) <= hd + 0.2 && fn(j * W + i) === false) return false;
    }
  return true;
}
/** mark a rectangle (half sizes, turned by ry) */
export const mark = (flag, x, z, hw, hd = hw, ry = 0) =>
  void cells(x, z, hw, hd, ry, k => {
    plan[k] |= flag;
  });
/** is the rectangle free of everything in mask? */
export const free = (x, z, hw, hd = hw, ry = 0, mask = ANY) => cells(x, z, hw, hd, ry, k => (plan[k] & mask) === 0);
export const flagsAt = (x, z) => plan[Math.floor((z - Z0) / S) * W + Math.floor((x - X0) / S)] ?? 0;

/* the houses, seen from their own front door (+z is the street): half width, front and back wall, the door, half the width
   of its steps, where they end, and the ledges of the two ground-floor windows [x, height, z] */
export const SITE = [
  { hw: 3.6, f: 4.4, b: -4.5, door: 0, dw: 1.35, stoop: 5.42, sill: 0.34, ledges: [], front: 5.2 },
  {
    hw: 2.8,
    f: 5,
    b: -5,
    door: -1.62,
    dw: 0.98,
    stoop: 7.65,
    sill: 0.78,
    ledges: [
      [0.18, 1.55],
      [1.72, 1.55]
    ],
    front: 5
  },
  {
    hw: 3,
    f: 5.2,
    b: -5.2,
    door: 1.75,
    dw: 1.08,
    stoop: 8.15,
    sill: 0.95,
    ledges: [
      [-1.85, 1.6],
      [-0.05, 1.6]
    ],
    front: 5.2
  },
  { hw: 4.8, f: 3.5, b: -3.7, door: -0.3, dw: 1.45, stoop: 4.58, sill: 0.3, ledges: [], front: 3.95 }
];
SITE.push(SITE[1]);
/** a point in the frame of a lot */
export const onLot = (l, x, z) => {
  const c = Math.cos(l.ry),
    s = Math.sin(l.ry);
  return [l.x + x * c + z * s, l.z - x * s + z * c];
};

for (const r of ROAD_RECTS) {
  const x = (r.x0 + r.x1) / 2,
    z = (r.z0 + r.z1) / 2,
    w = (r.x1 - r.x0) / 2,
    d = (r.z1 - r.z0) / 2;
  mark(WALK, x, z, w + 1.95, d + 1.95);
  mark(ROAD, x, z, w - 0.2, d - 0.2);
}
for (let a = 0; a < 48; a++)
  for (let q = 1; q < 24; q += 1.4) mark(WALK, Math.cos(a / 7.64) * q, Math.sin(a / 7.64) * q, 0.9);
{
  const p = MAP.plots.cathedralPlaza,
    c = MAP.plots.cathedral;
  mark(WALK, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, (p.x1 - p.x0) / 2, (p.z1 - p.z0) / 2);
  mark(WALL, c.x, c.z, c.w / 2 + 0.6, c.d / 2 + 0.6);
}
for (const p of MAP.parks) mark(PARK, p.x, p.z, 12.6, 11.6);
for (const l of MAP.lots) {
  const q = SITE[l.v],
    [x, z] = onLot(l, 0, (q.f + q.b) / 2),
    [dx, dz] = onLot(l, q.door, (q.f + l.setback) / 2 - 0.5);
  mark(WALL, x, z, q.hw, (q.f - q.b) / 2, l.ry);
  mark(DOOR, dx, dz, q.dw - 0.12, (l.setback - q.f) / 2, l.ry);
}
for (const l of MAP.lampAnchors) mark(TAKEN, l.x, l.z, 0.35);

/* places the story, the paper stars and the travel menu use: [x, z, radius]. tests/e2e and the lab check the stars */
for (const [x, z, r] of [
  /* the twenty-four paper stars, story/script-lines.js */
  ...[
    [5.9, 108],
    [-6.1, 86],
    [6.1, 52],
    [24.5, 43],
    [-38, 24.5],
    [19.5, -9],
    [-7.4, 9.6],
    [-19, -47],
    [10.5, -66],
    [-46, 6.4],
    [-114, -6.4],
    [-69.4, -22],
    [46, -6.4],
    [69.4, 22],
    [-25.5, 101.5],
    [25.5, 86],
    [-24, 67.3],
    [-58, -143],
    [96, -45.3],
    [96, 67.3],
    [58.7, -70],
    [13, 24.6],
    [-13, 24.6],
    [3.4, -19.6]
  ].map(p => [...p, 0.9]),
  [0, 125, 5.5], // where Santa wakes, outside the south gate
  [-1.9, 113.4, 2.5], // the gatekeeper
  [-114.6, 3.2, 1.5],
  [3.7, 18.6, 3.4], // the postman and his letters
  [-9.2, 13.6, 4.4], // the old sleigh and its team
  [-13, 22, 1.5], // the lens for its departure
  [0, 12, 6],
  [0, 20.5, 4.5], // where it lands
  [12, -51, 4.6], // the bell frame, and the lens in front of it
  [3, -38, 1.5],
  [12, -43, 2],
  [-32, 44.4, 3], // from the snow people to the fawn's three clearings
  [-32, 47.2, 2.6],
  [-4, 74, 2.6],
  [32, 99.5, 2.6],
  [32, 40.8, 2],
  [-32, 100.5, 2],
  [34.2, 99.3, 2],
  [-8.2, -57.6, 1.6]
])
  mark(STORY, x, z, r);
