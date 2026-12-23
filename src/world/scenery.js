import * as THREE from 'three';
import { G, TAU, lerp, pick, rand, torusG } from '../core/kit.js';
import { colCircle } from '../core/collision.js';
import { CULL } from '../core/culling.js';
import { BULBS, LIGHT_COLS, STATIC, scene } from './map.js';
import { A, Vec, addSource } from '../engine/lighting.js';
import { parkTrees } from './streets.js';
import { freezeBranch } from './forest.js';

/* ---------- scenery helpers (all into STATIC unless a batch is given) ---------- */ export function signTex(zh, en) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#7a2226';
  x.fillRect(0, 0, 512, 160);
  x.strokeStyle = '#f2c96b';
  x.lineWidth = 8;
  x.strokeRect(8, 8, 496, 144);
  x.fillStyle = '#ffe7b0';
  x.textAlign = 'center';
  x.font = 'bold 62px "Kaiti SC","STKaiti","KaiTi","Songti SC","Noto Serif CJK SC",serif';
  x.fillText(zh, 256, 82);
  x.font = 'italic 30px Georgia,serif';
  x.fillStyle = '#f6dca2';
  x.fillText(en, 256, 132);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
export function copyBranch(src) {
  let n;
  if (src.isInstancedMesh) {
    n = new THREE.InstancedMesh(src.geometry, src.material, 0);
    n.instanceMatrix = src.instanceMatrix;
    n.instanceColor = src.instanceColor;
    n.count = src.count;
    n.boundingSphere = src.boundingSphere;
    n.boundingBox = src.boundingBox;
  } else if (src.isMesh) n = new THREE.Mesh(src.geometry, src.material);
  else if (src.isPoints) n = new THREE.Points(src.geometry, src.material);
  else if (src.isLight) {
    n = src.clone(false);
    n.visible = false;
    return n;
  } else n = new THREE.Group();
  n.name = src.name;
  n.visible = src.visible;
  n.castShadow = src.castShadow;
  n.receiveShadow = src.receiveShadow;
  n.frustumCulled = src.frustumCulled;
  n.renderOrder = src.renderOrder;
  n.position.copy(src.position);
  n.quaternion.copy(src.quaternion);
  n.scale.copy(src.scale);
  n.userData = { ...src.userData };
  for (const q of src.children) {
    const c = copyBranch(q);
    n.add(c);
    if (q === src.userData.fill) n.userData.fill = c;
  }
  return n;
}
export function hWorld(h, lx, y, lz, out) {
  const c = Math.cos(h.ry),
    s = Math.sin(h.ry);
  out = out || new THREE.Vector3();
  return out.set(h.x + lx * c + lz * s, y, h.z - lx * s + lz * c);
}
export function hLocal(h, wx, wz) {
  const dx = wx - h.x,
    dz = wz - h.z,
    c = Math.cos(h.ry),
    s = Math.sin(h.ry);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
export function pine(b, x, z, s, deco, snowy) {
  parkTrees.push(['young', x, z, s * 0.67, rand() * TAU]);
  if (deco) {
    const top = (0.9 + 2 * 1.05) * s + 1.6 * s;
    for (let k = 0; k < 26; k++) {
      const t = rand(),
        y = 0.95 * s + t * (top - 1.1 * s),
        r = 1.75 * s * (1 - t * 0.85) + 0.05,
        a = rand() * TAU;
      BULBS.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, pick(LIGHT_COLS), 0.32, rand());
    }
    BULBS.add(x, top + 0.1, z, 0xffe59a, 1.1, -1);
    b.add(G.sphL, x, top, z, 0.18 * s, 0.18 * s, 0.18 * s, 0xffe27a, { glow: 1 });
  }
}
export function snowman(b, x, z, s, ry) {
  b.push(x, 0, z, ry || 0, s);
  b.add(G.sphM, 0, 0.55, 0, 0.62, 0.55, 0.62, 0xf4f7ff);
  b.add(G.sphM, 0, 1.25, 0, 0.45, 0.42, 0.45, 0xf4f7ff);
  b.add(G.sphM, 0, 1.82, 0, 0.32, 0.31, 0.32, 0xf4f7ff);
  b.add(G.coneL, 0, 1.82, 0.42, 0.06, 0.3, 0.06, 0xff8a2b, { rx: Math.PI / 2 });
  for (const ex of [-0.11, 0.11]) b.add(G.sphL, ex, 1.9, 0.27, 0.04, 0.045, 0.03, 0x15131a);
  for (const by of [1.12, 1.3, 1.47]) b.add(G.sphL, 0, by, 0.43, 0.045, 0.045, 0.03, 0x15131a);
  b.add(torusG(0.33), 0, 1.56, 0, 0.27, 0.27, 0.27, 0xd7363c, { rx: Math.PI / 2 });
  b.add(G.box, 0.15, 1.38, 0.3, 0.12, 0.32, 0.05, 0xd7363c, { rz: 0.2 });
  b.add(G.cylL, 0, 2.17, 0, 0.22, 0.36, 0.22, 0x1e1c24);
  b.add(G.cylL, 0, 2.0, 0, 0.36, 0.05, 0.36, 0x1e1c24);
  b.add(G.cylL, 0, 2.04, 0, 0.225, 0.07, 0.225, 0xc23b3b);
  for (const sx of [-1, 1]) b.add(G.cylL, sx * 0.6, 1.35, 0, 0.03, 0.7, 0.03, 0x5a3b28, { rz: sx * 1.0 });
  b.pop();
}
export function bench(b, x, z, ry) {
  b.push(x, 0, z, ry);
  b.add(G.box, 0, 0.48, 0, 1.8, 0.09, 0.55, 0x7a4a2e);
  b.add(G.box, 0, 0.85, -0.24, 1.8, 0.45, 0.08, 0x7a4a2e, { rx: -0.15 });
  for (const sx of [-0.75, 0.75]) {
    b.add(G.box, sx, 0.24, 0, 0.08, 0.48, 0.5, 0x2b2b33);
  }
  b.add(G.box, 0, 0.55, 0, 1.7, 0.06, 0.5, 0xf4f7ff);
  b.pop();
}
function snowBank(x, z, len, ry) {
  STATIC.add(G.sphL, x, 0, z, len, 0.35, 0.55, 0xeef3ff, { ry });
}
export function festoon(x0, z0, x1, z1, h, n) {
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      sag = Math.sin(t * Math.PI) * 0.7;
    BULBS.add(lerp(x0, x1, t), h - sag, lerp(z0, z1, t), LIGHT_COLS[i % LIGHT_COLS.length], 0.4, rand());
  }
}

