import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { byDevice } from '../ui/device.js';
import { P, player } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { cardBus, jingle, ok } from '../audio/sound.js';
import { STORY, until, wait } from './clock.js';
import { DUSK, moodTo } from './mood.js';
import { save } from './save.js';
import { chord } from './score.js';
import { dress } from './wardrobe.js';

/* ---------- getting a piece of yourself back ---------- */
const gainEl = $('#gain');
export const GIFTS_BACK = {
  hear: {
    zh: '听见',
    en: 'Listening',
    icon: 'M4 13c0-5 3.6-8.5 8-8.5s8 3.2 8 7.6c0 4.2-3.4 5-4.6 7.2-.9 1.7-2.2 2.7-4 2.7-2 0-3.2-1.4-3.2-3M8.5 12.5c0-2.3 1.5-3.7 3.5-3.7s3.4 1.3 3.4 3c0 1.9-2.3 2-2.3 3.8',
    tip: ['你能听见别人的愿望了。跟着金色的线走。', 'You can hear what people wish for. Follow the golden threads.']
  },
  brave: {
    zh: '勇气',
    en: 'Courage',
    icon: 'M12 21c-5-3.4-8-6.6-8-10.4C4 7.5 6.2 5.5 8.6 5.5c1.5 0 2.7.8 3.4 2 .7-1.2 1.9-2 3.4-2C17.800 5.500 20 7.500 20 10.600 20 14.400 17 17.600 12 21z',
    tip: [
      '鹿步：空中再跳一次，按住会慢慢飘落；跑起来也更快。',
      'Reindeer step: jump again in mid-air and hold to drift down. You run faster too.'
    ]
  },
  voice: {
    zh: '笑声',
    en: 'Laughter',
    icon: 'M5 9v6h3l4 4V5L8 9H5zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
    get tip() {
      const [zh, en] = byDevice({ keys: ['（Q）', ' (Q)'], touch: ['', ''], pad: ['', ''] });
      return [
        '挥手' + zh + '的时候，你会笑出声来。附近的人会跟着暖起来。',
        'When you wave' + en + ' you laugh out loud, and everyone nearby warms up.'
      ];
    }
  },
  warm: {
    zh: '手心的火',
    en: 'Warmth',
    icon: 'M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.800 2C10.500 8 10.500 5.500 12 3z',
    tip: ['你走过的路灯，会自己亮起来。', 'Street lamps wake as you walk past them.']
  },
  night: {
    zh: '一整个夜晚',
    en: 'One whole night',
    icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.500V12l3 2',
    tip: ['时间又开始走了。', 'Time is moving again.']
  }
};
export async function gain(id) {
  const g = GIFTS_BACK[id];
  STORY.done[id] = true;
  STORY.gear = Object.keys(GIFTS_BACK).filter(k => STORY.done[k]).length;
  if (id === 'hear') STORY.can.hear = true;
  if (id === 'brave') STORY.can.hop = true;
  if (id === 'voice') STORY.can.laugh = true;
  if (id === 'warm') STORY.can.kindle = true;
  moodTo(DUSK[Math.min(5, STORY.gear)], 0.8);
  chord(['C5', 'E5', 'G5', 'C6', 'E6'], 0.06, 0.09);
  jingle && ok() && jingle(0.08, 0, cardBus);
  for (let k = 0; k < 4; k++) sparkle(player.x, P.baseShow + 0.5 + k * 0.5, player.z, 14, [1, 0.82, 0.45]);
  dress(Math.min(4, STORY.gear));
  player.happyT = 2.4;
  player.hopT = 0.45;
  gainEl.innerHTML =
    '<svg viewBox="0 0 24 24"><path d="' +
    g.icon +
    '"/></svg><h3>' +
    g.zh +
    '<small>' +
    g.en +
    '</small></h3><p>' +
    g.tip[0] +
    '</p><p class="en">' +
    g.tip[1] +
    '</p>';
  gainEl.hidden = false;
  void gainEl.offsetWidth;
  gainEl.classList.add('on');
  save();
  await wait(1.1);
  let go = STORY.fast;
  const f = () => (go = true);
  const mode = {
    key: e => {
      if (['Space', 'Enter', 'KeyE'].includes(e.code)) {
        f();
        return true;
      }
    }
  };
  STORY.mode = mode;
  gainEl.onpointerdown = e => {
    e.stopPropagation();
    f();
  };
  let T = 0;
  await until(dt => (T += dt) > 9 || go || STORY.fast);
  if (STORY.mode === mode) STORY.mode = null;
  gainEl.classList.remove('on');
  await wait(0.45);
  gainEl.hidden = true;
}
