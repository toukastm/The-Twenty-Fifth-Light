import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { FACE, outfit } from '../characters/people/looks.js';
import { player } from '../player/input.js';
import { STORY } from './clock.js';

export { FACE };

/* ---------- clothes: grey to begin with; every memory gives one thing back ---------- */
const HOME_LOOK = player.look;
export function dress(stage) {
  STORY.outfit = stage;
  player.dress(stage === 'home' ? HOME_LOOK : outfit(stage, STORY.beard));
}
