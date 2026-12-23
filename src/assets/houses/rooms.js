import {
  Geo,
  basis,
  chamferBox,
  clamp,
  extrude,
  hash2,
  lerp,
  placeAt,
  rectPts,
  sweep,
  vec3
} from '../core/geometry.js';
import { box3, point3 } from '../core/navigation.js';
import { lanternPart } from '../parts/facade.js';
import { addBox, candlestickPart, firRope, giftPart, roomTreePart } from '../parts/interior.js';
import { addRug, framedPainting, furniturePart, placeFurniture } from '../parts/furniture.js';
import { archGarland, helixPath, sconcePart } from '../parts/rooms.js';
import { slopeQuads } from './facades.js';
import {
  boardedFloor,
  dressWindows,
  levelBanister,
  partition,
  spiralLanding,
  spiralStair,
  stairLanding,
  straightStair
} from './interior.js';
import { addFlue, fireplace, hangChandelier } from './hearths.js';
const { PI, sin, cos, abs, min, max, round, hypot } = Math;

/* ---------- Rooms ---------- */

/** colliders for the four outer walls of a storey. S = [width, front z, back z, y, height] */
function shellWalls(nav, f, [w, zf, zb, y, h], t, o = {}) {
  nav.line(f, 'x', zf - t / 2, -w / 2, w / 2, y, y + h, t, o.front, 'exterior');
  nav.line(f, 'x', zb + t / 2, -w / 2, w / 2, y, y + h, t, o.back, 'exterior');
  nav.line(f, 'z', -w / 2 + t / 2, zb, zf, y, y + h, t, o.left, 'exterior');
  nav.line(f, 'z', w / 2 - t / 2, zb, zf, y, y + h, t, o.right, 'exterior');
}

/** panelled dado round a room. rect = inner wall faces; gaps = {front:[[a,b]],…}; windows that reach below its top are left free */
function addDado(K, rect, y, h, log, o = {}) {
  const [x0, x1, z0, z1] = rect,
    mat = o.mat || 'paint',
    c = o.color || '#7d8f86',
    c2 = o.panel || c,
    sides = {
      front: ['x', z1, x0, x1, PI],
      back: ['x', z0, x0, x1, 0],
      left: ['z', x0, z0, z1, PI / 2],
      right: ['z', x1, z0, z1, -PI / 2]
    };
  for (const [sd, [ax, q, a, b, ry]] of Object.entries(sides)) {
    const block = (o[sd] || []).slice();
    for (const w of log) {
      const p = vec3(w.x, w.y, -w.t).applyMatrix4(w.m),
        u = ax === 'x' ? p.x : p.z,
        d = ax === 'x' ? p.z : p.x;
      if (abs(d - q) < 0.12 && p.y < y + h + 0.06 && p.y + w.h > y + 0.1)
        block.push([u - w.w / 2 - 0.1, u + w.w / 2 + 0.1]);
    }
    let S = [[a, b]];
    for (const [p, r] of block)
      S = S.flatMap(([u, v]) =>
        r <= u || p >= v
          ? [[u, v]]
          : [
              [u, p],
              [r, v]
            ].filter(([s, e]) => e - s > 0.08)
      );
    for (const [u, v] of S) {
      const L = v - u,
        m = (u + v) / 2,
        n = max(1, round(L / 0.62));
      K.at(ax === 'x' ? placeAt(m, y, q, { ry }) : placeAt(q, y, m, { ry }), () => {
        addBox(K, mat, L, h, 0.02, 0, h / 2, 0.01, c, 0.002);
        addBox(K, mat, L, 0.13, 0.034, 0, 0.065, 0.018, c, 0.008);
        addBox(K, mat, L, 0.05, 0.06, 0, h, 0.028, c, 0.014);
        for (let i = 0; i < n; i++) {
          const w = L / n - 0.1;
          if (w > 0.1) {
            K.add(
              mat,
              sweep(
                [
                  [0.022, 0],
                  [0.012, 0.016],
                  [-0.01, 0.012],
                  [-0.02, 0]
                ],
                rectPts(-L / 2 + ((i + 0.5) * L) / n, 0.2, w, h - 0.31),
                { closed: true }
              ),
              { m: placeAt(0, 0, 0.02), color: c }
            );
            if (c2 !== c)
              addBox(
                K,
                mat,
                w - 0.06,
                h - 0.37,
                0.004,
                -L / 2 + ((i + 0.5) * L) / n,
                0.2 + (h - 0.31) / 2,
                0.022,
                c2,
                0.001
              );
          }
        }
      });
    }
  }
}

/** inside of a pitched roof: lining boards, rafters, collars, ridge purlin. P in roof coordinates, runs along z */
function rafters(K, P, z0, z1, o = {}) {
  const { cuts = [], collar, gap = 0.86, yMin = -1e9 } = o,
    m = (P.length - 1) / 2,
    ins = o.inset || (() => 0),
    n = max(2, round((z1 - z0) / gap));
  for (const s of [-1, 1]) {
    const C = cuts.filter(c => c.s === s);
    for (let i = 0; i < m; i++) {
      let a = s < 0 ? P[i] : P[P.length - 1 - i],
        b = s < 0 ? P[i + 1] : P[P.length - 2 - i];
      if (b[1] < yMin + 0.05) continue;
      if (a[1] < yMin) a = [lerp(a[0], b[0], (yMin - a[1]) / (b[1] - a[1])), yMin];
      const l = hypot(b[0] - a[0], b[1] - a[1]),
        V = vec3((b[0] - a[0]) / l, (b[1] - a[1]) / l, 0),
        N = vec3(s * V.y * (s < 0 ? -1 : -1) * -1, 0, 0);
      N.set(-s * abs(V.y), -abs(V.x), 0);
      const off = p => [p[0] + N.x * 0.135, p[1] + N.y * 0.135],
        A = off(a),
        Bb = off(b),
        dy = N.y * 0.135;
      for (const q of slopeQuads(
        A,
        Bb,
        [z0 + ins(a[1]), z1 - ins(a[1])],
        [z0 + ins(b[1]), z1 - ins(b[1])],
        C.map(c => ({ ...c, y0: c.y0 + dy, y1: c.y1 + dy }))
      ))
        K.add('board', new Geo().quadFlat(q[0], q[1], q[2], q[3], N.toArray()), { color: '#b08a66' });
      for (let j = 0; j <= n; j++) {
        const z = lerp(z0 + 0.1, z1 - 0.1, j / n);
        let S = [[A[1], Bb[1]]];
        for (const c of C)
          if (z > c.z0 - 0.07 && z < c.z1 + 0.07)
            S = S.flatMap(([u, v]) =>
              [
                [u, c.y0 + dy],
                [c.y1 + dy, v]
              ].filter(([p, q]) => q - p > 0.1)
            );
        for (let [u, v] of S) {
          if (o.inset) {
            const e = min(z - z0, z1 - z);
            while (v > u + 0.1 && ins(v) > e - 0.05) v -= 0.1;
            if (v <= u + 0.1) continue;
          }
          const X = y => lerp(A[0], Bb[0], (y - A[1]) / (Bb[1] - A[1])),
            p = vec3(X(u), u, z),
            q = vec3(X(v), v, z),
            L = p.distanceTo(q),
            c = p.add(q).multiplyScalar(0.5).addScaledVector(N, 0.075);
          K.add('timber', chamferBox(L, 0.15, 0.12, 0.014), {
            m: basis(V, N.clone().negate(), vec3(V.y * -N.x - V.x * -N.y > 0 ? 0 : 0, 0, 1), c),
            uv: 'box',
            du: j * 0.7
          });
        }
      }
      for (const c of C) {
        if (c.y0 + dy < A[1] || c.y1 + dy > Bb[1] + 0.2) continue;
        const at = (y, o) => {
            const t = (y - a[1]) / (b[1] - a[1]);
            return [lerp(a[0], b[0], t) - N.x * o, y - N.y * o];
          },
          g = new Geo(),
          q = (z, n) => {
            const p = at(c.y0, 0.12),
              r = at(c.y1, 0.12),
              u = at(c.y1, -0.24),
              v = at(c.y0, -0.24);
            g.quadFlat([p[0], p[1], z], [r[0], r[1], z], [u[0], u[1], z], [v[0], v[1], z], [0, 0, n]);
          };
        q(c.z0, 1);
        q(c.z1, -1);
        for (const [y, n] of [
          [c.y0, 1],
          [c.y1, -1]
        ]) {
          const p = at(y, 0.14),
            r = at(y, -0.24);
          g.quadFlat([p[0], p[1], c.z0], [p[0], p[1], c.z1], [r[0], r[1], c.z1], [r[0], r[1], c.z0], [0, n, 0]);
        }
        K.add('board', g, { color: '#8f6c4c' });
        for (const y of [c.y0 - 0.06, c.y1 + 0.06]) {
          const p = at(y, -0.2);
          K.add('timber', chamferBox(0.13, 0.13, c.z1 - c.z0 + 0.3, 0.014), {
            m: placeAt(p[0], p[1], (c.z0 + c.z1) / 2),
            uv: 'box',
            grain: 2
          });
        }
        K.add('board', chamferBox(0.4, 0.035, c.z1 - c.z0 + 0.04, 0.01), {
          m: placeAt(at(c.y0, 0)[0] + s * 0.06, c.y0 + 0.03, (c.z0 + c.z1) / 2),
          grain: 2,
          color: '#d0ab84'
        });
      }
    }
  }
  const top = P[m];
  K.add('timber', chamferBox(0.14, 0.2, z1 - z0 - 2 * ins(top[1]), 0.016), {
    m: placeAt(top[0], top[1] - 0.36, (z0 + z1) / 2),
    uv: 'box'
  });
  if (collar)
    for (let j = 0; j <= n; j++) {
      const z = lerp(z0 + 0.1, z1 - 0.1, j / n),
        hw = i => {
          const s = i,
            k = s < 0 ? 0 : P.length - 1,
            e = s < 0 ? 1 : -1;
          for (let q = k; q !== m; q += e) {
            const a = P[q],
              b = P[q + e];
            if (b[1] >= collar && a[1] < collar) return lerp(a[0], b[0], (collar - a[1]) / (b[1] - a[1]));
          }
          return 0;
        },
        a = hw(-1) + 0.12,
        b = hw(1) - 0.12;
      if (b - a > 0.4 && (!o.inset || min(z - z0, z1 - z) > ins(collar) + 0.1))
        K.add('timber', chamferBox(b - a, 0.16, 0.12, 0.014), { m: placeAt((a + b) / 2, collar, z), uv: 'box', du: j });
    }
}

