import * as THREE from 'three';
import { late } from '../../core/late.js';
import { scene } from '../../world/map.js';
import { A, sourceLevel, sources } from '../lighting.js';
import { AIR_U, MAX_LAMPS } from './air.js';

/* ---------- which lights hang in the air tonight ----------
   Of the few hundred lights in town only the ones that matter to this picture are scattered: near, strong, and in front
   of the lens. A light keeps its place while it matters and fades in and out, so nothing pops when the camera turns. */
const slots = Array.from({ length: MAX_LAMPS }, () => ({ s: null, p: null, level: 0, want: 0, power: 0 })),
  best = Array.from({ length: MAX_LAMPS }, () => ({ s: null, p: null, v: 0 })),
  ahead = new THREE.Vector3(),
  v = new THREE.Vector3();
let wait = 0;

function offer(s, p, value) {
  let i = best.length - 1;
  if (value <= best[i].v) return;
  const row = best[i];
  for (; i > 0 && best[i - 1].v < value; i--) best[i] = best[i - 1];
  row.s = s;
  row.p = p;
  row.v = value;
  best[i] = row;
}
const holds = p => {
  for (const b of best) if (b.p === p) return b;
  return null;
};
function choose(camera) {
  const c = camera.position,
    inside = late.P.house || late.P.dom;
  camera.getWorldDirection(ahead);
  for (const b of best) {
    b.s = b.p = null;
    b.v = 0;
  }
  for (const s of sources) {
    /* rooms are lit by lights of their own; from the street their glow is the window's business */
    if ((s.kind === 'choir' || s.kind === 'sconce' || s.owner) && !(late.P.dom && s.kind === 'choir')) continue;
    if (s.kind === 'glim' ? late.GL.k < 0.05 : inside && s.kind !== 'choir') continue;
    const level = sourceLevel(s);
    if (level < 0.03) continue;
    for (const p of s.heads || (s.heads = [s.p])) {
      const dx = p.x - c.x,
        dy = p.y - c.y,
        dz = p.z - c.z,
        d = Math.hypot(dx, dy, dz),
        front = dx * ahead.x + dy * ahead.y + dz * ahead.z;
      if (d > 75 || front < -3 || (d > 6 && front < d * 0.35)) continue;
      offer(s, p, (level * Math.sqrt(s.i)) / (d + 5));
    }
  }
  for (const q of slots) {
    const b = q.p && holds(q.p);
    q.want = b ? 1 : 0;
    if (b) b.p = null;
    else if (q.level < 0.02) q.p = q.s = null;
  }
  for (const b of best) {
    if (!b.p) continue;
    const q = slots.find(e => !e.p);
    if (!q) break;
    q.s = b.s;
    q.p = b.p;
    q.level = 0;
    q.want = 1;
  }
}
export function lanternStep(dt, camera) {
  if ((wait -= dt) <= 0) {
    wait = 0.12;
    choose(camera);
  }
  const k = 1 - Math.exp(-5 * dt);
  for (const q of slots) q.level += (q.want - q.level) * k;
}
/* hand the lights to the shader in view space */
export function lightAir(camera, fog, outdoors) {
  const M = late.MOOD,
    e = camera.matrixWorldInverse.elements;
  let n = 0;
  if (outdoors !== null)
    for (const q of slots) {
      if (!q.p || q.level < 0.01) continue;
      v.copy(q.p).applyMatrix4(camera.matrixWorldInverse);
      const c = q.s.color,
        g = 0.021 * q.level * sourceLevel(q.s) * Math.sqrt(q.s.i / 27) * (outdoors ? 1 : 0.55);
      AIR_U.uLamp.value[n].set(v.x, v.y, v.z, q.s.dist * 0.42);
      AIR_U.uLampC.value[n++].set(c.r * g, c.g * g * 0.92, c.b * g * 0.8);
    }
  AIR_U.uLamps.value = n;
  AIR_U.uUp.value.set(e[4], e[5], e[6]);
  AIR_U.uMoonV.value.copy(A.skyUniforms.sunD.value).transformDirection(camera.matrixWorldInverse);
  AIR_U.uMist.value = outdoors ? 0.0034 : 0;
  AIR_U.uMistC.value.set(0.05, 0.062, 0.135).multiplyScalar(M.amb);
  AIR_U.uMoonC.value.set(0.075, 0.1, 0.165).multiplyScalar(M.moon);
  AIR_U.uCamY.value = camera.position.y;
  AIR_U.uFog.value = fog && fog.isFogExp2 ? fog.density : 0;
}
export const outdoorsIn = s => (s === scene ? !late.P.house && !late.P.dom : null);
