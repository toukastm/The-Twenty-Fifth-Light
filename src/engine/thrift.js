import * as THREE from 'three';
import './lod.js'; // evaluation order: the loader awaits that module first
import { measure } from '../assets/core/geometry.js';
import { IS_SMALL, IS_TOUCH } from '../core/kit.js';
import { scene } from '../world/map.js';
import { canvas } from './renderer.js';
import { DRESSING } from '../world/dressing/finish.js';
import { PINE } from '../world/christmas-tree.js';
import { painted as allPainted, stage } from './lighting.js';
import { HOUSE_ROOT } from '../world/houses.js';
import { STATIC_ROOT, parkConifers } from '../world/parks.js';
import { ANIMAL_ROOT } from '../characters/animals.js';
import { dom } from '../world/landmark.js';
import { streetRoot } from '../world/streets.js';
import { forest } from '../world/forest.js';
import { bands, clearWorkshop, farDom, likenesses, streetLamps } from './lod.js';

/* ---------- one copy of everything ----------
   Everything here is made by the page itself, so without care each vertex and each painted canvas exists twice: once
   where it was made and once on the graphics card. Three quarters of a gigabyte of that is never looked at again. This
   module makes what stands still smaller before it is sent, and lets go of the page's own copy as soon as it has been. */
const EMPTY = new WeakMap();
const nothing = array => {
  const T = array.constructor;
  if (!EMPTY.has(T)) EMPTY.set(T, new T(0));
  return EMPTY.get(T);
};
/* the tests want to know if somebody reads what is gone; everybody else gets an empty list. No name: nobody minds */
const mourn = (holder, name) => {
  const empty = nothing(holder.array);
  holder.array = empty;
  if (window.__TEST && name)
    Object.defineProperty(holder, 'array', {
      get() {
        console.error('vertices read after they were let go: ' + name + '\n' + new Error().stack);
        return empty;
      }
    });
};
const letGo = (attribute, name) => {
  const holder = attribute.isInterleavedBufferAttribute ? attribute.data : attribute;
  holder.onUpload(() => mourn(holder, name));
};

/* a direction or a colour does not need twelve bytes: four will do, of which the graphics card reads three */
const packed = new WeakMap();
function pack(a, Type, scale) {
  if (packed.has(a)) return packed.get(a);
  const src = a.array,
    n = a.count,
    out = new Type(n * 4);
  for (let i = 0, j = 0, k = 0; i < n; i++, j += 3, k += 4) {
    const x = src[j],
      y = src[j + 1],
      z = src[j + 2];
    if (scale === 255 && (x > 1 || y > 1 || z > 1)) {
      packed.set(a, a); // brighter than paint: keep it as it is
      return a;
    }
    out[k] = Math.round(x * scale);
    out[k + 1] = Math.round(y * scale);
    out[k + 2] = Math.round(z * scale);
  }
  const q = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(out, 4), 3, 0, true);
  packed.set(a, q);
  return q;
}
const LIGHT = { normal: [Int8Array, 127], aCN: [Int8Array, 127], color: [Uint8Array, 255] };
const seen = new Set();
/* keep: rays are cast against it (the seats of a conversation), so its shape has to stay readable */
function thin(g, keep) {
  if (!g?.attributes.position || seen.has(g)) return;
  seen.add(g);
  if (!g.boundingSphere) measure(g);
  for (const [name, a] of Object.entries(g.attributes)) {
    if (a.isInstancedBufferAttribute || a.isInterleavedBufferAttribute || a.usage !== THREE.StaticDrawUsage) continue;
    const to = LIGHT[name];
    let slim = a;
    if (to && a.itemSize === 3 && a.array instanceof Float32Array) {
      slim = pack(a, ...to);
      if (slim !== a) g.setAttribute(name, slim);
    }
    // a ray that has hit something also looks up the picture and the slope there, and nobody ever asks it for them
    if (!keep || name !== 'position') letGo(slim, keep ? '' : name);
  }
  if (g.index && !keep) letGo(g.index, 'index');
}
const _ball = new THREE.Sphere(),
  _box = new THREE.Box3();
