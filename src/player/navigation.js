import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $, clamp, hyp } from '../core/kit.js';
import { byDevice } from '../ui/device.js';
import { TA } from '../core/collision.js';
import { dims } from '../world/map.js';
import { renderer } from '../engine/renderer.js';
import { Vec } from '../engine/lighting.js';
import { pavement } from '../world/streets.js';
import { hLocal, hWorld } from '../world/scenery.js';
import { behindProp } from '../world/dressing/field.js';
import { ALL_BUILDINGS, HOUSES, blockAt, inRange, stairNames } from '../world/houses.js';
import { CAM, P, btn, player } from './input.js';
import { BUS } from '../world/bus.js';
import { toast } from '../ui/hud.js';

let viewTipped = false;
export function toggleView(v) {
  const nv = v === undefined ? !live.FP : !!v;
  if (nv === live.FP) return;
  live.FP = nv;
  CAM.push = 0;
  if (live.FP) {
    CAM.fpPitch = 0.06;
    CAM.yaw = P.heading + Math.PI;
  } else {
    CAM.zoom = Math.max(CAM.zoom, 0.8);
    CAM.pitch = Math.max(CAM.pitch, 0.25);
  }
  document.body.classList.toggle('fp', live.FP);
  $('#bView').classList.toggle('fp', live.FP);
  $('#bView').setAttribute('aria-label', live.FP ? 'Third-person view' : 'First-person view');
  if (!viewTipped || !live.FP) {
    toast(
      live.FP
        ? `<span class="zh">第一人称 · 用她的眼睛看小镇</span><span class="en">First person: drag to look around${byDevice({ keys: ', V to switch back', touch: ', the eye to switch back', pad: ', RB to switch back' })}</span>`
        : `<span class="zh">第三人称</span><span class="en">Third person</span>`,
      live.FP ? 3200 : 1200
    );
    if (live.FP) viewTipped = true;
  }
}
live.nearT = 0;
let NEAR_H = [];
live.guide = null;
Object.assign(P, { base: 0, baseShow: 0, floor: -1, dom: false, active: null, region: null });
const footpoint = new Vec();
export function refreshNear() {
  NEAR_H = HOUSES.filter(h => hyp(h.x - player.x, h.z - player.z) < 34);
  for (const h of HOUSES) h.near = h === P.house || h.doorK > 0.01;
}
export function applyHouseView() {
  const h = P.active;
  if (!h) return;
  const u = h.asset.userData;
  u.setActiveFloor(P.floor, h.isDom || CAM.fpK > 0.5);
  u.interiorGroup.visible = true;
  u.setInteriorLight(1);
  renderer.shadowMap.needsUpdate = true;
}
function restoreHouse(h) {
  const u = h.asset.userData;
  if (h.isDom || u.roofGroup.visible) {
    u.setActiveFloor(-1);
    u.setInteriorLight(0);
    return;
  }
  h.restore = { t: 0, from: u.activeFloor };
}
export function setPlace(h, f) {
  if (f < 0) h = null;
  const old = P.active,
    prev = P.floor;
  if (old === h && prev === f) return;
  if (old && old !== h) {
    restoreHouse(old);
    if (!old.isDom) TA.hooks.onHouseLeave?.(old);
  }
  P.active = h;
  P.house = h && !h.isDom ? h : null;
  P.dom = !!h?.isDom;
  P.floor = h ? f : -1;
  live.nearT = 0;
  if (h) {
    if (h.isDom && old !== h) {
      CAM.pitch = 0.14;
      CAM.fpPitch = -0.115;
    }
    h.restore = null;
    if (!h.isDom) h.asset.userData.setRoofOpen(0);
    h.near = true;
    applyHouseView();
    if (old !== h && !h.isDom) {
      TA.hooks.onHouseEnter?.(h);
      toast('<span class="zh">' + h.zhName + '</span><span class="en">' + h.enName + '</span>', 2000);
    }
  }
  renderer.shadowMap.needsUpdate = true;
  panelUpdate();
}
export function updateDoors(dt) {
  footpoint.set(player.x, P.base, player.z);
  for (const h of ALL_BUILDINGS) {
    const u = h.asset.userData;
    if (h.restore) {
      const q = h.restore;
      q.t += dt;
      const v = clamp(q.t / 0.57, 0, 1);
      const floor = q.from + Math.floor(v * (u.floorLevels.length - q.from));
      if (floor !== u.activeFloor && floor < u.floorLevels.length) u.setActiveFloor(floor);
      if (v > 0.63) {
        u.setActiveFloor(-1);
        u.setRoofOpen((0.17 * (1 - v)) / 0.37);
      }
      if (v >= 1) {
        h.restore = null;
        u.setRoofOpen(0);
        u.setInteriorLight(0);
        renderer.shadowMap.needsUpdate = true;
      }
    }
    if (h.doorK <= 0 && h !== P.active && !inRange(h, player.x, player.z, 3) && !h.restore) {
      if (u.interiorGroup.visible) u.interiorGroup.visible = false;
      h.near = false;
      continue;
    }
    const l = hLocal(h, player.x, player.z),
      /* while two people talk indoors the door falls shut: it keeps the cold out, and itself out of the picture */
      shut = late.TOUR.lock || (late.STORY.lock && h === P.house && l.z < FRONT[h.v] - 0.9),
      trigger = !shut && h.nav.door(footpoint),
      prev = h.doorK;
    let approaching = false;
    if (!shut && !trigger && P.base < 1.2) {
      approaching = u.entrances.some(
        e => Math.abs(l.x - e.position.x) < e.width * 0.5 + 0.44 && l.z > e.position.z - 2.2 && l.z < e.outside.z + 1.1
      );
    }
    const want = trigger || approaching ? 1 : 0;
    h.doorK = clamp(prev + (want ? 1 : -1) * dt * 3.5, 0, 1);
    if (h.doorK !== prev) {
      u.setDoorOpen(h.doorK * h.doorK * (3 - 2 * h.doorK));
      if (h.doorK === 0 || h.doorK === 1) renderer.shadowMap.needsUpdate = true;
    }
    h.near = u.interiorGroup.visible = h.doorK > 0 || P.active === h || !!h.restore;
  }
}
/* how far the front of each kind of house stands from its middle */
export const FRONT = [5.2, 5.2, 5.42, 4.35, 5.2];
export function camHit(x, y, z) {
  const dx = x - BUS.x,
    dz = z - BUS.z,
    c = Math.cos(BUS.yaw),
    s = Math.sin(BUS.yaw);
  if (y < 3.15 && Math.abs(dx * c - dz * s) < 1.55 && Math.abs(dx * s + dz * c) < 2.94) return true;
  const h = blockAt(x, z);
  if (h && h !== P.active) {
    if (h.isDom) {
      const l = z - h.z;
      if (((Math.abs(x) < 12 && l > -25 && l < 26.3) || (Math.abs(x) < 19 && l > -10 && l < 5)) && y < 26) return true;
      if (Math.abs(Math.abs(x) - 7.5) < 4.9 && Math.abs(l - 22.3) < 5 && y < 64) return true;
    } else if (y < h.H) {
      const q = hLocal(h, x, z);
      if (Math.abs(q.x) < h.W * 0.5 - 0.18 && q.z > -5.18 && q.z < FRONT[h.v]) return true;
    }
  }
  return (hyp(x, z) < 3.75 && y < 18.83) || behindProp(x, y, z);
}
export function navStep(pos, dt) {
  const b = P.active || blockAt(pos.x, pos.z) || blockAt(player.x, player.z);
  let foot = footpoint.set(player.x, P.base, player.z),
    f = -1;
  if (b) {
    const u = b.asset.userData;
    let dx = pos.x - player.x,
      dz = pos.z - player.z;
    const l = hLocal(b, player.x, player.z);
    if (b.isDom && Math.abs(l.x) < 0.41 && l.z > 26.6 && l.z < 30 && dz < 0) dx += (0.7 - l.x) * Math.min(dt * 8, 1);
    if (b.isDom && Math.abs(l.x) < 0.41 && l.z > 23.6 && l.z < 26.4 && dz > 0) dx += (0.7 - l.x) * Math.min(dt * 8, 1);
    f = b.nav.move(foot, dx, dz);
    if (P.base > 1.12 && (foot.y < P.base - 0.48 || f < 0)) {
      foot.set(player.x, P.base, player.z);
      f = P.floor;
    }
    if (f < 0 && foot.y < 0.001) foot.y = pavement(foot.x, foot.z);
    if (f < 0 && !b.isDom) {
      const a = hLocal(b, foot.x, foot.z),
        e = u.entrances[0];
      if (Math.abs(a.x - e.position.x) < 1 && a.z >= dims[b.v][3] && a.z < b.setback - 2.05)
        foot.y = Math.max(foot.y, 0.19 * clamp((a.z - dims[b.v][3]) / (b.setback - 2.15 - dims[b.v][3]), 0, 1));
    }
  } else foot.set(pos.x, pavement(pos.x, pos.z), pos.z);
  player.x = foot.x;
  player.z = foot.z;
  P.base = foot.y;
  P.region = b;
  setPlace(b, f);
}
export const traces = new Map();
export function trace(h) {
  if (traces.has(h.asset.name)) return traces.get(h.asset.name);
  const u = h.asset.userData,
    q = hWorld(h, ...u.tour[0]),
    out = [],
    stops = [0],
    levels = u.floorLevels;
  let worst = 0;
  const save = () => {
    const p = hLocal(h, q.x, q.z);
    out.push([p.x, q.y, p.z]);
  };
  save();
  for (let j = 1; j < u.tour.length; j++) {
    const p = hWorld(h, ...u.tour[j]);
    for (let i = 0; i < 650; i++) {
      const dx = p.x - q.x,
        dz = p.z - q.z,
        d = hyp(dx, dz);
      if (d < 0.045) break;
      const step = Math.min(d, 0.046);
      h.nav.move(q, (dx / d) * step, (dz / d) * step);
      save();
    }
    worst = Math.max(worst, p.distanceTo(q));
    if (
      stops.length <= levels.length &&
      Math.abs(q.y - levels[stops.length - 1]) < 0.08 &&
      h.nav.floorAt(q) === stops.length - 1
    ) {
      let wait = h.isDom
        ? [6, 62, 157, 237]
        : h.v === 0
          ? [2, 7, 12, 17]
          : h.v === 1
            ? [2, 34, 67, 86]
            : h.v === 4
              ? [2, 34, 67, 100, 119]
              : h.v === 2
                ? [2, 8, 14, 19]
                : [2, 10, 24];
      if (j >= wait[stops.length - 1] || j === u.tour.length - 1) stops.push(out.length - 1);
    }
  }
  const rec = { out, stops, worst };
  traces.set(h.asset.name, rec);
  return rec;
}
export function panelTarget() {
  if (P.active) return P.active;
  const b = blockAt(player.x, player.z);
  if (!b) return null;
  const p = hLocal(b, player.x, player.z);
  return b.asset.userData.entrances.some(
    e => Math.abs(e.position.x - p.x) < (b.isDom ? 3 : 2.5) && Math.abs(p.z - e.outside.z) < (b.isDom ? 6 : 3)
  )
    ? b
    : null;
}
let panelKey = '';
export function panelUpdate() {
  const h = panelTarget(),
    el = $('#stairs');
  el.hidden = !h || late.TOUR.lock;
  if (el.hidden) {
    panelKey = '';
    return;
  }
  const k = h.asset.name + '|' + P.floor + '|' + !!live.guide;
  if (panelKey === k) return;
  panelKey = k;
  const f = P.floor,
    u = h.asset.userData;
  const label =
    f < 0
      ? h.isDom
        ? '科隆大教堂'
        : stairNames[h.v]
      : (h.isDom ? ['中殿', '管风琴廊', '钟室', '观景台'][f] : stairNames[h.v]) + ' · ' + (f + 1) + 'F';
  $('#where').textContent = label;
  $('#where').title = f < 0 ? u.title : u.floorNames[f];
  $('#up').textContent = live.guide ? '停下 · Stop' : f < 0 ? '入内 · Enter' : '上楼 ↑';
  $('#up').disabled = !live.guide && f >= u.floorLevels.length - 1;
  $('#down').hidden = f < 0 || !!live.guide;
  $('#down').textContent = f === 0 ? '出门' : '下楼 ↓';
}
// Trace every route through the same collision solver as a free walk. Connect the
// nearest walkable point to the current feet, never tween across walls or furniture.
export function beginGuide(dir) {
  if (!live.started || late.TOUR.lock || !late.navMenu.hidden || !$('#help').hidden || !$('#letter').hidden) return;
  if (live.guide) {
    live.guide = null;
    panelUpdate();
    return;
  }
  const h = panelTarget();
  if (!h) return;
  const { out, stops } = trace(h),
    f = P.floor,
    l = hLocal(h, player.x, player.z);
  if (f + 1 + dir < 0 || f + 1 + dir >= stops.length) return;
  const end = stops[f + 1 + dir],
    p0 = new Vec(player.x, P.base, player.z);
  const targets = out
    .map(([x, y, z], i) => ({ i, d: hyp(x - l.x, 2.7 * (y - P.base), z - l.z) }))
    .sort((a, b) => a.d - b.d);
  let pts = [],
    at = -1;
  for (const { i } of targets.slice(0, 450)) {
    const target = hWorld(h, ...out[i]),
      p = p0.clone(),
      line = [];
    if (Math.abs(p.y - target.y) > 0.66) continue;
    let d0 = 1e6;
    for (let j = 0; j < 720; j++) {
      let dx = target.x - p.x,
        dz = target.z - p.z,
        d = hyp(dx, dz);
      if (d < 0.058 || d0 - d < 0.0002) break;
      d0 = d;
      h.nav.move(p, (0.046 * dx) / d, (0.046 * dz) / d);
      line.push(p.clone());
    }
    if (p.distanceTo(target) < 0.17) {
      pts = line;
      at = i;
      break;
    }
  }
  if (at < 0) {
    toast(
      '<span class="zh">靠近楼梯或回到过道，再按一次</span><span class="en">Step into the aisle or closer to the stairs.</span>',
      2600
    );
    return;
  }
  const sign = end >= at ? 1 : -1;
  for (let i = at; i !== end + sign; i += sign) pts.push(hWorld(h, ...out[i]));
  live.guide = { h, pts, i: 0 };
  P.vx = P.vz = 0;
  panelUpdate();
}
export function followGuide(dt) {
  const g = live.guide,
    h = g.h,
    a = new Vec(player.x, P.base, player.z);
  let dist = dt * (h.isDom ? (P.base > 1.3 ? 2.65 : 3.85) : 1.9);
  while (g.i < g.pts.length && dist > 0) {
    const p = g.pts[g.i],
      d = a.distanceTo(p);
    if (d > dist) {
      a.lerp(p, dist / d);
      break;
    }
    a.copy(p);
    dist -= d;
    g.i++;
  }
  player.x = a.x;
  player.z = a.z;
  P.base = a.y;
  P.region = h;
  setPlace(h, h.nav.floorAt(a));
  if (g.i >= g.pts.length) {
    live.guide = null;
    panelUpdate();
  }
}
btn('#up', () => beginGuide(1));
btn('#down', () => beginGuide(-1));

/* reached from modules that load before this one */
provide({
  toggleView
});
