import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $, clamp } from '../core/kit.js';
import { camera, canvas } from '../engine/renderer.js';
import { GIFTS } from '../world/gifts.js';
import { Char } from '../characters/character.js';

/* ---------- the player ---------- */
export const player = new Char({
  coat: 0xf6eee0,
  skin: 0xffe2cc,
  hair: 0x2e211c,
  hairStyle: 'buns',
  hat: 'beanie',
  hatCol: 0xfaf8f4,
  hatCol2: 0xd23a3a,
  scarf: 0xd23a3a,
  scarf2: 0xf4f2f0,
  boots: 0x7a4a2e,
  mitt: 0xd23a3a,
  fluff: true,
  button: 0xd23a3a,
  trim: 0xf4dada,
  eyeCol: 0x5a3a24,
  pants: 0x3a3046,
  coatStyle: 'duffle',
  scale: 1
});
player.place(0, 117, Math.PI);
export const P = { vx: 0, vz: 0, vy: 0, heading: Math.PI, house: null, onIce: false, steps: 0, lastSign: 0 };
live.cinT = 0;
live.wishes = 0;
live.started = false;
live.finaleDone = false;
live.jumpReq = false;
live.talkReq = false;
live.waveReq = false;

/* ---------- input ---------- */
export const keys = {};
addEventListener('keydown', e => {
  if (!live.started) return;
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space' && !e.repeat) live.jumpReq = true;
  if (e.code === 'KeyE' && !e.repeat) live.talkReq = true;
  if (e.code === 'KeyQ' && !e.repeat) live.waveReq = true;
  if (e.code === 'KeyM' && !e.repeat) late.toggleMute();
  if (e.code === 'KeyH' && !e.repeat) late.toggleHelp();
  if (e.code === 'KeyV' && !e.repeat) late.toggleView();
});
addEventListener('keyup', e => {
  keys[e.code] = false;
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});
/* pitch: above 0.04 the camera orbits higher; below it the camera stays low and tilts up (down to -0.75) to see the spires */
export const CAM = {
  yaw: 0,
  pitch: 0.33,
  zoom: 1,
  lastDrag: -1e9,
  pitchCur: 0.33,
  distCur: 9.5,
  look: new THREE.Vector3(0, 1.3, 117),
  fpPitch: 0.06,
  fpK: 0,
  push: 0,
  tiltCur: 0
};
export const PITCH_MIN = -0.75,
  PITCH_MAX = 1.25,
  FP_UP = -1.45,
  FP_DOWN = 1.2;
live.FP = false;
export const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 },
  camPtr = new Map();
let pinchD = 0;
export const joyEl = $('#joy'),
  knobEl = $('#knob');