/* ---------- Market Square: the hero tree (p2b), market stalls, benches ---------- */
export const STALLS = [];
{
  const goods = [
    { zh: '姜饼小铺', en: 'Gingerbread', c: 0xb06a34 },
    { zh: '热红酒', en: 'Mulled wine', c: 0x8a2034 },
    { zh: '挂饰', en: 'Ornaments', c: 0xe23c3c },
    { zh: '烤栗子', en: 'Roast chestnuts', c: 0x6b3e22 }
  ];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2,
      r = 14,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      ry = Math.atan2(-x, -z);
    const b = STATIC;
    b.push(x, 0.04, z, ry);
    const chalet = new A.utils.Kit(),
      { placeAt: at, pillow } = A.utils;
    const { firRope, addBox, lanternPart, wreath } = A.parts;
    const chest = (mat, ...d) => addBox(chalet, mat, ...d);
    const stain = ['#872637', '#264d44', '#822538', '#285346'][k];
    // Vertical matchboarding, the counter, turned aprons and brass corner caps.
    for (let i = -8; i <= 8; i++) {
      chest('board', 0.169, 0.91, 0.089, i * 0.171, 0.51, 0.905, i % 2 ? '#c3986a' : '#eecc99', 0.01);
      chest('board', 0.17, 2.64, 0.085, i * 0.171, 1.34, -0.89, '#d5b18a', 0.008);
    }
    for (const y of [0.142, 0.9]) chest('paint', 2.99, 0.108, 0.09, 0, y, 0.95, stain);
    chest('oak', 3.12, 0.12, 0.83, 0, 1.01, 0.576, '#ffdeae', 0.024);
    for (const s of [-1, 1]) {
      for (const w of [-1, 1]) {
        chest('timber', 0.14, 2.61, 0.14, s * 1.387, 1.32, w * 0.89, '#c9a884', 0.022);
        for (const y of [0.075, 0.87, 2.22]) chest('brass', 0.18, 0.08, 0.18, s * 1.387, y, w * 0.89, '#ffdfa2');
        chest('board', 0.105, 0.12, 0.748, s * 1.38, 2.36, w * 0.606, '#d8b287', 0.012, { rx: -w * 0.7 });
      }
      chest('paint', 0.121, 0.94, 1.78, s * 1.389, 0.51, 0, stain);
      chest('oak', 0.152, 0.085, 1.84, s * 1.389, 1, 0, '#f7d89e');
      chest('timber', 3.43, 0.161, 0.14, 0, 2.57, s * 1.045, '#efd2ad');
      for (const face of [-1, 1]) {
        chest('board', 0.115, 0.14, 1.53, face * 1.63, 2.969, s * 0.638, '#e4c296', 0.016, { rx: s * 0.532 });
        chest('trim', 0.05, 0.049, 1.55, face * 1.696, 2.946, s * 0.653, '#f8dba3', 0.011, { rx: s * 0.532 });
      }
      // The varying pitch of the canopy and its snow slab use the same local frame.
      chalet.at(at(0, 2.99, s * 0.65, { rx: s * 0.532 }), () => {
        chest('tile', 3.31, 0.119, 1.53, 0, 0, 0, '#8d4636');
        chalet.add('snow', pillow(3.43, 1.545, 0.163, { seed: 3 + k }), { m: at(0, 0.051, 0) });
        for (let i = 0; i < 11; i++)
          chest('paint', 0.303, 0.08, 0.352, -1.515 + 0.303 * i, -0.053, s * 0.605, i % 2 ? stain : '#fff1cf', 0.012);
      });
      firRope(
        chalet,
        [-1.56, 0, 1.56].map(t => new Vec(t, 2.55, s * 1.124)),
        { size: 0.79, drape: 0.14, tie: 1.56, seed: 859 + k }
      );
      chalet.put(lanternPart(), at(s * 1.38, 2.09, 0.964, { s: 0.82 }));
      for (const w of [-1, 1])
        chalet.put(A.parts.bowPart(), at(w * 1.47, 2.52, s * 1.168, { ry: s < 0 ? Math.PI : 0, s: 0.8 }));
      for (let j = 0; j < 13; j++) {
        const v = (j - 6) * 0.254;
        BULBS.add(
          ...new Vec(v, 2.49 - 0.14 * Math.sin(Math.abs(v) * 2.04), s * 1.163).applyMatrix4(b.frame).toArray(),
          j % 3 ? 0xffca7c : 0xfff4b7,
          0.23,
          rand()
        );
      }
    }
    chest('timber', 3.48, 0.14, 0.14, 0, 3.37, 0, '#fff2d0');
    chalet.add('snow', pillow(3.47, 0.268, 0.155), { m: at(0, 3.422, 0) });
    for (const s of [-1, 1]) chalet.at(at(0, 1.93, -0.949, { ry: s < 0 ? Math.PI : 0 }), () => wreath(chalet, 0.285));
    for (const i of [-1, 1])
      for (const h of [1.38, 1.83, 2.29]) {
        chest('oak', 0.77, 0.068, 0.28, i * 0.93, h, -0.645, '#f4c791');
        for (let j = -1; j < 2; j++)
          chalet.add('ceramic', new THREE.CylinderGeometry(0.07, 0.058, 0.153, 15), {
            m: at(i * 0.93 + j * 0.22, h + 0.104, -0.623),
            color: j % 2 ? '#a52239' : '#fff4cf'
          });
      }
    const st = chalet.toGroup('Advent market');
    st.position.set(x, 0.034, z);
    st.rotation.y = ry;
    const signmap = signTex(goods[k].zh, goods[k].en);
    signmap.colorSpace = THREE.SRGBColorSpace;
    const nameplate = new THREE.Mesh(
      new THREE.BoxGeometry(1.28, 0.4, 0.034),
      new THREE.MeshStandardMaterial({ map: signmap, emissive: 0x351a05, roughness: 0.61 })
    );
    nameplate.position.set(0, 0.548, 0.989);
    st.add(nameplate);
    scene.add(st);
    freezeBranch(st);
    CULL.add(st, x, z, 3.6, 92);
    addSource(new Vec(0, 2.18, 1.11).applyMatrix4(b.frame), 0xffb364, 7.4, 8, 1.65);
    for (let i = 0; i < 7; i++) {
      const gx = -1.1 + i * 0.37;
      if (k === 0) b.add(G.box, gx, 1.12, 0.5, 0.26, 0.05, 0.34, 0xb06a34);
      if (k === 1) b.add(G.cylL, gx, 1.16, 0.5, 0.09, 0.18, 0.09, 0x8a2034, { glow: 0.2 });
      if (k === 2)
        b.add(G.sphL, gx, 1.2, 0.5, 0.12, 0.12, 0.12, pick([0xe23c3c, 0xf2c14e, 0x3c78e2, 0xb04ce2]), { glow: 0.35 });
      if (k === 3) b.add(G.sphL, gx, 1.12, 0.5, 0.1, 0.06, 0.1, 0x6b3e22);
    }

    b.pop();
    const c = Math.cos(ry),
      s = Math.sin(ry);
    colCircle(x + s * 0.1, z + c * 0.1, 1.55, 'stall');
    STALLS.push({ x, z, ry, goods: goods[k], vendor: { x: x - s * 0.15, z: z - c * 0.15 } });
  }
  /* benches between the stalls, facing the tree */
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.32,
      r = 17,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      ry = Math.atan2(-x, -z);
    bench(STATIC, x, z, ry);
    colCircle(x, z, 0.95, 'bench');
  }
}
