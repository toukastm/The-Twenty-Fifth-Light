import * as THREE from 'three';
import { TAU, clamp, vec3 } from './geometry.js';
const { sqrt, abs, min, max, floor, ceil, round, atan2, hypot } = Math;

/* ---------- Navigation data and the reference controller ---------- */
export const point3 = (x, y, z) => ({
  x: round(x * 1000) / 1000,
  y: round(y * 1000) / 1000,
  z: round(z * 1000) / 1000
});
export const box3 = (x0, x1, y0, y1, z0, z1) => ({
  min: point3(min(x0, x1), min(y0, y1), min(z0, z1)),
  max: point3(max(x0, x1), max(y0, y1), max(z0, z1))
});

/** rectangle [x0,x1,z0,z1] minus holes → list of rectangles */
export function cutRects(rect, holes) {
  let L = [rect];
  for (const h of holes) {
    const o = [];
    for (const r of L) {
      const x0 = max(r[0], h[0]),
        x1 = min(r[1], h[1]),
        z0 = max(r[2], h[2]),
        z1 = min(r[3], h[3]);
      if (x0 >= x1 - 1e-6 || z0 >= z1 - 1e-6) {
        o.push(r);
        continue;
      }
      if (r[0] < x0) o.push([r[0], x0, r[2], r[3]]);
      if (x1 < r[1]) o.push([x1, r[1], r[2], r[3]]);
      if (r[2] < z0) o.push([x0, x1, r[2], z0]);
      if (z1 < r[3]) o.push([x0, x1, z1, r[3]]);
    }
    L = o;
  }
  return L.filter(r => r[1] - r[0] > 0.01 && r[3] - r[2] > 0.01);
}

export class Nav {
  constructor() {
    this.walkableSurfaces = [];
    this.stairRamps = [];
    this.wallColliders = [];
    this.doorTriggers = [];
    this.tour = [];
  }
  /** flat floor, optionally with rectangular holes */
  floor(floor, rect, y, tag = 'floor', holes = []) {
    for (const r of cutRects(rect, holes))
      this.walkableSurfaces.push({ floor, tag, y: point3(0, y, 0).y, box: box3(r[0], r[1], y - 0.06, y, r[2], r[3]) });
    return this;
  }
  /** inclined plane along the nosings. start/end are the centre-line points */
  ramp(floorFrom, floorTo, start, end, width, o = {}) {
    this.stairRamps.push({
      floorFrom,
      floorTo,
      type: o.type || 'straight',
      start: point3(...start),
      end: point3(...end),
      width: round(width * 1000) / 1000,
      ...(o.spiral ? { spiral: o.spiral } : {}),
      ...(o.id !== undefined ? { id: o.id } : {})
    });
    return this;
  }
  wall(floor, x0, x1, y0, y1, z0, z1, tag = 'wall') {
    this.wallColliders.push({ floor, tag, box: box3(x0, x1, y0, y1, z0, z1) });
    return this;
  }
  /** wall along one axis with gaps [from,to] left open. axis 'x': runs along x at z=c */
  line(floor, axis, c, a, b, y0, y1, t, gaps = [], tag = 'wall') {
    let p = min(a, b);
    const e = max(a, b);
    for (const [g0, g1] of gaps
      .slice()
      .sort((u, v) => u[0] - v[0])
      .concat([[e, e]])) {
      if (g0 > p + 0.02)
        axis === 'x'
          ? this.wall(floor, p, g0, y0, y1, c - t / 2, c + t / 2, tag)
          : this.wall(floor, c - t / 2, c + t / 2, y0, y1, p, g0, tag);
      p = max(p, g1);
    }
    return this;
  }
  trigger(floor, kind, x0, x1, y0, y1, z0, z1, o = {}) {
    this.doorTriggers.push({ floor, kind, box: box3(x0, x1, y0, y1, z0, z1), ...o });
    return this;
  }
}

/** Reference controller for the schema. Works on one building; positions are world-space Vector3 at the feet.
   const nav = createNavigator(house);
   nav.move(position, dx, dz)   → slides along walls, follows floors & stairs, returns the floor index (−1 outside)
   nav.ground(position)         → floor height under the feet, or null
   nav.floorAt(position)        → index for floorGroups; nav.door(position) → trigger or null */
