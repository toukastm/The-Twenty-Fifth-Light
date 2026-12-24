import * as THREE from 'three';
import {
  TAU,
  chamferBox,
  clamp,
  fbm3,
  lathe,
  lerp,
  noise3,
  placeAt,
  rng,
  snowGrid,
  snowLip,
  tube,
  vec3
} from '../core/geometry.js';
import { cardGeo, cardMatrix } from '../parts/greenery.js';
import { addBox } from '../parts/interior.js';
const { PI, sin, cos, sqrt, max, min, round, hypot } = Math;

/* ---------- The prop maker's bench: small, cheap shapes that take the houses' materials well ---------- */
export { addBox as box };

export const COLOURS = {
  oak: '#d9b48c',
  pale: '#f0d3a6',
  dark: '#8f6b4c',
  grey: '#b9b2a6',
  red: '#a3202a',
  wine: '#6e1622',
  green: '#24503c',
  blue: '#2f4f7c',
  cream: '#efe2c4',
  gold: '#d9a441',
  black: '#1b1a1d',
  leather: '#6a3f26'
};
let grain = 0;
const UP = vec3(0, 1, 0);

/** round bar from a to b, grain along it. o: { sides, r2: radius at b, open: leave out the ends } */
export function rod(k, mat, a, b, r, color, o = {}) {
  const A = vec3(...a),
    d = vec3(...b).sub(A),
    L = d.length(),
    m = new THREE.Matrix4().compose(
      A.addScaledVector(d, 0.5),
      new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(L)),
      vec3(1, 1, 1)
    );
  grain = (grain + 0.37) % 3;
  k.add(mat, new THREE.CylinderGeometry(o.r2 ?? r, r, L, o.sides || 7, 1, !!o.open), {
    m,
    color,
    grain: 1,
    du: grain,
    dv: grain * 0.6
  });
}

/** bent bar through points */
export const bend = (k, mat, pts, r, color, seg = pts.length * 4, sides = 5) =>
  k.add(mat, tube(pts, r, seg, sides), { color });

export const turn = (k, mat, profile, x, y, z, color, seg = 12, o = {}) =>
  k.add(mat, lathe(profile, seg), { m: placeAt(x, y, z, o), color });

export const ball = (k, mat, x, y, z, r, color, s = [1, 1, 1], detail = 8) =>
  k.add(mat, new THREE.SphereGeometry(r, detail, max(4, round(detail * 0.7))), { m: placeAt(x, y, z, { s }), color });

/** a bead: the cheapest round thing (8 triangles), for bulbs, berries and sweets */
export const bead = (k, mat, x, y, z, r, color) =>
  k.add(mat, new THREE.OctahedronGeometry(r, 0), { m: placeAt(x, y, z), color });

let padSeed = 0;
/** cushion of snow for the top of a small thing, base at y = 0 */
export function pad(w, d, T = 0.06, n = 5, round = 0.3) {
  const s = ++padSeed * 5.17,
    f = i => 0.5 - 0.5 * cos((PI * i) / (n - 1)),
    rows = [];
  for (let j = 0; j < n; j++) {
    const row = [];
    for (let i = 0; i < n; i++) {
      const u = f(i),
        v = f(j),
        x = (u - 0.5) * w * sqrt(1 - round * 2 * (v - 0.5) ** 2),
        z = (v - 0.5) * d * sqrt(1 - round * 2 * (u - 0.5) ** 2),
        e = sqrt(max(0, sin(PI * u)) * max(0, sin(PI * v)));
      row.push({ p: [x, -0.004, z], d: [0, T * (0.55 + 0.7 * noise3(x * 4 + s, z * 4, s)) * e, 0], h: [0, 1, 0] });
    }
    rows.push(row);
  }
  return snowGrid(rows);
}
export const snow = (k, w, d, T, x, y, z, o = {}) =>
  k.add('snow', pad(w, d, T, o.n, o.round), { m: placeAt(x, y, z, o) });

/** under a roof nothing is snowed on. Weathered wood and paint added inside fn stay bare: the flag travels as a whole
   number of texture repeats and becomes an attribute when the prop is baked */
