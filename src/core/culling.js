import { Batch } from './kit.js';

/* ---------- distance culling: anything far from the camera is hidden; checked a few times a second ---------- */
export const CULL = {
  items: [],
  t: 0,
  cx: 1e9,
  cz: 1e9,
  /* obj: Object3D; x,z,r: bounding circle; far: metres; returns the record (set rec.hold=true to keep it hidden) */
  add(obj, x, z, r, far) {
    const it = { obj, x, z, r, far, hold: false, on: true };
    this.items.push(it);
    return it;
  },
  remove(it) {
    const k = this.items.indexOf(it);
    if (k >= 0) this.items.splice(k, 1);
  },
  update(cx, cz, dt, force) {
    this.t -= dt;
    if (!force && this.t > 0 && Math.hypot(cx - this.cx, cz - this.cz) < 6) return;
    this.t = 0.2;
    this.cx = cx;
    this.cz = cz;
    for (const it of this.items) {
      // what is shown stays shown a little farther out, so a swaying camera on the limit cannot make it blink
      const on = !it.hold && Math.hypot(it.x - cx, it.z - cz) - it.r < it.far + (it.on ? 3 : 0);
      if (on !== it.on || force) {
        it.on = on;
        it.obj.visible = on;
      }
    }
  }
};
/* split a big Batch into square chunks (by triangle centre) so far chunks can be frustum- and distance-culled */
export function chunkedMesh(batch, mat, chunk, far, parent, opts) {
  opts = opts || {};
  const P = batch.p,
    N = batch.n,
    C = batch.c,
    Gl = batch.g,
    groups = new Map();
  for (let t = 0; t < P.length / 9; t++) {
    const o = t * 9,
      cx = (P[o] + P[o + 3] + P[o + 6]) / 3,
      cz = (P[o + 2] + P[o + 5] + P[o + 8]) / 3;
    const k = Math.floor(cx / chunk) + ',' + Math.floor(cz / chunk);
    let g = groups.get(k);
    if (!g) groups.set(k, (g = []));
    g.push(t);
  }
  const out = [];
  for (const [, tris] of groups) {
    const b = new Batch();
    for (const t of tris) {
      for (let v = 0; v < 3; v++) {
        const i = t * 3 + v;
        b.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        b.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
        b.c.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]);
        b.g.push(Gl[i]);
      }
    }
    const m = b.mesh(mat);
    if (opts.cast) m.castShadow = true;
    if (opts.receive) m.receiveShadow = true;
    parent.add(m);
    const s = m.geometry.boundingSphere;
    out.push(far ? CULL.add(m, s.center.x, s.center.z, s.radius, far) : m);
  }
  return out;
}
export const TICKS = []; // per-frame callbacks added by later parts (asset LODs and so on)
