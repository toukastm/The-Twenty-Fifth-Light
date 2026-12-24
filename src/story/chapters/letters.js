import { late, provide } from '../../core/late.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, G } from '../../core/kit.js';
import { colCircle } from '../../core/collision.js';
import { P, player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { Vec } from '../../engine/lighting.js';
import { pavement } from '../../world/streets.js';
import { byDevice, glyph } from '../../ui/device.js';
import { toast } from '../../ui/hud.js';
import { layer } from '../../ui/layers.js';
import { STORY, wait } from '../clock.js';
import { roomView, shot } from '../camera.js';
import { WHO, castOf, choose, hold, release, say } from '../dialogue.js';
import { setGoal, spot, unspot } from '../goals.js';
import { closer, converse, faceChar, stand } from '../blocking.js';
import { save } from '../save.js';
import { kindle } from '../score.js';
import { gain } from '../keepsakes.js';
import { CAST, PROPS, lineNow, prop } from '../cast.js';
import { placeSleigh } from './prologue.js';

/* ---------- 第一章 · 没有地址的信 ---------- */
const LETTERS = [
  {
    id: 'skater',
    zh: '“你说过：摔倒了，我会接住你。那天我摔了十一次，你接住了十一次。”',
    en: '“You said: if you fall, I’ll catch you. I fell eleven times that day. You caught me eleven times.”',
    tag: ['摔了十一次的那封', 'The one about falling']
  },
  {
    id: 'baker',
    zh: '“我每天都很晚回家。整条街只剩你那盏灯还亮着。我从没进去过，但每天都看着它走回来。”',
    en: '“I come home late every night. Yours is the last light on the street. I have never been inside, but I walk home by it.”',
    tag: ['最后一盏灯的那封', 'The one about the last light']
  },
  {
    id: 'snowman',
    zh: '“你的鼻子是我挑的，全菜市场最直的一根。没有人看你的时候，你也一直在笑。我看见了。”',
    en: '“I picked your nose myself, the straightest in the whole market. Even when nobody was looking, you kept smiling. I saw.”',
    tag: ['挑鼻子的那封', 'The one about the nose']
  }
];
const bagEl = $('#bag');
export function bagOpen(v) {
  const show = v === undefined ? bagEl.hidden : v;
  if (!show) {
    bagEl.hidden = true;
    return;
  }
  bagEl.innerHTML =
    '<div class="sheet night"><h3>没有地址的信<small>Letters with no address</small></h3>' +
    LETTERS.map(
      l =>
        '<article class="' +
        (STORY.done['L_' + l.id] ? 'sent' : '') +
        '"><p>' +
        l.zh +
        '</p><small>' +
        l.en +
        '</small></article>'
    ).join('') +
    '<p class="tip">想一想每封信是写给谁的，走到那个人身边，' +
    '<span class="nb">' +
    byDevice({ keys: '按 ' + glyph('act'), touch: '按「说话」', pad: '按 ' + glyph('act') }) +
    '</span><small>Work out who each letter is for, walk up to them and <span class="nb">' +
    byDevice({ keys: 'press ' + glyph('act'), touch: 'tap Talk', pad: 'press ' + glyph('act') }) +
    '</span></small></p><button type="button" class="plate" data-first>收起来 · Put away</button></div>';
  bagEl.hidden = false;
  bagEl.querySelector('button').onclick = e => {
    e.stopPropagation();
    bagEl.hidden = true;
  };
}
layer(bagEl, { z: 24, close: () => bagOpen(false) });
bagEl.addEventListener('pointerdown', e => {
  if (e.target === bagEl) bagEl.hidden = true;
});
export let beiProps = null;
export function placeBei() {
  const b = CAST.bei;
  /* down in the snow among his letters, until somebody comes to help */
  if (STORY.done.letters) stand(b, 3.7, 18.6, 0.35);
  else stand(b, 3.7, 18.6, 0.35, { pose: 'sit', lift: pavement(3.7, 18.6) - 0.3 });
  b.quiet = true;
  if (!beiProps) {
    beiProps = prop(
      k => {
        for (let i = 0; i < 16; i++) {
          const a = i * 2.4,
            r = 0.7 + i * 0.11;
          k.add(
            G.box,
            Math.cos(a) * r,
            0.03 + (i % 3) * 0.004,
            Math.sin(a) * r,
            0.3,
            0.012,
            0.2,
            i % 4 ? 0xf6efe0 : 0xe8d9bd,
            { ry: a * 1.7, rx: 0.04 }
          );
          if (i % 3 === 0)
            k.add(G.box, Math.cos(a) * r, 0.038 + (i % 3) * 0.004, Math.sin(a) * r, 0.05, 0.012, 0.05, 0xb8302a, {
              ry: a * 1.7
            });
        }
        k.push(-1.5, 0, -0.3, 0.4);
        k.add(G.cyl, 0, 0.62, 0, 0.3, 1.24, 0.3, 0xb3262c);
        k.add(G.hemi, 0, 1.24, 0, 0.31, 0.2, 0.31, 0xb3262c);
        k.add(G.sphL, 0, 1.4, 0, 0.3, 0.09, 0.3, 0xf4f7ff);
        k.add(G.box, 0, 1.06, 0.27, 0.3, 0.05, 0.1, 0x24161a);
        k.add(G.box, 0, 0.84, 0.29, 0.22, 0.16, 0.03, 0xf2e2bc);
        k.add(G.cyl, 0, 0.05, 0, 0.36, 0.1, 0.36, 0x2a2024);
        k.pop();
      },
      3.7,
      0.02,
      18.6,
      0.2
    );
    colCircle(
      3.7 - 1.5 * Math.cos(0.2) - 0.3 * Math.sin(0.2),
      18.6 + 1.5 * Math.sin(0.2) - 0.3 * Math.cos(0.2),
      0.4,
      'postbox'
    );
  }
  beiProps.visible = true;
}
export function letterStage() {
  STORY.phase = 'letters';
  late.chenRoom();
  placeSleigh();
  placeBei();
  const b = CAST.bei;
  if (STORY.done.letters) return lettersOut();
  setGoal('看看他丢了什么', 'See what he has lost', b);
  b.sp = spot({ n: b, r: 2.9, zh: '跟邮差说话', en: 'Talk to the postman', btn: ['说话', 'Talk'], fn: beiTalk });
}
async function beiTalk() {
  const b = CAST.bei;
  unspot(b.sp);
  hold();
  converse(b);
  await wait(0.7);
  await say('bei', '别踩！……啊，对不起。地上都是信。', 'Careful! …Sorry. There are letters all over the ground.');
  /* he gets to his feet */
  b.pose = b.c.pose = null;
  b.c.hopT = 0.45;
  await say(
    'bei',
    '钟一停，信封上的字就全冻掉了。寄给谁，从哪里来，都没了。',
    'When the clock stopped, the ink froze right off the envelopes. Who they’re for, where they’re from. Gone.'
  );
  await say('glim', '没写名字。可还是有人在等它们。', 'No names on them. Someone is waiting for them all the same.');
  closer(b);
  await say(
    'bei',
    '里面的话还在。可是我不敢猜。送错一封信，比不送还糟。',
    'The words inside are still there. But I don’t dare guess. A letter to the wrong person is worse than no letter at all.'
  );
  const q = await choose([
    ['让我试试。', 'Let me try.'],
    ['反正我也不知道该去哪儿。', 'I don’t know where I’m going anyway.']
  ]);
  converse(b, 1.4);
  await say(
    'bei',
    q ? '那正好。信也不知道。' : '真的？……那这三封，拜托你了。',
    q ? 'Then you’ll get along. Neither do they.' : 'Really? …Then I’ll trust you with these three.'
  );
  await say(
    'bei',
    '它们就在镇上。读一读，想一想，是写给谁的。',
    'They’re all for people here in town. Read them, and think about who they could be for.'
  );
  STORY.done.letters = true;
  release();
  save();
  lettersOut();
  bagOpen(true);
}
export const lettersLeft = () => LETTERS.filter(l => !STORY.done['L_' + l.id]);
function lettersOut() {
  const n = lettersLeft().length;
  if (!n) return lettersDone();
  setGoal('把信交给对的人（' + (3 - n) + '/3）', 'Give each letter to the right person (' + (3 - n) + '/3)', null, {
    btn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3zM3 6.500l9 6.500 9-6.500"/></svg>',
    label: '看看信 · The letters',
    fn: () => bagOpen()
  });
}
/* with letters in the bag, E next to anyone offers them one */
export const canGive = n =>
  !!n &&
  STORY.on &&
  !STORY.free &&
  !STORY.lock &&
  STORY.done.letters &&
  !STORY.done.hear &&
  lettersLeft().length > 0 &&
  !n.staged;
function storyTalk(n) {
  if (!canGive(n)) return false;
  giveLetter(n);
  return true;
}
async function giveLetter(n) {
  hold();
  const left = lettersLeft();
  /* they stop for you: a walker stands still, a skater glides to a halt */
  const was = { role: n.role, baseYaw: n.baseYaw };
  n.role = 'static';
  n.staged = true; // part of the picture, so the camera does not clear them out of it
  n.c.speed = 0;
  n.c.pose = null;
  if (P.house) {
    faceChar(n.c);
    n.baseYaw = Math.atan2(player.x - n.c.x, player.z - n.c.z);
    n.c.yaw = n.baseYaw;
    shot(roomView(n.house, n.c, player, n.c.lift, [], 0.3), new Vec(n.c.x, n.c.lift + 1.08, n.c.z), 0.9, { sway: 0.012 });
  } else converse(n, 0.9);
  const done = () => {
    n.role = was.role;
    n.staged = false;
    n.baseYaw = was.baseYaw;
    n.c.pose = n.pose || null;
    n.focusT = 0.6;
    release();
  };
  const nm = Array.isArray(n.name) ? n.name : [n.name, n.name];
  WHO.npc = [nm[0], nm[1], '#ffe7c4'];
  castOf.npc = n.c;
  const i = await choose([...left.map(l => l.tag), ['只是打个招呼', 'Just say hello']], {
    title: ['给' + nm[0], 'For ' + nm[1]],
    zh: '交给这个人哪一封信？',
    en: 'Which letter is for this person?'
  });
  const l = left[i];
  if (!l) {
    const [a, b, c] = lineNow(n);
    if (n.lang === 'zh') await say('npc', a, b);
    else if (n.lang === 'en') await say('npc', b, a);
    else await say('npc', c, b, { nat: a });
    return done();
  }
  if (CAST[l.id] !== n) {
    const w = [
      ['写得真好。……可惜不是写给我的。', 'It’s beautifully written. …But it isn’t for me.'],
      ['我倒希望是写给我的。再找找？', 'I wish it were mine. Keep looking?'],
      ['这个人一定很重要吧。不过，不是我。', 'Whoever this is must matter a great deal. But it isn’t me.']
    ][(STORY.wrong = ((STORY.wrong ?? -1) + 1) % 3)];
    await say('npc', ...w);
    if (STORY.wrong === 2)
      await say(
        'glim',
        {
          skater: '摔倒……哪里最容易摔倒？滑溜溜的地方。',
          baker: '最后一盏灯。那条街上，谁要熬夜干活？',
          snowman: '鼻子是在菜市场挑的。……什么样的鼻子呀？'
        }[l.id],
        {
          skater: 'Falling… where do people fall? Somewhere slippery.',
          baker: 'The last light on. Who in town works through the night?',
          snowman: 'A nose chosen at a vegetable market. …What kind of nose is that?'
        }[l.id]
      );
    return done();
  }
  await delivered(l, n);
  done();
  lettersOut();
}
async function delivered(l, n) {
  STORY.done['L_' + l.id] = true;
  save();
  n.c.happyT = 0;
  kindle(3 - lettersLeft().length + 2, 0.1);
  sparkle(n.c.x, (n.c.lift || 0) + 1.6, n.c.z, 20, [1, 0.86, 0.5]);
  if (l.id === 'skater') {
    await say('skater', '十一次……她居然数过。', 'Eleven times… she actually counted.', {
      nat: 'Elleve gange… hun talte dem.'
    });
    await say('skater', '我还以为她早就忘了。', 'I was sure she’d forgotten long ago.', {
      nat: 'Jeg troede, hun havde glemt det for længst.'
    });
  }
  if (l.id === 'baker') {
    await say(
      'baker',
      '……我一直以为，那盏灯只是给我自己壮胆的。',
      '…I always thought that lamp was only there to keep me brave.'
    );
    await say(
      'baker',
      '原来有人靠着它回家。那今晚更不能灭了。',
      'So someone has been walking home by it. Then it certainly can’t go out tonight.'
    );
    await say(
      'baker',
      '……对了，牛奶和饼干在窗台上，年年都放。咦，我干吗跟你说这个？',
      '…Oh, the milk and biscuits are on the sill, same as every year. Now why am I telling you that?'
    );
  }
  if (l.id === 'snowman') {
    await say('snowman', '全菜市场，最直的一根……', 'The straightest in the whole market…');
    await say(
      'snowman',
      '我没有心的。可是这里，好像有点化了。',
      'I don’t have a heart, you know. But something in here seems to be melting.'
    );
  }
  n.c.happyT = 3;
  n.c.hopT = 0.45;
  toast(
    '<span class="zh">信送到了 · ' +
      (3 - lettersLeft().length) +
      ' / 3</span><span class="en">Letter delivered · ' +
      (3 - lettersLeft().length) +
      ' / 3</span>',
    2400
  );
}
function lettersDone() {
  const b = CAST.bei;
  bagOpen(false);
  b.pose = b.c.pose = null;
  setGoal('回去告诉小北', 'Go back and tell Bei', b);
  b.sp = spot({
    n: b,
    r: 2.9,
    zh: '告诉他，都送到了',
    en: 'Tell him they’re delivered',
    btn: ['说话', 'Talk'],
    fn: beiGift
  });
}
async function beiGift() {
  const b = CAST.bei;
  unspot(b.sp);
  hold();
  converse(b, 1.1);
  await wait(0.6);
  await say('bei', '三封都对了？你怎么知道的？', 'All three? How did you know?');
  await choose([
    ['我听出来的。', 'I could hear it.'],
    ['他们自己说的，只是没人注意。', 'They’d already told everyone. Nobody noticed.']
  ]);
  await say('bei', '……等一下。有样东西。', '…Wait. There’s something.');
  /* a small parcel, still in last year's paper, held out between the two of you */
  const f = b.c.yaw,
    box = prop(
      k => {
        k.add(G.box, 0, 0, 0, 0.3, 0.22, 0.26, 0xefe2c4);
        k.add(G.box, 0, 0, 0, 0.31, 0.23, 0.045, 0xb8302a);
        k.add(G.box, 0, 0, 0, 0.045, 0.23, 0.27, 0xb8302a);
        for (const q of [-1, 1]) k.add(G.sphL, q * 0.06, 0.14, 0, 0.07, 0.035, 0.035, 0xb8302a, { rz: q * 0.5 });
        k.add(G.box, 0.09, 0.114, 0.08, 0.1, 0.004, 0.06, 0xfdf5e2, { ry: 0.4 });
      },
      b.c.x + Math.sin(f) * 0.52,
      pavement(b.c.x, b.c.z) + 0.78,
      b.c.z + Math.cos(f) * 0.52,
      f
    );
  b.pose = b.c.pose = 'work';
  sparkle(box.position.x, box.position.y + 0.2, box.position.z, 8, [1, 0.86, 0.5]);
  closer(b, player, 1.8, { d: 2.4 });
  await say(
    'bei',
    '去年圣诞节早上，有人把它放在我门口。没写是谁送的。我一直没舍得拆。',
    'Last Christmas morning someone left this on my doorstep. It didn’t say who from. I never had the heart to open it.'
  );
  await say('bei', '不知道为什么，我觉得它是你的。', 'I don’t know why, but I think it belongs to you.');
  await late.memory('hear', () => {
    PROPS.remove(box);
    box.geometry.dispose();
    b.pose = b.c.pose = null;
    converse(b, 0);
  });
  await gain('hear');
  await say('glim', '等等。你的围巾，刚才是红色的吗？', 'Hold on. Was your scarf red a moment ago?');
  await say(
    'glim',
    '还有……你听。好细的声音，像金线一样。有三个人在许愿。',
    'And… listen. Such thin little sounds, like golden threads. Three people are making a wish.'
  );
  release();
  save();
  late.openStage();
}

/* reached from modules that load before this one */
provide({
  bagEl,
  canGive,
  placeBei,
  letterStage,
  storyTalk
});
