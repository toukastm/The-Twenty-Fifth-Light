import { late, provide } from '../../core/late.js';
import { live } from '../../core/live.js';
import { RECIPIENT, SENDER, MEMORY_ZH, MEMORY_EN } from '../../config/card.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, damp } from '../../core/kit.js';
import { blocked } from '../../core/collision.js';
import { Vec } from '../../engine/lighting.js';
import { NPCS } from '../../characters/townsfolk.js';
import { P, player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { cardBus, cel, chime, ok, wishSound } from '../../audio/sound.js';
import { NOTE } from '../../audio/music.js';
import { toast, updateHUD } from '../../ui/hud.js';
import { layer } from '../../ui/layers.js';
import { SANTA } from '../../spectacle/route.js';
import { SLEIGH } from '../../spectacle/sleigh.js';
import { TOUR } from '../../spectacle/spectacle.js';
import { STORY, esc, until, wait } from '../clock.js';
import { shot } from '../camera.js';
import { bars, cap, choose, fade, fadeEl, hold, release, say, skipUI } from '../dialogue.js';
import { setGoal, spot, unspot } from '../goals.js';
import { converse, putPlayer } from '../blocking.js';
import { save } from '../save.js';
import { NOTES, WISHES } from '../script-lines.js';
import { music } from '../score.js';
import { GL } from '../glim.js';
import { CAST, castHome } from '../cast.js';
import { atBook, bookMake, bookShot } from './prologue.js';
import { HOLDING, holdEl, holdUI } from './star.js';
import { WORLD } from './flight.js';

/* =====================================================================================
   chapter six: the last gift, the desk, the letter
   ===================================================================================== */
export const WHO_NAME = () => RECIPIENT.trim(); // as written: for canvas and textContent. In markup use esc(WHO_NAME())
/* what is said about the flight depends on who did the carrying */
function flightWords() {
  const f = STORY.fly || { hits: 0, helped: 0 },
    n = f.hits | 0,
    m = f.helped | 0;
  if (n && !m)
    return {
      a: ['全世界的灯，都亮了。', 'Every light in the world is on.'],
      b: [
        '你敲开了 ' + n + ' 扇窗。剩下的，是他们一家一家传过去的。',
        'You brought light to ' + n + (n > 1 ? ' homes' : ' home') + '. The rest passed it on, door to door.'
      ],
      c: [
        '今晚你点亮的每一扇窗，从一开始就站在那里。',
        'Every window you lit tonight had been standing there from the beginning.'
      ]
    };
  if (n)
    return {
      a: ['全世界的灯，都亮了。', 'Every light in the world is on.'],
      b: [
        '你送到了 ' + n + ' 户，小光替你送了 ' + m + ' 户。剩下的，是他们一家一家传过去的。',
        'You reached ' +
          n +
          (n > 1 ? ' homes' : ' home') +
          ', and Glim carried ' +
          m +
          ' more for you. The rest passed it on, door to door.'
      ],
      c: [
        '今晚亮起来的每一扇窗，从一开始就站在那里。',
        'Every window that lit up tonight had been standing there from the beginning.'
      ]
    };
  return {
    a: ['全世界的灯，都亮了。', 'Every light in the world is on.'],
    b: [
      '心愿是你选的，路是小光替你跑的。一户一户，都送到了。',
      'You chose the wishes, and Glim carried them for you, from door to door.'
    ],
    c: [
      '今晚亮起来的每一扇窗，从一开始就站在那里。',
      'Every window that lit up tonight had been standing there from the beginning.'
    ]
  };
}
/* the last gift, in four stretches that can each be picked up again: lit, desk, envelope, reading */
export async function lastGift(from = 'lit') {
  STORY.phase = 'last';
  setGoal('');
  music(from === 'lit' ? 's-hope' : 's-box');
  if (from === 'lit') {
    const F = flightWords();
    await cap(...F.a, 3);
    await cap(...F.b, 4.2);
    await say('glim', '喂。是我，口袋里的那一点点。', 'Hey. It’s me. The little piece in your pocket.');
    await say(
      'glim',
      '袋子空了。……不对，最底下还有一份。很小很小。',
      'The sack is empty. …No, wait. There’s one left at the very bottom. A tiny one.'
    );
    await choose([
      ['是给谁的？', 'Who is it for?'],
      ['名单上没有这一份。', 'It isn’t on the list.']
    ]);
    await say(
      'glim',
      '标签写得很大，从这儿看不见。得飞高一点。',
      'The label is written very large. You can’t read it from down here. We’ll have to go higher.'
    );
    await say('glim', '再高一点。高到能看见全部。', 'Higher. High enough to see all of it.');
    const set = WORLD.rise(),
      done = holdUI('按住，一直往上', 'Hold, and keep rising'),
      bar = holdEl.querySelector('i');
    let u = 0,
      v = 0,
      idle = 0,
      nt = 0;
    music('off');
    await until(dt => {
      idle = HOLDING.on ? 0 : idle + dt;
      v = damp(v, HOLDING.on || STORY.fast ? 1 : idle > 8 ? 0.4 : 0, 1.6, dt);
      u = Math.min(1, u + v * dt * 0.083 * (STORY.fast ? 3 : 1));
      set(u);
      bar.style.transform = 'scaleX(' + u + ')';
      if (u * 17 > nt) {
        const s = [
          'E4',
          'G4',
          'A4',
          'G4',
          'E4',
          'D4',
          'E4',
          'G4',
          'D4',
          'C5',
          'E5',
          'G5',
          'A5',
          'G5',
          'E5',
          'D5',
          'C6'
        ];
        if (ok()) cel(NOTE(s[nt % 17]), 0, 0.07, 3, cardBus);
        nt++;
      }
      return u >= 1;
    });
    done();
    set(1);
    document.body.classList.add('reveal');
    await wait(2.6);
    music('s-box');
    await cap(...F.c, 4.4, 'low');
    await cap('它们不是随便站的。', 'They were never standing just anywhere.', 3, 'low');
    await cap('它们站成了一个名字。', 'They were standing in the shape of a name.', 3.4, 'low');
    await cap('你的名字。', 'Yours.', 4, 'low big');
    await wait(0.8);
    await say('glim', '有件事，我一直没告诉你。', 'There’s something I haven’t told you.');
    await say('glim', '树顶上那颗星星，只是我的一半。', 'That star on top of the tree is only half of me.');
    await choose([['那另一半呢？', 'And the other half?']]);
    save('desk');
    fadeEl.style.background = '#fff4dc';
    await fade(1, 1.6);
    document.body.classList.remove('reveal');
    WORLD.leave();
  }
  SLEIGH.root.visible = false;
  STORY.riding = false;
  late.DESK.open();
  await wait(0.4);
  if (from === 'lit' || from === 'desk') {
    late.DESK.shot([0, 3.05, 0.4], [0, 2.62, -3.6], [0, 2.75, 1.5], [0, 2.35, -3.4], 6);
    await fade(0, 1.8);
    await wait(1.8);
    late.DESK.shot(null, null, [1, 2.3, 5.5], [0, 1.25, -1.2], 8);
    await wait(3.2);
    await cap('这个世界，是一张贺卡。', 'This world is a card.', 4, 'low');
    await wait(1.2);
    late.DESK.glim('lamp');
    late.DESK.shot(null, null, [-3.9, 3.7, 7.6], [0.5, 1.35, -1], 7);
    await wait(3.6);
    await say('lamp', '在你的小镇里，我是那颗星星。', 'Inside your town, I was the star.');
    await say('lamp', '在这张书桌上，我是一盏台灯。', 'Here on the desk, I’m a lamp.');
    late.DESK.shot(null, null, [-4.4, 1.35, 3.9], [-3.1, 0.1, 1.3], 4.5);
    await wait(2.2);
    await say(
      'lamp',
      '有个人坐在灯下，想着你。最先画下来的，是一盏灯。',
      'Someone sat down beneath me, thinking of you. The first thing they drew was a single lamp.'
    );
    late.DESK.shot(null, null, [2.1, 1.15, 4.4], [3.3, 0.2, 2], 4.5);
    await wait(1.6);
    await say(
      'lamp',
      '然后铺石头，搭楼梯，给两百个人起名字。再让雪落下来，让你想抬头。',
      'Then came the stones, and the stairs, and names for two hundred people. And then snow, so you would look up.'
    );
    late.DESK.shot(null, null, [0.09, 0.115, 0.66], [0, 0.1, 0.26], 5);
    await wait(3);
    await say(
      'lamp',
      '登记簿上空着的那一行，你大概以为，该写“圣诞老人”。',
      'That empty line in the guest book. You probably thought it should say Santa Claus.'
    );
    await say(
      'lamp',
      '可是这个世界写下的第一个词，比雪还早，比灯还早，……是你的名字。',
      'But the first word ever written here, before the snow, before the lamps… was yours.'
    );
    late.DESK.shot(null, null, [-0.8, 2.75, 4.75], [-0.95, 0.05, 2.95], 4.5);
    await wait(3);
    await say('lamp', '有一封信，是给你的。现在可以拆开了。', 'There’s a letter for you. You can open it now.');
  } else {
    late.DESK.lampOn();
    late.DESK.shot([-0.9, 3, 5.1], [-0.95, 0.05, 2.95], [-0.8, 2.75, 4.75], [-0.95, 0.05, 2.95], 3);
    await fade(0, 1.6);
  }
  bars(false);
  skipUI(false);
  if (from !== 'reading') {
    save('envelope');
    const e = $('#envelope');
    e.hidden = false;
    e.querySelector('b').textContent = WHO_NAME();
    void e.offsetWidth;
    e.classList.add('on');
    let open = false;
    const go = () => (open = true);
    e.onclick = ev => {
      ev.stopPropagation();
      go();
    };
    const mode = {
      key: ev => {
        if (['Space', 'Enter', 'KeyE'].includes(ev.code) && !ev.repeat) {
          go();
          return true;
        }
      }
    };
    STORY.mode = mode;
    await until(() => open);
    STORY.mode = null;
    e.classList.remove('on');
    setTimeout(() => (e.hidden = true), 500);
  }
  STORY.done.world = true;
  letterFacts();
  save('reading');
  openLetter(true);
}

/* ---------- the letter ----------
   Everything in it is either something the creator wrote or something this player did. The facts are taken once, the first time it is opened,
   and kept; what happens afterwards only ever goes into a postscript. */
function letterFacts() {
  if (STORY.letter) return STORY.letter;
  const f = STORY.fly;
  return (STORY.letter = {
    at: new Date().toISOString(),
    stars: STORY.stars.length,
    bless: [...STORY.bless],
    own: STORY.own,
    laughed: STORY.laughed.size,
    first: f && f.first ? { ...f.first } : null,
    hits: f ? f.hits | 0 : 0,
    helped: f ? f.helped | 0 : 0
  });
}
function letterHTML() {
  const L = letterFacts(),
    n = L.stars | 0,
    own = String(L.own || ''),
    b = (L.bless || []).map(i => WISHES.find(w => w.id === i)).filter(Boolean),
    p = [],
    add = (zh, en, c = '') => p.push('<p class="zh ' + c + '">' + zh + '</p><p class="en ' + c + '">' + en + '</p>');
  add(
    '如果可以为一个人造一个宇宙，只是为了说一声圣诞快乐，它该是什么样子？',
    'If you could make a whole universe for one person, just to say Merry Christmas, what would it be like?'
  );
  add(
    '我想，它应该会下雪。门都不上锁。里面的人要认得你，不管你穿着什么样的外套走进来。',
    'I think it should snow. None of the doors should be locked. And the people inside should know you, whatever coat you arrive in.'
  );
  add(
    '所以我让你做了一晚上的圣诞老人。不是因为那件红衣服，是因为我认识的你，本来就是这样的：把好的东西，一样一样分给别人。',
    'So I let you be Santa Claus for a night. Not for the red coat. It’s because the person I know has always been like this: giving the good things away, one by one.'
  );
  add('今晚，也该有人还给你一点了。', 'Tonight, it was time someone gave a little of it back.');
  const fw = L.first && WISHES.find(w => w.id === L.first.wish);
  if (fw)
    L.first.by === 'you'
      ? add(
          '你点亮的第一扇窗，送去的是“' + fw.zh + '”。' + fw.first[0],
          'The first window you lit carried “' + fw.en + '.” ' + fw.first[1]
        )
      : add(
          '第一扇窗，是小光替你点亮的，送去的是你选的“' + fw.zh + '”。' + fw.first[0],
          'Glim lit the first window for you, with a wish you chose: “' + fw.en + '.” ' + fw.first[1]
        );
  for (const w of b) add(w.back[0], w.back[1]);
  if (own) {
    add(
      '你写给全世界的那一句话，这张贺卡替你收着：',
      'You wrote a line for the whole world. The card has kept those words for you:',
      'pre'
    );
    p.push('<p class="zh own">' + esc(own) + '</p>');
  }
  if (L.laughed > 4)
    add(
      '对了，今晚有 ' + L.laughed + ' 个人，是被你逗笑的。',
      'By the way, ' + L.laughed + ' people laughed tonight because of you.'
    );
  if (MEMORY_ZH.trim() || MEMORY_EN.trim())
    p.push(
      (MEMORY_ZH.trim() ? '<p class="zh own">' + esc(MEMORY_ZH.trim()) + '</p>' : '') +
        (MEMORY_EN.trim() ? '<p class="en own">' + esc(MEMORY_EN.trim()) + '</p>' : '')
    );
  if (n >= NOTES.length)
    add(
      '镇上的二十四盏纸星星，你全都找到了。那我就不用解释，这张贺卡是怎么做出来的了。',
      'You found all twenty-four paper stars. So I don’t need to explain how this card came to be.'
    );
  else
    add(
      '镇上挂着二十四盏纸星星，从十二月一日数到平安夜。' +
        (n ? '你找到了 ' + n + ' 盏。剩下的不急，它们会一直等你。' : '不急，它们会一直等你。'),
      'Twenty-four paper stars hang in the town, one for each day up to Christmas Eve. ' +
        (n ? 'You have found ' + n + '. No hurry about the rest. They’ll wait.' : 'No hurry. They’ll wait for you.')
    );
  add('第二十五盏，是你。', 'The twenty-fifth light is you.');
  const ps = [],
    d = STORY.stars.length - n,
    q = STORY.laughed.size - (L.laughed | 0);
  if (d > 0)
    ps.push(
      STORY.stars.length >= NOTES.length
        ? ['又及：二十四盏纸星星，你都找齐了。', 'P.S. You have found all twenty-four paper stars now.']
        : [
            '又及：后来，你又找到了 ' + d + ' 盏纸星星。',
            'P.S. Since then, you have found ' + d + ' more paper star' + (d > 1 ? 's' : '') + '.'
          ]
    );
  if (q > 0)
    ps.push([
      '又及：后来，又有 ' + q + ' 个人被你逗笑了。',
      'P.S. Since then, ' + q + ' more ' + (q > 1 ? 'people have' : 'person has') + ' laughed because of you.'
    ]);
  return (
    '<h2>' +
    esc(WHO_NAME()) +
    '：</h2>' +
    p.join('') +
    '<p class="zh big">圣诞快乐。</p><p class="en">Merry Christmas.</p>' +
    (SENDER.trim() ? '<p class="sign">' + esc(SENDER.trim()) + '</p>' : '') +
    (ps.length
      ? '<div class="ps">' +
        ps.map(([z, e]) => '<p class="zh">' + z + '</p><p class="en">' + e + '</p>').join('') +
        '</div>'
      : '')
  );
}
const letter2 = $('#letter2');
layer(letter2, { z: 26, read: true, close: () => letter2.querySelector('button').click() });
export function openLetter(first) {
  const made = !STORY.letter;
  letter2.innerHTML =
    '<div class="paper" tabindex="-1">' +
    letterHTML() +
    '<button type="button">' +
    (first ? '回到小镇 · Back to the town' : '收好 · Put it away') +
    '</button></div>';
  if (made) save();
  letter2.hidden = false;
  void letter2.offsetWidth;
  letter2.classList.add('on');
  letter2.querySelector('.paper').scrollTop = 0;
  STORY.reading = true;
  let shut = false;
  letter2.querySelector('button').onclick = e => {
    e.stopPropagation();
    if (shut) return;
    shut = true;
    letter2.classList.remove('on');
    STORY.reading = false;
    setTimeout(() => (letter2.hidden = true), 600);
    if (first) {
      save('home');
      homecoming();
    }
  };
}
async function homecoming() {
  await late.DESK.goodnight();
  late.DESK.close();
  late.goFree(true);
  hold();
  putPlayer(1.2, 12.5, 0.2);
  shot(new Vec(2.1, 1.5, 16.4), new Vec(1, 1.35, 11), 0);
  shot(new Vec(3.4, 2.1, 18.8), new Vec(0.6, 3.4, 8), 7);
  live.fwT = 14;
  live.fwNext = 0.6;
  await fade(0, 1.8);
  await wait(1.4);
  await say('glim', '欢迎回来。', 'Welcome back.');
  await say(
    'glim',
    '不用再赶去哪里了。每一户的门都开着，每个人都有话想对你说。',
    'There’s nowhere you need to be. Every door is open, and everyone here has something to say to you.'
  );
  release();
  epilogue();
}
/* everyone in town has said hello but one */
async function lastWish() {
  if (STORY.lastW) return;
  STORY.lastW = true;
  hold();
  GL.big = 2.1;
  GL.src.dist = 16;
  const by = NPCS.filter(n => !n.away && n.house === P.house && Math.hypot(n.c.x - player.x, n.c.z - player.z) < 6.5);
  for (const n of by) {
    n.away = true;
    n.bubT = 0;
  }
  const a = player.yaw;
  GL.at = new Vec(player.x + Math.sin(a) * 0.95, P.baseShow + 2.05, player.z + Math.cos(a) * 0.95);
  let best = a;
  for (const d of [0.9, -0.9, 0.5, -0.5, 1.5, -1.5, 2.4, -2.4, 3.1])
    if ([2, 3, 3.8].every(r => !blocked(player.x + Math.sin(a + d) * r, player.z + Math.cos(a + d) * r, 0.3))) {
      best = a + d;
      break;
    }
  if (!P.house)
    shot(
      new Vec(player.x + Math.sin(best) * 3.7, P.baseShow + 1.55, player.z + Math.cos(best) * 3.7),
      new Vec(player.x + Math.sin(a) * 0.4, P.baseShow + 1.25, player.z + Math.cos(a) * 0.4),
      1.4
    );
  await wait(1);
  await say('glim', '一百九十九份祝福了。还差一份。', 'One hundred and ninety-nine wishes. One short.');
  await say('glim', '第两百份，是我的。', 'The two-hundredth is mine.');
  await say('glim', '圣诞快乐，' + WHO_NAME() + '。', 'Merry Christmas, ' + WHO_NAME() + '.');
  live.wishes++;
  STORY.done.all = true;
  updateHUD();
  wishSound();
  for (let k = 0; k < 4; k++) sparkle(GL.p.x, GL.p.y + k * 0.2, GL.p.z, 18, [1, 0.84, 0.45]);
  save();
  GL.at = null;
  GL.big = 1;
  GL.src.dist = 11;
  for (const n of by) n.away = false;
  release();
  STORY.lastW = false;
  toast(
    '<span class="zh">全镇的祝福都收到了 · ' +
      live.wishes +
      ' / ' +
      NPCS.length +
      '</span><span class="en">Every wish in town is yours.</span>',
    5200
  );
}
/* who can still be greeted: the old Santa is not in town while you are */
const roster = () => (STORY.on ? NPCS.filter(n => n !== SANTA) : NPCS);
function metOne(n) {
  if (!STORY.on || !STORY.free) return;
  const i = NPCS.indexOf(n);
  if (!STORY.met.includes(i)) STORY.met.push(i);
  save();
}
export function wishStep() {
  if (
    STORY.free &&
    !STORY.done.all &&
    !STORY.lastW &&
    !STORY.lock &&
    !STORY.reading &&
    !TOUR.lock &&
    !P.dom &&
    live.wishes === NPCS.length - 1 &&
    live.finaleDone &&
    live.fwT <= 0 &&
    $('#letter').hidden &&
    roster().every(n => n.met)
  )
    lastWish();
}
/* page one of the guest book: the first entry is older than the town, and tonight's line is signed by whoever is playing */
const guestEl = $('#guest');
layer(guestEl, { z: 26 }); // the pen is in your hand: it is signed before it is closed
async function guestPage() {
  const el = guestEl,
    d = new Date(),
    zh = d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日',
    en = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  let done = false;
  el.innerHTML =
    '<div class="paper"><h3>来客登记簿<small>Guest Book · 1</small></h3><dl><dt>姓名<small>Name</small></dt><dd class="nm">' +
    esc(WHO_NAME()) +
    '</dd><dt>什么时候来<small>Arriving</small></dt><dd>还没来。先把位置留着。<small>Not here yet. Keeping the place.</small></dd><dt>为什么来<small>Reason for visit</small></dt><dd>来收一份礼物。<small>To be given something.</small></dd></dl><div class="line"><span>' +
    zh +
    '<small>' +
    en +
    '</small></span><b>来了。<small>Here.</small></b></div><button type="button">签在今天 · Sign for today</button></div>';
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('on');
  const bt = el.querySelector('button');
  let signed = 0;
  const go = () => {
    if (!signed) {
      signed = 1;
      el.classList.add('signed');
      chime();
      if (ok()) [784, 988, 1175].forEach((q, i) => cel(q, 0.25 + i * 0.16, 0.06, 2.2, cardBus));
      bt.textContent = '合上 · Close the book';
    } else done = true;
  };
  bt.onclick = e => {
    e.stopPropagation();
    go();
  };
  STORY.mode = {}; // the evening waits for the pen; the keys belong to the page itself (ui/layers.js)
  await until(() => done);
  STORY.mode = null;
  el.classList.remove('on', 'signed');
  setTimeout(() => (el.hidden = true), 500);
}
export function epilogue() {
  const z = CAST.zhou;
  bookMake();
  if (STORY.done.book) return setGoal('');
  setGoal('有空的话，去南门看看守门人的登记簿', 'When you feel like it, visit the gatekeeper’s guest book', z);
  z.sp = spot({
    n: z,
    r: 3.2,
    zh: '看看登记簿',
    en: 'Look at the guest book',
    btn: ['看看', 'Look'],
    fn: async () => {
      unspot(z.sp);
      hold();
      await atBook();
      converse(z, 1.2, { d: 3.4 });
      await wait(0.8);
      await say('zhou', '你来啦！那一行，我还给你空着呢。', 'There you are! I’ve kept that line empty for you.');
      await say('zhou', '来，笔给你。……咦？', 'Here’s the pen. …Hm?');
      bookShot(1.8);
      await say(
        'zhou',
        '你看，第一页上早就有字了。墨都旧了。',
        'Look at this. There’s already something on the very first page. The ink is old.'
      );
      await guestPage();
      converse(z, 1.4, { d: 3.4 });
      await say('zhou', '原来这本登记簿，是从你开始的。', 'So this whole book began with you.');
      await say('zhou', '那就不说欢迎光临了。……欢迎回家。', 'Then I won’t say “welcome to our town”. …Welcome home.');
      STORY.done.book = true;
      castHome();
      save();
      release();
      setGoal('');
      toast(
        '<span class="zh">故事讲完了，小镇还在。</span><span class="en">The story is told. The town stays.</span>',
        5200
      );
    }
  });
}

/* reached from modules that load before this one */
provide({
  lastGift,
  metOne
});
