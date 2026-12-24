import * as THREE from 'three';
import { G, TAU, pick, rand } from '../core/kit.js';
import { colCircle } from '../core/collision.js';
import { BULBS } from './map.js';
import { Vec, addSource } from '../engine/lighting.js';
import { parkTrees } from './streets.js';
import { burn, place } from './dressing/field.js';

/* ---------- scenery helpers ---------- */
export function signTex(zh, en) {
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
const FAIRY = [0xffb14e, 0xffd9a0, 0xffc068, 0xff6a4a, 0xffe2b0, 0xffb765];
/** a young fir in the park row; deco hangs it with lights that sit on the boughs, and a star on the tip */
export function pine(x, z, s, deco) {
  parkTrees.push(['young', x, z, s * 0.67, rand() * TAU]);
  if (!deco) return;
  const H = 3.75 * s,
    R = 1.17 * s;
  for (let k = 0; k < 26; k++) {
    const t = 0.06 + 0.86 * rand(),
      r = R * (1 - t) ** 0.95 + 0.04,
      a = rand() * TAU;
    BULBS.add(x + Math.cos(a) * r, t * H, z + Math.sin(a) * r, pick(FAIRY), 0.3, rand());
  }
  BULBS.add(x, H + 0.1, z, 0xffdf9c, 0.95, -1);
}
/** the plain bench of the remembered scenes, drawn into a batch */
export function bench(b, x, z, ry) {
  b.push(x, 0, z, ry);
  for (let i = 0; i < 5; i++) b.add(G.box, 0, 0.47, -0.2 + i * 0.105, 1.8, 0.04, 0.085, i & 1 ? 0x7a4a2e : 0x86543a);
  for (let i = 0; i < 4; i++)
    b.add(G.box, 0, 0.6 + i * 0.105, -0.26 - i * 0.03, 1.8, 0.085, 0.035, i & 1 ? 0x7a4a2e : 0x86543a, { rx: -0.28 });
  for (const sx of [-0.78, 0.78]) {
    b.add(G.cylL, sx, 0.23, 0.18, 0.028, 0.46, 0.028, 0x2b2b33, { rx: 0.08 });
    b.add(G.cylL, sx, 0.5, -0.28, 0.028, 1.0, 0.028, 0x2b2b33, { rx: -0.16 });
    b.add(G.cylL, sx, 0.68, -0.05, 0.022, 0.5, 0.022, 0x2b2b33, { rx: Math.PI / 2 });
    b.add(G.cylL, sx, 0.57, 0.18, 0.022, 0.22, 0.022, 0x2b2b33);
  }
  b.add(G.sphL, -0.42, 0.49, 0, 0.44, 0.08, 0.24, 0xf4f7ff);
  b.add(G.sphL, 0, 0.98, -0.36, 0.86, 0.06, 0.07, 0xf4f7ff);
  b.pop();
}
/* ---------- Market Square: the four stalls with a keeper, and benches facing the tree ----------
   The rest of the market stands in dressing/market.js. */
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
      ry = Math.atan2(-x, -z),
      c = Math.cos(ry),
      s = Math.sin(ry);
    place('stall-' + k, x, z, ry);
    addSource(new Vec(x + s * 1.11, 2.18, z + c * 1.11), 0xffb364, 7.4, 8, 1.65);
    colCircle(x + s * 0.1, z + c * 0.1, 1.55, 'stall');
    STALLS.push({ x, z, ry, goods: goods[k], vendor: { x: x - s * 0.15, z: z - c * 0.15 } });
  }
  burn(111);
  for (const [deg, r] of [
    [33, 16.6],
    [108.3, 16.6],
    [213, 16.6],
    [255, 16.6]
  ]) {
    const a = (deg * Math.PI) / 180,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    place('park-bench', x, z, Math.atan2(-x, -z), { solid: false });
    colCircle(x, z, 0.95, 'bench');
  }
}
