import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';

/* =====================================================================================
   第二十五盏灯 · THE TWENTY-FIFTH LIGHT
   story engine: clock, cut-scenes, dialogue, camera direction, light levels, goals, save
   ===================================================================================== */
/* text that a person typed is always shown exactly as typed, and never read as markup */
export const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const GR =
  typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const marks = s => (GR ? [...GR.segment(s)].map(q => q.segment) : [...s]);
export const clip = (s, n) => {
  const a = marks(s);
  return a.length > n ? a.slice(0, n).join('') : s;
};
export const OWN_MAX = 60;
export const STORY = {
  on: false,
  free: false,
  lock: 0,
  fast: false,
  flow: 1,
  smokeT: 0,
  org: 0,
  near: null,
  spots: [],
  mode: null,
  act_: 0,
  can: { hear: false, hop: false, laugh: false, kindle: false },
  done: {},
  stars: [],
  bless: [],
  own: '',
  beard: false,
  cp: '',
  fly: null,
  letter: null,
  met: [],
  laughed: new Set(),
  phase: 'cover',
  gear: 0,
  blank: true,
  goal: null
};
const BEL = $('#story');
export const ease = x => x * x * (3 - 2 * x),
  easeOut = x => 1 - Math.pow(1 - x, 3),
  easeIn = x => x * x * x;
/* ---------- coroutines on the game clock, so pauses, tests and fast-forward all agree ---------- */
export let CO = [];
export const wait = T => new Promise(r => CO.push({ t: 0, T, r }));
export const until = f => new Promise(r => CO.push({ f, r }));
export const tween = (T, fn, e = ease) =>
  new Promise(r => {
    fn(0);
    CO.push({ t: 0, T, fn, e, r });
  });
export function coStep(dt) {
  if (!CO.length) return;
  const run = CO;
  CO = [];
  const keep = [];
  for (const c of run) {
    let end;
    if (c.f) end = !!c.f(dt);
    else {
      c.t += STORY.fast ? dt * 9 : dt;
      const u = c.T > 0 ? Math.min(1, c.t / c.T) : 1;
      if (c.fn) c.fn(c.e(u));
      end = u >= 1;
    }
    if (end) c.r();
    else keep.push(c);
  }
  CO = keep.concat(CO);
}

/* reached from modules that load before this one */
provide({
  STORY,
  get CO() {
    return CO;
  }
});
