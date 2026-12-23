import * as THREE from 'three';
import { G, TAU, rand, torusG } from '../core/kit.js';
import { BND, MAP, colCircle } from '../core/collision.js';
import { CULL } from '../core/culling.js';
import { BULBS, LIGHT_COLS, ROAD_RECTS, STATIC, scene } from './map.js';
import { A, Vec, addSource, stage } from '../engine/lighting.js';
import { pavement } from './streets.js';
import { freezeBranch } from './forest.js';
import { copyBranch, festoon, hLocal, signTex } from './scenery.js';

/* ---------- streetlamps (slot: streetlamp), instanced at every anchor ---------- */
{
  const push = (x, z, ry) => {
    if (
      MAP.lots.some(l => {
        const p = hLocal(l, x, z);
        return Math.abs(p.x - [0, -1.62, 1.75, -0.3, -1.62][l.v]) < 1.95 && p.z > 0 && p.z < 11;
      })
    )
      return;
    if (MAP.lots.some(l => x > l.rect.x0 - 0.8 && x < l.rect.x1 + 0.8 && z > l.rect.z0 - 0.8 && z < l.rect.z1 + 0.8))
      return;
    if (MAP.lampAnchors.some(a => Math.hypot(a.x - x, a.z - z) < 6)) return;
    MAP.lampAnchors.push({ x, z, ry });
  };
  for (const r of MAP.roads)
    for (const sd of [-1, 1])
      for (let a = r.a0 + 6 + (sd > 0 ? 11 : 0); a <= r.a1 - 4; a += 22) {
        const o = r.w / 2 + 0.9;
        let x, z;
        if (r.ax === 'z') {
          x = r.c + sd * o;
          z = a;
        } else {
          x = a;
          z = r.c + sd * o;
        }
        if (ROAD_RECTS.some(q => x > q.x0 - 0.6 && x < q.x1 + 0.6 && z > q.z0 - 0.6 && z < q.z1 + 0.6)) continue;
        if (Math.hypot(x, z) < MAP.plots.market.r + 3) continue;
        const PZ = MAP.plots.cathedralPlaza;
        if (x > PZ.x0 - 1 && x < PZ.x1 + 1 && z > PZ.z0 - 1 && z < PZ.z1 + 1) continue;
        if (MAP.gates.some(g => Math.hypot(g.x - x, g.z - z) < 8)) continue;
        push(x, z, r.ax === 'z' ? (sd > 0 ? -Math.PI / 2 : Math.PI / 2) : sd > 0 ? Math.PI : 0);
      }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + 0.31,
      r = MAP.plots.market.r - 0.9;
    push(Math.cos(a) * r, Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)));
  }
  const PZ = MAP.plots.cathedralPlaza;
  /* the row in front of the cathedral leaves the west door clear and flanks it with a pair instead */
  for (let x = PZ.x0 + 2; x <= PZ.x1 - 2; x += 16)
    for (const z of [PZ.z0 + 2.2]) {
      if (Math.abs(x - MAP.plots.cathedral.x) < 4)
        for (const sx of [-1, 1]) push(MAP.plots.cathedral.x + sx * 5.6, z, 0);
      else push(x, z, 0);
    }
  for (let z = PZ.z0 + 14; z <= PZ.z1 - 8; z += 16) {
    push(PZ.x0 + 1.2, z, Math.PI / 2);
    push(PZ.x1 - 1.2, z, -Math.PI / 2);
  }
}
await stage(49, '点亮煤气灯 · Lanterns');
export const lampStyles = [
  A.createStreetlamp({ style: 'single' }),
  A.createStreetlamp({ style: 'double', festive: true })
];
for (const [i, a] of MAP.lampAnchors.entries()) {
  const special = Math.hypot(a.x, a.z) < 25 || (a.z < -42 && Math.abs(a.x) < 35);
  const m = copyBranch(lampStyles[special || i % 5 === 0 ? 1 : 0]);
  m.rotation.y = a.ry;
  m.position.set(a.x, pavement(a.x, a.z), a.z);
  scene.add(m);
  CULL.add(m, a.x, a.z, 4, 102);
  freezeBranch(m);
  const lp = m.getObjectByName('anchor:light').getWorldPosition(new Vec());
  const lamp = addSource(new Vec(a.x, lp.y - 0.42, a.z), 0xffb46c, 27, 19, 1.5);
  lamp.heads = [lp];
  colCircle(a.x, a.z, 0.23, 'lamp');
  BULBS.add(lp.x, lp.y, lp.z, 0xffce8b, 1.23, -1);
  if (special || i % 5 === 0) {
    BULBS.add(a.x * 2 - lp.x, lp.y, a.z * 2 - lp.z, 0xffce8b, 1.23, -1);
    lamp.heads.push(new Vec(a.x * 2 - lp.x, lp.y, a.z * 2 - lp.z));
  }
}

