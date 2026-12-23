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

export function step(dt) {
  clock.t += dt;
  live.frameN++;
  const t = clock.t;
  late.storyStep(dt, t);
  if (late.ALT) return;
  if (
    live.started &&
    !TOUR.lock &&
    !late.STORY.lock &&
    !late.STORY.reading &&
    navMenu.hidden &&
    $('#help').hidden &&
    $('#letter').hidden &&
    late.bookEl.hidden &&
    late.bagEl.hidden
  )
    updatePlayer(dt);
  else if (!late.STORY.lock && !TOUR.lock) player.speed = 0;
  P.baseShow = damp(P.baseShow, P.base, 28, dt);
  if (!(late.STORY.on && late.STORY.phase === 'prologue' && late.STORY.lock)) player.lift = TOUR.lock ? 0 : P.baseShow;
  if (late.STORY.riding) {
    const q = player.root.position.clone(),
      r = player.root.quaternion.clone();
    player.update(dt, 0);
    player.root.position.copy(q);
    player.root.quaternion.copy(r);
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
  if (live.started && !TOUR.lock && navMenu.hidden && $('#help').hidden && $('#letter').hidden) touchGift();
  updateBus(dt);
  const bd = BUS.g.position.distanceTo(camera.position);
  BUS.g.visible = BUS.driver.root.visible = bd < TCFG.cull.npc * 1.5;
  if (BUS.g.visible) BUS.driver.update(dt, bd);
  if (!live.started) cover();
  else if (!late.storyCam(dt) && !spxCamera(dt)) updateCamera(dt);
  spxBlend(dt);
  camera.updateMatrixWorld();
  CULL.update(camera.position.x, camera.position.z, dt);
  updateShadowCam();
  ANIMALS.update(dt, camera.position.x, camera.position.z);
  for (const f of TICKS) f(dt, t);
  A.update(dt, camera);
  lightStep(dt, t);
  updateSnow(late.STORY.on ? dt * late.STORY.flow : dt, late.STORY.on ? late.STORY.smokeT : t);
  if (!live.lowQ || live.frameN % 2 === 0) updateSmoke(late.STORY.on ? late.STORY.smokeT : t);
  updateSparks(dt);
  updateFireworks(dt);
  GLOW_MAT.uniforms.uT.value = t;
  const fl = STAR.userData.flare || 0;
  if (fl > 0) STAR.userData.flare = fl - dt;
  const fk = fl > 0 ? Math.min(1, fl, (6 - fl) * 2) : 0;
  TREE_FX.starGlow.scale.setScalar(3.45 + 1.32 * fk);
  TREE_FX.starGlow.material.opacity = (0.69 + 0.18 * fk + 0.05 * Math.cos(t * 2.1)) * late.MOOD.star;
  A.uniforms.uTree.value = (1 + 0.32 * fk + (MUS.gift >= 0 ? 0.12 : 0)) * late.MOOD.tree;
  updateGifts(dt, t);
  KEYU.uKeyD.value.copy(KEY_W).transformDirection(camera.matrixWorldInverse);
  live.giftFlash = Math.max(0, live.giftFlash - dt * 0.9);
  if (P.active) {
    const l = P.active.asset.userData.interiorLight;
    warmL.position.copy(l.getWorldPosition(new Vec()));
    warmL.color.copy(l.color);
    warmL.distance = P.dom ? 32 : 12;
    warmL.decay = P.dom ? 1.3 : 1.47;
    warmL.intensity = l.intensity * (1 + 0.035 * Math.sin(t * 11) + 0.025 * Math.sin(t * 7.3));
    if (P.dom) {
      warmL.position.set(player.x, P.base + 3.95, player.z - 1.45);
      warmL.intensity = 23;
    }
  } else {
    warmL.color.setHex(0xffc087);
    warmL.intensity = 0;
    if (MUS.gift >= 0) {
      const g = GIFTS[MUS.gift];
      warmL.position.set(g.x, g.h + 0.5, g.z);
      warmL.intensity = 12 * live.giftFlash * live.giftFlash;
    }
  }
  updateShadows([[BUS.x, BUS.z, 2.8, 5.6]].concat(spxShadow()));
  if (live.started) {
    updateBubbles(dt);
    if (live.toastT > 0 && (live.toastT -= dt) <= 0) $('#toast').classList.remove('on');
    if (live.frameN % 3 === 0) drawMap();
  }
  cullTown();
  cutout();
}
export function frame(now) {
  const elapsed = (now - clock.last) * 0.001;
  if (document.hidden) {
    clock.last = now;
    requestAnimationFrame(frame);
    return;
  }
  if (live.paused) {
    /* the quiet pause: the picture stands still and is drawn again only if the window changes shape */
    clock.last = now;
    if (screenDirty) {
      commitSize();
      late.storyRender();
    }
    requestAnimationFrame(frame);
    return;
  }
  if (innerWidth < 1 || innerHeight < 1 || (!screenDirty && !live.started && elapsed < 0.045)) {
    requestAnimationFrame(frame);
    return;
  }
  clock.last = now;
  if (elapsed > 0 || screenDirty) {
    sampleFrame(elapsed);
    commitSize();
    let rest = Math.min(0.24, Math.max(0.0001, elapsed));
    do {
      const delta = Math.min(0.05, rest);
      if (!late.storyFrame(delta)) step(delta);
      rest -= delta;
    } while (rest > 0.0001);
    late.storyRender();
  }
  requestAnimationFrame(frame);
}
