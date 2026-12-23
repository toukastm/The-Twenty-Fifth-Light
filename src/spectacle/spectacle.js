import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import { TOUR_DURATION } from '../config/card.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $, IS_SMALL, R, RI, TAU, angWrap, clamp, damp, dampAng, lerp, pick, rand } from '../core/kit.js';
import { TCFG, resolve } from '../core/collision.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { scene } from '../world/map.js';
import { PR, applyProj, camera } from '../engine/renderer.js';
import { A, sky } from '../engine/lighting.js';
import { CRUISE_ALTITUDE, dom } from '../world/landmark.js';
import { pavement } from '../world/streets.js';
import { CHARS } from '../characters/character.js';
import { CAM, P, btn, joy, keys, player } from '../player/input.js';
import { SOFT_MAT, sparkle } from '../fx/particles.js';
import { AC, bell, cardBus, cel, fwInit, jingle, noise, noiseLong, ok, sfxBus } from '../audio/sound.js';
import { byDevice } from '../ui/device.js';
import { showBubble, toast } from '../ui/hud.js';
import { camHit } from '../player/navigation.js';
import { SHC } from '../player/controller.js';
import { clock } from '../characters/behaviour.js';
import { speakNPC } from '../audio/voice.js';
import { RIDE, SANTA, SPX, giftPreset } from './route.js';
import { RUNNER_TIPS, SLEIGH } from './sleigh.js';
import {
  RIBBONS,
  SLIP,
  SL_N,
  SNOW_MAT,
  SPS,
  SPS_MAT,
  dust,
  ribbonStep,
  slC,
  slG,
  slP,
  slW,
  spsSeed,
  spsUpdate,
  updateDust
} from './trails.js';
import { XR, _xu, updateXF, xLaunch, xf } from './fireworks.js';

/* ---------- the spectacle itself ---------- */
export const TOUR = {
  phase: 'idle',
  t: 0,
  gift: -1,
  preset: null,
  lock: false,
  cam: false,
  fx: false,
  tourT: 0,
  snowK: 0,
  snowWant: 0,
  lookYaw: 0,
  lookPitch: 0,
  lastDrag: -1e9,
  camYaw: 0,
  bank: 0,
  speedK: 0,
  fov: 55,
  shotN: 0,
  side: 1,
  nextShot: 0,
  shellI: 0,
  pos: new THREE.Vector3(),
  quat: new THREE.Quaternion(),
  fi: 0,
  blend: null,
  bellT: 0,
  wind: null,
  label: '',
  runs: 0,
  ground: null
};
const hopEl = $('#hopOn'),
  pillEl = $('#tourPill'),
  tourAtEl = $('#tourAt'),
  tourBarEl = $('#tourBar');
btn('#hopOn', () => tourBoard());
export const INV = {
  label: SANTA ? SANTA.label : 'Santa Claus · 圣诞老人',
  lang: 'en',
  g: 'm',
  age: 'old',
  voice: 'santa',
  bubT: 0,
  c: { x: 0, y: 0, z: 0, lift: 0, scale: 1.06, root: { visible: false }, talkT: 0, waveT: 0, happyT: 0, hopT: 0 }
};
export const _sq = new THREE.Quaternion(),
  _sv = new THREE.Vector3(),
  _sv2 = new THREE.Vector3(),
  _st = new THREE.Vector3(),
  _ss = new THREE.Vector3(),
  _sm4 = new THREE.Matrix4(),
  _se = new THREE.Euler(0, 0, 0, 'YXZ');
