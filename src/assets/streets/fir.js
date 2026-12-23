import * as THREE from 'three';
import {
  Kit,
  TAU,
  chamferBox,
  clamp,
  fbm3,
  lathe,
  lerp,
  noise3,
  part,
  pillow,
  placeAt,
  rng,
  scratchColor,
  snowGrid,
  snowLip,
  vec3
} from '../core/geometry.js';
import { materialLibrary } from '../materials/building.js';
import {
  bowPart,
  cable,
  cardGeo,
  cardMatrix,
  catenary,
  giftBox,
  growConifer,
  ornamentParts,
  ribbonStrip,
  snowLoafPart,
  starTopper,
  taperedTube
} from '../parts/greenery.js';
import { finishUserData } from '../parts/facade.js';
const { PI, sin, cos, min, max, floor, atan2, hypot, pow } = Math;

/* ---------- Greenery, ornaments, ribbons, gifts ---------- */

/** irregular heap of snow lying on the ground, radius ≈ R */
export const mound = (R, h, sd = 1) =>
  snowGrid(
    Array.from({ length: 8 }, (_, j) =>
      Array.from({ length: 25 }, (_, i) => {
        const a = ((i % 24) / 24) * TAU,
          t = j / 7,
          e = R * (0.55 + 0.8 * fbm3(sin(a) * 1.4 + sd * 3.1, cos(a) * 1.4, sd, 2)),
          x = sin(a) * e * t,
          z = cos(a) * e * t;
        return {
          p: [x, -0.012, z],
          d: [
            0,
            h * pow(1 - t * t, 1.4) * (0.6 + 0.8 * noise3(x * 3 + sd, z * 3, sd)) + 0.02 * snowLip((1 - t) * 4, 1),
            0
          ],
          h: [0, 1, 0]
        };
      })
    )
  );
const bulbPart = () =>
  part('bulb', k => {
    k.add('cable', new THREE.CylinderGeometry(0.011, 0.014, 0.036, 6), { m: placeAt(0, -0.016, 0) });
    k.add(
      'bulb',
      lathe(
        [
          [0, -0.098],
          [0.014, -0.093],
          [0.024, -0.074],
          [0.025, -0.056],
          [0.015, -0.034]
        ],
        7
      )
    );
  });

/** hang bulbs at equal arc length; returns their positions */
export function stringBulbs(k, pts, spacing, carry, r, out) {
  let s = carry;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      b = pts[i + 1],
      l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    while (s < l) {
      const t = s / l,
        p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
      k.put(bulbPart(), placeAt(...p, { ry: r(6), rx: r(-0.28, 0.28), rz: r(-0.28, 0.28), s: r(0.92, 1.12) }));
      out.push(vec3(p[0], p[1] - 0.06, p[2]));
      s += spacing;
    }
    s -= l;
  }
  return s;
}

