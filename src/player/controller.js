import * as THREE from 'three';
import { late } from '../core/late.js';
import { live } from '../core/live.js';
import { angWrap, clamp, damp, dampAng, lerp } from '../core/kit.js';
import { TCFG, resolve } from '../core/collision.js';
import { applyProj, camera, renderer } from '../engine/renderer.js';
import { MOON_DIR, moonL, sky } from '../engine/lighting.js';
import { CRUISE_ALTITUDE } from '../world/landmark.js';
import { POND } from '../world/parks.js';
import { NPCS } from '../characters/townsfolk.js';
import { calm } from '../ui/prefs.js';
import { CAM, FP_DOWN, FP_UP, P, PITCH_MAX, PITCH_MIN, joy, keys, player } from './input.js';
import { BUS } from '../world/bus.js';
import { footprint, sparkle } from '../fx/particles.js';
import { chime, jumpSound, stepSound } from '../audio/sound.js';
import { onWish, showBubble } from '../ui/hud.js';
import { applyHouseView, camHit, followGuide, navStep } from './navigation.js';

/* ---------- per-frame updates ---------- */
const _cd = new THREE.Vector3(),
  _ct = new THREE.Vector3();
export function updatePlayer(dt) {
  let ix = 0,
    iy = 0;
  if (keys.KeyW || keys.ArrowUp) iy += 1;
  if (keys.KeyS || keys.ArrowDown) iy -= 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  let mag = Math.hypot(ix, iy);
  if (mag > 1) {
    ix /= mag;
    iy /= mag;
    mag = 1;
  }
  let run = keys.ShiftLeft || keys.ShiftRight;
  if (joy.id !== null) {
    const jm = Math.hypot(joy.x, joy.y);
    if (jm > 0.08) {
      ix = joy.x;
      iy = -joy.y;
      mag = Math.min(1, jm);
      run = jm > 0.96;
    }
  }
  const sy = Math.sin(CAM.yaw),
    cy = Math.cos(CAM.yaw);
  let mx_ = cy * ix - sy * iy,
    mz_ = -sy * ix - cy * iy;
  const ml = Math.hypot(mx_, mz_);
  const ox = player.x,
    oz = player.z;
  if (mag > 0.08) live.guide = null;
  if (live.guide) {
    followGuide(dt);
  } else {
    const b = P.active;
    const spd = b ? (b.isDom && P.floor === 0 ? 3.55 : 2.2) : 4.45;
    const tsp =
      mag > 0.05 ? (run ? (b ? spd * 1.52 : late.STORY.can.hop ? 9.4 : 7.5) : spd * Math.min(1, mag / 0.8)) : 0;
    if (ml > 0) {
      mx_ /= ml;
      mz_ /= ml;
    }
    P.onIce = Math.hypot(player.x - POND.x, player.z - POND.z) < POND.r - 0.2;
    const k = P.onIce ? 1.4 : player.y > 0.01 ? 4 : b ? 19 : 12;
    P.vx = damp(P.vx, mx_ * tsp, k, dt);
    P.vz = damp(P.vz, mz_ * tsp, k, dt);
    const pos = { x: player.x + P.vx * dt, z: player.z + P.vz * dt };
    if (!b) {
      /* townsfolk and the bus are solid too */
      for (const n of NPCS) {
        if (!n.c.root.visible || n.house !== P.house) continue;
        const dx = pos.x - n.c.x,
          dz = pos.z - n.c.z,
          d = Math.hypot(dx, dz),
          m = 0.36 + n.c.r;
        if (d < m && d > 1e-4) {
          pos.x = n.c.x + (dx / d) * m;
          pos.z = n.c.z + (dz / d) * m;
        }
      }
      {
        const fx = Math.sin(BUS.yaw),
          fz = Math.cos(BUS.yaw);
        for (const o of [-1.7, 0, 1.7]) {
          const bx = BUS.x + fx * o,
            bz = BUS.z + fz * o,
            dx = pos.x - bx,
            dz = pos.z - bz,
            d = Math.hypot(dx, dz);
          if (d < 1.6 && d > 1e-4) {
            pos.x = bx + (dx / d) * 1.6;
            pos.z = bz + (dz / d) * 1.6;
          }
        }
      }
      resolve(pos, 0.36);
    }
    navStep(pos, dt);
  }
  const ax = (player.x - ox) / Math.max(dt, 1e-4),
    az = (player.z - oz) / Math.max(dt, 1e-4);
  const asp = Math.hypot(ax, az);
  if (!P.onIce && ml > 0) {
    P.vx = lerp(P.vx, ax, 0.5);
    P.vz = lerp(P.vz, az, 0.5);
  }
  if (live.jumpReq && player.y <= 0.001) {
    P.vy = 6.6;
    P.air = 0;
    jumpSound();
  } else if (live.jumpReq && late.STORY.can.hop && !P.active && !P.air) {
    P.air = 1;
    P.vy = 7.4;
    jumpSound();
    late.kindle(4, 0.05);
    sparkle(player.x, player.y + P.baseShow + 0.1, player.z, 16, [1, 0.86, 0.5]);
  }
  live.jumpReq = false;
  P.vy -= (late.STORY.can.hop && keys.Space && P.vy < 0 && player.y > 0.2 ? (P.vy < -2.2 ? 0 : 6) : 19) * dt;
  player.y = Math.max(0, player.y + P.vy * dt);
  if (player.y === 0) P.vy = Math.max(P.vy, 0);
  if (asp > 0.3) P.heading = dampAng(P.heading, Math.atan2(ax, az), P.onIce ? 5 : 13, dt);
  player.yaw = P.heading;
  player.speed = P.onIce && asp > 1 ? asp * 0.7 : asp;
  player.pose = P.onIce && asp > 1.2 ? 'skate' : null;
  /* footsteps and footprints */
  if (asp > 0.4 && player.y < 0.02) {
    const sg = Math.sign(Math.sin(player.phase));
    if (sg !== P.lastSign && sg !== 0) {
      P.lastSign = sg;
      stepSound();
      if (!P.house && !P.onIce) footprint(sg);
    }
  }
  /* camera follows behind when she walks forward-ish */
  if (live.FP && asp < 0.3) ((P.heading = dampAng(P.heading, CAM.yaw + Math.PI, 10, dt)), (player.yaw = P.heading));
  if (!live.FP && asp > 1 && !P.house && performance.now() - CAM.lastDrag > 1800 && mag > 0.1) {
    const mh = Math.atan2(mx_, mz_);
    if (Math.abs(angWrap(mh - (CAM.yaw + Math.PI))) < 1.0) CAM.yaw = dampAng(CAM.yaw, mh - Math.PI, 0.9, dt);
  }
  return asp;
}
const _tpP = new THREE.Vector3(),
  _fpP = new THREE.Vector3(),
  _fpL = new THREE.Vector3(),
  _lk = new THREE.Vector3(),
  _lk2 = new THREE.Vector3();