export function createNavigator(building, { radius = 0.24, height = 1.7, step = 0.42 } = {}) {
  const D = building.userData,
    inv = new THREE.Matrix4(),
    L = vec3(),
    cell = 1.5,
    grid = new Map(),
    key = (i, j) => (i * 73856093) ^ (j * 19349663);
  for (const w of D.wallColliders)
    for (let i = floor((w.box.min.x - radius) / cell); i <= floor((w.box.max.x + radius) / cell); i++)
      for (let j = floor((w.box.min.z - radius) / cell); j <= floor((w.box.max.z + radius) / cell); j++) {
        const k = key(i, j);
        (grid.get(k) || grid.set(k, []).get(k)).push(w.box);
      }
  const rampY = (r, x, z) => {
    if (r.spiral) {
      // helical flight: several turns may stack above one point, take the one nearest the feet
      const s = r.spiral,
        dx = x - s.x,
        dz = z - s.z,
        d = hypot(dx, dz);
      if (d < s.r0 - 0.06 || d > s.r1 + 0.14) return null;
      const sg = Math.sign(s.a1 - s.a0),
        span = abs(s.a1 - s.a0),
        e = (((sg * (atan2(dx, dz) - s.a0)) % TAU) + TAU) % TAU;
      let best = null;
      for (let q = e - TAU; q <= span + 0.05; q += TAU) {
        if (q < -0.05) continue;
        const y = s.y0 + (s.y1 - s.y0) * clamp(q / span);
        if (best === null || abs(y - L.y) < abs(best - L.y)) best = y;
      }
      return best;
    }
    const ax = r.end.x - r.start.x,
      az = r.end.z - r.start.z,
      l2 = ax * ax + az * az,
      t = ((x - r.start.x) * ax + (z - r.start.z) * az) / l2,
      off = abs((x - r.start.x) * az - (z - r.start.z) * ax) / sqrt(l2);
    return t < 0 || t > 1 || off > r.width / 2 + 0.05 ? null : r.start.y + (r.end.y - r.start.y) * t;
  };
  const groundL = () => {
    let b = null;
    for (const s of D.walkableSurfaces) {
      const q = s.box;
      if (
        L.x >= q.min.x - 0.02 &&
        L.x <= q.max.x + 0.02 &&
        L.z >= q.min.z - 0.02 &&
        L.z <= q.max.z + 0.02 &&
        s.y <= L.y + step &&
        (b === null || s.y > b)
      )
        b = s.y;
    }
    for (const r of D.stairRamps) {
      const y = rampY(r, L.x, L.z);
      if (y !== null && y <= L.y + step && (b === null || y > b)) b = y;
    }
    return b;
  };
  const push = () => {
    for (let n = 0; n < 3; n++) {
      let hit = false;
      for (const b of grid.get(key(floor(L.x / cell), floor(L.z / cell))) || []) {
        if (L.y + height < b.min.y + 0.02 || L.y + step * 0.55 > b.max.y) continue;
        const cx = clamp(L.x, b.min.x, b.max.x),
          cz = clamp(L.z, b.min.z, b.max.z),
          dx = L.x - cx,
          dz = L.z - cz,
          d = hypot(dx, dz);
        if (d >= radius) continue;
        hit = true;
        if (d > 1e-5) {
          L.x = cx + (dx / d) * radius;
          L.z = cz + (dz / d) * radius;
        } else {
          const e = [L.x - b.min.x, b.max.x - L.x, L.z - b.min.z, b.max.z - L.z],
            i = e.indexOf(min(...e));
          if (i === 0) L.x = b.min.x - radius;
          if (i === 1) L.x = b.max.x + radius;
          if (i === 2) L.z = b.min.z - radius;
          if (i === 3) L.z = b.max.z + radius;
        }
      }
      if (!hit) break;
    }
  };
  const load = p => {
      building.updateWorldMatrix(true, false);
      L.copy(p).applyMatrix4(inv.copy(building.matrixWorld).invert());
    },
    store = p => p.copy(L.applyMatrix4(building.matrixWorld));
  const floorL = () => {
    let f = 0;
    D.floorLevels.forEach((y, i) => {
      if (L.y > y - 0.75) f = i;
    });
    return L.y > D.floorLevels[0] - 0.55 &&
      [].concat(D.floorBounds[f]).some(B => L.x > B.min.x && L.x < B.max.x && L.z > B.min.z && L.z < B.max.z)
      ? f
      : -1;
  };
  return {
    radius,
    height,
    move(p, dx, dz) {
      const e = building.matrixWorld.elements,
        sc = hypot(e[0], e[2]) || 1;
      const n = max(1, ceil(hypot(dx, dz) / sc / (radius * 0.5)));
      for (let i = 0; i < n; i++) {
        p.x += dx / n;
        p.z += dz / n;
        load(p);
        push();
        const g = groundL();
        if (g !== null) L.y = g;
        else if (floorL() < 0) L.y = max(0, L.y - 0.35);
        const f = floorL();
        store(p);
        this.floor = f;
      }
      return this.floor;
    },
    ground(p) {
      load(p);
      const g = groundL();
      if (g === null) return null;
      L.y = g;
      return L.applyMatrix4(building.matrixWorld).y;
    },
    floorAt(p) {
      load(p);
      return floorL();
    },
    door(p) {
      load(p);
      return (
        D.doorTriggers.find(
          t =>
            L.x > t.box.min.x &&
            L.x < t.box.max.x &&
            L.y > t.box.min.y - 0.5 &&
            L.y < t.box.max.y &&
            L.z > t.box.min.z &&
            L.z < t.box.max.z
        ) || null
      );
    }
  };
}

