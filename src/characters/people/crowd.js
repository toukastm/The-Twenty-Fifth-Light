/* Who is drawn, and how. Everybody in sight has a row in the two data textures. Near the lens a person is a mesh of their
   own (one draw); everybody else, in a coarser cut of the same clothes, is one batched draw. Close meshes are sewn when somebody comes near, a few
   at a time, and unpicked again when they have been away for a while. */
import * as THREE from 'three';
import { late } from '../../core/late.js';
import { scene } from '../../world/map.js';
import { camera, perf } from '../../engine/renderer.js';
import { PEOPLE_MAT, RIG_TEX, ROWS, TONE_TEX } from './fabric.js';
import { figureGeometry } from './figure.js';
import { FACE_TEXEL, RIG_TEXELS, TONE_TEXELS } from './skeleton.js';

export const EVERYBODY = [];
const RIG = RIG_TEX.image.data,
  TONES = TONE_TEX.image.data,
  RW = RIG_TEXELS * 4,
  TW = TONE_TEXELS * 4,
  owners = new Array(ROWS).fill(null),
  KEEP = 26; // how many close meshes are kept at once
let stamp = 0,
  freed = 0,
  far = 0;
const one = new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), 16),
  REACH = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);

function release(p) {
  if (p.row >= 0) {
    owners[p.row] = null;
    if (p.inBatch) batch(p, false);
    p.row = -1;
  }
}
function row(p) {
  p.used = stamp;
  if (p.row >= 0) return true;
  let best = -1,
    oldest = stamp;
  for (let i = 0; i < ROWS; i++) {
    const o = owners[i];
    if (!o) {
      best = i;
      break;
    }
    if (o.used < oldest) {
      oldest = o.used;
      best = i;
    }
  }
  if (best < 0) return false;
  if (owners[best]) release(owners[best]);
  owners[best] = p;
  p.row = best;
  TONES.set(p.tones, best * TW);
  TONE_TEX.needsUpdate = true;
  RIG.set(p.rig, best * RW);
  RIG_TEX.needsUpdate = true;
  number(p);
  return true;
}
/* tell the close mesh which row is its own */
function number(p) {
  if (!p.mesh.count || p.row < 0) return;
  const a = p.mesh.geometry.attributes.aRow;
  if (a.array[0] === p.row) return;
  a.array[0] = p.row;
  a.needsUpdate = true;
}
/* the pose has changed */
export function posed(p) {
  if (!row(p)) return;
  RIG.set(p.rig, p.row * RW);
  RIG_TEX.needsUpdate = true;
}
/* the colours have changed */
export function dyed(p) {
  if (p.row < 0) return;
  TONES.set(p.tones, p.row * TW);
  TONE_TEX.needsUpdate = true;
}
/* a new person: rig and tones are their own copies, so a row can be taken away and given back */
export function enlist(p) {
  p.rig = new Float32Array(RW);
  p.tones = new Float32Array(TW);
  p.rig[(FACE_TEXEL + 2) * 4 + 3] = 1;
  p.row = -1;
  p.used = -1;
  p.near = false;
  p.farShape = -1;
  const m = (p.mesh = new THREE.InstancedMesh(undefined, PEOPLE_MAT, 0));
  m.instanceMatrix = one;
  m.boundingSphere = REACH;
  m.name = 'person';
  m.receiveShadow = true;
  m.visible = false;
  m.matrixAutoUpdate = false;
  /* it hangs under the body, so that hiding the body hides it, but the joints already carry the body's own movement */
  m.updateMatrixWorld = function () {
    this.matrixWorld.copy(p.root.matrixWorld);
  };
  m.updateWorldMatrix = function (parents) {
    if (parents) p.root.updateWorldMatrix(true, false);
    this.matrixWorld.copy(p.root.matrixWorld);
  };
  EVERYBODY.push(p);
}
function sewn(p) {
  if (p.mesh.count) return;
  const g = figureGeometry(p.look, p.shape, 1);
  g.setAttribute('aRow', new THREE.InstancedBufferAttribute(new Float32Array([-1]), 1));
  g.boundingSphere = REACH;
  p.mesh.geometry.dispose();
  p.mesh.geometry = g;
  p.mesh.count = 1;
  number(p);
}
export function unpick(p) {
  if (!p.mesh.count) return;
  p.mesh.geometry.dispose();
  p.mesh.count = 0;
  p.mesh.visible = false;
}
/* cut every pattern anybody wears ahead of time, one person after another: the first of a kind costs a frame */
export function* cutPatterns() {
  for (const p of [...EVERYBODY]) {
    figureGeometry(p.look, p.shape, 1).dispose();
    yield;
    coarse(p);
    yield;
  }
}
/* leave for good (or until somebody updates them again) */
export function dismiss(p) {
  release(p);
  unpick(p);
  const i = EVERYBODY.indexOf(p);
  if (i >= 0) EVERYBODY.splice(i, 1);
}
/* somebody in a scene of their own (a memory, the desk, a sleigh far away) is always drawn close */
export function upClose(p) {
  sewn(p);
  p.near = true;
  p.mesh.visible = true;
  p.nearAt = stamp;
}