/* the moon's shadow box follows the camera in 8 m steps; the map is redrawn only on a step */
export const SHC = { x: 1e9, z: 1e9, y: 1e9, step: 8 };
export function updateShadowCam() {
  if (!TCFG.shadows || (late.TOUR.cam && late.TOUR.pos.y > 11)) return;
  const fx = 0,
    fz = 0;
  const sx = Math.round((player.x + fx * (1 - CAM.fpK * 0.3)) / SHC.step) * SHC.step,
    sz = Math.round((player.z + fz) / SHC.step) * SHC.step;
  const sy = P.dom ? Math.round(P.base / 6) * 6 : Math.round(P.base / 4) * 4;
  if (sx === SHC.x && sz === SHC.z && sy === SHC.y) return;
  SHC.x = sx;
  SHC.z = sz;
  SHC.y = sy;
  moonL.target.position.set(sx, sy, sz);
  moonL.position.set(sx, sy, sz).addScaledVector(MOON_DIR, 220);
  moonL.target.updateMatrixWorld();
  moonL.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true;
}
export function updateCamera(dt) {
  const inside = !!P.house;
  /* during the fireworks, tilt up and turn toward the plaza sky */
  let cin = 0;
  if (live.cinT > 0) {
    live.cinT -= dt;
    cin = Math.min(1, live.cinT / 1.5, (14 - live.cinT) / 2);
    if (!inside && performance.now() - CAM.lastDrag > 1500 && Math.hypot(player.x, player.z) > 6)
      CAM.yaw = dampAng(CAM.yaw, Math.atan2(player.x, player.z), 1.2, dt);
  }
  /* blend between the two views */
  const wasK = CAM.fpK;
  CAM.fpK = clamp(CAM.fpK + ((live.FP ? 1 : -1) * dt) / 0.45, 0, 1);
  const k = CAM.fpK * CAM.fpK * (3 - 2 * CAM.fpK);
  if (wasK > 0.5 !== CAM.fpK > 0.5) applyHouseView();
  if (Math.abs(k - live.fovK) > 0.002) applyProj(k);
  player.root.visible = CAM.fpK < 0.55;
  /* third person: orbit behind her */
  if (keys.KeyR || keys.KeyF) {
    const d = (keys.KeyF ? 1 : -1) * dt * 1.1;
    if (live.FP) CAM.fpPitch = clamp(CAM.fpPitch + d, FP_UP, FP_DOWN);
    else CAM.pitch = clamp(CAM.pitch + d, PITCH_MIN, PITCH_MAX);
    CAM.lastDrag = performance.now();
  }
  const pitchWant = inside
    ? Math.max(CAM.pitch, 1.0)
    : P.dom
      ? clamp(CAM.pitch, -0.62, 0.6)
      : lerp(CAM.pitch, 0.04 - Math.atan2(CRUISE_ALTITUDE - 1, Math.hypot(player.x, player.z) + 8.8) / 1.75, cin);
  CAM.pitchCur = damp(CAM.pitchCur, Math.max(0.04, pitchWant), 4, dt);
  CAM.tiltCur = damp(CAM.tiltCur, inside ? 0 : Math.max(0, 0.04 - pitchWant), 5, dt);
  const want =
    (inside ? 5.4 : P.dom ? (P.base > 1.1 ? 3.45 : 5.75) : 8.8) * CAM.zoom * (innerWidth < innerHeight ? 1.18 : 1);
  _ct.set(player.x, P.baseShow + (P.dom ? 1.91 : 1.2) + player.y * 0.6, player.z);
  CAM.look.x = damp(CAM.look.x, _ct.x, 12, dt);
  CAM.look.y = damp(CAM.look.y, _ct.y, 8, dt);
  CAM.look.z = damp(CAM.look.z, _ct.z, 12, dt);
  const cp = Math.cos(CAM.pitchCur);
  _cd.set(Math.sin(CAM.yaw) * cp, Math.sin(CAM.pitchCur), Math.cos(CAM.yaw) * cp);
  let dist = want;
  if (!inside && k < 1) {
    for (let s = 1.2; s < want; s += 0.4) {
      const x = CAM.look.x + _cd.x * s,
        y = CAM.look.y + _cd.y * s,
        z = CAM.look.z + _cd.z * s;
      if (camHit(x, y, z)) {
        dist = Math.max(1.4, s - 0.5);
        break;
      }
    }
  }
  CAM.distCur = dist < CAM.distCur ? damp(CAM.distCur, dist, 18, dt) : damp(CAM.distCur, dist, 3, dt);
  _tpP.set(
    CAM.look.x + _cd.x * CAM.distCur,
    Math.max(0.6, CAM.look.y + _cd.y * CAM.distCur),
    CAM.look.z + _cd.z * CAM.distCur
  );
  /* first person: her eyes, with a little bob while walking */
  const fx = -Math.sin(CAM.yaw),
    fz = -Math.cos(CAM.yaw),
    bob = calm() ? 0 : Math.sin(player.phase * 2) * 0.035 * clamp(player.speed / 4, 0, 1);
  const fp = lerp(CAM.fpPitch, -Math.atan2(CRUISE_ALTITUDE - 1, Math.hypot(player.x, player.z)), P.active ? 0 : cin),
    fc = Math.cos(fp);
  _fpP.set(player.x + fx * 0.14, player.y + P.baseShow + 1.5 + bob, player.z + fz * 0.14);
  _fpL.set(_fpP.x + fx * fc * 4, _fpP.y - Math.sin(fp) * 4, _fpP.z + fz * fc * 4);
  /* tilting up: the camera drops a little and aims above her head, so tall spires come into view */
  if (CAM.tiltCur > 1e-3) {
    _tpP.y = Math.max(0.5, _tpP.y - CAM.tiltCur * 1.6);
    _lk2.copy(CAM.look);
    _lk2.y += Math.tan(Math.min(1.35, CAM.tiltCur * 1.75)) * CAM.distCur;
  } else _lk2.copy(CAM.look);
  camera.position.lerpVectors(_tpP, _fpP, k);
  _lk.lerpVectors(_lk2, _fpL, k);
  camera.lookAt(_lk);
  sky.position.copy(camera.position);
}
export function greet(n) {
  if (n.bubT > 1.2 && n.focusT > 0) return;
  if (late.storyGreet(n)) return;
  const l = n.line();
  showBubble(n, l);
  n.c.waveT = 1.8;
  n.c.happyT = 2.4;
  n.c.talkT = Math.min(3, 1 + l[0].length * 0.08);
  late.speakNPC(n, l);
  n.c.hopT = 0.45;
  n.focusT = 3.4;
  n.cool = 16;
  n.ready = false;
  chime();
  sparkle(n.c.x, (n.c.lift || 0) + 2.1 * n.c.scale, n.c.z, 10);
  if (!n.met && !n.away) {
    n.met = true;
    late.metOne(n);
    onWish(n);
  }
}