/* the tree */
/** 19 m plaza spruce, fully dressed. detail 1 = hero, .5 = lighter. Bulbs and star follow uniforms.uTree; the three lights follow setLampPower(). */
export function createHeroTree({ detail = 1, seed = 11 } = {}) {
  const K = new Kit(),
    r = rng(seed),
    H = 16.2,
    T = growConifer({
      seed,
      H,
      R: 5.1,
      cb: 2.15,
      whorl: detail < 1 ? 0.56 : 0.45,
      per: 7,
      droop: 0.52,
      spray: detail < 1 ? 0.98 : 0.78,
      sec: detail < 1 ? 0.32 : 0.185,
      fan: 0.34,
      hang: 0.17,
      tip: 0.75,
      pow: 0.88
    }),
    G = new THREE.Group();
  G.name = 'heroTree';
  // trunk: flared, gently bowed, scaly bark; primaries grow out of it
  const tp = [],
    tr = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22,
      y = t * H;
    tp.push([0.07 * sin(t * 3.1), y, 0.05 * sin(t * 4.4 + 1)]);
    tr.push(lerp(0.3, 0.028, pow(t, 0.82)) + 0.2 * Math.exp(-y * 2.6));
  }
  K.add(
    'barkSpruce',
    taperedTube(tp, tr, 20, 0.85, (a, t) => 1 + 0.16 * Math.exp(-t * 30) * cos(a * 5 + 1) + 0.035 * cos(a * 3 + t * 9))
  );
  for (const b of T.B)
    K.add(
      'barkSpruce',
      taperedTube(
        b.pts.filter((_, i) => i % 2 === 0 || i === 7),
        [1, 0.78, 0.56, 0.36, 0.2, 0.12].map(q => q * (0.012 + b.L * 0.0125)),
        b.L > 1.6 ? 5 : 4,
        0.5
      )
    );
  // needles: instanced sprays, each carrying the light it receives from nearby bulbs
  const bins = new Map(),
    key = (y, a) => floor(y / 0.5) * 64 + floor(((((a / TAU) % 1) + 1) % 1) * 24);
  for (const f of T.F) {
    const a = atan2(f.p.x, f.p.z),
      q = hypot(f.p.x, f.p.z),
      k = key(f.p.y, a),
      o = bins.get(k) || 0;
    if (q > o) bins.set(k, q);
  }
  const env = (y, a) => {
    let s = 0,
      n = 0;
    for (const dy of [-0.5, 0, 0.5])
      for (const da of [-1, 0, 1]) {
        const v = bins.get(key(y + dy, a + (da * TAU) / 24));
        if (v) {
          const w = dy || da ? 1 : 2;
          s += v * w;
          n += w;
        }
      }
    return n ? s / n : T.prof(y);
  };
  const bulbs = [],
    wire = [];
  {
    let a = 0,
      y = H - 1.0,
      carry = 0,
      prev = null;
    const gap = detail < 1 ? 0.95 : 0.86;
    while (y > T.cb - 0.15) {
      const R = env(y, a) + 0.02,
        p = [sin(a) * R, y + r(-0.07, 0.07), cos(a) * R],
        sp = clamp(R * 0.42, 0.38, 1.15),
        da = sp / max(R, 0.25);
      if (prev) {
        const c = catenary(prev, p, r(1.035, 1.1), 7);
        wire.push(c);
        carry = stringBulbs(K, c, detail < 1 ? 0.42 : 0.36, carry, r, bulbs);
      }
      prev = p;
      a += da;
      y -= (gap * da) / TAU;
    }
  }
  for (const c of wire) K.add('cable', cable(c, 0.0075));
  const grid = new Map(),
    gk = (x, y, z) => floor(x / 1.1) + ',' + floor(y / 1.1) + ',' + floor(z / 1.1);
  for (const b of bulbs) {
    const k = gk(b.x, b.y, b.z);
    (grid.get(k) || grid.set(k, []).get(k)).push(b);
  }
  const glow = p => {
    let s = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let l = -1; l <= 1; l++)
          for (const b of grid.get(gk(p.x + i * 1.1, p.y + j * 1.1, p.z + l * 1.1)) || []) {
            const d = b.distanceToSquared(p);
            s += 1 / (1 + d * 16);
          }
    return min(s * 0.5, 2.6);
  };
  for (const v of [0, 1]) {
    const L = T.F.filter(f => f.k === v),
      g = cardGeo([v, 0], { rows: 3 }),
      geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.t, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.p.length).fill(1), 3));
    geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(L.map(f => glow(f.p))), 1));
    const im = new THREE.InstancedMesh(geo, materialLibrary.needles.mat, L.length);
    L.forEach((f, i) => {
      im.setMatrixAt(i, f.m);
      im.setColorAt(i, scratchColor.setRGB(f.c[0], f.c[1], f.c[2], THREE.LinearSRGBColorSpace));
    });
    im.castShadow = im.receiveShadow = true;
    im.computeBoundingSphere();
    im.name = 'needles·' + v;
    G.add(im);
  }
  // boughs loaded with snow
  for (const b of T.B)
    for (const t of [0.42, 0.66, 0.86])
      if (b.L > 0.9 && r() < 0.7) {
        const p = b.at(t),
          d = b.tan(t),
          s = lerp(0.55, 1.25, b.L / 5.2) * r(0.75, 1.15);
        K.put(snowLoafPart(r.int(0, 2)), cardMatrix(p.add(vec3(0, 0.035 * s, 0)), d, r(-0.3, 0.3), s * 1.15));
      }
  // ornaments hang just outside the tips, larger towards the skirts
  const glaze = ['#b00f1c', '#b00f1c', '#d8a03a', '#e2c79a', '#8c0d18', '#e9e2d6', '#c98a2b'],
    kinds = ['ball', 'ball', 'ball', 'satin', 'ribbed', 'drop', 'straw'];
  for (const b of T.B)
    for (const t of [0.97, 0.74]) {
      if (r() > (t > 0.9 ? 0.66 : 0.26) || b.L < 0.55) continue;
      const p = b.at(t),
        a = atan2(p.x, p.z),
        kd = r.pick(kinds),
        s = lerp(0.075, 0.165, clamp(b.L / 4.6)) * r(0.85, 1.15) * (kd === 'straw' ? 1.15 : kd === 'drop' ? 0.85 : 1),
        q = hypot(p.x, p.z),
        o = max(q, env(p.y, a) * 0.97) / max(q, 0.01);
      K.put(
        ornamentParts[kd](),
        placeAt(p.x * o, p.y - s * 1.25 - 0.05, p.z * o, {
          ry: a + (kd === 'straw' ? r(-0.3, 0.3) : r(6)),
          rx: r(-0.06, 0.06),
          s
        }),
        kd === 'straw' ? undefined : r.pick(glaze)
      );
    }
  // woven ribbon swagged in counter-spiral, with bows where it is pinned
  {
    let a = 1.2,
      y = H - 1.7,
      prev = null,
      i = 0;
    const pts = [];
    while (y > T.cb + 0.25) {
      const R = env(y, a) * 0.985 + 0.05,
        p = [sin(a) * R, y, cos(a) * R],
        sp = clamp(R * 0.6, 0.5, 1.9),
        da = sp / max(R, 0.3);
      if (prev) {
        const c = catenary(prev, p, 1.085, 9);
        c.forEach((q, j) => {
          if (j) {
            const f = sin((j / 9) * PI),
              Q = vec3(...q),
              rr = hypot(Q.x, Q.z) || 1,
              e = max(rr, env(Q.y, atan2(Q.x, Q.z)) * 0.96) + f * 0.06;
            Q.x *= e / rr;
            Q.z *= e / rr;
            pts.push(Q);
          }
        });
        if (i % 4 === 2 && R > 1.2)
          K.put(bowPart(true), placeAt(p[0] * 1.035, p[1] + 0.04, p[2] * 1.035, { ry: a, s: lerp(0.5, 1.0, R / 5) }));
      } else pts.push(vec3(...p));
      prev = p;
      a -= da;
      y -= (1.95 * da) / TAU;
      i++;
    }
    for (let q = 0; q < 2; q++)
      for (let i = 1; i < pts.length - 1; i++)
        pts[i].lerp(
          pts[i - 1]
            .clone()
            .add(pts[i + 1])
            .multiplyScalar(0.5),
          0.5
        );
    const W = 0.2;
    K.add(
      'ribbon',
      ribbonStrip(
        pts,
        (j, t) => {
          const p = pts[j],
            o = vec3(p.x, 0, p.z).normalize();
          return vec3(0, 1, 0)
            .addScaledVector(o, -0.34 + 0.3 * sin(j * 0.8))
            .normalize()
            .multiplyScalar(W / 2);
        },
        W,
        { cup: 0.05 }
      )
    );
  }
  K.put(starTopper(), placeAt(tp[22][0], H + 1.62, tp[22][2], { s: 1.0 }));
  // granite planter ring, snow mound and presents
  const ring = 18;
  for (let i = 0; i < ring; i++)
    K.at(placeAt(sin((i * TAU) / ring) * 1.62, 0, cos((i * TAU) / ring) * 1.62, { ry: (i * TAU) / ring }), () => {
      K.add('granite', chamferBox(0.535, 0.4, 0.3, 0.03), { m: placeAt(0, 0.2, 0), du: i * 0.37 });
      K.add('granite', chamferBox(0.6, 0.09, 0.4, 0.03), { m: placeAt(0, 0.44, 0.01), du: i * 0.21 });
      if (i % 5 !== 2) K.add('snow', pillow(0.58, 0.36, 0.1), { m: placeAt(0, 0.482, 0.01) });
    });
  {
    const g = [];
    for (let j = 0; j <= 10; j++) {
      const q = j / 10,
        row = [];
      for (let i = 0; i <= 36; i++) {
        const a = (i / 36) * TAU,
          R = lerp(0.2, 1.5, q),
          x = sin(a) * R,
          z = cos(a) * R;
        row.push({
          p: [x, 0.34, z],
          d: [0, 0.1 + 0.22 * (1 - q) + 0.14 * fbm3(x * 1.3 + 4, z * 1.3, 2, 2), 0],
          h: [0, 1, 0]
        });
      }
      g.push(row);
    }
    K.add('snow', snowGrid(g));
  }
  const cells = [
      [0, 1],
      [1, 1],
      [0, 0],
      [1, 0]
    ],
    tints = ['#ffffff', '#f3d9a0', '#ffffff', '#d8f0d8'],
    gifts = [
      [2.25, 0.12, 0.85, 0.62, 0.7, 'band'],
      [2.55, 0.62, 0.6, 0.9, 0.55, 'lid'],
      [2.2, 1.12, 0.72, 0.5, 0.72, 'round'],
      [3.0, 0.32, 0.55, 0.38, 0.42, 'band'],
      [3.15, 0.92, 0.48, 0.34, 0.62, 'lid'],
      [2.3, -0.42, 0.95, 0.46, 0.66, 'lid'],
      [2.75, -0.85, 0.62, 0.74, 0.62, 'band'],
      [3.25, -0.2, 0.44, 0.4, 0.44, 'round'],
      [2.2, -1.35, 0.7, 0.58, 0.5, 'band'],
      [2.4, 1.75, 0.8, 0.7, 0.6, 'band'],
      [2.85, 2.2, 0.55, 0.42, 0.7, 'lid'],
      [2.3, 2.75, 0.9, 0.5, 0.6, 'band'],
      [2.35, 3.5, 0.66, 0.84, 0.6, 'lid'],
      [2.9, 3.95, 0.6, 0.4, 0.5, 'round'],
      [2.3, 4.45, 0.76, 0.56, 0.62, 'band'],
      [3.05, 4.85, 0.5, 0.36, 0.5, 'band']
    ];
  const parcels = gifts.map(([R, a, w, h, d]) => ({ x: sin(a) * R, z: cos(a) * R, y: 0, w, h, d, a }));
  gifts.forEach(([R, a, w, h, d, st], i) =>
    K.at(placeAt(sin(a) * R, 0.0, cos(a) * R, { ry: a + r(-0.5, 0.5) }), () =>
      giftBox(K, { w, h, d, cell: cells[(i * 3 + 1) % 4], style: st, bow: 0.5, tint: tints[i % 4] })
    )
  ); // a second tier on the sturdiest boxes
  for (const [R, a, y, w, h, d, st] of [
    [2.25, 0.14, 0.62, 0.46, 0.34, 0.4, 'band'],
    [2.3, -0.42, 0.475, 0.5, 0.4, 0.42, 'round'],
    [2.4, 1.75, 0.7, 0.44, 0.3, 0.4, 'lid'],
    [2.3, 2.75, 0.5, 0.5, 0.42, 0.4, 'band']
  ]) {
    parcels.push({ x: sin(a) * R, z: cos(a) * R, y, w, h, d, a: a + 0.5 });
    K.at(placeAt(sin(a) * R, y, cos(a) * R, { ry: a + 0.5 }), () =>
      giftBox(K, { w, h, d, cell: cells[floor(w * 100) % 4], style: st, bow: 0.55, tag: false })
    );
  }
  for (let i = 0; i < 17; i++) {
    const a = (i * TAU) / 17 + r(0.3),
      R = r(3.0, 4.6);
    K.add('snow', mound(r(0.35, 1), r(0.06, 0.17), i), {
      m: placeAt(sin(a) * R, 0, cos(a) * R, { ry: r(6), s: [1, 1, r(0.6, 1)] })
    });
  }
  G.add(K.toGroup('dressing'));
  const lights = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + 0.4,
      l = new THREE.PointLight(0xffa654, 0, 24, 1.5);
    l.position.set(sin(a) * 6.4, 2.9, cos(a) * 6.4);
    l.name = 'treeLight';
    l.userData.i = 17;
    lights.push(l);
    G.add(l);
  }
  const an = (n, p) => {
    const o = new THREE.Object3D();
    o.name = 'anchor:' + n;
    o.position.set(...p);
    G.add(o);
    return o;
  };
  G.userData = {
    type: 'tree',
    title: 'Plaza Christmas tree',
    forward: '+Z',
    anchors: { star: an('star', [0, H + 1.62, 0]), base: an('base', [0, 0, 3.6]) },
    lights,
    parcels,
    counts: { sprays: T.F.length, bulbs: bulbs.length }
  };
  Object.defineProperty(G.userData, 'lights', { value: lights, enumerable: false });
  return finishUserData(G);
}
