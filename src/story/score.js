import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { AC, bell, cardBus, cel, jingle, noise, ok, sfxBus, tone } from '../audio/sound.js';
import { CH, MUS, NOTE, TRACKS, mel, playTrack, setGift, song } from '../audio/music.js';

/* =====================================================================================
   light, sound and clothes: Glim, the golden thread, paper stars, waking lamps, music
   ===================================================================================== */
export const rnd = (a, b) => a + (b - a) * Math.random(); // visual noise only: the town's own seeded rand() stays untouched
/* ---------- music written for this story: one tune, told four ways ---------- */
Object.assign(CH, { Am: ['A', 'C', 'E'], Em: ['E', 'G', 'B'], Am7: ['A', 'C', 'G'] });
const TUNE = `E5:1 G5:1 A5:1 G5:2 E5:1 D5:1 E5:1 G5:1 D5:3 C5:1 E5:1 G5:1 A5:2 G5:1 E5:1 D5:1 C5:1 D5:3
  E5:1 G5:1 C6:1 B5:2 A5:1 G5:1 A5:1 E5:1 G5:3 F5:1 A5:1 C6:1 G5:2 E5:1 D5:1 E5:.5 D5:.5 B4:1 C5:3`;
const TUNE_CH = ['C', 'Em', 'G', 'G', 'Am', 'F', 'C', 'G', 'C', 'Em', 'Am', 'C', 'F', 'C', 'G7', 'C'];
const asBox = (str, spb, oct = 1, gap = 0) => {
  const m = mel(str, oct);
  return { spb: 1, len: m.len * spb + gap, ev: m.ev.map(e => ({ t: e.t * spb, f: e.f, k: 'box' })) };
};
const STILL = (() => {
  const ev = [];
  [
    [0, 'E5'],
    [2.2, 'G5'],
    [3.3, 'A5'],
    [4.4, 'G5'],
    [9, 'D5'],
    [11.2, 'E5'],
    [12.3, 'G5'],
    [13.4, 'D5'],
    [18.5, 'C5'],
    [20.7, 'E5'],
    [21.8, 'G5'],
    [22.9, 'A5'],
    [27.5, 'E5'],
    [28.6, 'D5'],
    [29.7, 'C5'],
    [30.8, 'D5']
  ].forEach(([t, n]) => ev.push({ t, f: NOTE(n), k: 'calm', v: 0.03, d: 3.2 }));
  [
    [0, 'A2'],
    [9, 'G2'],
    [18.5, 'F2'],
    [27.5, 'G2']
  ].forEach(([t, n]) => ev.push({ t, f: NOTE(n), k: 'calmb' }));
  return { spb: 1, len: 38, ev: ev.sort((a, b) => a.t - b.t) };
})();
TRACKS.push(
  { id: 's-still', zh: '十一点五十九分', en: 'One minute to midnight', sg: STILL },
  { id: 's-hope', zh: '听见', en: 'Listening', sg: Object.assign(song(TUNE, TUNE_CH, 3, 0, 'lull'), { spb: 0.62 }) },
  {
    id: 's-grand',
    zh: '第二十五盏灯',
    en: 'The Twenty-Fifth Light',
    sg: Object.assign(song(TUNE, TUNE_CH, 3, 0, 'waltz'), { spb: 0.4 })
  },
  { id: 's-box', zh: '台灯下', en: 'Under the desk lamp', sg: asBox(TUNE, 0.66, 1, 3) }
);
export const music = id => {
  if (MUS.bgm === id && MUS.cur === id) return;
  MUS.bgm = id;
  setGift(-1);
  playTrack(id);
};
/* ---------- small sounds ---------- */
export const at = () => AC.currentTime;
export function glimSound() {
  if (!ok()) return;
  [1568, 1976, 2349].forEach((f, i) => tone(f * (1 + rnd(-0.02, 0.02)), at() + i * 0.055, 0.22, 0.022, 'sine', sfxBus));
}
function sayTick(who) {
  if (!ok()) return;
  const f = { chen: 220, zhou: 200, man: 210, snowman: 260, baker: 210, bei: 300 }[who] || 392;
  tone(f, at(), 0.09, 0.05, 'triangle', sfxBus);
  tone(f * 1.2, at() + 0.08, 0.09, 0.04, 'triangle', sfxBus);
}
export function tickSound(v = 0.14) {
  if (!ok()) return;
  noise(at(), 0.03, v, 3200, 'bandpass', sfxBus);
  tone(1900, at(), 0.03, v * 0.35, 'square', sfxBus);
}
export function dieSound() {
  if (!ok()) return;
  tone(523, at(), 0.5, 0.05, 'sine', sfxBus);
  tone(392, at() + 0.06, 0.5, 0.04, 'sine', sfxBus);
  noise(at(), 0.2, 0.04, 900, 'lowpass', sfxBus);
}
export function kindle(n = 0, v = 0.07) {
  if (!ok()) return;
  const s = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  bell(s[n % 8], at(), v, sfxBus);
}
export function chord(list, v = 0.06, gap = 0.05) {
  if (!ok()) return;
  list.forEach((n, i) => cel(NOTE(n), i * gap, v, 2.4, cardBus));
}
export function toll(v = 0.3) {
  if (!ok()) return;
  const t = at();
  for (const [m, a, d] of [
    [1, 0.5, 6],
    [2.01, 0.34, 4.4],
    [2.4, 0.26, 3.4],
    [3, 0.16, 2.2],
    [4.2, 0.1, 1.3],
    [5.4, 0.05, 0.8]
  ])
    tone(110 * m, t, d, v * a, 'sine', cardBus);
  noise(t, 0.12, v * 0.3, 420, 'lowpass', cardBus);
}
export function hohoho() {
  if (!ok()) return;
  const t = at();
  [0, 0.26, 0.5].forEach((d, i) => {
    const o = AC.createOscillator(),
      g = AC.createGain(),
      f = AC.createBiquadFilter();
    o.type = 'sawtooth';
    f.type = 'bandpass';
    f.frequency.value = 520;
    f.Q.value = 2.4;
    o.frequency.setValueAtTime([330, 300, 262][i], t + d);
    o.frequency.exponentialRampToValueAtTime([262, 240, 208][i], t + d + 0.2);
    g.gain.setValueAtTime(0, t + d);
    g.gain.linearRampToValueAtTime(0.16, t + d + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.23);
    o.connect(f);
    f.connect(g);
    g.connect(sfxBus);
    o.start(t + d);
    o.stop(t + d + 0.25);
  });
  jingle(0.08, 0, sfxBus);
}

/* reached from modules that load before this one */
provide({
  glimSound,
  sayTick,
  kindle
});
