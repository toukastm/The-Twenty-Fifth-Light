import * as THREE from 'three';
import { late } from '../../core/late.js';
import { live } from '../../core/live.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { G } from '../../core/kit.js';
import { colCircle } from '../../core/collision.js';
import { Vec } from '../../engine/lighting.js';
import { canvasTex } from '../../world/christmas-tree.js';
import { NPCS } from '../../characters/townsfolk.js';
import { CAM, P, player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { byDevice } from '../../ui/device.js';
import { toast } from '../../ui/hud.js';
import { SLEIGH } from '../../spectacle/sleigh.js';
import { STORY, tween, until, wait } from '../clock.js';
import { DARK, WAVE, moodSet } from '../mood.js';
import { shot } from '../camera.js';
import { cap, capEl, choose, fade, fadeEl, hold, release, say } from '../dialogue.js';
import { setGoal, spot, unspot } from '../goals.js';
import { closer, converse, putPlayer, stand, walkTo } from '../blocking.js';
import { save } from '../save.js';
import { glimSound, music } from '../score.js';
import { dress } from '../wardrobe.js';
import { GL } from '../glim.js';
import { PAPER, paperShow } from '../paper-stars.js';
import { CAST, PROPS, prop } from '../cast.js';

/* The little gift tag. When it first falls out of your pocket the snow has got at it, and nobody can read who it is from;
   it is seen once more, with the writing back (packing.js) */
export function giftTag(run) {
  const tex = canvasTex(512, 300, (g, w, h) => {
      g.fillStyle = '#fdf5e2';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#b8302a';
      g.lineWidth = 5;
      g.strokeRect(16, 16, w - 32, h - 32);
      g.fillStyle = '#c8302c';
      g.beginPath();
      g.arc(w - 48, h / 2, 13, 0, 7);
      g.fill();
      g.fillStyle = '#2f3658';
      g.font = '600 62px "Kaiti SC","STKaiti",KaiTi,"Songti SC","Noto Serif CJK SC",serif';
      g.fillText('来自：', 44, 128);
      g.font = 'italic 40px Georgia,serif';
      g.fillText('From:', 48, 224);
      if (run) {
        /* what was written here has gone back to being water */
        g.filter = 'blur(9px)';
        g.fillStyle = '#7f90c4';
        for (let i = 0; i < 9; i++) {
          g.globalAlpha = 0.34 + (i % 3) * 0.16;
          g.beginPath();
          g.ellipse(206 + i * 25, (i % 2 ? 206 : 112) + (i % 3) * 14, 26 + (i % 4) * 9, 15 + (i % 3) * 9, i, 0, 7);
          g.fill();
        }
        g.filter = 'none';
        g.globalAlpha = 1;
      } else {
        g.fillStyle = '#a8242a';
        g.font = '600 54px "Kaiti SC","STKaiti",KaiTi,"Songti SC","Noto Serif CJK SC",serif';
        g.fillText('圣诞老人', 202, 126);
        g.font = 'italic 600 38px Georgia,serif';
        g.fillText('Santa Claus', 168, 224);
      }
    }),
    mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }),
    m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.246), mat);
  tex.colorSpace = THREE.SRGBColorSpace;
  m.away = () => {
    PROPS.remove(m);
    m.geometry.dispose();
    mat.dispose();
    tex.dispose();
  };
  PROPS.add(m);
  return m;
}

/* ---------- 序章 ----------
   Nobody in this story ever says what is wrong with you. It has to be noticed: no footprints, a tag with the writing run,
   a pen that stops, chimneys counted without trying, a seat worn to your size, cold hands. */