export function sleighPose(x, y, z, yaw, pitch, roll, scale) {
  const r = SLEIGH.root;
  r.position.set(x, y + 0.049 * clamp(1 - y / 2, 0, 1), z);
  r.rotation.set(-pitch, yaw, roll);
  r.scale.setScalar(Math.max(0.001, scale));
  TOUR.pos.set(x, y, z);
  r.updateMatrixWorld(true);
}
export function seatWorld() {
  SLEIGH.seat.updateMatrixWorld(true);
  SLEIGH.seat.matrixWorld.decompose(_sv, _sq, _ss);
  return _sv;
}
/* sounds of the spectacle */
export function summonSound() {
  if (!ok()) return;
  [1046.5, 1318.5, 1568, 2093, 2637, 3136].forEach((f, i) => cel(f, i * 0.07, 0.05, 1.4, cardBus));
  jingle(0.12, 0, cardBus);
  jingle(0.1, 0.3, cardBus, 0.25);
  jingle(0.1, -0.3, cardBus, 0.5);
}
export function hopSound() {
  if (!ok()) return;
  const t = AC.currentTime;
  bell(1568, t, 0.08);
  bell(2093, t + 0.08, 0.07);
  jingle(0.08, 0, sfxBus);
}
function windStart() {
  if (!ok() || TOUR.wind) return;
  fwInit();
  const s = AC.createBufferSource();
  s.buffer = noiseLong;
  s.loop = true;
  const f = AC.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 500;
  f.Q.value = 0.6;
  const g = AC.createGain();
  g.gain.value = 0;
  s.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  s.start();
  TOUR.wind = { s, f, g };
}
function windSet(k) {
  const w = TOUR.wind;
  if (!w || !AC) return;
  w.f.frequency.setTargetAtTime(380 + k * 1300, AC.currentTime, 0.2);
  w.g.gain.setTargetAtTime(0.03 + k * 0.16, AC.currentTime, 0.2);
}
function windStop() {
  const w = TOUR.wind;
  if (!w) return;
  TOUR.wind = null;
  try {
    w.g.gain.setTargetAtTime(0, AC.currentTime, 0.35);
    w.s.stop(AC.currentTime + 1.6);
  } catch (e) {}
}
/* touching a gift starts it all */
function spectacleStart(i) {
  if (TOUR.phase !== 'idle' || !live.started || P.house) return false;
  const ps = giftPreset(i);
  Object.assign(TOUR, {
    phase: 'arrive',
    t: 0,
    gift: i,
    preset: ps,
    lock: true,
    fx: true,
    tourT: -(SPX.arriveTime + SPX.autoBoardAfter + 0.55),
    snowWant: 1,
    nextShot: 0.15,
    shellI: 0,
    side: 1,
    runs: TOUR.runs + 1,
    lookYaw: 0,
    lookPitch: 0
  });
  P.vx = P.vz = 0;
  player.speed = 0;
  player.pose = null;
  keys.KeyW = keys.KeyS = keys.KeyA = keys.KeyD = false;
  joy.x = joy.y = 0;
  if (SANTA && !late.STORY.on) {
    SANTA.away = true;
    sparkle(SANTA.c.x, 1.6, SANTA.c.z, 26, [1, 0.85, 0.5]);
  }
  if (Math.hypot(player.x - SPX.pad.x, player.z - SPX.pad.z) > 12 || player.z < 0.6) {
    sparkle(player.x, 1, player.z, 40, [0.8, 0.92, 1]);
    player.place(2.28, 9.05, -0.84);
    P.base = P.baseShow = pavement(2.28, 9.05);
    P.heading = -0.84;
    CAM.look.set(player.x, 1.2, player.z);
    CAM.yaw = 1.22;
    CAM.pitch = 0.24;
    CAM.distCur = 8;
    CAM.tiltCur = 0;
    sparkle(player.x, 1, player.z, 38, [1, 0.72, 0.36]);
  }
  spsSeed(ps.snow);
  SPS.pts.visible = true;
  SLEIGH.root.visible = true;
  SLEIGH.setFade(1);
  for (const R of RIBBONS) {
    R.hist.length = 0;
    R.m.visible = false;
  }
  TOUR.panK = 0;
  TOUR.lastDrag = -1e9;
  startBlend(0.78);
  if (Math.hypot(TOUR.blend.p.x, TOUR.blend.p.z) > 35) TOUR.blend = null;
  summonSound();
  document.body.classList.add('flying');
  toast(
    `<span class="zh">${ps.zh} · 圣诞老人的雪橇来了！</span><span class="en">${ps.name} · Santa's sleigh is on its way!</span>`,
    2600
  );
  return true;
}
function tourBoard() {
  if (TOUR.phase !== 'wait' && TOUR.phase !== 'arrive') return;
  if (TOUR.phase === 'arrive') {
    TOUR.boardSoon = true;
    return;
  }
  TOUR.phase = 'board';
  TOUR.t = 0;
  TOUR.tourT = -0.55;
  hopEl.hidden = true;
  hopSound();
  TOUR.from = new THREE.Vector3(player.x, player.y, player.z);
  const i = CHARS.indexOf(player);
  if (i >= 0) CHARS.splice(i, 1);
  TOUR.cam = true;
  TOUR.camYaw = SPX.pad.heading;
  startBlend(1.0);
}
export function startBlend(dur) {
  TOUR.blend = { t: 0, dur, p: camera.position.clone(), q: camera.quaternion.clone() };
}
function tourLand() {
  TOUR.phase = 'disembark';
  TOUR.t = 0;
  windStop();
  const ld = SPX.land,
    side = new THREE.Vector3(Math.cos(ld.heading), 0, -Math.sin(ld.heading)); // the sleigh's left side
  const p = { x: ld.x + side.x * 2.3, z: ld.z + side.z * 2.3 + 0.6 };
  resolve(p, 0.4);
  TOUR.to = new THREE.Vector3(p.x, 0, p.z);
  TOUR.from = seatWorld().clone();
  if (ok()) {
    const t = AC.currentTime;
    noise(t, 0.25, 0.08, 500);
    jingle(0.12, 0, sfxBus);
  }
}
function tourFinish() {
  TOUR.lock = false;
  TOUR.cam = false;
  player.x = TOUR.to.x;
  player.z = TOUR.to.z;
  player.y = 0;
  player.pose = null;
  P.vx = P.vz = P.vy = 0;
  player.root.rotation.set(0, SPX.land.heading, 0);
  player.root.visible = CAM.fpK < 0.55;
  live.jumpReq = live.talkReq = live.waveReq = false;
  camera.near = CAM.fpK > 0.5 ? 0.12 : 0.5;
  P.heading = SPX.land.heading;
  player.yaw = P.heading;
  if (CHARS.indexOf(player) < 0) CHARS.push(player);
  CAM.yaw = live.FP ? P.heading + Math.PI : angWrap(P.heading + Math.PI + 0.55);
  CAM.pitch = Math.max(CAM.pitch, 0.3);
  CAM.pitchCur = CAM.pitch;
  CAM.look.set(player.x, 1.2, player.z);
  CAM.distCur = 7;
  CAM.lastDrag = -1e9;
  live.fovK = -2;
  SHC.step = 8;
  SHC.x = 1e9;
  scene.fog.density = TCFG.fogDensity;
  startBlend(0.9);
  document.body.classList.remove('flying');
  pillEl.hidden = true;
  INV.bubT = 0;
  showBubble(INV, SPX.farewell);
  speakNPC(INV, SPX.farewell);
}
export function spxShadow() {
  return SLEIGH.root.visible && TOUR.pos.y < 3 && TOUR.ground
    ? [[TOUR.pos.x, TOUR.pos.z, 2.6 * TOUR.ground, 4.6 * TOUR.ground]]
    : [];
}

