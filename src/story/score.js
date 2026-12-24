import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { glimSound, kindle, sayTick } from '../audio/cues.js';
import { MUS, TRACKS, playTrack, setGift } from '../audio/music.js';
import { STORY_TUNES as T } from '../audio/story-tunes.js';

/* =====================================================================================
   light, sound and clothes: Glim, the golden thread, paper stars, waking lamps, music
   ===================================================================================== */
export { at, chord, dieSound, glimSound, hohoho, kindle, tickSound, toll } from '../audio/cues.js';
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
/* reached from modules that load before this one */
provide({
  glimSound,
  sayTick,
  kindle
});
