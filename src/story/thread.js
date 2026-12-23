import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { clamp, damp, lerp } from '../core/kit.js';
import { BND, MAP, blocked } from '../core/collision.js';
import { onRoad } from '../world/map.js';
import { pavement } from '../world/streets.js';
import { nearby } from '../world/houses.js';
import { P, player } from '../player/input.js';
import { ADD_MAT, pointPool } from '../fx/particles.js';
import { STORY } from './clock.js';
import { goalPoints } from './goals.js';

/* ---------- the golden thread: it walks the streets from you to whoever is wishing ---------- */
const PATHS = { t: 0, pts: [], n: 72, pool: pointPool(72, ADD_MAT, [1, 0.8, 0.42]), off: 0, k: 0 };
for (let i = 0; i < PATHS.n; i++) PATHS.pool.s[i] = 0.2 + 0.12 * Math.random();
PATHS.pool.g.attributes.sz.needsUpdate = true;
/* walkable ground on a 1.5 m grid; streets are cheaper than snow, so the way follows the town but may cut through a park */
const GRID = { s: 1.5, W: 0, H: 0, c: null, f: new Map() };
function gridInit() {
  const G_ = GRID,
    s = G_.s;
  G_.W = Math.ceil((BND.x1 - BND.x0) / s) + 1;
  G_.H = Math.ceil((BND.z1 - BND.z0) / s) + 1;
  const c = (G_.c = new Uint8Array(G_.W * G_.H));
  const D = MAP.plots.cathedral.rect;
  for (let j = 0; j < G_.H; j++)
    for (let i = 0; i < G_.W; i++) {
      const x = BND.x0 + i * s,
        z = BND.z0 + j * s;
      if (blocked(x, z, 0.5) || (x > D.x0 && x < D.x1 && z > D.z0 && z < D.z1)) continue;
      let hit = false;
      for (const h of nearby(x, z))
        if (
          !h.isDom &&
          x > h.lot.rect.x0 - 0.55 &&
          x < h.lot.rect.x1 + 0.55 &&
          z > h.lot.rect.z0 - 0.55 &&
          z < h.lot.rect.z1 + 0.55
        ) {
          hit = true;
          break;
        }
      if (!hit) c[j * G_.W + i] = onRoad(x, z, 0.5) || x * x + z * z < 576 ? 10 : 17;
    }
}
const cellOf = (x, z) => {
  const G_ = GRID,
    i = clamp(Math.round((x - BND.x0) / G_.s), 0, G_.W - 1),
    j = clamp(Math.round((z - BND.z0) / G_.s), 0, G_.H - 1);
  if (G_.c[j * G_.W + i]) return j * G_.W + i;
  for (let r = 1; r < 9; r++)
    for (let a = -r; a <= r; a++)
      for (const [u, v] of [
        [a, -r],
        [a, r],
        [-r, a],
        [r, a]
      ]) {
        const p = i + u,
          q = j + v;
        if (p >= 0 && q >= 0 && p < G_.W && q < G_.H && G_.c[q * G_.W + p]) return q * G_.W + p;
      }
  return -1;
};
function gridField(t) {
  const G_ = GRID;
  if (G_.f.has(t)) return G_.f.get(t);
  const N = G_.c.length,
    d = new Float32Array(N).fill(1e9),
    hK = [],
    hV = [];
  const push = (k, v) => {
    let i = hK.length;
    hK.push(k);
    hV.push(v);
    while (i) {
      const p = (i - 1) >> 1;
      if (hK[p] <= k) break;
      hK[i] = hK[p];
      hV[i] = hV[p];
      i = p;
    }
    hK[i] = k;
    hV[i] = v;
  };
  const pop = () => {
    const v = hV[0],
      k = hK.pop(),
      w = hV.pop(),
      n = hK.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && hK[c + 1] < hK[c]) c++;
        if (hK[c] >= k) break;
        hK[i] = hK[c];
        hV[i] = hV[c];
        i = c;
      }
      hK[i] = k;
      hV[i] = w;
    }
    return v;
  };
  d[t] = 0;
  push(0, t);
  const done = new Uint8Array(N),
    W = G_.W;
  while (hK.length) {
    const u = pop();
    if (done[u]) continue;
    done[u] = 1;
    const x = u % W;
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) {
        if ((!a && !b) || x + a < 0 || x + a >= W) continue;
        const v = u + a + b * W;
        if (v < 0 || v >= N || !G_.c[v] || done[v]) continue;
        if (a && b && (!G_.c[u + a] || !G_.c[u + b * W])) continue;
        const q = d[u] + G_.c[v] * (a && b ? 1.414 : 1);
        if (q < d[v]) {
          d[v] = q;
          push(q, v);
        }
      }
  }
  if (G_.f.size > 7) G_.f.delete(G_.f.keys().next().value);
  G_.f.set(t, d);
  return d;
}
const clearLine = (a, b) => {
  const L = Math.hypot(b.x - a.x, b.z - a.z),
    n = Math.ceil(L / 0.6);
  for (let i = 1; i < n; i++) {
    const u = i / n,
      x = lerp(a.x, b.x, u),
      z = lerp(a.z, b.z, u),
      q = Math.round((z - BND.z0) / GRID.s) * GRID.W + Math.round((x - BND.x0) / GRID.s);
    if (!GRID.c[q]) return false;
  }
  return true;
};
export function townPath(ax, az, bx, bz) {
  if (!GRID.c) gridInit();
  const A_ = { x: ax, z: az },
    B_ = { x: bx, z: bz };
  if (Math.hypot(ax - bx, az - bz) < 16 && clearLine(A_, B_)) return [A_, B_];
  const t = cellOf(bx, bz);
  let u = cellOf(ax, az);
  if (t < 0 || u < 0) return [A_, B_];
  const d = gridField(t);
  if (d[u] > 1e8) return [A_, B_];
  const raw = [A_],
    W = GRID.W;
  for (let n = 0; u !== t && n < 900; n++) {
    let m = d[u],
      b = -1;
    for (let a = -1; a < 2; a++)
      for (let c = -1; c < 2; c++) {
        const v = u + a + c * W;
        if (v >= 0 && v < d.length && d[v] < m && !(a && c && (!GRID.c[u + a] || !GRID.c[u + c * W]))) {
          m = d[v];
          b = v;
        }
      }
    if (b < 0) break;
    u = b;
    raw.push({ x: BND.x0 + (u % W) * GRID.s, z: BND.z0 + Math.floor(u / W) * GRID.s });
  }
  raw.push(B_);
  const out = [A_];
  let i = 0;
  while (i < raw.length - 1) {
    let k = Math.min(raw.length - 1, i + 22);
    while (k > i + 1 && !clearLine(raw[i], raw[k])) k--;
    out.push(raw[k]);
    i = k;
  }
  return out;
}
export function threadStep(dt, t) {
  const K = PATHS,
    g = STORY.goal;
  K.t -= dt;
  if (K.t <= 0) {
    K.t = 0.6;
    const gp = goalPoints();
    K.pts = [];
    if (gp.length && !P.house && !STORY.lock && !(g.o.path === false)) {
      let best = null,
        bl = 1e9;
      for (const q of gp) {
        const p = townPath(player.x, player.z, q.x, q.z);
        let L = 0;
        for (let i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z);
        if (L < bl) {
          bl = L;
          best = p;
        }
      }
      const step = 0.95;
      let carry = 0;
      for (let i = 1; i < best.length && K.pts.length < 40; i++) {
        const a = best[i - 1],
          b = best[i],
          L = Math.hypot(b.x - a.x, b.z - a.z);
        for (let s = carry; s < L && K.pts.length < 40; s += step)
          K.pts.push({ x: lerp(a.x, b.x, s / L), z: lerp(a.z, b.z, s / L) });
        carry = (step - ((L - carry) % step)) % step;
      }
    }
  }
  const show = STORY.can.hear && K.pts.length > 3 && !STORY.lock ? 1 : 0;
  K.k = damp(K.k, show, 3, dt);
  const q = K.pool;
  q.pts.visible = K.k > 0.01;
  if (!q.pts.visible) return;
  K.off = (K.off + dt * 2.1) % 1;
  const M = K.pts.length - 1;
  for (let i = 0; i < K.n; i++) {
    const s = (i / K.n) * 38 + K.off * (38 / K.n) * 2,
      j = Math.min(M - 1, Math.floor(s));
    if (M < 2 || s >= M || s < 1) {
      q.a[i] = 0;
      continue;
    }
    const f = s - j,
      a = K.pts[j],
      b = K.pts[j + 1],
      w = Math.sin(s * 0.8 - t * 2) * 0.22;
    q.p[i * 3] = lerp(a.x, b.x, f) + w;
    q.p[i * 3 + 1] = 0.55 + 0.28 * Math.sin(s * 0.55 - t * 1.6) + pavement(a.x, a.z);
    q.p[i * 3 + 2] = lerp(a.z, b.z, f) + w;
    q.a[i] =
      K.k * 0.85 * Math.min(1, (s - 1) * 0.5) * Math.min(1, (M - s) * 0.3) * (0.6 + 0.4 * Math.sin(i * 2.3 + t * 4));
  }
  q.g.attributes.position.needsUpdate = true;
  q.g.attributes.a.needsUpdate = true;
}

/* reached from modules that load before this one */
provide({
  PATHS
});