export const DRY = 512;
export const WEATHERED = new Set(['board', 'paint', 'iron', 'greens', 'granite', 'rubble']);
export function shelter(k) {
  const add = k.add;
  k.add = (key, geo, o = {}) => add.call(k, key, geo, WEATHERED.has(key) ? { ...o, du: ((o.du || 0) % DRY) + DRY } : o);
  return () => (k.add = add);
}
export function sheltered(k, fn) {
  const open = shelter(k);
  fn();
  open();
}

/** shovelled or drifted heap: a lumpy dome that runs out into the ground */
export function heap(rx, rz, h, seed = 1, o = {}) {
  const rings = o.rings || 6,
    n = o.n || 16,
    rows = [];
  for (let i = rings; i >= 0; i--) {
    const t = i / rings,
      row = [];
    for (let j = 0; j <= n; j++) {
      const a = ((j % n) / n) * TAU,
        q = t * (0.86 + 0.3 * fbm3(cos(a) * 1.3 + seed * 3, sin(a) * 1.3, seed, 2)),
        x = cos(a) * q * rx,
        z = sin(a) * q * rz,
        lump = 0.72 + 0.56 * fbm3(x * (o.rough || 1.6) + seed * 7, z * (o.rough || 1.6), seed, 3);
      row.push({ p: [x, -0.05, z], d: [0, h * lump * (1 - t * t) ** 0.8 + (i === rings ? 0 : 0.03), 0], h: [0, 1, 0] });
    }
    rows.push(row);
  }
  return snowGrid(rows);
}

/** snow lying along a line of things (fence rails, hedges, walls): length along x */
export function ridge(L, w, T, seed = 1, seg = max(2, round(L / 0.3))) {
  const rows = [];
  for (let i = 0; i <= seg; i++) {
    const x = (i / seg - 0.5) * L,
      row = [];
    for (let j = 0; j <= 4; j++) {
      const v = j / 4,
        e = snowLip(min(v, 1 - v) * w, w * 0.45);
      row.push({
        p: [x, -0.006, (v - 0.5) * w],
        d: [0, T * (0.6 + 0.75 * fbm3(x * 1.7 + seed * 5, v, seed, 2)) * e, 0],
        h: [0, 1, 0]
      });
    }
    rows.push(row);
  }
  return snowGrid(rows);
}

/* ---- needles: fir sprays as bent cards, gathered on the kit and folded into one mesh when the prop is baked ---- */
const SPRAY = [
  cardGeo([0, 0], { rows: 2, arch: 0.42, cross: 0.7 }),
  cardGeo([1, 0], { rows: 2, arch: 0.42, cross: 0.7 })
];
/* the same from thirty metres: one flat sheet where three sprays were */
const FAR_SPRAY = [cardGeo([0, 0], { rows: 1, cross: 0 }), cardGeo([1, 0], { rows: 1, cross: 0 })],
  FEWER = 3,
  LARGER = 1.6;
const _n = vec3(),
  _v = vec3(),
  _m = new THREE.Matrix4();
