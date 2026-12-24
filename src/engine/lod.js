import * as THREE from 'three';
import { late } from '../core/late.js';
import { measure } from '../assets/core/geometry.js';
import { hyp } from '../core/kit.js';
import { MAP } from '../core/collision.js';
import { CULL } from '../core/culling.js';
import { scene } from '../world/map.js';
import { camera, perf } from './renderer.js';
import { Vec, combed, stage } from './lighting.js';
import { DU, dom } from '../world/landmark.js';
import { ground, streetRoot } from '../world/streets.js';
import { forest } from '../world/forest.js';
import { lampStyles } from '../world/lamps-and-gates.js';
import { PINE } from '../world/christmas-tree.js';
import { HOUSES, HOUSE_ROOT, stairNames } from '../world/houses.js';
import { STATIC_ROOT, parkConifers } from '../world/parks.js';
import { NPCS } from '../characters/townsfolk.js';
import { ANIMAL_ROOT, CATS, DOGS } from '../characters/animals.js';
import { P } from '../player/input.js';
import { BUS } from '../world/bus.js';
import { firstOf } from '../ui/places.js';

await combed; // the dogs and cats have to be complete before anybody can simplify them

// Distant geometry uses the actual construction meshes. Preserve the originals,
// material UVs, per-instance tints, source normals and snow displacements.
let detailCache = new WeakMap(),
  unravelled = new WeakMap();
