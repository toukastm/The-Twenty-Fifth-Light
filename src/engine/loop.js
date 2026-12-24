import { late } from '../core/late.js';
import { live } from '../core/live.js';
import './lod.js'; // evaluation order: the loader awaits that module first
import { $, damp } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { CULL, TICKS } from '../core/culling.js';
import { camera, commitSize, sampleFrame, screenDirty } from './renderer.js';
import { A, Vec, lightStep, warmL } from './lighting.js';
import { KEYU, KEY_W, STAR, TREE_FX } from '../world/christmas-tree.js';
import { GIFTS, updateGifts } from '../world/gifts.js';
import { touchGift } from '../world/parks.js';
import { updateShadows } from '../characters/character.js';
import { ANIMALS } from '../characters/animals.js';
import { P, player } from '../player/input.js';
import { BUS, updateBus } from '../world/bus.js';
import { updateFireworks, updateSmoke, updateSnow, updateSparks } from '../fx/particles.js';
import { MUS } from '../audio/music.js';
import { updateBubbles } from '../ui/hud.js';
import { drawMap } from '../ui/minimap.js';
import { panelUpdate, refreshNear, updateDoors } from '../player/navigation.js';
import { updateCamera, updatePlayer, updateShadowCam } from '../player/controller.js';
import { clock, updateNPCs } from '../characters/behaviour.js';
import { TOUR, spxBlend, spxCamera, spxShadow, spxUpdate } from '../spectacle/spectacle.js';
import { cover, navMenu } from '../ui/places.js';
import { cutout } from './cutaway.js';
import { cullTown } from './visibility.js';

const helpEl = $('#help'),
  letterEl = $('#letter'),
  toastEl = $('#toast');
const heldPos = new Vec(),
  heldTurn = player.root.quaternion.clone();
/* the bus, and whatever else stands on the ground and is not a person: [x, z, width, length] */
const busShadow = [0, 0, 2.8, 5.6],
  groundShadows = [];

