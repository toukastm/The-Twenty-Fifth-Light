import * as THREE from 'three';
import { provide } from '../core/late.js';
import { live } from '../core/live.js';
import { RECIPIENT } from '../config/card.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { removeCol } from '../core/collision.js';
import { scene } from '../world/map.js';
import { canvas, gpuPanel } from '../engine/renderer.js';
import { Vec } from '../engine/lighting.js';
import { PINE, TREE_FX } from '../world/christmas-tree.js';
import { CHARS } from '../characters/character.js';
import { NPCS } from '../characters/townsfolk.js';
import { CAM, player } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { AC, audioInit, ok, sfxBus, tone } from '../audio/sound.js';
import { toast, updateHUD } from '../ui/hud.js';
import { clock } from '../characters/behaviour.js';
import { SANTA, SPX } from '../spectacle/route.js';
import { SLEIGH } from '../spectacle/sleigh.js';
import { INV, TOUR } from '../spectacle/spectacle.js';
import { STORY, esc, marks, tween, wait } from './clock.js';
import { DARK, DUSK, LIT, MOODK, WAVE, moodSet, moodTo } from './mood.js';
import { bars, cap, fade, fadeEl, hold, skipUI } from './dialogue.js';
import { unspot } from './goals.js';
import { goHome, putPlayer } from './blocking.js';
import { hWorld } from '../world/scenery.js';
import { SAVES, dropSave, save, saveFail } from './save.js';
import { at, chord, dieSound, music, tickSound } from './score.js';
import { dress } from './wardrobe.js';
import { GL } from './glim.js';
import { PAPER, paperShow, paperSync } from './paper-stars.js';
import { CAST, castHome } from './cast.js';
import { bookMake, gateStage, prologue, walkStage } from './chapters/prologue.js';
import { bagOpen, beiProps, letterStage } from './chapters/letters.js';
import { fawnJoin, openStage } from './chapters/fawn.js';
import { RIG, rigMake } from './chapters/bells.js';
import { RINGL, ringMake } from './chapters/gazebo.js';
import { STAR_W, scatter, treeStage } from './chapters/star.js';
import { crowdOff, flightResume, litTown, squareResume } from './chapters/packing.js';
import { epilogue, lastGift } from './chapters/letter.js';

/* =====================================================================================
   the cover, saving and continuing, free roaming, the journal, per-frame glue
   ===================================================================================== */
