import { S, TAU, clamp, lerp, sat, vcross, vlen, vnorm, vsub } from './maths.js';
const { sin, cos, sqrt, abs, min, max } = Math;

/* ======================================================================== *
 * 2. Sculpting: smooth-blended muscle volumes, skinned by ray-cast grids
 * ======================================================================== */

/**
 * A muscle/bone volume set. Ellipsoids and tapered limbs are fused with a polynomial
 * smooth minimum, so the surface reads as one organic form rather than stacked primitives.
 */
export class Sculpt {
  constructor() {
    this.data = [];
    this.n = 0;
    this.buf = null;
  }
  /** ellipsoid: centre, radii, { pitch about X, k = blend radius, cut = carve instead of add } */
  ell(c, r, o) {
    o = o || {};
    const a = o.pitch || 0;
    this.data.push(
      0,
      o.k === undefined ? 0.03 : o.k,
      o.cut ? 1 : 0,
      c[0],
      c[1],
      c[2],
      r[0],
      r[1],
      r[2],
      cos(a),
      sin(a),
      0,
      0,
      0
    );
    this.n++;
    this.buf = null;
    if (o.sym) this.ell([-c[0], c[1], c[2]], r, { pitch: a, k: o.k, cut: o.cut });
    return this;
  }
  /** tapered limb from a to b, sx flattens it sideways */
  cone(a, b, ra, rb, o) {
    o = o || {};
    const sx = o.sx || 1;
    const bx = (b[0] - a[0]) / sx,
      by = b[1] - a[1],
      bz = b[2] - a[2];
    this.data.push(
      1,
      o.k === undefined ? 0.03 : o.k,
      0,
      a[0],
      a[1],
      a[2],
      bx,
      by,
      bz,
      ra,
      rb,
      1 / (bx * bx + by * by + bz * bz),
      sx,
      0
    );
    this.n++;
    this.buf = null;
    if (o.sym) this.cone([-a[0], a[1], a[2]], [-b[0], b[1], b[2]], ra, rb, { k: o.k, sx });
    return this;
  }
  join(other) {
    for (const v of other.data) this.data.push(v);
    this.n += other.n;
    this.buf = null;
    return this;
  }
  at(x, y, z) {
    const q = this.buf || (this.buf = new Float64Array(this.data));
    let d = 1e3;
    for (let i = 0, e = q.length; i < e; i += 14) {
      let v;
      let px = x - q[i + 3],
        py = y - q[i + 4],
        pz = z - q[i + 5];
      if (q[i] === 0) {
        const c = q[i + 9],
          s = q[i + 10];
        const ry = py * c + pz * s,
          rz = pz * c - py * s;
        px /= q[i + 6];
        py = ry / q[i + 7];
        pz = rz / q[i + 8];
        const k0 = sqrt(px * px + py * py + pz * pz);
        if (k0 < 1e-6) v = -min(q[i + 6], q[i + 7], q[i + 8]);
        else {
          px /= q[i + 6];
          py /= q[i + 7];
          pz /= q[i + 8];
          v = (k0 * (k0 - 1)) / sqrt(px * px + py * py + pz * pz);
        }
      } else {
        const sx = q[i + 12];
        px /= sx;
        const h = sat((px * q[i + 6] + py * q[i + 7] + pz * q[i + 8]) * q[i + 11]);
        px -= q[i + 6] * h;
        py -= q[i + 7] * h;
        pz -= q[i + 8] * h;
        v = (sqrt(px * px + py * py + pz * pz) - lerp(q[i + 9], q[i + 10], h)) * (sx < 1 ? sx : 1);
      }
      const k = q[i + 1];
      if (q[i + 2]) {
        // carve
        const h = max(k - abs(d + v), 0);
        d = max(d, -v) + (k > 0 ? (h * h) / (4 * k) : 0);
      } else {
        const h = max(k - abs(d - v), 0);
        d = min(d, v) - (k > 0 ? (h * h) / (4 * k) : 0);
      }
    }
    return d;
  }
  normal(x, y, z, e) {
    const a = this.at(x + e, y - e, z - e),
      b = this.at(x - e, y - e, z + e);
    const c = this.at(x - e, y + e, z - e),
      d = this.at(x + e, y + e, z + e);
    return vnorm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  }
  /** first exit of a ray that starts inside the volume */
  march(o, d, far) {
    let t = 0,
      f = this.at(o[0], o[1], o[2]);
    if (f >= 0) return 0;
    let t0 = 0,
      f0 = f;
    for (let i = 0; i < 90 && t < far; i++) {
      t0 = t;
      f0 = f;
      t += clamp(-f * 0.8, 0.0006, 0.012);
      f = this.at(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
      if (f >= 0) {
        for (let j = 0; j < 5; j++) {
          const m = t0 + (t - t0) * clamp(f0 / (f0 - f), 0.05, 0.95);
          const fm = this.at(o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m);
          if (fm >= 0) {
            t = m;
            f = fm;
          } else {
            t0 = m;
            f0 = fm;
          }
        }
        return (t + t0) / 2;
      }
    }
    return min(t, far);
  }
}

/**
 * A chart is a regular grid (u around, s along the hair direction) that owns one rectangle
 * of the breed's texture atlas. Hair always grows towards +s.
 */
export class Chart {
  constructor(id, nu, ns, rect, extra) {
    this.id = id;
    this.nu = nu;
    this.ns = ns;
    this.rect = rect;
    const n = (nu + 1) * (ns + 1);
    this.pos = new Float32Array(n * 3);
    this.nrm = new Float32Array(n * 3);
    this.ao = new Float32Array(n).fill(1);
    this.arc = new Float32Array(ns + 1); // metres along the hair direction
    this.girth = 0.1; // mean circumference in metres
    this.wrap = true;
    this.part = id;
    this.side = 0;
    this.skin = null; // (i, s) -> [[bone, weight], ...]
    this.flip = false;
    Object.assign(this, extra || {});
  }
  idx(i, j) {
    return j * (this.nu + 1) + i;
  }
  get(i, j) {
    const k = this.idx(i, j) * 3;
    return [this.pos[k], this.pos[k + 1], this.pos[k + 2]];
  }
  set(i, j, p) {
    const k = this.idx(i, j) * 3;
    this.pos[k] = p[0];
    this.pos[k + 1] = p[1];
    this.pos[k + 2] = p[2];
  }
  setN(i, j, p) {
    const k = this.idx(i, j) * 3;
    this.nrm[k] = p[0];
    this.nrm[k + 1] = p[1];
    this.nrm[k + 2] = p[2];
  }
  getN(i, j) {
    const k = this.idx(i, j) * 3;
    return [this.nrm[k], this.nrm[k + 1], this.nrm[k + 2]];
  }
  /** lengths used to keep painted hair at a true physical size */
  measure() {
    let g = 0;
    for (let j = 0; j <= this.ns; j++) {
      let c = 0,
        step = 0;
      for (let i = 0; i < this.nu; i++) {
        c += vlen(vsub(this.get(i + 1, j), this.get(i, j)));
        if (j) step += vlen(vsub(this.get(i, j), this.get(i, j - 1)));
      }
      this.arc[j] = j ? this.arc[j - 1] + step / this.nu : 0;
      if (c > g) g = c;
    }
    this.girth = g * 0.85;
    return this;
  }
  /** normals from the grid itself, for lofts without a sculpt */
  gridNormals() {
    const { nu, ns } = this;
    for (let j = 0; j <= ns; j++)
      for (let i = 0; i <= nu; i++) {
        const iu = this.wrap ? [(i + nu - 1) % nu, (i + 1) % nu] : [max(i - 1, 0), min(i + 1, nu)];
        const a = vsub(this.get(iu[1], j), this.get(iu[0], j));
        const b = vsub(this.get(i, min(j + 1, ns)), this.get(i, max(j - 1, 0)));
        let n = vcross(a, b);
        if (vlen(n) < 1e-12) n = j === ns ? vsub(this.get(i, ns), this.get(i, ns - 1)) : [0, 1, 0];
        n = vnorm(n);
        this.setN(i, j, this.flip ? [-n[0], -n[1], -n[2]] : n);
      }
    return this;
  }
  mirrored(id, rect) {
    const c = new Chart(id, this.nu, this.ns, rect, {
      part: this.part,
      side: -this.side,
      wrap: this.wrap,
      flip: !this.flip,
      girth: this.girth
    });
    c.arc.set(this.arc);
    c.ao.set(this.ao);
    for (let i = 0; i < this.pos.length; i += 3) {
      c.pos[i] = -this.pos[i];
      c.pos[i + 1] = this.pos[i + 1];
      c.pos[i + 2] = this.pos[i + 2];
      c.nrm[i] = -this.nrm[i];
      c.nrm[i + 1] = this.nrm[i + 1];
      c.nrm[i + 2] = this.nrm[i + 2];
    }
    return c;
  }
}

/**
 * Skin a sculpt with a chart. Each station is { o: origin, t: axis direction (+s), tilt }:
 * tilt 90deg shoots rays square to the axis, 180deg back along it (start pole), 0deg forward (end pole).
 */
export function castChart(chart, sculpt, stations, o) {
  const shade = o.shade || sculpt;
  const far = o.far || 1;
  for (let j = 0; j < stations.length; j++) {
    const st = stations[j];
    const T = st.t,
      D = [0, -T[2], T[1]];
    const ct = cos(st.tilt),
      sn = sin(st.tilt);
    for (let i = 0; i <= chart.nu; i++) {
      const a = TAU * (i / chart.nu) + (o.turn || 0);
      const rx = sin(a),
        rd = -cos(a);
      const dir = [T[0] * ct + rx * sn, T[1] * ct + D[1] * rd * sn, T[2] * ct + D[2] * rd * sn];
      let r = sculpt.march(st.o, dir, st.far || far);
      if (o.swell) r += o.swell([st.o[0] + dir[0] * r, st.o[1] + dir[1] * r, st.o[2] + dir[2] * r], j / chart.ns);
      const p = [st.o[0] + dir[0] * r, st.o[1] + dir[1] * r, st.o[2] + dir[2] * r];
      if (o.floor && p[1] < 0) p[1] = 0;
      chart.set(i, j, p);
    }
  }
  for (let j = 0; j <= chart.ns; j++)
    for (let i = 0; i <= chart.nu; i++) {
      const p = chart.get(i, j);
      const n = shade.normal(p[0], p[1], p[2], o.eps || 0.004);
      if (o.floor && p[1] <= 0.0005) {
        n[1] = -1;
      }
      const nn = vnorm(n);
      chart.setN(i, j, nn);
      const h = o.aoReach || 0.035;
      const occ = shade.at(p[0] + nn[0] * h, p[1] + nn[1] * h, p[2] + nn[2] * h) / h;
      chart.ao[chart.idx(i, j)] = lerp(0.5, 1, S(0.1, 0.95, occ));
    }
  if (o.swell) {
    // curls need their own normals
    const keep = chart.nrm.slice();
    chart.gridNormals();
    for (let i = 0; i < keep.length; i += 3) {
      const d = chart.nrm[i] * keep[i] + chart.nrm[i + 1] * keep[i + 1] + chart.nrm[i + 2] * keep[i + 2];
      const s = d < 0 ? -1 : 1;
      const n = vnorm([
        lerp(keep[i], chart.nrm[i] * s, 0.7),
        lerp(keep[i + 1], chart.nrm[i + 1] * s, 0.7),
        lerp(keep[i + 2], chart.nrm[i + 2] * s, 0.7)
      ]);
      chart.nrm[i] = n[0];
      chart.nrm[i + 1] = n[1];
      chart.nrm[i + 2] = n[2];
    }
  }
  return chart.measure();
}