/** tree with collider and its own pool of light */
const placeTree = (K, nav, f, v, x, y, z, L) => {
  K.put(roomTreePart(v), placeAt(x, y, z, { ry: v * 2 }));
  nav.wall(f, x - 0.42, x + 0.42, y, y + 1.6, z - 0.42, z + 0.42, 'tree');
};
const kneeWall = (K, axis, c, a, b, y, h, s) => {
  const n = round((b - a) / 0.16);
  for (let i = 0; i < n; i++) {
    const u = a + ((i + 0.5) * (b - a)) / n,
      v = 0.86 + 0.24 * hash2(i, c * 10);
    axis === 'z'
      ? addBox(K, 'board', 0.025, h, (b - a) / n - 0.005, c, y + h / 2, u, [v, v * 0.95, v * 0.88], 0.004)
      : addBox(K, 'board', (b - a) / n - 0.005, h, 0.025, u, y + h / 2, c, [v, v * 0.95, v * 0.88], 0.004);
  }
  axis === 'z'
    ? addBox(K, 'timber', 0.08, 0.07, b - a, c - s * 0.03, y + h, (a + b) / 2)
    : addBox(K, 'timber', b - a, 0.07, 0.08, (a + b) / 2, y + h, c - s * 0.03);
};
const addLampAnchor = (L, floor, x, y, z, intensity = 15, color = '#ffc48c') =>
  L.push({ floor, kind: 'lamp', position: point3(x, y, z), color, intensity });

