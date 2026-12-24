import * as THREE from 'three';
import '../world/houses.js'; // evaluation order: the loader awaits that module first
import { Batch, G, MAT_CH, NI, R, TAU, _col, capG, clamp, lerp, pick, rand, torusG } from '../core/kit.js';
import { softTex } from '../core/glow-points.js';
import { scene } from '../world/map.js';
import { pavement } from '../world/streets.js';

/* ---- p4_chars.js ---- */
/* ===== Christmas Town · townsfolk: stylized characters (v6 redesign) =====
   Balanced proportions: a neck and a tailored A-line coat with collar and buttons, a chunky knit scarf,
   a rounded head with glossy eyes (iris, pupil, two catchlights), brows, rosy cheeks and layered hair
   with bangs, mittens, trousers and boots.  The parts share cached geometry where their colours repeat.
   Interface kept from v5: {root, body, bodyMesh, eyes, happy, mouth, armL, armR, footL, footR, handAnchor},
   plus head (the head group) and headMesh.                                                              */
const SKINS = [0xffe2cc, 0xf8d4b4, 0xeec29e, 0xdcab82, 0xbd875f, 0x8f5c3d];
const COATS = [
  0xd64545, 0x3a7d5c, 0x3f6fb5, 0xe08a3c, 0x8a5bb8, 0xe6b84a, 0x4fa3a3, 0xc45a8a, 0x7a8a4a, 0xf2ede2, 0x5b6b8a,
  0xb5523b, 0x6a9ad8
];
const HAIRS = [0x3a2a22, 0x5a3a26, 0x1f1a1c, 0xa8642f, 0xd8b56a, 0x7a3b2a, 0x2a2230];
export const SCARFS = [0xd23a3a, 0x2d7a4e, 0xf2c14e, 0x3c6ad2, 0xf4f2f0, 0xe86a8a, 0x8a5bb8, 0xff8a3c];
const BOOTS = [0x5a3b28, 0x2b2b33, 0x7a4a2e, 0x8a2a2a];
const PANTS = [0x2f3448, 0x3b3330, 0x4a4f5e, 0x2a2a2e, 0x5a4a3c];
const EYECOLS = [0x5a3a24, 0x6b4a2a, 0x3a6f9a, 0x4a7a52, 0x5f6670, 0x7a5230];
export const HATS = [
  'santa',
  'beanie',
  'beanie',
  'beanie',
  'earmuff',
  'elf',
  'antlers',
  'none',
  'none',
  'tophat',
  'bow'
];
const COAT_STYLES = ['pea', 'duffle', 'parka'];
const EYE_Y = 1.47,
  HEAD_Y = 1.52; // world height of the eyes and the head's centre at scale 1
const HEAD_BASE = 1.1; // the head group's pivot (the top of the neck)

/* extra shared shapes */
G.sphXL = NI(new THREE.SphereGeometry(1, 6, 4));
G.cylT = NI(new THREE.CylinderGeometry(0.8, 1, 1, 10));
const COAT_PROFILE = [
  [0, 0.27],
  [0.36, 0.275],
  [0.372, 0.31],
  [0.35, 0.42],
  [0.318, 0.6],
  [0.292, 0.8],
  [0.282, 0.9],
  [0.25, 0.98],
  [0.16, 1.04],
  [0, 1.06]
];
const ROBE_PROFILE = [
  [0, 0.03],
  [0.42, 0.035],
  [0.43, 0.09],
  [0.39, 0.3],
  [0.34, 0.6],
  [0.3, 0.82],
  [0.282, 0.92],
  [0.25, 0.99],
  [0.16, 1.04],
  [0, 1.06]
];
G.coat = NI(
  new THREE.LatheGeometry(
    COAT_PROFILE.map(p => new THREE.Vector2(p[0], p[1])),
    16
  )
);
G.robe = NI(
  new THREE.LatheGeometry(
    ROBE_PROFILE.map(p => new THREE.Vector2(p[0], p[1])),
    16
  )
);
G.surplice = NI(
  new THREE.LatheGeometry(
    [
      [0, 0.5],
      [0.385, 0.5],
      [0.385, 0.55],
      [0.33, 0.75],
      [0.3, 0.88],
      [0.285, 0.95],
      [0.25, 1.0],
      [0.16, 1.05],
      [0, 1.07]
    ].map(p => new THREE.Vector2(p[0], p[1])),
    16
  )
);
function coatR(y, prof) {
  prof = prof || COAT_PROFILE;
  for (let i = 1; i < prof.length; i++) {
    const a = prof[i - 1],
      b = prof[i];
    if (y <= b[1]) {
      const k = (y - a[1]) / Math.max(1e-4, b[1] - a[1]);
      return lerp(a[0], b[0], clamp(k, 0, 1));
    }
  }
  return 0;
}
/* the front surface of the coat at height y, x to the side (the coat is a little flatter front to back) */
const COAT_ZK = 0.86;
function coatZ(y, x, prof) {
  const r = coatR(y, prof);
  return Math.sqrt(Math.max(0, r * r - x * x)) * COAT_ZK;
}
const shade = (c, k) => _col.set(c).multiplyScalar(k).getHex();
const _gcache = new Map();
export function cmesh(key, build) {
  let g = _gcache.get(key);
  if (!g) {
    const b = new Batch();
    build(b);
    g = b.geo();
    _gcache.set(key, g);
  }
  const m = new THREE.Mesh(g, MAT_CH);
  m.matrixAutoUpdate = true;
  return m;
}