/* The world moves on by dt: story, people, doors, camera. Short steps, so that nobody walks through a wall. */
function act(dt) {
  clock.t += dt;
  const t = clock.t,
    { STORY } = late;
  late.storyStep(dt, t);
  if (late.ALT) return;
  const undisturbed = live.started && navMenu.hidden && helpEl.hidden && letterEl.hidden;
  if (undisturbed && !TOUR.lock && !STORY.lock && !STORY.reading && late.bookEl.hidden && late.bagEl.hidden)
    updatePlayer(dt);
  else if (!STORY.lock && !TOUR.lock) player.speed = 0;
  P.baseShow = damp(P.baseShow, P.base, 28, dt);
  if (!(STORY.on && STORY.phase === 'prologue' && STORY.lock)) player.lift = TOUR.lock ? 0 : P.baseShow;
  if (STORY.riding) {
    // on the sleigh the seat decides where she is; her own update would put her back on the ground
    heldPos.copy(player.root.position);
    heldTurn.copy(player.root.quaternion);
    player.update(dt, 0);
    player.root.position.copy(heldPos);
    player.root.quaternion.copy(heldTurn);
  } else player.update(dt, 0);
  spxUpdate(dt, t);
  updateDoors(dt);
  live.nearT -= dt;
  if (live.nearT <= 0) {
    live.nearT = 0.2;
    refreshNear();
  }
  panelUpdate();
  updateNPCs(dt);
  if (undisturbed && !TOUR.lock) touchGift();
  updateBus(dt);
  const bd = BUS.g.position.distanceTo(camera.position);
  BUS.g.visible = BUS.driver.root.visible = bd < TCFG.cull.npc * 1.5;
  if (BUS.g.visible) BUS.driver.update(dt, bd);
  if (!live.started) cover();
  else if (!late.storyCam(dt) && !spxCamera(dt)) updateCamera(dt);
  spxBlend(dt);
}
/* Everything that only has to be right when it is looked at: once for a picture, however many steps led up to it. */
function dressScene(dt) {
  live.frameN++;
  const t = clock.t,
    { STORY, MOOD } = late;
  camera.updateMatrixWorld();
  CULL.update(camera.position.x, camera.position.z, dt);
  updateShadowCam();
  ANIMALS.update(dt, camera.position.x, camera.position.z);
  for (const f of TICKS) f(dt, t);
  A.update(dt, camera);
  lightStep(dt, t);
  updateSnow(STORY.on ? dt * STORY.flow : dt, STORY.on ? STORY.smokeT : t);
  if (!live.lowQ || live.frameN % 2 === 0) updateSmoke(STORY.on ? STORY.smokeT : t);
  updateSparks(dt);
  updateFireworks(dt);
  GLOW_MAT.uniforms.uT.value = t;
  const fl = STAR.userData.flare || 0;
  if (fl > 0) STAR.userData.flare = fl - dt;
  const fk = fl > 0 ? Math.min(1, fl, (6 - fl) * 2) : 0;
  TREE_FX.starGlow.scale.setScalar(3.45 + 1.32 * fk);
  TREE_FX.starGlow.material.opacity = (0.69 + 0.18 * fk + 0.05 * Math.cos(t * 2.1)) * MOOD.star;
  A.uniforms.uTree.value = (1 + 0.32 * fk + (MUS.gift >= 0 ? 0.12 : 0)) * MOOD.tree;
  updateGifts(dt, t);
  KEYU.uKeyD.value.copy(KEY_W).transformDirection(camera.matrixWorldInverse);
  live.giftFlash = Math.max(0, live.giftFlash - dt * 0.9);
  roomLight(t);
  busShadow[0] = BUS.x;
  busShadow[1] = BUS.z;
  groundShadows.length = 0;
  groundShadows.push(busShadow);
  for (const s of spxShadow()) groundShadows.push(s);
  updateShadows(groundShadows);
  if (live.started) {
    updateBubbles(dt);
    if (live.toastT > 0 && (live.toastT -= dt) <= 0) toastEl.classList.remove('on');
    if (live.frameN % 3 === 0) drawMap();
  }
  cullTown();
  cutout();
}
/* the one warm light that follows: the lamp of the room she is in, or the glow of a gift just opened */
function roomLight(t) {
  if (P.active) {
    const l = P.active.asset.userData.interiorLight;
    l.getWorldPosition(warmL.position);
    warmL.color.copy(l.color);
    warmL.distance = P.dom ? 32 : 12;
    warmL.decay = P.dom ? 1.3 : 1.47;
    warmL.intensity = l.intensity * (1 + 0.035 * Math.sin(t * 11) + 0.025 * Math.sin(t * 7.3));
    if (P.dom) {
      warmL.position.set(player.x, P.base + 3.95, player.z - 1.45);
      warmL.intensity = 23;
    }
    return;
  }
  warmL.color.setHex(0xffc087);
  warmL.intensity = 0;
  if (MUS.gift >= 0) {
    const g = GIFTS[MUS.gift];
    warmL.position.set(g.x, g.h + 0.5, g.z);
    warmL.intensity = 12 * live.giftFlash * live.giftFlash;
  }
}
/* one step and one picture; what tests and the start of the game use */
export function step(dt) {
  act(dt);
  if (!late.ALT) dressScene(dt);
}

const LONGEST = 0.24, // after a hiccup the game loses time instead of leaping
  STEP = 0.05;
export function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = (now - clock.last) * 0.001;
  if (document.hidden) {
    clock.last = now;
    return;
  }
  if (live.paused) {
    /* the quiet pause: the picture stands still and is drawn again only if the window changes shape */
    clock.last = now;
    if (screenDirty) {
      commitSize();
      late.storyRender();
    }
    return;
  }
  // the cover hardly moves: a third of the frames is enough, and leaves the processor to whatever is still loading
  if (innerWidth < 1 || innerHeight < 1 || (!screenDirty && !live.started && elapsed < 0.045)) return;
  clock.last = now;
  if (elapsed <= 0 && !screenDirty) return;
  sampleFrame(elapsed);
  commitSize();
  let rest = Math.min(LONGEST, Math.max(0.0001, elapsed)),
    inTown = 0;
  while (rest > 0.0001) {
    const dt = Math.min(STEP, rest);
    if (!late.storyFrame(dt)) {
      act(dt);
      inTown += dt;
    }
    rest -= dt;
  }
  if (inTown > 0 && !late.ALT) dressScene(inTown);
  late.warmStep();
  late.storyRender();
}
