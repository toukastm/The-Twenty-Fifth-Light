import * as THREE from 'three';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { Batch, G, MAT } from '../core/kit.js';
import { scene } from '../world/map.js';
import { renderer } from '../engine/renderer.js';
import { Vec } from '../engine/lighting.js';
import { CHARS, Char } from '../characters/character.js';
import { SOFT_MAT } from '../fx/particles.js';
import { ease } from './clock.js';
import { altCam, setAlt } from './stage.js';
import { rnd } from './score.js';
import { FACE } from './wardrobe.js';

/* ---------- memory scenes: a small stage of their own, so they cost almost nothing to draw ---------- */
export const MEM = (() => {
  let S = null,
    cam,
    fire,
    actors = [],
    props = [],
    snowP,
    t0 = 0,
    move = null;
  const seen = new Vec(); // where this camera looks, and so where its lens is focused
  const key = new THREE.SpotLight(0xffdcae, 44, 40, 0.62, 0.9, 1.3);
  function build() {
    S = new THREE.Scene();
    S.background = new THREE.Color(0x0a1026);
    S.fog = new THREE.FogExp2(0x0a1026, 0.052);
    cam = altCam(38, 0.1, 120);
    S.add(new THREE.HemisphereLight(0x7f97dc, 0x3b2d4a, 0.95));
    key.position.set(3.4, 7.5, 5.2);
    key.target.position.set(0, 0.6, 0);
    S.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x9db8ff, 1.5);
    rim.position.set(-4, 4, -7);
    S.add(rim);
    fire = new THREE.PointLight(0xffa85a, 0, 9, 1.5);
    S.add(fire);
    const g = new Batch();
    g.add(G.cyl, 0, -0.06, 0, 15, 0.1, 15, 0xdfe7f8);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 3.6 + i * 0.36;
      g.add(G.sphL, Math.cos(a) * r, -0.12, Math.sin(a) * r, 1 + (i % 4) * 0.3, 0.28, 0.8 + (i % 3) * 0.3, 0xe9effb);
    }
    S.add(g.mesh(MAT));
    const N = 240,
      geo = new THREE.BufferGeometry(),
      p = new Float32Array(N * 3),
      a = new Float32Array(N).fill(0.8),
      s = new Float32Array(N),
      c = new Float32Array(N * 3).fill(1);
    for (let i = 0; i < N; i++) {
      p[i * 3] = rnd(-9, 9);
      p[i * 3 + 1] = rnd(0, 8);
      p[i * 3 + 2] = rnd(-8, 7);
      s[i] = rnd(0.03, 0.075);
    }
    for (const [k, v, n] of [
      ['position', p, 3],
      ['a', a, 1],
      ['sz', s, 1],
      ['color', c, 3]
    ])
      geo.setAttribute(k, new THREE.BufferAttribute(v, n));
    snowP = new THREE.Points(geo, SOFT_MAT);
    snowP.frustumCulled = false;
    S.add(snowP);
  }
  const M = {
    /* the empty stage, for the rehearsal (engine/warm.js) */
    premiere() {
      if (!S) build();
      return { scene: S, camera: cam };
    },
    get scene() {
      return S;
    },
    actor(look, x, z, yaw, pose) {
      const c = new Char(look);
      CHARS.splice(CHARS.indexOf(c), 1);
      scene.remove(c.root);
      S.add(c.root);
      c.place(x, z, yaw);
      c.pose = pose || null;
      actors.push(c);
      return c;
    },
    prop(fn, x = 0, z = 0, ry = 0) {
      const b = new Batch();
      fn(b);
      const m = b.mesh(MAT);
      m.position.set(x, 0, z);
      m.rotation.y = ry;
      m.updateMatrix();
      S.add(m);
      props.push(m);
      return m;
    },
    fire(x, y, z, i) {
      fire.position.set(x, y, z);
      fire.userData.i = i;
    },
    open() {
      if (!S) build();
      for (const c of actors) c.leave();
      for (const m of props) S.remove(m);
      actors = [];
      props = [];
      fire.userData.i = 0;
      move = null;
      document.body.classList.add('mem');
      renderer.toneMappingExposure = 1.15;
      setAlt({ scene: S, camera: cam, step: M.step, focus: seen });
      renderer.toneMappingExposure = 1.1;
    },
    cam(p0, l0, p1, l1, T) {
      move = { p0: new Vec(...p0), l0: new Vec(...l0), p1: new Vec(...p1), l1: new Vec(...l1), T, t: 0 };
      M.step(0);
    },
    step(dt) {
      t0 += dt;
      for (const c of actors) c.update(dt, 4);
      fire.intensity = (fire.userData.i || 0) * (1 + 0.07 * Math.sin(t0 * 9) + 0.05 * Math.sin(t0 * 13.7));
      const p = snowP.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * 0.55;
        if (y < 0) y = 8;
        p.setY(i, y);
      }
      p.needsUpdate = true;
      if (move) {
        move.t += dt;
        const u = ease(Math.min(1, move.t / move.T));
        cam.position.lerpVectors(move.p0, move.p1, u);
        cam.lookAt(seen.lerpVectors(move.l0, move.l1, u));
      }
      cam.updateMatrixWorld();
    },
    close() {
      document.body.classList.remove('mem');
      setAlt(null);
    }
  };
  return M;
})();
/* the one in red, always seen from behind */
export const RED = () => ({
  ...FACE,
  coat: 0xc22b30,
  hat: 'santa',
  hatCol: 0xc22b30,
  santaCoat: true,
  belt: true,
  trim: 0xf8f8fa,
  cuff: 0xf8f8fa,
  boots: 0x1e1c24,
  mitt: 0xf8f8fa,
  fluff: true,
  pants: 0xb02a30,
  coatStyle: 'duffle',
  scarf: null
});
