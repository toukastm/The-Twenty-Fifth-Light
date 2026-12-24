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
import { pine } from './scenery.js';
import { burn, glow, place } from './dressing/field.js';
import { POND_SPAN } from '../assets/props/landmarks.js';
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
/* clipped yew round a park with a gate in the middle of each side: stone piers, lanterns, a trodden path to the middle */
function parkEdge(p, inner) {
  const { x0, x1, z0, z1 } = p.rect;
  let v = 0;
  for (const [ax, az, bx, bz] of [
    [x0, z0, x1, z0],
    [x0, z1, x1, z1],
    [x0, z0, x0, z1],
    [x1, z0, x1, z1]
  ]) {
    const L = Math.hypot(bx - ax, bz - az),
      along = ax === bx,
      ry = along ? Math.PI / 2 : 0,
      at = t => [lerp(ax, bx, t), lerp(az, bz, t)],
      gate = 2.1 / L,
      n = Math.round((L * (0.5 - gate) - 0.5) / 1.78);
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const t = 0.5 + s * (gate + 0.55 / L + ((i + 0.5) * (0.5 - gate - 0.4 / L)) / n),
          [x, z] = at(t);
        place('hedge-' + (1 + (v++ % 3)), x, z, ry + (v % 2 ? Math.PI : 0), { y: 0, solid: false });
      }
      const [px, pz] = at(0.5 + s * gate);
      place('hedge-post', px, pz, ry, { y: 0 });
      const [ex, ez] = at(0.5 + s * 0.5),
        [gx, gz] = at(0.5 + s * (gate + 0.3 / L)),
        h = 0.42;
      if (along) colBox(ax - h, Math.min(ez, gz), ax + h, Math.max(ez, gz));
      else colBox(Math.min(ex, gx), az - h, Math.max(ex, gx), az + h);
    }
    /* the shared generator once filled these hedges */
    for (let i = 0, m = Math.round(L / 1.4); i <= m; i++) if (Math.abs(i / m - 0.5) >= 0.13) burn(1);
    const [mx, mz] = at(0.5);
    path(mx, mz, p.x, p.z, inner);
  }
  for (const [x, z] of [
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1]
  ])
    place('hedge-post', x, z, 0, { y: 0 });
}
/* worn setts under thin snow, from a gate towards the middle, stopping short of what stands there; low banks beside it */
const pathGeo = [];
function path(ax, az, bx, bz, inner) {
  const L = Math.hypot(bx - ax, bz - az) - inner,
    dx = (bx - ax) / (L + inner),
    dz = (bz - az) / (L + inner),
    n = Math.max(1, Math.round(L / 1.5)),
    ry = Math.atan2(dx, dz);
  pathGeo.push([ax - dx * 0.5, az - dz * 0.5, dx, dz, L + 0.5]);
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      const d = 1.1 + (i + 0.5) * ((L - 1.2) / n);
      place('path-bank', ax + dx * d - dz * 1.22 * s, az + dz * d + dx * 1.22 * s, ry + (s < 0 ? Math.PI : 0), {
        y: 0,
        shade: false
      });
    }
}
function pathMesh() {
  const P = [],
    U = [],
    A_ = [],
    N = [];
  for (const [x, z, dx, dz, L] of pathGeo) {
    const n = Math.max(2, Math.round(L)),
      w = 1.12;
    for (let i = 0; i < n; i++)
      for (const [t, s] of [
        [i, -1],
        [i, 1],
        [i + 1, 1],
        [i, -1],
        [i + 1, 1],
        [i + 1, -1]
      ]) {
        const d = (t / n) * L,
          px = x + dx * d + dz * w * s,
          pz = z + dz * d - dx * w * s;
        P.push(px, 0.022, pz);
        N.push(0, 1, 0);
        U.push(px / 1.6, pz / 1.6);
        A_.push(s * 0.92, d);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aRoad', new THREE.Float32BufferAttribute(A_, 2));
  const m = new THREE.Mesh(g, A.utils.materialLibrary.setts.mat);
  m.name = 'park paths';
  m.receiveShadow = true;
  scene.add(m);
  freezeBranch(m);
}
{
  const b = STATIC;
  for (const [p, inner] of [
    [PK.pond, 8.6],
    [PK.snow, 4.4],
    [PK.gaz, 3.9],
    [PK.grove, 4.2]
  ])
    parkEdge(p, inner);
  pathMesh();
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
    place('pond-post', x, z, a, { y: 0 });
    const a2 = ((i + 1) / 10) * TAU;
    const x2 = POND.x + Math.cos(a2) * (POND.r + 1.2),
      z2 = POND.z + Math.sin(a2) * (POND.r + 1.2);
    /* a gap in the ring faces each gate, so that skaters can step on */
    if (i % 5 !== 2) {
      const L = Math.hypot(x2 - x, z2 - z),
        ry = Math.atan2(-(z2 - z), x2 - x);
      place('pond-bulbs', (x + x2) / 2, (z + z2) / 2, ry, { y: 0, shade: false, s: L / POND_SPAN });
      for (let k = 0; k < 7; k++) {
        const u = (k + 0.5) / 7;
        glow(
          lerp(x, x2, u),
          1.4 - 0.34 * 4 * u * (1 - u) * 0.9,
          lerp(z, z2, u),
          0.34,
          k % 3 ? 0xffc068 : 0xff7a4a,
          k % 2 > 0
        );
      }
    }
    burn(7);
  }
  for (const s of [-1, 1]) place('park-bench', POND.x + s * 3.1, POND.z + 9.5, Math.PI);
  place('skates', POND.x + 2.4, POND.z + 9.26, 0, { y: 0.72, solid: false });
  for (const [dx, dz, s] of [
    [-9, -8, 1.0],
    [9, -8, 1.1],
    [9, 8, 1.0]
  ]) {
    pine(POND.x + dx, POND.z + dz, s, true);
    colCircle(POND.x + dx, POND.z + dz, 0.7 * s, 'pine');
  }
  /* the snow family; the child is still working on the smallest */
  const S = PK.snow;
  place('snow-father', S.x - 2, S.z - 1, 0.4, { y: 0 });
  place('snow-mother', S.x + 0.4, S.z + 0.2, 0.2, { y: 0 });
  place('snow-child', S.x + 2.2, S.z - 0.8, -0.2, { y: 0 });
  place('snowballs', S.x + 3.4, S.z + 1.2, 0, { y: 0 });
  place('shovel-stuck', S.x + 3.0, S.z + 0.5, 0.8, { y: 0 });
  place('sledge', S.x + 0.6, S.z + 4.4, 0.6, { y: 0 });
  place('heap-3', S.x - 1.9, S.z + 3.3, 1, { y: 0 });
  for (const s of [-1, 1]) place('park-bench', S.x + s * 5.4, S.z - 4.6, 0, { y: 0 });
  for (const [dx, dz, s] of [
    [-8, -7, 1.3],
    [8, -7, 1.0],
    [-8, 7, 1.1],
    [8, 7, 0.9]
  ]) {
    pine(S.x + dx, S.z + dz, s, rand() < 0.6);
    colCircle(S.x + dx, S.z + dz, 0.7 * s, 'pine');
  }
  /* gazebo */
  const gx = GAZEBO.x,
    gz = GAZEBO.z;
  place('gazebo', gx, gz, 0, { y: 0 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * TAU) / 8;
    colCircle(gx + Math.sin(a) * 3.2, gz + Math.cos(a) * 3.2, 0.2, 'post');
    /* railings close the four corner sides */
    if (i % 2 === 0)
      for (const u of [0.22, 0.41, 0.59, 0.78]) {
        const m = a + Math.PI / 8,
          t = (u - 0.5) * 2 * 3.2 * Math.sin(Math.PI / 8),
          r = 3.2 * Math.cos(Math.PI / 8);
        colCircle(gx + Math.sin(m) * r + Math.cos(m) * t, gz + Math.cos(m) * r - Math.sin(m) * t, 0.2, 'rail');
      }
    for (const u of [0.12, 0.3, 0.5, 0.7, 0.88]) {
      const c = a + (u * TAU) / 8,
        r = (3.3 * Math.cos(Math.PI / 8)) / Math.cos((u - 0.5) * (Math.PI / 4));
      glow(gx + Math.sin(c) * r, 2.42 - 0.14 * Math.sin(u * TAU) ** 2, gz + Math.cos(c) * r, 0.3, 0xffc068, i % 2 > 0);
    }
  }
  burn(48);
  glow(gx, 5.75, gz, 1.3, 0xffd98a);
  glow(gx, 2.3, gz, 2.4, 0xffa552);
  colBox(gx - 1.75, gz - 0.8, gx - 1.05, gz + 1.2, 'bench');
  for (const [dx, dz, s] of [
    [-8, -7, 1.2],
    [8, -7, 1.1],
    [-8, 7, 1.0],
    [8, 7, 1.2]
  ]) {
    pine(gx + dx, gz + dz, s, true);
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
    pine(V.x + dx, V.z + dz, s, true);
    colCircle(V.x + dx, V.z + dz, 0.7 * s, 'pine');
  }
  const giftForest = new A.utils.Kit();
  for (const [dx, dz, s] of [
    [-3, 1, 1.1],
    [3, 1, 0.9],
    [0.3, 2.6, 0.7]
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
  for (const s of [-1, 1]) place('park-bench', V.x + s * 3.2, V.z - 9.2, 0, { y: 0 });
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
chunkedMesh(STATIC, MAT, 48, TCFG.cull.scenery, STATIC_ROOT, { cast: false, receive: true });
const BULB_PTS = BULBS.build();
scene.add(BULB_PTS);
