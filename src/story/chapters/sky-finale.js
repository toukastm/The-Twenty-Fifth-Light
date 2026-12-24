import * as THREE from 'three';
import { late } from '../../core/late.js';
import { live } from '../../core/live.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { Batch, G, MAT, TAU, clamp, damp, lerp } from '../../core/kit.js';
import { blocked } from '../../core/collision.js';
import { scene } from '../../world/map.js';
import { Vec } from '../../engine/lighting.js';
import { P, player } from '../../player/input.js';
import { ADD_MAT, _fy, pointPool, sparkle } from '../../fx/particles.js';
import { cardBus, cel, chime, ok } from '../../audio/sound.js';
import { NOTE } from '../../audio/music.js';
import { TOUR } from '../../spectacle/spectacle.js';
import { STORY, ease, tween, wait } from '../clock.js';
import { shot } from '../camera.js';
import { cap, hold, release, say } from '../dialogue.js';
import { save } from '../save.js';
import { NOTES } from '../script-lines.js';
import { glimSound, music } from '../score.js';
import { PAPER, _pm, _pq, noteEl } from '../paper-stars.js';
import { STAR_W } from './star.js';

/* ---------- all twenty-four paper stars found: they gather over the tree, and the twenty-fifth comes to you ---------- */
const SKY = (() => {
  const b = new Batch(),
    c = [0xffd27a, 0xff9a5a],
    dirs = [
      [0, 1, 0],
      [0, -1, 0]
    ];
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
  b.add(G.sphL, 0, 0, 0, 0.13, 0.13, 0.13, c[0], { glow: 0.9 });
  dirs.forEach((d, i) => {
    const v = new Vec(...d).normalize();
    m.compose(v.clone().multiplyScalar(0.2), q.setFromUnitVectors(up, v), sc);
    b.addM(G.coneL, m, c[i % 2], 0.9, 0);
  });
  const im = new THREE.InstancedMesh(b.geo(), MAT, 25),
    hl = pointPool(25, ADD_MAT, [1, 0.72, 0.34]);
  im.frustumCulled = false;
  scene.add(im);
  im.visible = hl.pts.visible = false;
  return { im, hl, k: new Float32Array(25), on: false, busy: false, p: new Vec() };
})();
const _kv = new Vec(),
  _ks = new Vec();
