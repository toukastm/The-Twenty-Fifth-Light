import * as THREE from 'three';
import { Kit, measure, toLinearRgb } from '../core/geometry.js';
import { materialLibrary } from '../materials/building.js';
import { DRY, WEATHERED, spraysGeometry } from './shapes.js';

/* ---------- A field of props ----------
   Hundreds of small things stand about a town, in dozens of kinds and a dozen materials. Instancing each kind would cost
   a draw call per kind and material; merging them would cost the memory of every copy. A PropField keeps one copy of each
   shape and draws everything that shares a material in one call (THREE.BatchedMesh), choosing per prop between the full
   model, a coarse one and nothing. */

const ATTRIBUTES = { position: 3, normal: 3, uv: 2, color: 3 };
const EXTRA = { snow: { aSnow: 3 }, foliage: { aCN: 3 }, twigs: { aCN: 3 } };
const layout = key => ({ ...ATTRIBUTES, ...EXTRA[key], ...(WEATHERED.has(key) && { aDry: 1 }) });
/* the houses' timber is stained nearly black and their iron is black; small things of bare wood have to read at night */
const LIGHTER = { board: 1.75, iron: 2.6 };

/** every vertex of a kit, nested parts resolved, as one plain geometry per material */
export function bake(kit) {
  const jobs = new Map(),
    add = (key, geo, m, c) => {
      if (!jobs.has(key)) jobs.set(key, []);
      jobs.get(key).push([geo, m, c]);
    };
  for (const [key, geo] of kit.toPart().geos) add(key, geo, null);
  if (kit.sprays) add('foliage', spraysGeometry(kit.sprays), null);
  for (const [p, list] of kit.flatten())
    for (const [key, geo] of p.geos)
      for (const [m, c] of list) add(key, geo, m, p.tint && !p.tint.includes(key) ? undefined : c);
  const out = new Map(),
    nm = new THREE.Matrix3();
  for (const [key, list] of jobs) {
    let size = 0;
    for (const [g] of list) size += g.attributes.position.count;
    if (!size) continue;
    const L = layout(key),
      geo = new THREE.BufferGeometry();
    for (const name in L) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(size * L[name]), L[name]));
    let o = 0;
    for (const [g, m, c] of list) {
      const n = g.attributes.position.count,
        tint = c === undefined ? null : toLinearRgb(c),
        flip = m && m.determinant() < 0;
      if (m) nm.getNormalMatrix(m);
      if (L.aDry) {
        const uv = g.attributes.uv.array,
          dry = geo.attributes.aDry.array;
        for (let i = 0; i < n; i++) dry[o + i] = uv[i * 2] > DRY / 2 ? 0 : 1;
      }
      for (const name in L) {
        if (name === 'aDry') continue;
        const src = g.attributes[name],
          dst = geo.attributes[name].array,
          s = L[name];
        if (!src) continue;
        const from = src.array,
          e = m && (name === 'position' || name === 'aSnow' ? _l.setFromMatrix4(m) : nm).elements,
          turned = e && name !== 'position' && name !== 'aSnow',
          [ox, oy, oz] = m && name === 'position' ? m.elements.slice(12, 15) : [0, 0, 0],
          light = LIGHTER[key] || 1,
          [tr, tg, tb] = tint || [1, 1, 1];
        for (let i = 0; i < n; i++) {
          const a = flip ? i - (i % 3) + ((3 - (i % 3)) % 3) : i,
            q = (o + i) * s;
          if (s === 2) {
            dst[q] = from[a * 2];
            dst[q + 1] = from[a * 2 + 1];
            continue;
          }
          let x = from[a * 3],
            y = from[a * 3 + 1],
            z = from[a * 3 + 2];
          if (name === 'color') {
            x *= light * tr;
            y *= light * tg;
            z *= light * tb;
          } else if (e) {
            const X = e[0] * x + e[3] * y + e[6] * z + ox,
              Y = e[1] * x + e[4] * y + e[7] * z + oy,
              Z = e[2] * x + e[5] * y + e[8] * z + oz,
              l = turned ? 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1) : 1;
            x = X * l;
            y = Y * l;
            z = Z * l;
          }
          dst[q] = x;
          dst[q + 1] = y;
          dst[q + 2] = z;
        }
      }
      o += n;
    }
    out.set(key, geo);
  }
  return out;
}
const _l = new THREE.Matrix3();

/** a finished model (a tree from the wood, say) taken apart into the same plain geometries */
function bakeModel(group) {
  const k = new Kit(),
    m = new THREE.Matrix4();
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh) return;
    const part = { geos: new Map([[o.name.split('·')[0], o.geometry]]), kids: new Map() };
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      if (o.isInstancedMesh) o.getMatrixAt(i, m);
      else m.identity();
      k.put(part, m.premultiply(o.matrixWorld));
    }
  });
  return bake(k);
}

