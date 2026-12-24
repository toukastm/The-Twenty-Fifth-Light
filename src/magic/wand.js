import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { $, Batch, G, MAT_CH, NI, TAU, torusG } from '../core/kit.js';
import { softTex } from '../core/glow-points.js';
import { camera } from '../engine/renderer.js';
import { NPCS } from '../characters/townsfolk.js';
import { P, player } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { AC, bell, glass, noise, ok, sfxBus } from '../audio/sound.js';
import { toast } from '../ui/hud.js';
import { TOUR } from '../spectacle/spectacle.js';
import { CATH } from '../world/choir.js';

/* ---- p6w_wand.js ---- */
/* ===== Christmas Town · the magic wand ======================================================
   Key 1 or the wand button takes out a star-tipped wand. While it is out, a tap or click on a
   person (a short tap, not a drag) casts: a sparkle arc flies to them, a golden star puffs, and
   for exactly 10 seconds they become one of ten original cartoon characters. They keep walking,
   waving and chatting as that character, glowing, then pop back with a shower of sparkles.
   The ten characters are made up for this town: they borrow broad styles (mascot, robot pet,
   forest spirit, anime hero, magical girl, rubber-hose cartoon...) but none copies a real one. */

export const WAND = {
  on: false,
  casts: [],
  toons: new Map(),
  clock: 0,
  bag: [],
  tipW: new THREE.Vector3(),
  hint: 0,
  DUR: 10
};
function wandOn() {
  return WAND.on;
}

/* ---------- textures: a soft glow and a five-point star ---------- */
export const WAND_GLOW_TEX = softTex('rgba(255,244,210,1)', 'rgba(255,210,120,0)');
export const WAND_STAR_TEX = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (x && x.createRadialGradient) {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,245,200,0.9)');
    g.addColorStop(0.35, 'rgba(255,214,110,0.35)');
    g.addColorStop(1, 'rgba(255,200,90,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5,
        r = i % 2 ? 17 : 44;
      x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    x.closePath();
    x.fillStyle = '#fff6cf';
    x.shadowColor = '#ffd36a';
    x.shadowBlur = 12;
    x.fill();
  }
  return new THREE.CanvasTexture(c);
})();
export function wandSprite(tex, col, size) {
  const m = new THREE.SpriteMaterial({
    map: tex,
    color: col || 0xffffff,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size || 1);
  return s;
}

/* ---------- the wand itself ---------- */
export const STAR_G = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? 0.42 : 1;
    i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 1
  });
  g.translate(0, 0, -0.15);
  return NI(g);
})();
export const wand = (() => {
  const g = new THREE.Group();
  g.name = 'magicWand';
  const b = new Batch();
  /* the shaft runs along +z from the hand */
  b.add(G.cyl, 0, 0, 0.04, 0.028, 0.16, 0.028, 0x5a2f1e, { rx: Math.PI / 2 }); // grip
  for (const z of [-0.04, 0.12])
    b.add(torusG(0.35, TAU, 5, 12), 0, 0, z, 0.033, 0.033, 0.033, 0xf2c14e, { glow: 0.35 });
  b.add(G.cyl, 0, 0, 0.33, 0.016, 0.42, 0.016, 0x6b3fa0, { rx: Math.PI / 2 }); // shaft
  for (let i = 0; i < 5; i++)
    b.add(G.box, 0, 0, 0.16 + i * 0.075, 0.036, 0.012, 0.012, 0xf2c14e, { rz: i * 0.8, glow: 0.25 });
  b.add(G.sphL, 0, 0, 0.545, 0.04, 0.04, 0.04, 0xf2c14e, { glow: 0.4 });
  b.add(STAR_G, 0, 0, 0.64, 0.1, 0.1, 0.1, 0xffd65a, { ry: Math.PI / 2, glow: 1 });
  b.add(G.sphL, 0, 0, 0.64, 0.035, 0.035, 0.035, 0xffffff, { glow: 1 });
  const m = b.mesh(MAT_CH);
  m.matrixAutoUpdate = true;
  g.add(m);
  const tip = new THREE.Object3D();
  tip.position.set(0, 0, 0.64);
  g.add(tip);
  const halo = wandSprite(WAND_GLOW_TEX, 0xffd88a, 0.55);
  halo.position.copy(tip.position);
  g.add(halo);
  g.userData.tip = tip;
  g.userData.halo = halo;
  g.userData.star = m;
  return g;
})();
/* in the hand it points forward and a little up; put away it rides across the back */
export function wandHold(on) {
  const a = on ? player.handAnchor : player.body;
  if (!a) return;
  a.add(wand);
  if (on) {
    wand.position.set(0, -0.03, 0.04);
    wand.rotation.set(-0.55, 0, 0);
    wand.scale.setScalar(1);
  } else {
    wand.position.set(0.17, 0.8, -0.205);
    wand.rotation.set(-1.66, -0.52, 0);
    wand.scale.setScalar(0.9);
  }
  wand.userData.halo.visible = on;
  player.holding = on;
}
wandHold(false);