/* A · Fachwerk gable: Stube, bel-étage, children's floor, attic store */
export function roomsFachwerk({ I, RI, W, nav }, P, cuts, roofZ) {
  const F = [0.34, 3.18, 5.88, 8.48],
    R0 = [-3.26, 3.26, -4.16, 4.06],
    R1 = [-3.51, 3.51, -4.36, 4.58],
    R2 = [-3.66, 3.66, -4.46, 4.96],
    H1 = [2.27, 3.3, -0.94, 1.93],
    H2 = [2.45, 3.51, -0.74, 2.13],
    H3 = [1.16, 2.19, -0.48, 2.3],
    L = [],
    [k0, k1, k2, k3] = I,
    cur = ['#8d1f24', '#33574a', '#b58a3e'];
  shellWalls(nav, 0, [7.2, 4.4, -4.5, 0, 3.1], 0.34, { front: [[-0.7, 0.7]] });
  shellWalls(nav, 1, [7.5, 4.82, -4.6, 3.1, 2.7], 0.24);
  shellWalls(nav, 2, [7.8, 5.2, -4.7, 5.8, 2.6], 0.24);
  boardedFloor(k0, nav, 0, R0, F[0], { ground: true, color: '#efdfc6' });
  boardedFloor(k1, nav, 1, R1, F[1], { holes: [H1], below: R0 });
  boardedFloor(k2, nav, 2, R2, F[2], { holes: [H2], below: R1 });
  boardedFloor(k3, nav, 3, R2, F[3], { holes: [H3], color: '#cbb08c' });
  nav.floor(0, [-0.7, 0.7, 4.0, 4.76], F[0], 'threshold');
  // stairs
  straightStair(k0, nav, {
    x: 2.765,
    y: F[0],
    z: 2.9,
    ry: PI,
    n: 16,
    rise: 2.84 / 16,
    run: 0.256,
    from: 0,
    to: 1,
    id: 'stube-parlour'
  });
  straightStair(k1, nav, {
    x: 2.995,
    y: F[1],
    z: 2.9,
    ry: PI,
    n: 15,
    rise: 0.18,
    run: 0.26,
    from: 1,
    to: 2,
    spandrel: 0.95,
    id: 'parlour-nursery'
  });
  straightStair(k2, nav, {
    x: 1.675,
    y: F[2],
    z: 2.9,
    ry: PI,
    n: 14,
    rise: 2.6 / 14,
    run: 0.26,
    from: 2,
    to: 3,
    open: [1, -1],
    id: 'nursery-attic'
  });
  levelBanister(k1, nav, 1, [2.24, 1.93], [2.24, -0.94], F[1]);
  levelBanister(k1, nav, 1, [2.24, 1.93], [2.5, 1.93], F[1], { garland: false, posts: false });
  levelBanister(k2, nav, 2, [2.42, 2.13], [2.42, -0.74], F[2]);
  levelBanister(k2, nav, 2, [2.42, 2.13], [3.6, 2.13], F[2]);
  for (const x of [1.13, 2.22]) levelBanister(k3, nav, 3, [x, 2.3], [x, -0.48], F[3], { garland: x < 2 });
  levelBanister(k3, nav, 3, [1.13, 2.3], [2.22, 2.3], F[3], { garland: false, posts: false });
  // ground floor — Stube with hearth and tiled stove, scullery behind
  partition(k0, nav, 0, 'x', -2.9, R0[0], R0[1], F[0], 2.67, [[-2.35, 1.1, 2.1]]);
  archGarland(k0, placeAt(-2.35, F[0], -2.83), 1.1, 2.1);
  fireplace(k0, nav, 0, { x: 1.35, y: F[0], z: -2.4, h: 2.67, d: 0.56, art: 'wreath', light: L });
  addDado(k0, [R0[0], R0[1], -2.83, R0[3]], F[0], 0.86, W.log, {
    mat: 'oak',
    color: '#9a7350',
    front: [[-0.82, 0.82]],
    back: [[-3.3, 3.3]],
    right: [[-0.95, 3]]
  });
  placeFurniture(k0, nav, 0, 'kachel', -1.5, F[0], 0.6);
  addFlue(k0, nav, 0, -1.5, 0.6, 0.56, 0.48, F[0] + 1.96, 0.71, 'inner');
  placeFurniture(k0, nav, 0, 'table', -2.3, F[0], 2.36);
  for (const x of [-2.65, -1.95]) {
    placeFurniture(k0, nav, 0, 'chair', x, F[0], 1.64);
    placeFurniture(k0, nav, 0, 'chair', x, F[0], 3.08, PI);
  }
  hangChandelier(k0, -2.3, 3.0, 2.36, 0.95);
  placeTree(k0, nav, 0, 0, -0.42, F[0], -1.98);
  placeFurniture(k0, nav, 0, 'armchair', 0.5, F[0], -0.72, PI + 0.35, '#7c2226');
  placeFurniture(k0, nav, 0, 'armchair', 1.72, F[0], -0.62, PI - 0.5, '#7c2226');
  addRug(k0, 1.15, F[0], -1.2, 2.3, 1.35);
  addRug(k0, -0.1, F[0], 2.5, 1.5, 1.0, 1, PI / 2);
  placeFurniture(k0, nav, 0, 'shelf', -3.06, F[0], -0.75, PI / 2);
  placeFurniture(k0, nav, 0, 'chest', 2.86, F[0], -2.05, -PI / 2);
  for (const x of [-1.05, 1.05]) k0.put(sconcePart(), placeAt(x, 2.1, 4.05, { ry: PI }));
  framedPainting(k0, 0, 0.62, 0.5, placeAt(-3.24, 2.15, 0.2, { ry: PI / 2 }));
  k0.put(lanternPart(), placeAt(0.95, 2.75, 4.05, { ry: PI, s: 0.62 }));
  placeFurniture(k0, nav, 0, 'range', 2.5, F[0], -3.74);
  placeFurniture(k0, nav, 0, 'dresser', 0.62, F[0], -3.9);
  placeFurniture(k0, nav, 0, 'barrel', -2.95, F[0], -3.84);
  placeFurniture(k0, nav, 0, 'sacks', -0.75, F[0], -3.9, 0, undefined, { solid: false });
  nav.wall(0, -1.2, -0.3, F[0], 1.1, -4.16, -3.7, 'furniture');
  // first floor — stair hall, best bedroom, study
  partition(k1, nav, 1, 'z', 1.25, R1[2], R1[3], F[1], 2.53, [
    [3.5, 1.0, 2.1],
    [-1.2, 1.0, 2.1]
  ]);
  partition(k1, nav, 1, 'x', 0.6, R1[0], 1.18, F[1], 2.53);
  archGarland(k1, placeAt(1.32, F[1], -1.2, { ry: PI / 2 }), 1, 2.1);
  archGarland(k1, placeAt(1.32, F[1], 3.5, { ry: PI / 2 }), 1, 2.1);
  fireplace(k1, nav, 1, {
    x: 0.72,
    y: F[1],
    z: -2.9,
    ry: -PI / 2,
    w: 1.3,
    h: 2.53,
    d: 0.5,
    stack: 0.8,
    stockings: 3,
    art: 1,
    light: L
  });
  addFlue(k1, nav, 1, 1.35, -2.9, 0.95, 0.7, F[1], 2.53);
  addFlue(k1, nav, 1, -1.5, 0.6, 0.7, 0.6, F[1], 2.53, 'inner');
  addDado(k1, R1, F[1], 0.8, W.log, {
    color: '#8fa097',
    panel: '#a5b3a6',
    front: [[1.1, 1.4]],
    back: [[1.1, 1.4]],
    left: [[0.45, 0.75]]
  });
  placeFurniture(k1, nav, 1, 'bed', 0.0, F[1], 1.76, 0, '#7c2226');
  placeFurniture(k1, nav, 1, 'chest', -0.1, F[1], 3.12);
  placeFurniture(k1, nav, 1, 'wardrobe', -2.74, F[1], 1.0);
  placeFurniture(k1, nav, 1, 'armchair', -2.85, F[1], 3.8, 2.5, '#3d5a4c');
  placeFurniture(k1, nav, 1, 'round', -1.95, F[1], 4.05);
  addRug(k1, -1.6, F[1], 2.5, 1.5, 1.9, 1, 0);
  placeFurniture(k1, nav, 1, 'desk', -0.35, F[1], -3.96);
  placeFurniture(k1, nav, 1, 'chair', -0.35, F[1], -3.2, PI);
  placeFurniture(k1, nav, 1, 'shelf', -2.8, F[1], 0.34, PI);
  placeFurniture(k1, nav, 1, 'shelf', -0.35, F[1], 0.34, PI);
  placeFurniture(k1, nav, 1, 'armchair', -0.95, F[1], -1.95, PI / 2 + 0.5, '#3d5a4c');
  placeFurniture(k1, nav, 1, 'wheel', -2.7, F[1], -3.7, 0.5);
  addRug(k1, -1.2, F[1], -2.1, 2.2, 1.5);
  framedPainting(k1, 2, 0.7, 0.56, placeAt(-3.49, F[1] + 1.55, -0.6, { ry: PI / 2 }));
  framedPainting(k1, 3, 0.56, 0.46, placeAt(1.33, F[1] + 1.55, 1.2, { ry: PI / 2 }));
  for (const z of [0.1, 2.2]) k1.put(sconcePart(), placeAt(1.325, F[1] + 1.6, z === 0.1 ? 0.0 : 2.25, { ry: PI / 2 }));
  hangChandelier(k1, -1.4, 5.71, 2.7, 0.7);
  hangChandelier(k1, -1.3, 5.71, -1.8, 0.7);
  placeFurniture(k1, nav, 1, 'chest', 3.2, F[1], -3.2, -PI / 2);
  // second floor — children's rooms and landing
  partition(k2, nav, 2, 'z', -0.5, R2[2], R2[3], F[2], 2.43, [
    [3.75, 0.95, 2.05],
    [-1.5, 0.95, 2.05]
  ]);
  partition(k2, nav, 2, 'x', 0.6, R2[0], -0.57, F[2], 2.43);
  archGarland(k2, placeAt(-0.43, F[2], -1.5, { ry: PI / 2 }), 0.95, 2.05);
  archGarland(k2, placeAt(-0.43, F[2], 3.75, { ry: PI / 2 }), 0.95, 2.05);
  addFlue(k2, nav, 2, 1.35, -2.9, 0.95, 0.7, F[2], 2.43);
  addFlue(k2, nav, 2, -1.5, 0.6, 0.7, 0.6, F[2], 2.43, 'inner');
  addDado(k2, R2, F[2], 0.78, W.log, {
    color: '#a88a5c',
    panel: '#c2a878',
    front: [[-0.65, -0.35]],
    back: [[-0.65, -0.35]],
    left: [[0.45, 0.75]]
  });
  placeFurniture(k2, nav, 2, 'bed', -2.72, F[2], 1.8, 0, '#2f4a6b');
  placeFurniture(k2, nav, 2, 'horse', -1.25, F[2], 2.5, 1.1);
  placeFurniture(k2, nav, 2, 'chest', -2.8, F[2], 4.62, PI);
  addRug(k2, -1.55, F[2], 3.6, 1.3, 0.9);
  k2.put(giftPart(2), placeAt(-1.0, F[2], 1.0, { ry: 0.5 }));
  k2.put(giftPart(0), placeAt(-1.05, F[2], 1.5, { ry: 1.2, s: 0.8 }));
  placeFurniture(k2, nav, 2, 'bed', -2.72, F[2], -3.36, 0, '#8d1f24');
  placeFurniture(k2, nav, 2, 'wardrobe', -2.85, F[2], 0.2, PI);
  placeFurniture(k2, nav, 2, 'round', -1.15, F[2], -3.85);
  addRug(k2, -1.4, F[2], -1.6, 1.4, 1.0, 1);
  placeFurniture(k2, nav, 2, 'wheel', 3.1, F[2], -3.9, -0.5);
  placeFurniture(k2, nav, 2, 'stool', 2.5, F[2], -3.3);
  placeFurniture(k2, nav, 2, 'chest', 0.2, F[2], -4.18);
  placeFurniture(k2, nav, 2, 'shelf', 3.46, F[2], -3.0 + 0.35 + 0.0, -PI / 2, undefined, { solid: true });
  placeFurniture(k2, nav, 2, 'bench', 2.75, F[2], 4.7, PI);
  framedPainting(k2, 1, 0.62, 0.5, placeAt(-0.42, F[2] + 1.5, 1.2, { ry: PI / 2 }));
  for (const z of [0.1, 2.3]) k2.put(sconcePart(), placeAt(-0.425, F[2] + 1.55, z, { ry: PI / 2 }));
  hangChandelier(k2, 0.5, 8.31, -2.2, 0.65);
  // attic
  for (const s of [-1, 1]) {
    kneeWall(k3, 'z', s * 2.95, R2[2], 5.16, F[3], 1.02, s);
    nav.wall(3, s * 2.42, s * 3.9, F[3], F[3] + 2, R2[2], 5.2, 'eaves');
  }
  nav.line(3, 'x', 5.3, -3.9, 3.9, F[3], 13, 0.24);
  nav.line(3, 'x', -4.58, -3.9, 3.9, F[3], 13, 0.24);
  boardedFloor(k3, nav, 3, [-3.66, 3.66, 4.96, 5.18], F[3], { beams: false, below: false, color: '#cbb08c' });
  addFlue(k3, nav, 3, 1.35, -2.9, 0.93, 0.68, F[3], 2.5);
  addFlue(k3, nav, 3, -1.5, 0.6, 0.68, 0.58, F[3], 2.5);
  for (const [n, x, z, a] of [
    ['crate', -2.3, -2.2, 0.2],
    ['crate', -2.35, -2.85, -0.1],
    ['barrel', -2.35, 2.2, 0],
    ['barrel', -2.3, 2.85, 1],
    ['sacks', -2.2, -3.95, 0.3],
    ['chest', 2.1, 3.95, -PI / 2],
    ['wheel', -2.1, 4.3, 0.7],
    ['horse', 0.3, -3.9, 0.4],
    ['crate', 2.3, -1.4, 0]
  ])
    placeFurniture(k3, nav, 3, n, x, F[3], z, a);
  k3.put(giftPart(1), placeAt(-2.32, F[3] + 0.5, -2.2, { ry: 0.3, s: 0.8 }));
  firRope(
    k3,
    [-2, -1, 0, 1, 2].map(x => vec3(x * 0.95, F[3] + 2.12, 1.1)),
    { tie: 0.95, drape: 0.14, size: 0.6 }
  );
  k3.put(lanternPart(), placeAt(1.35, F[3] + 1.75, -2.55, { s: 0.7 }));
  rafters(RI, P, roofZ[0], roofZ[1], { cuts, collar: 10.78, yMin: 9.2 });
  dressWindows(W.log, I, F, { curtain: cur });
  addLampAnchor(L, 0, -0.2, 2.45, 1.2, 17);
  addLampAnchor(L, 1, -0.2, 5.2, 2.0, 15);
  addLampAnchor(L, 2, 0.3, 7.8, 0.6, 15);
  addLampAnchor(L, 3, 0, 10.3, 1.5, 20, '#ffbd80');
  nav.trigger(0, 'entrance', -1.1, 1.1, 0, 2.9, 2.9, 6.0, { door: 'front' });
  nav.tour = [
    [0, 0, 7.5],
    [0, 0.34, 4.2],
    [0.2, 0.34, 1.2],
    [0.2, 0.34, 3.2],
    [2.765, 0.34, 3.42],
    [2.765, 3.18, -1.35],
    [1.75, 3.18, -1.25],
    [-0.3, 3.18, -1.2],
    [1.75, 3.18, -1.25],
    [1.78, 3.18, 3.5],
    [2.995, 3.18, 3.45],
    [2.995, 5.88, -1.2],
    [0.5, 5.88, -1.4],
    [0.5, 5.88, 3.45],
    [1.675, 5.88, 3.45],
    [1.675, 8.48, -0.95],
    [0.2, 8.48, -1.2],
    [0.2, 8.48, 3.6]
  ];
  return {
    levels: F,
    names: ['Stube & kitchen', 'Parlour floor', 'Nursery floor', 'Attic'],
    lights: L,
    bounds: [
      box3(-3.6, 3.6, 0, 3, -4.5, 4.4),
      box3(-3.75, 3.75, 3, 5.8, -4.6, 4.82),
      box3(-3.9, 3.9, 5.8, 8.4, -4.7, 5.2),
      box3(-3.9, 3.9, 8.4, 14, -4.7, 5.42)
    ],
    entrances: [
      {
        position: point3(0, 0.34, 4.24),
        width: 1.4,
        height: 2.35,
        outside: point3(0, 0, 6),
        inside: point3(0, 0.34, 3.2)
      }
    ]
  };
}