/** the same surface with every detail smaller than a cell folded away (null when nothing is left) */
export function coarse(geo, cell) {
  const p = geo.attributes.position.array,
    n = p.length / 3,
    ids = new Map(),
    sum = [],
    at = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const x = p[i * 3],
      y = p[i * 3 + 1],
      z = p[i * 3 + 2],
      key = Math.round(x / cell) + Math.round(y / cell) * 4096 + Math.round(z / cell) * 16777216;
    let id = ids.get(key);
    if (id === undefined) {
      ids.set(key, (id = sum.length));
      sum.push([0, 0, 0, 0]);
    }
    const s = sum[id];
    s[0] += x;
    s[1] += y;
    s[2] += z;
    s[3]++;
    at[i] = id;
  }
  const keep = [];
  for (let i = 0; i < n; i += 3)
    if (at[i] !== at[i + 1] && at[i] !== at[i + 2] && at[i + 1] !== at[i + 2]) keep.push(i);
  if (!keep.length) return null;
  if (keep.length * 3 > n * 0.85) return geo;
  const out = new THREE.BufferGeometry();
  for (const name in geo.attributes) {
    const a = geo.attributes[name],
      s = a.itemSize,
      d = new Float32Array(keep.length * 3 * s);
    keep.forEach((t, k) => {
      for (let j = 0; j < 3; j++)
        for (let q = 0; q < s; q++)
          d[(k * 3 + j) * s + q] =
            name === 'position' ? sum[at[t + j]][q] / sum[at[t + j]][3] : a.array[(t + j) * s + q];
    });
    out.setAttribute(name, new THREE.BufferAttribute(d, s));
  }
  return out;
}

/** a model that moves by itself, outside any batch: its wood as light as in the field, sheltered parts as bare */
export function standing(make, name) {
  const k = new Kit(),
    root = new THREE.Group();
  make(k);
  for (const [key, geo] of bake(k)) {
    const me = new THREE.Mesh(geo, plainTwin(key));
    me.name = key;
    me.castShadow = materialLibrary[key].cast !== false;
    me.receiveShadow = materialLibrary[key].receive !== false;
    root.add(me);
  }
  root.name = name;
  return root;
}

/** library shaders know plain and instanced meshes; this twin of a material reads the batch's own matrices */
const batchedMaterial = key => twin(key, 'batched');
/** the same with the flag for sheltered wood, for a mesh of its own */
const plainTwin = key => (WEATHERED.has(key) ? twin(key, 'single') : materialLibrary[key].mat);
function twin(key, use) {
  const def = materialLibrary[key];
  if (def[use]) return def[use];
  const m = def.mat.clone(),
    patch = def.mat.onBeforeCompile,
    id = def.mat.customProgramCacheKey();
  m.name = key;
  m.alphaToCoverage = def.mat.alphaToCoverage;
  m.allowOverride = def.mat.allowOverride;
  m.onBeforeCompile = (sh, r) => {
    patch.call(def.mat, sh, r);
    if (use === 'batched')
      sh.vertexShader = sh.vertexShader
        .replaceAll('USE_INSTANCING', 'USE_BATCHING')
        .replaceAll('instanceMatrix', 'batchingMatrix');
    if (!WEATHERED.has(key)) return;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDry; varying float vDry;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDry = aDry;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDry;')
      .replace('* (gl_FrontFacing ? 1.0 : 0.0);', '* (gl_FrontFacing ? vDry : 0.0);');
  };
  m.customProgramCacheKey = () => use + WEATHERED.has(key) + id;
  return (def[use] = m);
}