export function buildChibi(o) {
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const snow = o.kind === 'snowman',
    robe = !!o.robe;
  const skin = o.skin,
    coat = o.coat,
    hair = o.hair || 0x3a2a22,
    style = o.coatStyle || 'pea';
  const B = new Batch();
  /* ---------- torso ---------- */
  if (snow) {
    B.add(G.sph, 0, 0.55, 0, 0.6, 0.55, 0.58, 0xf6f9ff);
    B.add(G.sph, 0, 1.0, 0, 0.44, 0.38, 0.42, 0xf6f9ff);
    for (const by of [0.45, 0.66, 0.92])
      B.add(G.sphXL, 0, by, coatZ(0.6, 0) * 0 + 0.55 - (by - 0.45) * 0.25, 0.05, 0.05, 0.04, 0x15131a);
  } else {
    const prof = robe ? ROBE_PROFILE : COAT_PROFILE;
    B.add(robe ? G.robe : G.coat, 0, 0, 0, 1, 1, COAT_ZK, coat);
    const dk = shade(coat, 0.72),
      lt = o.trim || shade(coat, 1.18);
    if (robe) {
      B.add(G.surplice, 0, 0, 0, 1.04, 1, COAT_ZK * 1.04, 0xf8f6f0);
      B.add(torusG(0.34, TAU, 6, 14), 0, 1.02, 0, 0.2, 0.2, 0.18, 0xf8f6f0, { rx: Math.PI / 2 });
      for (let i = 0; i < 5; i++) {
        const a = -0.9 + i * 0.45;
        B.add(G.box, Math.sin(a) * 0.39, 0.52, Math.cos(a) * 0.39 * COAT_ZK, 0.02, 0.04, 0.02, 0xd8d4cc);
      }
    } else {
      /* hem trim, placket, buttons by style, pockets, collar */
      if (o.trim) B.add(torusG(0.3, TAU, 6, 16), 0, 0.29, 0, 0.37, 0.37, 0.32, o.trim, { rx: Math.PI / 2 });
      B.add(G.box, 0, 0.62, coatZ(0.62, 0) + 0.004, 0.035, 0.62, 0.012, dk);
      const btn = o.button || (style === 'pea' ? 0xe8c46a : 0xf4efe6);
      for (const y of [0.48, 0.64, 0.8]) {
        if (style === 'pea')
          for (const sx of [-1, 1])
            B.add(G.sphXL, sx * 0.075, y, coatZ(y, 0.075) + 0.006, 0.026, 0.026, 0.014, btn, { glow: 0.12 });
        else if (style === 'duffle')
          B.add(G.cylL, 0.03, y, coatZ(y, 0.03) + 0.012, 0.018, 0.11, 0.018, 0xf0e2c4, { rz: Math.PI / 2 });
        else B.add(G.box, 0.07, y - 0.05, coatZ(y - 0.05, 0.07) + 0.004, 0.09, 0.05, 0.012, dk);
      }
      for (const sx of [-1, 1]) {
        const y = 0.42,
          x = sx * 0.2;
        B.add(G.box, x, y, coatZ(y, x) + 0.004, 0.13, 0.012, 0.012, dk, { ry: sx * 0.55 });
      }
      if (o.belt) {
        B.add(torusG(0.18, TAU, 5, 16), 0, 0.57, 0, coatR(0.57), coatR(0.57), coatR(0.57) * COAT_ZK, 0x1e1c24, {
          rx: Math.PI / 2
        });
        B.add(G.box, 0, 0.57, coatZ(0.57, 0) + 0.02, 0.12, 0.1, 0.03, 0xf2c14e, { glow: 0.2 });
      }
      if (o.apron) B.add(G.box, 0, 0.5, coatZ(0.5, 0) + 0.03, 0.42, 0.48, 0.03, 0xf4f2f0, { rx: -0.12 });
      /* collar */
      if (style === 'parka')
        B.add(torusG(0.5, TAU, 6, 14), 0, 1.01, -0.01, 0.22, 0.22, 0.2, o.fur || 0xf3ece0, { rx: Math.PI / 2 });
      else
        for (const sx of [-1, 1])
          B.add(G.box, sx * 0.11, 0.97, coatZ(0.97, 0.11) - 0.01, 0.14, 0.16, 0.03, lt, { rz: -sx * 0.5, rx: -0.35 });
      if (style === 'duffle') B.add(G.sphL, 0, 0.98, -0.24, 0.24, 0.18, 0.13, dk);
    }
    B.add(G.cylL, 0, 1.07, 0, 0.085, 0.12, 0.085, skin);
  }
  /* chunky knit scarf: a fat roll, a stripe and a tail with fringe */
  if (o.scarf !== undefined && o.scarf !== null && !robe) {
    const s1 = o.scarf,
      s2 = o.scarf2 || 0xf4f2f0;
    B.add(torusG(0.46, TAU, 6, 14), 0, 1.04, 0, 0.22, 0.22, 0.2, s1, { rx: Math.PI / 2 });
    B.add(torusG(0.18, TAU, 5, 14), 0, 1.0, 0, 0.27, 0.27, 0.24, s2, { rx: Math.PI / 2 });
    const tz = snow ? 0.42 : coatZ(0.85, 0.12) + 0.035;
    B.add(G.box, 0.12, 0.84, tz, 0.13, 0.3, 0.06, s1, { rz: 0.1 });
    B.add(G.box, 0.12, 0.8, tz + 0.002, 0.135, 0.045, 0.062, s2, { rz: 0.1 });
    B.add(G.box, 0.13, 0.73, tz + 0.002, 0.135, 0.045, 0.062, s2, { rz: 0.1 });
    for (let i = 0; i < 4; i++) B.add(G.box, 0.075 + i * 0.033, 0.665, tz, 0.018, 0.06, 0.03, s2, { rz: 0.1 });
  }
  const bodyMesh = B.mesh(MAT_CH);
  bodyMesh.matrixAutoUpdate = true;
  body.add(bodyMesh);

  /* ---------- head ---------- */
  const head = new THREE.Group();
  head.position.set(0, HEAD_BASE, 0);
  body.add(head);
  const H = new Batch(),
    hs = o.hairStyle,
    hc = o.hatCol,
    hc2 = o.hatCol2 || 0xf4f2f0;
  if (snow) {
    H.add(G.sph, 0, 0.4, 0, 0.44, 0.42, 0.43, 0xf6f9ff);
    H.add(G.coneL, 0, 0.32, 0.5, 0.06, 0.3, 0.06, 0xff8a2b, { rx: Math.PI / 2 });
  } else {
    H.add(G.sph, 0, 0.42, 0, 0.44, 0.42, 0.41, skin);
    H.add(G.sphM, 0, 0.3, 0.05, 0.37, 0.3, 0.34, skin);
    for (const sx of [-1, 1]) H.add(G.sphL, sx * 0.42, 0.36, -0.02, 0.07, 0.1, 0.06, skin);
    H.add(G.sphXL, 0, 0.31, 0.405, 0.045, 0.036, 0.036, shade(skin, 0.96));
  }
  for (const sx of [-1, 1]) H.add(G.sphXL, sx * 0.24, 0.27, 0.335, 0.08, 0.045, 0.03, 0xff8ea3, { glow: 0.18 });
  /* brows */
  if (!snow) {
    const bc = o.brow || shade(hair, 0.85);
    for (const sx of [-1, 1]) H.add(G.box, sx * 0.155, 0.505, 0.383, 0.11, 0.026, 0.03, bc, { rz: -sx * 0.13 });
  }
  /* layered hair: a cap, bangs, side locks, a nape, then the style */
  if (!snow && hs !== 'bald') {
    H.add(capG(Math.PI * 0.56), 0, 0.43, -0.015, 0.468, 0.458, 0.448, hair, { rx: -0.42 });
    const nb = hs === 'cap' || hs === 'tuft' ? 4 : 5;
    for (let i = 0; i < nb; i++) {
      const u = i - (nb - 1) / 2;
      H.add(G.sphL, u * 0.09, 0.625 - Math.abs(u) * 0.025, 0.335 - Math.abs(u) * 0.035, 0.075, 0.12, 0.05, hair, {
        rx: 0.55,
        rz: -u * 0.28
      });
    }
    for (const sx of [-1, 1])
      H.add(G.sphL, sx * 0.385, 0.31, 0.06, 0.075, hs === 'long' ? 0.26 : 0.16, 0.08, hair, { rz: sx * 0.12 });
    H.add(G.sphL, 0, 0.28, -0.3, 0.37, 0.22, 0.16, hair);
    if (hs === 'buns')
      for (const sx of [-1, 1]) {
        H.add(G.sphM, sx * 0.315, 0.265, -0.285, 0.145, 0.145, 0.145, hair);
        H.add(torusG(0.3, TAU, 4, 10), sx * 0.31, 0.297, -0.28, 0.07, 0.07, 0.07, o.scarf || 0xd23a3a, {
          rz: sx * 0.7
        });
      }
    if (hs === 'pony') {
      H.add(G.sphL, 0, 0.32, -0.5, 0.14, 0.3, 0.12, hair, { rx: 0.35 });
      H.add(G.sphXL, 0, 0.6, -0.41, 0.07, 0.07, 0.07, o.scarf || 0xd23a3a, { glow: 0.1 });
    }
    if (hs === 'long') {
      H.add(G.sphM, 0, 0.12, -0.2, 0.44, 0.4, 0.28, hair);
      for (const sx of [-1, 1]) H.add(G.sphL, sx * 0.33, 0.02, -0.02, 0.12, 0.24, 0.11, hair);
    }
    if (hs === 'tuft') H.add(G.coneL, 0.05, 0.9, 0.04, 0.07, 0.18, 0.07, hair, { rz: -0.4 });
    if (hs === 'bob') for (const sx of [-1, 1]) H.add(G.sphL, sx * 0.33, 0.2, -0.04, 0.17, 0.22, 0.24, hair);
  } else if (hs === 'bald' && !snow) {
    for (const sx of [-1, 1]) H.add(G.sphL, sx * 0.38, 0.4, -0.12, 0.1, 0.13, 0.16, hair);
  }
  if (o.beard) {
    H.add(G.sphM, 0, 0.15, 0.18, 0.36, 0.3, 0.27, 0xf8f8fa);
    for (const sx of [-1, 1]) H.add(G.sphL, sx * 0.1, 0.245, 0.39, 0.12, 0.055, 0.055, 0xf8f8fa, { rz: sx * 0.3 });
    H.add(G.sphXL, 0, 0.32, 0.42, 0.06, 0.05, 0.05, 0xffa0a0, { glow: 0.1 });
  }
  if (o.glasses) {
    for (const sx of [-1, 1])
      H.add(torusG(0.12, TAU, 4, 14), sx * 0.155, 0.37, 0.43, 0.1, 0.1, 0.1, 0xc9a24a, { glow: 0.1 });
    H.add(G.box, 0, 0.38, 0.44, 0.09, 0.018, 0.018, 0xc9a24a);
  }
  switch (snow ? 'tophat' : o.hat) {
    case 'santa':
      H.add(G.cone, 0.08, 1.1, -0.05, 0.4, 0.62, 0.4, hc, { rz: -0.38 });
      H.add(torusG(0.3, TAU, 6, 16), 0, 0.76, 0, 0.44, 0.44, 0.4, 0xf8f8fa, { rx: Math.PI / 2 - 0.15 });
      H.add(G.sphM, 0.25, 1.36, -0.05, 0.11, 0.11, 0.11, 0xf8f8fa);
      break;
    case 'beanie': {
      const hero = o.hairStyle === 'buns' && o.hatCol === 0xfaf8f4;
      const hat = hero ? NI(new THREE.SphereGeometry(1, 36, 19, 0, TAU, 0, Math.PI / 2)) : G.hemi;
      H.add(hat, 0, 0.56, -0.018, 0.483, 0.478, 0.47, hc, { rx: -0.2 });
      H.add(torusG(0.183, TAU, 9, 30), 0, 0.59, -0.014, 0.469, 0.46, 0.43, hc2, { rx: Math.PI / 2 - 0.2 });
      H.add(torusG(0.048, TAU, 6, 30), 0, 0.652, -0.024, 0.49, 0.473, 0.435, hc, { rx: Math.PI / 2 - 0.2 });
      const pt = (i, k) =>
        new THREE.Vector3(
          0.486 * Math.cos(k) * Math.sin(i),
          0.56 + 0.478 * Math.sin(k) * 0.98 + 0.465 * Math.cos(k) * Math.cos(i) * 0.199,
          -0.018 + 0.474 * Math.cos(k) * Math.cos(i) * 0.98 - 0.478 * Math.sin(k) * 0.199
        );
      for (let j = 0; j < (hero ? 22 : 10); j++) {
        const a = (j * TAU) / (hero ? 22 : 10),
          knit = new THREE.CatmullRomCurve3([0.18, 0.41, 0.69, 0.95, 1.24, 1.45].map(k => pt(a, k)));
        H.add(
          NI(new THREE.TubeGeometry(knit, hero ? 10 : 6, hero ? 0.009 : 0.006, hero ? 6 : 4)),
          0,
          0,
          0,
          1,
          1,
          1,
          shade(hc, 0.89)
        );
        if (hero) {
          const ca = Math.cos(a),
            sa = Math.sin(a);
          H.add(
            G.sphXL,
            0.543 * sa,
            0.59 + 0.105 * ca,
            -0.014 + 0.525 * ca,
            0.014,
            0.026,
            0.014,
            j % 2 ? 0xffe1a4 : 0xffeff0,
            { glow: 0.08 }
          );
        }
      }
      H.add(G.sphM, 0, 1.054, -0.128, 0.132, 0.128, 0.132, hc2);
      if (hero)
        for (let i = 0; i < 34; i++) {
          const a = i * 2.4,
            y = (2 * i) / 34 - 1,
            u = 0.113 * Math.sqrt(1 - y * y);
          H.add(
            G.sphL,
            Math.cos(a) * u,
            1.055 + y * 0.112,
            -0.127 + Math.sin(a) * u,
            0.041,
            0.045,
            0.042,
            i % 3 ? hc2 : shade(hc2, 1.21)
          );
        }
      break;
    }
    case 'elf':
      H.add(G.cone, 0, 1.12, -0.05, 0.37, 0.85, 0.37, hc, { rx: -0.25, rz: 0.2 });
      H.add(torusG(0.3, TAU, 6, 16), 0, 0.77, 0, 0.42, 0.42, 0.38, hc2, { rx: Math.PI / 2 - 0.15 });
      H.add(G.sphL, -0.17, 1.52, -0.17, 0.07, 0.07, 0.07, 0xf2c14e, { glow: 0.5 });
      break;
    case 'earmuff':
      H.add(torusG(0.09, Math.PI, 4, 14), 0, 0.42, 0, 0.47, 0.47, 0.47, hc);
      for (const sx of [-1, 1]) H.add(G.sphM, sx * 0.45, 0.36, 0, 0.11, 0.15, 0.15, hc2);
      break;
    case 'antlers':
      for (const sx of [-1, 1]) {
        H.add(G.cylL, sx * 0.22, 0.98, -0.05, 0.035, 0.4, 0.035, 0x8a5a36, { rz: -sx * 0.35 });
        H.add(G.cylL, sx * 0.32, 1.06, -0.05, 0.026, 0.22, 0.026, 0x8a5a36, { rz: -sx * 1.1 });
        H.add(G.cylL, sx * 0.16, 1.1, -0.05, 0.026, 0.18, 0.026, 0x8a5a36, { rz: sx * 0.4 });
      }
      H.add(G.sphL, 0, 0.31, 0.43, 0.06, 0.055, 0.055, 0xff2a2a, { glow: 0.9 });
      break;
    case 'tophat':
      H.add(G.cyl, 0, 1.04, -0.03, 0.27, 0.42, 0.27, 0x1e1c24, { rx: -0.12 });
      H.add(G.cyl, 0, 0.84, 0, 0.42, 0.04, 0.42, 0x1e1c24, { rx: -0.12 });
      H.add(G.cyl, 0, 0.9, -0.01, 0.28, 0.07, 0.28, snow ? 0xc23b3b : hc, { rx: -0.12 });
      if (snow) H.add(G.sphL, 0.16, 0.96, 0.18, 0.06, 0.06, 0.04, 0x2d7a4e);
      break;
    case 'bow':
      for (const sx of [-1, 1]) H.add(G.sphL, sx * 0.14, 0.86, 0.06, 0.12, 0.09, 0.06, hc, { rz: sx * 0.4 });
      H.add(G.sphXL, 0, 0.86, 0.08, 0.05, 0.05, 0.05, hc);
      break;
    case 'hood':
      H.add(G.sphM, 0, 0.45, -0.06, 0.5, 0.5, 0.48, hc);
      H.add(torusG(0.35, TAU, 6, 16), 0, 0.38, 0.2, 0.39, 0.44, 0.3, hc2, { rx: 0.15 });
      break;
  }
  const headMesh = H.mesh(MAT_CH);
  headMesh.matrixAutoUpdate = true;
  head.add(headMesh);
  /* eyes: sclera, iris, pupil, a lash line and two catchlights; built round their own centre so a blink squashes in place */
  const ec = snow ? 0x15131a : o.eyeCol || 0x5a3a24;
  const eyes = cmesh('eyes|' + ec + '|' + snow, E => {
    for (const sx of [-1, 1]) {
      const x = sx * 0.155;
      if (snow) {
        E.add(G.sphL, x, 0, 0.4, 0.06, 0.065, 0.04, 0x15131a);
      } else {
        E.add(G.sphL, x, 0, 0.365, 0.085, 0.1, 0.045, 0xfbfaff);
        E.add(G.sphL, x, -0.006, 0.388, 0.066, 0.08, 0.033, ec);
        E.add(G.sphXL, x, -0.008, 0.4, 0.036, 0.046, 0.03, 0x140f18);
        E.add(torusG(0.16, Math.PI, 3, 8), x, 0.0, 0.392, 0.088, 0.1, 0.06, 0x1d1622);
      }
      E.add(G.sphXL, x + 0.026, 0.03, 0.43, 0.023, 0.023, 0.012, 0xffffff, { glow: 0.95 });
      E.add(G.sphXL, x - 0.022, -0.032, 0.43, 0.011, 0.011, 0.008, 0xffffff, { glow: 0.8 });
    }
  });
  eyes.position.set(0, 0.37, 0);
  const happy = cmesh('happy', E => {
    for (const sx of [-1, 1]) E.add(torusG(0.28, Math.PI, 4, 10), sx * 0.155, -0.02, 0.39, 0.065, 0.06, 0.06, 0x1d1622);
  });
  happy.position.set(0, 0.37, 0);
  happy.visible = false;
  const mouth = cmesh('mouth|' + snow, M => {
    M.add(G.sphL, 0, 0, 0, 0.055, 0.045, 0.03, snow ? 0x15131a : 0x7a2834);
    if (!snow) M.add(G.sphXL, 0, -0.012, 0.012, 0.03, 0.02, 0.02, 0xff8a9a);
  });
  mouth.position.set(0, 0.215, 0.378);
  mouth.scale.y = 0.45;
  head.add(eyes, happy, mouth);
  /* ---------- arms: shoulder, tapered sleeve, knit cuff, mitten with thumb ---------- */
  const cuff = o.cuff || o.trim || o.scarf || shade(coat, 0.8),
    mitt = o.mitt || 0xd23a3a,
    armCol = robe ? 0xf8f6f0 : coat;
  const mkArm = sx => {
    const a = new THREE.Group();
    a.position.set(sx * 0.29, 0.96, 0);
    const m = cmesh('arm|' + sx + '|' + snow + '|' + armCol + '|' + cuff + '|' + mitt + '|' + robe, b => {
      if (snow) {
        b.add(G.cylL, 0, -0.3, 0, 0.028, 0.6, 0.028, 0x5a3b28);
        b.add(G.cylL, 0.06 * sx, -0.5, 0, 0.02, 0.18, 0.02, 0x5a3b28, { rz: sx * 0.6 });
      } else {
        b.add(G.sphL, 0, -0.02, 0, 0.12, 0.12, 0.12, armCol);
        b.add(robe ? G.cyl : G.cylT, 0, -0.2, 0, robe ? 0.125 : 0.11, 0.38, robe ? 0.12 : 0.11, armCol);
        if (!robe) b.add(G.cylL, 0, -0.38, 0, 0.1, 0.07, 0.1, cuff);
        b.add(G.sphL, 0, -0.47, 0.01, 0.095, 0.105, 0.088, robe ? 0xffe2cc : mitt);
        b.add(G.sphXL, -sx * 0.06, -0.44, 0.06, 0.04, 0.05, 0.04, robe ? 0xffe2cc : mitt);
      }
    });
    a.add(m);
    a.rotation.z = sx * 0.38;
    body.add(a);
    return a;
  };
  const armL = mkArm(-1),
    armR = mkArm(1);
  /* the right mitten: where a leash, a wand or anything held attaches */
  const handAnchor = new THREE.Object3D();
  handAnchor.name = 'handAnchor';
  handAnchor.position.set(0, -0.49, 0.04);
  armR.add(handAnchor);
  /* ---------- legs: trousers, boot shaft, boot, sole ---------- */
  const pants = o.pants || 0x2f3448;
  const mkLeg = sx => {
    const f = new THREE.Group();
    f.position.set(sx * 0.125, 0.4, 0);
    const m = cmesh('leg|' + pants + '|' + o.boots + '|' + !!o.fluff, b => {
      b.add(G.cylL, 0, -0.1, 0, 0.085, 0.24, 0.085, pants);
      b.add(G.cylL, 0, -0.26, 0, 0.095, 0.14, 0.095, o.boots);
      b.add(G.sphL, 0, -0.33, 0.045, 0.105, 0.085, 0.16, o.boots);
      b.add(G.box, 0, -0.405, 0.045, 0.19, 0.03, 0.3, 0x2a2124);
      if (o.fluff) b.add(torusG(0.4, TAU, 5, 12), 0, -0.19, 0, 0.1, 0.1, 0.1, 0xf4f2f0, { rx: Math.PI / 2 });
    });
    f.add(m);
    root.add(f);
    return f;
  };
  const footL = mkLeg(-1),
    footR = mkLeg(1);
  if (snow || robe) {
    footL.visible = footR.visible = !!robe;
    if (robe) {
      footL.position.y = footR.position.y = 0.4;
    }
  }
  root.scale.setScalar(o.scale || 1);
  root.userData.handAnchor = handAnchor;
  return { root, body, bodyMesh, head, headMesh, eyes, happy, mouth, armL, armR, footL, footR, handAnchor };
}