/* ---------- the rest of the town ---------- */
/* room for the two hundred who live here, each in clothes of their own; it grows if a story brings many more */
export const CROWD = new THREE.BatchedMesh(ROWS, 350000, 1400000, PEOPLE_MAT);
CROWD.name = 'townsfolk far away';
CROWD.frustumCulled = CROWD.perObjectFrustumCulled = CROWD.sortObjects = false;
CROWD.receiveShadow = true;
scene.add(CROWD);
/* one place in the batch for each row, empty until somebody far away takes it */
{
  const nobody = figureGeometry({ kind: 'snowman' }, { snow: true }, 0),
    id = CROWD.addGeometry(nobody);
  for (let i = 0; i < ROWS; i++) CROWD.setVisibleAt(CROWD.addInstance(id), false);
}
function coarse(p) {
  if (p.farShape >= 0) return p.farShape;
  const g = figureGeometry(p.look, p.shape, 0),
    v = g.attributes.position.count,
    i = g.index.count;
  if (CROWD.unusedVertexCount < v || CROWD.unusedIndexCount < i) {
    const has = CROWD.geometry;
    CROWD.setGeometrySize(Math.ceil(has.attributes.position.count * 1.25) + v, Math.ceil(has.index.count * 1.25) + i);
  }
  return (p.farShape = CROWD.addGeometry(g));
}

const _p = new THREE.Vector3(),
  IN_TOWN = o => {
    /* is every parent up to the town itself visible? 0: hidden, 1: in the town, −1: in another scene */
    let n = o;
    for (; n.parent; n = n.parent) if (!n.visible) return 0;
    return n === scene ? 1 : -1;
  };
export const closeRange = () => (perf.mode === 2 ? 24 : perf.tier === 2 ? 10 : perf.tier ? 14 : 18);
/* Called when the town is about to be drawn: by now everybody has moved and been culled. */
function muster() {
  stamp++;
  const R = closeRange();
  let budget = 1;
  far = 0;
  for (let i = 0; i < EVERYBODY.length; i++) {
    const p = EVERYBODY[i],
      seen = p.root.visible && p.body.visible && p.root.parent && IN_TOWN(p.root) === 1;
    if (!seen) {
      if (p.row >= 0 && p.inBatch) batch(p, false);
      continue;
    }
    p.root.updateWorldMatrix(true, false);
    const e = p.root.matrixWorld.elements,
      d = _p.set(e[12], e[13] + 1, e[14]).distanceTo(camera.position);
    let near = p.always || d < R + (p.near ? 1 : -1);
    if (near && !p.mesh.count) {
      /* somebody right in front of the lens cannot wait; the others take turns */
      if (p.always || d < 7 || budget > 0) {
        sewn(p);
        budget--;
      } else near = false;
    }
    if (!row(p)) continue;
    p.near = near;
    p.mesh.visible = near;
    if (near) {
      p.nearAt = stamp;
      if (p.inBatch) batch(p, false);
      p.mesh.updateMatrixWorld();
      continue;
    }
    if (!p.inBatch) batch(p, true);
    CROWD.setMatrixAt(p.row, p.root.matrixWorld);
    far++;
  }
  if (stamp - freed > 90) {
    freed = stamp;
    tidy();
  }
}
function batch(p, on) {
  if (on) CROWD.setGeometryIdAt(p.row, coarse(p));
  CROWD.setVisibleAt(p.row, on);
  p.inBatch = on;
}
/* let go of close meshes nobody has looked at for a while, oldest first, and of people who are no longer in any scene */
function tidy() {
  let kept = 0;
  for (let i = EVERYBODY.length - 1; i >= 0; i--) {
    const p = EVERYBODY[i];
    if (!p.root.parent) dismiss(p);
    else if (p.mesh.count) kept++;
  }
  while (kept > KEEP) {
    let old = null;
    for (const p of EVERYBODY)
      if (p.mesh.count && !p.near && IN_TOWN(p.root) >= 0 && (!old || (p.nearAt || 0) < (old.nearAt || 0))) old = p;
    if (!old) break;
    unpick(old);
    kept--;
  }
}
CROWD.updateMatrixWorld = function () {
  if (late.ALT) return;
  muster();
};
export const census = () => ({
  people: EVERYBODY.length,
  far,
  close: EVERYBODY.filter(p => p.near && p.mesh.visible && p.root.visible).length,
  sewn: EVERYBODY.filter(p => p.mesh.count).length,
  rows: owners.filter(Boolean).length
});