export async function prologue() {
  STORY.phase = 'prologue';
  hold();
  fadeEl.style.background = '#05070f';
  music('s-still');
  putPlayer(0, 125.4, Math.PI);
  dress(0);
  player.root.rotation.x = -1.5;
  player.yaw = 0.5;
  player.lift += 0.22;
  player.y = 0;
  GL.on = false;
  moodSet({ ...DARK });
  STORY.flow = 0;
  WAVE.r = 0;
  paperShow(true);
  shot(new Vec(1.5, 3.6, 127.2), new Vec(0, 0.2, 125), 0, { sway: 0.02 });
  await wait(0.3);
  /* nobody is about outside the gate; those who were come back once you are well up the avenue, behind you */
  for (const n of NPCS)
    if (n.role === 'walk' && n.c.z > 96 && Math.abs(n.c.x) < 30) {
      n.away = true;
      until(() => STORY.done.gate && Math.hypot(n.c.x - player.x, n.c.z - player.z) > 42).then(() => {
        n.away = false;
      });
    }
  const lie = until(() => {
    if (STORY.up) return true;
    player.root.rotation.x = -1.5;
    player.happyT = 0.3;
    return false;
  });
  shot(new Vec(2.1, 1.5, 127.8), new Vec(0, 0.3, 125.2), 9);
  await fade(0, 3.2);
  await wait(1.2);
  GL.on = true;
  GL.p.set(5, 5, 116);
  GL.at = new Vec(0.5, 1.25, 124.3);
  glimSound();
  await wait(1.9);
  await say('glim', '……喂。', '…Hey.');
  await say(
    'glim',
    '在雪地里睡觉会着凉的。虽然今晚这雪，根本没在下。',
    'You’ll catch cold, sleeping in the snow. Not that this snow is actually falling.'
  );
  STORY.up = true;
  await lie;
  tween(1.3, u => {
    player.root.rotation.x = -1.5 * (1 - u);
    player.lift = P.baseShow + 0.22 * (1 - u);
  });
  await wait(1.5);
  player.root.rotation.x = 0;
  sparkle(0, 0.6, 125.2, 14, [0.85, 0.92, 1]);
  GL.at = new Vec(-0.95, 1.62, 124.7);
  shot(new Vec(2.3, 1.7, 122.5), new Vec(-0.2, 1.08, 125.2), 2.2);
  player.yaw = P.heading = Math.PI - 0.12;
  await wait(1.8);
  const q = await choose([
    ['你是谁？', 'Who are you?'],
    ['这是哪儿？', 'Where is this?']
  ]);
  if (q === 0) await say('glim', '一点光。你可以叫我小光。', 'A bit of light. You can call me Glim.');
  else await say('glim', '圣诞小镇的南门外。我是小光。', 'Just outside the south gate of Christmas Town. I’m Glim.');
  await say('glim', '你呢？从哪儿来的？', 'And you? Where have you come from?');
  shot(new Vec(-4.6, 6.4, 118.6), new Vec(0.2, 0.2, 126.6), 2.6);
  await wait(1.9);
  await say('glim', '……奇怪，雪地上一个脚印也没有。', '…Funny. There isn’t a single footprint in the snow.');
  await say('you', '……', '…');
  shot(new Vec(1.8, 1.55, 122.5), new Vec(-0.1, 1.04, 125.2), 1.8);
  const tagP = giftTag(true);
  tagP.position.set(player.x + 0.5, 0.05, player.z - 0.75);
  tagP.rotation.set(-Math.PI / 2 + 0.12, 0, Math.PI + 0.35);
  sparkle(player.x + 0.5, 0.25, player.z - 0.75, 6, [0.95, 0.95, 1]);
  shot(new Vec(1.7, 1.75, 122.1), new Vec(0.2, 0.72, 124.95), 1.6);
  await wait(1);
  await say(
    'glim',
    '你口袋里掉了张小卡片。“来自：”……后面的字，被雪洇掉了。',
    'Something fell out of your pocket. A little gift tag. “From:” …and the rest has run in the snow.'
  );
  await say(
    'glim',
    '不急。我只知道一件事：要在这里，等一个人醒过来。',
    'No hurry. I only know one thing: I was to wait here until someone woke up.'
  );
  await say('glim', '你醒了。走吧，走一走会暖和些。', 'And you’re awake. Come on, walking will warm you up.');
  GL.at = null;
  tagP.away();
  STORY.done.woke = true;
  CAM.yaw = 0;
  CAM.pitch = 0.3;
  CAM.zoom = 0.78; // the pines stand close behind you here
  release();
  save();
  toast(
    '<span class="zh">' +
      byDevice({
        keys: 'WASD 行走 · 拖动鼠标看四周 · Shift 跑',
        touch: '左边拖动行走 · 右边拖动看四周',
        pad: '左摇杆行走 · 右摇杆看四周'
      }) +
      '</span><span class="en">' +
      byDevice({
        keys: 'WASD to walk, drag to look, Shift to run',
        touch: 'Drag left to walk, right to look around',
        pad: 'Left stick to walk, right stick to look around'
      }) +
      '</span>',
    6000
  );
  gateStage();
}
/* the guest book, open on its stand at the gate: three names on the page, and a line for the next one */
const BOOK = { x: -2.86, z: 114.36, yaw: 0.4, made: false };
export function bookMake() {
  if (BOOK.made) return;
  BOOK.made = true;
  prop(
    b => {
      b.add(G.cyl, 0, 0.05, 0, 0.24, 0.1, 0.24, 0x4a2f20);
      b.add(G.cylL, 0, 0.48, 0, 0.055, 0.86, 0.055, 0x5b3a26);
      b.add(G.box, 0, 0.92, 0, 0.94, 0.05, 0.62, 0x6b4428);
      b.add(G.box, 0, 0.955, 0, 0.84, 0.022, 0.55, 0x7a2226);
      for (const s of [-1, 1]) {
        b.add(G.box, s * 0.2, 0.982, 0, 0.385, 0.034, 0.5, 0xf7edd6, { rz: s * -0.05 });
        for (let i = 0; i < 7; i++) {
          b.add(G.box, s * 0.2, 1.0015, -0.19 + i * 0.062, 0.32, 0.002, 0.003, 0xc9b48c, { rz: s * -0.05 });
          if (s < 0 || i < 3)
            b.add(
              G.box,
              s * 0.2 - 0.05 + (i % 3) * 0.02,
              1.003,
              -0.205 + i * 0.062,
              0.13 + ((i * 5) % 4) * 0.03,
              0.002,
              0.016,
              0x3c3550,
              {
                rz: s * -0.05
              }
            );
        }
      }
      b.add(G.box, 0.02, 1.004, 0.16, 0.022, 0.003, 0.3, 0xb8302a);
      b.add(G.cylL, 0.36, 1.12, -0.02, 0.008, 0.3, 0.008, 0xf2e8d2, { rz: -0.7, rx: 0.3 });
      b.add(G.sphL, 0.45, 1.2, -0.05, 0.035, 0.13, 0.012, 0xf7f4ee, { rz: -0.7, rx: 0.3 });
    },
    BOOK.x,
    0,
    BOOK.z,
    BOOK.yaw
  );
  colCircle(BOOK.x, BOOK.z, 0.42, 'guest book');
}
/* looking down at the page, from where a guest would stand */
/* through your eyes, but a hand's breadth in front of them, or the fringe hangs into the picture */
export const bookShot = T =>
  shot(new Vec(BOOK.x + 0.4, 1.8, BOOK.z + 0.58), new Vec(BOOK.x + 0.02, 0.98, BOOK.z - 0.04), T, { sway: 0.006 });
