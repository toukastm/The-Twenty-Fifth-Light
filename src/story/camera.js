import * as THREE from 'three';
import { provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { TAU, angWrap } from '../core/kit.js';
import { blocked } from '../core/collision.js';
import { applyProj, camera } from '../engine/renderer.js';
import { Vec, sky } from '../engine/lighting.js';
import { hLocal, hWorld } from '../world/scenery.js';
import { NPCS } from '../characters/townsfolk.js';
import { CAM, P, player } from '../player/input.js';
import { calm } from '../ui/prefs.js';
import { FRONT, camHit } from '../player/navigation.js';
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
  SC.sway = calm() ? 0 : (o.sway ?? 0.05);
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
/* nobody strolls through the picture while the story is being told: not between the lens and what it looks at, and not
   through the people it looks at either */
function clearView() {
  const cx = camera.position.x,
    cz = camera.position.z,
    lx = SC.l.x - cx,
    lz = SC.l.z - cz,
    L = Math.hypot(lx, lz) || 1,
    ux = lx / L,
    uz = lz / L,
    far = Math.min(L + 0.7, 8);
  for (const n of NPCS) {
    const c = n.c;
    if (!c.root.visible || n.house !== P.house) continue;
    const dx = c.x - cx,
      dz = c.z - cz,
      a = dx * ux + dz * uz;
    if (n.quiet || n.staged || n.focusT > 5) {
      /* people with a place in the scene stay in it, unless they are a silent back of the head against the lens */
      if (c.talkT <= 0 && Math.hypot(dx, dz) < 2 && Math.hypot(c.x - SC.l.x, c.z - SC.l.z) > 1.3) c.root.visible = false;
      continue;
    }
    if (Math.hypot(dx, dz) < 2.7 || (a > 0 && a < far && Math.abs(dx * uz - dz * ux) < 0.9 + a * 0.28))
      c.root.visible = false;
  }
}
/* how far a camera may stand from (x, z) in the direction (ux, uz) before something is in its way */
function room(x, z, ux, uz, d, h = 1.7) {
  for (let q = 0.8; q <= d; q += 0.35)
    if (camHit(x + ux * q, P.baseShow + h, z + uz * q) || blocked(x + ux * q, z + uz * q, 0.25)) return q - 0.4;
  return d;
}
/* how many people who have a place in the scene, and so cannot simply be left out of the picture, stand between a lens at
   (px, pz) and the two it is meant for, or right up against it */
function crowding(px, pz, x, z, a, b) {
  const L = Math.hypot(x - px, z - pz) || 1,
    ux = (x - px) / L,
    uz = (z - pz) / L;
  let n = 0;
  for (const q of NPCS) {
    const c = q.c;
    if (!(q.staged || q.quiet) || c === a || c === b || q.house !== P.house) continue;
    const dx = c.x - px,
      dz = c.z - pz,
      along = dx * ux + dz * uz;
    if (Math.hypot(dx, dz) < 1.7 || (along > 0 && along < L - 0.3 && Math.abs(dx * uz - dz * ux) < 0.75)) n++;
  }
  return n;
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
    bs = -Infinity;
  for (const s of [1, -1])
    for (const k of [0.35, 0.75, 0, 1.15, -0.5, -0.95]) {
      const nx = (-dz / L) * s,
        nz = (dx / L) * s,
        bx = (-dx / L) * k,
        bz = (-dz / L) * k,
        m = Math.hypot(nx + bx, nz + bz),
        ux = (nx + bx) / m,
        uz = (nz + bz) / m;
      const r = room(mx, mz, ux, uz, d);
      const sc =
        r -
        (k < 0 ? 0.45 - k * 0.3 : k * 0.22) -
        (s < 0 ? 0.05 : 0) -
        1.3 * crowding(mx + ux * r, mz + uz * r, mx, mz, a, b);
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

/* one face, seen from beside the listener, who is out of the picture: for the moment somebody says what they came to say */
export function closeShot(who, other, o = {}) {
  const a = Math.atan2(other.x - who.x, other.z - who.z),
    narrow = innerWidth < innerHeight,
    d = (o.d || 2.5) * (narrow ? 1.3 : 1);
  let best = null;
  for (const s of [0.9, -0.9, 0.75, -0.75, 1.1, -1.1]) {
    const ux = Math.sin(a + s),
      uz = Math.cos(a + s),
      r = room(who.x, who.z, ux, uz, d, 1.5),
      sc = r - 1.3 * crowding(who.x + ux * r, who.z + uz * r, who.x, who.z, who, other);
    if (!best || sc > best.sc + 0.2) best = { ux, uz, r, sc };
  }
  const y = P.baseShow,
    k = (who.scale || 1) * (o.k || 1);
  return {
    p: new Vec(who.x + best.ux * best.r, y + 1.5 * k, who.z + best.uz * best.r),
    l: new Vec(who.x, y + (narrow ? 0.95 : 1.12) * k, who.z)
  };
}
/* inside a house: a camera that looks into a face, past whoever sits or stands opposite, with nothing hanging, standing or built
   in between. Every candidate is checked with real rays from the eyes, so garlands and chandeliers count as much as walls do.
   `back` is how much of what is right behind the one opposite may be in the way: a chair she sits in, but not a wall */
export function roomView(h, who, seat, y, more = [], back = 0.75) {
  const n = innerWidth < innerHeight,
    m = { x: (who.x + seat.x) / 2, z: (who.z + seat.z) / 2 },
    list = [],
    solid = [];
  const leaf = h.asset.userData.parts.door;
  leaf.visible = false; // it is about to fall shut
  h.asset.traverseVisible(o => {
    if (o.isMesh && !o.material.transparent) solid.push(o);
  });
  leaf.visible = true;
  solid.push(...more);
  who.root.updateWorldMatrix(true, true);
  const hb = new THREE.Box3().setFromObject(who.headMesh),
    hc = hb.getCenter(new Vec()),
    f = new Vec(Math.sin(who.yaw), 0, Math.cos(who.yaw)),
    r = new Vec(f.z, 0, -f.x),
    e = hc.y - 0.04,
    eyes = [
      new Vec(hc.x, e, hc.z).addScaledVector(f, 0.52).addScaledVector(r, 0.2),
      new Vec(hc.x, e, hc.z).addScaledVector(f, 0.52).addScaledVector(r, -0.2),
      new Vec(hc.x, e - 0.24, hc.z).addScaledVector(f, 0.55)
    ],
    other = new Vec(seat.x, y + 1.25, seat.z).addScaledVector(f, 0.0);
  for (const R of n ? [3.1, 3.5, 3.9, 4.3, 2.7] : [2.6, 3, 3.4, 3.8, 2.2])
    for (const H of [1.35, 1.6, 1.9, 2.25, 2.7, 3.2])
      for (let k = 0; k < 48; k++) {
        const a = (k * TAU) / 48,
          w = { x: m.x + Math.sin(a) * R, z: m.z + Math.cos(a) * R },
          l = hLocal(h, w.x, w.z);
        if (Math.abs(l.x) > h.W / 2 - 0.42 || l.z > FRONT[h.v] - 0.42 || l.z < -h.D / 2 + 0.42) continue;
        const th = Math.abs(angWrap(Math.atan2(w.x - who.x, w.z - who.z) - who.yaw)),
          sep = Math.abs(angWrap(Math.atan2(who.x - w.x, who.z - w.z) - Math.atan2(seat.x - w.x, seat.z - w.z)));
        if (th > 1.35 || sep < (n ? 0.26 : 0.3) || sep > (n ? 0.62 : 0.95)) continue;
        list.push({
          w,
          H,
          s:
            -Math.abs(th - 0.7) * 2 -
            Math.abs(H - 1.6) * 0.6 -
            Math.abs(R - (n ? 3.5 : 2.9)) * 0.35 -
            (n ? Math.max(0, sep - 0.36) * 7 : 0)
        });
      }
  list.sort((p, q) => q.s - p.s);
  const ray = new THREE.Raycaster(),
    d = new Vec(),
    cam_ = new Vec();
  let tries = 0;
  for (const c of list) {
    if (tries++ > 150) break;
    cam_.set(c.w.x, y + c.H, c.w.z);
    let ok_ = true;
    for (const p of [...eyes, other]) {
      d.copy(cam_).sub(p);
      const L = d.length();
      ray.set(p, d.multiplyScalar(1 / L));
      ray.near = p === other ? back : 0.04;
      ray.far = L + 0.25;
      if (ray.intersectObjects(solid, false).length) {
        ok_ = false;
        break;
      }
    }
    if (ok_) return cam_;
  }
  const t = hLocal(h, m.x, m.z);
  return hWorld(h, t.x + 0.4, y + 5.2, t.z + 1);
}
/* reached from modules that load before this one */
provide({
  SC,
  storyCam
});
