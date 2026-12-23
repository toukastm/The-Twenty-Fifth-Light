import * as THREE from 'three';
import { late } from '../core/late.js';
import { live } from '../core/live.js';
import './houses.js'; // evaluation order: the loader awaits that module first
import { G, MAT, TAU, lerp, rand } from '../core/kit.js';
import { MAP, TCFG, colBox, colCircle } from '../core/collision.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { CULL, chunkedMesh } from '../core/culling.js';
import { BULBS, LIGHT_COLS, STATIC, scene } from './map.js';
import { A } from '../engine/lighting.js';
import { parkTrees, streetRoot } from './streets.js';
import { pondBank } from './terrain/relief.js';
import { freezeBranch, sectors } from './forest.js';
import { bench, festoon, pine, snowman } from './scenery.js';
import { PINE, warmGlow } from './christmas-tree.js';
import { GIFTS } from './gifts.js';

/* ---------- parks (the four park plots on the map) ---------- */
const parkAt = n => MAP.parks.find(p => p.name === n);
export const PK = {
  pond: parkAt('Skating Pond'),
  snow: parkAt('Snowman Garden'),
  gaz: parkAt('Gazebo Garden'),
  grove: parkAt('Gift Grove')
};
export const POND = { x: PK.pond.x, z: PK.pond.z, r: 7.2 };
export const GAZEBO = { x: PK.gaz.x, z: PK.gaz.z };
function parkEdge(p, b) {
  /* low snowy hedge round a park, open in the middle of each side */
  const { x0, x1, z0, z1 } = p.rect;
  for (const [ax, az, bx, bz] of [
    [x0, z0, x1, z0],
    [x0, z1, x1, z1],
    [x0, z0, x0, z1],
    [x1, z0, x1, z1]
  ]) {
    const L = Math.hypot(bx - ax, bz - az),
      n = Math.round(L / 1.4);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (Math.abs(t - 0.5) < 0.13) continue;
      const x = lerp(ax, bx, t),
        z = lerp(az, bz, t);
      b.add(G.sphL, x, 0.25, z, 0.85, 0.6, 0.85, 0x2f5a46, { ry: rand() });
      b.add(G.sphL, x, 0.62, z, 0.75, 0.28, 0.75, 0xf4f7ff);
    }
    const hz = 0.6;
    if (ax === bx) {
      colBox(ax - hz, az, ax + hz, lerp(az, bz, 0.37));
      colBox(ax - hz, lerp(az, bz, 0.63), ax + hz, bz);
    } else {
      colBox(ax, az - hz, lerp(ax, bx, 0.37), az + hz);
      colBox(lerp(ax, bx, 0.63), az - hz, bx, az + hz);
    }
  }
}
{
  const b = STATIC;
  for (const p of MAP.parks) parkEdge(p, b);
  /* skating pond */
  scene.add(
    A.createPondIce({
      radius: POND.r + 0.4,
      ring: {
        radius: POND.r + 1.2,
        height: 1.38,
        sag: 0.7,
        spans: 10,
        bulbs: 6,
        colours: LIGHT_COLS,
        on: GLOW_MAT.uniforms.uOn
      }
    }).userData.place(POND.x, 0.071, POND.z),
    A.createSnowRing({
      x: POND.x,
      z: POND.z,
      r0: 6.6,
      r1: 9.25,
      height: (x, z) => pondBank(Math.hypot(x - POND.x, z - POND.z), x, z)
    })
  );
  /* last summer's reeds stand frozen in at the two quiet ends */
  {
    const r = A.utils.rng(806);
    for (const [cx, cz, n] of [
      [POND.x - 5.9, POND.z - 4.4, 17],
      [POND.x + 5.2, POND.z - 5.3, 12]
    ])
      for (let i = 0; i < n; i++) {
        const x = cx + r(-1, 1) * r(0.2, 1),
          z = cz + r(-1, 1) * r(0.2, 1),
          h = r(0.7, 1.5),
          tilt = { rx: r(-0.13, 0.13), rz: r(-0.13, 0.13) };
        b.add(G.cylL, x, 0.05 + h / 2, z, 0.009, h, 0.009, 0x8d7a56, tilt);
        if (r() < 0.55) {
          const at = [x - Math.sin(tilt.rz) * h * 0.5, 0.05 + h, z + Math.sin(tilt.rx) * h * 0.5];
          b.add(G.cylL, at[0], at[1], at[2], 0.024, 0.2, 0.024, 0x3f2a1c, tilt);
          b.add(G.sphL, at[0], at[1] + 0.11, at[2], 0.03, 0.026, 0.03, 0xe6ecfa);
        }
      }
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU,
      x = POND.x + Math.cos(a) * (POND.r + 1.2),
      z = POND.z + Math.sin(a) * (POND.r + 1.2);
    b.add(G.cylL, x, 0.75, z, 0.07, 1.5, 0.07, 0x6b4528);
    b.add(G.sphL, x, 1.55, z, 0.1, 0.06, 0.1, 0xf4f7ff);
    colCircle(x, z, 0.15, 'post');
    const a2 = ((i + 1) / 10) * TAU;
    const x2 = POND.x + Math.cos(a2) * (POND.r + 1.2),
      z2 = POND.z + Math.sin(a2) * (POND.r + 1.2);
    festoon(x, z, x2, z2, 1.45, 6);
  }
  bench(b, POND.x, POND.z + 9.6, Math.PI);
  colBox(POND.x - 1, POND.z + 9.2, POND.x + 1, POND.z + 10, 'bench');
  for (const [dx, dz, s] of [
    [-9, -8, 1.0],
    [9, -8, 1.1],
    [9, 8, 1.0]
  ]) {
    pine(b, POND.x + dx, POND.z + dz, s, true);
    colCircle(POND.x + dx, POND.z + dz, 0.7 * s, 'pine');
  }
  /* snowman family and a sled */
  const S = PK.snow;
  snowman(b, S.x - 2, S.z - 1, 1.3, 0.4);
  snowman(b, S.x + 0.4, S.z + 0.2, 1.0, 0.2);
  snowman(b, S.x + 2.2, S.z - 0.8, 0.7, -0.2);
  for (const [x, z, r] of [
    [S.x - 2, S.z - 1, 0.9],
    [S.x + 0.4, S.z + 0.2, 0.7],
    [S.x + 2.2, S.z - 0.8, 0.5]
  ])
    colCircle(x, z, r, 'snowman');
  b.push(S.x, 0, S.z + 4, 0.6);
  b.add(G.box, 0, 0.32, 0, 0.8, 0.08, 1.5, 0xc8302c);
  for (const sx of [-0.35, 0.35]) {
    b.add(G.box, sx, 0.12, 0, 0.06, 0.06, 1.6, 0x2b2b33);
    b.add(G.box, sx, 0.2, -0.55, 0.06, 0.2, 0.06, 0x2b2b33);
    b.add(G.box, sx, 0.2, 0.55, 0.06, 0.2, 0.06, 0x2b2b33);
  }
  b.pop();
  for (const [dx, dz, s] of [
    [-8, -7, 1.3],
    [8, -7, 1.0],
    [-8, 7, 1.1],
    [8, 7, 0.9]
  ]) {
    pine(b, S.x + dx, S.z + dz, s, rand() < 0.6);
    colCircle(S.x + dx, S.z + dz, 0.7 * s, 'pine');
  }
  /* gazebo */
  const gx = GAZEBO.x,
    gz = GAZEBO.z;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const x = gx + Math.cos(a) * 3.2,
      z = gz + Math.sin(a) * 3.2;
    b.add(G.cylL, x, 1.4, z, 0.13, 2.8, 0.13, 0xf4f2f0);
    colCircle(x, z, 0.2, 'post');
    const a2 = ((i + 1) / 8) * TAU + Math.PI / 8;
    festoon(x, z, gx + Math.cos(a2) * 3.2, gz + Math.sin(a2) * 3.2, 2.75, 5);
  }
  b.add(G.cyl, gx, 0.1, gz, 3.6, 0.2, 3.6, 0xcfc9c0);
  b.add(G.coneL, gx, 3.6, gz, 4.1, 1.8, 4.1, 0xb8383b, { ry: Math.PI / 8 });
  b.add(G.coneL, gx, 3.95, gz, 3.3, 1.25, 3.3, 0xf4f7ff, { ry: Math.PI / 8 });
  b.add(G.sphL, gx, 4.75, gz, 0.2, 0.2, 0.2, 0xffd34d, { glow: 1 });
  BULBS.add(gx, 4.75, gz, 0xffd86b, 2.2, -1);
  bench(b, gx - 1.4, gz + 0.2, Math.PI / 2);
  colBox(gx - 1.75, gz - 0.8, gx - 1.05, gz + 1.2, 'bench');
  for (const [dx, dz, s] of [
    [-8, -7, 1.2],
    [8, -7, 1.1],
    [-8, 7, 1.0],
    [8, 7, 1.2]
  ]) {
    pine(b, gx + dx, gz + dz, s, true);
    colCircle(gx + dx, gz + dz, 0.7 * s, 'pine');
  }
  /* decorated pine grove with giant gifts */
  const V = PK.grove;
  for (const [dx, dz, s] of [
    [-6, -6, 1.4],
    [6, -6, 1.2],
    [0, 6, 1.6],
    [-6, 6, 1.0],
    [6, 6, 1.1],
    [0, -3, 0.9]
  ]) {
    pine(b, V.x + dx, V.z + dz, s, true);
    colCircle(V.x + dx, V.z + dz, 0.7 * s, 'pine');
  }
  const giftForest = new A.utils.Kit();
  for (const [dx, dz, s, c] of [
    [-3, 1, 1.1, 0xd23a3a],
    [3, 1, 0.9, 0x3c6ad2],
    [0.3, 2.6, 0.7, 0xf2c14e]
  ]) {
    const x = V.x + dx,
      z = V.z + dz;
    giftForest.at(A.utils.placeAt(x, 0, z), () =>
      A.parts.giftBox(giftForest, {
        w: s,
        h: s,
        d: s,
        cell: dx < 0 ? [0, 1] : dx === 3 ? [1, 1] : [1, 0],
        style: dx < 0 ? 'band' : dx === 3 ? 'lid' : 'round',
        bow: 0.86,
        tint: '#ffdda3'
      })
    );
    colCircle(x, z, s * 0.62, 'gift');
  }
  const presents = giftForest.toGroup('Gift Grove');
  scene.add(presents);
  CULL.add(presents, V.x, V.z, 6, 106);
  bench(b, V.x, V.z - 9.3, 0);
  colBox(V.x - 1, V.z - 9.7, V.x + 1, V.z - 8.9, 'bench');
  MAP.landmarks.push(
    { key: 'pond', name: 'Skating Pond', zh: '溜冰池', x: POND.x, z: POND.z },
    { key: 'gazebo', name: 'Gazebo', zh: '凉亭', x: gx, z: gz },
    { key: 'grove', name: 'Gift Grove', zh: '礼物林', x: V.x, z: V.z },
    { key: 'snowman', name: 'Snowman Garden', zh: '雪人园', x: S.x, z: S.z }
  );
}
export const parkConifers = A.createTreeRow(parkTrees);
sectors(parkConifers);
scene.add(parkConifers);
freezeBranch(parkConifers);
freezeBranch(streetRoot);
// Every parcel, including those modelled into the fir and the three in Gift Grove,
// has its own pick volume, snow palette, launch pattern, and musical cue.
function attachParcel(q) {
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(q.w * 1.06, q.h * 1.13, q.d * 1.06),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.set(q.x, q.y + q.h / 2, q.z);
  hit.rotation.y = q.a || 0;
  scene.add(hit);
  const i = GIFTS.length;
  hit.userData = { kind: 'gift', i };
  const gl = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: warmGlow,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.2
    })
  );
  gl.position.copy(hit.position);
  gl.position.y += q.h * 0.74;
  gl.scale.setScalar(0.39);
  scene.add(gl);
  const radius = 0.48 * Math.max(q.w, q.d);
  GIFTS.push({ i, hit, gl, x: q.x, z: q.z, h: q.h + q.y, radius, extra: true, open: 0, ph: rand() * TAU, y: q.y });
  if (q.y < 0.1 && !q.grove) colCircle(q.x, q.z, radius, 'parcel');
}
for (const q of PINE.userData.parcels) attachParcel({ ...q, y: q.y + PINE.position.y });
for (const [x, z, s] of [
  [-3, 1, 1.1],
  [3, 1, 0.9],
  [0.3, 2.6, 0.7]
])
  attachParcel({ x: PK.grove.x + x, z: PK.grove.z + z, w: s, d: s, h: s + 0.15, y: 0, grove: true });
let lastTouch = -1;
export function touchGift() {
  if (late.TOUR.phase !== 'idle' || !live.started || late.P.house || late.P.dom || late.player.y > 0.16) return;
  let near = -1,
    dist = Infinity;
  for (const g of GIFTS) {
    const d = Math.hypot(late.player.x - g.x, late.player.z - g.z) - (g.radius ?? 0.66);
    if (d < (g.y > 0.12 ? 0.52 : 0.47) && d < dist) {
      dist = d;
      near = g.i;
    }
  }
  if (near !== lastTouch) {
    lastTouch = near;
    if (near >= 0) late.openGift(near, true);
  }
}

/* build the static scenery + glow points */
export const STATIC_ROOT = new THREE.Group();
STATIC_ROOT.name = 'scenery';
scene.add(STATIC_ROOT);
const STATIC_CHUNKS = chunkedMesh(STATIC, MAT, 48, TCFG.cull.scenery, STATIC_ROOT, { cast: false, receive: true });
const STATIC_MESH = STATIC_ROOT;
const BULB_PTS = BULBS.build();
scene.add(BULB_PTS);