const staticSets = new Set();
function staticSet(root) {
  root.updateMatrixWorld(true);
  staticSets.add(root);
}
function lodGeometry(g, cell, permitEmpty = false) {
  if (!cell || !g.attributes.position) return g;
  let cache = detailCache.get(g);
  if (!cache) detailCache.set(g, (cache = new Map()));
  const ck = permitEmpty ? cell : -cell;
  if (cache.has(ck)) return cache.get(ck);
  if (g.index) {
    const open = lodGeometry(unravel(g), cell, permitEmpty);
    // a corner shared by an index costs nothing: the copy without one has to be a good deal smaller to be worth it
    const q = open && open.attributes.position.count < 0.7 * g.index.count ? open : open && g;
    cache.set(ck, q);
    return q;
  }
  const src = g.attributes.position.array,
    n = src.length / 3,
    step = 1 / cell;
  const address = new Int32Array(n),
    dict = new Map(),
    avg = new Float32Array(n * 4);
  let next = 0;
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const x = src[j],
      y = src[j + 1],
      z = src[j + 2];
    const hash =
      Math.floor(x * step + 0.5) + Math.floor(y * step + 0.5) * 65536 + Math.floor(z * step + 0.5) * 4294967296;
    let v = dict.get(hash);
    if (v === undefined) {
      dict.set(hash, (v = next));
      next += 4;
    }
    avg[v] += x;
    avg[v + 1] += y;
    avg[v + 2] += z;
    avg[v + 3]++;
    address[i] = v;
  }
  const keep = new Uint32Array(n);
  let len = 0;
  for (let i = 0; i < n; i += 3) {
    const a = address[i],
      b = address[i + 1],
      c = address[i + 2];
    if (a === b || a === c || b === c) continue;
    keep[len++] = i;
    keep[len++] = i + 1;
    keep[len++] = i + 2;
  }
  if (len === 0 && permitEmpty) {
    cache.set(ck, null);
    return null;
  }
  if (!len || len > 0.88 * n) {
    cache.set(ck, g);
    return g;
  }
  for (let v = 0; v < next; v += 4) {
    avg[v] /= avg[v + 3];
    avg[v + 1] /= avg[v + 3];
    avg[v + 2] /= avg[v + 3];
  }
  const q = new THREE.BufferGeometry();
  for (const k in g.attributes) {
    const a = g.attributes[k],
      m = a.itemSize,
      arr = a.array;
    if (a.isInstancedBufferAttribute) {
      q.setAttribute(k, a);
      continue;
    }
    const data = new arr.constructor(len * m);
    if (k === 'position') {
      for (let i = 0, j = 0; i < len; i++, j += 3) {
        const v = address[keep[i]];
        data[j] = avg[v];
        data[j + 1] = avg[v + 1];
        data[j + 2] = avg[v + 2];
      }
    } else {
      for (let i = 0, j = 0; i < len; i++) for (let k = 0; k < m; k++) data[j++] = arr[keep[i] * m + k];
    }
    q.setAttribute(k, new THREE.BufferAttribute(data, m, a.normalized));
  }
  q.boundingSphere = g.boundingSphere?.clone() || null;
  q.boundingBox = g.boundingBox?.clone() || null;
  cache.set(ck, q);
  return q;
}
function unravel(g) {
  let q = unravelled.get(g);
  if (!q) {
    unravelled.set(g, (q = g.toNonIndexed()));
    q.boundingSphere = g.boundingSphere?.clone() || null;
    q.boundingBox = g.boundingBox?.clone() || null;
  }
  return q;
}
// Collapse the parts of a closed exterior by finish. Shared geometry is generated once per address type.
function shellBatches(root, choose) {
  const groups = new Map(),
    basis = new THREE.Matrix4().copy(root.matrixWorld).invert();
  root.traverseVisible(o => {
    if (!o.isMesh || !o.material.visible) return;
    const g = choose(o);
    if (!g) return;
    const m = o.material,
      k = m.id,
      list = groups.get(k) || [];
    const local = new THREE.Matrix4().multiplyMatrices(basis, o.matrixWorld);
    list.push({ o, g, local });
    groups.set(k, list);
  });
  const parts = [],
    mat = new THREE.Matrix4(),
    normal = new THREE.Matrix3(),
    tint = new THREE.Color(),
    v = new Vec();
  for (const list of groups.values()) {
    const first = list[0].o;
    let size = 0;
    for (const { o, g } of list)
      size +=
        Math.ceil((o.isInstancedMesh ? o.count : 1) / (g.userData.every || 1)) *
        (g.index || g.attributes.position).count;
    if (!size) continue;
    const target = new THREE.BufferGeometry(),
      out = {};
    for (const [key, b] of Object.entries(list[0].g.attributes)) {
      if (b.isInstancedBufferAttribute) continue;
      out[key] = new Float32Array(size * b.itemSize);
      target.setAttribute(key, new THREE.BufferAttribute(out[key], b.itemSize));
    }
    let cursor = 0;
    for (const { o, g, local } of list) {
      const att = g.attributes,
        idx = g.index?.array,
        N = idx ? idx.length : att.position.count;
      const p = att.position.array,
        nn = att.normal?.array,
        uv = att.uv?.array,
        rgb = att.color?.array,
        d = att.aSnow?.array;
      const { every = 1, grow = 1 } = g.userData;
      for (let a = 0; a < (o.isInstancedMesh ? o.count : 1); a += every) {
        if (o.isInstancedMesh) {
          o.getMatrixAt(a, mat);
          mat.premultiply(local).scale(v.setScalar(grow));
        } else mat.copy(local);
        normal.getNormalMatrix(mat);
        if (o.instanceColor) o.getColorAt(a, tint);
        else tint.setRGB(1, 1, 1);
        const f = mat.elements,
          e = normal.elements;
        for (let j = 0; j < N; j++, cursor++) {
          const vi = idx ? idx[j] : j,
            k = vi * 3,
            q = cursor * 3;
          let x = p[k],
            y = p[k + 1],
            z = p[k + 2];
          out.position[q] = f[0] * x + f[4] * y + f[8] * z + f[12];
          out.position[q + 1] = f[1] * x + f[5] * y + f[9] * z + f[13];
          out.position[q + 2] = f[2] * x + f[6] * y + f[10] * z + f[14];
          if (out.normal && nn) {
            x = nn[k];
            y = nn[k + 1];
            z = nn[k + 2];
            const nx = e[0] * x + e[3] * y + e[6] * z,
              ny = e[1] * x + e[4] * y + e[7] * z,
              nz = e[2] * x + e[5] * y + e[8] * z,
              l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
            out.normal[q] = nx * l;
            out.normal[q + 1] = ny * l;
            out.normal[q + 2] = nz * l;
          }
          if (out.color) {
            out.color[q] = (rgb ? rgb[k] : 1) * tint.r;
            out.color[q + 1] = (rgb ? rgb[k + 1] : 1) * tint.g;
            out.color[q + 2] = (rgb ? rgb[k + 2] : 1) * tint.b;
          }
          if (out.uv && uv) {
            out.uv[cursor * 2] = uv[vi * 2];
            out.uv[cursor * 2 + 1] = uv[vi * 2 + 1];
          }
          if (out.aSnow && d) {
            x = d[k];
            y = d[k + 1];
            z = d[k + 2];
            out.aSnow[q] = f[0] * x + f[4] * y + f[8] * z;
            out.aSnow[q + 1] = f[1] * x + f[5] * y + f[9] * z;
            out.aSnow[q + 2] = f[2] * x + f[6] * y + f[10] * z;
          }
        }
      }
    }
    measure(target);
    parts.push([first, target]);
  }
  return parts;
}
const CARD = 54; // vertices of a fir spray: a sheet of 2 × 3 quads and one of 1 × 3 across it
/* the four corners of a bent sheet that begins at vertex i, as two triangles */
function sheet(g, i, cols, rows) {
  const uv = g.attributes.uv,
    b = i + 6 * (cols - 1),
    c = i + 6 * (cols * rows - 1),
    d = i + 6 * (rows - 1) * cols;
  const normal = uv.getY(b) === uv.getY(b + 1);
  const B = b + (normal ? 1 : 2),
    C = c + (uv.getY(c) === uv.getY(c + 1) ? 2 : 1),
    D = d + (uv.getY(d) === uv.getY(d + 1) ? 5 : 4);
  return normal ? [i, B, C, i, C, D] : [i, C, B, i, D, C];
}
export const bands = [];
function makeBand(name, parts, limit) {
  const meshes = [],
    set = new THREE.Group();
  scene.add(set);
  set.name = name;
  const shared = new THREE.InstancedBufferAttribute(new Float32Array(limit * 16), 16).setUsage(THREE.DynamicDrawUsage);
  for (const [first, target] of parts) {
    const item = new THREE.InstancedMesh(target, first.material, 0);
    item.instanceMatrix = shared;
    item.name = first.name;
    item.count = 0;
    item.renderOrder = first.renderOrder;
    item.receiveShadow = first.receiveShadow;
    item.frustumCulled = false;
    meshes.push(item);
    set.add(item);
  }
  staticSet(set);
  const active = [];
  let num = 0,
    dirty = false;
  const band = {
    set,
    meshes,
    reset() {
      num = 0;
    },
    add(m) {
      if (active[num] !== m) {
        active[num] = m;
        m.toArray(shared.array, num * 16);
        dirty = true;
      }
      num++;
    },
    commit() {
      set.visible = num > 0;
      if (!num) return;
      if (dirty) {
        shared.needsUpdate = true;
        dirty = false;
      }
      for (const mesh of meshes) mesh.count = num;
    }
  };
  bands.push(band);
  return band;
}
const PANES = new Set(['inner', 'interior', 'glass', 'window', 'lead']); // flat already, and their light must stay whole
function housePart(o) {
  const n = o.name.split('·')[0];
  if (!o.geometry.attributes.uv || o.material.isShaderMaterial || !o.name || n === 'ice' || n === 'greens') return null;
  if (n === 'tile' && o.count > 80) return null; // roof decking, ridge and continuous snow remain
  if (PANES.has(n)) return o.geometry;
  return lodGeometry(o.geometry, n === 'snow' ? 0.205 : n === 'iron' || n === 'brass' ? 0.091 : 0.099, true);
}
/* a garland across the street: every other tuft, a little larger, each card one flat sheet */
let sprigs = null;
function garland(g) {
  if (sprigs) return sprigs;
  sprigs = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) sprigs.setAttribute(name, a);
  const cards = [];
  for (let i = 0; i < g.attributes.position.count; i += CARD) cards.push(...sheet(g, i, 2, 3));
  sprigs.setIndex(cards);
  sprigs.userData = { every: 2, grow: 1.3 };
  return sprigs;
}
function lampPart(o) {
  const n = o.name.split('·')[0];
  if (n === 'halo' || n === 'ice' || n === 'paint') return null;
  if (n === 'greens') return garland(o.geometry);
  if (n === 'cast' && o.count > 6) return null;
  if (n === 'lampGlass') return o.geometry;
  return lodGeometry(o.geometry, n === 'filament' ? 0.038 : n === 'snow' ? 0.098 : 0.054);
}
const housesFar = [],
  lampsFar = [],
  lanterns = [];