export const atBook = () => walkTo(BOOK.x + 0.5, BOOK.z + 1.12, 2.6);

export function gateStage() {
  STORY.phase = 'arrive';
  late.chenRoom();
  const z = CAST.zhou;
  bookMake();
  stand(z, -3.2, 113.6, 0.4);
  z.quiet = true;
  setGoal('走进镇子的南门', 'Walk in through the south gate', z);
  z.sp = spot({ n: z, r: 3.4, zh: '跟守门人说话', en: 'Talk to the gatekeeper', btn: ['说话', 'Talk'], fn: gateTalk });
  /* nobody walks past the book */
  until(() => STORY.done.gate || (!STORY.lock && player.z < 112.8 && (gateTalk(), true)));
}
async function gateTalk() {
  const z = CAST.zhou;
  unspot(z.sp);
  hold();
  const at = atBook();
  await wait(0.35);
  converse(z, 1.4, { d: 3.4 });
  await at;
  converse(z, 0.9, { d: 3.4 });
  await wait(0.5);
  await say(
    'zhou',
    '等一等，登记一下。今晚进镇的人，都要留个名字。',
    'One moment, the guest book. Everyone who comes in tonight leaves a name.'
  );
  bookShot(1.6);
  player.castT = 0.9;
  await wait(1.5);
  const q = await choose([
    ['（笔尖停在纸上，没有落下去）', '(The pen stops just above the paper.)'],
    ['能先空着吗？', 'Could I leave it blank for now?']
  ]);
  converse(z, 1.4, { d: 3.4 });
  if (q === 0) await say('zhou', '没墨了？……有啊。', 'Out of ink? …No, there’s plenty.');
  await say(
    'zhou',
    q
      ? '空着？……也行。名字这东西，有时候要走一段路，才跟得上来。'
      : '那就先空一行。名字这东西，有时候要走一段路，才跟得上来。',
    q
      ? 'Blank? …All right. A name sometimes needs a little while to catch up.'
      : 'We’ll leave a line empty, then. A name sometimes needs a little while to catch up.'
  );
  closer(z);
  await say(
    'zhou',
    '不瞒你说，今晚怪得很。灯灭了，树顶的星星没了，雪停在半空。',
    'I’ll be honest, it’s a strange night. The lamps are out, the star is gone from the tree, the snow is stuck in mid-air.'
  );
  await say(
    'zhou',
    '钟卡在十一点五十九分。差一分钟就是圣诞节，这一分钟却怎么也过不去。',
    'The clock says 11:59. One minute to Christmas, and that minute just won’t pass.'
  );
  await say(
    'zhou',
    '大家都在广场上等圣诞老人。他从来没迟到过。',
    'They’re all in the square, waiting for Santa Claus. He has never once been late.'
  );
  converse(z, 1.8, { d: 3.4 });
  await say('glim', '……他刚才盯着你看了好久。', '…He looked at you for rather a long time, just now.');
  STORY.done.gate = true;
  release();
  save();
  walkStage();
}
export function walkStage() {
  STORY.phase = 'arrive';
  late.chenRoom();
  bookMake();
  setGoal('沿着大道，走到广场', 'Follow the avenue to the square', { x: 0, z: 22 });
  const s = PAPER.list[0];
  let told = false;
  until(() => STORY.done.square || (!STORY.lock && player.z < 107 && !capEl.classList.contains('on'))).then(() => {
    if (!STORY.done.square)
      cap(
        '你不知不觉数起了屋顶上的烟囱。一根也没数漏。',
        'Without meaning to, you have been counting the chimneys. You haven’t missed one.',
        4.8,
        'high'
      );
  });
  until(() => {
    if (STORY.done.square) return true;
    if (!told && !STORY.lock && Math.hypot(player.x - s.x, player.z - s.z) < 9 && !s.lit) {
      told = true;
      toast(
        '<span class="zh">那儿有一盏纸星星，灭着。走近一点。</span><span class="en">There’s a paper star, gone dark. Go closer.</span>',
        4200
      );
    }
    return !STORY.lock && Math.hypot(player.x, player.z) < 25.5 && (squareScene(), true);
  });
}
async function squareScene() {
  STORY.done.square = true;
  hold();
  placeSleigh();
  late.placeBei();
  const a = Math.atan2(player.x, player.z);
  shot(new Vec(Math.sin(a - 0.1) * 24, 1.5, Math.cos(a - 0.1) * 24), new Vec(0, 9, 0), 3.4, { sway: 0.03 });
  await wait(2.6);
  shot(new Vec(Math.sin(a - 0.24) * 19.5, 1.4, Math.cos(a - 0.24) * 19.5), new Vec(0, 16, 0), 5);
  await wait(1.2);
  await say('glim', '树顶上，本来应该有颗星星的。', 'There should be a star up there.');
  await say('glim', '看着那儿，我心里空了一块。你呢？', 'Looking at it, I feel a piece of me is missing. Do you?');
  const b = CAST.bei.c;
  shot(new Vec(b.x + 2.5, 1.75, b.z + 3.3), new Vec(b.x, 0.7, b.z), 2.4);
  await wait(1.6);
  await say(
    'glim',
    '那边有个人蹲在雪地里，好像丢了什么。',
    'Someone’s down in the snow over there. Looks like he lost something.'
  );
  release();
  save();
  late.hudMode();
  late.letterStage();
}
/* the old sleigh, snowed in beside the tree */
live.sleighSpot = null;
export function placeSleigh() {
  const r = SLEIGH.root;
  r.visible = true;
  SLEIGH.setFade(1);
  r.position.set(-9.2, 0.05, 13.6);
  r.rotation.set(0, 2.35, 0);
  r.scale.setScalar(1);
  for (const d of SLEIGH.team) d.g.visible = false;
  SLEIGH.drv.root.visible = false;
  SLEIGH.reins.visible = false;
  SLEIGH.load.visible = false; // nothing in it yet, not even a sack
  for (const l of SLEIGH.lamps) l.visible = false;
  if (!SLEIGH.snow) {
    SLEIGH.snow = prop(
      b => {
        b.add(G.sphM, 0, 1.12, 0.1, 0.86, 0.3, 1.3, 0xf2f6ff);
        b.add(G.sphM, 0, 1.68, -1.3, 0.8, 0.26, 0.32, 0xf2f6ff);
        b.add(G.sphM, 0, 0.12, -0.2, 1.5, 0.26, 2.3, 0xe8effc);
        b.add(G.sphL, 0.5, 1.35, 0.5, 0.5, 0.2, 0.6, 0xf7faff);
      },
      -9.2,
      0,
      13.6,
      2.35
    );
    SLEIGH.col = colCircle(-9.2, 13.6, 1.9, 'sleigh');
  }
  SLEIGH.snow.visible = true;
  if (!live.sleighSpot)
    live.sleighSpot = spot({
      x: -9.2,
      z: 13.6,
      r: 3.5,
      zh: '看看旧雪橇',
      en: 'Look at the old sleigh',
      if: () => !STORY.done.santa,
      fn: async () => {
        hold();
        await say(
          'glim',
          ['一架旧雪橇。雪积得这么厚，驾它的人走了很久了。', '座位上还有一个坐出来的凹印。……你坐上去，大小正好。'][
            (STORY.slk = ((STORY.slk ?? -1) + 1) % 2)
          ],
          [
            'An old sleigh. With this much snow on it, whoever drove it has been gone a long time.',
            'There’s a dip worn into the seat. …It’s exactly your size.'
          ][STORY.slk]
        );
        release(0);
      }
    });
}