const taps = new Map();
canvas.addEventListener('pointerdown', e => {
  if (!live.started || !late.navMenu.hidden) return;
  if (!late.bgmEl.hidden) late.toggleBgm(false);
  taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
  if (taps.size > 1) for (const tp of taps.values()) tp.dragged = true;
  if (
    !late.TOUR.lock &&
    e.pointerType !== 'mouse' &&
    joy.id === null &&
    e.clientX < innerWidth * 0.45 &&
    e.clientY > innerHeight * 0.2
  ) {
    joy.id = e.pointerId;
    joy.ox = e.clientX;
    joy.oy = e.clientY;
    joy.x = joy.y = 0;
    joyEl.style.left = e.clientX + 'px';
    joyEl.style.top = e.clientY + 'px';
    joyEl.classList.add('on');
    knobEl.style.transform = 'translate(-50%,-50%)';
  } else {
    camPtr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (camPtr.size === 2) {
      const [a, b] = [...camPtr.values()];
      pinchD = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (_) {}
});
canvas.addEventListener('pointermove', e => {
  const tp = taps.get(e.pointerId);
  if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > 6) tp.dragged = true;
  if (e.pointerId === joy.id) {
    let dx = e.clientX - joy.ox,
      dy = e.clientY - joy.oy;
    const R0 = 58,
      l = Math.hypot(dx, dy);
    if (l > R0) {
      dx *= R0 / l;
      dy *= R0 / l;
    }
    joy.x = dx / R0;
    joy.y = dy / R0;
    if (l > R0 / 2) document.body.classList.add('walked'); // the hint has done its work
    knobEl.style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
    return;
  }
  const p = camPtr.get(e.pointerId);
  if (!p) return;
  if (camPtr.size === 1) {
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    const k = e.pointerType === 'mouse' ? 0.0055 : 0.0075;
    if (late.TOUR.cam) {
      late.TOUR.lookYaw -= dx * k * 0.9;
      late.TOUR.lookPitch = clamp(late.TOUR.lookPitch + dy * k * 0.7, -1.2, 1.15);
      late.TOUR.lastDrag = performance.now();
    } else {
      CAM.yaw -= dx * k * (live.FP ? 0.8 : 1);
      if (live.FP) CAM.fpPitch = clamp(CAM.fpPitch + dy * k * 0.65, FP_UP, FP_DOWN);
      else CAM.pitch = clamp(CAM.pitch + dy * k * 0.8, PITCH_MIN, PITCH_MAX);
      CAM.lastDrag = performance.now();
    }
  }
  p.x = e.clientX;
  p.y = e.clientY;
  if (camPtr.size === 2) {
    const [a, b] = [...camPtr.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchD > 0) zoomBy(pinchD / d, (d - pinchD) * 2.2);
    pinchD = d;
  }
});
/* zooming all the way in steps into first person; zooming out steps back */
export function zoomBy(f, push) {
  if (live.FP) {
    if (f > 1.04) {
      CAM.push = 0;
      late.toggleView(false);
    }
    return;
  }
  if (f < 1 && CAM.zoom <= 0.56) {
    CAM.push += push;
    if (CAM.push > 240) {
      CAM.push = 0;
      late.toggleView(true);
    }
    return;
  }
  if (f > 1) CAM.push = 0;
  CAM.zoom = clamp(CAM.zoom * f, 0.55, 1.8);
}
const endPtr = e => {
  const wasJoy = e.pointerId === joy.id;
  if (wasJoy) {
    joy.id = null;
    joy.x = joy.y = 0;
    joyEl.classList.remove('on');
  }
  const tp = taps.get(e.pointerId);
  taps.delete(e.pointerId);
  /* a short, still tap is a tap (gifts, or a spell with the wand); the walking side also accepts a tap if the joystick did not move */
  if (
    e.type === 'pointerup' &&
    tp &&
    !tp.dragged &&
    ((camPtr.has(e.pointerId) && camPtr.size === 1) || wasJoy) &&
    performance.now() - tp.t < 420 &&
    Math.hypot(e.clientX - tp.x, e.clientY - tp.y) < 10
  )
    tapAt(e.clientX, e.clientY);
  camPtr.delete(e.pointerId);
  pinchD = 0;
};
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    if (!live.started) return;
    zoomBy(Math.exp(e.deltaY * 0.0012), -e.deltaY);
  },
  { passive: false }
);
/* tap or click a gift under the tree to open it */
const _ray = new THREE.Raycaster(),
  _rv = new THREE.Vector2();
export function tapAt(x, y) {
  if (late.TOUR.lock) return false;
  _rv.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  _ray.setFromCamera(_rv, camera);
  if (late.wandOn() && late.wandPick(x, y) && late.wandTap(x, y)) return true;
  const hits = _ray.intersectObjects(
    GIFTS.map(g => g.hit),
    false
  );
  if (!hits.length) return late.wandTap(x, y);
  const i = hits[0].object.userData.i,
    g = GIFTS[i];
  if (P.active || Math.hypot(player.x - g.x, player.z - g.z) > 11) {
    late.toast(
      `<span class="zh">走近一点，再打开礼物</span><span class="en">Walk a little closer to open the gift</span>`,
      1800
    );
    return true;
  }
  late.openGift(i);
  return true;
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
export const btn = (id, fn) => {
  const el = $(id);
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  });
  el.addEventListener('click', e => {
    e.preventDefault();
    if (!e.detail) fn(); // pressed with the keyboard: there was no pointer to go down
  });
  return el;
};
btn('#bJump', () => {
  live.jumpReq = true;
  keys.Space = true;
});
$('#bJump').addEventListener('pointerup', () => {
  keys.Space = false;
});
$('#bJump').addEventListener('pointercancel', () => {
  keys.Space = false;
});
btn('#bWave', () => (live.waveReq = true));
export const talkBtn = btn('#bTalk', () => (live.talkReq = true));
btn('#bView', () => late.toggleView());

/* reached from modules that load before this one */
provide({
  player,
  P
});