const inside = (root, keep) =>
  root.traverse(o => {
    if (!o.isMesh) return;
    // a batch measures each of its shapes the first time it is seen
    if (o.isBatchedMesh)
      for (let i = 0; i < o._geometryCount; i++) {
        o.getBoundingBoxAt(i, _box);
        o.getBoundingSphereAt(i, _ball);
      }
    thin(o.geometry, keep);
  });
await stage(89, '绘制纹理 · Painting');
await allPainted;
/* first the houses: a shape they share with something else must stay readable */
inside(HOUSE_ROOT, true);
for (const g of likenesses.roofs()) thin(g, true);
for (const root of [dom, farDom, streetRoot, STATIC_ROOT, DRESSING, PINE, parkConifers, forest, ANIMAL_ROOT])
  inside(root);
for (const l of streetLamps) inside(l.o);
for (const b of bands) inside(b.set);
for (const g of likenesses.rest()) thin(g);
clearWorkshop();

/* ---------- one program for one surface ----------
   three.js compiles a surface once for single meshes, once for instanced ones and once more for tinted instances. A single
   mesh is an instanced one with one instance, and an untinted one is tinted white: seen like that, the oak of a table and
   the oak of a hundred chair legs share a program, and so do most surfaces that differ only in their pictures. */
const HERE = new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), 16),
  WHITE = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3, false, 1 << 24); // one value for all of them
scene.traverse(o => {
  if (!o.isMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.material.isMeshStandardMaterial) return;
  if (!o.isInstancedMesh)
    Object.assign(o, { isInstancedMesh: true, instanceMatrix: HERE, count: 1, morphTexture: null });
  o.instanceColor ||= WHITE;
});

/* ---------- pictures ---------- */
/* A phone never sees the finest step of a big picture. Needles and paving are painted to its measure in the first place */
const PHONE = IS_SMALL && IS_TOUCH,
  FITTED = new Set(['needles', 'foliage', 'greens', 'twigs', 'fan', 'fanPlaza', 'setts']);
const painted = image => image instanceof HTMLCanvasElement || image instanceof ImageData;
const empty = image => {
  if (image instanceof HTMLCanvasElement) image.width = image.height = 0;
};
export const pictures = new Set();
const waiting = new Map(); // how many textures still have to send the same picture
export function thinPictures(root) {
  root.traverse(o => {
    for (const m of [].concat(o.material || []))
      for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u?.value)]) {
        if (!v?.isTexture || pictures.has(v) || !painted(v.image) || v.userData.redrawn) continue;
        pictures.add(v);
        const s = v.source;
        waiting.set(s, (waiting.get(s) || 0) + 1);
        if (PHONE && v.image.width >= 1024 && !FITTED.has(m.name)) s.data = halved(v.image);
        v.onUpdate = () => {
          v.onUpdate = null;
          waiting.set(s, waiting.get(s) - 1);
          if (waiting.get(s)) return;
          const { width, height } = s.data;
          empty(s.data);
          s.data = { width, height };
        };
      }
  });
}
function halved(from) {
  const c = document.createElement('canvas');
  c.width = from.width / 2;
  c.height = from.height / 2;
  const g = c.getContext('2d');
  let source = from;
  if (from instanceof ImageData) {
    source = document.createElement('canvas');
    source.width = from.width;
    source.height = from.height;
    source.getContext('2d').putImageData(from, 0, 0);
  }
  g.imageSmoothingQuality = 'high';
  g.drawImage(source, 0, 0, c.width, c.height);
  empty(source);
  return c;
}
thinPictures(scene);

/* What the graphics card forgets cannot be sent again. It forgets when a phone has been in a pocket for a long time or a
   driver has been restarted, and then the evening goes on from the last saved page. */
canvas.addEventListener('webglcontextrestored', () => location.reload());