export function spxUpdate(dt, t) {
  updateXF(dt, t);
  if (!late.STORY.on && !late.CO.length) updateDust(dt);
  /* snow: blend the normal snow into the gift's special snow and back */
  TOUR.snowK = damp(TOUR.snowK, TOUR.snowWant, TOUR.snowWant > TOUR.snowK ? 2.2 : 1.6, dt);
  if (Math.abs(TOUR.snowK - TOUR.snowWant) < 0.003) TOUR.snowK = TOUR.snowWant;
  SNOW_MAT.uniforms.uFade.value = 1 - TOUR.snowK;
  SPS_MAT.uniforms.uFade.value = TOUR.snowK;
  if (TOUR.snowK <= 0.001 && TOUR.snowWant === 0) SPS.pts.visible = false;
  spsUpdate(dt, t);
  if (TOUR.phase === 'idle') {
    INVsync();
    return;
  }
  TOUR.t += dt;
  TOUR.tourT += dt;
  const C = SPX,
    ps = TOUR.preset;
  /* fireworks schedule */
  if (TOUR.fx) {
    TOUR.nextShot -= dt;
    if (TOUR.nextShot <= 0) {
      TOUR.nextShot = ps.fireworks.every * R(0.85, 1.15);
      spxShoot();
    }
    if (TOUR.tourT > TOUR_DURATION - 2.6) TOUR.fx = false;
  }
  if (TOUR.tourT > TOUR_DURATION - 2.2) TOUR.snowWant = 0;
  const pad = C.pad,
    ph = TOUR.phase;
  let ground = 0;
  if (ph === 'arrive') {
    const u = clamp(TOUR.t / C.arriveTime, 0, 1),
      e = 1 - Math.pow(1 - u, 3),
      hx = Math.sin(pad.heading),
      hz = Math.cos(pad.heading);
    /* a swoop down from the sky behind the pad, landing nose-first */
    const q0 = { x: pad.x + 6, y: 22, z: pad.z + 1 },
      q1 = { x: pad.x + 1, y: 7, z: pad.z - 0.8 },
      a = (1 - e) * (1 - e),
      b = 2 * (1 - e) * e,
      c = e * e;
    const x = q0.x * a + q1.x * b + pad.x * c,
      y = q0.y * a + q1.y * b + 0 * c,
      z = q0.z * a + q1.z * b + pad.z * c;
    const dy = (q1.y - q0.y) * 2 * (1 - e) + (0 - q1.y) * 2 * e,
      dh =
        Math.hypot(
          (q1.x - q0.x) * 2 * (1 - e) + (pad.x - q1.x) * 2 * e,
          (q1.z - q0.z) * 2 * (1 - e) + (pad.z - q1.z) * 2 * e
        ) || 1;
    sleighPose(x, y, z, pad.heading, Math.max(-0.33, Math.atan2(dy, dh)) * clamp(y / 8, 0, 1), 0, 0.25 + 0.75 * e);
    gallop(dt, 9);
    ground = u > 0.9 ? 1 : 0;
    emitDust(dt, 1);
    if (rand() < 0.6) sparkle(x + R(-1, 1), y + 1, z + R(-1, 1), 2, [1, 0.9, 0.6]);
    if (u >= 1) {
      TOUR.phase = 'wait';
      TOUR.t = 0;
      if (ok()) jingle(0.14, 0, sfxBus);
      INV.bubT = 0;
      showBubble(INV, C.invite);
      speakNPC(INV, C.invite);
      hopEl.hidden = false;
      SLEIGH.drv.waveT = 1.6;
      if (TOUR.boardSoon) {
        TOUR.boardSoon = false;
        tourBoard();
      }
    }
  } else if (ph === 'wait') {
    sleighPose(pad.x, 0, pad.z, pad.heading, 0, 0, 1);
    gallop(dt, 0);
    ground = 1;
    if (TOUR.t >= C.autoBoardAfter) tourBoard();
  } else if (ph === 'board') {
    sleighPose(pad.x, 0, pad.z, pad.heading, 0, 0, 1);
    gallop(dt, 0);
    ground = 1;
    const u = clamp(TOUR.t / 0.55, 0, 1),
      s = seatWorld();
    player.root.position.set(
      lerp(TOUR.from.x, s.x, u),
      lerp(TOUR.from.y, s.y, u) + Math.sin(u * Math.PI) * 1.3,
      lerp(TOUR.from.z, s.z, u)
    );
    player.root.quaternion.slerp(_sq, u);
    player.pose = 'sit';
    if (u >= 1) {
      TOUR.phase = 'fly';
      TOUR.t = 0;
      TOUR.tourT = 0;
      windStart();
      pillEl.hidden = false;
      toast(
        `<span class="zh">${byDevice({ keys: '拖动鼠标或用方向键', touch: '拖动屏幕', pad: '用右摇杆' })}，自由环顾小镇和烟花</span><span class="en">${byDevice({ keys: 'Drag or use the arrow keys', touch: 'Drag', pad: 'Use the right stick' })} to look around at the town and the fireworks</span>`,
        3400
      );
    }
  } else if (ph === 'fly') {
    const fi = RIDE.idx(TOUR.tourT);
    TOUR.fi = fi;
    RIDE.pos(fi, _sv2);
    RIDE.tan(fi, _st);
    const yaw = Math.atan2(_st.x, _st.z),
      hz = Math.hypot(_st.x, _st.z);
    let pitch = Math.atan2(_st.y, hz) * clamp(_sv2.y / 2.5, 0, 1);
    const v = RIDE.speed(fi),
      i = Math.round(fi),
      dpsi = angWrap(RIDE.heading(i + 10) - RIDE.heading(i - 10)) / (20 * RIDE.ds);
    const bankW = clamp((-dpsi * v * v) / 12, -C.bankMax, C.bankMax) * clamp(_sv2.y / 6, 0, 1);
    TOUR.bank = damp(TOUR.bank, bankW, 3, dt);
    sleighPose(_sv2.x, _sv2.y, _sv2.z, yaw, Math.max(pitch, -Math.asin(clamp((_sv2.y - 0.1) / 9, 0, 1))), TOUR.bank, 1);
    gallop(dt, v > 4 ? 11 : 6);
    ground = _sv2.y < 0.5 ? 1 : 0;
    TOUR.speedK = damp(TOUR.speedK, clamp((v - RIDE.vAvg * 0.8) / (RIDE.vAvg * 0.55), 0, 1), 2.5, dt);
    windSet(clamp(v / (RIDE.vAvg * 1.4), 0, 1));
    emitDust(dt, clamp(v / 20, 0.3, 1.6));
    TOUR.bellT -= dt;
    if (TOUR.bellT <= 0) {
      TOUR.bellT = R(0.16, 0.3);
      if (ok()) jingle(R(0.04, 0.07), R(-0.3, 0.3), sfxBus);
    }
    const k = RIDE.near[clamp(i, 0, RIDE.N)],
      r = k >= 0 ? SPX.route[k] : null,
      lbl =
        TOUR.tourT < 3.5
          ? '起飞 · Taking off'
          : TOUR.tourT > TOUR_DURATION - 3.5
            ? '降落 · Coming in to land'
            : r
              ? `${r.zh} · ${r.at}`
              : '飞越小镇 · Over the town';
    if (lbl !== TOUR.label) {
      TOUR.label = lbl;
      tourAtEl.textContent = lbl || ' ';
    }
    tourBarEl.style.transform = `scaleX(${(1 - TOUR.tourT / TOUR_DURATION).toFixed(3)})`;
    if (TOUR.tourT >= TOUR_DURATION) tourLand();
  } else if (ph === 'disembark') {
    const ld = C.land;
    sleighPose(ld.x, 0, ld.z, ld.heading, 0, 0, 1);
    gallop(dt, 0);
    ground = 1;
    const u = clamp(TOUR.t / 0.6, 0, 1);
    player.root.position.set(
      lerp(TOUR.from.x, TOUR.to.x, u),
      lerp(TOUR.from.y, 0, u) + Math.sin(u * Math.PI) * 1.2,
      lerp(TOUR.from.z, TOUR.to.z, u)
    );
    player.pose = u < 1 ? 'sit' : null;
    if (u >= 1) {
      TOUR.phase = 'linger';
      TOUR.t = 0;
      tourFinish();
    }
  } else if (ph === 'linger') {
    const ld = C.land;
    sleighPose(ld.x, 0, ld.z, ld.heading, 0, 0, 1);
    gallop(dt, 0);
    ground = 1;
    if (TOUR.t > 1.6) {
      TOUR.phase = 'fade';
      TOUR.t = 0;
      if (ok()) summonSound();
    }
  } else if (ph === 'fade') {
    const ld = C.land,
      u = clamp(TOUR.t / 1.1, 0, 1),
      e = u * u;
    sleighPose(ld.x, e * 3, ld.z, ld.heading, 0, 0, 1 - e * 0.85);
    SLEIGH.setFade(1 - u);
    ground = 1 - u;
    gallop(dt, 8);
    for (let k = 0; k < 4; k++)
      sparkle(
        ld.x + R(-1.2, 1.2),
        R(0.5, 2.2) + e * 3,
        ld.z + R(-6, 2),
        1,
        rand() < 0.5 ? [1, 0.85, 0.45] : [1, 0.95, 0.85]
      );
    if (u >= 1) {
      TOUR.phase = 'idle';
      SLEIGH.root.visible = false;
      SLEIGH.setFade(1);
      for (const R of RIBBONS) {
        R.m.visible = false;
        R.hist.length = 0;
      }
      if (SANTA && !late.STORY.on) {
        SANTA.away = false;
        sparkle(SANTA.c.x, 1.6, SANTA.c.z, 26, [1, 0.85, 0.5]);
        SANTA.c.waveT = 1.6;
        SANTA.c.happyT = 2;
      }
    }
  }
  TOUR.ground = ground;
  /* Santa in the sleigh: wave, talk, follow the bubble */
  const dv = SLEIGH.drv;
  dv.talkT = Math.max(dv.talkT, INV.c.talkT);
  INV.c.talkT = Math.max(0, INV.c.talkT - dt);
  dv.update(dt, Math.hypot(TOUR.pos.x - camera.position.x, TOUR.pos.z - camera.position.z));
  INVsync();
  /* her on the seat */
  if (TOUR.phase === 'fly') {
    const s = seatWorld();
    player.root.position.copy(s);
    player.root.quaternion.copy(_sq);
    player.pose = 'sit';
    player.x = TOUR.pos.x;
    player.z = TOUR.pos.z;
    player.yaw = SLEIGH.root.rotation.y;
  }
  /* reins */
  reinsUpdate();
  /* ribbons of light behind the runners while flying */
  const flying = ph === 'fly' && TOUR.pos.y > 0.4;
  const col = ps.fireworks.colors[0];
  for (let k = 0; k < 2; k++) {
    const R = RIBBONS[k];
    _sv.copy(RUNNER_TIPS[k]).applyMatrix4(SLEIGH.root.matrixWorld);
    _ss.set(1, 0, 0).applyQuaternion(SLEIGH.root.quaternion);
    if (flying || R.m.visible) {
      R.m.visible = true;
      ribbonStep(R, _sv, _ss, 0.55, flying ? 1 : Math.max(0, 1 - TOUR.t * 1.5), k ? ps.fireworks.colors[1] : col);
      if (!flying && TOUR.t > 0.8 && ph !== 'fly') R.m.visible = false;
    }
  }
}
function INVsync() {
  const ic = INV.c;
  if (SLEIGH.root.visible && TOUR.phase !== 'idle') {
    SLEIGH.drv.root.updateMatrixWorld(true);
    _sv.setFromMatrixPosition(SLEIGH.drv.root.matrixWorld);
    ic.x = _sv.x;
    ic.y = _sv.y - 0.15;
    ic.z = _sv.z;
    ic.scale = 1.06;
    ic.root.visible = true;
  } else if (SANTA) {
    ic.x = SANTA.c.x;
    ic.y = SANTA.c.y;
    ic.z = SANTA.c.z;
    ic.scale = SANTA.c.scale;
    ic.root.visible = SANTA.c.root.visible;
  }
}
export function gallop(dt, rate) {
  for (const d of SLEIGH.team) {
    d.ph += dt * (rate || 1.6);
    const g = rate > 0;
    for (const L of d.legs) {
      const s = Math.sin(d.ph + L.ph);
      L.hip.rotation.x = g ? s * 0.85 : Math.sin(d.ph * 0.5 + L.ph) * 0.04;
      L.knee.rotation.x = g ? -Math.max(0, Math.sin(d.ph + L.ph + 1.2)) * 1.1 : 0;
    }
    d.bod.position.y = g ? Math.abs(Math.sin(d.ph)) * 0.12 : Math.sin(d.ph * 0.7) * 0.015;
    d.bod.rotation.x = g ? Math.sin(d.ph * 2) * 0.06 : 0;
    d.head.rotation.x = g ? Math.sin(d.ph * 2 + 0.6) * 0.12 : Math.sin(d.ph * 0.4) * 0.05;
    if (d.glow)
      d.glow.material.opacity = SLEIGH.root.visible ? (0.75 + 0.25 * Math.sin(clock.t * 4)) * SLEIGH.fadeK : 0;
  }
}
export function reinsUpdate() {
  const rp = SLEIGH.rp,
    team = SLEIGH.team;
  let j = 0;
  for (let k = 0; k < team.length; k++) {
    const d = team[k],
      s = 0.95,
      cy = (1.27 + d.bod.position.y) * s,
      cz = d.z + 0.42 * s;
    const hx = k % 2 ? 0.22 : -0.22;
    rp.set([hx, 1.66, 0.78, d.x, cy, cz], j);
    j += 6;
    const fx = k === 4 ? 0 : d.x,
      fz = k < 2 ? 1.75 : team[k - 2].z + 0.25;
    rp.set([k < 2 ? d.x * 0.7 : fx, k < 2 ? 0.72 : 0.95, fz, d.x, cy - 0.1, cz - 0.3], j);
    j += 6;
  }
  SLEIGH.reins.geometry.attributes.position.needsUpdate = true;
}
export function emitDust(dt, k) {
  if (!SLEIGH.root.visible) return;
  const n = Math.min(6, Math.floor(dt * 60 * k + rand()));
  const cols = TOUR.preset ? TOUR.preset.fireworks.colors : [[1, 0.85, 0.5]];
  for (let m = 0; m < n; m++) {
    const tip = RUNNER_TIPS[m % 2];
    _sv.copy(tip).applyMatrix4(SLEIGH.root.matrixWorld);
    dust(
      _sv.x,
      _sv.y,
      _sv.z,
      R(-0.6, 0.6),
      R(-0.3, 0.5),
      R(-0.6, 0.6),
      R(0.9, 1.6),
      R(0.14, 0.32),
      rand() < 0.5 ? [1, 0.88, 0.55] : pick(cols)
    );
  }
  if (rand() < 0.5 * k) {
    const d = SLEIGH.team[RI(0, 4)];
    _sv.set(d.x, 0.2, d.z).applyMatrix4(SLEIGH.root.matrixWorld);
    dust(_sv.x, _sv.y, _sv.z, R(-0.3, 0.3), R(-0.2, 0.3), R(-0.3, 0.3), R(0.6, 1.0), R(0.12, 0.22), [1, 0.95, 0.8]);
  }
}
/* a burst point is safe when the sleigh stays at least SAFE m from it for the whole burst */
function spxSafe(x, y, z, tb) {
  if (Math.hypot(Math.abs(x) - 7.5, z - dom.position.z - 22.3) < 17) return false;
  const S = SPX.burstSafe || 30;
  for (let d = -0.4; d <= 2.6; d += 0.1) {
    const tt = tb + d;
    let px, py, pz;
    if (tt <= 0) {
      px = SPX.pad.x;
      py = 0;
      pz = SPX.pad.z;
    } else if (tt >= TOUR_DURATION) {
      px = SPX.land.x;
      py = 0;
      pz = SPX.land.z;
    } else {
      RIDE.pos(RIDE.idx(tt), _xu);
      px = _xu.x;
      py = _xu.y;
      pz = _xu.z;
    }
    if (Math.hypot(x - px, y - py, z - pz) < S) return false;
  }
  return true;
}
/* where the next shell goes: ahead of the sleigh, alternately left and right, at its height */
export function spxShoot() {
  const ps = TOUR.preset,
    pal = ps.fireworks.colors,
    list = ps.fireworks.shells,
    shell = list[TOUR.shellI++ % list.length];
  const fuse = R(2.2, 2.6),
    lead = fuse + R(0.8, 1.5);
  let tx, ty, tz, sx, sz;
  if (TOUR.phase === 'fly' || TOUR.tourT + lead > 0.8) {
    const tt = TOUR.tourT + lead;
    if (tt > TOUR_DURATION - 2.0) return;
    const fi = RIDE.idx(tt);
    RIDE.pos(fi, _sv);
    RIDE.tan(fi, _st);
    _ss.set(_st.z, 0, -_st.x).normalize();
    const side = (TOUR.side = -TOUR.side),
      off = R(32, 44);
    if (_sv.y < 14) return; // never over the plaza on take-off and landing
    tx = _sv.x + _ss.x * side * off + _st.x * R(-8, 8);
    tz = _sv.z + _ss.z * side * off + _st.z * R(-8, 8);
    ty = CRUISE_ALTITUDE;
    if (shell === 'comets') {
      spxComets(_sv, _st, _ss, pal, TOUR.tourT + 2.5);
      return;
    }
  } else {
    const a = rand() * TAU,
      r = R(48, 72);
    tx = SPX.pad.x + Math.cos(a) * r;
    tz = SPX.pad.z + 40 + Math.sin(a) * r * 0.8;
    ty = CRUISE_ALTITUDE;
    if (shell === 'comets') {
      _sv.set(SPX.pad.x, CRUISE_ALTITUDE, SPX.pad.z + 50);
      _st.set(0, 0, 1);
      _ss.set(1, 0, 0);
      spxComets(_sv, _st, _ss, pal, TOUR.tourT + 2.5);
      return;
    }
  }
  for (let k = 0; k < 4 && !spxSafe(tx, ty, tz, TOUR.tourT + fuse); k++) {
    tx += (tx - TOUR.pos.x) * 0.5;
    tz += (tz - TOUR.pos.z) * 0.5;
  } // push it further out
  if (!spxSafe(tx, ty, tz, TOUR.tourT + fuse)) return;
  xLaunch(tx, ty, tz, shell === 'comets' ? 'cometHead' : shell, pal, { fuse });
}
/* a synchronized comet barrage: a fan of five comets from each side at the same moment */
function spxComets(p, tn, sd, pal, tb) {
  for (const side of [-1, 1]) {
    const lx = p.x + sd.x * side * 62,
      lz = p.z + sd.z * side * 62;
    for (let k = 0; k < 5; k++) {
      const tx = p.x + sd.x * side * R(34, 42) + tn.x * (k - 2) * 11,
        tz = p.z + sd.z * side * R(34, 42) + tn.z * (k - 2) * 11,
        ty = CRUISE_ALTITUDE;
      if (!spxSafe(tx, ty, tz, tb)) continue;
      xLaunch(tx, ty, tz, 'cometHead', pal, {
        fuse: 2.5,
        sx: lx + tn.x * (k - 2) * 3,
        sz: lz + tn.z * (k - 2) * 3,
        comet: true,
        g: 7
      });
    }
  }
}
/* the camera while aboard: a chase view behind the sleigh, or her own eyes on the seat (V / 👁 switches) */
const _cq = new THREE.Quaternion(),
  _cp = new THREE.Vector3(),
  _cl = new THREE.Vector3(),
  _cf = new THREE.Vector3();