/* B · Step gable: voorhuis, salon, sleeping loft, cargo loft round one winding stair */
export function roomsStepGable({ I, RI, W, nav }, P, cuts, roofZ) {
  const F = [0.78, 4.5, 7.9, 10.4],
    R = [-2.5, 2.5, -4.7, 4.7],
    L = [],
    [k0, k1, k2, k3] = I,
    C = { x: 0, z: -0.5, R: 0.98 },
    st = { x: 0, z: -0.5, R: 0.92 },
    stone = -4.25;
  shellWalls(nav, 0, [5.6, 5, -5, 0, 4.3], 0.3, { front: [[-2.18, -1.06]] });
  shellWalls(nav, 1, [5.6, 5, -5, 4.3, 3.3], 0.3);
  shellWalls(nav, 2, [5.6, 5, -5, 7.6, 2.6], 0.3);
  shellWalls(nav, 3, [5.6, 5, -5, 10.2, 3], 0.3);
  boardedFloor(k0, nav, 0, R, F[0], { ground: true, color: '#efdfc6' });
  boardedFloor(k1, nav, 1, R, F[1], { round: C });
  boardedFloor(k2, nav, 2, R, F[2], { round: C });
  boardedFloor(k3, nav, 3, [-1.36, 1.36, -4.7, 4.7], F[3], { round: C, below: false, color: '#cbb08c' });
  nav.floor(0, [-2.18, -1.06, 4.65, 5.05], F[0], 'threshold');
  // one newel stair from the hall to the cargo loft: 2 turns, 2 turns, 1 turn
  spiralStair(k0, nav, { ...st, y: F[0], n: 20, rise: 3.72 / 20, turns: 2, from: 0, to: 1, id: 'hall-salon' });
  spiralStair(k1, nav, { ...st, y: F[1], n: 18, rise: 3.4 / 18, turns: 2, from: 1, to: 2, id: 'salon-bedroom' });
  spiralStair(k2, nav, {
    ...st,
    y: F[2],
    n: 13,
    rise: 2.5 / 13,
    turns: 1,
    from: 2,
    to: 3,
    top: true,
    id: 'bedroom-loft'
  });
  spiralLanding(k1, nav, 1, { ...st, y: F[1] });
  spiralLanding(k2, nav, 2, { ...st, y: F[2] });
  spiralLanding(k3, nav, 3, { ...st, y: F[3], arc: 1.08 });
  // ground floor — voorhuis with the dining table, hearth room behind the stair
  partition(k0, nav, 0, 'x', -1.66, R[0], R[1], F[0], 3.55, [
    [-1.72, 1.2, 2.3],
    [1.72, 1.2, 2.3]
  ]);
  for (const x of [-1.72, 1.72]) archGarland(k0, placeAt(x, F[0], -1.59), 1.2, 2.3);
  addDado(k0, R, F[0], 0.9, W.log, {
    color: '#4f7079',
    panel: '#6c8b92',
    front: [[-2.3, -0.95]],
    back: [[0.1, 1.8]],
    left: [[-1.75, -1.55]],
    right: [[-1.75, -1.55]]
  });
  placeFurniture(k0, nav, 0, 'table', 1.42, F[0], 1.72, PI / 2);
  for (const z of [1.35, 2.1]) {
    placeFurniture(k0, nav, 0, 'chair', 0.68, F[0], z, PI / 2);
    placeFurniture(k0, nav, 0, 'chair', 2.16, F[0], z, -PI / 2);
  }
  hangChandelier(k0, 1.42, 4.33, 1.72, 1.75);
  placeTree(k0, nav, 0, 0, 1.68, F[0], 3.82);
  placeFurniture(k0, nav, 0, 'dresser', -2.22, F[0], 0.86, PI / 2);
  placeFurniture(k0, nav, 0, 'bench', -2.28, F[0], 2.75, PI / 2);
  addRug(k0, -1.35, F[0], 3.3, 1.5, 0.95, 0, PI / 2);
  framedPainting(k0, 1, 0.7, 0.56, placeAt(0, F[0] + 1.9, -1.59));
  for (const x of [-0.78, 0.78]) k0.put(sconcePart(), placeAt(x, F[0] + 1.75, -1.585));
  k0.put(lanternPart(), placeAt(-0.75, 3.5, 4.68, { ry: PI, s: 0.66 }));
  fireplace(k0, nav, 0, {
    x: 0.95,
    y: F[0],
    z: stone + 0.33,
    w: 1.4,
    h: 3.55,
    d: 0.68,
    stack: 0.86,
    art: 'wreath',
    light: L
  });
  placeFurniture(k0, nav, 0, 'armchair', -0.15, F[0], -2.72, PI - 0.55, '#2f4d63');
  placeFurniture(k0, nav, 0, 'armchair', 1.95, F[0], -2.6, PI + 0.5, '#2f4d63');
  addRug(k0, 0.9, F[0], -3.05, 2.1, 1.2);
  placeFurniture(k0, nav, 0, 'shelf', -2.3, F[0], -3.95, PI / 2);
  placeFurniture(k0, nav, 0, 'chest', -1.2, F[0], -4.4);
  k0.put(giftPart(1), placeAt(-1.35, F[0] + 0.64, -4.42, { s: 0.6 }));
  k0.put(candlestickPart(), placeAt(-0.95, F[0] + 0.63, -4.45));
  placeFurniture(k0, nav, 0, 'stool', 0.0, F[0], -3.6);
  // salon & bedstee
  partition(k1, nav, 1, 'x', -1.66, R[0], R[1], F[1], 3.23, [
    [-1.72, 1.15, 2.2],
    [1.72, 1.15, 2.2]
  ]);
  for (const x of [-1.72, 1.72]) archGarland(k1, placeAt(x, F[1], -1.59), 1.15, 2.2);
  addDado(k1, R, F[1], 0.82, W.log, {
    color: '#8c5a4a',
    panel: '#b08472',
    back: [[0.1, 1.8]],
    left: [[-1.75, -1.55]],
    right: [[-1.75, -1.55]]
  });
  placeFurniture(k1, nav, 1, 'round', 0.05, F[1], 2.75);
  placeFurniture(k1, nav, 1, 'chair', -0.72, F[1], 2.75, PI / 2);
  placeFurniture(k1, nav, 1, 'chair', 0.82, F[1], 2.75, -PI / 2);
  addRug(k1, 0.05, F[1], 2.75, 2.4, 1.7);
  hangChandelier(k1, 0.05, 7.73, 2.75, 1.35);
  placeFurniture(k1, nav, 1, 'shelf', 2.3, F[1], 1.12, -PI / 2);
  placeFurniture(k1, nav, 1, 'armchair', -1.85, F[1], 3.95, 2.45, '#7c2226');
  placeFurniture(k1, nav, 1, 'wheel', 1.95, F[1], 4.15, -0.6);
  placeFurniture(k1, nav, 1, 'desk', -2.14, F[1], 1.55, PI / 2);
  framedPainting(k1, 0, 0.8, 0.64, placeAt(0, F[1] + 1.75, -1.59));
  for (const x of [-0.82, 0.82]) k1.put(sconcePart(), placeAt(x, F[1] + 1.65, -1.585));
  fireplace(k1, nav, 1, {
    x: 0.95,
    y: F[1],
    z: stone + 0.33,
    w: 1.3,
    h: 3.23,
    d: 0.68,
    stack: 0.86,
    stockings: 3,
    art: 3,
    light: L
  });
  placeFurniture(k1, nav, 1, 'bedstee', -1.88, F[1], -3.05, PI / 2);
  placeFurniture(k1, nav, 1, 'wardrobe', 2.17, F[1], -2.72, -PI / 2);
  addRug(k1, 0.45, F[1], -2.85, 1.5, 1.0, 1);
  // sleeping loft under the first slope
  for (const s of [-1, 1]) {
    kneeWall(k2, 'z', s * 2.12, -4.7, 4.7, F[2], 0.62, s);
    nav.wall(2, s * 1.78, s * 2.8, F[2], F[2] + 2.2, -4.7, 4.7, 'eaves');
    nav.wall(3, s * 0.78, s * 2, F[3], F[3] + 2.2, -4.7, 4.7, 'eaves');
  }
  addFlue(k2, nav, 2, 0.95, stone, 0.85, 0.62, F[2], 2.33);
  addFlue(k3, nav, 3, 0.95, stone, 0.83, 0.6, F[3], 0.75);
  placeFurniture(k2, nav, 2, 'bed', -0.84, F[2], 3.42, 0, '#2f4a6b');
  placeFurniture(k2, nav, 2, 'horse', 1.2, F[2], 2.0, 1.2);
  placeFurniture(k2, nav, 2, 'chest', 1.15, F[2], 4.2, PI);
  addRug(k2, 0.75, F[2], 2.9, 1.1, 1.4, 1);
  k2.put(giftPart(0), placeAt(1.35, F[2], 3.3, { ry: 0.4, s: 0.85 }));
  k2.put(giftPart(3), placeAt(0.9, F[2], 3.55, { ry: 1.1, s: 0.7 }));
  placeFurniture(k2, nav, 2, 'bed', -0.72, F[2], -3.55, 0, '#8d1f24');
  placeFurniture(k2, nav, 2, 'stool', 0.55, F[2], -3.1);
  placeFurniture(k2, nav, 2, 'wheel', 1.2, F[2], -2.35, 0.9);
  addRug(k2, 0.75, F[2], -2.2, 0.9, 0.9, 0);
  k2.put(lanternPart(), placeAt(1.0, F[2] + 1.7, -3.93, { s: 0.6 }));
  firRope(
    k2,
    [-0.9, -0.45, 0, 0.45, 0.9].map(x => vec3(x, F[2] + 2.26, 1.35)),
    { tie: 0.6, drape: 0.1, size: 0.55 }
  );
  for (const [n, x, z, a] of [
    ['chest', 0, 3.75, 0],
    ['crate', 0.08, 4.35, 0.1],
    ['crate', -0.05, -2.4, 0.3],
    ['sacks', 0, -3.2, 0.2]
  ])
    placeFurniture(k3, nav, 3, n, x, F[3], z, a);
  k3.put(giftPart(2), placeAt(0.05, F[3] + 0.64, 3.75, { s: 0.6 }));
  k3.put(lanternPart(), placeAt(0, F[3] + 1.5, 4.68, { ry: PI, s: 0.6 }));
  firRope(
    k3,
    [0, 1, 2, 3, 4].map(i => vec3(i & 1 ? -0.35 : 0.35, F[3] + 2.15 - (i & 1) * 0.05, 0.9 + i * 0.85)),
    { tie: 0.85, drape: 0.12, size: 0.55 }
  );
  rafters(RI, P, roofZ[0], roofZ[1], { cuts, yMin: 8.1, gap: 0.95, collar: 10.31 });
  dressWindows(W.log, I, F, { curtain: ['#7c2226', '#c8a563', '#33475e'] });
  addLampAnchor(L, 0, 0.1, 3.5, 2.3, 16);
  addLampAnchor(L, 1, 0.1, 6.9, 2.2, 15);
  addLampAnchor(L, 2, 0.2, 9.7, 1.9, 16);
  addLampAnchor(L, 3, 0, 12.2, 2.1, 14, '#ffbd80');
  nav.trigger(0, 'entrance', -2.6, -0.65, 0.3, 3.6, 3.6, 7.0, { door: 'front' });
  nav.tour = [
    [-1.62, 0, 9],
    [-1.62, 0.78, 5.6],
    [-1.5, 0.78, 3.4],
    [-0.4, 0.78, 1.2],
    [0, 0.78, 0.62],
    ...helixPath(st, F[0], F[1], 2),
    [0, 4.5, 1.1],
    [-1.0, 4.5, 1.5],
    [0, 4.5, 1.1],
    [0, 4.5, 0.0],
    ...helixPath(st, F[1], F[2], 2),
    [0, 7.9, 1.2],
    [0.6, 7.9, 2.3],
    [0, 7.9, 1.2],
    [0, 7.9, 0.0],
    ...helixPath(st, F[2], F[3], 1),
    [0, 10.4, 0.9],
    [0, 10.4, 2.6]
  ];
  return {
    levels: F,
    names: ['Voorhuis & hearth', 'Salon & bedstee', 'Sleeping loft', 'Cargo loft'],
    lights: L,
    bounds: [
      box3(-2.8, 2.8, 0, 4.4, -5, 5),
      box3(-2.8, 2.8, 4.4, 7.8, -5, 5),
      box3(-2.8, 2.8, 7.8, 10.3, -5, 5),
      box3(-2.8, 2.8, 10.3, 14, -5, 5)
    ],
    entrances: [
      {
        position: point3(-1.62, 0.78, 4.86),
        width: 1.12,
        height: 2.1,
        outside: point3(-1.62, 0, 8),
        inside: point3(-1.62, 0.78, 3.9)
      }
    ]
  };
}

