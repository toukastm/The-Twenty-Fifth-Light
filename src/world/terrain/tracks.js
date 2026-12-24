/* Tracks in the snow: boots, sledge runners, a hare, a deer. Each print is a small sheet lying on the ground with the
   shape of the hollow in its normals, so the moon and every passing lamp shade it, and all of them are one draw call.
   Outside the south gate there is not one. Somebody will wake up there and find that strange. */
import * as THREE from 'three';
import { MAP } from '../../core/collision.js';
import { onRoad, scene } from '../map.js';
import { A } from '../../engine/lighting.js';
import { pavement } from '../streets.js';

const { abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt, PI } = Math;
const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** metres across and along, rim included */
export const PRINT_SIZE = { boot: [0.24, 0.42], runner: [1.02, 1.25], hare: [0.3, 0.52], hoof: [0.15, 0.19] };
const KINDS = Object.keys(PRINT_SIZE),
  CELL = 128,
  SIDE = CELL * 2;

/* ---------- the shapes, as heights: -1 pressed flat, 0 untouched, above 0 the crumbs pushed up at the rim ---------- */
const egg = (x, y, a, b) => (sqrt((x / a) ** 2 + (y / b) ** 2) - 1) * min(a, b);
const press = (d, w = 0.011) => -smooth(w, -w, d) + 0.42 * exp(-(((d - w * 1.9) / (w * 1.2)) ** 2));
const deepest = (...h) => {
  const lo = min(...h);
  return lo < -0.15 ? lo : max(...h);
};
const SHAPES = {
  boot(x, y) {
    const sole = egg(x - 0.008 * sin(y * 14), y - 0.055, 0.056, 0.1),
      heel = egg(x, y + 0.112, 0.043, 0.048),
      h = deepest(press(sole), press(heel));
    /* tread */
    return h < -0.6 ? h + 0.22 * smooth(-0.2, 0.7, sin(y * 260)) : h;
  },
  runner(x) {
    return deepest(press(abs(abs(x) - 0.33) - 0.028, 0.016), -0.12 * smooth(0.3, 0.1, abs(x)));
  },
  hare(x, y) {
    return deepest(
      press(egg(x - 0.055, y - 0.12, 0.02, 0.062), 0.009),
      press(egg(x + 0.055, y - 0.11, 0.02, 0.062), 0.009),
      press(egg(x - 0.008, y + 0.07, 0.017, 0.026), 0.008),
      press(egg(x + 0.006, y + 0.17, 0.017, 0.026), 0.008)
    );
  },
  hoof(x, y) {
    return deepest(
      press(egg(x - 0.019 - y * 0.1, y, 0.013, 0.043), 0.007),
      press(egg(x + 0.019 + y * 0.1, y, 0.013, 0.043), 0.007)
    );
  }
};
let material = null;
/** pressed snow. Shared by everything that leaves a mark */
export function printMaterial() {
  if (material) return material;
  const map = new Uint8Array(SIDE * SIDE * 4),
    nor = new Uint8Array(SIDE * SIDE * 4),
    r = A.utils.rng(77);
  KINDS.forEach((kind, k) => {
    const [w, l] = PRINT_SIZE[kind],
      ox = (k % 2) * CELL,
      oy = floor(k / 2) * CELL,
      h = new Float32Array(CELL * CELL);
    for (let j = 0; j < CELL; j++)
      for (let i = 0; i < CELL; i++) {
        const x = ((i + 0.5) / CELL - 0.5) * w,
          y = (0.5 - (j + 0.5) / CELL) * l;
        h[j * CELL + i] = SHAPES[kind](x, y) + (r() - 0.5) * 0.07;
      }
    for (let j = 0; j < CELL; j++)
      for (let i = 0; i < CELL; i++) {
        const c = h[j * CELL + i],
          o = ((oy + j) * SIDE + ox + i) * 4,
          px = (3.4 * CELL) / 128,
          nx = (h[j * CELL + max(0, i - 1)] - h[j * CELL + min(CELL - 1, i + 1)]) * px,
          ny = (h[max(0, j - 1) * CELL + i] - h[min(CELL - 1, j + 1) * CELL + i]) * px,
          s = 1 / hypot(nx, ny, 1),
          deep = smooth(-0.05, -0.8, c),
          rim = smooth(0.1, 0.35, c),
          along = kind === 'runner' ? 1 : smooth(0, 0.08, min(j + 1, CELL - j) / CELL),
          edge = smooth(0, 0.08, min(i + 1, CELL - i) / CELL) * along;
        /* packed snow is darker and bluer; what was thrown up at the rim is as white as the rest */
        map[o] = 238 - 92 * deep;
        map[o + 1] = 242 - 76 * deep;
        map[o + 2] = 252 - 36 * deep;
        map[o + 3] = 255 * edge * max(deep * 0.9, rim * 0.62);
        nor[o] = 127.5 + 127.5 * nx * s;
        nor[o + 1] = 127.5 + 127.5 * ny * s;
        nor[o + 2] = 127.5 + 127.5 * s;
        nor[o + 3] = 255;
      }
  });
  const tex = (data, srgb) => {
    const t = new THREE.DataTexture(data, SIDE, SIDE);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  material = new THREE.MeshStandardMaterial({
    map: tex(map, true),
    normalMap: tex(nor),
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: 0xdde4f5,
    roughness: 0.9,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  material.name = 'tracks';
  return material;
}
const cellUV = (kind, u, v) => {
  const k = KINDS.indexOf(kind),
    q = 1.5 / CELL;
  return [((k % 2) + q + u * (1 - 2 * q)) / 2, (floor(k / 2) + q + v * (1 - 2 * q)) / 2];
};
/** one print, one metre square, toes towards +z; scale it to PRINT_SIZE */
export function printGeometry(kind) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
    uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, ...cellUV(kind, uv.getX(i), uv.getY(i)));
  return g;
}

/* ---------- who went where ---------- */
const pos = [],
  uvs = [],
  ix = [];
const underRoof = (x, z) =>
  MAP.lots.some(l => x > l.rect.x0 - 0.5 && x < l.rect.x1 + 0.5 && z > l.rect.z0 - 0.5 && z < l.rect.z1 + 0.5);
const barred = (x, z) => hypot(x, z) < 24.6 || onRoad(x, z, 2.5) || underRoof(x, z);
function mark(kind, x, z, a, scale = 1) {
  if (barred(x, z)) return;
  const [w, l] = PRINT_SIZE[kind],
    c = cos(a),
    s = sin(a),
    n = pos.length / 3;
  for (const [u, v] of [
    [0, 1],
    [1, 1],
    [0, 0],
    [1, 0]
  ]) {
    const lx = (u - 0.5) * w * scale,
      lz = (0.5 - v) * l * scale,
      px = x + lx * c + lz * s,
      pz = z - lx * s + lz * c;
    pos.push(px, pavement(px, pz) + 0.012, pz);
    uvs.push(...cellUV(kind, u, v));
  }
  ix.push(n, n + 2, n + 1, n + 2, n + 3, n + 1);
}
const rnd = A.utils.rng(2512);
function walk(kind, points, { scale = 1, stride = 0.62, side = 0.12, jitter = 0.05 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))),
    L = curve.getLength(),
    n = max(2, floor(L / stride)),
    p = new THREE.Vector3(),
    t = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = min(1, max(0, (i + rnd(-jitter, jitter)) / n));
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    const a = atan2(t.x, t.z),
      s = side * (i % 2 ? 1 : -1);
    mark(kind, p.x + cos(a) * s, p.z - sin(a) * s, a + rnd(-0.12, 0.12) + s * 0.6, scale * rnd(0.95, 1.05));
  }
}
/* a runner leaves no steps, it leaves a line: one ribbon that bends with the way it went */
function drag(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))),
    [w, tile] = PRINT_SIZE.runner,
    PER = 4,
    n = floor(curve.getLength() / tile) * PER,
    p = new THREE.Vector3(),
    t = new THREE.Vector3();
  const rib = i => {
    curve.getPointAt(i / n, p);
    curve.getTangentAt(i / n, t);
    return [-1, 1].map(s => {
      const x = p.x + (s * w * t.z) / 2,
        z = p.z - (s * w * t.x) / 2;
      return [x, pavement(x, z) + 0.012, z];
    });
  };
  for (let i = 0; i < n; i++) {
    const a = rib(i);
    if (barred(p.x, p.z)) continue;
    const b = rib(i + 1),
      k = pos.length / 3,
      v = 1 - (i % PER) / PER;
    pos.push(...a[0], ...a[1], ...b[0], ...b[1]);
    uvs.push(...cellUV('runner', 0, v), ...cellUV('runner', 1, v));
    uvs.push(...cellUV('runner', 0, v - 1 / PER), ...cellUV('runner', 1, v - 1 / PER));
    ix.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
  }
}
const child = { scale: 0.72, stride: 0.44, side: 0.09 };