export function toggleWand(v) {
  WAND.on = v === undefined ? !WAND.on : !!v;
  wandHold(WAND.on);
  const b = $('#bWand');
  if (b) b.classList.toggle('on', WAND.on);
  document.body.classList.toggle('wand', WAND.on);
  if (WAND.on) {
    sparkle(player.x, 1.8, player.z, 10, [1, 0.86, 0.45]);
    wandSfx('up');
    toast(
      `<span class="zh">✨ 魔法棒拿出来了：点一下任何人，让他变身 10 秒</span><span class="en">Wand out. Tap or click anyone to turn them into a cartoon for 10 seconds</span>`,
      3200
    );
  } else {
    wandSfx('down');
    toast(`<span class="zh">魔法棒收起来了</span><span class="en">Wand put away</span>`, 1500);
  }
}

/* ---------- picking a person under a tap ---------- */
export const _wp = new THREE.Vector3(),
  _ws = new THREE.Vector3();
function wandTargets() {
  const a = [];
  for (const n of NPCS) a.push({ c: n.c, n });
  if (typeof CATH !== 'undefined' && CATH.furn && CATH.furn.visible) {
    for (const c of CATH.choir) a.push({ c, n: null });
    if (CATH.organist) a.push({ c: CATH.organist, n: null });
  }
  return a;
}
export function wandPick(x, y) {
  const W = innerWidth,
    H = innerHeight,
    f = H / (2 * Math.tan((camera.fov * Math.PI) / 360));
  let best = null,
    bestS = 1e9;
  for (const o of wandTargets()) {
    const c = o.c;
    let vis = true;
    for (let p = c.root; p; p = p.parent)
      if (!p.visible) {
        vis = false;
        break;
      }
    if (!vis) continue;
    c.root.getWorldPosition(_wp);
    if (Math.hypot(_wp.x - player.x, _wp.z - player.z) > 48) continue;
    const sc = c.scale || 1;
    _wp.y += 0.95 * sc;
    _ws.copy(_wp).applyMatrix4(camera.matrixWorldInverse);
    const depth = -_ws.z;
    if (depth < 0.6) continue;
    _ws.copy(_wp).project(camera);
    const sx = (_ws.x * 0.5 + 0.5) * W,
      sy = (-_ws.y * 0.5 + 0.5) * H,
      hp = (f * sc) / depth;
    const dx = Math.abs(x - sx) / Math.max(26, 0.5 * hp),
      dy = Math.abs(y - sy) / Math.max(34, 1.05 * hp);
    if (dx > 1 || dy > 1) continue;
    const s = depth * (0.6 + 0.4 * Math.hypot(dx, dy));
    if (s < bestS) {
      bestS = s;
      best = o;
    }
  }
  return best;
}
export function wandTap(x, y) {
  if (!WAND.on || TOUR.lock) return false;
  if (WAND.casts.some(k => k.t < 0.2)) return true;
  const o = wandPick(x, y);
  if (!o) {
    WAND.hint++;
    wand.userData.tip.getWorldPosition(WAND.tipW);
    sparkle(WAND.tipW.x, WAND.tipW.y, WAND.tipW.z, 5, [1, 0.9, 0.6]);
    player.castT = 0.55;
    if (WAND.hint <= 3 || WAND.hint % 6 === 0)
      toast(`<span class="zh">点在一个人身上施魔法</span><span class="en">Tap right on a person to cast</span>`, 1500);
    return true;
  }
  /* turn to face them and cast */
  o.c.root.getWorldPosition(_wp);
  P.heading = Math.atan2(_wp.x - player.x, _wp.z - player.z);
  player.yaw = P.heading;
  player.castT = 0.55;
  WAND.casts.push({ o, t: 0, fired: false, dur: 0.5, p0: new THREE.Vector3(), p1: new THREE.Vector3(), head: null });
  wandSfx('cast');
  return true;
}

/* ---------- sounds: glass and little bells, in the key of the story's tune so they never quarrel with it ---------- */
export function wandSfx(k) {
  if (!ok()) return;
  const t0 = AC.currentTime + 0.01,
    run = (list, gap, v, f = glass) => list.forEach((q, i) => f(q, t0 + i * gap, v, sfxBus));
  if (k === 'up') {
    run([1047, 1319, 1568, 2093], 0.05, 0.045, bell);
    noise(t0, 0.4, 0.012, 7500, 'highpass', sfxBus);
  } else if (k === 'down') run([1568, 1319, 1047], 0.06, 0.035);
  else if (k === 'cast') {
    /* a rising run that leaves the hand… */
    run([1568, 1760, 2093, 2349, 2637, 3136, 3520], 0.038, 0.032);
    noise(t0, 0.55, 0.028, 5200, 'highpass', sfxBus);
    noise(t0, 0.3, 0.05, 1400, 'bandpass', sfxBus);
  } else if (k === 'puff') {
    /* …and arrives: a soft burst, a chord, and what is left of the sparks */
    noise(t0, 0.35, 0.1, 1500, 'bandpass', sfxBus);
    noise(t0, 0.18, 0.12, 260, 'lowpass', sfxBus);
    [523, 659, 784, 1047].forEach((f, i) => bell(f, t0 + 0.02 + i * 0.012, 0.045, sfxBus));
    [2093, 2637, 3136, 2349].forEach((f, i) => glass(f, t0 + 0.14 + i * 0.07, 0.022, sfxBus));
  } else if (k === 'back') {
    run([2637, 2093, 1568, 1175], 0.06, 0.036);
    noise(t0, 0.3, 0.05, 2600, 'bandpass', sfxBus);
  }
}

/* reached from modules that load before this one */
provide({
  wandOn,
  wandPick,
  wandTap
});