/** Attaches the whole interface to building.userData. shell/rooms = per-storey THREE.Groups */
export function attachNav(G, { shell, rooms, roofGroup, levels, names, nav, bounds, entrances }) {
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'interiorGroup';
  const floorGroups = shell.map((s, i) => {
    const g = new THREE.Group();
    g.name = 'floor' + i;
    g.add(s);
    G.add(g);
    const r = rooms[i];
    if (r) {
      r.name = 'rooms' + i;
      interiorGroup.add(r);
      let v = true;
      Object.defineProperty(g, 'visible', {
        configurable: true,
        enumerable: true,
        get: () => v,
        set: x => {
          v = x;
          r.visible = x;
        }
      });
    }
    return g;
  });
  G.add(interiorGroup, roofGroup);
  const refresh = () => {
    floorGroups.forEach((g, i) => {
      const up = floorGroups[i + 1];
      g.children.forEach(s => {
        if (s.userData.fill) s.userData.fill.visible = g.visible && (up ? !up.visible : !roofGroup.visible);
      });
    });
  };
  Object.assign(G.userData, {
    floorLevels: levels,
    floorNames: names,
    walkableSurfaces: nav.walkableSurfaces,
    stairRamps: nav.stairRamps,
    wallColliders: nav.wallColliders,
    doorTriggers: nav.doorTriggers,
    floorBounds: bounds,
    interiorBounds: bounds.flat().reduce((a, b) => ({
      min: point3(min(a.min.x, b.min.x), min(a.min.y, b.min.y), min(a.min.z, b.min.z)),
      max: point3(max(a.max.x, b.max.x), max(a.max.y, b.max.y), max(a.max.z, b.max.z))
    })),
    tour: nav.tour.map(p => p.map(v => round(v * 100) / 100)),
    entrances
  });
  const hide = (k, v) =>
    Object.defineProperty(G.userData, k, { value: v, enumerable: false, writable: true, configurable: true });
  hide('interiorGroup', interiorGroup);
  hide('floorGroups', floorGroups);
  hide('roofGroup', roofGroup);
  /** i = storey the player is on (−1 = outside: show everything). Hides every storey above and the roof, closes the cut walls
      and moves the room light there. keepAbove = true leaves the building whole (first-person camera) */
  G.userData.setActiveFloor = (i, keepAbove = false) => {
    const all = i < 0 || keepAbove;
    floorGroups.forEach((g, j) => {
      g.visible = all || j <= i;
    });
    roofGroup.visible = all;
    refresh();
    const A = G.userData.lightAnchors,
      l = G.userData.interiorLight;
    if (A && l) {
      const a = A.find(q => q.floor === max(0, i)) || A[0];
      l.position.set(a.position.x, a.position.y, a.position.z);
      l.color.set(a.color);
      l.userData.i = a.intensity;
    }
    G.userData.activeFloor = i;
  };
  return { interiorGroup, floorGroups };
}