/* the skating pond: in by the gate in the hedge, round to the bench, out the other way */
walk('boot', [
  [45.5, 31],
  [42.6, 31.2],
  [41.3, 34.5],
  [38.6, 38.9],
  [34.2, 40.4]
]);
walk('boot', [
  [32.4, 43.6],
  [32.6, 41.9],
  [30.4, 40.3],
  [25.6, 38.4],
  [22.6, 33.6],
  [20, 31]
]);
walk(
  'boot',
  [
    [31.6, 18.6],
    [32, 21.4],
    [36.5, 22.4],
    [40.6, 26.4],
    [41.2, 30.4],
    [44.4, 30.4]
  ],
  child
);
walk(
  'boot',
  [
    [45, 30.2],
    [41.8, 29],
    [40.9, 27.6]
  ],
  child
);
/* the snowman garden: somebody rolled three balls of snow here, and a sledge has been everywhere */
for (let k = 0; k < 4; k++) {
  const ring = [];
  for (let i = 0; i <= 9; i++) {
    const a = k * 1.9 + i * 0.62,
      q = 2.6 + k * 0.52 + 0.5 * sin(i * 1.7 + k);
    ring.push([-31.9 + sin(a) * q * 1.25, 30.8 + cos(a) * q]);
  }
  walk('boot', ring, k % 2 ? child : { ...child, scale: 0.8, stride: 0.5 });
}
drag([
  [-20.4, 31.6],
  [-24, 34],
  [-28.4, 36.8],
  [-32.2, 36.2],
  [-36.6, 38.2],
  [-40.4, 35],
  [-41, 29],
  [-38, 24.6],
  [-33, 23.4],
  [-32, 20.4]
]);
walk(
  'boot',
  [
    [-20.4, 30.6],
    [-24.6, 32.8],
    [-28.8, 35.5],
    [-31.6, 35]
  ],
  child
);
walk(
  'boot',
  [
    [-43.8, 31],
    [-40, 31.6],
    [-36.6, 31.2]
  ],
  child
);
/* the gazebo and the gift grove */
walk('boot', [
  [-32, 105.4],
  [-31.8, 101],
  [-32.3, 97.2]
]);
walk('boot', [
  [-31, 81],
  [-31.4, 85.4],
  [-32.6, 89]
]);
walk(
  'boot',
  [
    [-19.4, 93.4],
    [-24, 92.6],
    [-28.2, 93.2]
  ],
  child
);
walk('boot', [
  [19.4, 93],
  [23.6, 93.8],
  [27.4, 94.4],
  [29.4, 96.6],
  [32.4, 97.8],
  [35.6, 96.2],
  [40.6, 93.4],
  [44.8, 93]
]);
walk(
  'boot',
  [
    [32, 81],
    [31.4, 85],
    [34.6, 90],
    [36.6, 93.8]
  ],
  child
);
/* round the houses: to the woodpile and back, or a short cut to the neighbour's kitchen door */
MAP.lots.forEach((l, i) => {
  if (l.z > 108 || rnd() > 0.52) return;
  const c = cos(l.ry),
    s = sin(l.ry),
    at = (x, z) => [l.x + x * c + z * s, l.z - x * s + z * c],
    q = rnd() < 0.5 ? 1 : -1,
    w = l.W / 2 + 0.95,
    back = -(l.D / 2 + 2.2),
    who = i % 3 ? {} : child;
  const out = [at(q * w, l.D / 2 + 1), at(q * (w + 0.2), 1), at(q * (w - 0.1), back + 1), at(q * w * 0.45, back - 0.9)];
  walk('boot', out, who);
  if (rnd() < 0.55) walk('boot', out.map(([x, z]) => [x + 0.42 * c, z - 0.42 * s]).reverse(), who);
  if (i % 7 === 3) drag([at(q * (w + 0.7), l.D / 2), at(q * (w + 0.9), -1), at(q * (w + 0.4), back - 1)]);
});
/* out by the west gate: a sledge went for a tree this afternoon, and came back heavier */
{
  const road = o =>
    Array.from({ length: 13 }, (_, i) => {
      const x = -125.5 - i * 7;
      return [x, 11 * sin(max(0, -128 - x) * 0.021) + o];
    });
  drag(road(-1.4));
  drag(road(0.9));
  walk('boot', road(-0.3), { stride: 0.7 });
  walk('boot', road(1.9).reverse(), { stride: 0.56 });
}
/* and those who were never invited */
walk(
  'hare',
  [
    [108, 44],
    [116, 49],
    [124, 47.4],
    [131, 52],
    [138, 60],
    [140, 74]
  ],
  { stride: 1.5, side: 0.03, jitter: 0.16 }
);
walk(
  'hare',
  [
    [-112, 80],
    [-118, 88],
    [-126, 86],
    [-133, 94],
    [-134, 108]
  ],
  { stride: 1.35, side: 0.03, jitter: 0.16 }
);
walk(
  'hare',
  [
    [52, -126],
    [44, -133],
    [35, -141],
    [30, -157],
    [33, -170]
  ],
  { stride: 1.5, side: 0.03, jitter: 0.16 }
);
walk(
  'hoof',
  [
    [-136, 26],
    [-133.6, 34],
    [-134.2, 46],
    [-132.4, 58],
    [-134.6, 70],
    [-140, 78]
  ],
  { stride: 0.36, side: 0.055 }
);
walk(
  'hoof',
  [
    [134, -20],
    [133, -34],
    [135.2, -48],
    [133.4, -66],
    [139, -80]
  ],
  { stride: 0.36, side: 0.055 }
);

const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
g.setIndex(ix);
g.computeVertexNormals();
g.computeBoundingSphere();
export const tracks = new THREE.Mesh(g, printMaterial());
tracks.name = 'tracks';
tracks.receiveShadow = true;
tracks.matrixAutoUpdate = false;
tracks.renderOrder = -5; // the first thing laid over the snow: light, smoke and flakes come after it
scene.add(tracks);
