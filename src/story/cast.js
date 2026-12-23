import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { Batch, MAT } from '../core/kit.js';
import { scene } from '../world/map.js';
import { PK } from '../world/parks.js';
import { NPCS } from '../characters/townsfolk.js';
import { P, player } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { showBubble } from '../ui/hud.js';
import { STORY } from './clock.js';
import { castOf } from './dialogue.js';
import { save } from './save.js';
import { DARK_LINES, HOPE_LINES, SNOW_LINES } from './script-lines.js';
import { hohoho } from './score.js';

/* =====================================================================================
   prologue and chapters one to three
   ===================================================================================== */
const byName = s => NPCS.find(n => Array.isArray(n.name) && n.name[0] === s);
export const CAST = {
  zhou: byName('守门人老周'),
  bei: byName('邮差小北'),
  ella: byName('音乐老师艾拉'),
  chen: byName('玩具匠陈爷爷'),
  baker: byName('面包师傅老林'),
  snowman: NPCS.find(n => n.voice === 'snowman'),
  skater: NPCS.find(n => n.pose === 'skate' && n.lang === 'da'),
  kid: NPCS.find(n => n.role === 'static' && n.age === 'child' && Math.hypot(n.c.x - PK.snow.x, n.c.z - PK.snow.z) < 5),
  lady: NPCS.find(n => n.pose === 'sit' && n.g === 'f'),
  man: NPCS.find(n => n.pose === 'sit' && n.g === 'm')
};
for (const k in CAST) {
  castOf[k] = CAST[k].c;
  CAST[k].who = k;
}
export const PROPS = new THREE.Group();
PROPS.name = 'story props';
scene.add(PROPS);
export function prop(fn, x, y, z, ry = 0) {
  const b = new Batch();
  fn(b);
  const m = b.mesh(MAT);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.updateMatrix();
  m.receiveShadow = true;
  PROPS.add(m);
  return m;
}
/* what people say by themselves while the clock is stopped */
function storyGreet(n) {
  if (!STORY.on) return false;
  if (STORY.lock && STORY.free) {
    n.cool = 2;
    return true;
  }
  if (STORY.free) return false;
  if (n.quiet || n.staged) {
    n.cool = 4;
    return true;
  }
  n.focusT = 2.4;
  n.cool = 26;
  n.ready = false;
  const K = STORY.done.night
      ? SNOW_LINES
      : ['brave', 'voice', 'warm'].filter(k => STORY.done[k]).length > 1
        ? HOPE_LINES
        : DARK_LINES,
    D = K[n.lang] || K.zh;
  if (STORY.done.night) {
    n.c.happyT = 1.6;
  }
  showBubble(n, n.keep || STORY.phase === 'lit' ? n.line() : D[(n.dk = (n.dk ?? NPCS.indexOf(n)) + 1) % D.length]);
  n.c.talkT = 1.8;
  if (STORY.phase === 'lit') {
    n.c.waveT = 1.6;
    n.c.happyT = 2;
  }
  return true;
}
function storyLaugh() {
  if (!STORY.can.laugh) return false;
  hohoho();
  for (const n of NPCS) {
    if (!n.c.root.visible || n.house !== P.house) continue;
    const d = Math.hypot(n.c.x - player.x, n.c.z - player.z);
    if (d > 11) continue;
    setTimeout(
      () => {
        n.c.happyT = 2.8;
        n.c.hopT = 0.45;
        n.c.waveT = 1.2;
        sparkle(n.c.x, (n.c.lift || 0) + 2.1 * n.c.scale, n.c.z, 9, [1, 0.78, 0.4]);
      },
      120 + d * 70
    );
    n.focusT = 2.2;
    STORY.laughed.add(NPCS.indexOf(n));
  }
  save();
  return true;
}

/* reached from modules that load before this one */
provide({
  storyGreet,
  storyLaugh
});