/* C · Bell gable: stair hall & parlour, library floor, bedroom floor, attic */
export function roomsBellGable({ I, RI, W, nav }, P, cuts, roofZ) {
  const F = [0.95, 4.5, 7.62, 10.3],
    R = [-2.7, 2.7, -4.9, 4.9],
    L = [],
    [k0, k1, k2, k3] = I,
    sx = 2.205,
    r0 = 3.55 / 19,
    r1 = 3.12 / 17,
    H1 = [
      [0.48, 2.72, -1.5, -0.55],
      [1.7, 2.72, -0.55, 0.7]
    ],
    H2 = [
      [0.48, 2.72, -1.5, -0.55],
      [1.7, 2.72, -0.55, 0.75]
    ],
    H3 = [[-1.0, 0.05, 0.65, 3.7]];
  shellWalls(nav, 0, [6, 5.2, -5.2, 0, 4.4], 0.3, { front: [[1.15, 2.35]] });
  shellWalls(nav, 1, [6, 5.2, -5.2, 4.4, 3.1], 0.3);
  shellWalls(nav, 2, [6, 5.2, -5.2, 7.5, 2.7], 0.3);
  shellWalls(nav, 3, [6, 5.2, -5.2, 10.2, 3], 0.3);
  boardedFloor(k0, nav, 0, R, F[0], { ground: true, color: '#efdfc6' });
  boardedFloor(k1, nav, 1, R, F[1], { holes: H1 });
  boardedFloor(k2, nav, 2, R, F[2], { holes: H2 });
  boardedFloor(k3, nav, 3, R, F[3], { holes: H3, color: '#cbb08c' });
  nav.floor(0, [1.15, 2.35, 4.85, 5.25], F[0], 'threshold');
  // two L-shaped flights stacked on the party wall, then a straight flight into the attic
  const lstair = (k, f, y, n1, n2, rise, hole, id) => {
    const yl = y + n1 * rise,
      z0 = -0.55 + (n1 - 1) * 0.25;
    straightStair(k, nav, {
      x: sx,
      y,
      z: z0,
      ry: PI,
      n: n1,
      rise,
      run: 0.25,
      from: f,
      to: f + 1,
      spandrel: f ? z0 - hole : true,
      topPost: false,
      id: id + '-lower'
    });
    stairLanding(k, nav, f, 1.73, 2.68, -1.5, -0.55, yl, y, f ? null : [1.78, -1.45]);
    straightStair(k, nav, {
      x: 1.73,
      y: yl,
      z: -1.025,
      ry: -PI / 2,
      n: n2,
      rise,
      run: 0.25,
      from: f,
      to: f + 1,
      open: [1, -1],
      spandrel: false,
      id: id + '-upper'
    });
    levelBanister(k, nav, f, [1.76, -1.52], [2.66, -1.52], yl, { garland: true });
  };
  lstair(k0, 0, F[0], 13, 6, r0, 0, 'hall-library');
  lstair(k1, 1, F[1], 11, 6, r1, 0.7, 'library-bedrooms');
  straightStair(k2, nav, {
    x: -0.475,
    y: F[2],
    z: 0.2,
    n: 15,
    rise: 2.68 / 15,
    run: 0.25,
    from: 2,
    to: 3,
    open: [1, -1],
    id: 'bedrooms-attic'
  });
  for (const [k, f, h] of [
    [k1, 1, 0.7],
    [k2, 2, 0.75]
  ]) {
    levelBanister(k, nav, f, [0.48, -1.53], [2.68, -1.53], F[f]);
    levelBanister(k, nav, f, [0.48, -0.52], [1.67, -0.52], F[f]);
    levelBanister(k, nav, f, [1.67, -0.52], [1.67, h], F[f], { garland: f === 2, posts: false });
    levelBanister(k, nav, f, [1.67, h], [2.68, h], F[f], { garland: f === 2, posts: f === 2 });
  }
  for (const x of [-1.03, 0.08]) levelBanister(k3, nav, 3, [x, 0.65], [x, 3.7], F[3], { garland: x > 0 });
  levelBanister(k3, nav, 3, [-1.03, 0.65], [0.08, 0.65], F[3], { posts: false, garland: false });
  // ground floor — marble-floored hall, parlour to the street, kitchen to the garden
  partition(k0, nav, 0, 'x', -2.72, R[0], R[1], F[0], 3.38, [[2.08, 1.0, 2.25]]);
  partition(k0, nav, 0, 'z', 0.85, 0.4, 4.9, F[0], 3.38, [[3.55, 1.15, 2.25]]);
  archGarland(k0, placeAt(2.08, F[0], -2.65), 1, 2.25);
  archGarland(k0, placeAt(0.78, F[0], 3.55, { ry: -PI / 2 }), 1.15, 2.25);
  addDado(k0, [R[0], R[1], -2.65, R[3]], F[0], 0.92, W.log, {
    color: '#e4dcc8',
    panel: '#f1ead8',
    front: [
      [0.78, 0.92],
      [1.0, 2.5]
    ],
    back: [
      [-2, -0.4],
      [1.4, 2.7]
    ],
    right: [[-0.7, 2.5]]
  });
  fireplace(k0, nav, 0, { x: -1.2, y: F[0], z: -2.52, w: 1.5, h: 3.38, d: 0.5, mat: 'brickDark', art: 1, light: L });
  addFlue(k0, nav, 0, -1.2, -3.1, 1.46, 0.5, F[0], 3.38, 'brickDark');
  placeFurniture(k0, nav, 0, 'armchair', -2.12, F[0], -1.35, 2.45, '#35564a');
  placeFurniture(k0, nav, 0, 'armchair', -0.28, F[0], -1.35, -2.45, '#35564a');
  addRug(k0, -1.2, F[0], -1.55, 2.2, 1.4);
  placeTree(k0, nav, 0, 0, -1.92, F[0], 3.98);
  placeFurniture(k0, nav, 0, 'table', -0.98, F[0], 1.55, PI / 2);
  for (const z of [1.15, 1.95]) {
    placeFurniture(k0, nav, 0, 'chair', -1.74, F[0], z, PI / 2);
    placeFurniture(k0, nav, 0, 'chair', -0.22, F[0], z, -PI / 2);
  }
  hangChandelier(k0, -0.98, 4.33, 1.55, 1.6);
  placeFurniture(k0, nav, 0, 'shelf', -2.5, F[0], 0.1, PI / 2);
  framedPainting(k0, 0, 0.8, 0.64, placeAt(-2.68, F[0] + 1.75, 1.35, { ry: PI / 2 }));
  for (const z of [1.15, 2.1]) k0.put(sconcePart(), placeAt(0.925, F[0] + 1.75, z, { ry: PI / 2 }));
  addRug(k0, 1.75, F[0], 3.75, 1.5, 1.0, 1, PI / 2);
  k0.put(lanternPart(), placeAt(0.96, 3.3, 4.4, { ry: PI / 2, s: 0.62 }));
  placeFurniture(k0, nav, 0, 'range', 0.4, F[0], -3.62, -PI / 2);
  addFlue(k0, nav, 0, 1.2, -3.6, 0.7, 0.6, F[0], 3.38, 'brickDark');
  placeFurniture(k0, nav, 0, 'dresser', -2.43, F[0], -3.85, PI / 2);
  placeFurniture(k0, nav, 0, 'round', -0.95, F[0], -4.1);
  placeFurniture(k0, nav, 0, 'stool', -1.6, F[0], -4.45);
  placeFurniture(k0, nav, 0, 'barrel', 2.38, F[0], -4.56);
  k0.put(furniturePart('sacks'), placeAt(2.2, F[0], -3.0, { s: 0.8 }), undefined);
  hangChandelier(k0, -0.9, 4.33, -4.1, 1.5);
  // library floor
  partition(k1, nav, 1, 'x', -2.72, R[0], R[1], F[1], 2.95, [[0.3, 0.95, 2.15]]);
  archGarland(k1, placeAt(0.3, F[1], -2.65), 0.95, 2.15);
  addDado(k1, R, F[1], 0.82, W.log, {
    color: '#56473f',
    panel: '#6e5c50',
    left: [[-2.8, -2.64]],
    right: [
      [-2.8, -2.64],
      [-1.6, 2]
    ]
  });
  fireplace(k1, nav, 1, {
    x: -1.2,
    y: F[1],
    z: -2.52,
    w: 1.4,
    h: 2.95,
    d: 0.5,
    mat: 'brickDark',
    stockings: 3,
    art: 2,
    light: L
  });
  addFlue(k1, nav, 1, -1.2, -3.05, 0.84, 0.5, F[1], 2.95, 'brickDark');
  addFlue(k1, nav, 1, 1.2, -3.6, 0.7, 0.6, F[1], 2.95, 'brickDark');
  for (const z of [1.55, -1.1]) placeFurniture(k1, nav, 1, 'shelf', -2.5, F[1], z, PI / 2);
  placeFurniture(k1, nav, 1, 'armchair', -1.95, F[1], -1.42 + 0.0, 2.6, '#7a4a22', { solid: false });
  placeFurniture(k1, nav, 1, 'armchair', -0.68, F[1], -1.45, -2.5, '#7a4a22');
  nav.wall(1, -2.2, -1.6, F[1], F[1] + 1.1, -1.7, -1.1, 'furniture');
  addRug(k1, -1.15, F[1], -1.5, 2.0, 1.3, 1);
  placeFurniture(k1, nav, 1, 'round', -0.9, F[1], 2.85);
  placeFurniture(k1, nav, 1, 'chair', -1.65, F[1], 2.85, PI / 2);
  placeFurniture(k1, nav, 1, 'chair', -0.15, F[1], 2.85, -PI / 2);
  addRug(k1, -0.9, F[1], 2.85, 2.4, 1.6);
  hangChandelier(k1, -0.9, 7.45, 2.85, 1.2);
  placeFurniture(k1, nav, 1, 'desk', 2.34, F[1], 4.1, -PI / 2);
  placeFurniture(k1, nav, 1, 'chair', 1.62, F[1], 4.1, PI / 2);
  placeFurniture(k1, nav, 1, 'wheel', -2.15, F[1], 4.35, 0.7);
  k1.put(sconcePart(), placeAt(-0.4 + 0.05, F[1] + 1.7, -2.645));
  k1.put(sconcePart(), placeAt(1.25, F[1] + 1.7, -2.645));
  placeFurniture(k1, nav, 1, 'bed', -1.6, F[1], -4.06, PI / 2, '#7c2226');
  placeFurniture(k1, nav, 1, 'wardrobe', 2.36, F[1], -3.85, -PI / 2);
  addRug(k1, 0.1, F[1], -3.95, 0.9, 1.4, 0);
  // bedroom floor
  partition(k2, nav, 2, 'x', -2.72, R[0], R[1], F[2], 2.51, [[0.3, 0.95, 2.1]]);
  archGarland(k2, placeAt(0.3, F[2], -2.65), 0.95, 2.1);
  addDado(k2, R, F[2], 0.78, W.log, {
    color: '#7b8fa0',
    panel: '#94a6b4',
    left: [[-2.8, -2.64]],
    right: [[-2.8, -2.64]]
  });
  addFlue(k2, nav, 2, -1.2, -3.0, 0.85, 0.66, F[2], 2.51, 'brickDark');
  addFlue(k2, nav, 2, 1.2, -3.6, 0.7, 0.6, F[2], 2.51, 'brickDark');
  placeFurniture(k2, nav, 2, 'bed', -1.84, F[2], 3.72, 0, '#33574a');
  placeFurniture(k2, nav, 2, 'wardrobe', -2.36, F[2], -1.2, PI / 2);
  placeFurniture(k2, nav, 2, 'round', -1.6, F[2], 0.85);
  placeFurniture(k2, nav, 2, 'chair', -2.3, F[2], 0.85, PI / 2);
  addRug(k2, -1.5, F[2], -0.7, 1.4, 0.95, 1, PI / 2);
  placeFurniture(k2, nav, 2, 'horse', 1.25, F[2], 2.3, 0.9);
  placeFurniture(k2, nav, 2, 'shelf', 2.5, F[2], 1.55, -PI / 2);
  placeFurniture(k2, nav, 2, 'chest', 1.1, F[2], 4.55, PI);
  addRug(k2, 1.15, F[2], 3.35, 1.4, 1.0);
  k2.put(giftPart(3), placeAt(1.9, F[2], 3.5, { ry: 0.6 }));
  k2.put(giftPart(4), placeAt(1.95, F[2] + 0.2, 3.5, { ry: 1.1, s: 0.9 }));
  hangChandelier(k2, 1.2, 10.13, 2.9, 0.75);
  placeFurniture(k2, nav, 2, 'bed', -1.6, F[2], -4.06, PI / 2, '#2f4a6b');
  placeFurniture(k2, nav, 2, 'desk', 2.3, F[2], -3.4 + 0.25, -PI / 2);
  addRug(k2, 0.1, F[2], -4.0, 0.9, 1.4, 1);
  framedPainting(k2, 1, 0.6, 0.48, placeAt(1.5, F[2] + 1.5, -2.645));
  k2.put(sconcePart(), placeAt(-0.5, F[2] + 1.6, -2.645));
  // attic
  for (const s of [-1, 1]) nav.wall(3, s * 1.42, s * 2.9, F[3], F[3] + 2.3, -4.9, 4.9, 'eaves');
  addFlue(k3, nav, 3, -1.2, -3.0, 0.83, 0.64, F[3], 1.0, 'brickDark');
  addFlue(k3, nav, 3, 1.2, -3.6, 0.68, 0.58, F[3], 1.0, 'brickDark');
  for (const [n, x, z, a] of [
    ['crate', -1.75, -1.2, 0.2],
    ['crate', -1.7, -1.9, -0.2],
    ['barrel', 1.7, -1.4, 0],
    ['barrel', 1.75, -2.05, 1],
    ['sacks', 1.55, 2.6, 1.3],
    ['chest', -1.6, 1.9, PI / 2],
    ['horse', 0.0, -4.1, 0.5]
  ])
    placeFurniture(k3, nav, 3, n, x, F[3], z, a);
  k3.put(giftPart(2), placeAt(-1.7, F[3] + 0.5, -1.2, { s: 0.75 }));
  k3.put(lanternPart(), placeAt(-1.2, F[3] + 1.35, -2.66, { s: 0.6 }));
  firRope(
    k3,
    [-1.1, -0.55, 0, 0.55, 1.1].map(x => vec3(x, F[3] + 1.82, -0.6)),
    { tie: 0.55, drape: 0.1, size: 0.55 }
  );
  rafters(RI, P, roofZ[0], roofZ[1], { cuts, yMin: 10.28, gap: 0.9, collar: 12.3 });
  dressWindows(W.log, I, F, { curtain: ['#33574a', '#7a4a22', '#8d1f24', '#7c2226'] });
  addLampAnchor(L, 0, -0.3, 3.7, 2.3, 17);
  addLampAnchor(L, 1, -0.2, 6.8, 1.6, 15);
  addLampAnchor(L, 2, 0.4, 9.7, 1.6, 14);
  addLampAnchor(L, 3, 0.3, 12.0, 0.6, 18, '#ffbd80');
  nav.trigger(0, 'entrance', 0.9, 2.6, 0.5, 3.9, 3.7, 7.4, { door: 'front' });
  nav.tour = [
    [1.75, 0, 9.4],
    [1.75, 0.95, 5.8],
    [1.75, 0.95, 3.4],
    [0.1, 0.95, 3.4],
    [1.5, 0.95, 3.4],
    [sx, 0.95, 2.9],
    [sx, 3.378, -1.0],
    [0.3, 4.5, -1.02],
    [0.2, 4.5, 0.2],
    [1.2, 4.5, 1.6],
    [sx, 4.5, 2.35],
    [sx, 6.52, -1.0],
    [0.3, 7.62, -1.02],
    [0.1, 7.62, -0.4],
    [-0.475, 7.62, -0.3],
    [-0.475, 10.3, 4.1],
    [0.4, 10.3, 4.1],
    [0.5, 10.3, 0],
    [0, 10.3, -2.2]
  ];
  return {
    levels: F,
    names: ['Parlour & kitchen', 'Library floor', 'Bedroom floor', 'Attic'],
    lights: L,
    bounds: [
      box3(-3, 3, 0, 4.4, -5.2, 5.2),
      box3(-3, 3, 4.4, 7.5, -5.2, 5.2),
      box3(-3, 3, 7.5, 10.2, -5.2, 5.2),
      box3(-3, 3, 10.2, 14, -5.2, 5.2)
    ],
    entrances: [
      {
        position: point3(1.75, 0.95, 5.06),
        width: 1.2,
        height: 2.24,
        outside: point3(1.75, 0, 8.6),
        inside: point3(1.75, 0.95, 4.1)
      }
    ]
  };
}