/* the merged parts, kept for the shells that throw the shadows (moonlight.js) */
export const rows = housesFar,
  houseShells = [],
  lampShells = [],
  streetLamps = lanterns;
for (let v = 0; v < 5; v++) {
  await stage(82.2 + v * 0.7, '合并街区 · ' + stairNames[v]);
  const h = firstOf(v);
  h.node.updateMatrixWorld(true);
  houseShells[v] = shellBatches(h.node, housePart);
  housesFar[v] = makeBand('street façades', houseShells[v], HOUSES.length);
  housesFar[v].forms = houseShells[v].map(([first, g]) => {
    const n = first.name.split('·')[0];
    return [g, PANES.has(n) ? g : lodGeometry(g, n === 'snow' ? 0.36 : 0.2)];
  });
}
for (const [i, root] of lampStyles.entries()) {
  root.updateMatrixWorld(true);
  lampShells[i] = shellBatches(root, lampPart);
  lampsFar[i] = makeBand('lamp rows', lampShells[i], MAP.lampAnchors.length);
}
for (const it of CULL.items) {
  const o = it.obj;
  if (!o.name.startsWith('streetlamp-')) continue;
  lanterns.push({ it, o, v: +o.name.endsWith('double') });
  staticSet(o);
}
export const farDom = new THREE.Group();
farDom.name = 'cathedral skyline';
await stage(86, '双塔与花窗 · Spires');
/* the spires are seen from everywhere: as they look across their own square, from the rest of the town, and from its far end */
const carving = cells => o => {
  const k = o.name.split('·')[0];
  if (!k || !o.geometry.attributes.uv || o.material.isShaderMaterial || k === 'greens' || k === 'halo') return null;
  if (['carved', 'carvedDry', 'iron', 'brass'].includes(k)) {
    if (o.count > 600) return null;
    return lodGeometry(o.geometry, k === 'carved' ? cells[0] : cells[1], true);
  }
  if (['snow', 'ashlar', 'lining', 'paint'].includes(k)) return lodGeometry(o.geometry, cells[2]);
  return o.geometry;
};
export const churchShell = shellBatches(dom, carving([0.34, 0.34, 0.32]));
const spires = [],
  byMaterial = parts => new Map(parts.map(([first, geo]) => [first.material, geo])),
  skyline = byMaterial(churchShell),
  horizon = byMaterial(shellBatches(dom, carving([0.52, 0.52, 0.5])));