export class PropField {
  constructor() {
    this.kinds = new Map();
    this.items = [];
    this.batches = new Map();
    this.root = new THREE.Group();
    this.root.name = 'props';
    this.cell = 0;
  }
  /** describe a prop once. o: { near: metres of full detail, far: metres until it disappears, cell: size of the detail that
     folds away between the two, or coarse: a finished simpler model, drop: materials the coarse model does without, still:
     throws no shadow, foot: where it touches the ground } */
  define(id, make, o = {}) {
    if (this.kinds.has(id)) throw new Error('prop defined twice: ' + id);
    this.kinds.set(id, { id, make, near: 30, far: 48, cell: 0, drop: [], still: false, ...o, uses: 0, geos: null });
  }
  /** stand one copy somewhere; color tints its paint and cloth */
  put(id, m, color) {
    const kind = this.kinds.get(id);
    if (!kind) throw new Error('no such prop: ' + id);
    kind.uses++;
    const it = { kind, m, color, x: 0, y: 0, z: 0, r: 0, state: 0, slots: [] };
    this.items.push(it);
    return it;
  }
  bake(kind) {
    const k = new Kit();
    kind.make(k);
    kind.geos = [];
    kind.triangles = [0, 0]; // near and far, for the laboratory
    const sphere = new THREE.Sphere(),
      box = new THREE.Box3(),
      plain = kind.coarse && bakeModel(kind.coarse());
    for (const [key, geo] of k.model ? bakeModel(k.model) : bake(k)) {
      geo.computeBoundingBox();
      measure(geo);
      box.union(geo.boundingBox);
      let far = null;
      if (key === 'foliage' && k.sprays && kind.far > kind.near) far = spraysGeometry(k.sprays, true);
      else if (kind.far > kind.near && !kind.drop.includes(key)) {
        far = plain ? plain.get(key) || null : kind.cell ? coarse(geo, kind.cell) : geo;
        if (far && far !== geo) measure(far);
      }
      kind.geos.push({ key, geo, far, id: -1, farId: -1 });
      kind.triangles[0] += geo.attributes.position.count / 3;
      if (far) kind.triangles[1] += far.attributes.position.count / 3;
    }
    box.getBoundingSphere(sphere);
    kind.sphere = sphere;
    /* what touches the ground, for the soft shadow under it: o.foot is a list of [x, z, width, depth], or worked out here */
    if (!kind.foot) {
      const f = [9, 9, -9, -9];
      for (const { key, geo } of kind.geos) {
        if (key === 'snow') continue;
        const p = geo.attributes.position.array;
        for (let i = 0; i < p.length; i += 3)
          if (p[i + 1] < 0.22) {
            f[0] = Math.min(f[0], p[i]);
            f[1] = Math.min(f[1], p[i + 2]);
            f[2] = Math.max(f[2], p[i]);
            f[3] = Math.max(f[3], p[i + 2]);
          }
      }
      kind.foot = f[2] < f[0] ? [] : [[(f[0] + f[2]) / 2, (f[1] + f[3]) / 2, f[2] - f[0], f[3] - f[1]]];
    }
  }
  /** after the last put(): one batch per material */
  build() {
    const need = new Map();
    for (const kind of this.kinds.values()) {
      if (!kind.uses) continue;
      this.bake(kind);
      for (const g of kind.geos) {
        let n = need.get(g.key);
        if (!n) need.set(g.key, (n = { verts: 0, uses: 0, casts: false, list: [] }));
        n.verts += g.geo.attributes.position.count + (g.far && g.far !== g.geo ? g.far.attributes.position.count : 0);
        n.uses += kind.uses;
        if (!kind.still) n.casts = true;
        n.list.push(g);
      }
    }
    for (const [key, n] of need) {
      const def = materialLibrary[key],
        b = new THREE.BatchedMesh(n.uses, n.verts, 0, batchedMaterial(key));
      b.name = key;
      b.sortObjects = false;
      b.frustumCulled = false;
      b.matrixAutoUpdate = false;
      b.castShadow = def.cast !== false && n.casts;
      b.receiveShadow = def.receive !== false;
      if (def.order) b.renderOrder = def.order;
      if (def.noAO) b.userData.noAO = true;
      for (const g of n.list) {
        g.id = b.addGeometry(g.geo);
        g.farId = g.far ? (g.far === g.geo ? g.id : b.addGeometry(g.far)) : -1;
      }
      this.batches.set(key, b);
      this.root.add(b);
    }
    const c = new THREE.Color(),
      s = new THREE.Vector3();
    for (const it of this.items) {
      s.setFromMatrixScale(it.m);
      const q = it.kind.sphere;
      const v = q.center.clone().applyMatrix4(it.m);
      it.x = v.x;
      it.y = v.y;
      it.z = v.z;
      it.r = q.radius * Math.max(s.x, s.y, s.z);
      for (const g of it.kind.geos) {
        const b = this.batches.get(g.key),
          i = b.addInstance(g.id);
        b.setMatrixAt(i, it.m);
        if (it.color !== undefined && TINTED.has(g.key)) {
          const t = toLinearRgb(it.color);
          b.setColorAt(i, c.setRGB(t[0], t[1], t[2], THREE.LinearSRGBColorSpace));
        }
        b.setVisibleAt(i, false);
        it.slots.push(b, i, g.id, g.farId);
      }
    }
    for (const kind of this.kinds.values()) for (const g of kind.geos || []) g.geo = g.far = null;
    return this.root;
  }
  /** choose what the lens at (x, y, z) can make out. reach scales every distance: below 1 on weaker machines */
  look(x, y, z, reach = 1) {
    for (const it of this.items) {
      const d = Math.sqrt((it.x - x) ** 2 + (it.y - y) ** 2 + (it.z - z) ** 2) - it.r,
        k = it.kind,
        slack = it.state === 2 ? 1.5 : it.state === 1 ? 3 : 0,
        state = d < k.near * reach + (it.state === 2 ? slack : 0) ? 2 : d < k.far * reach + (it.state ? 3 : 0) ? 1 : 0;
      if (state === it.state) continue;
      it.state = state;
      const s = it.slots;
      for (let i = 0; i < s.length; i += 4) {
        const id = state === 2 ? s[i + 2] : state === 1 ? s[i + 3] : -1;
        if (id >= 0) s[i].setGeometryIdAt(s[i + 1], id);
        s[i].setVisibleAt(s[i + 1], id >= 0);
      }
    }
  }
}
const TINTED = new Set(['paint', 'board', 'bauble', 'foliage', 'greens']);
