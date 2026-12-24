/* A pad, when there is one. It knows nothing of the game's rules: it presses the keys a keyboard would, leans on the stick
   a thumb would, and walks from button to button wherever a page is open. */
import { late } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, clamp } from '../core/kit.js';
import { CAM, FP_DOWN, FP_UP, PITCH_MAX, PITCH_MIN, joy, talkBtn } from './input.js';
import { toast } from '../ui/hud.js';
import { useDevice } from '../ui/device.js';
import { back, moveFocus, topLayer } from '../ui/layers.js';
import { TOUR } from '../spectacle/spectacle.js';
import { STORY } from '../story/clock.js';
import { TALK } from '../story/dialogue.js';
import { RIG } from '../story/chapters/bells.js';
import { WORLD } from '../story/chapters/flight.js';

const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, RT: 7, VIEW: 8, MENU: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const press = (code, type = 'keydown') =>
  dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
const family = id =>
  /054c|dualsense|dualshock|playstation/i.test(id)
    ? 'ps'
    : /057e|nintendo|pro controller|joy-con/i.test(id)
      ? 'nintendo'
      : 'xbox';
const lean = v => (Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v) * 0.2) / 0.8);

let was = [], // which buttons were down a moment ago
  held = '', // the key the main button is holding for the game
  bell = 0,
  wait = 0; // until a stick that is held over steps again
const bells = () => [...document.querySelectorAll('#bellpad button')];
/* what the main button means at this moment, as a key */
function mainKey() {
  if (TALK.open) return 'Enter';
  if (STORY.mode || STORY.lock || WORLD.running) return 'Space';
  return talkBtn.classList.contains('on') || !$('#hopOn').hidden ? 'KeyE' : 'Space';
}
/* one step from a list or a grid to its neighbour, repeated while the stick is held over */
function stepping(x, y, dt) {
  const far = Math.max(Math.abs(x), Math.abs(y)) > 0.5;
  if (!far) {
    wait = 0;
    return null;
  }
  const first = wait === 0;
  if ((wait -= dt) > 0) return null;
  wait = first ? 0.34 : 0.13;
  return Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];
}
export function padStep(pad, dt) {
  const down = pad.buttons.map(b => b.pressed || b.value > 0.5),
    hit = k => down[k] && !was[k],
    up = k => !down[k] && was[k],
    lx = clamp(lean(pad.axes[0] || 0) + !!down[B.RIGHT] - !!down[B.LEFT], -1, 1),
    ly = clamp(lean(pad.axes[1] || 0) + !!down[B.DOWN] - !!down[B.UP], -1, 1),
    rx = lean(pad.axes[2] || 0),
    ry = lean(pad.axes[3] || 0);
  if (down.some((d, i) => d && !was[i]) || lx || ly || rx || ry) useDevice('pad', family(pad.id));
  const page = topLayer();
  if (up(B.A) && held) {
    press(held, 'keyup');
    held = '';
  }
  if (hit(B.MENU)) page ? back() : late.pause(true);
  else if (page) {
    const s = page.read ? null : stepping(lx, ly, dt),
      at = document.activeElement;
    if (s) moveFocus(page, ...s);
    if (page.read || ry) page.el.querySelector('.paper, .sheet')?.scrollBy(0, (page.read ? ly || ry : ry) * dt * 900);
    if (hit(B.A)) page.el.contains(at) ? at.click() : moveFocus(page, 0, 1);
    if (hit(B.B)) back();
  } else if (live.started) {
    if (TALK.pick) {
      const s = stepping(lx, ly, dt);
      if (s) press(s[0] + s[1] > 0 ? 'ArrowDown' : 'ArrowUp');
    } else if (RIG.on) {
      const s = stepping(lx, 0, dt);
      if (s) bell = (bell + s[0] + 6) % 6;
      bells().forEach((b, i) => b.classList.toggle('at', i === bell));
    }
    if (hit(B.A) || (WORLD.running && hit(B.RT))) {
      if (RIG.on && RIG.press) RIG.press(bell);
      else press((held = mainKey()));
    }
    if (hit(B.Y)) press(WORLD.running ? 'KeyH' : 'KeyJ');
    if (hit(B.B)) {
      if (WORLD.running) WORLD.answer(false);
      else if (live.FP) press('KeyV');
      else late.toggleBgm(false);
    }
    if (!STORY.lock) {
      if (hit(B.X)) press('KeyQ');
      if (hit(B.LB)) press('Digit1');
      if (hit(B.RB)) press('KeyV');
      if (hit(B.VIEW)) press('KeyG');
      if (!$('#stairs').hidden) {
        if (hit(B.UP)) press('KeyB');
        if (hit(B.DOWN)) press('KeyN');
      }
    }
  }
  /* the left stick is the same stick a thumb draws on the glass */
  if (!page && (lx || ly) && (joy.id === null || joy.id === 'pad')) {
    joy.id = 'pad';
    joy.x = lx;
    joy.y = ly;
  } else if (joy.id === 'pad') {
    joy.id = null;
    joy.x = joy.y = 0;
  }
  if (!page && (rx || ry)) {
    if (TOUR.cam) {
      TOUR.lookYaw -= rx * dt * 2.2;
      TOUR.lookPitch = clamp(TOUR.lookPitch + ry * dt * 1.5, -1.2, 1.15);
      TOUR.lastDrag = performance.now();
    } else {
      CAM.yaw -= rx * dt * 2.7;
      if (live.FP) CAM.fpPitch = clamp(CAM.fpPitch + ry * dt * 1.4, FP_UP, FP_DOWN);
      else CAM.pitch = clamp(CAM.pitch + ry * dt * 1.5, PITCH_MIN, PITCH_MAX);
      CAM.lastDrag = performance.now();
    }
  }
  was = down;
}
let last = 0,
  running = false;
function poll(now) {
  const pad = [...navigator.getGamepads()].find(p => p && p.connected);
  if (!pad) {
    running = false;
    if (joy.id === 'pad') joy.id = null;
    return;
  }
  padStep(pad, Math.min(0.05, (now - last) / 1000));
  last = now;
  requestAnimationFrame(poll);
}
addEventListener('gamepadconnected', () => {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(poll);
  if (live.started) toast('<span class="zh">手柄连上了</span><span class="en">Controller connected</span>', 1800);
});
