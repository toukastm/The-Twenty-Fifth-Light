import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, _s3, _v3, damp, dampAng } from '../../core/kit.js';
import { blocked, resolve } from '../../core/collision.js';
import { scene } from '../../world/map.js';
import { camera } from '../../engine/renderer.js';
import { Vec } from '../../engine/lighting.js';
import { pavement } from '../../world/streets.js';
import { blockAt } from '../../world/houses.js';
import { _sm } from '../../characters/character.js';
import { P, player } from '../../player/input.js';
import { _fq, _fy, sparkle } from '../../fx/particles.js';
import { chime, ok, sfxBus, tone } from '../../audio/sound.js';
import { toast } from '../../ui/hud.js';
import { clock } from '../../characters/behaviour.js';
import { SLEIGH } from '../../spectacle/sleigh.js';
import { TOUR } from '../../spectacle/spectacle.js';
import { STORY, until, wait } from '../clock.js';
import { ALT } from '../stage.js';
import { shot, twoShot } from '../camera.js';
import { choose, hold, release, say } from '../dialogue.js';
import { setGoal, spot, unspot } from '../goals.js';
import { converse, faceChar } from '../blocking.js';
import { save } from '../save.js';
import { at, rnd } from '../score.js';
import { townPath } from '../thread.js';
import { gain } from '../keepsakes.js';
import { CAST } from '../cast.js';
import { placeSleigh } from './prologue.js';
import { placeBei } from './letters.js';
import { memory } from './memories.js';

/* ---------- 第二章 · 三个愿望 (in any order) ---------- */
export function openStage() {
  STORY.phase = 'open';
  late.chenRoom();
  placeSleigh();
  placeBei();
  if (!STORY.done.brave) fawnStage();
  else fawnJoin();
  if (!STORY.done.voice) late.bellStage();
  if (!STORY.done.warm) late.gazStage();
  openGoal();
}
/* Three wishes in any order, and any of them may be left half done. The goal says what can be done where you are standing:
   close to the fawn, or to the five lanterns, it is about them; anywhere else it is the three threads again */
export function openGoal() {
  const n = ['brave', 'voice', 'warm'].filter(k => !STORY.done[k]).length;
  if (!n) return late.clockStage();
  STORY.wish = '';
  setGoal(
    '顺着金线，去听三个愿望（' + (3 - n) + '/3）',
    'Follow the golden threads to three wishes (' + (3 - n) + '/3)',
    () =>
      [!STORY.done.brave && fawnGoal(), !STORY.done.voice && CAST.ella, !STORY.done.warm && CAST.lady].filter(Boolean)
  );
}
function wishGoalStep() {
  if (STORY.phase !== 'open' || STORY.lock) return;
  const d = STORY.done,
    near = (q, m) => Math.hypot(q.x - player.x, q.z - player.z) < m,
    ring = d.gazMet && !d.warm && near(CAST.lady.c, STORY.wish === 'ring' ? 27 : 17),
    /* the fawn leads you half across the town, so it is only let go for somebody else who is waiting right here */
    fawn =
      d.fawnSeen &&
      !d.brave &&
      (STORY.wish === 'fawn'
        ? near(FAWN, 75) && (d.voice || !near(CAST.ella.c, 14)) && (d.warm || !near(CAST.lady.c, 14))
        : near(FAWN, 17)),
    want = ring ? 'ring' : fawn ? 'fawn' : '';
  if (want === STORY.wish) return;
  if (want === 'fawn') setFawnGoal();
  else if (want === 'ring') late.ringGoal();
  else openGoal();
  STORY.wish = want;
}

