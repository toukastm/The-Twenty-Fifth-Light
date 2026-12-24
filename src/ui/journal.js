import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { btn, player } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { chime } from '../audio/sound.js';
import { toggleBgm } from '../audio/music.js';
import { navMenu } from './places.js';
import { STORY } from '../story/clock.js';
import { dropSave, save } from '../story/save.js';
import { NOTES } from '../story/script-lines.js';
import { dress } from '../story/wardrobe.js';
import { GIFTS_BACK } from '../story/keepsakes.js';
import { lettersLeft } from '../story/chapters/letters.js';
import { openLetter } from '../story/chapters/letter.js';

/* ---------- the journal ---------- */
const bookEl = $('#journal');
const hintNow = () => {
  const d = STORY.done;
  if (STORY.free)
    return STORY.stars.length < 24
      ? [
          '还有纸星星没亮。路口、镇子的四个角、教堂后面，都去看看。',
          'Some paper stars are still dark. Try crossings, the far corners of town, and behind the cathedral.'
        ]
      : ['二十四盏都亮了。第二十五盏，就在你头上。', 'All twenty-four are lit. The twenty-fifth is right above you.'];
  if (!d.gate) return ['跟着光，走进南门。', 'Follow the light through the south gate.'];
  if (!d.square) return ['沿着大道一直往北，走到那棵大树。', 'Head north up the avenue to the great tree.'];
  if (!d.letters)
    return ['广场南边，有个人蹲在雪里捡信。', 'South side of the square: someone is picking letters out of the snow.'];
  if (!d.hear) {
    const l = lettersLeft()[0];
    if (!l) return ['三封都送到了，回去找小北。', 'All three are delivered. Go back to Bei.'];
    return {
      skater: [
        '总会有人摔倒的地方，是溜冰池。在广场的东南边。',
        'People fall on the ice. The skating pond is south-east of the square.'
      ],
      baker: [
        '开到最晚的是面包房。它就在广场附近，进屋去找。',
        'The bakery stays open latest. It’s near the square. Go inside.'
      ],
      snowman: [
        '用胡萝卜当鼻子的人，就站在大树东边。',
        'Someone with a carrot for a nose stands just east of the tree.'
      ]
    }[l.id];
  }
  if (STORY.phase === 'open')
    return !d.brave
      ? [
          '小鹿抬头的时候，停下不动；它低头的时候，再往前走。',
          'When the fawn looks up, stand still. When it lowers its head, walk.'
        ]
      : !d.voice
        ? [
            '钟唱什么，你就敲什么。从左到右，也可以按数字键 1 到 6。',
            'Repeat what the bells sing. Keys 1 to 6 work too, left to right.'
          ]
        : [
            '碰一盏灯，它和两边的灯都会变。多试几次，小光会帮你。',
            'Touching a lantern flips it and both its neighbours. Keep trying and Glim will help.'
          ];
  if (STORY.phase === 'clock')
    return ['滴答声是从玩具铺传来的，就在广场边上。', 'The ticking comes from the toy shop, right by the square.'];
  return ['去广场中间的大树下。', 'Go to the great tree in the middle of the square.'];
};
function toggleJournal(v) {
  const show = v === undefined ? bookEl.hidden : v;
  if (!show || STORY.lock) {
    bookEl.hidden = true;
    return;
  }
  navMenu.hidden = true;
  toggleBgm(false);
  const d = STORY.done,
    h = hintNow();
  bookEl.innerHTML =
    '<div class="sheet"><button type="button" class="x" aria-label="关闭">×</button><h3>' +
    (STORY.free ? '小镇的晚上' : '今晚的来客') +
    '<small>' +
    (STORY.free ? 'An evening in town' : 'Tonight’s visitor') +
    '</small></h3>' +
    '<div class="mems">' +
    Object.entries(GIFTS_BACK)
      .map(
        ([k, g]) =>
          '<div class="' +
          (d[k] ? 'on' : '') +
          '"><svg viewBox="0 0 24 24"><path d="' +
          g.icon +
          '"/></svg><b>' +
          (d[k] ? g.zh : '？') +
          '</b><small>' +
          (d[k] ? g.en : '?') +
          '</small></div>'
      )
      .join('') +
    '</div>' +
    '<p class="tip"><b>小光的提示</b> ' +
    h[0] +
    '<br><small>' +
    h[1] +
    '</small></p>' +
    (STORY.free
      ? '<div class="row"><button type="button" data-a="letter">重读那封信 · Read the letter</button><button type="button" data-a="coat">' +
        (STORY.outfit === 'santa' ? '换回米白外套 · Cream coat' : '穿上红外套 · Santa’s coat') +
        '</button></div>'
      : '') +
    '<h4>纸星星 <span>' +
    STORY.stars.length +
    ' / 24</span><small>Paper stars</small></h4><ol class="stars">' +
    NOTES.map((n, i) =>
      STORY.stars.includes(i)
        ? '<li class="on"><em>' + (i + 1) + '</em><p>' + n[2] + '<small>' + n[3] + '</small></p></li>'
        : '<li><em>' + (i + 1) + '</em></li>'
    ).join('') +
    '</ol>' +
    '<div class="row"><button type="button" data-a="again" class="quiet">从头开始 · Start over</button></div></div>';
  bookEl.hidden = false;
  bookEl.querySelector('.x').onclick = () => {
    bookEl.hidden = true;
  };
  for (const b of bookEl.querySelectorAll('[data-a]'))
    b.onclick = e => {
      e.stopPropagation();
      const a = b.dataset.a;
      if (a === 'letter') {
        bookEl.hidden = true;
        openLetter(false);
      }
      if (a === 'coat') {
        STORY.coat = STORY.outfit === 'santa' ? 'home' : 'santa';
        dress(STORY.coat);
        sparkle(player.x, 1.4, player.z, 24, [1, 0.8, 0.4]);
        chime();
        bookEl.hidden = true;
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
    };
}
bookEl.addEventListener('pointerdown', e => {
  if (e.target === bookEl) bookEl.hidden = true;
});
btn('#bBook', () => {
  if (live.started) toggleJournal();
});
$('#stars').onclick = () => {
  if (live.started) toggleJournal();
};

/* reached from modules that load before this one */
provide({
  bookEl,
  toggleJournal
});
