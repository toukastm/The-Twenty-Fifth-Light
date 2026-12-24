import { provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { btn, player } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { chime } from '../audio/sound.js';
import { toggleBgm } from '../audio/music.js';
import { byDevice } from './device.js';
import { layer } from './layers.js';
import { navMenu } from './places.js';
import { STORY } from '../story/clock.js';
import { chapterOf, dropSave, save } from '../story/save.js';
import { NOTES } from '../story/script-lines.js';
import { dress } from '../story/wardrobe.js';
import { GIFTS_BACK } from '../story/keepsakes.js';
import { CAST } from '../story/cast.js';
import { lettersLeft } from '../story/chapters/letters.js';
import { FAWN } from '../story/chapters/fawn.js';
import { openLetter } from '../story/chapters/letter.js';

/* ---------- what Glim would say if you asked ---------- */
const LETTER_HINT = {
  skater: [
    '总会有人摔倒的地方，是溜冰池。在广场的东南边。',
    'People fall on the ice. The skating pond is south-east of the square.'
  ],
  baker: [
    '开到最晚的是面包房。它就在广场附近，进屋去找。',
    'The bakery stays open latest. It’s near the square. Go inside.'
  ],
  snowman: ['用胡萝卜当鼻子的人，就站在大树东边。', 'Someone with a carrot for a nose stands just east of the tree.']
};
/* the three wishes can be heard in any order, so the hint is about the one that has been taken up, or else the closest */
function wishHint(d) {
  const at = (q, k) => Math.hypot(q.x - player.x, q.z - player.z) - (STORY.wish === k ? 1000 : 0),
    list = [
      !d.brave && ['fawn', at(d.fawnSeen ? FAWN : CAST.kid.c, 'fawn')],
      !d.voice && ['bells', at(CAST.ella.c, 'bells')],
      !d.warm && ['ring', at(CAST.lady.c, 'ring')]
    ].filter(Boolean);
  const [k] = list.reduce((a, b) => (b[1] < a[1] ? b : a));
  if (k === 'fawn')
    return d.fawnSeen
      ? [
          '小鹿抬头的时候，停下不动；它低头的时候，再往前走。',
          'When the fawn looks up, stand still. When it lowers its head, walk.'
        ]
      : [
          '广场西南边有个堆雪人的孩子，正盯着什么东西看。',
          'South-west of the square a child is making a snowman, and keeps looking at something.'
        ];
  if (k === 'bells')
    return d.ellaMet
      ? byDevice({
          keys: [
            '钟唱什么，你就敲什么。从左到右，也可以按数字键 1 到 6。',
            'Repeat what the bells sing. Keys 1 to 6 work too, left to right.'
          ],
          touch: ['钟唱什么，你就敲什么。', 'Repeat what the bells sing.'],
          pad: ['钟唱什么，你就敲什么。', 'Repeat what the bells sing.']
        })
      : [
          '大教堂前面有一排钟。有个人站在旁边，想不起第一个音。',
          'There is a row of bells before the cathedral, and someone beside them who can’t find the first note.'
        ];
  return d.gazMet
    ? [
        '碰一盏灯，它和两边的灯都会变。多试几次，小光会帮你。',
        'Touching a lantern flips it and both its neighbours. Keep trying and Glim will help.'
      ]
    : [
        '镇子西南角的凉亭里，有两个人坐在黑地里。',
        'In the gazebo, down in the south-west corner of town, two people are sitting in the dark.'
      ];
}
function hintNow() {
  const d = STORY.done;
  if (STORY.free) {
    if (STORY.stars.length < 24)
      return [
        '还有纸星星没亮。路口、镇子的四个角、教堂后面，都去看看。',
        'Some paper stars are still dark. Try crossings, the far corners of town, and behind the cathedral.'
      ];
    return d.sky
      ? ['二十四盏都亮了。第二十五盏，就在你头上。', 'All twenty-four are lit. The twenty-fifth is right above you.']
      : ['二十四盏都亮了。到屋外去，抬头看看那棵树。', 'All twenty-four are lit. Go outside, and look up at the tree.'];
  }
  if (!d.gate) return ['跟着光，走进南门。', 'Follow the light through the south gate.'];
  if (!d.square) return ['沿着大道一直往北，走到那棵大树。', 'Head north up the avenue to the great tree.'];
  if (!d.letters)
    return ['广场南边，有个人蹲在雪里捡信。', 'South side of the square: someone is picking letters out of the snow.'];
  if (!d.hear) {
    const l = lettersLeft()[0];
    return l ? LETTER_HINT[l.id] : ['三封都送到了，回去找小北。', 'All three are delivered. Go back to Bei.'];
  }
  if (STORY.phase === 'open') return wishHint(d);
  if (STORY.phase === 'clock')
    return ['滴答声是从玩具铺传来的，就在广场边上。', 'The ticking comes from the toy shop, right by the square.'];
  return ['去广场中间的大树下。', 'Go to the great tree in the middle of the square.'];
}

/* ---------- the journal: what has come back, what to do next, and an advent calendar of the notes found so far ---------- */
const bookEl = $('#journal');
let day = -1;
const dayHTML = i =>
  i < 0
    ? '<em></em><p>纸星星底下，都压着一张小纸条。<small>There is a slip of paper under every paper star.</small></p>'
    : '<em>12.' + String(i + 1).padStart(2, '0') + '</em><p>' + NOTES[i][2] + '<small>' + NOTES[i][3] + '</small></p>';
function turnTo(i) {
  day = i;
  bookEl.querySelector('.day').innerHTML = dayHTML(i);
  for (const b of bookEl.querySelectorAll('.stars button')) b.setAttribute('aria-current', +b.dataset.i === i);
}
function draw() {
  const d = STORY.done,
    h = hintNow(),
    [zh, en] = chapterOf(STORY);
  bookEl.innerHTML =
    '<div class="sheet"><button type="button" class="x" aria-label="关闭 · Close">×</button><h3>' +
    zh +
    '<small>' +
    en +
    '</small></h3><div class="mems">' +
    Object.entries(GIFTS_BACK)
      .map(
        ([k, g]) =>
          '<div class="' +
          (d[k] ? 'on' : '') +
          '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
          g.icon +
          '"/></svg><b>' +
          (d[k] ? g.zh : '？') +
          '</b><small>' +
          (d[k] ? g.en : '&nbsp;') +
          '</small></div>'
      )
      .join('') +
    '</div><p class="tip"><b>小光的提示</b> ' +
    h[0] +
    '<small>' +
    h[1] +
    '</small></p>' +
    (STORY.free
      ? '<div class="row"><button type="button" class="plate" data-a="letter">重读那封信 · Read the letter</button><button type="button" class="plain" data-a="coat">' +
        (STORY.outfit === 'santa' ? '换回米白外套 · Cream coat' : '穿上红外套 · Santa’s coat') +
        '</button></div>'
      : '') +
    '<h4>纸星星<small>Paper stars · ' +
    STORY.stars.length +
    ' / 24</small></h4><ol class="stars">' +
    NOTES.map((n, i) =>
      STORY.stars.includes(i)
        ? '<li class="on"><button type="button" data-i="' +
          i +
          '" aria-label="12.' +
          (i + 1) +
          '">' +
          (i + 1) +
          '</button></li>'
        : '<li>' + (i + 1) + '</li>'
    ).join('') +
    '</ol><div class="day" aria-live="polite"></div><div class="row"><button type="button" class="plain" data-a="again">从头开始 · Start over</button></div></div>';
  turnTo(STORY.stars.includes(day) ? day : (STORY.stars[STORY.stars.length - 1] ?? -1));
  for (const b of bookEl.querySelectorAll('.stars button')) b.onclick = () => turnTo(+b.dataset.i);
  bookEl.querySelector('.x').onclick = () => toggleJournal(false);
  for (const b of bookEl.querySelectorAll('[data-a]')) b.onclick = () => act(b);
}
function act(b) {
  const a = b.dataset.a;
  if (a === 'letter') {
    toggleJournal(false);
    openLetter(false);
  }
  if (a === 'coat') {
    STORY.coat = STORY.outfit === 'santa' ? 'home' : 'santa';
    dress(STORY.coat);
    sparkle(player.x, 1.4, player.z, 24, [1, 0.8, 0.4]);
    chime();
    toggleJournal(false);
    save();
  }
  if (a === 'again') {
    if (!b.dataset.sure) {
      b.dataset.sure = 1;
      b.textContent = '再按一次，确定从头开始 · Press again to confirm';
      return;
    }
    dropSave();
    location.reload();
  }
}
export function toggleJournal(show = bookEl.hidden) {
  if (show && (STORY.lock || !STORY.on)) return;
  if (show) {
    navMenu.hidden = true;
    toggleBgm(false);
    draw();
  }
  bookEl.hidden = !show;
}
bookEl.addEventListener('pointerdown', e => {
  if (e.target === bookEl) toggleJournal(false);
});
layer(bookEl, { z: 24, key: 'KeyJ', close: () => toggleJournal(false) });
btn('#bBook', () => live.started && toggleJournal());
$('#stars').onclick = () => live.started && toggleJournal();

/* reached from modules that load before this one */
provide({
  bookEl,
  toggleJournal
});