/* ----- a · 会发光的鼻子 ----- */
function fawnModel() {
  const g = SLEIGH.team[4].g.clone(true),
    bod = g.children[0];
  let head,
    legs = [];
  for (const o of bod.children) {
    if (o.isGroup) {
      let spr = false;
      o.traverse(c => {
        if (c.isSprite) spr = true;
      });
      if (spr) head = o;
      else legs.push({ hip: o, knee: o.children.find(c => c.isGroup), ph: [0, 0.5, 2.2, 2.7][legs.length] });
    }
  }
  const tack = bod.children.filter(o => o.isMesh && ['c62c2c', 'e2b65c'].includes(o.material.color.getHexString()));
  for (const o of head.children) if (o.isGroup) o.scale.setScalar(0.42);
  const glow = head.children.find(c => c.isSprite);
  glow.material = glow.material.clone();
  head.scale.setScalar(1.22);
  g.visible = true;
  g.scale.setScalar(0.56);
  g.position.set(0, 0, 0);
  const collar = tack.find(o => Math.abs(o.position.y - 1.27) < 0.01),
    strapM = collar && collar.material;
  for (const o of tack) o.visible = false;
  if (collar) {
    collar.visible = true;
    collar.material = bod.children[0].material;
  }
  return {
    g,
    bod,
    head,
    legs,
    glow,
    tack,
    ph: 0,
    dress() {
      for (const o of tack) o.visible = true;
      if (collar) collar.material = strapM;
    }
  };
}
export const FAWN = {
  m: null,
  x: 0,
  z: 0,
  y: 0,
  yaw: 0,
  st: 'off',
  t: 0,
  stage: 0,
  scare: 0,
  spd: 0,
  tx: 0,
  tz: 0,
  hop: 0,
  prints: [],
  look: 0
};
export const freeSpot = (x, z, r = 0.9) => {
  for (let q = 0; q < 9; q += 0.6)
    for (let a = 0; a < 14; a++) {
      const X = x + Math.cos(a * 0.45) * q,
        Z = z + Math.sin(a * 0.45) * q;
      if (!blocked(X, Z, r) && !blockAt(X, Z)) return { x: X, z: Z };
      if (!q) break;
    }
  return { x, z };
};
const FAWN_AT = [
  [-32, 47.2],
  [-4, 74],
  [32, 99.5]
].map(([x, z]) => freeSpot(x, z, 1.1));
const HOOF = new THREE.InstancedMesh(
  new THREE.CircleGeometry(0.085, 8).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: 0xff6a4a,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }),
  220
);
HOOF.count = 0;
HOOF.frustumCulled = false;
scene.add(HOOF);
let hoofN = 0;
function hoof(x, z, yaw) {
  for (const s of [-1, 1]) {
    _sm.compose(
      _v3.set(x + Math.cos(yaw) * s * 0.1, pavement(x, z) + 0.022, z - Math.sin(yaw) * s * 0.1),
      _fq.setFromAxisAngle(_fy, yaw),
      _s3.set(1, 1, 1.5)
    );
    HOOF.setMatrixAt(hoofN % 220, _sm);
    hoofN++;
  }
  HOOF.count = Math.min(220, hoofN);
  HOOF.instanceMatrix.needsUpdate = true;
}
const fawnGoal = () => (STORY.done.fawnSeen ? FAWN : CAST.kid);
function fawnMake() {
  if (FAWN.m) return;
  FAWN.m = fawnModel();
  scene.add(FAWN.m.g);
}
function fawnStage() {
  fawnMake();
  const k = CAST.kid;
  k.quiet = true;
  const s = FAWN_AT[0];
  Object.assign(FAWN, { x: s.x, z: s.z, st: STORY.done.fawnSeen ? 'graze' : 'wait', stage: 0, t: 2, yaw: 0 });
  if (!STORY.done.fawnSeen)
    k.sp = spot({ n: k, r: 3, zh: '跟孩子说话', en: 'Talk to the child', btn: ['说话', 'Talk'], fn: kidTalk });
}
async function kidTalk() {
  const k = CAST.kid;
  unspot(k.sp);
  hold();
  converse(k, 1, { h: 1.4 });
  await wait(0.6);
  await say('kid', '嘘！你会吓跑它的。', 'Shh! You’ll scare it away.');
  await say(
    'kid',
    '是一只小鹿。鼻子会发光，红红的。大家一看它，它就跑。',
    'It’s a little deer. Its nose glows, all red. Whenever somebody looks at it, it runs.'
  );
  await say(
    'kid',
    '我许的愿是，它不要再一个人躲着了。',
    'My wish is that it wouldn’t have to hide all by itself any more.'
  );
  shot(new Vec(FAWN.x + 4.6, 1.9, FAWN.z - 5), new Vec(FAWN.x, 0.7, FAWN.z), 2.2);
  await wait(2);
  await say(
    'kid',
    '我告诉你一个办法：它看你的时候，千万别动。等它低头了，再往前走。',
    'I’ll tell you a trick. When it’s looking at you, don’t move at all. When it puts its head down, take a few steps.'
  );
  STORY.done.fawnSeen = true;
  FAWN.st = 'graze';
  FAWN.t = 2.5;
  release();
  save();
  STORY.wish = 'fawn';
  setFawnGoal();
}
function setFawnGoal() {
  setGoal('慢慢靠近小鹿。它抬头时，别动', 'Creep up on the fawn. Freeze when it looks up', FAWN, { path: true });
}
const alertEl = $('#alert');
export function fawnStep(dt, t) {
  const F = FAWN;
  wishGoalStep();
  if (!F.m) return;
  F.m.g.visible =
    !ALT &&
    !P.house &&
    !TOUR.lock &&
    F.st !== 'off' &&
    Math.hypot(F.x - camera.position.x, F.z - camera.position.z) < 90;
  if (F.st === 'off') return;
  const d = Math.hypot(player.x - F.x, player.z - F.z),
    go = (x, z, sp) => {
      const dx = x - F.x,
        dz = z - F.z,
        q = Math.hypot(dx, dz);
      F.spd = damp(F.spd, Math.min(sp, q * 3), 6, dt);
      if (q > 0.12) {
        F.yaw = dampAng(F.yaw, Math.atan2(dx, dz), 9, dt);
        F.x += Math.sin(F.yaw) * F.spd * dt;
        F.z += Math.cos(F.yaw) * F.spd * dt;
      }
      return q;
    };
  let up = 0,
    al = '';
  F.t -= dt;
  if (F.st === 'graze' || F.st === 'warn' || F.st === 'watch') {
    F.spd = damp(F.spd, 0, 8, dt);
    const near = d < 15 && !STORY.lock;
    if (near && !F.near) {
      F.near = true;
      F.st = 'graze';
      F.t = 2.4;
    }
    if (d > 24) F.near = false;
    if (F.st === 'graze') {
      up = -0.9;
      if (near && F.t < 0) {
        F.st = 'warn';
        F.t = 0.75;
        if (ok()) tone(880, at(), 0.12, 0.05, 'sine', sfxBus);
      } else if (near) al = 'go';
    } else if (F.st === 'warn') {
      up = 0.3;
      al = 'warn';
      if (F.t < 0) {
        F.st = 'watch';
        F.t = F.scare > 3 ? 1.1 : rnd(1.5, 2.3);
        F.ok = 0.28;
      }
    } else {
      up = 0.55;
      al = 'stop';
      F.yaw = dampAng(F.yaw, Math.atan2(player.x - F.x, player.z - F.z), 7, dt);
      F.ok -= dt;
      if (F.ok < 0 && near && (player.speed > 0.55 || player.y > 0.05)) {
        fawnBolt();
        return;
      }
      if (F.t < 0) {
        F.st = 'graze';
        F.t = rnd(2.2, 3.4);
      }
    }
    if (near && d < 2.3) {
      if (F.stage < 2) fawnNext();
      else fawnMeet();
    }
  } else if (F.st === 'run') {
    if ((F.pr = (F.pr || 0) + F.spd * dt) > 0.62) {
      F.pr = 0;
      hoof(F.x, F.z, F.yaw);
    }
    const w = F.way[0];
    up = 0.2;
    if (!w) {
      F.st = 'graze';
      F.near = false;
      F.t = 3;
    } else if (go(w.x, w.z, 8.5) < 1.1) F.way.shift();
  } else if (F.st === 'follow') {
    if (STORY.lock && !F.free) {
      F.spd = damp(F.spd, 0, 8, dt);
    } else {
      const a = player.yaw,
        x = player.x - Math.sin(a) * 1.7 + Math.cos(a) * 1.1,
        z = player.z - Math.cos(a) * 1.7 - Math.sin(a) * 1.1;
      if (d > 34 && !P.house) Object.assign(F, freeSpot(x, z, 0.6));
      else if (!P.house && (d > 2.6 || F.spd > 0.6)) {
        go(x, z, Math.max(2, player.speed * 1.12 + 0.6));
        const p = { x: F.x, z: F.z };
        resolve(p, 0.55); // it is longer than it is wide
        F.x = p.x;
        F.z = p.z;
      } else F.spd = damp(F.spd, 0, 7, dt);
    }
    if (F.spd < 0.3 && d < 5) F.yaw = dampAng(F.yaw, Math.atan2(player.x - F.x, player.z - F.z), 3, dt);
    up = 0.1 + 0.1 * Math.sin(t * 0.6);
    if (player.y > 0.4 && F.hop <= 0 && Math.random() < dt * 3) F.hop = 0.5;
  }
  if (al !== F.al) {
    F.al = al;
    alertEl.hidden = !al;
    alertEl.dataset.s = al;
    alertEl.innerHTML =
      al === 'stop'
        ? '<b>别动</b><small>Freeze</small>'
        : al === 'warn'
          ? '<b>它要抬头了……</b><small>It’s about to look</small>'
          : al
            ? '<b>慢慢走</b><small>Creep closer</small>'
            : '';
  }
  fawnPose(dt, t, up);
}
function fawnPose(dt, t, up) {
  const F = FAWN,
    m = F.m,
    s = F.spd;
  m.ph += dt * (2 + s * 2.1);
  if (F.hop > 0) F.hop -= dt;
  const j = F.hop > 0 ? Math.sin((1 - F.hop / 0.5) * Math.PI) * 0.42 : 0,
    run = Math.min(1, s / 3);
  m.g.position.set(F.x, pavement(F.x, F.z) + j, F.z);
  m.g.rotation.y = F.yaw;
  for (const L of m.legs) {
    const q = Math.sin(m.ph + L.ph);
    L.hip.rotation.x = q * 0.8 * run;
    L.knee.rotation.x = -Math.max(0, Math.sin(m.ph + L.ph + 1.2)) * 1 * run;
  }
  m.bod.position.y = Math.abs(Math.sin(m.ph)) * 0.12 * run;
  m.head.rotation.x = damp(m.head.rotation.x, -up, 7, dt);
  m.head.position.y = damp(m.head.position.y, 1.78 + Math.min(0, up) * 0.62, 7, dt);
  m.head.position.z = damp(m.head.position.z, 0.78 + Math.max(0, -up) * 0.16, 7, dt);
  m.glow.material.opacity = 0.6 + 0.3 * Math.sin(t * 3.4);
  m.glow.scale.setScalar(F.st === 'watch' ? 1.5 : 1.05);
}
function fawnBolt() {
  const F = FAWN;
  F.scare++;
  if (ok()) {
    tone(520, at(), 0.1, 0.06, 'triangle', sfxBus);
    tone(780, at() + 0.07, 0.1, 0.05, 'triangle', sfxBus);
  }
  const s = FAWN_AT[F.stage];
  const a = Math.atan2(F.x - player.x, F.z - player.z);
  let best = null,
    bd = -1;
  for (let k = 0; k < 12; k++) {
    const b = a + (k % 2 ? 1 : -1) * k * 0.16,
      p = freeSpot(s.x + Math.sin(b) * 7, s.z + Math.cos(b) * 7);
    const d = Math.hypot(p.x - player.x, p.z - player.z);
    if (d > bd && d < 18) {
      bd = d;
      best = p;
    }
  }
  F.st = 'run';
  F.hop = 0.5;
  F.way = [best || s];
  sparkle(F.x, 0.5, F.z, 10, [0.9, 0.95, 1]);
  if (F.scare === 2)
    toast(
      '<span class="zh">小光：别急。它抬头，你就当自己是个雪人。</span><span class="en">Glim: No hurry. When it looks up, pretend you’re a snowman.</span>',
      4200
    );
}
function fawnNext() {
  const F = FAWN,
    b = FAWN_AT[++F.stage];
  F.hop = 0.5;
  F.st = 'run';
  F.way = townPath(F.x, F.z, b.x, b.z)
    .slice(1)
    .map(q => ({ x: q.x, z: q.z }));
  F.way[F.way.length - 1] = b;
  chime();
  sparkle(F.x, 0.8, F.z, 14, [1, 0.5, 0.35]);
  toast(
    F.stage === 1
      ? '<span class="zh">它让你靠近了一下，又跑了。跟着脚印。</span><span class="en">It let you come close, then ran. Follow the hoofprints.</span>'
      : '<span class="zh">它一边跑，一边回头看你有没有跟上。</span><span class="en">It’s running, but it keeps looking back to see if you’re coming.</span>',
    4200
  );
}
async function fawnMeet() {
  const F = FAWN;
  F.st = 'sit';
  F.al = '';
  alertEl.hidden = true;
  hold();
  const s = twoShot(player, F, { d: 3, h: 1.25 });
  shot(s.p, s.l, 1.2);
  faceChar(F);
  F.yaw = Math.atan2(player.x - F.x, player.z - F.z);
  const idle = until(() => {
    fawnPose(0.016, clock.t, 0.12);
    return F.st !== 'sit';
  });
  await wait(1.2);
  await say('glim', '它没有跑。它在等你先开口。', 'It isn’t running. It’s waiting for you to say something first.');
  const q = await choose([
    ['你的鼻子真亮。', 'Your nose is so bright.'],
    ['我也是一个人走到这儿的。', 'I came here all on my own, too.'],
    ['（什么也不说，坐下来）', '(Say nothing. Sit down.)']
  ]);
  if (q === 0) {
    await say(
      'glim',
      '……它把鼻子埋进雪里了。它不喜欢别人说这个。',
      '…It’s buried its nose in the snow. It doesn’t like people mentioning that.'
    );
    await say(
      'you',
      '今晚太黑了。我正需要一盏这样的灯。',
      'It’s very dark tonight. A light like yours is exactly what I need.'
    );
  } else if (q === 1) await say('glim', '它往前走了一步。', 'It’s taken one step closer.');
  else {
    player.pose = 'ground';
    await wait(2.2);
    await say('glim', '它也坐下了。离你，就一个鼻子那么远。', 'It’s sitting down too. About one nose away from you.');
    player.pose = null;
  }
  sparkle(F.x, 1, F.z, 18, [1, 0.5, 0.35]);
  F.hop = 0.5;
  await wait(0.5);
  await memory('brave');
  await gain('brave');
  F.st = 'follow';
  await idle;
  F.m.dress();
  CAST.kid.quiet = false;
  await say('glim', '它说，它不躲了。它要跟着你。', 'It says it’s done hiding. It’s coming with you.');
  await say('glim', '……它还说，你身上有一种它很熟悉的味道。', '…It also says you smell like someone it knows.');
  release();
  save();
  openGoal();
}
export function fawnJoin() {
  fawnMake();
  FAWN.m.dress();
  Object.assign(FAWN, { st: 'follow', x: player.x - 1.6, z: player.z + 1.2 });
}

/* reached from modules that load before this one */
provide({
  openStage,
  fawnModel
});
