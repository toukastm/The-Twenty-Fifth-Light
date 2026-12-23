import { clamp } from './kit.js';

/* ---------- colliders: boxes and circles in a spatial hash ---------- */
const CELL = 6,
  HASH = new Map();
function hkey(i, j) {
  return i * 1000 + j;
}
function addCol(c) {
  const x0 = Math.floor(c.x0 / CELL),
    x1 = Math.floor(c.x1 / CELL),
    z0 = Math.floor(c.z0 / CELL),
    z1 = Math.floor(c.z1 / CELL);
  for (let i = x0; i <= x1; i++)
    for (let j = z0; j <= z1; j++) {
      const k = hkey(i, j);
      let a = HASH.get(k);
      if (!a) HASH.set(k, (a = []));
      a.push(c);
    }
}
export function removeCol(c) {
  if (!c) return;
  const x0 = Math.floor(c.x0 / CELL),
    x1 = Math.floor(c.x1 / CELL),
    z0 = Math.floor(c.z0 / CELL),
    z1 = Math.floor(c.z1 / CELL);
  for (let i = x0; i <= x1; i++)
    for (let j = z0; j <= z1; j++) {
      const a = HASH.get(hkey(i, j));
      if (a) {
        const k = a.indexOf(c);
        if (k >= 0) a.splice(k, 1);
      }
    }
}
export function colBox(x0, z0, x1, z1, tag) {
  const c = { t: 0, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), tag };
  addCol(c);
  return c;
}
export function colCircle(x, z, r, tag) {
  const c = { t: 1, x, z, r, x0: x - r, x1: x + r, z0: z - r, z1: z + r, tag };
  addCol(c);
  return c;
}
const _seen = new Set();
function nearCols(x, z, fn) {
  _seen.clear();
  const i0 = Math.floor(x / CELL),
    j0 = Math.floor(z / CELL);
  for (let i = i0 - 1; i <= i0 + 1; i++)
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const a = HASH.get(hkey(i, j));
      if (a)
        for (const c of a) {
          if (!_seen.has(c)) {
            _seen.add(c);
            fn(c);
          }
        }
    }
}
/* the town map, 1 unit = 1 m; filled in by p2 (roads, plots, lots, anchors) and shared with TownAssets.map */
export const TA = window.TownAssets,
  TCFG = TA.config;
export const MAP = {
  unit: 'm',
  bounds: { x0: -128, x1: 128, z0: -160, z1: 128 }, // where the player can walk
  roads: [], // {name, ax:'z'|'x', c, a0, a1, w}: ax 'z' runs north-south at x=c
  plots: {
    market: { x: 0, z: 0, r: 24 }, // Market Square, paved circle
    heroTree: { x: 0, z: 0, r: 4.2, maxH: 19 },
    cathedralPlaza: { x0: -34, x1: 34, z0: -69, z1: -40 }, // kept clear so the spires can be seen from the square
    cathedral: { x: 0, z: -99.5, w: 42, d: 66, maxH: 64, facing: '+Z' }
  },
  parks: [],
  gates: [],
  lots: [],
  lampAnchors: [],
  forest: { inner: 6, outer: 64 },
  landmarks: []
};
TA.map = MAP;
export const BND = MAP.bounds;
export function resolve(p, r) {
  // p: {x,z} mutated
  for (let it = 0; it < 2; it++) {
    nearCols(p.x, p.z, c => {
      if (c.t === 1) {
        const dx = p.x - c.x,
          dz = p.z - c.z,
          d = Math.hypot(dx, dz),
          m = r + c.r;
        if (d < m && d > 1e-5) {
          p.x = c.x + (dx / d) * m;
          p.z = c.z + (dz / d) * m;
        }
      } else {
        const cx = clamp(p.x, c.x0, c.x1),
          cz = clamp(p.z, c.z0, c.z1);
        const dx = p.x - cx,
          dz = p.z - cz,
          d = Math.hypot(dx, dz);
        if (d < 1e-5) {
          const l = p.x - c.x0,
            rr = c.x1 - p.x,
            t = p.z - c.z0,
            b = c.z1 - p.z,
            mn = Math.min(l, rr, t, b);
          if (mn === l) p.x = c.x0 - r;
          else if (mn === rr) p.x = c.x1 + r;
          else if (mn === t) p.z = c.z0 - r;
          else p.z = c.z1 + r;
        } else if (d < r) {
          p.x = cx + (dx / d) * r;
          p.z = cz + (dz / d) * r;
        }
      }
    });
  }
  p.x = clamp(p.x, BND.x0, BND.x1);
  p.z = clamp(p.z, BND.z0, BND.z1);
}
export function blocked(x, z, r) {
  let hit = false;
  nearCols(x, z, c => {
    if (hit) return;
    if (c.t === 1) {
      if (Math.hypot(x - c.x, z - c.z) < r + c.r) hit = true;
    } else {
      const cx = clamp(x, c.x0, c.x1),
        cz = clamp(z, c.z0, c.z1);
      if (Math.hypot(x - cx, z - cz) < r) hit = true;
    }
  });
  return hit;
}