export const CHARS = [];
/* the beat that the choir and the organist move to (set by the cathedral) */
export const CHOIR_BEAT = { t: 0, on: false };
export class Char {
  constructor(look) {
    Object.assign(this, buildChibi(look));
    this.look = look;
    this.scale = look.scale || 1;
    this.r = 0.42 * this.scale;
    this.x = 0;
    this.z = 0;
    this.y = 0;
    this.vy = 0;
    this.yaw = 0;
    this.speed = 0;
    this.phase = rand() * TAU;
    this.t = rand() * 10;
    this.waveT = 0;
    this.happyT = 0;
    this.talkT = 0;
    this.blinkT = R(1, 4);
    this.hopT = 0;
    this.castT = 0;
    this.pose = null;
    this.lod = 2;
    this.active = true;
    this.look_ = 0;
    this.lookW = 0;
    this.lookT = R(2, 6);
    this.tilt = 0;
    this.wt = R(0, 10);
    scene.add(this.root);
    CHARS.push(this);
  }
  place(x, z, yaw) {
    this.x = x;
    this.z = z;
    if (yaw !== undefined) this.yaw = yaw;
    return this;
  }
  update(dt, camD) {
    this.t += dt;
    const t = this.t;
    const root = this.root;
    root.position.set(this.x, this.y + (this.lift || 0), this.z);
    root.rotation.y = this.yaw;
    const far = camD > 44;
    const mid = camD > 28;
    if (mid !== this.lod < 2) {
      this.lod = mid ? 1 : 2;
      this.eyes.visible = !mid && this.happyT <= 0;
      this.mouth.visible = !mid;
      if (mid) this.happy.visible = false;
    }
    if (this.toonUpd) {
      this.toonUpd(dt, this, far);
      return;
    }
    if (far) return;
    const s = clamp(this.speed / 4, 0, 1.7),
      moving = this.speed > 0.15;
    if (moving) this.phase += dt * (5 + this.speed * 1.9);
    const amp = moving ? 0.5 + 0.25 * Math.min(s, 1.2) : 0,
      sw = Math.sin(this.phase),
      sw2 = Math.sin(this.phase * 2);
    /* idle: breathing, a slow weight shift and a look around now and then */
    this.lookT -= dt;
    if (this.lookT < 0) {
      this.lookT = R(2.5, 6.5);
      this.lookW = rand() < 0.35 ? 0 : R(-0.55, 0.55);
    }
    let bodyY = moving ? Math.abs(sw) * 0.065 * Math.min(s + 0.35, 1.2) : Math.sin(t * 2.1) * 0.01;
    let rz = moving ? sw * 0.045 * Math.min(s, 1) : Math.sin(t * 0.75 + this.wt) * 0.022,
      rx = moving ? 0.05 + s * 0.08 : Math.sin(t * 2.1) * 0.012,
      ry = moving ? sw * 0.11 * Math.min(s + 0.3, 1) : 0;
    let fl = sw * amp,
      fr = -sw * amp;
    let alx = -sw * amp * 1.05,
      arx = sw * amp * 1.05,
      alz = -0.38 - (moving ? 0.04 : Math.sin(t * 2.1) * 0.02),
      arz = 0.38 + (moving ? 0.04 : Math.sin(t * 2.1) * 0.02);
    let hx = moving ? -0.04 + sw2 * 0.03 : Math.sin(t * 1.3 + this.wt) * 0.03,
      hy = moving ? -ry * 0.6 : this.lookW,
      hz = moving ? -rz * 0.5 : Math.sin(t * 0.6 + this.wt) * 0.05;
    const bt = CHOIR_BEAT.t;
    if (this.gaze) hx -= this.gaze;
    switch (this.pose) {
      case 'skate':
        alz = -1.25;
        arz = 1.25;
        alx = arx = 0;
        fl = Math.sin(this.phase * 0.5) * 0.4;
        fr = -fl;
        rx = 0.22;
        rz = Math.sin(this.phase * 0.5) * 0.12;
        ry = 0;
        bodyY = 0.02;
        hz = -rz * 0.6;
        break;
      case 'sing':
        arx = alx = -0.95;
        alz = -0.2;
        arz = 0.2;
        rz = Math.sin(t * 2.6) * 0.07;
        bodyY = Math.abs(Math.sin(t * 2.6)) * 0.035;
        hz = Math.sin(t * 2.6 + 0.6) * 0.1;
        hx = -0.08;
        this.talkT = Math.max(this.talkT, 0.2);
        break;
      case 'choir': {
        const sway = Math.sin((bt * Math.PI * 2) / 3 + this.wt * 0.3);
        arx = alx = -1.0;
        alz = 0.12;
        arz = -0.12;
        rz = sway * 0.06;
        ry = sway * 0.05;
        bodyY = Math.abs(sway) * 0.02;
        hz = sway * 0.09;
        hx = 0.12 + Math.sin(bt * 2.1) * 0.04;
        hy = 0;
        if (CHOIR_BEAT.on) this.talkT = Math.max(this.talkT, 0.15);
        break;
      }
      case 'play': {
        const sway = Math.sin((bt * Math.PI * 2) / 3);
        fl = fr = -1.45;
        bodyY = -0.04;
        rz = sway * 0.05;
        rx = 0.12;
        ry = 0;
        arx = -1.15 + Math.sin(t * 7.3) * 0.1;
        alx = -1.15 + Math.sin(t * 6.1 + 1.7) * 0.1;
        alz = 0.12 + Math.sin(t * 3.1) * 0.08;
        arz = -0.12 + Math.sin(t * 2.7 + 1) * 0.08;
        hx = 0.15 + Math.abs(Math.sin(bt * Math.PI)) * 0.07;
        hz = sway * 0.06;
        hy = 0;
        break;
      }
      case 'hop': {
        const hp = (t * 1.6) % 1;
        bodyY = Math.sin(hp * Math.PI) * 0.35;
        alz = -0.9 - Math.sin(hp * Math.PI) * 0.6;
        arz = -alz;
        fl = fr = -Math.sin(hp * Math.PI) * 0.4;
        break;
      }
      case 'sit':
        fl = fr = -1.45;
        bodyY = -0.06;
        alx = arx = -0.55;
        alz = -0.2;
        arz = 0.2;
        rx = -0.03;
        break;
      case 'work':
        arx = -0.95 + Math.sin(t * 5) * 0.25;
        alx = -0.65 + Math.sin(t * 5 + 1.5) * 0.2;
        alz = -0.25;
        arz = 0.25;
        hx = 0.18;
        ry = Math.sin(t * 1.2) * 0.08;
        break;
    }
    if (this.holding && this.pose !== 'sit' && this.pose !== 'play') {
      arx = -0.5 + sw * amp * 0.15;
      arz = 0.3;
    }
    if (this.y > 0.01) {
      const up = this.vy > 0 || this.vy === undefined;
      fl = -0.75;
      fr = -0.3;
      alz = -1.9;
      arz = this.holding ? 0.9 : 1.9;
      alx = arx = -0.2;
      rx = -0.08;
      hx = -0.1;
    }
    if (this.hopT > 0) {
      this.hopT -= dt;
      bodyY += Math.sin((1 - this.hopT / 0.45) * Math.PI) * 0.28;
    }
    if (this.castT > 0) {
      this.castT -= dt;
      const u = 1 - this.castT / 0.55; /* raise up and back, then a flick down toward the target */
      arx = u < 0.4 ? lerp(-0.5, -2.7, u / 0.4) : lerp(-2.7, -1.2, Math.min(1, (u - 0.4) / 0.25));
      arz = 0.25;
      ry = u < 0.4 ? -0.12 : 0.1;
      hx = u < 0.4 ? -0.12 : 0.06;
    }
    if (this.waveT > 0) {
      this.waveT -= dt;
      arz = 2.55 + Math.sin(t * 13) * 0.32;
      arx = -0.15;
      hz = 0.12;
      hy = 0.15;
    }
    if (this.talkT > 0 && this.pose !== 'choir' && this.pose !== 'sing') hx += Math.sin(t * 6) * 0.03;
    const k = 1 - Math.exp(-13 * dt),
      kh = 1 - Math.exp(-6 * dt);
    const b = this.body,
      h = this.head;
    b.position.y += (bodyY - b.position.y) * k;
    b.rotation.z += (rz - b.rotation.z) * k;
    b.rotation.x += (rx - b.rotation.x) * k;
    b.rotation.y += (ry - b.rotation.y) * k;
    h.rotation.x += (hx - h.rotation.x) * kh;
    h.rotation.y += (hy - h.rotation.y) * kh;
    h.rotation.z += (hz - h.rotation.z) * kh;
    this.footL.rotation.x += (fl - this.footL.rotation.x) * k;
    this.footR.rotation.x += (fr - this.footR.rotation.x) * k;
    const lift = moving ? 0.03 : 0;
    this.footL.position.y = 0.4 + b.position.y * 0.25 + Math.max(0, -sw) * lift;
    this.footR.position.y = 0.4 + b.position.y * 0.25 + Math.max(0, sw) * lift;
    this.armL.rotation.x += (alx - this.armL.rotation.x) * k;
    this.armR.rotation.x += (arx - this.armR.rotation.x) * k;
    this.armL.rotation.z += (alz - this.armL.rotation.z) * k;
    this.armR.rotation.z += (arz - this.armR.rotation.z) * k;
    if (mid) return;
    /* face */
    if (this.happyT > 0) {
      this.happyT -= dt;
      this.happy.visible = true;
      this.eyes.visible = false;
    } else {
      this.happy.visible = false;
      this.eyes.visible = true;
      this.blinkT -= dt;
      if (this.blinkT < 0) {
        this.eyes.scale.y = 0.1;
        if (this.blinkT < -0.11) {
          this.blinkT = R(1.8, 5);
          this.eyes.scale.y = 1;
        }
      } else this.eyes.scale.y = 1;
    }
    if (this.talkT > 0) {
      this.talkT -= dt;
      this.mouth.scale.y = 0.6 + Math.abs(Math.sin(t * (this.pose === 'choir' ? 5 : 14))) * 1.1;
    } else this.mouth.scale.y = 0.45;
  }
}