/* ---------- festoons over the avenue and King Street, snow banks along the kerbs ---------- */
for (let z = 34; z <= 112; z += 13) festoon(-5.4, z, 5.4, z, 5.2, 18);
for (const sx of [-1, 1]) for (let x = 34; x <= 112; x += 13) festoon(sx * x, -5.4, sx * x, 5.4, 5.2, 18);
/* ---------- gates ---------- */

function gate(gx, gz, face, zh, en) {
  const b = STATIC,
    S = 1.3;
  b.push(gx, 0, gz, face, S);
  for (const sx of [-4.7, 4.7]) {
    b.add(G.box, sx, 2.6, 0, 0.7, 5.2, 0.7, 0x8a5a36);
    b.add(G.box, sx, 5.3, 0, 0.9, 0.25, 0.9, 0xf4f7ff);
    b.add(torusG(0.3), sx, 3.4, 0.37, 0.42, 0.42, 0.42, 0x2d7a4e);
    b.add(G.sphL, sx, 3.05, 0.42, 0.12, 0.12, 0.08, 0xd23a3a);
  }
  b.add(G.box, 0, 5.55, 0, 10.6, 0.5, 0.8, 0x6b4528);
  b.add(G.box, 0, 5.88, 0, 10.8, 0.2, 0.95, 0xf4f7ff);
  for (let i = 0; i <= 24; i++) {
    const p = new THREE.Vector3(-5.2 + (i * 10.4) / 24, 5.25, 0.45).applyMatrix4(b.frame);
    BULBS.add(p.x, p.y, p.z, LIGHT_COLS[i % 6], 0.45, rand());
  }
  b.add(G.box, 0, 6.75, 0, 4.5, 1.5, 0.12, 0x6b4528);
  const sp = new THREE.Vector3(0, 6.75, 0).applyMatrix4(b.frame);
  b.pop();
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2 * S, 1.3 * S),
    new THREE.MeshBasicMaterial({ map: signTex(zh, en), fog: true })
  );
  sign.position.copy(sp);
  sign.position.add(new THREE.Vector3(Math.sin(face), 0, Math.cos(face)).multiplyScalar(0.09));
  sign.rotation.y = face;
  scene.add(sign);
  const back = sign.clone();
  back.position.copy(sp).add(new THREE.Vector3(Math.sin(face), 0, Math.cos(face)).multiplyScalar(-0.09));
  back.rotation.y = face + Math.PI;
  scene.add(back);
  for (const sx of [-4.7 * S, 4.7 * S]) colCircle(gx + Math.cos(face) * sx, gz - Math.sin(face) * sx, 0.5 * S, 'gate');
}
for (const g of MAP.gates) gate(g.x, g.z, g.face, g.zh, g.en);

/* ---------- fence along the bounds, with gaps where the roads leave town ---------- */
{
  const F = 1.8,
    x0 = BND.x0 - F,
    x1 = BND.x1 + F,
    z0 = BND.z0 - F,
    z1 = BND.z1 + F;
  const gaps = [];
  for (const r of MAP.roads) {
    if (r.ax === 'z') {
      if (r.a1 > BND.z1 - 8) gaps.push(['s', r.c]);
      if (r.a0 < BND.z0 + 12) gaps.push(['n', r.c]);
    } else {
      if (r.a0 < BND.x0 + 8) gaps.push(['w', r.c]);
      if (r.a1 > BND.x1 - 8) gaps.push(['e', r.c]);
    }
  }
  const gap = (side, t) => gaps.some(g => g[0] === side && Math.abs(g[1] - t) < 7);
  const post = (x, z, along) => {
    STATIC.add(G.box, x, 0.55, z, 0.14, 1.1, 0.14, 0x6b4528);
    STATIC.add(G.box, x, 1.13, z, 0.2, 0.08, 0.2, 0xf4f7ff);
    const a = along === 'x' ? { sx: 2.5, sz: 0.08, dx: 1.25, dz: 0 } : { sx: 0.08, sz: 2.5, dx: 0, dz: 1.25 };
    STATIC.add(G.box, x + a.dx, 0.75, z + a.dz, a.sx, 0.1, a.sz, 0x7a4e30);
    STATIC.add(G.box, x + a.dx, 0.35, z + a.dz, a.sx, 0.1, a.sz, 0x7a4e30);
  };
  for (let x = x0; x < x1; x += 2.5) {
    if (!gap('s', x)) post(x, z1, 'x');
    if (!gap('n', x)) post(x, z0, 'x');
  }
  for (let z = z0; z < z1; z += 2.5) {
    if (!gap('w', z)) post(x0, z, 'z');
    if (!gap('e', z)) post(x1, z, 'z');
  }
}