/** one spray from p along dir; out = the way the plant faces there, for its shading; tone darkens the inside */
export function spray(k, p, dir, size, out, tone = 1, roll = 0) {
  (k.sprays ||= []).push({
    m: k.m.clone().multiply(cardMatrix(vec3(...p), vec3(...dir), roll, size)),
    out: _n
      .set(...out)
      .transformDirection(k.m)
      .toArray(),
    tone,
    v: k.sprays.length & 1
  });
}
/** called by the baker: the gathered sprays as one foliage geometry; far = as they look from across the street */
export function spraysGeometry(all, far = false) {
  const list = far ? all.filter((_, i) => i % FEWER === 0) : all,
    shapes = far ? FAR_SPRAY : SPRAY,
    n = list.length * shapes[0].count,
    P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    T = new Float32Array(n * 2),
    C = new Float32Array(n * 3),
    Q = new Float32Array(n * 3),
    nm = new THREE.Matrix3();
  let i = 0;
  for (const f of list) {
    const g = shapes[f.v],
      m = far ? _m.copy(f.m).scale(_v.setScalar(LARGER)) : f.m;
    nm.getNormalMatrix(m);
    for (let j = 0; j < g.count; j++, i++) {
      _v.set(g.p[j * 3], g.p[j * 3 + 1], g.p[j * 3 + 2])
        .applyMatrix4(m)
        .toArray(P, i * 3);
      _v.set(g.n[j * 3], g.n[j * 3 + 1], g.n[j * 3 + 2])
        .applyMatrix3(nm)
        .normalize()
        .toArray(Q, i * 3);
      _v.lerp(_n.set(...f.out), 0.55)
        .normalize()
        .toArray(N, i * 3);
      T[i * 2] = g.t[j * 2];
      T[i * 2 + 1] = g.t[j * 2 + 1];
      C[i * 3] = f.tone * 1.02;
      C[i * 3 + 1] = f.tone;
      C[i * 3 + 2] = f.tone * 0.96;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setAttribute('aCN', new THREE.BufferAttribute(Q, 3));
  return geo;
}

/** fir garland along points. o: { size, step, sag: droop between ties, tie, bulbs: spacing or 0, berries, seed }.
   Returns where the bulbs hang */
export function pineRope(k, pts, o = {}) {
  const r = rng(o.seed || 5),
    size = o.size || 0.2,
    C = new THREE.CatmullRomCurve3(
      pts.map(p => vec3(...p)),
      !!o.closed,
      'centripetal'
    ),
    L = C.getLength(),
    ties = max(1, round(L / (o.tie || L))),
    n = max(3, round(L / (o.step || size * 0.42))),
    at = t => {
      const p = C.getPointAt(clamp(t)),
        f = (t * ties) % 1;
      p.y -= (o.sag || 0) * 4 * f * (1 - f);
      return p;
    },
    lights = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      p = at(t),
      T = at(min(1, t + 0.02))
        .sub(at(max(0, t - 0.02)))
        .normalize(),
      a = i * 2.4 + r(0.7),
      S = vec3(0, 1, 0).cross(T);
    if (S.lengthSq() < 0.02) S.set(1, 0, 0);
    S.normalize();
    const R = S.clone().multiplyScalar(cos(a)).addScaledVector(T.clone().cross(S), sin(a)),
      d = T.clone()
        .multiplyScalar(i & 1 ? 1 : -1)
        .addScaledVector(R, r(0.35, 0.8));
    spray(k, p.toArray(), d.toArray(), size * r(0.85, 1.2), R.toArray(), r(0.7, 1.1), r(-0.6, 0.6));
    if (o.berries !== 0 && r() < (o.berries || 0.25))
      bead(k, 'paint', p.x + R.x * size * 0.3, p.y + R.y * size * 0.3, p.z + R.z * size * 0.3, 0.018, '#b3131b');
  }
  if (o.bulbs)
    for (let i = 0, m = round(L / o.bulbs); i < m; i++) {
      const p = at((i + 0.5) / m),
        a = r(TAU);
      p.x += cos(a) * size * 0.28;
      p.z += sin(a) * size * 0.28;
      p.y -= size * 0.12;
      bead(k, 'lamp', p.x, p.y, p.z, 0.022);
      lights.push(p.clone().applyMatrix4(k.m));
    }
  return lights;
}

/** fir wreath with a bow, facing +z */
export function pineWreath(k, R = 0.3, o = {}) {
  const r = rng(o.seed || 9),
    n = round(R * 100),
    size = R * 0.72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      q = R * (1 + r(-0.1, 0.1)),
      out = r(-0.7, 0.7),
      s = i & 1 ? 1 : -1;
    spray(
      k,
      [sin(a) * q, cos(a) * q, 0.03],
      [cos(a) * s + sin(a) * out, -sin(a) * s + cos(a) * out, r(0.1, 0.6)],
      size * r(0.8, 1.1),
      [sin(a) * 0.5, cos(a) * 0.5, 0.8],
      r(0.75, 1.1),
      r(-0.5, 0.5)
    );
    if (i % 3 === 0) bead(k, 'paint', sin(a + 0.1) * R, cos(a + 0.1) * R, R * 0.28, R * 0.06, '#b3131b');
  }
  if (o.bow !== 0) bow(k, 0, -R * 0.92, R * 0.3, R * 1.5, o.color);
}

