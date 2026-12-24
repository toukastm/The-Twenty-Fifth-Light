import * as THREE from 'three';
import { late } from '../core/late.js';
import { $, IS_SMALL, TAU } from '../core/kit.js';
import { BND, MAP } from '../core/collision.js';
import { ROAD_RECTS } from '../world/map.js';
import { STALLS } from '../world/scenery.js';
import { GIFTS } from '../world/gifts.js';
import { HOUSES } from '../world/houses.js';
import { POND } from '../world/parks.js';
import { NPCS } from '../characters/townsfolk.js';
import { CAM, player } from '../player/input.js';
import { BUS } from '../world/bus.js';
import { toast } from './hud.js';

const MM = $('#mini'),
  mctx = MM.getContext('2d', { willReadFrequently: true }),
  MMS = IS_SMALL ? 112 : 150,
  MDPR = Math.min(2, devicePixelRatio || 1);
MM.width = MM.height = MMS * MDPR;
export const MAPV = {
  pxm: 2,
  x0: BND.x0 - 30,
  z0: BND.z0 - 30,
  x1: BND.x1 + 30,
  z1: BND.z1 + 30,
  rad: IS_SMALL ? 54 : 66,
  whole: false
};
const mapBase = document.createElement('canvas');
mapBase.width = (MAPV.x1 - MAPV.x0) * MAPV.pxm;
mapBase.height = (MAPV.z1 - MAPV.z0) * MAPV.pxm;
const bx = x => (x - MAPV.x0) * MAPV.pxm,
  bz = z => (z - MAPV.z0) * MAPV.pxm;
