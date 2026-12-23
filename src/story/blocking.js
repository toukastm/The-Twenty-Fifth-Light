import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { angWrap, clamp, dampAng, lerp } from '../core/kit.js';
import { pavement } from '../world/streets.js';
import { P, player } from '../player/input.js';
import { setPlace } from '../player/navigation.js';
import { SHC } from '../player/controller.js';
import { closeShot, shot, twoShot } from './camera.js';
import { tween } from './clock.js';

/* ---------- moving people about for a scene ---------- */
export function stand(n, x, z, yaw, o = {}) {
  if (!n.home)
    n.home = {
      x: n.c.x,
      z: n.c.z,
      yaw: n.c.yaw,
      role: n.role,
      house: n.house,
      baseYaw: n.baseYaw,
      pose: n.pose,
      lift: n.c.lift,
      kept: true
    };
  n.role = 'static';
  n.house = null;
  n.pose = o.pose || null;
  n.c.pose = n.pose;
  n.c.x = x;
  n.c.z = z;
  n.c.yaw = n.baseYaw = yaw;
  n.c.speed = 0;
  n.c.lift = o.lift ?? pavement(x, z);
  n.focusT = 0;
  n.c.root.visible = true;
  n.staged = true;
}
export function goHome(n) {
  const h = n.home;
  if (!h) return;
  n.role = h.role;
  n.house = h.house;
  n.pose = h.pose;
  n.c.pose = h.pose || null;
  n.baseYaw = h.baseYaw;
  n.c.x = h.x;
  n.c.z = h.z;
  n.c.yaw = h.yaw;
  n.c.lift = h.lift;
  n.home = null;
  n.staged = false;
  n.acc = 0;
}
export const faceTo = (c, x, z) => Math.atan2(x - c.x, z - c.z);
export function putPlayer(x, z, yaw) {
  setPlace(null, -1);
  P.region = null;
  player.x = x;
  player.z = z;
  player.y = 0;
  P.vx = P.vz = P.vy = 0;
  P.heading = player.yaw = yaw;
  P.base = P.baseShow = pavement(x, z);
  player.lift = P.baseShow;
  player.speed = 0;
  live.nearT = 0;
  live.lightTick = 0;
  SHC.x = 1e9;
}
/* walk the player to a point in a straight line during a scene */
export function walkTo(x, z, spd = 2.2, yaw) {
  const c = player,
    x0 = c.x,
    z0 = c.z,
    d = Math.hypot(x - x0, z - z0);
  if (d < 0.08) {
    if (yaw !== undefined) turnTo(yaw);
    return Promise.resolve();
  }
  const a = Math.atan2(x - x0, z - z0);
  return tween(
    d / spd,
    u => {
      c.x = lerp(x0, x, u);
      c.z = lerp(z0, z, u);
      c.yaw = P.heading = dampAng(c.yaw, a, 10, 0.033);
      c.speed = u < 1 ? spd : 0;
      P.base = P.house ? P.base : pavement(c.x, c.z);
    },
    x => x
  ).then(() => {
    c.speed = 0;
    if (yaw !== undefined) return turnTo(yaw);
  });
}
function turnTo(yaw, T = 0.35) {
  const a = player.yaw,
    d = angWrap(yaw - a);
  return tween(T, u => {
    player.yaw = P.heading = a + d * u;
  });
}
export const faceChar = (c, T) => turnTo(faceTo(player, c.x, c.z), T);
/* Two people talking. They face each other, and both lean a little towards the lens, as actors do, so neither is only a
   back of a head. Lines that matter are played closer: see closer() */
const open_ = (c, other, eye, much) => {
  const to = faceTo(c, other.x, other.z);
  return to + clamp(angWrap(faceTo(c, eye.x, eye.z) - to), -much, much);
};
export function converse(n, T = 1.2, o = {}) {
  const c = n.c || n,
    s = twoShot(player, c, o);
  shot(s.p, s.l, T);
  turnTo(open_(player, c, s.p, 0.5));
  if (n.c) {
    n.focusT = 0;
    n.baseYaw = open_(c, player, s.p, 0.5);
  }
  return s;
}
/* move in on the one who is speaking; `who` and `other` are people or the player */
export function closer(who, other = player, T = 2.6, o = {}) {
  const c = who.c || who,
    s = closeShot(c, other.c || other, o);
  shot(s.p, s.l, T);
  if (who.c) who.baseYaw = open_(c, other.c || other, s.p, 0.25);
}
