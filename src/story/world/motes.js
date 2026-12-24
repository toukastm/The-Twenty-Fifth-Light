import * as THREE from 'three';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { pointPool } from '../../fx/particles.js';

/** a ring of n small lights that fly, fall and go out. When it is full the oldest gives up its place */
export class Motes {
  constructor(n, material, parent) {
    this.pool = pointPool(n, material, [1, 1, 1]);
    parent.add(this.pool.pts);
    for (const k of ['position', 'a', 'sz', 'color']) this.pool.g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.n = n;
    this.next = 0;
    this.v = new Float32Array(n * 5); // velocity, life left, weight
    this.alive = 0;
  }
  add(x, y, z, vx, vy, vz, life, size, c, weight = 1) {
    const i = this.next++ % this.n,
      j = i * 3,
      k = i * 5,
      { p, a, s, c: col } = this.pool,
      v = this.v;
    p[j] = x;
    p[j + 1] = y;
    p[j + 2] = z;
    col[j] = c[0];
    col[j + 1] = c[1];
    col[j + 2] = c[2];
    s[i] = size;
    a[i] = 1;
    v[k] = vx;
    v[k + 1] = vy;
    v[k + 2] = vz;
    v[k + 3] = life;
    v[k + 4] = weight;
    this.alive = Math.max(this.alive, life);
  }
  step(dt) {
    if (this.alive <= 0) return (this.pool.pts.visible = false);
    this.alive -= dt;
    this.pool.pts.visible = true;
    const { p, a, g } = this.pool,
      v = this.v,
      drag = Math.exp(-0.9 * dt);
    for (let i = 0, j = 0, k = 0; i < this.n; i++, j += 3, k += 5) {
      const L = v[k + 3];
      if (L <= 0) {
        a[i] = 0;
        continue;
      }
      v[k + 3] = L - dt;
      v[k] *= drag;
      v[k + 1] = v[k + 1] * drag - 9 * dt * v[k + 4];
      v[k + 2] *= drag;
      p[j] += v[k] * dt;
      p[j + 1] += v[k + 1] * dt;
      p[j + 2] += v[k + 2] * dt;
      a[i] = Math.min(1, L * 1.5) * (0.55 + 0.45 * Math.sin(i * 2.7 + L * 19));
    }
    g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true;
    g.attributes.sz.needsUpdate = g.attributes.color.needsUpdate = true;
  }
}