export function spxCamera(dt) {
  if (TOUR.phase === 'arrive' || TOUR.phase === 'wait') {
    const w = innerWidth < innerHeight;
    camera.position.set(w ? 14.1 : 11, 4.32, w ? 18.25 : 18.76);
    camera.lookAt(0.15, 1.51 + (TOUR.phase === 'arrive' ? 1.4 * (1 - TOUR.t / SPX.arriveTime) : 0), 11.8);
    player.root.visible = true;
    applyProj(0);
    return true;
  }
  if (!TOUR.cam) return false;
  const C = SPX;
  if (keys.ArrowLeft || keys.KeyA) ((TOUR.lookYaw += dt * 1.4), (TOUR.lastDrag = performance.now()));
  if (keys.ArrowRight || keys.KeyD) ((TOUR.lookYaw -= dt * 1.4), (TOUR.lastDrag = performance.now()));
  if (keys.ArrowUp || keys.KeyW || keys.KeyR)
    ((TOUR.lookPitch = clamp(TOUR.lookPitch - dt * 1.1, -1.2, 1.15)), (TOUR.lastDrag = performance.now()));
  if (keys.ArrowDown || keys.KeyS || keys.KeyF)
    ((TOUR.lookPitch = clamp(TOUR.lookPitch + dt * 1.1, -1.2, 1.15)), (TOUR.lastDrag = performance.now()));
  if (performance.now() - TOUR.lastDrag > 4500) {
    TOUR.lookYaw = damp(TOUR.lookYaw, 0, 0.6, dt);
    TOUR.lookPitch = damp(TOUR.lookPitch, 0, 0.6, dt);
  }
  const r = SLEIGH.root,
    yaw = r.rotation.y;
  TOUR.camYaw = dampAng(TOUR.camYaw, yaw, 3.2, dt);
  const fpK = (CAM.fpK = clamp(CAM.fpK + ((live.FP ? 1 : -1) * dt) / 0.45, 0, 1));
  player.root.visible = fpK < 0.55;
  /* third person: behind and above, orbiting with the look offsets */
  // On the tower pass keep the cathedral beside the team, leaving the centre
  // free for the sleigh. Dragging cancels the look-ahead.
  const viewFree = !TOUR.lastDrag || performance.now() - TOUR.lastDrag > 3500;
  const ease = A.utils.smooth;
  const tt = TOUR.tourT;
  const sight = ease(12.15, 15, tt) * (1 - ease(17.25, 18.32, tt));
  TOUR.panK = damp(TOUR.panK || 0, viewFree ? sight : 0, 5, dt);
  const spireHeading = Math.atan2(-TOUR.pos.x, dom.position.z + 22.3 - TOUR.pos.z);
  const Pan = clamp(angWrap(spireHeading - TOUR.camYaw), -1.25, 1.25);
  const cy = TOUR.camYaw + TOUR.lookYaw + Pan * TOUR.panK;
  const dive = ease(18.45, 19.85, tt) * (1 - ease(20.85, 21.8, tt));
  const cpit = C.chase.pitch + TOUR.lookPitch + dive * 0.24 + TOUR.panK * 0.11;
  const dist = C.chase.dist * CAM.zoom * (TOUR.pos.y < 4 ? 0.65 : 1);

  _cf.set(-Math.sin(cy) * Math.cos(cpit), Math.sin(cpit), -Math.cos(cy) * Math.cos(cpit));
  _cl.set(TOUR.pos.x + Math.sin(yaw) * 2.5, TOUR.pos.y + 1.6, TOUR.pos.z + Math.cos(yaw) * 2.5);
  let d = dist;
  if (TOUR.pos.y < 68) {
    for (let s = 1.5; s < dist; s += 0.5) {
      const x = _cl.x + _cf.x * s,
        y = _cl.y + _cf.y * s + (C.chase.height * s) / dist,
        z = _cl.z + _cf.z * s;
      if (camHit(x, y, z) || y < 0.5) {
        d = Math.max(2, s - 0.6);
        break;
      }
    }
  }
  _cp.set(_cl.x + _cf.x * d, _cl.y + _cf.y * d + (C.chase.height * d) / dist, _cl.z + _cf.z * d);
  /* first person: her eyes, turning with the sleigh plus the look offsets */
  const s = seatWorld(),
    eye = _sv2.set(0, 1.42, 0.12).applyQuaternion(_sq).add(s);
  camera.position.lerpVectors(_cp, eye, fpK * fpK * (3 - 2 * fpK));
  _se.set(-(0.12 + TOUR.lookPitch) * 0.9, TOUR.lookYaw, 0);
  _cq.setFromEuler(_se);
  const fpQ = _sq.clone().multiply(_cq),
    fwd = _cf.set(0, 0, 1).applyQuaternion(fpQ);
  _st.copy(eye).add(fwd.multiplyScalar(5));
  _cl.lerp(_st, fpK * fpK * (3 - 2 * fpK));
  camera.lookAt(_cl);
  camera.rotateZ(-TOUR.bank * (0.45 + 0.25 * fpK)); // the horizon tilts with the sleigh
  /* the view widens in the fastest swoops */
  const base = innerWidth < innerHeight ? 68 : IS_SMALL ? 62 : 55,
    fpb = innerWidth < innerHeight ? 80 : 72,
    b = lerp(base, fpb, fpK * fpK * (3 - 2 * fpK));
  const f = b + (C.fov.to - C.fov.from) * TOUR.speedK * (TOUR.phase === 'fly' ? 1 : 0);
  if (Math.abs(f - camera.fov) > 0.05) {
    camera.fov = f;
    camera.near = fpK > 0.5 ? 0.12 : 0.5;
    camera.updateProjectionMatrix();
    const sc = (innerHeight * PR) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    GLOW_MAT.uniforms.uScale.value = sc;
    SOFT_MAT.uniforms.uScale.value = sc;
  }
  live.fovK = -2;
  scene.fog.density = damp(
    scene.fog.density,
    TCFG.fogDensity * (TOUR.phase === 'fly' ? C.fogDuringFlight : 1),
    1.5,
    dt
  );
  SHC.step = TOUR.phase === 'fly' ? 48 : 8;
  sky.position.copy(camera.position);
  slipUpdate(dt);
  return true;
}
/* blend the camera from where it was, after boarding and after landing */
const _bq = new THREE.Quaternion();
export function spxBlend(dt) {
  const B = TOUR.blend;
  if (!B) return;
  B.t += dt;
  const u = clamp(B.t / B.dur, 0, 1),
    e = u * u * (3 - 2 * u);
  camera.position.lerpVectors(B.p, camera.position, e);
  _bq.copy(camera.quaternion);
  camera.quaternion.copy(B.q).slerp(_bq, e);
  sky.position.copy(camera.position);
  if (u >= 1) TOUR.blend = null;
}
function slipUpdate(dt) {
  const fly = TOUR.phase === 'fly',
    v = fly ? RIDE.speed(TOUR.fi) : 0,
    k = clamp((v - 12) / 40, 0, 1) * (TOUR.pos.y > 3 ? 1 : 0);
  SLIP.visible = k > 0.01;
  if (!SLIP.visible) return;
  RIDE.tan(TOUR.fi, _st);
  const cp = camera.position;
  for (let i = 0; i < SL_N; i++) {
    const w = slW[i];
    _sv.subVectors(w, cp);
    const along = _sv.dot(_st);
    if (along < -4 || _sv.lengthSq() > 900) {
      _sv.set(R(-1, 1), R(-1, 1), R(-1, 1));
      _sv.addScaledVector(_st, -_sv.dot(_st));
      if (_sv.lengthSq() < 1e-4) _sv.set(1, 0, 0);
      _sv.normalize().multiplyScalar(R(2.6, 9));
      w.copy(cp).add(_sv).addScaledVector(_st, R(6, 26));
    }
    const len = 0.6 + v * 0.05,
      j = i * 6;
    slP[j] = w.x;
    slP[j + 1] = w.y;
    slP[j + 2] = w.z;
    slP[j + 3] = w.x - _st.x * len;
    slP[j + 4] = w.y - _st.y * len;
    slP[j + 5] = w.z - _st.z * len;
    const a = k * 0.45 * clamp(1 - _sv.subVectors(w, cp).length() / 30, 0, 1);
    slC[j] = slC[j + 1] = slC[j + 2] = a;
    slC[j + 3] = slC[j + 4] = slC[j + 5] = 0;
  }
  slG.attributes.position.needsUpdate = true;
  slG.attributes.color.needsUpdate = true;
}

/* reached from modules that load before this one */
provide({
  TOUR,
  spectacleStart,
  tourBoard
});
