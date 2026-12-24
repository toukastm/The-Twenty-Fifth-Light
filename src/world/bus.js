import * as THREE from 'three';
import { late } from '../core/late.js';
import { Batch, G, MAT, TAU, angWrap, damp, dampAng, torusG } from '../core/kit.js';
import { scene } from './map.js';
import { A } from '../engine/lighting.js';
import { pavement } from './streets.js';
import { Char, randomLook } from '../characters/character.js';
import { NPCS } from '../characters/townsfolk.js';
import { P, player } from '../player/input.js';

/* ---------- the little bus ---------- */
export const BUS = (() => {
  const b = new Batch();
  b.add(G.box, 0, 0.55, 0, 2.15, 0.35, 4.9, 0x2b2b33);
  b.add(G.box, 0, 1.1, 0, 2.3, 0.78, 5.0, 0xc8302c);
  b.add(G.box, 0, 1.42, 0, 2.34, 0.12, 5.04, 0xf2e6c8);
  b.add(G.box, 0, 1.94, -0.75, 2.3, 0.94, 3.5, 0xc8302c);
  for (const sx of [-1, 1]) {
    for (const z of [-2.0, -0.85, 0.3]) b.add(G.box, sx * 1.16, 1.95, z, 0.05, 0.6, 0.85, 0xffd98a, { glow: 0.8 });
    for (const z of [1.0, 2.47]) b.add(G.box, sx * 1.09, 1.94, z, 0.12, 0.95, 0.12, 0xc8302c);
  }
  b.add(G.box, 0, 1.95, -2.51, 1.6, 0.55, 0.05, 0xffd98a, { glow: 0.6 });
  b.add(G.box, 0, 2.48, 0, 2.36, 0.14, 5.1, 0xf2e6c8);
  b.add(G.box, 0, 2.62, -0.1, 2.0, 0.18, 4.6, 0xf6f9ff);
  b.add(G.box, 0, 1.6, 2.25, 2.0, 0.26, 0.4, 0x3a3a44);
  b.add(torusG(0.25), -0.5, 1.82, 2.05, 0.2, 0.2, 0.2, 0x1e1c24, { rx: -0.9 });
  b.add(G.box, 0.45, 1.05, 1.75, 0.7, 0.12, 0.7, 0x7a3e2a);
  for (const sx of [-0.75, 0.75]) {
    b.add(G.sphL, sx, 0.95, 2.52, 0.17, 0.17, 0.08, 0xfff2c0, { glow: 1.1 });
    b.add(G.sphL, sx, 0.95, -2.52, 0.13, 0.13, 0.06, 0xff3030, { glow: 1 });
  }
  for (const sx of [-1.12, 1.12])
    for (const z of [-1.6, 1.6]) {
      b.add(G.cyl, sx, 0.42, z, 0.42, 0.3, 0.42, 0x1e1c24, { rz: Math.PI / 2 });
      b.add(G.cyl, sx * 1.03, 0.42, z, 0.2, 0.3, 0.2, 0xd0c8b8, { rz: Math.PI / 2 });
    }
  b.add(torusG(0.32), 0, 1.15, 2.56, 0.32, 0.32, 0.32, 0x2a6e48);
  b.add(G.sphL, 0, 0.9, 2.62, 0.1, 0.08, 0.06, 0xd23a3a);
  b.add(G.coneL, 0.7, 2.78, 2.0, 0.16, 0.22, 0.16, 0xf2c14e, { glow: 0.3, rx: Math.PI });
  b.add(G.box, 0, 2.3, 2.53, 1.2, 0.22, 0.05, 0xffe9a8, { glow: 0.9 });
  const g = new THREE.Group();
  const m = b.mesh(MAT);
  m.matrixAutoUpdate = true;
  g.add(m);
  scene.add(g);
  const coach = new A.utils.Kit(),
    { placeAt: cm } = A.utils;
  const red = '#901b27',
    gold = '#f6c279',
    ivory = '#f5dfb9';
  for (const s of [-1, 1]) {
    for (const y of [0.86, 1.29, 2.33]) A.parts.addBox(coach, 'brass', 0.046, 0.039, 4.98, s * 1.17, y, 0, gold);
    for (const z of [-2, -0.85, 0.3]) {
      const x = s * 1.2;
      for (const q of [-1, 1]) {
        A.parts.addBox(coach, 'paint', 0.061, 0.055, 0.948, x, 1.95 + q * 0.301, z, ivory);
        A.parts.addBox(coach, 'paint', 0.064, 0.651, 0.071, x, 1.95, z + q * 0.442, ivory);
      }
      A.parts.addBox(coach, 'brass', 0.038, 0.591, 0.018, x, 1.95, z, gold);
      A.parts.addBox(coach, 'brass', 0.038, 0.023, 0.845, x, 2.08, z, gold);
    }
    for (const z of [-1.6, 1.6]) {
      for (const r of [0.153, 0.316])
        coach.add('brass', new THREE.TorusGeometry(r, 0.018, 7, 26), {
          m: cm(s * 1.281, 0.42, z, { ry: Math.PI * 0.5 }),
          color: gold
        });
      for (let i = 0; i < 6; i++) {
        let a = (i * TAU) / 6;
        coach.add('tin', new THREE.SphereGeometry(0.024, 7, 6), {
          m: cm(s * 1.291, 0.42 + 0.114 * Math.cos(a), z + 0.114 * Math.sin(a))
        });
      }
    }
    A.parts.addBox(coach, 'paint', 0.094, 0.94, 0.125, s * 0.558, 1.945, 2.487, red);
    A.parts.addBox(coach, 'brass', 2.46, 0.131, 0.14, 0, 0.57, s * 2.55, ivory, 0.038);
    coach.add('brass', new THREE.TorusGeometry(0.18, 0.025, 9, 24), { m: cm(s * 0.75, 0.95, 2.563), color: gold });
  }
  coach.add('snow', A.utils.pillow(2.28, 4.92, 0.19), { m: cm(0, 2.582, 0) });
  for (let i = -4; i <= 4; i++) A.parts.addBox(coach, 'iron', 0.04, 0.43, 0.047, i * 0.09, 0.824, 2.526, '#222732');
  g.add(coach.toGroup('Christmas tram trim'));

  const C = [
      [-64, -40],
      [64, -40],
      [64, 62],
      [-64, 62]
    ],
    lane = 1.5; // Plaza Street, East Ring, South Lane, West Ring
  const wps = C.map((c, i) => {
    const pv = C[(i + 3) % 4],
      nx = C[(i + 1) % 4];
    const di = { x: Math.sign(c[0] - pv[0]), z: Math.sign(c[1] - pv[1]) },
      dO = { x: Math.sign(nx[0] - c[0]), z: Math.sign(nx[1] - c[1]) };
    return { x: c[0] - di.z * lane - dO.z * lane, z: c[1] + di.x * lane + dO.x * lane };
  });
  const driver = new Char(randomLook({ hat: 'santa', coat: 0x3f6fb5, scale: 0.86 }));
  driver.pose = 'drive';
  driver.lift = 0.72;
  return { g, wps, i: 1, x: 0, z: wps[0].z, yaw: Math.PI / 2, speed: 0, bellT: 0, driver };
})();
export function updateBus(dt) {
  const B = BUS,
    t = B.wps[B.i];
  const dx = t.x - B.x,
    dz = t.z - B.z;
  if (Math.hypot(dx, dz) < 3.4) B.i = (B.i + 1) % 4;
  const want = Math.atan2(dx, dz);
  B.yaw = dampAng(B.yaw, want, 2.0, dt);
  const fx = Math.sin(B.yaw),
    fz = Math.cos(B.yaw);
  let stop = false,
    pl = false;
  const chk = (x, z) => {
    const rx = x - B.x,
      rz = z - B.z,
      a = rx * fx + rz * fz,
      s = Math.abs(rx * fz - rz * fx);
    return a > 1.4 && a < 6.8 && s < 1.35;
  };
  if (!P.active && !late.TOUR.lock && chk(player.x, player.z)) {
    stop = true;
    pl = true;
  }
  for (const n of NPCS)
    if (n.role === 'walk' && chk(n.c.x, n.c.z)) {
      stop = true;
      break;
    }
  const turning = Math.abs(angWrap(want - B.yaw)) > 0.25;
  B.speed = damp(B.speed, stop ? 0 : turning ? 2.6 : 6.2, stop ? 5 : 1.3, dt);
  B.x += fx * B.speed * dt;
  B.z += fz * B.speed * dt;
  B.g.position.set(B.x, pavement(B.x, B.z), B.z);
  B.driver.lift = 0.72 + B.g.position.y;
  B.g.rotation.y = B.yaw;
  const d = B.driver,
    c = Math.cos(B.yaw),
    s = Math.sin(B.yaw);
  d.x = B.x - 0.5 * c + 1.72 * s;
  d.z = B.z + 0.5 * s + 1.72 * c;
  d.yaw = B.yaw;
  B.bellT -= dt;
  if (pl && B.bellT <= 0 && B.speed < 1) {
    B.bellT = 6;
    late.busBell();
    d.waveT = 1.6;
    d.happyT = 1.8;
  }
}