/* soft round shadows under everyone (one instanced draw) */
const SHADOW = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    map: softTex('rgba(30,30,70,0.5)', 'rgba(30,30,70,0)'),
    transparent: true,
    depthWrite: false
  }),
  160
);
SHADOW.frustumCulled = false;
scene.add(SHADOW);
export const _sm = new THREE.Matrix4();
export function updateShadows(extra) {
  let n = 0;
  for (const c of CHARS) {
    if (!c.root.visible || c.lod === 0) continue;
    const s = (c.r * 2.4) / (1 + c.y * 0.6);
    _sm.makeScale(s, 1, s);
    _sm.setPosition(c.x, (c.lift || 0) + 0.019, c.z);
    SHADOW.setMatrixAt(n++, _sm);
    if (n >= 158) break;
  }
  for (const e of extra) {
    _sm.makeScale(e[2], 1, e[3]);
    _sm.setPosition(e[0], pavement(e[0], e[1]) + 0.021, e[1]);
    SHADOW.setMatrixAt(n++, _sm);
  }
  SHADOW.count = n;
  SHADOW.instanceMatrix.needsUpdate = true;
}

export function randomLook(opts) {
  opts = opts || {};
  const hat = opts.hat || pick(HATS);
  const coat = opts.coat || pick(COATS);
  let hatCol = pick([0xd23a3a, 0x2d7a4e, 0x3c6ad2, 0xf2c14e, 0xe86a8a, 0xf4f2f0, 0x8a5bb8]);
  if (hat === 'santa') hatCol = 0xd23a3a;
  if (hat === 'elf') hatCol = 0x2d8a4e;
  /* g: 'f' or 'm' picks hair to match the voice; old: grey hair, often glasses */
  const g = opts.g,
    hairStyle =
      g === 'f'
        ? pick(['buns', 'pony', 'long', 'long', 'bob'])
        : g === 'm'
          ? pick(['cap', 'cap', 'tuft'])
          : pick(['cap', 'cap', 'buns', 'pony', 'long', 'tuft', 'bob']);
  let hat2 = hat;
  if (g === 'm' && hat2 === 'bow') hat2 = 'beanie';
  const extra = opts.old ? { hair: pick([0xe8e2d8, 0xcfcac2, 0xb9b4ad]), glasses: rand() < 0.55 } : {};
  if (opts.old && g === 'm' && rand() < 0.3) extra.hairStyle = 'bald';
  return Object.assign(
    {
      coat,
      skin: pick(SKINS),
      hair: pick(HAIRS),
      hairStyle,
      hat: hat2,
      hatCol,
      hatCol2: pick([0xf4f2f0, 0xf4f2f0, 0xd23a3a, 0xf2c14e]),
      scarf: rand() < 0.85 ? pick(SCARFS) : null,
      scarf2: pick([0xf4f2f0, 0xf4f2f0, 0xf2c14e, 0x2d7a4e]),
      boots: pick(BOOTS),
      mitt: pick(SCARFS),
      scale: R(0.95, 1.07),
      fluff: rand() < 0.4,
      trim: rand() < 0.25 ? 0xf4f2f0 : null,
      coatStyle: pick(COAT_STYLES),
      eyeCol: pick(EYECOLS),
      pants: pick(PANTS)
    },
    extra,
    opts,
    { hat: opts.hat && !(g === 'm' && opts.hat === 'bow') ? opts.hat : hat2 }
  );
}
