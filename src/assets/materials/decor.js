import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import { vec3 } from '../core/geometry.js';
const { hypot } = Math;

/* ---------- Greenery, ornaments, ribbons, gifts ---------- */

/** merge oriented cards into one geometry with rounded crown normals (for instancing whole trees) */
function bakeCards(F, geos) {
  let n = 0;
  for (const f of F) n += geos[f.k].count;
  const P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    T = new Float32Array(n * 2),
    C = new Float32Array(n * 3),
    Q = new Float32Array(n * 3),
    L = F.length && F[0].g !== undefined ? new Float32Array(n) : null,
    v = vec3(),
    c = vec3(),
    rd = vec3();
  let i = 0;
  for (const f of F) {
    const g = geos[f.k],
      nm = new THREE.Matrix3().getNormalMatrix(f.m);
    for (let j = 0; j < g.count; j++, i++) {
      v.set(g.p[j * 3], g.p[j * 3 + 1], g.p[j * 3 + 2]).applyMatrix4(f.m);
      c.set(g.n[j * 3], g.n[j * 3 + 1], g.n[j * 3 + 2])
        .applyMatrix3(nm)
        .normalize();
      rd.set(v.x, 0.42 * hypot(v.x, v.z) + 0.2, v.z).normalize();
      P.set([v.x, v.y, v.z], i * 3);
      Q.set([c.x, c.y, c.z], i * 3);
      rd.lerp(c, 0.5).normalize();
      N.set([rd.x, rd.y, rd.z], i * 3);
      T[i * 2] = g.t[j * 2];
      T[i * 2 + 1] = g.t[j * 2 + 1];
      C.set(f.c, i * 3);
      if (L) L[i] = f.g;
    }
  }
  const G = new THREE.BufferGeometry(),
    A = (k, a, s) => G.setAttribute(k, new THREE.BufferAttribute(a, s));
  A('position', P, 3);
  A('normal', N, 3);
  A('uv', T, 2);
  A('color', C, 3);
  A('aCN', Q, 3);
  if (L) A('aGlow', L, 1);
  G.computeBoundingSphere();
  G.computeBoundingBox();
  return G;
}

/* reached from modules that load before this one */
provide({
  bakeCards
});
