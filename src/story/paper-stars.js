import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, Batch, G, MAT, _v3, damp } from '../core/kit.js';
import { blocked } from '../core/collision.js';
import { scene } from '../world/map.js';
import { camera } from '../engine/renderer.js';
import { Vec } from '../engine/lighting.js';
import { pavement } from '../world/streets.js';
import { GIFTS } from '../world/gifts.js';
import { blockAt } from '../world/houses.js';
import { P, player } from '../player/input.js';
import { ADD_MAT, _fy, pointPool, sparkle } from '../fx/particles.js';
import { cardBus, cel, ok } from '../audio/sound.js';
import { toast } from '../ui/hud.js';
import { TOUR } from '../spectacle/spectacle.js';
import { STORY } from './clock.js';
import { save } from './save.js';
import { NOTES } from './script-lines.js';
import { kindle } from './score.js';

/* ---------- paper stars ---------- */
export const PAPER = (() => {
  const geo = lit => {
    const b = new Batch(),
      g = lit ? 0.85 : 0,
      c = lit ? [0xffd27a, 0xff9a5a] : [0x8b93a6, 0x767e92];
    b.add(G.cylL, 0, 1.02, 0, 0.035, 2.04, 0.035, 0x4b3a30);
    b.add(G.sphL, 0, 0.03, 0, 0.19, 0.07, 0.19, 0xeef3ff);
    b.add(G.cylL, 0.17, 2.02, 0, 0.022, 0.36, 0.022, 0x4b3a30, { rz: Math.PI / 2 });
    b.add(G.cylL, 0.33, 1.96, 0, 0.008, 0.14, 0.008, 0x4b3a30);
    const o = [0.33, 1.62, 0];
    b.add(G.sphL, ...o, 0.13, 0.13, 0.13, c[0], { glow: g });
    const dirs = [];
    for (const y of [-1, 1]) dirs.push([0, y, 0]);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      dirs.push([Math.cos(a), 0, Math.sin(a)]);
    }
    for (const y of [-0.75, 0.75])
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        dirs.push([Math.cos(a) * 0.75, y, Math.sin(a) * 0.75]);
      }
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new Vec(0, 1, 0),
      sc = new Vec(0.062, 0.27, 0.062);
    dirs.forEach((d, i) => {
      const v = new Vec(...d).normalize();
      m.compose(new Vec(...o).addScaledVector(v, 0.2), q.setFromUnitVectors(up, v), sc);
      b.addM(G.coneL, m, c[i % 2], g, 0);
    });
    return b.geo();
  };
  const N = NOTES.length,
    off = new THREE.InstancedMesh(geo(false), MAT, N),
    on = new THREE.InstancedMesh(geo(true), MAT, N),
    halo = pointPool(N, ADD_MAT, [1, 0.72, 0.34]);
  off.frustumCulled = on.frustumCulled = false;
  off.receiveShadow = true;
  scene.add(off, on);
  const list = NOTES.map(([x, z, zh, en], i) => {
    let X = x,
      Z = z;
    search: for (let r = 0; r < 5; r += 0.5)
      for (let a = 0; a < 12; a++) {
        const px = x + Math.cos(a * 0.524) * r,
          pz = z + Math.sin(a * 0.524) * r;
        if (!blocked(px, pz, 0.5) && !blockAt(px, pz) && !GIFTS.some(g => Math.hypot(g.x - px, g.z - pz) < 1.6)) {
          X = px;
          Z = pz;
          break search;
        }
        if (r === 0) break;
      }
    return { i, x: X, z: Z, zh, en, lit: false, k: 0 };
  });
  return { off, on, halo, list, show: false };
})();
export const _pz = new THREE.Matrix4().makeScale(0, 0, 0),
  _pm = new THREE.Matrix4(),
  _pq = new THREE.Quaternion();
export function paperSync() {
  for (const s of PAPER.list) {
    _pm.compose(new Vec(s.x, pavement(s.x, s.z), s.z), _pq.setFromAxisAngle(_fy, s.i * 1.9), new Vec(1, 1, 1));
    PAPER.off.setMatrixAt(s.i, s.lit ? _pz : _pm);
    PAPER.on.setMatrixAt(s.i, s.lit ? _pm : _pz);
    const h = PAPER.halo,
      q = s.i;
    _v3.set(0.33, 1.62, 0).applyMatrix4(_pm);
    h.p[q * 3] = _v3.x;
    h.p[q * 3 + 1] = _v3.y;
    h.p[q * 3 + 2] = _v3.z;
    h.s[q] = 1.5;
    s.hy = _v3.y;
  }
  PAPER.off.instanceMatrix.needsUpdate = PAPER.on.instanceMatrix.needsUpdate = true;
  PAPER.halo.g.attributes.position.needsUpdate = PAPER.halo.g.attributes.sz.needsUpdate = true;
}
export function paperShow(v) {
  PAPER.show = v;
  PAPER.off.visible = PAPER.on.visible = PAPER.halo.pts.visible = v;
}
paperSync();
paperShow(false);
export const noteEl = $('#note');
live.noteT = 0;
function showNote(i, T = 8.5) {
  const n = NOTES[i];
  noteEl.innerHTML = '<em>12.' + String(i + 1).padStart(2, '0') + '</em><p>' + n[2] + '</p><small>' + n[3] + '</small>';
  noteEl.hidden = false;
  void noteEl.offsetWidth;
  noteEl.classList.add('on');
  live.noteT = T;
}
function lightPaper(s, quiet) {
  if (s.lit) return;
  s.lit = true;
  if (!STORY.stars.includes(s.i)) STORY.stars.push(s.i);
  paperSync();
  if (quiet) return;
  sparkle(s.x, s.hy, s.z, 26, [1, 0.82, 0.42]);
  kindle(STORY.stars.length, 0.1);
  if (ok()) cel(1567.98, 0.12, 0.05, 1.8, cardBus);
  showNote(s.i);
  starCount();
  save();
  if (STORY.stars.length === NOTES.length && !STORY.free)
    setTimeout(
      () =>
        toast(
          '<span class="zh">二十四盏都亮了。第二十五盏在哪里？</span><span class="en">All twenty-four are lit. Then where is the twenty-fifth?</span>',
          6000
        ),
      2500
    );
}
function starCount() {
  const n = STORY.stars.length;
  $('#starN').textContent = n;
  $('#stars').classList.remove('bump');
  void $('#stars').offsetWidth;
  $('#stars').classList.add('bump');
}
export function paperStep(dt, t) {
  if (!PAPER.show) return;
  const h = PAPER.halo;
  for (const s of PAPER.list) {
    s.k = damp(s.k, s.lit ? 1 : 0, 2.2, dt);
    const d = Math.hypot(s.x - camera.position.x, s.z - camera.position.z);
    h.a[s.i] = s.k * (0.8 + 0.15 * Math.sin(t * 2 + s.i)) * (d < 0.9 ? 0 : 1);
    if (!s.lit && !STORY.lock && !TOUR.lock && !P.house && Math.hypot(s.x - player.x, s.z - player.z) < 2.5)
      lightPaper(s);
  }
  h.g.attributes.a.needsUpdate = true;
}

/* reached from modules that load before this one */
provide({
  PAPER
});