/* D · Corner merchant house: Stube & bakehouse, living floor with the oriel, attic */
export function roomsCorner({ I, RI, W, nav }, PX, cuts, hip, W1) {
  const F = [0.3, 3.28, 6.0],
    R0 = [-4.48, 4.48, -3.38, 3.18],
    R1 = [-4.71, 4.71, -3.56, 3.71],
    R2 = [-4.71, 4.71, -3.5, 3.66],
    L = [],
    [k0, k1, k2] = I,
    rise = 2.98 / 16,
    yl = F[0] + 9 * rise,
    H1 = [
      [-4.5, -1.89, -3.42, -2.35],
      [-4.5, -3.42, -2.35, -1.3]
    ],
    H2 = [[-1.85, 0.92, -0.62, 0.37]];
  shellWalls(nav, 0, [9.6, 3.5, -3.7, 0, 3.2], 0.32, { front: [[-1.025, 0.425]] });
  shellWalls(nav, 1, [9.9, 3.95, -3.8, 3.2, 2.75], 0.24, { front: [[3.7, 4.64]], right: [[2.42, 3.38]] });
  boardedFloor(k0, nav, 0, R0, F[0], { ground: true, color: '#efdfc6' });
  boardedFloor(k1, nav, 1, R1, F[1], { holes: H1, below: R0 });
  boardedFloor(k2, nav, 2, R2, F[2], { holes: H2, below: R1, color: '#cbb08c' });
  nav.floor(0, [-1.025, 0.425, 3.1, 3.7], F[0], 'threshold');
  // L-stair round the back corner, then one straight flight under the ridge
  straightStair(k0, nav, {
    x: -3.95,
    y: F[0],
    z: -0.27,
    ry: PI,
    n: 9,
    rise,
    run: 0.26,
    from: 0,
    to: 1,
    open: [-1],
    topPost: false,
    id: 'stube-hall-lower'
  });
  stairLanding(k0, nav, 0, -4.45, -3.45, -3.35, -2.35, yl, F[0]);
  straightStair(k0, nav, {
    x: -3.45,
    y: yl,
    z: -2.85,
    ry: PI / 2,
    n: 7,
    rise,
    run: 0.26,
    from: 0,
    to: 1,
    open: [-1],
    spandrel: false,
    base: F[0],
    id: 'stube-hall-upper'
  });
  straightStair(k1, nav, {
    x: -2.6,
    y: F[1],
    z: -0.125,
    ry: PI / 2,
    n: 15,
    rise: 2.72 / 15,
    run: 0.25,
    from: 1,
    to: 2,
    open: [1],
    id: 'hall-attic'
  });
  levelBanister(k1, nav, 1, [-3.39, -2.32], [-1.89, -2.32], F[1]);
  levelBanister(k1, nav, 1, [-3.39, -2.32], [-3.39, -1.27], F[1], { posts: false, garland: false });
  levelBanister(k1, nav, 1, [-4.68, -1.27], [-3.39, -1.27], F[1]);
  for (const z of [-0.65, 0.4]) levelBanister(k2, nav, 2, [-1.85, z], [0.92, z], F[2], { garland: z < 0 });
  levelBanister(k2, nav, 2, [-1.85, -0.65], [-1.85, 0.4], F[2], { posts: false, garland: false });
  // ground floor — Stube left, bakehouse & kitchen right, pantry behind the hearth
  partition(k0, nav, 0, 'z', 0.8, R0[2], R0[3], F[0], 2.81, [[1.3, 1.1, 2.15]]);
  partition(k0, nav, 0, 'x', -1.5, -3.4, 0.73, F[0], 2.81, [[0.06, 0.95, 2.05]]);
  archGarland(k0, placeAt(0.73, F[0], 1.3, { ry: -PI / 2 }), 1.1, 2.15);
  archGarland(k0, placeAt(0.06, F[0], -1.43), 0.95, 2.05);
  addDado(k0, R0, F[0], 0.88, W.log, {
    mat: 'oak',
    color: '#a57d56',
    front: [
      [-1.15, 0.55],
      [0.7, 0.9]
    ],
    back: [[-4.5, -1.8]],
    left: [[-3.4, -0.2]]
  });
  fireplace(k0, nav, 0, { x: -1.4, y: F[0], z: -1.04, w: 1.55, h: 2.81, d: 0.78, art: 'wreath', stack: 1.0, light: L });
  placeTree(k0, nav, 0, 0, -3.5, F[0], 2.3);
  placeFurniture(k0, nav, 0, 'armchair', -2.42, F[0], 0.22, 2.45, '#7c2226');
  placeFurniture(k0, nav, 0, 'armchair', -0.42, F[0], 0.22, -2.45, '#7c2226');
  addRug(k0, -1.4, F[0], -0.02, 2.4, 1.5);
  placeFurniture(k0, nav, 0, 'shelf', 0.55, F[0], -0.15, -PI / 2);
  placeFurniture(k0, nav, 0, 'chest', -1.85, F[0], 2.86, PI);
  addRug(k0, -0.3, F[0], 2.2, 1.5, 1.0, 1, PI / 2);
  hangChandelier(k0, -1.5, 3.11, 1.4, 0.85);
  k0.put(giftPart(3), placeAt(-1.95, F[0] + 0.64, 2.88, { s: 0.6 }));
  k0.put(lanternPart(), placeAt(0.71, 2.5, 2.55, { ry: -PI / 2, s: 0.6 }));
  placeFurniture(k0, nav, 0, 'barrel', -1.5, F[0], -2.95);
  placeFurniture(k0, nav, 0, 'sacks', -0.6, F[0], -3.0);
  placeFurniture(k0, nav, 0, 'crate', 0.35, F[0], -3.05);
  placeFurniture(k0, nav, 0, 'range', 2.9, F[0], -1.0);
  addFlue(k0, nav, 0, 2.9, -1.7, 0.7, 0.6, F[0], 2.81);
  placeFurniture(k0, nav, 0, 'dresser', 4.21, F[0], -0.1, -PI / 2);
  placeFurniture(k0, nav, 0, 'table', 2.35, F[0], 1.62);
  for (const z of [0.95, 2.3]) placeFurniture(k0, nav, 0, 'bench', 2.35, F[0], z);
  hangChandelier(k0, 2.35, 3.11, 1.62, 0.95);
  placeFurniture(k0, nav, 0, 'barrel', 4.1, F[0], -3.0);
  placeFurniture(k0, nav, 0, 'barrel', 3.5, F[0], -3.06, 1);
  placeFurniture(k0, nav, 0, 'sacks', 1.45, F[0], -3.05);
  framedPainting(k0, 3, 0.62, 0.5, placeAt(0.88, F[0] + 1.6, -0.2, { ry: PI / 2 }));
  for (const z of [-0.95, 0.45]) k0.put(sconcePart(), placeAt(0.875, F[0] + 1.65, z, { ry: PI / 2 }));
  // living floor — hall, best bedroom, parlour with the corner oriel, study
  partition(k1, nav, 1, 'x', 0.55, R1[0], R1[1], F[1], 2.55, [
    [-3.6, 0.95, 2.1],
    [1.9, 1.15, 2.1]
  ]);
  partition(k1, nav, 1, 'z', -0.43, 0.62, R1[3], F[1], 2.55);
  partition(k1, nav, 1, 'z', 1.25, R1[2], 0.48, F[1], 2.55, [[-2.6, 0.95, 2.1]]);
  archGarland(k1, placeAt(-3.6, F[1], 0.48, { ry: PI }), 0.95, 2.1);
  archGarland(k1, placeAt(1.9, F[1], 0.62), 1.15, 2.1);
  archGarland(k1, placeAt(1.18, F[1], -2.6, { ry: -PI / 2 }), 0.95, 2.1);
  addDado(k1, R1, F[1], 0.8, W.log, {
    color: '#6f8577',
    panel: '#8a9d8f',
    front: [
      [-0.5, -0.36],
      [3.6, 4.71]
    ],
    right: [
      [0.47, 0.63],
      [2.35, 3.71]
    ],
    left: [
      [0.47, 0.63],
      [-3.5, -1.2]
    ],
    back: [
      [-4.7, -1.8],
      [1.18, 1.32]
    ]
  });
  addFlue(k1, nav, 1, -1.4, -1.5, 1.0, 0.68, F[1], 2.55);
  addFlue(k1, nav, 1, 2.9, -1.7, 0.7, 0.6, F[1], 2.55);
  placeFurniture(k1, nav, 1, 'bed', -2.0, F[1], 1.75, 0, '#33574a');
  placeFurniture(k1, nav, 1, 'wardrobe', -4.36, F[1], 2.98, PI / 2);
  addRug(k1, -2.9, F[1], 3.1, 1.7, 0.9);
  placeFurniture(k1, nav, 1, 'round', -0.95, F[1], 3.2);
  hangChandelier(k1, -2.3, 5.83, 2.5, 0.7);
  framedPainting(k1, 0, 0.66, 0.52, placeAt(-0.52, F[1] + 1.5, 1.6, { ry: -PI / 2 }));
  orielRoom(k1, nav, F[1]);
  placeTree(k1, nav, 1, 1, 4.72, F[1], 3.82);
  placeFurniture(k1, nav, 1, 'armchair', 3.0, F[1], 1.2, 0.45, '#7c2226');
  placeFurniture(k1, nav, 1, 'armchair', 4.2, F[1], 1.5, -0.5, '#7c2226');
  placeFurniture(k1, nav, 1, 'round', 3.65, F[1], 1.02, 0, undefined, { solid: false });
  addRug(k1, 2.1, F[1], 2.3, 2.3, 1.6);
  placeFurniture(k1, nav, 1, 'shelf', 0.42, F[1], 0.84);
  placeFurniture(k1, nav, 1, 'desk', 0.42, F[1], 3.3, PI);
  placeFurniture(k1, nav, 1, 'chair', 0.42, F[1], 2.62);
  hangChandelier(k1, 1.9, 5.83, 2.2, 0.7);
  for (const z of [1.3, 2.6]) k1.put(sconcePart(), placeAt(-0.355, F[1] + 1.6, z, { ry: PI / 2 }));
  placeFurniture(k1, nav, 1, 'shelf', 4.02, F[1], -3.36);
  placeFurniture(k1, nav, 1, 'horse', 3.95, F[1], -0.35, 2.6);
  placeFurniture(k1, nav, 1, 'wheel', 4.2, F[1], -2.45, -0.5);
  addRug(k1, 2.4, F[1], -2.75, 1.5, 1.0, 1);
  placeFurniture(k1, nav, 1, 'bench', -0.1, F[1], -3.34);
  placeFurniture(k1, nav, 1, 'chest', -4.4, F[1], -0.35, PI / 2);
  addRug(k1, -0.2, F[1], -2.2, 1.9, 1.0);
  k1.put(sconcePart(), placeAt(-0.1, F[1] + 1.65, -3.545));
  k1.put(giftPart(0), placeAt(4.3, F[1], -1.1, { ry: 0.4, s: 0.8 }));
  // attic: rooms run along the ridge, so the roof profile is turned a quarter
  for (const s of [-1, 1]) {
    kneeWall(k2, 'x', s < 0 ? -2.95 : 3.1, -4.7, 4.7, F[2], 0.92, s);
    nav.wall(2, -4.95, 4.95, F[2], F[2] + 2.2, s < 0 ? -2.42 : 2.58, s * 3.9, 'eaves');
    nav.wall(2, s * 4.71, s * 5, F[2], F[2] + 2.6, -3.8, 3.95);
  }
  addFlue(k2, nav, 2, -1.4, -1.5, 0.98, 0.66, F[2], 2.75);
  addFlue(k2, nav, 2, 2.9, -1.7, 0.68, 0.58, F[2], 2.65);
  placeFurniture(k2, nav, 2, 'bed', -3.75, F[2], 1.15, 0, '#8d1f24');
  placeFurniture(k2, nav, 2, 'bed', 3.75, F[2], 1.15, 0, '#2f4a6b');
  addRug(k2, 2.1, F[2], 1.5, 1.4, 1.0, 1);
  placeFurniture(k2, nav, 2, 'chest', 1.35, F[2], 2.2, PI);
  for (const [n, x, z, a] of [
    ['crate', -4.0, -1.9, 0.2],
    ['crate', -3.3, -2.0, -0.2],
    ['barrel', -2.5, -2.05, 0],
    ['sacks', 1.0, -2.0, 0.3],
    ['barrel', 4.2, -2.0, 0],
    ['wheel', 4.1, -1.1, 1.3],
    ['horse', -2.6, 1.9, 2.4]
  ])
    placeFurniture(k2, nav, 2, n, x, F[2], z, a);
  k2.put(giftPart(1), placeAt(-3.3, F[2] + 0.5, -2.0, { s: 0.75 }));
  k2.put(lanternPart(), placeAt(-1.4, F[2] + 1.7, -1.17, { s: 0.7 }));
  firRope(
    k2,
    [-2, -1, 0, 1, 2].map(i => vec3(1.6, F[2] + 2.3, i * 0.85)),
    { tie: 0.85, drape: 0.12, size: 0.6 }
  );
  const top = PX[2][1],
    ins = y => max(0, hip.run * clamp((y - hip.y) / (top - hip.y)) - 0.5);
  RI.at(placeAt(0, 0, 0, { ry: PI / 2 }), () =>
    rafters(RI, PX, -W1 / 2 + 0.25, W1 / 2 - 0.25, { cuts, yMin: 6.9, gap: 0.88, collar: 8.55, inset: ins })
  );
  dressWindows(
    W.log.filter(w => vec3(w.x, 0, -w.t).applyMatrix4(w.m).x < 4.9 || vec3(w.x, 0, -w.t).applyMatrix4(w.m).z < 2.4),
    I,
    F,
    { curtain: ['#8d1f24', '#33574a', '#b58a3e'] }
  );
  addLampAnchor(L, 0, -0.2, 2.45, 1.4, 18);
  addLampAnchor(L, 1, 0.3, 5.3, 1.5, 18);
  addLampAnchor(L, 2, 0.2, 8.2, 1.1, 22, '#ffbd80');
  nav.trigger(0, 'entrance', -1.5, 0.9, 0, 2.9, 2.1, 5.2, { door: 'front' });
  nav.tour = [
    [-0.3, 0, 7],
    [-0.3, 0.3, 3.3],
    [-0.4, 0.3, 1.5],
    [1.25, 0.3, 1.28],
    [-0.4, 0.3, 1.28],
    [-2.6, 0.3, 1.15],
    [-3.95, 0.3, 0.3],
    [-3.95, 1.976, -2.85],
    [-1.5, 3.28, -2.85],
    [0.5, 3.28, -2.6],
    [2.0, 3.28, -2.6],
    [1.9, 3.28, 0],
    [1.9, 3.28, 1.4],
    [2.4, 3.28, 2.8],
    [3.75, 3.28, 3.1],
    [2.4, 3.28, 2.8],
    [1.9, 3.28, 1.4],
    [1.9, 3.28, 0],
    [1.95, 3.28, -2.6],
    [-0.4, 3.28, -2.6],
    [-0.6, 3.28, -0.95],
    [-2.95, 3.28, -0.95],
    [-2.95, 3.28, -0.125],
    [1.25, 6.0, -0.125],
    [1.4, 6.0, -1.2],
    [-0.4, 6, -1.0],
    [1.4, 6.0, -1.2],
    [1.5, 6.0, 1.0],
    [-2.3, 6.0, 0.95]
  ];
  return {
    levels: F,
    names: ['Stube & bakehouse', 'Living floor', 'Attic'],
    lights: L,
    bounds: [
      box3(-4.8, 4.8, 0, 3.1, -3.7, 3.5),
      box3(-4.95, 5.9, 3.1, 5.9, -3.8, 5),
      box3(-4.95, 4.95, 5.9, 11, -3.8, 3.95)
    ],
    entrances: [
      {
        position: point3(-0.3, 0.3, 3.34),
        width: 1.45,
        height: 2.35,
        outside: point3(-0.3, 0, 5.4),
        inside: point3(-0.3, 0.3, 2.3)
      }
    ]
  };
}