function drawMapBase() {
  const c = mapBase.getContext('2d', { willReadFrequently: true }),
    k = MAPV.pxm;
  c.fillStyle = '#0e2136';
  c.fillRect(0, 0, mapBase.width, mapBase.height);
  c.fillStyle = '#1f374d';
  c.fillRect(bx(BND.x0), bz(BND.z0), (BND.x1 - BND.x0) * k, (BND.z1 - BND.z0) * k);
  c.fillStyle = '#435576';
  const PZ = MAP.plots.cathedralPlaza;
  c.fillRect(bx(PZ.x0), bz(PZ.z0), (PZ.x1 - PZ.x0) * k, (PZ.z1 - PZ.z0) * k);
  c.fillStyle = '#32555e';
  for (const p of MAP.parks)
    c.fillRect(bx(p.rect.x0), bz(p.rect.z0), (p.rect.x1 - p.rect.x0) * k, (p.rect.z1 - p.rect.z0) * k);
  c.fillStyle = '#70879c';
  for (const r of ROAD_RECTS) c.fillRect(bx(r.x0), bz(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
  c.beginPath();
  c.arc(bx(0), bz(0), MAP.plots.market.r * k, 0, TAU);
  c.fill();
  /* cathedral footprint */
  const C = MAP.plots.cathedral;
  c.fillStyle = '#9e9ab1';
  c.fillRect(bx(C.x - 11.8), bz(C.z - 27), 23.6 * k, 53 * k);
  c.fillRect(bx(C.x - 19), bz(C.z - 9), 38 * k, 13 * k);
  c.fillStyle = '#565679';
  for (const sx of [-7.5, 7.5]) {
    c.beginPath();
    c.arc(bx(C.x + sx), bz(C.z + 22.3), 3.8 * k, 0, TAU);
    c.fill();
  }
  c.fillStyle = '#bfe0f2';
  c.beginPath();
  c.arc(bx(POND.x), bz(POND.z), POND.r * k, 0, TAU);
  c.fill();
  c.fillStyle = '#2d7a4e';
  c.beginPath();
  c.arc(bx(0), bz(0), 3.3 * k, 0, TAU);
  c.fill();
  for (const h of HOUSES) {
    c.save();
    c.translate(bx(h.x), bz(h.z));
    c.rotate(-h.ry);
    c.fillStyle = '#' + new THREE.Color(h.roof).getHexString();
    c.fillRect((-h.W / 2) * k, (-h.D / 2) * k, h.W * k, h.D * k);
    if (h.special) {
      c.fillStyle = '#ffe08a';
      c.fillRect(-1.6 * k, -1.6 * k, 3.2 * k, 3.2 * k);
    }
    c.restore();
  }
  c.fillStyle = '#8a5a36';
  for (const s of STALLS) c.fillRect(bx(s.x) - 1.4 * k, bz(s.z) - 1.4 * k, 2.8 * k, 2.8 * k);
  for (const g of GIFTS) {
    c.fillStyle = ['#b8302a', '#2f6d5c', '#efe6d4'][g.i % 3];
    c.fillRect(bx(g.x) - 0.9 * k, bz(g.z) - 0.9 * k, 1.8 * k, 1.8 * k);
  }
}
drawMapBase();
MM.addEventListener('click', e => {
  e.stopPropagation();
  MAPV.whole = !MAPV.whole;
  toast(
    MAPV.whole
      ? '<span class="zh">全镇地图</span><span class="en">Whole town map</span>'
      : '<span class="zh">附近地图</span><span class="en">Map around you</span>',
    1200
  );
});
/* landmark pins: [key, colour, shape] */
const PIN_STYLE = {
  market: ['#67ffad', 'tree'],
  cathedral: ['#fff1d8', 'spire'],
  pond: ['#4aa8d8', 'dot'],
  gazebo: ['#c8402c', 'dot'],
  grove: ['#d8a82c', 'dot'],
  snowman: ['#f4f7ff', 'dot']
};
function pin(c, x, y, st, r) {
  c.fillStyle = st[0];
  c.strokeStyle = 'rgba(30,30,60,.75)';
  c.lineWidth = MDPR;
  c.beginPath();
  if (st[1] === 'tree') {
    c.moveTo(x, y - r * 1.4);
    c.lineTo(x + r, y + r * 0.8);
    c.lineTo(x - r, y + r * 0.8);
    c.closePath();
  } else if (st[1] === 'spire') {
    c.moveTo(x - r, y + r);
    c.lineTo(x - r * 0.45, y - r * 1.6);
    c.lineTo(x, y + r * 0.2);
    c.lineTo(x + r * 0.45, y - r * 1.6);
    c.lineTo(x + r, y + r);
    c.closePath();
  } else if (st[1] === 'gate') {
    c.rect(x - r, y - r * 0.8, r * 2, r * 1.6);
  } else c.arc(x, y, r * 0.8, 0, TAU);
  c.fill();
  c.stroke();
}
export function drawMap() {
  const c = mctx,
    W = MM.width,
    h = W / 2;
  c.clearRect(0, 0, W, W);
  c.save();
  c.beginPath();
  c.arc(h, h, h, 0, TAU);
  c.clip();
  /* whole map: fit the town; local: MAPV.rad metres from the centre to the rim */
  const cx = MAPV.whole ? (BND.x0 + BND.x1) / 2 : player.x,
    cz = MAPV.whole ? (BND.z0 + BND.z1) / 2 : player.z,
    rad = MAPV.whole ? (Math.hypot(BND.x1 - BND.x0, BND.z1 - BND.z0) / 2) * 1.025 : MAPV.rad;
  const s = h / rad,
    wx = x => h + (x - cx) * s,
    wz = z => h + (z - cz) * s;
  c.fillStyle = '#0e2136';
  c.fillRect(0, 0, W, W);
  c.drawImage(mapBase, bx(cx - rad), bz(cz - rad), rad * 2 * MAPV.pxm, rad * 2 * MAPV.pxm, 0, 0, W, W);
  const r = Math.max(2 * MDPR, 1.6 * s),
    told = late.STORY.on && !late.STORY.free; // while the story is being told, gold on the map means only one thing: go there
  for (const n of NPCS) {
    if (n.away) continue;
    const x = wx(n.c.x),
      y = wz(n.c.z);
    if (x < -4 || y < -4 || x > W + 4 || y > W + 4) continue;
    const known = told || n.met;
    c.fillStyle = known ? '#9fb3c5' : '#ffd464';
    c.beginPath();
    c.arc(x, y, known ? r * 0.8 : r, 0, TAU);
    c.fill();
    if (!known) {
      c.strokeStyle = 'rgba(90,50,10,.6)';
      c.lineWidth = MDPR * 0.8;
      c.stroke();
    }
  }
  for (const q of late.goalPoints()) {
    let x = wx(q.x) - h,
      y = wz(q.z) - h;
    const d = Math.hypot(x, y),
      lim = h - 9 * MDPR;
    if (d > lim) {
      x *= lim / d;
      y *= lim / d;
    }
    const r = (4.4 + 1.6 * Math.sin(late.clock.t * 4)) * MDPR;
    c.fillStyle = 'rgba(255,190,80,.35)';
    c.beginPath();
    c.arc(h + x, h + y, r * 1.9, 0, TAU);
    c.fill();
    c.fillStyle = '#ffd27a';
    c.strokeStyle = '#5a3010';
    c.lineWidth = MDPR;
    c.beginPath();
    c.arc(h + x, h + y, r, 0, TAU);
    c.fill();
    c.stroke();
  }
  if (late.STORY.on)
    for (const s of late.PAPER.list)
      if (s.lit || Math.hypot(s.x - player.x, s.z - player.z) < 40) {
        const x = wx(s.x),
          y = wz(s.z);
        c.fillStyle = s.lit ? '#ffb85a' : '#aab6d0';
        c.beginPath();
        c.arc(x, y, 2 * MDPR, 0, TAU);
        c.fill();
      }
  c.fillStyle = '#3a4a7a';
  c.save();
  c.translate(wx(BUS.x), wz(BUS.z));
  c.rotate(-BUS.yaw);
  const bs = Math.max(s, MDPR * 0.9);
  c.fillRect(-1.2 * bs, -2.5 * bs, 2.4 * bs, 5 * bs);
  c.restore();
  /* landmarks, clamped to the rim */
  const pr = 5.7 * MDPR;
  for (const L of MAP.landmarks.concat(MAP.gates.map(g => ({ key: 'gate', x: g.x, z: g.z })))) {
    const st = L.key === 'gate' ? ['#c8302c', 'gate'] : PIN_STYLE[L.key];
    if (!st) continue;
    let x = wx(L.x) - h,
      y = wz(L.z) - h;
    const d = Math.hypot(x, y),
      lim = h - pr * 1.6;
    if (d > lim) {
      x *= lim / d;
      y *= lim / d;
    }
    pin(c, h + x, h + y, st, d > lim ? pr * 0.8 : pr);
  }
  const px = wx(player.x),
    pz = wz(player.z);
  const fx = -Math.sin(CAM.yaw),
    fz = -Math.cos(CAM.yaw);
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.beginPath();
  c.moveTo(px, pz);
  const ca = Math.atan2(fz, fx);
  c.arc(px, pz, W * 0.16, ca - 0.5, ca + 0.5);
  c.fill();
  const ps = Math.max(MDPR * 1.5, 1.2 * s);
  c.save();
  c.translate(px, pz);
  c.rotate(Math.atan2(Math.cos(player.yaw), Math.sin(player.yaw)));
  c.fillStyle = '#d23a3a';
  c.strokeStyle = '#fff';
  c.lineWidth = MDPR * 1.2;
  c.beginPath();
  c.moveTo(3.2 * ps, 0);
  c.lineTo(-2.2 * ps, 2.2 * ps);
  c.lineTo(-1.2 * ps, 0);
  c.lineTo(-2.2 * ps, -2.2 * ps);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
  c.restore();
  c.strokeStyle = '#e8c684';
  c.lineWidth = 1.5 * MDPR;
  c.beginPath();
  c.arc(h, h, h - MDPR, 0, TAU);
  c.stroke();
}