for (const [first, geo] of shellBatches(dom, carving([0.19, 0.14, 0.16]))) {
  const me = new THREE.Mesh(geo, first.material);
  me.name = first.name;
  me.receiveShadow = first.receiveShadow;
  me.renderOrder = first.renderOrder;
  farDom.add(me);
  spires.push({ o: me, forms: [geo, skyline.get(first.material), horizon.get(first.material)] });
}
farDom.position.copy(dom.position);
scene.add(farDom);
staticSet(farDom);
const arches = [],
  chapelGreens = [];
dom.traverse(o => {
  if (!o.isInstancedMesh || !o.name) return;
  if (o.name.startsWith('carved') && o.count > 3) {
    const far = lodGeometry(o.geometry, 0.09, true);
    if (far !== o.geometry || o.count > 900) arches.push({ o, full: o.geometry, far: o.count > 900 ? null : far });
  }
  if (o.name.startsWith('greens') && o.count > 600) {
    const slim = lodGeometry(o.geometry, 0.052);
    chapelGreens.push({ o, full: o.geometry, slim });
  }
});
// Low angular size: draw each bent sheet through the same four UV corners.
// No source geometry or instance attributes are changed.
const branchIndex = new WeakMap();
function leafGeometry(g, stride) {
  if (g.index || !stride || g.attributes.position.count % stride) return g;
  if (branchIndex.has(g)) return branchIndex.get(g);
  const h = new THREE.BufferGeometry(),
    ix = [];
  for (let i = 0; i < g.attributes.position.count; i += stride) {
    if (stride === 48) ix.push(...sheet(g, i, 2, 2), ...sheet(g, i + 24, 2, 2));
    else {
      const rows = stride / 18;
      ix.push(...sheet(g, i, 2, rows), ...sheet(g, i + 12 * rows, 1, rows));
    }
  }
  for (const [key, a] of Object.entries(g.attributes)) h.setAttribute(key, a);
  h.setIndex(ix);
  h.boundingSphere = g.boundingSphere;
  h.boundingBox = g.boundingBox;
  branchIndex.set(g, h);
  return h;
}
await stage(88, '整理林带 · Winter forest');
/* what the moon needs to see of the firs: [mesh, plain shape] */
export const parkFirs = [],
  firTops = [];
