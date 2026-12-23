import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { G, begin, hallIn, strike, sustain, take } from '../audio/engine.js';
import { AC, bell, cardBus, cel, glass, harp, jingle, noise, ok, sfxBus, tone } from '../audio/sound.js';
import { MUS, NOTE, TRACKS, playTrack, setGift } from '../audio/music.js';
import { STORY_TUNES as T } from '../audio/story-tunes.js';

/* =====================================================================================
   light, sound and clothes: Glim, the golden thread, paper stars, waking lamps, music
   ===================================================================================== */
export const rnd = (a, b) => a + (b - a) * Math.random(); // visual noise only: the town's own seeded rand() stays untouched
/* ---------- music written for this story: one tune that grows (story-tunes.js) ----------
   While she walks, a part of the orchestra comes back with each memory. The music box is a memory's own; at the very end
   it is the same box, no longer alone */
T.hope.level = () => late.STORY.gear;
TRACKS.push(
  { id: 's-still', zh: '十一点五十九分', en: 'One minute to midnight', sg: T.still },
  { id: 's-hope', zh: '听见', en: 'Listening', sg: T.hope },
  { id: 's-grand', zh: '第二十五盏灯', en: 'The Twenty-Fifth Light', sg: T.grand },
  { id: 's-box', zh: '台灯下', en: 'Under the desk lamp', sg: () => (late.STORY.phase === 'last' ? T.desk : T.memory) }
);
export const music = id => {
  if (MUS.bgm === id && MUS.cur === id) return;
  MUS.bgm = id;
  setGift(-1);
  playTrack(id);
};
/* ---------- small sounds ---------- */
export const at = () => AC.currentTime;
/* Glim: three taps on glass, never quite the same three */
export function glimSound() {
  if (!ok()) return;
  [1568, 1976, 2349].forEach((f, i) =>
    glass(f * (1 + rnd(-0.012, 0.012)), at() + i * rnd(0.05, 0.066), 0.03 + i * 0.004, sfxBus)
  );
  noise(at(), 0.16, 0.006, 7000, 'highpass', sfxBus);
}
/* a line begins: two syllables with the lips closed, at the speaker's own pitch */
const PITCH = {
  chen: 124,
  zhou: 112,
  man: 128,
  snowman: 146,
  baker: 118,
  bei: 164,
  ella: 220,
  kid: 311,
  lady: 208,
  skater: 233,
  you: 262
};
let murmur = null;
function sayTick(who) {
  if (!ok()) return;
  const f = (PITCH[who] || 196) * rnd(0.97, 1.03),
    t = at();
  if (murmur?.context !== AC) {
    murmur = AC.createBiquadFilter();
    murmur.type = 'lowpass';
    murmur.frequency.value = 900;
    murmur.connect(sfxBus);
  }
  const say = (q, d, len, v) =>
    sustain('ah', f * q, t + d, len, v, murmur, { a: 0.05, r: 0.09, pri: 2 }) !== null ||
    tone(f * 2 * q, t + d, 0.09, v * 0.3, 'triangle', sfxBus);
  say(1, 0, 0.07, 0.17);
  say(rnd(1.08, 1.22), 0.11, 0.09, 0.14);
}
export function tickSound(v = 0.14) {
  if (!ok()) return;
  if (!take('tick', sfxBus, at(), v * 1.6, rnd(0.98, 1.02), { pri: 3 })) noise(at(), 0.03, v, 3200, 'bandpass', sfxBus);
}
/* a lamp goes out: the glass sighs down a fourth, and the flame lets go of the wick */
export function dieSound() {
  if (!ok()) return;
  const f = rnd(0.97, 1.03),
    t = at();
  glass(1046.5 * f, t, 0.035, sfxBus);
  glass(784 * f, t + 0.07, 0.03, sfxBus);
  tone(392 * f, t + 0.06, 0.5, 0.02, 'sine', sfxBus);
  noise(t, 0.28, 0.035, 750, 'lowpass', sfxBus);
}
/* a lamp catches: a match-breath, then its note. One lamp after another they climb a scale */
export function kindle(n = 0, v = 0.07) {
  if (!ok()) return;
  const s = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5],
    f = s[n % 8],
    t = at();
  noise(t, 0.18, v * 0.22, 1700, 'bandpass', sfxBus);
  bell(f, t + 0.03, v, sfxBus);
  glass(f * 2, t + 0.05, v * 0.4, sfxBus);
}
export function chord(list, v = 0.06, gap = 0.05) {
  if (!ok()) return;
  const t = at();
  list.forEach((n, i) => {
    cel(NOTE(n), i * gap, v, 2.4, cardBus);
    if (i < 4) harp(NOTE(n) / 2, t + i * gap, v * 0.7, cardBus);
  });
}
/* the great bell of the minster, heard across the town */
export function toll(v = 0.3) {
  if (!ok()) return;
  const g = G(1),
    far = G(1.1),
    t = at(),
    s = strike('toll', 110, t, v * 2.1, g, 0, 4);
  if (!s) return;
  g.connect(cardBus);
  g.connect(far);
  far.connect(hallIn);
  (s.extra ||= []).push(g, far);
}
/* her first attempts at it are small and high; the vowel is right from the start */
export function hohoho() {
  if (!ok()) return;
  const t = at();
  [
    [0, 330, 255],
    [0.25, 300, 236],
    [0.49, 268, 200]
  ].forEach(([d, a, b], i) => {
    const o = AC.createOscillator(),
      g = G(0),
      parts = [];
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(a, t + d);
    o.frequency.exponentialRampToValueAtTime(b, t + d + 0.21);
    for (const [hz, q, v] of [
      [470, 4, 1],
      [860, 6, 0.55],
      [2700, 8, 0.1]
    ]) {
      const f = AC.createBiquadFilter(),
        m = G(v);
      f.type = 'bandpass';
      f.frequency.value = hz;
      f.Q.value = q;
      o.connect(f);
      f.connect(m);
      m.connect(g);
      parts.push(f, m);
    }
    g.gain.setValueAtTime(0, t + d);
    g.gain.linearRampToValueAtTime(0.17 - i * 0.012, t + d + 0.035);
    g.gain.setTargetAtTime(0, t + d + 0.09, 0.05);
    g.connect(sfxBus);
    noise(t + d, 0.06, 0.05, 1100, 'bandpass', sfxBus); // the h
    begin(o, g, t + d, t + d + 0.4, 3, parts);
  });
  jingle(0.08, 0, sfxBus);
}

/* reached from modules that load before this one */
provide({
  glimSound,
  sayTick,
  kindle
});
