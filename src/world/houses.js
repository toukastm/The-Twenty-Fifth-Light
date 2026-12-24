import * as THREE from 'three';
import './christmas-tree.js'; // evaluation order: the loader awaits that module first
import { clamp } from '../core/kit.js';
import { MAP } from '../core/collision.js';
import { SMOKE_SRC, dims, scene } from './map.js';
import { A, Vec, cacheLights, stage } from '../engine/lighting.js';
import { DU, dom } from './landmark.js';
import { streetRoot } from './streets.js';
import { freezeBranch } from './forest.js';
import { copyBranch, hWorld, signTex } from './scenery.js';

export const HOUSES = [];
const SPECIAL = [
  { type: 'bakery', zh: '面包房', en: 'Bakery' },
  { type: 'books', zh: '旧书店', en: 'Bookshop' },
  { type: 'tea', zh: '听雪茶馆', en: 'Snow-Listening Teahouse' },
  { type: 'music', zh: '音乐教室', en: 'Music Room' },
  { type: 'toys', zh: '玩具铺', en: 'Toy Shop' },
  { type: 'post', zh: '邮局', en: 'Post Office' },
  { type: 'flowers', zh: '花店', en: 'Flower Shop' },
  { type: 'cocoa', zh: '可可小馆', en: 'Cocoa Café' }
];

function houseWorldPerches(h, local) {
  h.perches = local.map((q, i) => {
    const w = hWorld(h, q.p.x, q.p.y, q.p.z);
    return { id: h.idx + ':' + i, house: h, p: w, yaw: q.yaw + h.ry, slope: q.slope || 0, taken: null };
  });
}
// Branches share original buffers, PBR materials, and instance colours. The door hinges,
// cut surfaces, stair controller, emitters, and roof of each address are independent.

export const archetypes = [],
  PERCHES = [],
  HOUSE_ROOT = new THREE.Group();
HOUSE_ROOT.name = 'Townhouses';
scene.add(HOUSE_ROOT);
const blockGrid = new Map(),
  cellKey = (x, z) => Math.floor(x / 12) * 1000 + Math.floor(z / 12);
