import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { G, TAU, damp, lerp } from '../../core/kit.js';
import { blocked, colCircle } from '../../core/collision.js';
import { Vec, sources } from '../../engine/lighting.js';
import { warmGlow } from '../../world/christmas-tree.js';
import { GAZEBO } from '../../world/parks.js';
import { player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { toast } from '../../ui/hud.js';
import { dust } from '../../spectacle/trails.js';
import { STORY, wait } from '../clock.js';
import { shot } from '../camera.js';
import { hold, release, say } from '../dialogue.js';
import { setGoal, spot, unspot } from '../goals.js';
import { putPlayer, walkTo } from '../blocking.js';
import { save } from '../save.js';
import { chord, dieSound, kindle } from '../score.js';
import { GL } from '../glim.js';
import { gain } from '../keepsakes.js';
import { CAST, PROPS, prop } from '../cast.js';
import { memory } from './memories.js';
import { openGoal } from './fawn.js';

/* ----- c · 凉亭里的风 ----- */
export const RINGL = { list: [], s: [0, 1, 0, 0, 1], moves: 0, busy: false, made: false };
export function ringMake() {
  if (RINGL.made) return;
  RINGL.made = true;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 5 + Math.PI,
      x = GAZEBO.x + Math.cos(a) * 5.5,
      z = GAZEBO.z + Math.sin(a) * 5.5;
    prop(
      b => {
        b.add(G.cylL, 0, 0.55, 0, 0.07, 1.1, 0.07, 0x3b3138);
        b.add(G.cyl, 0, 0.04, 0, 0.26, 0.08, 0.26, 0x2c252b);
        b.add(G.box, 0, 1.14, 0, 0.4, 0.05, 0.4, 0x3b3138);
        for (const [p, q] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1]
        ])
          b.add(G.box, p * 0.17, 1.42, q * 0.17, 0.035, 0.52, 0.035, 0x3b3138);
        b.add(G.coneL, 0, 1.8, 0, 0.34, 0.26, 0.34, 0x3b3138, { ry: Math.PI / 4 });
        b.add(G.sphL, 0, 1.95, 0, 0.16, 0.06, 0.16, 0xf4f7ff);
        b.add(G.cylL, 0, 1.27, 0, 0.07, 0.2, 0.07, 0xfff2da);
      },
      x,
      0,
      z,
      -a
    );
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlow,
        color: 0xffb45a,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0
      })
    );
    m.position.set(x, 1.44, z);
    m.scale.setScalar(2);
    PROPS.add(m);
    const fl = prop(
      b => {
        b.add(G.sphL, 0, 0, 0, 0.05, 0.1, 0.05, 0xffd070, { glow: 1.6 });
        b.add(G.coneL, 0, 0.1, 0, 0.035, 0.12, 0.035, 0xffa040, { glow: 1.5 });
      },
      x,
      1.45,
      z
    );
    const src = {
      p: new Vec(x, 1.6, z),
      color: new THREE.Color(0xffa850),
      i: 0,
      dist: 9,
      decay: 1.6,
      kind: 'ring',
      owner: null,
      weight: 0
    };
    sources.push(src);
    colCircle(x, z, 0.28, 'ring');
    RINGL.list.push({ x, z, m, fl, src, k: 0 });
  }
}
export function ringStep(dt, t) {
  if (!RINGL.made) return;
  RINGL.list.forEach((l, i) => {
    l.k = damp(l.k, RINGL.s[i], 6, dt);
    l.m.material.opacity = l.k * (0.85 + 0.12 * Math.sin(t * 7 + i * 2));
    l.fl.visible = l.k > 0.3;
    l.src.i = 9 * l.k;
  });
}
const ringSolve = s => {
  for (let n = 0; n <= 5; n++)
    for (let m = 0; m < 32; m++) {
      const p = [0, 1, 2, 3, 4].filter(i => (m >> i) & 1);
      if (p.length !== n) continue;
      const q = s.slice();
      for (const i of p) for (const j of [i, (i + 1) % 5, (i + 4) % 5]) q[j] ^= 1;
      if (q.every(Boolean)) return p;
    }
  return [];
};
function gazStage() {
  ringMake();
  const L = CAST.lady,
    M = CAST.man;
  L.quiet = M.quiet = true;
  L.sp = spot({ n: L, r: 3.2, zh: '跟凉亭里的夫妇说话', en: 'Talk to the couple', btn: ['说话', 'Talk'], fn: gazTalk });
  if (STORY.done.gazMet) ringOpen();
}
async function gazTalk() {
  const L = CAST.lady,
    M = CAST.man;
  hold();
  const n = innerWidth < innerHeight;
  shot(
    new Vec(GAZEBO.x + (n ? 3.1 : 2.5), 1.8, GAZEBO.z - (n ? 2.6 : 1.5)),
    new Vec(GAZEBO.x - 0.65, n ? 0.85 : 1.08, GAZEBO.z + 0.75),
    1.3
  );
  await walkTo(GAZEBO.x + 0.55, GAZEBO.z + 1.95, 2.4, -2.2);
  await wait(0.5);
  if (!STORY.done.gazMet) {
    await say(
      'lady',
      '我们每年平安夜都来这里坐着。二十年了。',
      'We come and sit here every Christmas Eve. Twenty years now.',
      { nat: 'On vient ici chaque année. Vingt ans déjà.' }
    );
    await say(
      'man',
      '二十年前，我在这里挂了五盏灯，跟她求婚。',
      'Twenty years ago I hung five lanterns here and asked her to marry me.',
      { nat: 'J’avais accroché cinq lanternes, et je lui ai demandé sa main.' }
    );
    await say(
      'lady',
      '今晚的风不讲道理。点亮一盏，它就去招惹旁边的两盏。',
      'The wind has no manners tonight. Light one, and it meddles with the two beside it.',
      { nat: 'Ce soir, le vent se mêle de tout.' }
    );
    await say('lady', '我只想再看一次，五盏一起亮。', 'I only want to see all five lit together, once more.', {
      nat: 'Je voudrais les revoir toutes les cinq.'
    });
    STORY.done.gazMet = true;
    save();
    release();
    ringOpen();
    return;
  }
  await say('man', '不急。我们坐着等。', 'No hurry. We’ll sit and wait.', { nat: 'Rien ne presse.' });
  release();
}
function ringOpen() {
  if (RINGL.list[0].sp) return;
  RINGL.list.forEach((l, i) => {
    l.sp = spot({
      x: l.x,
      z: l.z,
      r: 1.75,
      zh: '碰一碰这盏灯',
      en: 'Touch the lantern',
      btn: ['点灯', 'Light'],
      if: () => !RINGL.busy && !STORY.done.warm,
      fn: () => ringTouch(i)
    });
  });
  STORY.wish = 'ring';
  ringGoal();
}
function ringGoal() {
  setGoal('让五盏灯同时亮着', 'Get all five lanterns lit at once', () => RINGL.list.filter((l, i) => !RINGL.s[i]), {
    path: false
  });
}
async function ringTouch(i) {
  const n = [i, (i + 1) % 5, (i + 4) % 5];
  RINGL.busy = true;
  RINGL.moves++;
  player.castT = 0.55;
  const l = RINGL.list[i];
  for (const j of n) {
    await wait(j === i ? 0.16 : 0.14);
    RINGL.s[j] ^= 1;
    const b = RINGL.list[j];
    if (RINGL.s[j]) {
      kindle(j + RINGL.s.reduce((a, v) => a + v, 0), 0.09);
      sparkle(b.x, 1.6, b.z, 9, [1, 0.75, 0.35]);
    } else dieSound();
    if (j !== i)
      for (let k = 0; k < 14; k++) {
        const u = k / 14;
        dust(
          lerp(l.x, b.x, u),
          1.45 + Math.sin(u * 3) * 0.4,
          lerp(l.z, b.z, u),
          (b.x - l.x) * 0.3,
          0.1,
          (b.z - l.z) * 0.3,
          0.8,
          0.09,
          [0.8, 0.9, 1]
        );
      }
  }
  RINGL.busy = false;
  if (RINGL.s.every(Boolean)) {
    for (const q of RINGL.list) unspot(q.sp);
    return gazDone();
  }
  if (RINGL.moves >= 9 && RINGL.moves % 2 === 1) {
    const p = ringSolve(RINGL.s)[0],
      q = RINGL.list[p];
    GL.at = new Vec(q.x, 2.2, q.z);
    toast(
      '<span class="zh">小光：要不要试试我停着的这一盏？</span><span class="en">Glim: What about the one I’m hovering over?</span>',
      3600
    );
    setTimeout(() => {
      GL.at = null;
    }, 6000);
  }
}
/* far enough back to see all five, from a side where no fir stands in front of the lens */
function aside() {
  for (const a of [0.77, 0.45, 1.1, 0.15, 1.4, -0.3, -0.7, 1.8]) {
    const x = Math.sin(a),
      z = Math.cos(a);
    if ([6.6, 8.2, 9.8, 11].every(r => !blocked(GAZEBO.x + x * r, GAZEBO.z + z * r, 2.3)))
      return new Vec(GAZEBO.x + x * 10.8, 3.2, GAZEBO.z + z * 10.8);
  }
  return new Vec(GAZEBO.x + 7.5, 3.2, GAZEBO.z + 7.8);
}
async function gazDone() {
  hold();
  unspot(CAST.lady.sp);
  chord(['F4', 'A4', 'C5', 'F5'], 0.06, 0.08);
  shot(aside(), new Vec(GAZEBO.x, 1.5, GAZEBO.z), 2.6);
  await wait(2.4);
  for (const q of RINGL.list) sparkle(q.x, 1.7, q.z, 12, [1, 0.8, 0.4]);
  CAST.lady.c.happyT = CAST.man.c.happyT = 5;
  await say('lady', '……跟那年，一模一样。', '…Exactly like that year.', { nat: 'Exactement comme cette année-là.' });
  await say(
    'man',
    '那年有个人帮过我。我一直想说声谢谢，却想不起他的脸。',
    'Someone helped me that night. I’ve always wanted to say thank you, but I can’t recall the face.',
    { nat: 'Quelqu’un m’a aidé. Je n’ai jamais pu lui dire merci.' }
  );
  putPlayer(GAZEBO.x + 0.35, GAZEBO.z + 1.5, -2.1);
  shot(new Vec(GAZEBO.x + 2.5, 1.75, GAZEBO.z - 1.3), new Vec(GAZEBO.x - 0.6, 1.1, GAZEBO.z + 0.7), 0);
  await say('man', '把手给我。你的手怎么这么凉？', 'Give me your hand. Why is it so cold?', {
    nat: 'Donnez-moi la main. Pourquoi est-elle si froide ?'
  });
  await memory('warm');
  await gain('warm');
  await say('glim', '你的手，暖了。', 'Your hands are warm.');
  CAST.lady.quiet = CAST.man.quiet = false;
  release();
  save();
  openGoal();
}

/* reached from modules that load before this one */
provide({
  ringGoal,
  gazStage
});
