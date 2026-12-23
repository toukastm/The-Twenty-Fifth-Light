import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { buildChibi } from '../characters/character.js';
import { player } from '../player/input.js';
import { WAND, wand, wandHold } from '../magic/wand.js';
import { STORY } from './clock.js';

/* ---------- clothes: grey to begin with; every memory gives one thing back ---------- */
export const FACE = { skin: 0xffe2cc, hair: 0x2e211c, hairStyle: 'buns', eyeCol: 0x5a3a24, scale: 1 };
const HOME_LOOK = player.look;
function lookAt_(stage) {
  if (stage === 'home') return HOME_LOOK;
  if (stage === 'santa')
    return {
      ...FACE,
      coat: 0xcf2f33,
      hat: 'santa',
      hatCol: 0xd23a3a,
      belt: true,
      trim: 0xf8f8fa,
      cuff: 0xf8f8fa,
      boots: 0x1e1c24,
      mitt: 0xf8f8fa,
      fluff: true,
      button: 0xf2c14e,
      pants: 0xb02a30,
      coatStyle: 'duffle',
      scarf: null,
      beard: STORY.beard
    };
  return {
    ...FACE,
    coat: 0x8e97a9,
    hat: 'none',
    scarf: stage >= 1 ? 0xd23a3a : null,
    scarf2: 0xf4f2f0,
    boots: stage >= 2 ? 0x1e1c24 : 0x6d6a72,
    fluff: stage >= 2,
    mitt: stage >= 3 ? 0xf8f8fa : 0xa3a9b8,
    cuff: stage >= 3 ? 0xf8f8fa : 0x7d8698,
    trim: stage >= 3 ? 0xf8f8fa : null,
    belt: stage >= 4,
    button: stage >= 4 ? 0xf2c14e : 0x6f778a,
    pants: 0x4a4c58,
    coatStyle: 'duffle'
  };
}
export function dress(stage) {
  const look = lookAt_(stage),
    old = player.root,
    par = old.parent,
    vis = old.visible,
    had = WAND.on;
  STORY.outfit = stage;
  old.remove(wand);
  wand.removeFromParent();
  par.remove(old);
  for (const m of [player.bodyMesh, player.headMesh]) m.geometry.dispose();
  const b = buildChibi(look);
  Object.assign(player, b);
  player.look = look;
  par.add(player.root);
  player.root.visible = vis;
  player.root.position.copy(old.position);
  player.root.rotation.copy(old.rotation);
  wandHold(had);
}