function indexBlock(h) {
  const r = h.lot.rect;
  for (let x = Math.floor((r.x0 - 3) / 12); x <= Math.floor((r.x1 + 3) / 12); x++)
    for (let z = Math.floor((r.z0 - 3) / 12); z <= Math.floor((r.z1 + 3) / 12); z++) {
      let k = x * 1000 + z;
      if (!blockGrid.has(k)) blockGrid.set(k, []);
      blockGrid.get(k).push(h);
    }
}
export const cathedral = {
  x: 0,
  z: dom.position.z,
  ry: 0,
  asset: dom,
  node: dom,
  nav: null,
  lot: { rect: MAP.plots.cathedral.rect },
  doorK: 0,
  zhName: '科隆大教堂',
  enName: 'Cologne Cathedral',
  isDom: true
};
const bootNav = g => A.createNavigator(g, { radius: 0.218, height: 1.62, step: 0.42 });
// Stone choir risers leave the centre aisle and the way to the transept clear.
for (const s of [-1, 1]) {
  DU.wallColliders.push({
    floor: 0,
    tag: 'choristers',
    box: A.utils.box3(s < 0 ? -3.25 : 0.74, s < 0 ? -0.74 : 3.25, 0.9, 3.04, 0.24, 2.25)
  });
}
DU.tour[0] = [0.72, 0, 33.1];
DU.tour.splice(3, 4, [0.24, 0.9, 18], [0, 0.9, 6], [0, 0.9, 2.95], [0, 0.9, 6]);
cathedral.nav = bootNav(dom);
indexBlock(cathedral);
export const stairNames = ['木桁架山墙屋', '阶梯山墙屋', '钟形山墙屋', '转角商人宅', '五层运河屋'];
for (const [i, fn] of [A.createFachwerkGable, A.createStepGable, A.createBellGable, A.createCornerOriel].entries()) {
  await stage(52 + i * 2, stairNames[i] + ' · ' + (i + 1) + ' / 4');
  archetypes.push(fn());
}
// Insert an exact 3.40 m band cut through the Dutch salon, including a second two-turn
// newel flight. Window jambs, floor cutouts, roof and hoist all rise by the same amount.
function extraBand(template) {
  const u = template.userData,
    delta = 3.4;
  const up = p => ({ ...p, y: p.y + delta }),
    box = b => ({ min: up(b.min), max: up(b.max) });
  const shifted = e => {
    const a = { ...e };
    if (a.floor != null) a.floor++;
    if (a.box) a.box = box(a.box);
    if (a.y != null) a.y += delta;
    if (a.position) a.position = up(a.position);
    if (a.start) {
      a.start = up(a.start);
      a.end = up(a.end);
      a.floorFrom++;
      a.floorTo++;
      a.id = 'high-' + a.id;
    }
    if (a.spiral) a.spiral = { ...a.spiral, y0: a.spiral.y0 + delta, y1: a.spiral.y1 + delta };
    return a;
  };
  const extend = (list, field = 'floor') => [
    ...list.filter(q => q[field] <= 1),
    ...list.filter(q => q[field] >= 1).map(shifted)
  ];
  const tour = u.tour,
    high = ([x, y, z]) => [x, y + delta, z];
  return {
    ...u,
    wallColliders: extend(u.wallColliders),
    walkableSurfaces: extend(u.walkableSurfaces),
    stairRamps: extend(u.stairRamps, 'floorFrom'),
    lightAnchors: extend(u.lightAnchors),
    floorBounds: [...u.floorBounds.slice(0, 2), ...u.floorBounds.slice(1).map(box)],
    floorLevels: [0.78, 4.5, 7.9, 11.3, 13.8],
    floorNames: ['Voorhuis & hearth', 'Salon & bedstee', 'Winter parlour', 'Sleeping loft', 'Cargo loft'],
    tour: [...tour.slice(0, 67), ...tour.slice(34).map(high)],
    height: u.height + delta,
    title: 'Five-storey canal house'
  };
}
const highPlan = extraBand(archetypes[1]);
archetypes[2].userData.tour.splice(10, 1, [1.32, 4.5, 2.66], [2.205, 4.5, 2.72]);
const shelves = [];
function ledge(v) {
  const { Kit, placeAt, chamferBox, pillow } = A.utils;
  const k = new Kit(),
    [x, y, z] = [
      [2.26, 3.19, 4.96],
      [1.53, 4.49, 5.15],
      [-1.5, 4.42, 5.35],
      [-2.25, 3.28, 3.81]
    ][v];
  k.add('timber', chamferBox(1.52, 0.125, 0.94, 0.025), { m: placeAt(x, y, z + 0.26) });
  k.add('trim', chamferBox(1.59, 0.079, 0.98, 0.02), { m: placeAt(x, y + 0.09, z + 0.26) });
  for (const s of [-1, 1]) {
    k.add('timber', chamferBox(0.105, 0.13, 0.89, 0.02), {
      m: placeAt(x + s * 0.49, y - 0.27, z + 0.14, { rx: -0.635 })
    });
    k.add('snow', pillow(0.33, 0.76, 0.105), { m: placeAt(x + s * 0.65, y + 0.13, z + 0.32) });
  }
  k.add('snow', pillow(1.46, 0.13, 0.078), { m: placeAt(x, y + 0.13, z + 0.72) });
  return { mesh: k.toGroup('Snowy window seat'), p: new Vec(x, y + 0.142, z + 0.36), yaw: 0, slope: 0 };
}
for (let i = 0; i < 4; i++) shelves.push(ledge(i));
function address(v) {
  const t = archetypes[v === 4 ? 1 : v],
    u = t.userData,
    d = v === 4 ? highPlan : u,
    g = new THREE.Group();
  g.name = v === 4 ? 'tall-step-gable' : t.name;
  const plan = v === 4 ? [0, 1, 1, 2, 3] : u.floorGroups.map((_, i) => i);
  const lift = (m, i) => {
    const q = copyBranch(m);
    if (v === 4 && i >= 2) q.position.y += 3.4;
    return q;
  };
  const shell = plan.map((j, i) => lift(u.floorGroups[j].children[0], i));
  const rooms = plan.map((j, i) => lift(u.interiorGroup.getObjectByName('rooms' + j), i));
  const roof = lift(u.roofGroup, 9),
    door = copyBranch(u.parts.door),
    li = copyBranch(u.interiorLight),
    la = copyBranch(u.lanternLight);
  const v0 = v === 4 ? 1 : v,
    per = shelves[v0];
  shell[1].add(copyBranch(per.mesh));
  const chair = { p: per.p.clone(), yaw: 0, slope: 0 };
  const anchors = { smoke: u.anchors.smoke.map(a => roof.getObjectByName(a.name)) };
  for (const k of ['entrance', 'interior', 'hoist'])
    if (u.anchors[k]) {
      const q = lift(u.anchors[k], k === 'hoist' ? 9 : 0);
      anchors[k] = q;
      g.add(q);
    }
  const state = { door: 0, roof: 0 },
    pivot = roof.position.clone();
  g.userData = {
    type: 'house',
    title: d.title,
    height: d.height,
    footprint: d.footprint,
    footprintOffset: d.footprintOffset,
    forward: '+Z',
    lightAnchors: d.lightAnchors,
    eavePerches: [chair],
    setDoorOpen(t) {
      state.door = clamp(t, 0, 1);
      door.rotation.y = 1.5 * state.door;
    },
    setRoofOpen(t) {
      state.roof = clamp(t, 0, 1);
      roof.position.y = pivot.y + 0.5 * A.utils.smooth(0, 0.35, state.roof);
      roof.rotation[v === 3 ? 'x' : 'z'] = (v === 3 ? -1 : 1) * 1.15 * A.utils.smooth(0.2, 1, state.roof);
    },
    setInteriorLight(v) {
      li.intensity = v * (li.userData.i || 16);
    }
  };
  const parts = A.utils.attachNav(g, {
    shell,
    rooms,
    roofGroup: roof,
    levels: d.floorLevels,
    names: d.floorNames,
    nav: d,
    bounds: d.floorBounds,
    entrances: d.entrances
  });
  g.add(door, li, la);
  for (const [k, value] of Object.entries({
    anchors,
    parts: { ...parts, roofGroup: roof, door },
    state,
    interiorLight: li,
    lanternLight: la
  }))
    Object.defineProperty(g.userData, k, { value, configurable: true });
  g.userData.setActiveFloor(-1);
  g.userData.interiorGroup.visible = false;
  return g;
}
const sortedLots = MAP.lots.slice().sort((a, b) => a.dist - b.dist);
const paths = new A.utils.Kit();
const roomsByType = new Map();
function standingSpots(g) {
  if (roomsByType.has(g.name)) return roomsByType.get(g.name);
  const u = g.userData,
    f = u.floorLevels[0],
    can = [];
  const ws = u.wallColliders.filter(w => w.box.max.y > f + 0.21 && w.box.min.y < f + 1.67),
    rs = u.stairRamps.filter(r => r.floorFrom === 0);
  for (let x = -4.8; x < 4.9; x += 0.22)
    for (let z = -3.9; z < 4; z += 0.22) {
      const inRect = (b, e) => x >= b.min.x - e && x <= b.max.x + e && z >= b.min.z - e && z <= b.max.z + e;
      if (
        !u.walkableSurfaces.some(s => s.floor === 0 && s.y === f && inRect(s.box, -0.32)) ||
        ws.some(w => inRect(w.box, 0.43))
      )
        continue;
      if (
        rs.some(
          r =>
            Math.hypot(x - r.start.x, z - r.start.z) < 1.12 ||
            (Math.abs(x - r.start.x) < 0.6 && z < r.start.z && z > r.end.z)
        )
      )
        continue;
      if (Math.hypot(x - u.entrances[0].position.x, z - u.entrances[0].position.z) < 2.05) continue;
      can.push({ x, z, y: f });
    }
  const points = [];
  for (let k = 0; k < 4; k++) {
    const score = p =>
      Math.min(2, ...points.map(q => Math.hypot(p.x - q.x, p.z - q.z))) -
      Math.abs(p.z - 1) * 0.31 -
      Math.abs(p.x) * 0.03;
    can.sort((a, b) => score(b) - score(a));
    points.push(can.shift() || points[0] || u.entrances[0].inside);
  }
  roomsByType.set(g.name, points);
  return points;
}
for (const [i, L] of sortedLots.entries()) {
  const v = L.v,
    asset = address(v),
    u = asset.userData;
  const h = {
    ...L,
    lot: L,
    idx: i,
    H: u.height,
    rh: 0,
    roof: [0x8c4350, 0x635276, 0x8c6258, 0x953735, 0x454e72][v],
    type: 'home',
    near: false,
    doorK: 0,
    asset,
    node: asset,
    inner: u.interiorGroup,
    roofM: u.roofGroup,
    assetId: asset.name
  };
  if (i < 8) {
    Object.assign(h, SPECIAL[i]);
    h.special = true;
  }
  h.style = v === 0 || v === 3 ? 'german' : 'dutch';
  L.house = h;
  HOUSES.push(h);
  asset.position.set(h.x, 0, h.z);
  asset.rotation.y = h.ry;
  HOUSE_ROOT.add(asset);
  asset.updateMatrixWorld(true);
  for (const floor of u.floorGroups) freezeBranch(floor);
  freezeBranch(u.interiorGroup);
  indexBlock(h);
  h.nav = bootNav(asset);
  cacheLights(asset, 'sconce', h);
  const e = u.entrances[0],
    q = e.position;
  h.doorPos = hWorld(h, q.x, q.y, q.z);
  h.spots = standingSpots(asset).map(p => hWorld(h, p.x, p.y, p.z));
  houseWorldPerches(h, u.eavePerches);
  PERCHES.push(...h.perches);
  const local = dims[v][3],
    gap = L.setback - 2.15 - local;
  const stepPos = hWorld(h, q.x, 0, local + gap * 0.5);
  paths.add('granite', A.utils.chamferBox(1.9, 0.23, gap + 0.25, 0.025), {
    m: A.utils.placeAt(stepPos.x, -0.016, stepPos.z, { ry: h.ry, rx: -Math.atan(0.18 / (gap + 0.25)) })
  });
  for (const a of u.anchors.smoke) {
    const p = a.getWorldPosition(new Vec());
    SMOKE_SRC.push({ x: p.x, y: p.y, z: p.z, house: h });
  }
  if (h.special) {
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.45, 0.055),
      new THREE.MeshStandardMaterial({ map: signTex(h.zh, h.en), emissive: 0x391c09, roughness: 0.68 })
    );
    plaque.material.map.colorSpace = THREE.SRGBColorSpace;
    plaque.position.set(q.x, q.y + e.height + 0.28, q.z + 0.27);
    u.floorGroups[0].add(plaque);
  }
  if (i % 12 === 0) await stage(60 + (6 * i) / sortedLots.length, '布置室内 · ' + (i + 1) + ' / ' + sortedLots.length);
}
streetRoot.add(paths.toGroup('Doorsteps'));
export const ALL_BUILDINGS = [...HOUSES, cathedral];
export function nearby(x, z) {
  return blockGrid.get(cellKey(x, z)) || [];
}
export function inRange(h, x, z, k) {
  const r = h.lot.rect;
  return x > r.x0 - k && x < r.x1 + k && z > r.z0 - k && z < r.z1 + k;
}
export function blockAt(x, z) {
  let m = null,
    best = 1e6;
  for (const h of nearby(x, z)) {
    if (!inRange(h, x, z, 1.25)) continue;
    const r = h.lot.rect,
      d = Math.hypot(x - clamp(x, r.x0, r.x1), z - clamp(z, r.z0, r.z1));
    if (d < best) {
      best = d;
      m = h;
    }
  }
  return m;
}
export function houseAt(x, z) {
  const h = blockAt(x, z);
  return h && !h.isDom && h.nav.floorAt(new Vec(x, h.asset.userData.floorLevels[0], z)) >= 0 ? h : null;
}