export function skyStep(dt, t) {
  const S = SKY;
  if (STORY.free && STORY.done.sky && !S.on) {
    S.on = true;
    S.k.fill(1);
    S.p.copy(STAR_W);
  }
  const v = S.on && STORY.free && !P.dom;
  S.im.visible = S.hl.pts.visible = v;
  if (v) {
    const h = S.hl;
    for (let i = 0; i < 25; i++) {
      const k = S.k[i],
        e = ease(clamp(k, 0, 1));
      let z = 1.9;
      if (i < 24) {
        const s = PAPER.list[i],
          a = (i / 24) * TAU + t * 0.07,
          R = 5.6;
        _kv.set(
          STAR_W.x + Math.cos(a) * R,
          STAR_W.y - 2.1 + Math.sin(a * 3 + t * 0.5) * 0.45,
          STAR_W.z + Math.sin(a) * R
        );
        _kv.set(lerp(s.x, _kv.x, e), lerp(s.hy, _kv.y, e) + Math.sin(Math.PI * e) * 9, lerp(s.z, _kv.z, e));
      } else {
        const a = player.yaw + 2.4,
          tx = player.x + Math.sin(a) * 0.5,
          tz = player.z + Math.cos(a) * 0.5,
          ty = player.y + player.lift + 2.5 + Math.sin(t * 1.7) * 0.06;
        if (k >= 1 && !STORY.lock) {
          S.p.x = damp(S.p.x, tx, 5, dt);
          S.p.y = damp(S.p.y, ty, 5, dt);
          S.p.z = damp(S.p.z, tz, 5, dt);
          if (Math.hypot(S.p.x - tx, S.p.z - tz) > 12) S.p.set(tx, ty, tz);
        } else S.p.set(lerp(STAR_W.x, tx, e), lerp(STAR_W.y, ty, e) + Math.sin(Math.PI * e) * 2, lerp(STAR_W.z, tz, e));
        _kv.copy(S.p);
        z = 0.92;
      }
      const sh = k > 0.001 ? z * Math.min(1, k * 8) : 0,
        fp = i === 24 && live.FP ? 0 : 1;
      _pm.compose(_kv, _pq.setFromAxisAngle(_fy, t * 0.5 + i), _ks.setScalar(sh * fp));
      S.im.setMatrixAt(i, _pm);
      h.p[i * 3] = _kv.x;
      h.p[i * 3 + 1] = _kv.y;
      h.p[i * 3 + 2] = _kv.z;
      h.s[i] = i < 24 ? 3.4 : 1.5;
      h.a[i] = sh > 0 ? fp * (0.75 + 0.15 * Math.sin(t * 2 + i)) : 0;
    }
    S.im.instanceMatrix.needsUpdate = true;
    for (const q of ['position', 'sz', 'a']) h.g.attributes[q].needsUpdate = true;
  }
  if (
    STORY.free &&
    !STORY.done.sky &&
    !S.busy &&
    STORY.stars.length >= NOTES.length &&
    (STORY.done.book || (live.noteT > 0 && live.noteT < 3)) &&
    !STORY.lock &&
    !STORY.reading &&
    !TOUR.lock &&
    !P.house &&
    !P.dom &&
    live.started &&
    live.noteT < 3 &&
    late.bookEl.hidden
  )
    skyScene();
}
async function skyScene() {
  SKY.busy = true;
  hold();
  noteEl.classList.remove('on');
  live.noteT = 0;
  music('s-hope');
  await cap('二十四盏，全都找到了。', 'Twenty-four. You found every one.', 2.6);
  SKY.k.fill(0);
  SKY.on = true;
  shot(new Vec(13, 2, 34), new Vec(0, STAR_W.y * 0.42, 0), 0);
  shot(new Vec(9, 2.6, 30), new Vec(0, STAR_W.y * 0.62, 0), 8.5);
  const ph = [
    'G4',
    'A4',
    'G4',
    'E4',
    'G4',
    'A4',
    'G4',
    'E4',
    'D5',
    'D5',
    'B4',
    'C5',
    'C5',
    'G4',
    'A4',
    'A4',
    'C5',
    'B4',
    'A4',
    'G4',
    'A4',
    'G4',
    'E4',
    'C5'
  ];
  for (let i = 0; i < 24; i++)
    wait(0.3 + i * 0.17).then(() => {
      if (ok()) cel(NOTE(ph[i]), 0, 0.05, 2.6, cardBus);
      tween(
        3.6,
        u => {
          SKY.k[i] = Math.max(0.002, u);
        },
        x => x
      );
    });
  await wait(8.2);
  await cap(
    '它们离开了自己的路口，聚到树上来。',
    'They have left their corners of the town and gathered above the tree.',
    3.6
  );
  await cap('还差一盏。', 'Still one short.', 2.4);
  /* her face, with neither a wall behind the lens nor the post of the last paper star in front of it */
  let best = player.yaw,
    post = PAPER.list[0];
  const far = s => Math.hypot(s.x - player.x, s.z - player.z);
  for (const s of PAPER.list) if (far(s) < far(post)) post = s;
  const hides = a => {
    const dx = post.x - player.x,
      dz = post.z - player.z;
    return dx * Math.sin(a) + dz * Math.cos(a) > 0 && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 0.75;
  };
  for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
    const a = player.yaw + da;
    if (
      !hides(a) &&
      !hides(a + 0.12) &&
      [2, 3, 4, 5].every(r => !blocked(player.x + Math.sin(a) * r, player.z + Math.cos(a) * r, 0.3))
    ) {
      best = a;
      break;
    }
  }
  const by = P.baseShow,
    L = new Vec(player.x, by + 1.95, player.z);
  player.gaze = 0.4;
  shot(new Vec(player.x + Math.sin(best) * 4.9, by + 1.25, player.z + Math.cos(best) * 4.9), L, 0);
  shot(new Vec(player.x + Math.sin(best + 0.12) * 4, by + 1.4, player.z + Math.cos(best + 0.12) * 4), L, 9);
  glimSound();
  await tween(3.4, u => {
    SKY.k[24] = Math.max(0.002, u);
  });
  SKY.k[24] = 1;
  sparkle(player.x, by + 2.5, player.z, 22, [1, 0.82, 0.42]);
  chime();
  await wait(0.5);
  await say('glim', '第二十五盏灯，我一直不知道该挂在哪里。', 'The twenty-fifth light. I never knew where to hang it.');
  await say(
    'glim',
    '就挂在你这儿吧。这样你走到哪里，哪里就是亮的。',
    'Let’s hang it over you. Then wherever you go, it will be bright there.'
  );
  STORY.done.sky = true;
  player.gaze = 0;
  save();
  music('box');
  release();
}
