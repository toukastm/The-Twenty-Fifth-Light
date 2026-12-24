import * as THREE from 'three';
import { live } from '../core/live.js';
import { Batch, R } from '../core/kit.js';
import { BND, MAP, TCFG } from '../core/collision.js';
import { GlowPoints } from '../core/glow-points.js';

/* ---- p2_world.js ---- */
/* ===== Christmas Town · world: map layout, sky, ground, roads, market square, lamps, forest ===== */
export const scene = new THREE.Scene();
export const FOG_COL = new THREE.Color(0x4a4a7a);
scene.fog = new THREE.FogExp2(FOG_COL, TCFG.fogDensity);
export const BULBS = new GlowPoints(); // twinkling bulbs + halos (one draw call)
export const STATIC = new Batch(); // outdoor scenery (one draw call)
export const SMOKE_SRC = []; // chimney tops
live.soundSpots = []; // {kind, x, y, z}: things built into the town that can be heard (audio/ambience.js reads it)
live.wind = null; // 0…1 while something directs the weather; otherwise the wind the trees bend to
export const LIGHT_COLS = [0xff4d4d, 0xffd24d, 0x4dff88, 0x4db8ff, 0xff7de9, 0xfff3d6];

/* ================= the map (1 unit = 1 m) =================
   Market Square at the centre, Cathedral Plaza and the cathedral plot to the north (-z),
   houses along every street, four parks, a forest belt outside the bounds.            */
const RD = (name, ax, c, a0, a1, w) => MAP.roads.push({ name, ax, c, a0, a1, w });
RD('Market Avenue', 'z', 0, -40, 124, 10); // south gate -> Market Square -> Cathedral Plaza
RD('King Street', 'x', 0, -124, 124, 10); // west gate -> Market Square -> east
RD('West Ring', 'z', -64, -150, 124, 8);
RD('East Ring', 'z', 64, -150, 124, 8);
RD('South Lane', 'x', 62, -124, 124, 8);
RD('Plaza Street', 'x', -40, -124, 124, 8);
RD('North Lane West', 'x', -103, -124, -64, 8);
RD('North Lane East', 'x', -103, 64, 124, 8);
RD('Cathedral Lane', 'x', -150, -64, 64, 8);
const roadRect = r =>
  r.ax === 'z'
    ? { x0: r.c - r.w / 2, x1: r.c + r.w / 2, z0: r.a0 - r.w / 2, z1: r.a1 + r.w / 2 }
    : { x0: r.a0 - r.w / 2, x1: r.a1 + r.w / 2, z0: r.c - r.w / 2, z1: r.c + r.w / 2 };
export const ROAD_RECTS = MAP.roads.map(roadRect);
const rectHit = (a, b, m) => {
  m = m || 0;
  return a.x0 - m < b.x1 && a.x1 + m > b.x0 && a.z0 - m < b.z1 && a.z1 + m > b.z0;
};
export const onRoad = (x, z, m) =>
  ROAD_RECTS.some(r => x > r.x0 - (m || 0) && x < r.x1 + (m || 0) && z > r.z0 - (m || 0) && z < r.z1 + (m || 0));
{
  const PZ = MAP.plots.cathedralPlaza,
    C = MAP.plots.cathedral;
  MAP.plots.cathedral.rect = { x0: C.x - C.w / 2, x1: C.x + C.w / 2, z0: C.z - C.d / 2, z1: C.z + C.d / 2 };
  const park = (name, x, z, hw, hd) =>
    MAP.parks.push({ name, x, z, rect: { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd } });
  park('Skating Pond', 32, 31, 12, 11);
  park('Snowman Garden', -32, 31, 12, 11);
  park('Gazebo Garden', -32, 93, 12, 11);
  park('Gift Grove', 32, 93, 12, 11);
  MAP.gates.push(
    { name: 'South Gate', x: 0, z: 122, face: 0, zh: '圣诞小镇', en: 'Christmas Town' },
    { name: 'West Gate', x: -122, z: 0, face: -Math.PI / 2, zh: '圣诞快乐', en: 'Merry Christmas' }
  );
  MAP.reserved = [
    PZ,
    { x0: C.x - C.w / 2 - 9, x1: C.x + C.w / 2 + 9, z0: C.z - C.d / 2 - 2, z1: C.z + C.d / 2 + 4 },
    ...MAP.parks.map(p => p.rect),
    ...MAP.gates.map(g => ({ x0: g.x - 9, x1: g.x + 9, z0: g.z - 9, z1: g.z + 9 }))
  ];
}
export const dims = [
  [9.82, 5.23, 6.2, 5.42],
  [7.88, 5.3, 7.45, 7.65],
  [8.34, 5.5, 7.99, 8.15],
  [12.64, 4.84, 5.47, 4.58],
  [7.88, 5.3, 7.45, 7.65]
];
const occupied = [];
for (const r of MAP.roads) {
  for (const sd of [-1, 1])
    for (let a = r.a0 + 9; a <= r.a1 - 8; a += 13.85) {
      const v = (MAP.lots.length * 3 + Math.floor(R(0, 4))) % 5;
      const [W, back, front, stoop] = dims[v],
        D = back + front;
      const vert = r.ax === 'z',
        setback = 2.56 + stoop + R(0.02, 0.22),
        off = r.w / 2 + setback;
      const ry = vert ? (-sd * Math.PI) / 2 : sd < 0 ? 0 : Math.PI;
      const x = vert ? r.c + sd * off : a + R(-0.32, 0.32),
        z = vert ? a + R(-0.32, 0.32) : r.c + sd * off;
      const mid = (front - back) * 0.5,
        cx = x + Math.sin(ry) * mid,
        cz = z + Math.cos(ry) * mid;
      const dx = (vert ? D : W) / 2,
        dz = (vert ? W : D) / 2,
        rect = { x0: cx - dx, x1: cx + dx, z0: cz - dz, z1: cz + dz };
      if (rect.x0 < BND.x0 + 1 || rect.x1 > BND.x1 - 1 || rect.z0 < BND.z0 + 1 || rect.z1 > BND.z1 - 1) continue;
      if (
        ROAD_RECTS.some(q => q !== ROAD_RECTS[MAP.roads.indexOf(r)] && rectHit(rect, q, 2.7)) ||
        MAP.reserved.some(q => rectHit(rect, q, 0.8))
      )
        continue;
      if (
        Math.hypot(Math.max(Math.abs(cx) - dx, 0), Math.max(Math.abs(cz) - dz, 0)) < 25.3 ||
        occupied.some(q => rectHit(rect, q, 1.05))
      )
        continue;
      occupied.push(rect);
      MAP.lots.push({ x, z, ry, W, D, v, rect, road: r.name, dist: Math.hypot(x, z), setback });
    }
}
