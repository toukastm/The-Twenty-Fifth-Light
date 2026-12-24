import * as THREE from 'three';
import { provide } from '../core/late.js';
import { live } from '../core/live.js';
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
import { CAST_LINES, DARK_LINES, HOPE_LINES, KID_DARK, KID_SNOW, SNOW_LINES } from './script-lines.js';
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
CAST.chen.shop = CAST.chen.house; // he will leave it; whoever continues a saved game later still has to find it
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
/* in the shape a bubble wants: what they say, then the subtitles */
const spoken = (n, l) => (n.lang === 'zh' ? [l.zh, l.en] : n.lang === 'en' ? [l.en, l.zh] : [l.nat, l.en, l.zh]);
/* what this person has to say for as long as the story stands where it does; nothing, if they have no part in it */
function toldLines(n) {
  let lines = null;
  for (const [flag, said] of CAST_LINES[n.who] || [])
    if (!flag || (flag === 'free' ? STORY.free : STORY.done[flag])) lines = said;
  return lines && lines.map(l => spoken(n, l));
}
/* one line from anybody, true at this moment */
export function lineNow(n) {
  const d = STORY.done,
    child = n.age === 'child',
    heard = ['brave', 'voice', 'warm'].filter(k => d[k]).length,
    town = d.night ? (child ? KID_SNOW : SNOW_LINES) : child ? KID_DARK : heard > 1 ? HOPE_LINES : DARK_LINES,
    own = toldLines(n),
    list = own || (town[n.lang] || town.zh).filter(l => !d[l.until]);
  if (own && n.saidAt !== own[0][0]) {
    n.saidAt = own[0][0];
    n.said = -1;
  }
  n.said = (n.said ?? NPCS.indexOf(n)) + 1;
  return list[n.said % list.length];
}
/* once the story is told, its people speak from it first and then as they always did */
export function castHome() {
  for (const k in CAST) {
    const n = CAST[k],
      own = toldLines(n);
    n.always ??= k === 'zhou' ? n.lines.slice(1) : n.lines; // you are not a visitor any more
    if (own) n.lines = [...own, ...n.always];
    n.lineI = 0;
  }
}
/* what people say by themselves, and what they answer when spoken to */
function storyGreet(n) {
  if (!STORY.on) return false;
  if (STORY.lock && STORY.free) {
    n.cool = 2;
    return true;
  }
  if (STORY.free) return false;
  /* people who are busy with the story do not call out, but nobody leaves you without an answer */
  if ((n.quiet || n.staged) && !live.talkReq) {
    n.cool = 4;
    return true;
  }
  n.focusT = n.pose === 'sit' ? 0 : 2.4; // someone in a chair answers without turning the chair round
  n.cool = 26;
  n.ready = false;
  if (STORY.done.night) n.c.happyT = 1.6;
  showBubble(n, STORY.phase === 'lit' ? n.line() : lineNow(n));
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
