import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { blocked } from '../core/collision.js';
import { applyProj, camera } from '../engine/renderer.js';
import { Vec, sky } from '../engine/lighting.js';
import { NPCS } from '../characters/townsfolk.js';
import { CAM, P, player } from '../player/input.js';
import { camHit } from '../player/navigation.js';
import { clock } from '../characters/behaviour.js';
import { TOUR, startBlend } from '../spectacle/spectacle.js';
import { STORY, ease, until } from './clock.js';

/* ---------- camera direction ---------- */
export const SC = {
  on: false,
  t: 0,
  T: 0,
  p0: new Vec(),
  l0: new Vec(),
  p1: new Vec(),
  l1: new Vec(),
  p: new Vec(),
  l: new Vec(),
  e: ease,
  follow: null,
  sway: 0
};
/* shot(position, look-at, seconds): 0 seconds cuts, anything else glides from wherever the camera is now */
export function shot(p, l, T = 0, o = {}) {
  SC.on = true;
  SC.follow = o.follow || null;
  SC.e = o.e || ease;
  SC.sway = o.sway ?? 0.05;
  SC.p1.copy(p);
  SC.l1.copy(l);
  if (T > 0) {
    SC.p0.copy(camera.position);
    const d = camera.position.distanceTo(l) || 6;
    SC.l0.copy(camera.getWorldDirection(new Vec())).multiplyScalar(d).add(camera.position);
  } else {
    SC.p0.copy(p);
    SC.l0.copy(l);
    camera.position.copy(p);
    camera.lookAt(l);
  }
  SC.t = 0;
  SC.T = T;
  return T > 0 ? until(() => SC.t >= SC.T || !SC.on) : Promise.resolve();
}
export function camFree(T = 0.9) {
  if (!SC.on) return;
  SC.on = false;
  SC.follow = null;
  if (T > 0 && !STORY.fast) startBlend(T);
  CAM.look.set(player.x, P.baseShow + 1.2, player.z);
  CAM.lastDrag = performance.now();
}
function storyCam(dt) {
  if (!SC.on || TOUR.cam) return false;
  SC.t += STORY.fast ? dt * 9 : dt;
  const u = SC.T > 0 ? SC.e(Math.min(1, SC.t / SC.T)) : 1;
  if (SC.follow) SC.follow(SC.p1, SC.l1, dt);
  SC.p.lerpVectors(SC.p0, SC.p1, u);
  SC.l.lerpVectors(SC.l0, SC.l1, u);
  const t = clock.t;
  camera.position.copy(SC.p);
  camera.position.y += Math.sin(t * 0.6) * SC.sway;
  camera.position.x += Math.sin(t * 0.43) * SC.sway;
  camera.lookAt(SC.l);
  if (Math.abs(live.fovK) > 0.002) applyProj(0);
  player.root.visible = true;
  CAM.fpK = 0;
  sky.position.copy(camera.position);
  clearView();
  return true;
}
/* nobody strolls through the picture while the story is being told */
function clearView() {
  const cx = camera.position.x,
    cz = camera.position.z,
    lx = SC.l.x - cx,
    lz = SC.l.z - cz,
    L = Math.hypot(lx, lz) || 1,
    ux = lx / L,
    uz = lz / L,
    far = Math.min(L - 0.9, 7);
  for (const n of NPCS) {
    const c = n.c;
    if (!c.root.visible || n.quiet || n.staged || n.focusT > 5 || n.house !== P.house) continue;
    const dx = c.x - cx,
      dz = c.z - cz,
      a = dx * ux + dz * uz;
    if (Math.hypot(dx, dz) < 2.7 || (a > 0 && a < far && Math.abs(dx * uz - dz * ux) < 0.8 + a * 0.06))
      c.root.visible = false;
  }
}
/* a conversation seen from the side that has room for the camera */
export function twoShot(a, b, o = {}) {
  const mx = (a.x + b.x) / 2,
    mz = (a.z + b.z) / 2,
    dx = b.x - a.x,
    dz = b.z - a.z,
    L = Math.hypot(dx, dz) || 1,
    by = P.baseShow;
  const narrow = innerWidth < innerHeight,
    d = (o.d || 3.6) * (narrow ? 1.35 : 1);
  let best = null,
    bs = -1;
  for (const s of [1, -1])
    for (const k of [0.35, 0.75, 0, 1.15]) {
      const nx = (-dz / L) * s,
        nz = (dx / L) * s,
        bx = (-dx / L) * k,
        bz = (-dz / L) * k,
        m = Math.hypot(nx + bx, nz + bz),
        ux = (nx + bx) / m,
        uz = (nz + bz) / m;
      let r = d;
      for (let q = 0.8; q <= d; q += 0.35)
        if (camHit(mx + ux * q, by + 1.7, mz + uz * q) || blocked(mx + ux * q, mz + uz * q, 0.25)) {
          r = q - 0.4;
          break;
        }
      const sc = r - k * 0.22 - (s < 0 ? 0.05 : 0);
      if (sc > bs) {
        bs = sc;
        best = { ux, uz, r };
      }
    }
  const h = o.h ?? (best.r < 2.2 ? 2.5 : 1.75);
  return {
    p: new Vec(mx + best.ux * best.r, by + h, mz + best.uz * best.r),
    l: new Vec(mx, by + (narrow ? 0.78 : 1.02), mz)
  };
}

/* reached from modules that load before this one */
provide({
  SC,
  storyCam
});
