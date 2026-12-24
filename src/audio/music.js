import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { GIFTS } from '../world/gifts.js';
import { P } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { NOTE } from './arrange.js';
import { CAROLS } from './carols.js';
import { AC, VOL, keepSound, setVolumes } from './engine.js';
import { DECK, playPiece, tickPlayer } from './player.js';
import { audioInit, giftChime } from './sound.js';

/* ---------- music: one track at a time, every track loops until you stop it or pick another ----------
   The pieces are in carols.js and story-tunes.js, the orchestra in player.js. This module chooses, and draws the menu */
export { NOTE };
export const TRACKS = [
  { id: 'box', zh: '八音盒颂歌', en: 'Music-box carols', sg: CAROLS.box },
  { id: 'calm', zh: '雪夜钟声', en: 'Snow-night bells', sg: CAROLS.calm },
  { id: 'jingle', zh: '铃儿响叮当', en: 'Jingle Bells', sg: CAROLS.jingle },
  { id: 'wish', zh: '祝你圣诞快乐', en: 'We Wish You a Merry Christmas', sg: CAROLS.wish },
  { id: 'deck', zh: '装饰大厅', en: 'Deck the Halls', sg: CAROLS.deck },
  { id: 'silent', zh: '平安夜', en: 'Silent Night', sg: CAROLS.silent },
  { id: 'off', zh: '不放音乐', en: 'No music', sg: null }
];
const GIFT_TRACK = ['jingle', 'wish', 'deck'];
export const MUS = { bgm: 'box', cur: null, gift: -1 };
/* sg is a piece, or a function that chooses one: the story's music box is not the same at the end as at the start */
export function playTrack(id) {
  MUS.cur = id;
  const { sg = null } = TRACKS.find(t => t.id === id) || {};
  playPiece(typeof sg === 'function' ? sg() : sg);
  musicUI();
}
function musicTick() {
  if (MUS.cur === null) playTrack(MUS.bgm);
  else if (!DECK.now && MUS.cur !== 'off') playTrack(MUS.cur); // chosen before there was anything to play it on
  tickPlayer();
}
/* pick a background track from the menu */
export function selectBgm(id) {
  MUS.bgm = id;
  setGift(-1);
  playTrack(id);
  const tr = TRACKS.find(t => t.id === id);
  late.toast(
    `<span class="zh">${id === 'off' ? '音乐已关' : '背景音乐 · ' + tr.zh}</span><span class="en">${id === 'off' ? 'Music off' : 'Now playing: ' + tr.en}</span>`,
    1800
  );
}
/* open a gift: its carol plays on and on, until you stop it or choose another track */
export function setGift(i) {
  MUS.gift = i;
  for (const g of GIFTS) g.open = g.i === i ? 1 : 0;
}
export function stopGiftMusic() {
  if (MUS.gift < 0) return;
  setGift(-1);
  playTrack(MUS.bgm);
}
const GIFT_WORDS = [
  ['江南无所有，聊赠一枝春。', '“Nothing much to send from the south, but one sprig of spring.” (Lu Kai)'],
  ['独坐幽篁里，弹琴复长啸。', '“Alone among the quiet bamboo, I play the qin and sing out long.” (Wang Wei)'],
  ['行到水穷处，坐看云起时。', '“Walk on to where the stream ends, then sit and watch the clouds rise.” (Wang Wei)']
];
export function openGift(i, contact = false) {
  if (late.TOUR.lock || P.active || late.STORY.lock) return;
  if (late.STORY.on && !late.STORY.free) {
    late.toast(
      '<span class="zh">还没到拆礼物的时候。</span><span class="en">It isn’t time to open these yet.</span>',
      1800
    );
    return;
  }
  audioInit();
  const gf = GIFTS[i];
  if (!contact && MUS.gift === i) {
    stopGiftMusic();
    late.toast(
      `<span class="zh">礼物合上了，音乐停了</span><span class="en">Gift closed, its music stopped</span>`,
      1800
    );
    return;
  }
  setGift(i);
  playTrack(GIFT_TRACK[i % 3]);
  giftChime();
  live.giftFlash = 1;
  sparkle(gf.x, gf.h * 0.95, gf.z, 40, [1, 0.85, 0.45]);
  sparkle(gf.x, gf.h * 0.95, gf.z, 20, [1, 0.95, 0.8]);
  const tr = TRACKS.find(t => t.id === GIFT_TRACK[i % 3]);
  late.toast(
    `<span class="zh">${GIFT_WORDS[i % 3][0]}</span><span class="en">${GIFT_WORDS[i % 3][1]}<br>♪ ${tr.zh} · ${tr.en}</span>`,
    5200
  );
  late.spectacleStart(i);
} // the 30-second spectacle: this gift's fireworks, its special snow and Santa's sleigh
live.giftFlash = 0;
let soundReady = false;
export function toggleMute() {
  live.muted = !live.muted;
  soundReady = true;
  if (live.muted && typeof late.SPEECH !== 'undefined') late.SPEECH.stop();
  setVolumes();
  keepSound();
  if (AC && !live.muted) audioInit();
  musicUI();
}
/* music menu (the ♪ button) and the now-playing pill */
const bgmEl = $('#bgm'),
  npEl = $('#np');
