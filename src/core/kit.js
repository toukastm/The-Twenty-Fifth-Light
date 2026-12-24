import * as THREE from 'three';

/* ---- p1_core.js ---- */
/* ===== Christmas Town · core ===== */

export const TAU = Math.PI * 2;
export const IS_TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
export const IS_SMALL = Math.min(innerWidth, innerHeight) < 600;
/* Math.hypot packs its arguments into a list each time; this runs thousands of times a frame and must leave nothing behind */
export const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rand = mulberry32(20261225);
export const R = (a, b) => a + (b - a) * rand();
export const RI = (a, b) => Math.floor(R(a, b + 1));
export const pick = a => a[Math.floor(rand() * a.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angWrap = a => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
export const dampAng = (a, b, k, dt) => a + angWrap(b - a) * (1 - Math.exp(-k * dt));
export const $ = s => document.querySelector(s);

/* one Lambert material for (almost) everything; a per-vertex "glow" lights windows, bulbs, eyes */
function makeGlowMat(opts) {
  const m = new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, opts || {}));
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;'
      );
  };
  return m;
}
export const MAT = makeGlowMat();
export const MAT_IN = makeGlowMat({ emissive: new THREE.Color(0x3a2a1c) });
export const MAT_CH = makeGlowMat({ emissive: new THREE.Color(0x1c1a2a) });

/* base geometries, non-indexed so they can be merged quickly */
export const NI = g => (g.index ? g.toNonIndexed() : g);
export const G = {
  box: NI(new THREE.BoxGeometry(1, 1, 1)),
  sph: NI(new THREE.SphereGeometry(1, 18, 12)),
  sphM: NI(new THREE.SphereGeometry(1, 12, 9)),
  sphL: NI(new THREE.SphereGeometry(1, 8, 6)),
  sphXL: NI(new THREE.SphereGeometry(1, 6, 4)),
  cyl: NI(new THREE.CylinderGeometry(1, 1, 1, 14)),
  cylL: NI(new THREE.CylinderGeometry(1, 1, 1, 7)),
  cylT: NI(new THREE.CylinderGeometry(0.8, 1, 1, 10)), // tapering upwards
  cone: NI(new THREE.ConeGeometry(1, 1, 14)),
  coneL: NI(new THREE.ConeGeometry(1, 1, 8)),
  hemi: NI(new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2)),
  floor: NI(new THREE.PlaneGeometry(1, 1, 5, 5).rotateX(-Math.PI / 2))
};
const _tc = {};
export function torusG(tube, arc, rs, ts) {
  const k = tube + '|' + (arc || TAU) + '|' + (rs || 8) + '|' + (ts || 20);
  return _tc[k] || (_tc[k] = NI(new THREE.TorusGeometry(1, tube, rs || 8, ts || 20, arc || TAU)));
}
const _cap = {};
export function capG(theta) {
  return _cap[theta] || (_cap[theta] = NI(new THREE.SphereGeometry(1, 18, 10, 0, TAU, 0, theta)));
}
/* triangular prism for roof gables: base along z (-.5..5), apex y=1, x thickness -.5..5 */
G.prism = (() => {
  const p = [],
    a = [-0.5, 0, -0.5],
    b = [-0.5, 0, 0.5],
    c = [-0.5, 1, 0],
    d = [0.5, 0, -0.5],
    e = [0.5, 0, 0.5],
    f = [0.5, 1, 0];
  const tri = (u, v, w) => p.push(...u, ...v, ...w);
  tri(a, c, b);
  tri(d, e, f);
  tri(a, b, e);
  tri(a, e, d);
  tri(b, c, f);
  tri(b, f, e);
  tri(a, d, f);
  tri(a, f, c);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
})();

export const _m4 = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _eu = new THREE.Euler(),
  _v3 = new THREE.Vector3(),
  _s3 = new THREE.Vector3(),
  _n3 = new THREE.Matrix3(),
  _col = new THREE.Color();
export class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.g = [];
    this.stack = [];
    this.frame = null;
  }
  push(x, y, z, ry, s) {
    const m = new THREE.Matrix4().compose(
      _v3.set(x, y, z),
      _q.setFromEuler(_eu.set(0, ry || 0, 0)),
      _s3.set(s || 1, s || 1, s || 1)
    );
    if (this.frame) m.premultiply(this.frame);
    this.stack.push(this.frame);
    this.frame = m;
    return this;
  }
  pop() {
    this.frame = this.stack.pop();
    return this;
  }
  /* add(geo, x,y,z, sx,sy,sz, color, {rx,ry,rz,glow,order}) */
  add(geo, x, y, z, sx, sy, sz, col, o) {
    _eu.set((o && o.rx) || 0, (o && o.ry) || 0, (o && o.rz) || 0, (o && o.order) || 'YXZ');
    _q.setFromEuler(_eu);
    _m4.compose(_v3.set(x, y, z), _q, _s3.set(sx, sy, sz));
    if (this.frame) _m4.premultiply(this.frame);
    this.addM(geo, _m4, col, (o && o.glow) || 0, (o && o.jit) || 0);
    return this;
  }
  addM(geo, m, col, glow, jit) {
    const P = geo.attributes.position.array,
      N = geo.attributes.normal.array,
      e = m.elements;
    _n3.getNormalMatrix(m);
    const ne = _n3.elements;
    _col.set(col);
    const r = _col.r,
      gg = _col.g,
      b = _col.b;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i],
        y = P[i + 1],
        z = P[i + 2];
      this.p.push(
        e[0] * x + e[4] * y + e[8] * z + e[12],
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14]
      );
      const a = N[i],
        bb = N[i + 1],
        d = N[i + 2];
      let nx = ne[0] * a + ne[3] * bb + ne[6] * d,
        ny = ne[1] * a + ne[4] * bb + ne[7] * d,
        nz = ne[2] * a + ne[5] * bb + ne[8] * d;
      const l = Math.hypot(nx, ny, nz) || 1;
      this.n.push(nx / l, ny / l, nz / l);
      if (jit) {
        const j = 1 + (rand() - 0.5) * jit;
        this.c.push(r * j, gg * j, b * j);
      } else this.c.push(r, gg, b);
      this.g.push(glow);
    }
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat) {
    const m = new THREE.Mesh(this.geo(), mat || MAT);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }
  get empty() {
    return this.p.length === 0;
  }
}
