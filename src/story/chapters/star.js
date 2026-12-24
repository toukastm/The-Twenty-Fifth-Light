import { late, provide } from '../../core/late.js';
import { live } from '../../core/live.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, IS_SMALL, TAU, damp, lerp } from '../../core/kit.js';
import { canvas, renderer } from '../../engine/renderer.js';
import { Vec } from '../../engine/lighting.js';
import { pavement } from '../../world/streets.js';
import { STAR } from '../../world/christmas-tree.js';
import { NPCS } from '../../characters/townsfolk.js';
import { P, player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { cardBus, cel, jingle, noise, ok, sfxBus } from '../../audio/sound.js';
import { NOTE } from '../../audio/music.js';
import { glyph } from '../../ui/device.js';
import { showBubble } from '../../ui/hud.js';
import { clock } from '../../characters/behaviour.js';
import { dust } from '../../spectacle/trails.js';
import { STORY, tween, until, wait } from '../clock.js';
import { LIT, MOOD, MOODK, MOODT, WAVE, moodSet, moodTo } from '../mood.js';
import { SC, shot } from '../camera.js';
import { cap, choose, fade, fadeEl, hold, say } from '../dialogue.js';
import { setGoal, spot, unspot } from '../goals.js';
import { closer, converse, goHome, stand, walkTo } from '../blocking.js';
import { at, chord, hohoho, music, rnd, toll } from '../score.js';
import { dress } from '../wardrobe.js';
import { GL, _gv } from '../glim.js';
import { WAKE } from '../lamplight.js';
import { CAST } from '../cast.js';
import { placeSleigh } from './prologue.js';
import { freeSpot } from './fawn.js';

/* =====================================================================================
   chapter four: the twenty-fifth light
   ===================================================================================== */
export const STAR_W = STAR.getWorldPosition(new Vec());
export const crowd = [];
export function gather() {
  if (crowd.length) return;
  const put = (n, x, z, o) => {
    const p = freeSpot(x, z, 0.45);
    stand(n, p.x, p.z, Math.atan2(-p.x, -p.z), o);
    n.quiet = true;
    crowd.push(n);
  };
  const C = CAST;
  put(C.zhou, -5.6, 8.4);
  put(C.bei, -4.1, 9.7);
  put(C.ella, -7.2, 7);
  put(C.chen, 4.6, 9.3);
  put(C.kid, 5.9, 8);
  put(C.lady, -8.4, 5.2);
  put(C.man, -9.1, 3.8);
  put(C.baker, 7.2, 6.9);
  put(C.snowman, 8.6, 5, { pose: 'hop' });
  put(C.skater, 9.4, 3.2);
  const rest = NPCS.filter(n => n.role === 'walk' && !n.dogWalker && !n.staged).slice(0, IS_SMALL ? 16 : 30);
  rest.forEach((n, i) => {
    const a = 0.82 + (i / rest.length) * (TAU - 1.64),
      r = 11.4 + (i % 3) * 2;
    put(n, Math.sin(a) * r, Math.cos(a) * r);
  });
}
/* the ones who have something to say come forward, in a half circle, while everybody else is looking up */
export function comeForward() {
  for (const [n, x, z] of [
    [CAST.bei, -2.3, 8.1],
    [CAST.chen, 0.3, 10.9],
    [CAST.zhou, 2, 9.7],
    [CAST.snowman, 3, 7.9]
  ]) {
    stand(n, x, z, Math.atan2(-x, 7.7 - z));
    n.quiet = true;
    if (!crowd.includes(n)) crowd.push(n);
  }
}
export function scatter() {
  for (const n of crowd) {
    n.quiet = false;
    goHome(n);
  }
  crowd.length = 0;
}
let liftSpot = null;
export function treeStage() {
  STORY.phase = 'tree';
  placeSleigh();
  gather();
  for (const k of ['bei', 'ella']) CAST[k].sp && unspot(CAST[k].sp);
  let T = 5,
    n = 0;
  until(dt => {
    if (STORY.phase !== 'tree') return true;
    if ((T -= dt) < 0 && n < 9 && !STORY.lock) {
      T = 7.5;
      n++;
      toll(0.2);
    }
    return false;
  });
  setGoal('钟在响。去广场的大树下', 'The bells are ringing. Go to the great tree', { x: 0, z: 8.4 });
  liftSpot = spot({
    x: 0,
    z: 7.6,
    r: 4.6,
    zh: '把小光托起来',
    en: 'Lift Glim up to the tree',
    btn: ['托起', 'Lift'],
    fn: ascend
  });
}
/* a thing you hold down: space, E, the mouse, or a thumb */
export const holdEl = $('#holdUI');
export const HOLDING = { on: false };
export function holdUI(zh, en) {
  holdEl.innerHTML = '<b>' + glyph('go') + zh + '</b><small>' + en + '</small><i></i>';
  holdEl.hidden = false;
  HOLDING.on = false;
  const mode = {
    key: e => {
      if (['Space', 'KeyE', 'Enter', 'KeyW', 'ArrowUp'].includes(e.code)) {
        HOLDING.on = true;
        return true;
      }
    }
  };
  STORY.mode = mode;
  return () => {
    holdEl.hidden = true;
    HOLDING.on = false;
    if (STORY.mode === mode) STORY.mode = null;
  };
}
addEventListener('keyup', e => {
  if (['Space', 'KeyE', 'Enter', 'KeyW', 'ArrowUp'].includes(e.code)) HOLDING.on = false;
});
addEventListener('pointerup', () => {
  HOLDING.on = false;
});
addEventListener('pointercancel', () => {
  HOLDING.on = false;
});
holdEl.addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  HOLDING.on = true;
});
canvas.addEventListener('pointerdown', () => {
  if (!holdEl.hidden) HOLDING.on = true;
});
async function ascend() {
  unspot(liftSpot);
  hold();
  setGoal('');
  await walkTo(0, 8.2, 2.4, Math.PI);
  shot(new Vec(2.4, 1.75, 12.5), new Vec(0, 2, 7.2), 1.8);
  GL.at = new Vec(0.1, 1.95, 7.5);
  await wait(1.2);
  await say('glim', '树顶上缺的那颗星星。……好像就是我。', 'The star that’s missing from the tree. …I think it’s me.');
  await say(
    'glim',
    '可是太高了，我自己飞不上去。你托我一下，好不好？',
    'But it’s so high, I can’t get there on my own. Would you lift me?'
  );
  await say('you', '我？', 'Me?');
  tween(1.6, k => {
    player.y = 0.34 * k;
    if (Math.random() < 0.4)
      dust(
        player.x + rnd(-0.3, 0.3),
        player.y + P.baseShow,
        player.z + rnd(-0.3, 0.3),
        0,
        -0.4,
        0,
        1,
        0.12,
        [1, 0.86, 0.5]
      );
  });
  shot(new Vec(1.5, 0.46, 10.1), new Vec(0, 0.44, 8.1), 1.1, { sway: 0.012 });
  await wait(1.1);
  await say('glim', '你低头看看。你的脚，早就不沾雪了。', 'Look down. Your feet left the snow a moment ago.');
  music('s-hope');
  let u = 0,
    idle = 0;
  const done = holdUI('按住，向上', 'Hold to rise'),
    bar = holdEl.querySelector('i');
  GL.at = () => _gv.set(player.x + Math.sin(player.yaw) * 0.42, player.y + 2.2, player.z + Math.cos(player.yaw) * 0.42);
  const pos = (k, o) => {
      const a = k * TAU * 2.25,
        r = lerp(7.6, 1.75, Math.pow(k, 0.75));
      return o.set(Math.sin(a) * r, k * (STAR_W.y - 2.05), Math.cos(a) * r);
    },
    q = new Vec(),
    q2 = new Vec();
  let sp = 0,
    nt = 0;
  shot(new Vec(), new Vec(), 1.4, {
    sway: 0,
    follow: (p, l) => {
      pos(u, q);
      const a = Math.atan2(q.x, q.z),
        d = innerWidth < innerHeight ? 7.4 : 5.6;
      p.set(q.x + Math.sin(a + 0.5) * d, q.y + 1.5 + u * 0.6, q.z + Math.cos(a + 0.5) * d);
      l.set(q.x * 0.55, q.y + 1.35 + u * 0.5, q.z * 0.55);
    }
  });
  await until(dt => {
    idle = HOLDING.on ? 0 : idle + dt;
    const want = HOLDING.on || STORY.fast ? 1 : idle > 7 ? 0.35 : 0;
    sp = damp(sp, want, 2.2, dt);
    u = Math.min(1, u + sp * dt * 0.088 * (STORY.fast ? 3 : 1));
    pos(u, q);
    pos(Math.min(1, u + 0.01), q2);
    player.x = q.x;
    player.z = q.z;
    player.y = Math.max(0.34, q.y);
    player.yaw = P.heading = lerp(Math.atan2(q2.x - q.x, q2.z - q.z), Math.atan2(-q.x, -q.z), 0.45);
    MOODT.tree = u * 0.9;
    MOODK.k = 2;
    bar.style.transform = 'scaleX(' + u + ')';
    if (sp > 0.2) {
      for (let k = 0; k < 2; k++)
        dust(
          q.x + rnd(-0.4, 0.4),
          q.y + rnd(0, 0.8),
          q.z + rnd(-0.4, 0.4),
          rnd(-0.3, 0.3),
          rnd(-0.8, -0.2),
          rnd(-0.3, 0.3),
          rnd(0.8, 1.6),
          rnd(0.08, 0.2),
          [1, 0.84, 0.5]
        );
      if (u * 26 > nt) {
        const s = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6'];
        if (ok()) cel(NOTE(s[nt % 8]), 0, 0.05, 1.6, cardBus);
        nt++;
      }
    }
    return u >= 1;
  });
  done();
  player.yaw = P.heading = Math.atan2(-player.x, -player.z);
  const a = Math.atan2(player.x, player.z),
    top = STAR_W.y;
  shot(new Vec(Math.sin(a + 0.9) * 6.4, top + 0.7, Math.cos(a + 0.9) * 6.4), new Vec(0, top - 0.35, 0), 2, {
    sway: 0.03
  });
  await wait(1.3);
  await say('glim', '嗯。就是这儿。', 'Mm. Right here.');
  await say('glim', '看好了。', 'Watch.');
  const p0 = GL.p.clone();
  GL.at = p0.clone();
  await tween(1.5, k => {
    GL.at.lerpVectors(p0, STAR_W, k);
    GL.big = 1 + k * 1.4;
  });
  /* the wave */
  music('off');
  fadeEl.style.background = '#fff6df';
  if (ok()) {
    chord(['C4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.08, 0.045);
    toll(0.4);
  }
  await fade(1, 0.28);
  GL.on = false;
  late.starMesh(true);
  comeForward();
  moodSet({ star: 1, tree: 1 });
  MOODT.star = 1;
  STORY.done.star = true;
  shot(new Vec(Math.sin(a + 0.55) * 13, top + 3.5, Math.cos(a + 0.55) * 13), new Vec(0, top - 1.6, 0), 0);
  STAR.userData.flare = 6;
  moodTo({ ...LIT, moon: 0.74, amb: 0.78, env: 0.84, exp: 1 }, 0.9);
  MOODT.bulb = 1;
  MOOD.bulb = 1;
  WAVE.r = 0;
  WAKE.pool.pts.visible = false;
  tween(
    7.5,
    k => {
      WAVE.r = k * 330;
    },
    x => x * x * 0.7 + x * 0.3
  );
  renderer.shadowMap.needsUpdate = true;
  fade(0, 1.6);
  music('s-grand');
  await wait(1.8);
  shot(new Vec(Math.sin(a + 0.8) * 30, top + 13, Math.cos(a + 0.8) * 30), new Vec(0, top - 7, 0), 5, { sway: 0.02 });
  for (const n of crowd) {
    n.c.waveT = 3;
    n.c.happyT = 6;
    n.c.gaze = 0.5;
  }
  await wait(4.6);
  /* becoming */
  shot(
    new Vec(Math.sin(a - 0.5) * 4.3, top - 0.9, Math.cos(a - 0.5) * 4.3),
    new Vec(player.x, player.y + 1.15, player.z),
    1.8,
    { sway: 0.02 }
  );
  await wait(1);
  let spin = player.yaw;
  const swirl = until(() => {
    if (STORY.swirl) return true;
    const t = clock.t * 5;
    for (let k = 0; k < 3; k++) {
      const b = t + k * 2.1,
        h = ((t * 0.22 + k * 0.33) % 1) * 2.2;
      dust(
        player.x + Math.sin(b) * 0.75,
        player.y + h,
        player.z + Math.cos(b) * 0.75,
        Math.cos(b) * 0.9,
        0.8,
        -Math.sin(b) * 0.9,
        rnd(0.7, 1.3),
        rnd(0.1, 0.24),
        k % 2 ? [1, 0.35, 0.3] : [1, 0.86, 0.5]
      );
    }
    return false;
  });
  cap(
    '耳朵，勇气，笑声，手心里的火，一整个夜晚。',
    'Your listening, your courage, your laughter, the fire in your hands, a whole night.',
    3.8
  );
  await wait(4.3);
  cap(
    '你把它们一样一样送了出去，一样也没给自己留。',
    'You gave them all away, one by one, and kept none for yourself.',
    3.8
  );
  await wait(4.3);
  await tween(1.1, k => {
    player.yaw = P.heading = spin + k * k * TAU;
  });
  fadeEl.style.background = '#fff2d8';
  if (ok()) {
    chord(['F4', 'A4', 'C5', 'F5', 'A5', 'C6'], 0.08, 0.03);
    jingle(0.14, 0, cardBus);
  }
  await fade(1, 0.16);
  STORY.beard = false;
  dress('santa');
  STORY.done.santa = true;
  player.yaw = P.heading = a + Math.PI + 2.4;
  player.happyT = 4;
  shot(
    new Vec(Math.sin(a - 0.15) * 4.6, top - 0.5, Math.cos(a - 0.15) * 4.6),
    new Vec(player.x, player.y + 1.12, player.z),
    0
  );
  player.yaw = P.heading = a - 0.15;
  await fade(0, 0.9);
  STORY.swirl = true;
  await swirl;
  STORY.swirl = false;
  for (let k = 0; k < 5; k++) sparkle(player.x, player.y + 0.4 * k, player.z, 20, [1, 0.8, 0.4]);
  live.fwT = 26;
  live.fwNext = 0.1;
  await cap('今晚，他们把你还给了你。', 'Tonight, they gave you back to yourself.', 3.2);
  await cap('圣诞快乐，圣诞老人。', 'Merry Christmas, Santa Claus.', 3.8, 'big');
  /* down among them */
  shot(new Vec(4.6, 2.4, 16.4), new Vec(0, 5, 7), 2.6);
  const s0 = { x: player.x, y: player.y, z: player.z };
  await tween(4.2, k => {
    player.x = lerp(s0.x, 0, k);
    player.z = lerp(s0.z, 7.7, k);
    player.y = lerp(s0.y, 0, k);
    player.yaw = P.heading = lerp(a - 0.15, 0, k);
    SC.l1.set(0, 1.1 + player.y * 0.5, 7.2);
    if (Math.random() < 0.5)
      dust(player.x, player.y + 0.3, player.z, rnd(-0.3, 0.3), 0.4, rnd(-0.3, 0.3), 1, 0.16, [1, 0.86, 0.5]);
  });
  player.y = 0;
  P.base = P.baseShow = pavement(0, 7.7);
  for (const n of crowd) n.c.gaze = 0;
  for (const n of crowd) {
    n.c.hopT = 0.45;
    n.c.waveT = 4;
    n.c.happyT = 6;
  }
  if (ok()) hohoho();
  document.body.classList.add('shout');
  for (const [lang, ...shout] of [
    ['en', 'It’s Santa!', '是圣诞老人！'],
    ['fr', 'Le Père Noël !', 'It’s Father Christmas!', '真的是圣诞老人！'],
    ['de', 'Der Weihnachtsmann!', 'It really is Santa!', '圣诞老人！是他！'],
    ['da', 'Julemanden! Han kom!', 'Santa! He came!', '圣诞老人！他来了！']
  ]) {
    const seen = crowd.filter(c => c.c.root.visible && !c.who),
      own = seen.filter(c => c.lang === lang);
    showBubble(own.length ? own[Math.floor(Math.random() * own.length)] : (seen[0] ?? crowd[0]), shout);
    await wait(0.75);
  }
  wait(3).then(() => document.body.classList.remove('shout'));
  converse(CAST.zhou, 1.5);
  await wait(0.9);
  await say(
    'zhou',
    '没有迟到。十二点整。……差点没认出来，对不起啊。',
    'Not late at all. Twelve on the dot. …I nearly didn’t know you. I’m sorry.'
  );
  converse(CAST.snowman, 1.5, { d: 4 });
  await say(
    'snowman',
    '等一下。圣诞老人不是应该有胡子吗？我这儿有的是雪。',
    'Hang on. Isn’t Santa supposed to have a beard? I’ve got plenty of snow.'
  );
  const b = await choose([
    ['要！', 'Yes, please!'],
    ['这样就很好。', 'I’m fine as I am.']
  ]);
  if (b === 0) {
    STORY.beard = true;
    noise && ok() && noise(at(), 0.2, 0.1, 1500, 'bandpass', sfxBus);
    sparkle(player.x, 1.6, player.z, 30, [0.95, 0.97, 1]);
    dress('santa');
    player.happyT = 3;
    closer(player, CAST.snowman, 1.1);
    await wait(1.5);
    await say('snowman', '完美。别靠近炉子就行。', 'Perfect. Just keep it away from the stove.');
  } else await say('snowman', '也对。圣诞老人又不是一把胡子。', 'Fair enough. Santa was never about the beard.');
  await late.packing();
}

/* reached from modules that load before this one */
provide({
  treeStage
});
