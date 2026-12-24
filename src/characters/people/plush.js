/* Soft toys: shapes made with the town's Batch, dressed in the people's material. A toy has one row of colours like a
   person, no joints of its own, and as many pieces as it likes. */
import * as THREE from 'three';
import { PEOPLE_MAT } from './fabric.js';
import { posed } from './crowd.js';
import { FACE_TEXEL, KIND, RIG_TEXELS, TONE_TEXELS } from './skeleton.js';

const STILL = new THREE.InstancedBufferAttribute(
  new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  16
);
export function plush() {
  const rig = new Float32Array(RIG_TEXELS * 4),
    tones = new Float32Array(TONE_TEXELS * 4),
    rows = new THREE.InstancedBufferAttribute(new Float32Array([-1]), 1),
    slots = new Map(),
    p = { rig, tones, row: -1, used: -1, inBatch: false, mesh: { count: 0 } };
  rig[0] = rig[5] = rig[10] = 1; // the one joint stays where it is
  rig[(FACE_TEXEL + 2) * 4 + 3] = 1;
  const slot = (r, g, b) => {
    const key = r.toFixed(4) + g.toFixed(4) + b.toFixed(4);
    let s = slots.get(key);
    if (s === undefined) {
      s = Math.min(slots.size, TONE_TEXELS - 4);
      slots.set(key, s);
      tones.set([r, g, b, 1], s * 4);
    }
    return s;
  };
  return {
    add(batch) {
      const n = batch.g.length,
        mat = new Uint8Array(n * 4),
        skin = new Uint8Array(n * 4),
        uv = new Float32Array(n * 2),
        { p: P, n: N, c: C, g: glow } = batch;
      for (let i = 0; i < n; i++) {
        const r = C[i * 3],
          g = C[i * 3 + 1],
          b = C[i * 3 + 2],
          bright = Math.max(r, g, b),
          /* what glows is a lamp, what is nearly black is a button, the rest is felt */
          kind = glow[i] > 0.25 ? KIND.glow : bright < 0.05 ? KIND.gloss : KIND.felt;
        mat[i * 4] = kind;
        mat[i * 4 + 1] = slot(r, g, b);
        mat[i * 4 + 2] = 128;
        mat[i * 4 + 3] = Math.min(255, glow[i] * 90);
        skin[i * 4] = 255;
        const flat = Math.abs(N[i * 3 + 1]) > 0.75;
        uv[i * 2] = (P[i * 3] + (flat ? 0 : P[i * 3 + 2])) / 0.24;
        uv[i * 2 + 1] = (flat ? P[i * 3 + 2] : P[i * 3 + 1]) / 0.24;
      }
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      q.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      q.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
      q.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(n * 4), 4));
      q.setAttribute('aSkin', new THREE.BufferAttribute(skin, 4, true));
      q.setAttribute('aRow', rows);
      q.computeBoundingSphere();
      const m = new THREE.InstancedMesh(q, PEOPLE_MAT, 1);
      m.instanceMatrix = STILL;
      m.boundingSphere = q.boundingSphere;
      m.receiveShadow = true;
      return m;
    },
    /* keep the row while the toy is out of its box */
    wake() {
      posed(p);
      if (rows.array[0] === p.row) return;
      rows.array[0] = p.row;
      rows.needsUpdate = true;
    }
  };
}