let STAR_PARTS = [];
function starMesh(v) {
  for (const o of STAR_PARTS) o.visible = v;
  STORY.starUp = v;
}
{
  const b = new THREE.Box3(),
    c = new Vec();
  PINE.updateMatrixWorld(true);
  PINE.traverse(o => {
    if (o.isMesh && !o.isInstancedMesh && o.geometry && o !== TREE_FX.starGlow) {
      b.setFromObject(o);
      b.getCenter(c);
      if (c.y > STAR_W.y - 1.1 && b.max.y - b.min.y < 4) STAR_PARTS.push(o);
    } else if (o.isInstancedMesh && o.count <= 2) {
      b.setFromObject(o);
      b.getCenter(c);
      if (c.y > STAR_W.y - 1.1) STAR_PARTS.push(o);
    }
  });
}
function hudMode() {
  document.body.classList.toggle('story', STORY.on);
  document.body.classList.toggle('free', STORY.on && STORY.free);
  document.body.classList.toggle('abroad', STORY.on && !!STORY.done.square);
  $('#stars').hidden = !STORY.on;
  $('#starN').textContent = STORY.stars.length;
  $('#bBook').hidden = !STORY.on;
}
function quietSanta() {
  if (SANTA) {
    SANTA.away = true;
    SANTA.c.root.visible = false;
  }
}
/* once the story is told: everything lit, and the sleigh is yours to drive */
function goFree(fresh) {
  STORY.free = true;
  STORY.phase = 'free';
  STORY.lock = 0;
  STORY.flow = 1;
  STORY.org = 0;
  STORY.riding = false;
  bars(false);
  skipUI(false);
  Object.assign(STORY.can, { hear: true, hop: true, laugh: true, kindle: false });
  WAVE.r = 999;
  moodSet({ ...LIT, moon: 0.9, amb: 0.92 });
  starMesh(true);
  GL.on = true;
  GL.at = null;
  GL.big = 1;
  quietSanta();
  const s = SLEIGH;
  s.root.visible = false;
  s.root.scale.setScalar(1);
  s.drv.root.visible = false;
  s.seat.position.set(0, 0.6, 0.42);
  s.reins.visible = s.load.visible = true;
  for (const d of s.team) d.g.visible = true;
  s.team[4].g.scale.setScalar(0.62);
  for (const l of s.lamps) l.visible = true;
  if (s.snow) s.snow.visible = false;
  if (s.col) {
    removeCol(s.col);
    s.col = null;
  }
  if (live.sleighSpot) {
    unspot(live.sleighSpot);
    live.sleighSpot = null;
  }
  if (scene !== s.root.parent) scene.add(s.root);
  INV.label = '小光 · Glim';
  INV.lang = 'zh';
  SPX.invite = ['上来吧。今晚，你来驾驶。', 'Climb aboard. Tonight, you’re the one driving.'];
  SPX.farewell = [
    '飞得真好。什么时候想再飞，就来碰一碰礼物。',
    'Beautifully flown. Touch a gift whenever you want to go again.'
  ];
  scatter();
  for (const n of NPCS) {
    if (n.staged) goHome(n);
    n.quiet = false;
    n.cool = 0;
    n.ready = true;
  }
  for (const k in CAST)
    if (CAST[k].sp) {
      unspot(CAST[k].sp);
      CAST[k].sp = null;
    }
  /* "when it gets light, remember to go out and see the snow": he is outside his door, and has been since midnight */
  {
    const ch = CAST.chen,
      h = CAST.chen.shop,
      e = h.asset.userData.entrances[0].outside,
      p = hWorld(h, e.x - 1.5, 0, e.z + 1.5);
    ch.role = 'static';
    ch.house = null;
    ch.pose = ch.c.pose = null;
    ch.c.place(p.x, p.z, h.ry);
    ch.baseYaw = h.ry;
    ch.c.gaze = 0.3;
  }
  castHome();
  if (beiProps) beiProps.visible = false;
  rigMake();
  RIG.glow = 0.25;
  ringMake();
  RINGL.s = [1, 1, 1, 1, 1];
  paperShow(true);
  fawnJoin();
  if (CHARS.indexOf(player) < 0) CHARS.push(player);
  player.pose = null;
  player.y = 0;
  player.root.rotation.set(0, player.yaw, 0);
  dress(STORY.coat || 'home');
  music('box');
  TOUR.phase = 'idle';
  TOUR.lock = TOUR.cam = false;
  hudMode();
  updateHUD();
  save('home');
}
/* pick the story up at the last safe place. Returns true when that place brings its own fade-in */
function resume(s) {
  Object.assign(STORY, {
    cp: s.cp,
    done: s.done,
    stars: s.stars,
    bless: s.bless,
    own: s.own,
    beard: s.beard,
    coat: s.coat || undefined,
    fly: s.fly,
    letter: s.letter,
    met: s.met,
    laughed: new Set(s.laughed)
  });
  for (const i of STORY.stars) if (PAPER.list[i]) PAPER.list[i].lit = true;
  paperSync();
  paperShow(true);
  hudMode();
  const d = STORY.done;
  GL.on = true;
  if (!STORY.cp && d.santa) STORY.cp = 'packing';
  if (STORY.cp && STORY.cp !== 'packing' && STORY.bless.length < 3 && !d.world) STORY.cp = 'packing';
  const cp = STORY.cp;
  if (cp === 'home' || (!cp && d.world)) {
    for (const i of STORY.met) NPCS[i].met = true;
    live.wishes = STORY.met.length + (d.all ? 1 : 0);
    live.finaleDone = s.fin;
    $('#bFire').hidden = !live.finaleDone;
    goFree();
    putPlayer(1.6, 13.4, Math.PI);
    GL.p.set(2, 2, 13);
    epilogue();
    return false;
  }
  if (cp === 'packing' || cp === 'packed') {
    squareResume(cp);
    return false;
  }
  if (cp === 'voyage' || cp === 'lit') {
    flightResume(cp);
    return true;
  }
  if (cp === 'desk' || cp === 'envelope' || cp === 'reading') {
    litTown();
    hold();
    crowdOff();
    const i = CHARS.indexOf(player);
    if (i >= 0) CHARS.splice(i, 1);
    fadeEl.style.background = '#fff4dc';
    lastGift(cp);
    return true;
  }
  d.star = false;
  STORY.gear = ['hear', 'brave', 'voice', 'warm', 'night'].filter(k => d[k]).length;
  Object.assign(STORY.can, { hear: !!d.hear, hop: !!d.brave, laugh: !!d.voice, kindle: !!d.warm });
  dress(Math.min(4, STORY.gear));
  quietSanta();
  moodSet({ ...DARK, ...DUSK[STORY.gear] });
  WAVE.r = 0;
  starMesh(false);
  STORY.flow = d.night ? 1 : 0;
  music(d.night ? 's-hope' : STORY.gear >= 1 ? 's-hope' : 's-still');
  const gate = () => {
      putPlayer(0.6, 118.5, Math.PI);
      GL.p.set(1, 2, 117);
    },
    sq = () => {
      putPlayer(1.5, 23.5, Math.PI);
      GL.p.set(2, 2, 22);
    };
  if (!d.gate) {
    gate();
    gateStage();
    return false;
  }
  CAST.zhou.quiet = true;
  if (!d.square) {
    gate();
    walkStage();
    return false;
  }
  bookMake();
  sq();
  if (!d.hear) {
    letterStage();
    if (d.letters) bagOpen(false);
    return false;
  }
  if (d.night) treeStage();
  else openStage();
  return false;
}
/* the cover: the name on it blows away like snow, the lights go out from the edges inward, the star falls */
async function lightsOut() {
  STORY.on = true;
  hudMode();
  const I = $('#intro');
  I.classList.add('leaving');
  skipUI(true); // someone who starts over has seen this before
  const nm = I.querySelector('.rname');
  nm.innerHTML = marks(RECIPIENT)
    .map((c, i) => '<i style="--i:' + i + '">' + (c === ' ' ? '&nbsp;' : esc(c)) + '</i>')
    .join('');
  void nm.offsetWidth;
  nm.classList.add('blow');
  music('off');
  if (ok()) {
    chord(['E6', 'C6', 'A5', 'F5', 'D5'], 0.05, 0.16);
  }
  WAVE.r = 330;
  MOODK.k = 0.9;
  await wait(1.2);
  tween(3.6, u => {
    WAVE.r = 330 * (1 - u);
  });
  moodTo({ ...DARK, tree: 0.8, star: 1, bulb: 1 }, 1.1);
  for (let i = 0; i < 7; i++) wait(0.3 + i * 0.42).then(dieSound);
  await wait(3.9);
  moodTo({ ...DARK }, 2.4);
  dieSound();
  if (SANTA) sparkle(SANTA.c.x, 1.6, SANTA.c.z, 26, [1, 0.85, 0.5]);
  quietSanta();
  GL.on = true;
  GL.k = 1;
  GL.big = 1.5;
  GL.p.copy(STAR_W);
  starMesh(false);
  const f = STAR_W.clone();
  tween(
    2.6,
    u => {
      GL.at = _fallV.set(f.x + u * 16, f.y - u * u * 17 + Math.sin(u * 3) * 4, f.z + u * 26);
    },
    x => x
  );
  if (ok()) [1568, 1318, 1046, 784, 659].forEach((q, i) => tone(q, at() + i * 0.14, 0.5, 0.04, 'sine', sfxBus));
  tween(2.6, u => {
    STORY.flow = 1 - u;
  });
  await wait(1.6);
  I.classList.add('gone');
  await fade(1, 1.6, '#05070f');
  GL.on = false;
  GL.big = 1;
  GL.at = null;
  for (let i = 0; i < 3; i++) {
    tickSound(0.2);
    await wait(1);
  }
  await cap('镇上的灯，一盏一盏，熄了。', 'One by one, the lamps in town went out.', 3);
  await cap('雪停在半空。钟停在十一点五十九分。', 'The snow stopped in mid-air. The clock stopped at 11:59.', 3.6);
  await cap('南门外的雪地里，躺着一个人。', 'Outside the south gate, someone was lying in the snow.', 3.4);
  I.hidden = true;
}
const _fallV = new Vec();
function beginPlay() {
  audioInit();
  if (AC && AC.state === 'suspended') AC.resume();
}
function enterGame() {
  live.started = true;
  $('#hud').hidden = false;
  gpuPanel.play();
  canvas.focus();
  clock.last = performance.now();
  hudMode();
}
export async function startNew() {
  beginPlay();
  dropSave();
  await lightsOut();
  quietSanta();
  enterGame();
  prologue();
}
export async function startSaved(s) {
  beginPlay();
  $('#intro').classList.add('gone');
  STORY.on = true;
  await fade(1, 0.7, '#05070f');
  $('#intro').hidden = true;
  enterGame();
  if (!SAVES.ok) saveFail();
  if (resume(s)) return;
  CAM.look.set(player.x, 1.2, player.z);
  CAM.yaw = player.yaw + Math.PI;
  CAM.pitch = 0.24;
  await fade(0, 1.2);
}
export function startWander() {
  beginPlay();
  $('#intro').classList.add('gone');
  setTimeout(() => ($('#intro').hidden = true), 900);
  $('#hud').hidden = false;
  live.started = true;
  gpuPanel.play();
  canvas.focus();
  CAM.distCur = 9.4;
  CAM.pitchCur = 0.06;
  clock.last = performance.now();
  hudMode();
  toast(
    '<span class="zh">走近镇民收集祝福，触碰树下的礼物登上雪橇</span><span class="en">Meet the townsfolk or touch a gift for a sleigh ride.</span>',
    3800
  );
}

/* reached from modules that load before this one */
provide({
  hudMode,
  starMesh,
  quietSanta,
  goFree
});
