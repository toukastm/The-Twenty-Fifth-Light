import { TAU } from '../core/kit.js';
import { BND, MAP, colCircle } from '../core/collision.js';
import { CULL } from '../core/culling.js';
import { BULBS, ROAD_RECTS, scene } from './map.js';
import { A, Vec, addSource, stage } from '../engine/lighting.js';
import { pavement } from './streets.js';
import { freezeBranch } from './forest.js';
import { copyBranch, hLocal } from './scenery.js';
import { burn, glow, place } from './dressing/field.js';
import { STREET_BULBS } from '../assets/props/market.js';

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

/* ---------- strings of bulbs over the avenue and King Street, each between two masts at the kerb ---------- */
{
  let bend = 0;
  const across = (x, z, ry) => {
    const c = Math.cos(ry),
      n = Math.sin(ry);
    for (const s of [-1, 1]) place('street-mast', x + c * 6.15 * s, z - n * 6.15 * s, ry);
    place('street-bulbs', x, z, ry, { y: 0, shade: false });
    for (const [bx, by, bz] of STREET_BULBS) {
      bend = (bend + 0.618) % 1;
      glow(x + bx * c + bz * n, by, z - bx * n + bz * c, 0.42, bend < 0.12 ? 0xff7a4a : 0xffc068, bend > 0.4);
    }
  };
  /* clear of the crossings, of the lamps and of every door */
  for (const z of [26.5, 48.5, 71, 82.5, 93, 103.5]) across(0, z, 0);
  for (const x of [-104.5, -93, -79.5, -55.5, -44, -28, 28.5, 41, 55, 74.5, 86, 97.5]) across(x, 0, Math.PI / 2);
  burn(399);
}

/* ---------- the two town gates ---------- */
for (const g of MAP.gates) {
  place(g.face ? 'gate-west' : 'gate-south', g.x, g.z, g.face);
  burn(25);
  const c = Math.cos(g.face),
    n = Math.sin(g.face);
  for (const s of [-1, 1]) addSource(new Vec(g.x + c * 6.1 * s, 2, g.z - n * 6.1 * s), 0xffb46c, 15, 12, 1.5);
}

/* ---------- split-rail fence along the bounds, with gaps where the roads leave town ---------- */
{
  const F = 1.8,
    x0 = BND.x0 - F,
    x1 = BND.x1 + F,
    z0 = BND.z0 - F,
    z1 = BND.z1 + F,
    gaps = [];
  for (const r of MAP.roads) {
    if (r.ax === 'z') {
      if (r.a1 > BND.z1 - 8) gaps.push(['s', r.c]);
      if (r.a0 < BND.z0 + 12) gaps.push(['n', r.c]);
    } else {
      if (r.a0 < BND.x0 + 8) gaps.push(['w', r.c]);
      if (r.a1 > BND.x1 - 8) gaps.push(['e', r.c]);
    }
  }
  const gap = (side, t) => gaps.some(g => g[0] === side && Math.abs(g[1] - t) < 7),
    post = (x, z, ry) => place('rail-fence', x, z, ry, { y: 0, shade: false });
  for (let x = x0; x < x1; x += 2.5) {
    if (!gap('s', x)) post(x, z1, 0);
    if (!gap('n', x)) post(x, z0, 0);
  }
  for (let z = z0; z < z1; z += 2.5) {
    if (!gap('w', z)) post(x0, z, -Math.PI / 2);
    if (!gap('e', z)) post(x1, z, -Math.PI / 2);
  }
}