/** a little fir: H tall, R wide at the foot, its boughs from y0 up. o: { lights, baubles, snow: how much lies on it } */
export function firTree(k, H, R, y0, o = {}) {
  const r = rng(o.seed || 21),
    n = o.n || 74,
    at = t => R * (1 - t) ** 0.85;
  rod(k, 'board', [0, 0, 0], [0, H * 0.97, 0], 0.017 * H + 0.006, '#6d5a4a', { r2: 0.006, sides: 6 });
  for (let i = 0; i < n; i++) {
    const t = i / n,
      y = lerp(y0, H * 0.94, t),
      q = at(t),
      a = i * 2.39996;
    spray(
      k,
      [cos(a) * q * 0.12, y, sin(a) * q * 0.12],
      [cos(a), 0.02 + t * 1.15, sin(a)],
      q * 1.05 + R * 0.26,
      [cos(a), 0.45, sin(a)],
      r(0.72, 1.1),
      r(-0.3, 0.3)
    );
  }
  for (let i = 0; i < (o.lights || 0); i++) {
    const t = (i + 0.5) / o.lights,
      a = i * 2.1,
      q = (at(t) + R * 0.2) * 0.94;
    bead(k, 'lamp', cos(a) * q, lerp(y0 + 0.03, H * 0.93, t), sin(a) * q, 0.017 + 0.003 * H);
  }
  for (let i = 0; i < (o.baubles || 0); i++) {
    const t = (i + 0.5) / (o.baubles + 1),
      a = i * 2.4 + 1,
      q = at(t) + R * 0.11;
    ball(k, 'bauble', cos(a) * q, lerp(y0 - 0.02, H * 0.9, t), sin(a) * q, 0.036, i % 2 ? '#b00f1c' : '#d8a03a');
  }
  for (let i = 0; i < (o.snow || 0); i++) {
    const t = ((i + 0.5) / o.snow) * 0.86,
      a = i * 2.39996 + 0.7,
      q = at(t) * 0.7;
    snow(
      k,
      q * 0.8 + 0.08,
      q * 0.55 + 0.07,
      0.07 + 0.03 * R,
      cos(a) * q,
      lerp(y0, H * 0.94, t) + 0.05 * R,
      sin(a) * q,
      { ry: -a, rz: -0.22 }
    );
  }
}

/** a tied bow about s wide, knot at (x, y, z), facing +z */
export function bow(k, x, y, z, s = 0.3, color = '#a3161c', ry = 0) {
  k.at(placeAt(x, y, z, { ry, s: [s, s, s] }), () => {
    for (const d of [-1, 1]) {
      const loop = [
        [0, 0, 0],
        [d * 0.22, 0.2, 0.05],
        [d * 0.48, 0.15, 0.02],
        [d * 0.44, -0.04, 0.05],
        [d * 0.16, -0.06, 0.06],
        [0, 0, 0.02]
      ];
      k.add('paint', tube(loop, 0.06, 12, 4), { m: placeAt(0, 0, 0, { s: [1, 1, 0.8] }), color });
      k.add(
        'paint',
        tube(
          [
            [0, 0, 0.02],
            [d * 0.12, -0.24, 0.05],
            [d * 0.2, -0.56, 0.01]
          ],
          0.052,
          5,
          4
        ),
        { color }
      );
    }
    ball(k, 'paint', 0, 0, 0.05, 0.085, color, [1, 1, 0.8], 6);
  });
}

/** spoked wheel in the x–y plane, hub at the origin */
export function wheel(k, R, o = {}) {
  const n = o.spokes || 8,
    w = o.width || 0.05,
    mat = o.mat || 'board';
  k.add(mat, new THREE.TorusGeometry(R - w * 0.6, w * 0.6, 5, o.seg || 20), { color: o.color });
  if (o.tyre !== false)
    k.add('iron', new THREE.TorusGeometry(R, w * 0.24, 4, o.seg || 20), { m: placeAt(0, 0, 0, { s: [1, 1, 2] }) });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    rod(
      k,
      mat,
      [cos(a) * R * 0.12, sin(a) * R * 0.12, 0],
      [cos(a) * (R - w), sin(a) * (R - w), 0],
      o.spoke || 0.014,
      o.color,
      {
        sides: 4,
        open: true
      }
    );
  }
  rod(k, mat, [0, 0, -w * 1.4], [0, 0, w * 1.4], R * 0.16, o.color, { sides: 8 });
}

