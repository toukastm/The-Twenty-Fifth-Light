import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { GIFTS } from '../world/gifts.js';
import { P } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { AC, audioInit, bell, cel, giftChime, jingle, master, musBus, noise, pluck } from './sound.js';

/* ---------- music: one track at a time, every track loops until you stop it or pick another ---------- */
export const NOTE = n => {
  const m = n.match(/^([A-G])(#|b)?(\d)$/);
  const o =
    { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] +
    (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) +
    (+m[3] - 4) * 12;
  return 440 * Math.pow(2, o / 12);
};
export function mel(str, oct) {
  const ev = [];
  let t = 0;
  str
    .trim()
    .split(/\s+/)
    .forEach(tok => {
      const [n, d] = tok.split(':');
      const dd = +d;
      if (n !== 'R') ev.push({ t, f: NOTE(n) * (oct || 1), d: dd, k: 'lead' });
      t += dd;
    });
  return { ev, len: t };
}
export const CH = {
  F: ['F', 'A', 'C'],
  Bb: ['Bb', 'D', 'F'],
  C: ['C', 'E', 'G'],
  G: ['G', 'B', 'D'],
  D: ['D', 'F#', 'A'],
  A: ['A', 'C#', 'E'],
  Dm: ['D', 'F', 'A'],
  C7: ['C', 'E', 'Bb'],
  G7: ['G', 'B', 'F'],
  D7: ['D', 'F#', 'C'],
  A7: ['A', 'C#', 'G']
};
export function song(melody, bars, bpb, start, style) {
  const m = mel(melody),
    ev = m.ev.slice();
  bars.forEach((c, b) => {
    const t0 = start + b * bpb,
      ch = CH[c],
      root = NOTE(ch[0] + '2') * (NOTE(ch[0] + '2') < 80 ? 2 : 1);
    if (style === 'waltz') {
      ev.push({ t: t0, f: root, k: 'bass' });
      [1, 2].forEach(o => ch.forEach((n, j) => ev.push({ t: t0 + o, f: NOTE(n + '4'), k: 'chord', j })));
    } else if (style === 'lull') {
      ev.push({ t: t0, f: root, k: 'calmb' });
      ch.forEach((n, j) => ev.push({ t: t0 + 1 + j * 0.5, f: NOTE(n + '4'), k: 'soft', j }));
    } else {
      ev.push({ t: t0, f: root, k: 'bass' }, { t: t0 + 2, f: root * 1.5, k: 'bass' });
      [1, 3].forEach(o => ch.forEach((n, j) => ev.push({ t: t0 + o, f: NOTE(n + '4'), k: 'chord', j })));
      [0.5, 1.5, 2.5, 3.5].forEach(o => ev.push({ t: t0 + o, k: 'shake' }));
    }
    if (style !== 'lull') for (let o = 0; o < bpb; o++) ev.push({ t: t0 + o, k: 'bell', acc: o === 0 });
  });
  ev.sort((a, b) => a.t - b.t);
  return { ev, len: Math.ceil(m.len) };
}
const JINGLE = Object.assign(
  song(
    `E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
  E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1 F5:1 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4`,
    ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G7', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'],
    4,
    0,
    'march'
  ),
  { spb: 0.36 }
);
const WEWISH = Object.assign(
  song(
    `C5:1 F5:1 F5:.5 G5:.5 F5:.5 E5:.5 D5:1 D5:1 D5:1 G5:1 G5:.5 A5:.5 G5:.5 F5:.5 E5:1 C5:1 C5:1 A5:1 A5:.5 Bb5:.5 A5:.5 G5:.5 F5:1 D5:1 C5:.5 C5:.5 D5:1 G5:1 E5:1 F5:2`,
    ['F', 'Bb', 'G7', 'C7', 'A7', 'Dm', 'C7', 'F'],
    3,
    1,
    'waltz'
  ),
  { spb: 0.39 }
);
WEWISH.len = 24;
const DECK = Object.assign(
  song(
    `C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 G5:.5 A5:.5 Bb5:.5 G5:.5 A5:1.5 G5:.5 F5:1 E5:1 F5:2
  C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 G5:.5 A5:.5 Bb5:.5 G5:.5 A5:1.5 G5:.5 F5:1 E5:1 F5:2
  G5:1.5 A5:.5 Bb5:1 G5:1 A5:1.5 Bb5:.5 C6:1 G5:1 A5:.5 B5:.5 C6:1 D6:.5 E6:.5 F6:1 E6:1 D6:1 C6:2
  C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 D6:.5 D6:.5 D6:.5 D6:.5 C6:1.5 Bb5:.5 A5:1 G5:1 F5:2`,
    ['F', 'F', 'C7', 'F', 'F', 'F', 'C7', 'F', 'C', 'F', 'G7', 'C', 'F', 'F', 'Bb', 'F'],
    4,
    0,
    'march'
  ),
  { spb: 0.42 }
);
const SILENT = Object.assign(
  song(
    `G5:1.5 A5:.5 G5:1 E5:3 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 B5:3 C6:2 C6:1 G5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3
  A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 F6:1.5 D6:.5 B5:1 C6:3 E6:3 C6:1.5 G5:.5 E5:1 G5:1.5 F5:.5 D5:1 C5:6`,
    [
      'C',
      'C',
      'C',
      'C',
      'G7',
      'G7',
      'C',
      'C',
      'F',
      'F',
      'C',
      'C',
      'F',
      'F',
      'C',
      'C',
      'G7',
      'G7',
      'C',
      'C',
      'C',
      'G7',
      'C',
      'C'
    ],
    3,
    0,
    'lull'
  ),
  { spb: 0.5 }
);
SILENT.len = Math.max(SILENT.len, 72) + 3;
const CALM = {
  spb: 1,
  len: 32,
  ev: [
    [0, 'A5', 0.045, 3],
    [1.5, 'C6', 0.03],
    [3, 'j', 0.022],
    [4, 'G5', 0.04],
    [5.5, 'D6', 0.025],
    [7, 'j', 0.018],
    [8, 'F5', 0.045, 3],
    [9.5, 'A5', 0.03],
    [11, 'j', 0.02],
    [12, 'C6', 0.035],
    [12, 'F6', 0.012, 3],
    [14, 'G5', 0.03],
    [15, 'j', 0.015],
    [16, 'A5', 0.045, 3],
    [17.5, 'G5', 0.03],
    [19, 'j', 0.022],
    [20, 'C6', 0.04],
    [21.5, 'A5', 0.025],
    [23, 'j', 0.018],
    [24, 'D5', 0.035, 3],
    [24, 'A5', 0.02, 3],
    [25.5, 'F5', 0.03],
    [27, 'j', 0.02],
    [28, 'G5', 0.035],
    [30, 'F5', 0.04, 3.5],
    [31, 'j', 0.015]
  ]
    .map(([t, n, v, d]) => (n === 'j' ? { t, k: 'calmj', v } : { t, f: NOTE(n), k: 'calm', v, d: d || 2.2 }))
    .concat(
      [
        [0, 'F2'],
        [8, 'C3'],
        [16, 'F2'],
        [24, 'D3']
      ].map(([t, n]) => ({ t, f: NOTE(n), k: 'calmb' }))
    )
};
CALM.ev.sort((a, b) => a.t - b.t);
/* the town's own music box: a medley of four carols on little bells */
const BOX = (() => {
  const parts = [
    [
      0.33,
      true,
      `E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
    E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1 F5:1 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4`,
      1
    ],
    [
      0.42,
      false,
      `G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3
    A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:5`,
      2
    ],
    [
      0.37,
      false,
      `C5:1 F5:1 F5:.5 G5:.5 F5:.5 E5:.5 D5:1 D5:1 D5:1 G5:1 G5:.5 A5:.5 G5:.5 F5:.5 E5:1 C5:1 C5:1 A5:1 A5:.5 Bb5:.5 A5:.5 G5:.5 F5:1 D5:1 C5:.5 C5:.5 D5:1 G5:1 E5:1 F5:3`,
      1
    ],
    [
      0.38,
      false,
      `C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 G5:.5 A5:.5 Bb5:.5 G5:.5 A5:1.5 G5:.5 F5:1 E5:1 F5:2
    C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 G5:.5 A5:.5 Bb5:.5 G5:.5 A5:1.5 G5:.5 F5:1 E5:1 F5:4`,
      1
    ]
  ];
  const ev = [];
  let t = 0;
  for (const [spb, jing, str, oct] of parts) {
    const m = mel(str, oct);
    let n = 0;
    for (const e of m.ev) {
      ev.push({ t: t + e.t * spb, f: e.f, k: 'box', jing: jing && n++ % 2 === 0 });
    }
    t += m.len * spb + 2.8;
  }
  return { spb: 1, len: t, ev };
})();
export const TRACKS = [
  { id: 'box', zh: '八音盒颂歌', en: 'Music-box carols', sg: BOX },
  { id: 'calm', zh: '雪夜钟声', en: 'Snow-night bells', sg: CALM },
  { id: 'jingle', zh: '铃儿响叮当', en: 'Jingle Bells', sg: JINGLE },
  { id: 'wish', zh: '祝你圣诞快乐', en: 'We Wish You a Merry Christmas', sg: WEWISH },
  { id: 'deck', zh: '装饰大厅', en: 'Deck the Halls', sg: DECK },
  { id: 'silent', zh: '平安夜', en: 'Silent Night', sg: SILENT },
  { id: 'off', zh: '不放音乐', en: 'No music', sg: null }
];
const GIFT_TRACK = ['jingle', 'wish', 'deck'];
export const MUS = { bgm: 'box', cur: null, gift: -1, voice: null, pl: null };
function playEv(e, at, sg, dest) {
  const d = Math.max(0, at - AC.currentTime);
  if (e.k === 'lead') {
    const f = e.f;
    cel(f, d, 0.11, Math.min(1.8, e.d * sg.spb * 2 + 0.5), dest);
    if (e.d >= 1.5) cel(f * 2, d, 0.025, 1.2, dest);
  } else if (e.k === 'bass') pluck(e.f, 0.32, -0.15, d, 0.75, dest);
  else if (e.k === 'chord') pluck(e.f, 0.09, (e.j - 1) * 0.35, d + e.j * 0.008, 0.9, dest);
  else if (e.k === 'soft') pluck(e.f, 0.05, (e.j - 1) * 0.4, d, 0.7, dest);
  else if (e.k === 'bell') jingle(e.acc ? 0.085 : 0.05, 0.25, dest, d);
  else if (e.k === 'shake') jingle(0.03, -0.2, dest, d);
  else if (e.k === 'calm') cel(e.f, d, e.v, e.d, dest);
  else if (e.k === 'calmj') jingle(e.v, (Math.random() - 0.5) * 0.8, dest, d);
  else if (e.k === 'calmb') pluck(e.f, 0.13, 0, d, 0.5, dest);
  else if (e.k === 'box') {
    bell(e.f, at, 0.07, dest);
    if (e.jing) noise(at, 0.12, 0.012, 7000, 'highpass', dest);
  }
}
function runPlayer(p, dest, until, silent) {
  const sg = p.sg,
    now = AC.currentTime;
  for (let guard = 0; guard < 400; guard++) {
    const e = sg.ev[p.i],
      at = p.start + (p.loop * sg.len + e.t) * sg.spb;
    if (at > until) break;
    if (at >= now - 0.1 && !silent) playEv(e, at, sg, dest);
    p.i++;
    if (p.i >= sg.ev.length) {
      p.i = 0;
      p.loop++;
    }
  }
}
function killVoice(g, tau) {
  if (!g) return;
  g.gain.cancelScheduledValues(AC.currentTime);
  g.gain.setTargetAtTime(0, AC.currentTime, tau);
  setTimeout(
    () => {
      try {
        g.disconnect();
      } catch (e) {}
    },
    tau * 6000 + 300
  );
}
export function playTrack(id) {
  MUS.cur = id;
  const tr = TRACKS.find(t => t.id === id);
  if (AC) {
    killVoice(MUS.voice, 0.3);
    MUS.voice = null;
    MUS.pl = null;
    if (tr && tr.sg) {
      const g = AC.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(1, AC.currentTime + 0.05, 0.15);
      g.connect(musBus);
      MUS.voice = g;
      MUS.pl = { sg: tr.sg, start: AC.currentTime + 0.12, i: 0, loop: 0 };
    }
  }
  musicUI();
}
function musicTick() {
  if (!AC || AC.state !== 'running') return;
  if (MUS.cur === null) playTrack(MUS.bgm);
  if (MUS.pl) runPlayer(MUS.pl, MUS.voice, AC.currentTime + 0.45, live.muted);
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
  if (master) master.gain.setTargetAtTime(live.muted ? 0 : 0.9, AC.currentTime, 0.05);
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
