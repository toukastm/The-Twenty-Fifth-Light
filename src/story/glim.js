import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { damp } from '../core/kit.js';
import { scene } from '../world/map.js';
import { Vec, sources } from '../engine/lighting.js';
import { warmGlow } from '../world/christmas-tree.js';
import { P, player } from '../player/input.js';
import { dust } from '../spectacle/trails.js';
import { STAR_G } from '../magic/wand.js';
import { STORY } from './clock.js';
import { TALK, dlg } from './dialogue.js';
import { goalPoints } from './goals.js';
import { rnd } from './score.js';

/* ---------- Glim ---------- */
export const GL = {
  g: new THREE.Group(),
  on: false,
  p: new Vec(0, 2, 120),
  v: new Vec(),
  at: null,
  k: 0,
  src: null,
  tr: 0,
  big: 1
};
{
  const core = new THREE.Mesh(STAR_G, new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
  core.scale.setScalar(0.085);
  GL.core = core;
  const s = (sc, o, c) => {
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlow,
        color: c,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: o,
        fog: false
      })
    );
    m.scale.setScalar(sc);
    return m;
  };
  GL.halo = s(0.95, 0.9, 0xffe6b0);
  GL.wide = s(2.7, 0.26, 0xffc679);
  GL.g.add(core, GL.halo, GL.wide);
  GL.g.visible = false;
  scene.add(GL.g);
  GL.src = {
    p: GL.p,
    color: new THREE.Color(0xffd28a),
    i: 7,
    dist: 11,
    decay: 1.7,
    kind: 'glim',
    owner: null,
    weight: 0
  };
  sources.push(GL.src);
}
export function glimStep(dt, t) {
  if (!GL.on) {
    GL.k = damp(GL.k, 0, 5, dt);
    if (GL.k < 0.01) {
      GL.g.visible = false;
      return;
    }
  } else GL.k = damp(GL.k, 1, 4, dt);
  GL.g.visible = true;
  if (GL.at) _gv.copy(typeof GL.at === 'function' ? GL.at() : GL.at);
  else {
    const g = goalPoints()[0];
    let a = player.yaw - 1.15,
      r = 0.82,
      y = 1.78;
    if (STORY.lock) {
      a = player.yaw - 2.15;
      r = 0.72;
      y = 2.2;
    }
    if (g && !P.house && !STORY.lock) {
      const d = Math.hypot(g.x - player.x, g.z - player.z);
      if (d > 4 && (Math.sin(t * 0.7) > 0.2 || !STORY.can.hear)) {
        const q = late.PATHS.pts[3] || g;
        a = Math.atan2(q.x - player.x, q.z - player.z);
        r = 1.55;
      }
    }
    _gv.set(player.x + Math.sin(a) * r, P.baseShow + player.y + y, player.z + Math.cos(a) * r);
  }
  _gv.y += Math.sin(t * 2.3) * 0.07;
  _gv.x += Math.sin(t * 1.7) * 0.05;
  if (GL.p.distanceTo(_gv) > 26 && !GL.at) GL.p.copy(_gv);
  GL.p.lerp(_gv, 1 - Math.exp(-(GL.at ? 3.2 : 4.2) * dt));
  GL.g.position.copy(GL.p);
  GL.core.rotation.y = t * 1.6;
  GL.core.rotation.z = Math.sin(t * 1.3) * 0.3;
  const talk = TALK.open && dlg.dataset.who === 'glim' && TALK.n < TALK.full.length ? 0.18 * Math.sin(t * 19) : 0,
    b = GL.big * GL.k * (1 + 0.06 * Math.sin(t * 5.1) + talk);
  GL.halo.scale.setScalar(0.95 * b);
  GL.wide.scale.setScalar(2.7 * b);
  GL.core.scale.setScalar(0.085 * b);
  GL.src.i = 7 * b;
  GL.tr -= dt;
  if (GL.tr < 0 && GL.k > 0.5) {
    GL.tr = 0.07;
    dust(
      GL.p.x + rnd(-0.05, 0.05),
      GL.p.y + rnd(-0.05, 0.05),
      GL.p.z + rnd(-0.05, 0.05),
      rnd(-0.1, 0.1),
      rnd(-0.25, 0),
      rnd(-0.1, 0.1),
      rnd(0.5, 1.1),
      rnd(0.05, 0.11),
      [1, 0.84, 0.5]
    );
  }
}
export const _gv = new Vec();

/* reached from modules that load before this one */
provide({
  GL
});
