/* Modelling clay: small indexed surfaces whose every vertex also knows its cloth, its colour slot, how much light reaches
   it and which joints carry it. Parts are modelled in place on the resting figure, so blending two joints just works. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const o_ = { x: 0, y: 0, z: 0, u: NaN, v: NaN, s: 1, m: NaN, t: NaN };
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export const bump = (d, r) => Math.exp((-d * d) / (r * r));

export class Clay {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.mat = [];
    this.bone = [];
    this.skin = [];
    this.idx = [];
  }
  get count() {
    return this.p.length / 3;
  }
  /* A surface of (nu × nv) quads. at(u, v, o) writes the point into o; o.s shades it, o.u / o.v give its place on the cloth
     (in cloth repeats), o.t another colour slot, o.m is the free channel. opts: kind, tone, shade, bone (joint number or function), flip */
  grid(nu, nv, at, opts) {
    const base = this.count,
      { kind = 0, tone = 0, shade = 1, bone = 0, flip = false, extra = 0 } = opts;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        o_.u = o_.v = o_.m = o_.t = NaN;
        o_.s = 1;
        at(i / nu, j / nv, o_);
        this.p.push(o_.x, o_.y, o_.z);
        this.n.push(0, 0, 0);
        this.uv.push(o_.u === o_.u ? o_.u : i / nu, o_.v === o_.v ? o_.v : j / nv);
        this.mat.push(
          kind,
          o_.t === o_.t ? o_.t : tone,
          Math.max(0, Math.min(255, Math.round(o_.s * shade * 128))),
          o_.m === o_.m ? o_.m * 255 : extra
        );
        this.weigh(bone, o_.x, o_.y, o_.z, i / nu, j / nv);
      }
    const first = this.idx.length;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i,
          b = a + 1,
          c = a + nu + 1,
          d = c + 1;
        if (flip) this.idx.push(a, c, b, b, c, d);
        else this.idx.push(a, b, c, b, d, c);
      }
    this.relax(base, first);
    return this;
  }
  weigh(bone, x, y, z, u, v) {
    if (typeof bone === 'number') {
      this.bone.push(bone, 0, 0, 0);
      this.skin.push(255, 0, 0, 0);
      return;
    }
    const w = bone(x, y, z, u, v); // [joint, weight, joint, weight, …]
    let s = 0;
    for (let k = 1; k < 8; k += 2) s += w[k] || 0;
    for (let k = 0; k < 8; k += 2) {
      this.bone.push(w[k] || 0);
      this.skin.push(Math.round(((w[k + 1] || 0) / s) * 255));
    }
  }
  /* smooth normals for the triangles added since `first`; points that share a place share a normal (seams, poles) */
  relax(base, first) {
    const P = this.p,
      N = this.n,
      at = new Map(),
      same = [];
    for (let i = base; i < this.count; i++) {
      const k =
        Math.round(P[i * 3] * 2e4) + ',' + Math.round(P[i * 3 + 1] * 2e4) + ',' + Math.round(P[i * 3 + 2] * 2e4);
      if (at.has(k)) same.push([i, at.get(k)]);
      else at.set(k, i);
    }
    const own = i => i;
    const root = new Map(same);
    const to = i => root.get(i) ?? own(i);
    for (let t = first; t < this.idx.length; t += 3) {
      const a = this.idx[t] * 3,
        b = this.idx[t + 1] * 3,
        c = this.idx[t + 2] * 3;
      const ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      for (const q of [this.idx[t], this.idx[t + 1], this.idx[t + 2]]) {
        const r = to(q) * 3;
        N[r] += nx;
        N[r + 1] += ny;
        N[r + 2] += nz;
      }
    }
    for (let i = base; i < this.count; i++) {
      const r = to(i) * 3,
        l = Math.hypot(N[r], N[r + 1], N[r + 2]) || 1;
      if (r === i * 3) {
        N[r] /= l;
        N[r + 1] /= l;
        N[r + 2] /= l;
      } else {
        N[i * 3] = N[r];
        N[i * 3 + 1] = N[r + 1];
        N[i * 3 + 2] = N[r + 2];
      }
    }
  }
  /* a ball, or anything a ball can be pressed into: warp(o, nx, ny, nz) may move the point */
  ball(x, y, z, rx, ry, rz, seg, opts, warp) {
    const nu = seg,
      nv = Math.max(3, Math.round(seg * 0.6)),
      tile = opts.tile || 0.2;
    return this.grid(
      nu,
      nv,
      (u, v, o) => {
        const a = u * TAU,
          e = v * Math.PI,
          nx = Math.sin(e) * Math.sin(a),
          ny = Math.cos(e),
          nz = Math.sin(e) * Math.cos(a);
        o.x = x + nx * rx;
        o.y = y + ny * ry;
        o.z = z + nz * rz;
        o.u = (u * TAU * Math.max(rx, rz)) / tile;
        o.v = (v * Math.PI * ry) / tile;
        if (warp) warp(o, nx, ny, nz);
      },
      { ...opts, flip: !opts.flip }
    );
  }
  /* a sweep through points [x, y, z] with radii [across, thick] (or one number); ends are closed and rounded.
     up: the direction the thickness faces */
  tube(points, radii, sides, opts) {
    const n = points.length,
      steps = opts.steps || (n - 1) * 3,
      curve = new THREE.CatmullRomCurve3(
        points.map(p => new THREE.Vector3(...p)),
        !!opts.loop,
        'centripetal'
      ),
      tile = opts.tile || 0.2,
      up = new THREE.Vector3(...(opts.up || [0, 0, 1])),
      T = new THREE.Vector3(),
      S = new THREE.Vector3(),
      B = new THREE.Vector3(),
      C = new THREE.Vector3(),
      cap = opts.loop ? 0 : (opts.cap ?? 2),
      rows = steps + cap * 2,
      len = curve.getLength();
    const rad = (t, k) => {
      const f = t * (radii.length - 1),
        i = Math.min(radii.length - 2, Math.floor(f)),
        r = q => (Array.isArray(radii[q]) ? radii[q][k] : radii[q]);
      if (radii.length === 1) return r(0);
      const e = f - i;
      return mix(r(i), r(i + 1), e * e * (3 - 2 * e) * 0.5 + e * 0.5);
    };
    let row = -1;
    return this.grid(
      sides,
      rows,
      (u, v, o) => {
        const j = Math.round(v * rows);
        let t = (j - cap) / steps,
          shrink = 1,
          push = 0;
        if (t < 0 || t > 1) {
          const k = t < 0 ? -t * steps : (t - 1) * steps; // 0 … cap
          const a = cap === 1 ? Math.PI * 0.5 * (k > 0 ? 1 : 0) : (Math.min(1, k / cap) * Math.PI) / 2;
          shrink = Math.max(0.001, Math.cos(a));
          push = Math.sin(a) * (t < 0 ? -1 : 1) * (opts.round ?? 0.6);
          t = t < 0 ? 0 : 1;
        }
        if (row !== j) {
          row = j;
          curve.getPointAt(t, C);
          curve.getTangentAt(t, T);
          S.crossVectors(up, T);
          if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
          S.normalize();
          B.crossVectors(T, S).normalize();
        }
        const a = u * TAU,
          ra = rad(t, 0) * shrink,
          rb = rad(t, 1) * shrink,
          c = Math.cos(a) * ra,
          s = Math.sin(a) * rb,
          q = push * Math.min(rad(t, 0), rad(t, 1));
        o.x = C.x + S.x * c + B.x * s + T.x * q;
        o.y = C.y + S.y * c + B.y * s + T.y * q;
        o.z = C.z + S.z * c + B.z * s + T.z * q;
        o.u = (u * TAU * Math.max(rad(t, 0), 0.01)) / tile;
        o.v = (t * len) / tile;
        if (opts.warp) opts.warp(o, t, a);
      },
      opts
    );
  }
  /* add another lump of clay, optionally moved and turned (a THREE.Matrix4) */
  merge(c, m) {
    const base = this.count;
    if (m) {
      const v = new THREE.Vector3(),
        nm = new THREE.Matrix3().getNormalMatrix(m);
      for (let i = 0; i < c.p.length; i += 3) {
        v.fromArray(c.p, i).applyMatrix4(m);
        this.p.push(v.x, v.y, v.z);
        v.fromArray(c.n, i).applyMatrix3(nm).normalize();
        this.n.push(v.x, v.y, v.z);
      }
    } else {
      for (const x of c.p) this.p.push(x);
      for (const x of c.n) this.n.push(x);
    }
    for (const k of ['uv', 'mat', 'bone', 'skin']) for (const x of c[k]) this[k].push(x);
    for (const i of c.idx) this.idx.push(i + base);
    return this;
  }
  /* freeze into typed arrays: quick to copy into a finished figure */
  bake() {
    const n = this.count,
      N = new Int8Array(n * 4);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, this.n[i * 3 + k])) * 127);
    return {
      n,
      position: new Float32Array(this.p),
      normal: N,
      uv: new Float32Array(this.uv),
      aMat: new Uint8Array(this.mat),
      aBone: new Uint8Array(this.bone),
      aSkin: new Uint8Array(this.skin),
      index: new Uint16Array(this.idx)
    };
  }
}

const FIELDS = [
  ['position', 3, false],
  ['normal', 4, true],
  ['uv', 2, false],
  ['aMat', 4, false],
  ['aBone', 4, false],
  ['aSkin', 4, true]
];
/* sew baked parts together into one geometry */
export function sew(parts) {
  let n = 0,
    m = 0;
  for (const p of parts) {
    n += p.n;
    m += p.index.length;
  }
  const g = new THREE.BufferGeometry(),
    index = new (n > 65535 ? Uint32Array : Uint16Array)(m);
  for (const [name, size, norm] of FIELDS) {
    const out = new parts[0][name].constructor(n * size);
    let at = 0;
    for (const p of parts) {
      out.set(p[name], at);
      at += p[name].length;
    }
    g.setAttribute(name, new THREE.BufferAttribute(out, size, norm));
  }
  let v = 0,
    k = 0;
  for (const p of parts) {
    const I = p.index;
    for (let i = 0; i < I.length; i++) index[k++] = I[i] + v;
    v += p.n;
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