const wood = [],
  sceneryRoad = [],
  treeNodes = [];
staticSet(forest); // chooses its own likenesses, see world/forest.js
for (const root of [parkConifers]) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const name = o.name.split('·')[0],
      source = o.geometry;
    let far = source;
    if (name === 'foliage') {
      const n = source.attributes.position.count / 3;
      const stride =
        n > 6500 || root === parkConifers
          ? 36
          : n % 16 === 0 && n % 18 !== 0
            ? 48
            : n % 18 === 0 && n % 16 !== 0
              ? 54
              : 0;
      // Identify the first card by the size of its UV step in the atlas.
      const uv = source.attributes.uv;
      let dv = 0;
      for (let j = 0; j < 6; j++) dv = Math.max(dv, Math.abs(uv.getY(j) - uv.getY(0)));
      const span = dv < 0.21 ? 54 : uv.getY(0) > 0.4 ? 48 : 36;
      far = leafGeometry(source, source.attributes.position.count % span ? stride : span);
    } else if (name === 'snow') far = null;
    const mid = name === 'snow' ? lodGeometry(source, 0.1) : far;
    const sphere = (o.boundingSphere || source.boundingSphere).clone().applyMatrix4(o.matrixWorld);
    wood.push({ o, source, mid, far, sphere, root });
    if (mid && mid !== source) parkFirs.push([o, mid]);
  });
  staticSet(root);
}
PINE.traverse(o => {
  if (!o.isMesh) return;
  const g = o.geometry,
    n = o.name.split('·')[0];
  let f = g;
  if (n === 'needles') f = leafGeometry(g, 54);
  else if (n === 'bauble' || n === 'baubleSatin' || n === 'bulb') f = lodGeometry(g, 0.75 * g.boundingSphere.radius);
  else if (n === 'cable')
    f = null; // a centimetre thick
  else if (['snow', 'gold', 'ribbon', 'barkSpruce'].includes(n)) f = lodGeometry(g, n === 'snow' ? 0.16 : 0.12);
  if (g === f) return;
  treeNodes.push({ o, forms: [g, n === 'snow' || n === 'gold' ? lodGeometry(g, 0.045) : g, f] });
  if (f) firTops.push([o, f]);
});
streetRoot.traverse(o => {
  if (o.name !== 'street') return;
  const parts = [];
  o.traverse(q => {
    if (!q.isMesh || q.geometry.attributes.aRoad) return;
    const n = q.name.split('·')[0];
    if (!['granite', 'cast', 'snow', 'cable'].includes(n)) return;
    q.castShadow = false;
    const g = q.geometry;
    const other = q.isInstancedMesh ? null : lodGeometry(g, n === 'snow' ? 0.28 : 0.09);
    parts.push({ q, g, mid: lodGeometry(g, n === 'snow' && !q.isInstancedMesh ? 0 : 0.05), other });
  });
  const box = new THREE.Box3().setFromObject(o);
  sceneryRoad.push({ o, box, parts });
});
staticSet(streetRoot);
staticSet(ground);
staticSet(STATIC_ROOT);
for (const o of scene.children) if (o.name === 'Advent market' || o.name === 'Gift Grove') staticSet(o);
const fullUpdate = scene.updateMatrixWorld;
scene.updateMatrixWorld = function (force) {
  if (force) return fullUpdate.call(this, true);
  // The scene root is fixed at identity. Only the doors and raised roofs
  // change after an address has been placed, even on the guided stair walk.
  for (const node of this.children) {
    if (!node.visible || staticSets.has(node)) continue;
    if (node === HOUSE_ROOT) {
      for (const h of HOUSES) {
        if (!h.node.visible) continue;
        const parts = h.node.userData.parts;
        parts.door.updateMatrixWorld();
        if (h.restore || h.wasLifting) parts.roofGroup.updateMatrixWorld();
        h.wasLifting = !!h.restore;
      }
    } else if (node === ANIMAL_ROOT) {
      for (const a of node.children) if (a.visible) a.updateMatrixWorld();
    } else node.updateMatrixWorld();
  }
};
/* dogs and cats: forty thousand triangles of fur in the lap, a tenth of that across the street */
const pets = [];
for (const { model } of [...DOGS, ...CATS]) {
  const o = model.userData.rig.meshes[0],
    far = lodGeometry(o.geometry, 0.026);
  pets.push({ model, o, near: o.geometry, far, away: false });
}
/* a roof tile from across the road is its face alone: the edges are a centimetre and a half */
const tileFaces = new Map();
function tileFace(g) {
  if (tileFaces.has(g)) return tileFaces.get(g);
  const n = g.attributes.normal,
    keep = [];
  for (let i = 0; i < n.count; i += 3) if (n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2) > 2.7) keep.push(i, i + 1, i + 2);
  const q = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const out = new a.array.constructor(keep.length * a.itemSize);
    keep.forEach((v, j) => {
      for (let k = 0; k < a.itemSize; k++) out[j * a.itemSize + k] = a.array[v * a.itemSize + k];
    });
    q.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize, a.normalized));
  }
  q.boundingSphere = g.boundingSphere?.clone() || null;
  tileFaces.set(g, q);
  return q;
}
const roofs = new Map();
for (const h of HOUSES) {
  const list = [];
  h.node.userData.parts.roofGroup.traverse(o => {
    if (!o.isInstancedMesh || !o.name.startsWith('tile') || o.count < 80) return;
    list.push({ o, near: o.geometry, far: tileFace(o.geometry) });
  });
  roofs.set(h, list);
}
let plainRows = false, // the weakest machines get the plain houses in every row
  farChurch = false,
  farSpires = 0,
  treeForm = 0;