/** open or lidded cask, staves and hoops, base at y = 0 */
export function cask(k, r, h, color = COLOURS.oak, o = {}) {
  const b = r * 1.16,
    p = [
      [r, 0],
      [lerp(r, b, 0.7), h * 0.22],
      [b, h * 0.5],
      [lerp(r, b, 0.7), h * 0.78],
      [r, h]
    ];
  k.add(
    'board',
    lathe(
      o.lid === false
        ? [...p, [r - 0.03, h], [r - 0.05, h - 0.12], [0, h - 0.12]]
        : [...p, [r - 0.02, h], [r - 0.03, h - 0.03], [0, h - 0.03]],
      o.seg || 14
    ),
    {
      color,
      grain: 1
    }
  );
  for (const t of [0.06, 0.26, 0.74, 0.94]) {
    const q = r + (b - r) * (1 - (2 * t - 1) ** 2) + 0.006;
    k.add('iron', new THREE.CylinderGeometry(q, q, 0.035, o.seg || 14, 1, true), {
      m: placeAt(0, h * t, 0),
      color: '#8a7f78'
    });
  }
}

/** slatted box open at the top */
export function crate(k, w, h, d, color = COLOURS.pale) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = h * (0.18 + 0.32 * i);
      addBox(k, 'board', w, h * 0.24, 0.018, 0, y, s * (d / 2 - 0.01), color, 0.004);
      addBox(k, 'board', 0.018, h * 0.24, d - 0.04, s * (w / 2 - 0.01), y, 0, color, 0.004);
    }
    for (const q of [-1, 1])
      addBox(k, 'board', 0.035, h, 0.035, s * (w / 2 - 0.035), h / 2, q * (d / 2 - 0.035), color, 0.004);
  }
  addBox(k, 'board', w - 0.03, 0.02, d - 0.03, 0, 0.03, 0, color, 0.004);
}

/** four-sided iron lantern, base at y = 0, h tall. The candle's light goes to the 'lamp' panes */
export function lantern(k, h = 0.42, o = {}) {
  const w = h * 0.42;
  addBox(k, 'iron', w * 1.15, h * 0.06, w * 1.15, 0, h * 0.05, 0, o.color, 0.006);
  k.add('lamp', chamferBox(w * 0.82, h * 0.5, w * 0.82, 0.01), { m: placeAt(0, h * 0.34, 0) });
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      addBox(k, 'iron', w * 0.11, h * 0.54, w * 0.11, a * w * 0.44, h * 0.34, b * w * 0.44, o.color, 0.003);
  k.add('iron', new THREE.CylinderGeometry(w * 0.16, w * 0.86, h * 0.24, 4), {
    m: placeAt(0, h * 0.73, 0, { ry: PI / 4 }),
    color: o.color
  });
  k.add('iron', new THREE.TorusGeometry(w * 0.26, w * 0.05, 4, 10), { m: placeAt(0, h * 0.94, 0), color: o.color });
  if (o.snow !== false) snow(k, w * 1.1, w * 1.1, h * 0.12, 0, h * 0.76, 0, { n: 4 });
}

/** cloth hung over an edge, folds along x */
export function drape(w, h, folds = 5, depth = 0.03, seed = 1) {
  const g = new THREE.PlaneGeometry(w, h, folds * 3, 3),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      t = 0.5 - y / h;
    p.setZ(i, sin((x / w) * folds * TAU + seed) * depth * t + 0.01);
    p.setX(i, x * (1 - 0.04 * t) + 0.02 * sin(seed + y * 7) * t);
  }
  g.computeVertexNormals();
  return g;
}

export { PI, TAU, chamferBox, clamp, cos, hypot, lathe, lerp, placeAt, rng, sin, tube, vec3 };