/** floor, ceiling and collision for the octagonal oriel */
function orielRoom(K, nav, y) {
  const ox = 4.62,
    oz = 3.72,
    ap = 1.02,
    r = ap / cos(PI / 8),
    oct = Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) * PI) / 4;
      return [sin(a) * r, cos(a) * r];
    });
  K.add('oak', extrude(oct, [], 0.06, 0.004), { m: placeAt(ox, y - 0.055, oz, { rx: -PI / 2 }), grain: 0 });
  K.add('oak', extrude(rectPts(0, 0, 1.0, 1.0), [], 0.05), { m: placeAt(4.2, y - 0.052, 3.95, { rx: -PI / 2 }) });
  nav.floor(1, [3.62, 5.6, 2.8, 4.7], y, 'oriel');
  for (let i = 0; i < 8; i++) {
    if (i >= 4 && i <= 6) continue;
    const a = (i * PI) / 4;
    for (const t of [-0.36, -0.12, 0.12, 0.36]) {
      const x = ox + sin(a) * (ap + 0.1) + cos(a) * t,
        z = oz + cos(a) * (ap + 0.1) - sin(a) * t;
      nav.wall(1, x - 0.13, x + 0.13, y, y + 2.6, z - 0.13, z + 0.13, 'exterior');
    }
  }
}