export function chooseDetail(indoor) {
  const eye = camera.position,
    full = perf.mode === 2,
    fast = perf.tier === 2;
  /* Full detail keeps every close-up model, but switches to the matching lighter copy far away (1.8 times further out than Auto, the cathedral 1.5 times), where the two look the same on screen */
  const DS = full ? 1.8 : 1,
    DC = full ? 1.5 : 1;
  const range = (fast ? 17 : perf.tier ? 20 : 24) * DS;
  for (const b of bands) b.reset();
  if (fast !== plainRows) {
    plainRows = fast;
    for (const b of housesFar) b.meshes.forEach((m, i) => (m.geometry = b.forms[i][+fast]));
  }
  for (const h of HOUSES) {
    if (!h.node.visible) continue;
    const d = (h.x - eye.x) ** 2 + (h.z - eye.z) ** 2 + (h.H * 0.45 - eye.y) ** 2;
    const far = !h.near && !h.restore && h !== P.active && d > (range + (h.isFar ? -1.8 : 1.8)) ** 2;
    h.isFar = far;
    if (!far) {
      const laid = d > ((fast ? 7 : 12) * DS + (h.laid ? -1 : 1)) ** 2;
      if (laid !== h.laid) {
        h.laid = laid;
        for (const r of roofs.get(h)) r.o.geometry = laid ? r.far : r.near;
      }
      continue;
    }
    h.node.visible = false;
    if (!late.frustum.intersectsSphere(h.fastSphere)) continue;
    housesFar[h.v].add(h.node.matrixWorld);
  }
  for (const l of lanterns) {
    const { o, it, v } = l;
    const active = !indoor && it.on;
    if (!active) {
      o.visible = false;
      continue;
    }
    late.spHere.center.set(it.x, 2.75, it.z);
    late.spHere.radius = 3.28;
    const d = late.spHere.center.distanceToSquared(eye);
    if (d > 42 ** 2 && !late.frustum.intersectsSphere(late.spHere)) {
      o.visible = false;
      continue;
    }
    l.far = d > ((fast ? 11 : 16) * DS + (l.far ? -1 : 1)) ** 2;
    o.visible = !l.far;
    if (l.far && late.frustum.intersectsSphere(late.spHere)) lampsFar[v].add(o.matrixWorld);
  }
  for (const b of bands) b.commit();
  const towerD = hyp(eye.x, eye.z - dom.position.z);
  farChurch = !P.dom && !DU.interiorGroup.visible && towerD > (fast ? 46 : 57) * DC + (farChurch ? -3 : 3);
  farDom.visible = dom.visible && farChurch;
  if (farDom.visible) {
    dom.visible = false;
    const past = (i, d) => towerD > d * DC + (farSpires >= i ? -4 : 4),
      form = past(2, fast ? 115 : 185) ? 2 : past(1, fast ? 65 : 100) ? 1 : 0;
    if (form !== farSpires) {
      farSpires = form;
      for (const s of spires) if ((s.o.visible = !!s.forms[form])) s.o.geometry = s.forms[form];
    }
  }
  if (dom.visible) {
    for (const a of arches) {
      const cheap = full
        ? towerD > 46 * DC
        : (P.dom && P.base < 9 && eye.y < 14) ||
          towerD > 46 ||
          ((a.o.parent.name === 'shell2' || a.o.parent.name === 'shell3') && eye.y < 9 && towerD > 23);
      a.o.visible = !cheap || !!a.far;
      a.o.geometry = cheap && a.far ? a.far : a.full;
    }
    for (const a of chapelGreens) a.o.geometry = full ? a.full : a.slim;
  }
  if (streetRoot.visible) {
    for (const rec of sceneryRoad) {
      if (!rec.o.visible) continue;
      const dist = rec.box.distanceToPoint(eye),
        level = dist > (fast ? 6 : 17) * DS ? 2 : dist > (fast ? 0 : 4) * DS ? 1 : 0;
      if (level === rec.level) continue;
      rec.level = level;
      for (const a of rec.parts) {
        a.q.visible = level < 2 || !!a.other;
        if (a.q.visible) a.q.geometry = level === 2 ? a.other : level ? a.mid : a.g;
      }
    }
  }
  if (PINE.visible) {
    const d = Math.sqrt(eye.x ** 2 + (eye.y - 8) ** 2 + eye.z ** 2),
      past = (i, r) => d > r * DS + (treeForm >= i ? -2 : 2),
      form = past(2, fast ? 18 : 25) ? 2 : past(1, 12) ? 1 : 0;
    if (form !== treeForm) {
      treeForm = form;
      // the star's own parts are shown and hidden by the story: leave their visibility alone
      for (const { o, forms } of treeNodes) {
        if (forms[form]) o.geometry = forms[form];
        if (!forms[2]) o.visible = form < 2;
      }
    }
  }
  for (const w of wood) {
    if (!w.root.visible) continue;
    const { o, sphere, source, mid, far } = w;
    if (!late.frustum.intersectsSphere(sphere) && sphere.center.distanceToSquared(eye) > (sphere.radius + 36) ** 2) {
      o.visible = false;
      continue;
    }
    const gap = sphere.center.distanceTo(eye) - sphere.radius,
      near = gap < (fast ? 9 : 14) * DS,
      shape = near ? source : gap < (fast ? 26 : 40) * DS ? mid : far;
    o.visible = !!shape;
    if (shape) o.geometry = shape;
  }
  for (const a of pets) {
    if (!a.model.visible) continue;
    const away = a.model.position.distanceToSquared(eye) > ((fast ? 5 : 8) * DS + (a.away ? -0.5 : 0.5)) ** 2;
    if (away === a.away) continue;
    a.away = away;
    a.o.geometry = away ? a.far : a.near;
  }
  if (!indoor) {
    for (const n of NPCS) {
      const c = n.c;
      if (!c.root.visible || n.house) continue;
      late.spHere.center.set(c.x, 1 + (c.lift || 0), c.z);
      late.spHere.radius = n.dog ? 5 : 2.3;
      if (!late.frustum.intersectsSphere(late.spHere) && late.spHere.center.distanceToSquared(eye) > 64) {
        c.root.visible = false;
        if (n.dog) n.dog.model.visible = n.dog.leash.visible = false;
      }
    }
  }
  if (indoor) {
    for (const n of NPCS) if (!n.house || n.house !== P.house) n.c.root.visible = false;
    BUS.driver.root.visible = BUS.g.visible = false;
    for (const a of DOGS) a.model.visible = a.leash.visible = false;
    for (const a of CATS) a.model.visible = false;
  }
}
for (const h of HOUSES) h.fastSphere = new THREE.Sphere(new Vec(h.x, h.H * 0.5, h.z), 12);
/* the half-way shapes are of no use once every likeness has been made */
export function clearWorkshop() {
  detailCache = new WeakMap();
  unravelled = new WeakMap();
}
/* the shapes that are not in the scene at this moment, for whoever looks after memory (thrift.js) */
export const likenesses = {
  /* … and one mesh that wears each of them */
  pairs: () =>
    [
      ...housesFar.flatMap(b => b.forms.flatMap((f, i) => f.map(g => [b.meshes[i], g]))),
      ...[...roofs.values()].flat().map(r => [r.o, r.far]),
      ...[...spires, ...treeNodes].flatMap(s => s.forms.map(g => [s.o, g])),
      ...wood.flatMap(w => [w.source, w.mid, w.far].map(g => [w.o, g])),
      ...sceneryRoad.flatMap(r => r.parts.flatMap(p => [p.g, p.mid, p.other].map(g => [p.q, g]))),
      ...pets.map(p => [p.o, p.far]),
      ...arches.map(a => [a.o, a.far]),
      ...chapelGreens.map(a => [a.o, a.slim])
    ].filter((p, i, all) => p[1] && all.findIndex(q => q[1] === p[1]) === i),
  roofs: () => [...roofs.values()].flat().flatMap(r => [r.near, r.far]),
  rest: () => [
    ...housesFar.flatMap(b => b.forms.flat()),
    ...spires.flatMap(s => s.forms),
    ...treeNodes.flatMap(t => t.forms),
    ...wood.flatMap(w => [w.source, w.mid, w.far]),
    ...sceneryRoad.flatMap(r => r.parts.flatMap(p => [p.g, p.mid, p.other])),
    ...pets.flatMap(p => [p.near, p.far]),
    ...arches.flatMap(a => [a.full, a.far]),
    ...chapelGreens.flatMap(a => [a.full, a.slim])
  ]
};