export function musicUI() {
  if (live.started || soundReady) late.soundUI();
  const b = $('#bMute');
  b.classList.toggle('off', live.muted);
  b.setAttribute('aria-label', live.muted ? 'Music menu, sound off' : 'Music menu');
  for (const el of bgmEl.querySelectorAll('[data-id]')) el.classList.toggle('on', el.dataset.id === MUS.cur);
  const mb = $('#bgmMute');
  if (mb) {
    mb.classList.toggle('on', live.muted);
    mb.querySelector('.st').textContent = live.muted ? '开 · On' : '关 · Off';
  }
  const gs = $('#bgmGift');
  if (gs) gs.hidden = MUS.gift < 0;
  if (MUS.gift >= 0) {
    const tr = TRACKS.find(t => t.id === GIFT_TRACK[MUS.gift % 3]);
    npEl.querySelector('.t').innerHTML = `${tr.zh}<small>${tr.en}</small>`;
    npEl.hidden = false;
  } else npEl.hidden = true;
  document.body.classList.toggle('np', MUS.gift >= 0);
}
{
  const list = $('#bgmList');
  let h = '';
  for (const t of TRACKS)
    h += `<button data-id="${t.id}"><span class="eq"><i></i><i></i><i></i></span><b>${t.zh}</b><small>${t.en}</small></button>`;
  list.innerHTML = h;
  for (const el of list.querySelectorAll('[data-id]'))
    el.addEventListener('click', e => {
      e.stopPropagation();
      audioInit();
      selectBgm(el.dataset.id);
    });
}
/* two sliders: the music, and the world */
for (const [k, icon, zh, en] of [
  ['music', '♪', '音乐', 'Music'],
  ['world', '❄', '小镇的声音', 'The town']
]) {
  const row = document.createElement('label');
  row.className = 'row';
  row.innerHTML = `<span class="ic">${icon}</span><b>${zh}</b><small>${en}</small><input type="range" min="0" max="100" value="${Math.round(VOL[k] * 100)}" aria-label="${zh} · ${en}" style="grid-row:1/span 2;grid-column:3;width:112px;accent-color:#f2c14e">`;
  row.querySelector('input').addEventListener('input', e => {
    VOL[k] = e.target.value / 100;
    setVolumes();
    keepSound();
  });
  bgmEl.insertBefore(row, $('#bgmGift'));
}
export function toggleBgm(v) {
  bgmEl.hidden = v === undefined ? !bgmEl.hidden : !v;
  $('#bMute').classList.toggle('open', !bgmEl.hidden);
  if (!bgmEl.hidden) musicUI();
}
$('#bgmMute').addEventListener('click', e => {
  e.stopPropagation();
  toggleMute();
});
$('#bgmGift').addEventListener('click', e => {
  e.stopPropagation();
  stopGiftMusic();
});
$('#bgmClose').addEventListener('click', e => {
  e.stopPropagation();
  toggleBgm(false);
});
$('#npStop').addEventListener('click', e => {
  e.stopPropagation();
  stopGiftMusic();
});

/* reached from modules that load before this one */
provide({
  musicTick,
  openGift,
  toggleMute,
  bgmEl,
  toggleBgm
});
