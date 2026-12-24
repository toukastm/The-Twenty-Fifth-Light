import * as THREE from 'three';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { Batch, NI, TAU, clamp, torusG as torus } from '../core/kit.js';
import { plush } from '../characters/people/plush.js';
import { STAR_G, WAND, WAND_GLOW_TEX, WAND_STAR_TEX, wandSprite } from './wand.js';

/* ---------- the ten original characters ----------
   They are soft toys sewn from the same felt as the townspeople, so their building blocks are rounder than the town's:
   finer balls, and boxes with their corners worn off. */
const pillow = (() => {
  const g = new THREE.SphereGeometry(1, 20, 14),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.5 / (Math.abs(v.x) ** 7 + Math.abs(v.y) ** 7 + Math.abs(v.z) ** 7) ** (1 / 7);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return NI(g);
})();
const G = {
  box: pillow,
  sph: NI(new THREE.SphereGeometry(1, 28, 18)),
  sphM: NI(new THREE.SphereGeometry(1, 20, 13)),
  sphL: NI(new THREE.SphereGeometry(1, 12, 8)),
  cyl: NI(new THREE.CylinderGeometry(1, 1, 1, 22)),
  cylL: NI(new THREE.CylinderGeometry(1, 1, 1, 12)),
  cylT: NI(new THREE.CylinderGeometry(0.8, 1, 1, 18)),
  cone: NI(new THREE.ConeGeometry(1, 1, 22)),
  coneL: NI(new THREE.ConeGeometry(1, 1, 14)),
  hemi: NI(new THREE.SphereGeometry(1, 22, 9, 0, TAU, 0, Math.PI / 2))
};
const torusG = (tube, arc, rs, ts) => torus(tube, arc, Math.max(6, rs), Math.round(ts * 1.6));
let sewing = null; // the toy whose parts are being made
function tm(key, fn) {
  const b = new Batch();
  fn(b);
  return sewing.add(b);
}
function tpiv(x, y, z, mesh) {
  const p = new THREE.Object3D();
  p.position.set(x, y, z);
  if (mesh) p.add(mesh);
  return p;
}
/* a cute face on a front surface: eyes with catchlights, blush and a smile */
function tface(b, y, z, s, o) {
  o = o || {};
  const ex = (o.ex || 0.13) * s,
    ec = o.eye || 0x1e1a2a,
    ew = o.ew || 1,
    eh = o.eh || 1;
  for (const sx of [-1, 1]) {
    b.add(G.sphM, sx * ex, y, z, 0.055 * s * ew, 0.075 * s * eh, 0.035 * s, ec);
    if (o.iris) b.add(G.sphL, sx * ex, y - 0.015 * s, z + 0.018 * s, 0.036 * s * ew, 0.042 * s * eh, 0.02 * s, o.iris);
    b.add(G.sphL, sx * ex + 0.02 * s * ew, y + 0.03 * s * eh, z + 0.03 * s, 0.02 * s, 0.022 * s, 0.012 * s, 0xffffff, {
      glow: 0.9
    });
    b.add(G.sphL, sx * ex - 0.014 * s, y - 0.03 * s * eh, z + 0.03 * s, 0.009 * s, 0.009 * s, 0.008 * s, 0xffffff, {
      glow: 0.6
    });
    if (!o.noBlush)
      b.add(G.sphL, sx * ex * 1.62, y - 0.085 * s, z - 0.012 * s, 0.055 * s, 0.026 * s, 0.014 * s, o.blush || 0xff8fa8);
    if (o.brow)
      b.add(G.box, sx * ex, y + 0.11 * s * eh, z + 0.004, 0.075 * s, 0.016 * s, 0.02 * s, o.brow, {
        rz: sx * (o.browA || 0.15)
      });
  }
  if (o.mouth !== false)
    b.add(
      torusG(0.28, Math.PI, 4, 10),
      0,
      y - 0.1 * s,
      z + 0.004,
      0.045 * s * (o.mw || 1),
      0.04 * s,
      0.03 * s,
      o.mouthCol || 0x5a2030,
      { rz: Math.PI }
    );
}
export const TOONS = [
  {
    id: 'starpuff',
    zh: '星星团子',
    en: 'Starpuff',
    gait: 'hop',
    aura: 0xffe27a,
    say: [
      ['呜哇，我变得圆滚滚的！', 'Whee, I went all round and fluffy!'],
      ['我的尾巴会发光耶！', 'My tail is glowing!']
    ],
    build() {
      const Y = 0xfbe08a,
        C = 0xfff6dc,
        P = 0xffb3c6;
      const body = tm('starpuff-b', b => {
        b.add(G.sph, 0, 0.66, 0, 0.6, 0.58, 0.56, Y);
        b.add(G.sphM, 0, 0.55, 0.25, 0.4, 0.36, 0.32, C);
        for (const sx of [-1, 1]) {
          b.add(G.sphM, sx * 0.3, 1.2, -0.02, 0.2, 0.27, 0.08, Y, { rz: -sx * 0.35 });
          b.add(G.sphL, sx * 0.3, 1.2, 0.04, 0.13, 0.19, 0.03, P, { rz: -sx * 0.35 });
          b.add(G.sphL, sx * 0.18, 1.18, 0.18, 0.06, 0.09, 0.05, 0xfff0c0, { rz: sx * 0.5 });
        }
        b.add(STAR_G, 0, 1.1, 0.46, 0.09, 0.09, 0.09, 0xffc23a, { rx: -0.5, glow: 0.7 });
        b.add(G.sphL, 0, 0.73, 0.58, 0.035, 0.028, 0.03, 0x6a3a3a);
        tface(b, 0.84, 0.5, 1.2, { blush: 0x8ad9ec, eye: 0x2a2038 });
      });
      const tail = tpiv(
        0,
        0.5,
        -0.5,
        tm('starpuff-t', b => {
          b.add(G.sphM, 0, 0.12, -0.1, 0.16, 0.16, 0.16, Y);
          b.add(G.sphM, 0, 0.3, -0.2, 0.14, 0.14, 0.14, Y);
          b.add(G.sphM, 0, 0.46, -0.14, 0.12, 0.12, 0.12, Y);
          b.add(STAR_G, 0, 0.6, -0.06, 0.1, 0.1, 0.1, 0xffd65a, { glow: 1 });
        })
      );
      const ft = sx =>
        tpiv(
          sx * 0.22,
          0.14,
          0.08,
          tm('starpuff-f', b => b.add(G.sphM, 0, -0.06, 0.06, 0.15, 0.09, 0.2, C))
        );
      const ar = sx =>
        tpiv(
          sx * 0.5,
          0.66,
          0.12,
          tm('starpuff-a', b => b.add(G.sphM, 0, -0.08, 0.02, 0.09, 0.13, 0.09, Y))
        );
      return { body, legs: [ft(-1), ft(1)], arms: [ar(-1), ar(1)], tail, h: 1.45 };
    }
  },
  {
    id: 'mintbot',
    zh: '薄荷机械喵',
    en: 'Mintbot',
    gait: 'robot',
    aura: 0x7ff0d8,
    say: [
      ['哔哔！变身程序启动！', 'Beep boop! Transformation online!'],
      ['系统检测到：好多快乐。', 'Scan result: lots of joy detected.']
    ],
    build() {
      const M = 0x8fe0c8,
        D = 0x5fb8a4,
        N = 0x1c2a3c,
        Gd = 0xf2c14e;
      const body = tm('mintbot-b', b => {
        b.add(G.box, 0, 0.78, 0, 0.62, 0.5, 0.44, M);
        b.add(G.box, 0, 0.55, 0, 0.5, 0.08, 0.38, D);
        b.add(torusG(0.3, TAU, 5, 12), 0, 0.82, 0.23, 0.09, 0.09, 0.09, Gd, { glow: 0.3 });
        b.add(G.sphL, 0, 0.82, 0.24, 0.045, 0.045, 0.03, 0xff7a8a, { glow: 0.8 });
        b.add(G.cylL, 0, 1.06, 0, 0.12, 0.08, 0.12, D);
        b.add(G.box, 0, 1.38, 0, 0.82, 0.58, 0.62, M);
        b.add(G.box, 0, 1.36, 0.305, 0.66, 0.36, 0.03, N);
        for (const sx of [-1, 1]) {
          b.add(G.box, sx * 0.15, 1.39, 0.325, 0.11, 0.1, 0.02, 0x7ffcff, { glow: 1 });
          b.add(G.box, sx * 0.15 + 0.03, 1.42, 0.33, 0.03, 0.03, 0.01, 0xffffff, { glow: 1 });
          b.add(G.box, sx * 0.27, 1.29, 0.325, 0.07, 0.035, 0.02, 0xff9ab0, { glow: 0.7 });
          b.add(G.coneL, sx * 0.26, 1.79, 0, 0.15, 0.26, 0.12, M, { rz: -sx * 0.25 });
          b.add(G.coneL, sx * 0.26, 1.78, 0.03, 0.08, 0.16, 0.05, 0xffb3c6, { rz: -sx * 0.25 });
          b.add(G.cylL, sx * 0.43, 1.38, 0, 0.09, 0.04, 0.09, D, { rz: Math.PI / 2 });
          for (const k of [-1, 1]) b.add(G.box, sx * 0.36, 1.27 + k * 0.03, 0.3, 0.12, 0.012, 0.012, N);
        }
        b.add(torusG(0.25, Math.PI, 4, 10), 0, 1.27, 0.325, 0.05, 0.035, 0.02, 0x7ffcff, { rz: Math.PI, glow: 0.9 });
        b.add(G.cylL, 0.18, 1.77, -0.1, 0.015, 0.22, 0.015, 0x9aa4b0);
        b.add(G.sphL, 0.18, 1.9, -0.1, 0.055, 0.055, 0.055, 0xffc23a, { glow: 1 });
      });
      const tail = tpiv(
        0,
        0.7,
        -0.22,
        tm('mintbot-t', b => {
          for (let i = 0; i < 5; i++)
            b.add(G.sphL, 0, 0.05 + i * 0.07, -0.06 - i * 0.05, 0.055, 0.055, 0.055, i % 2 ? D : M);
          b.add(G.sphL, 0, 0.4, -0.3, 0.07, 0.07, 0.07, 0xffc23a, { glow: 0.8 });
        })
      );
      const leg = sx =>
        tpiv(
          sx * 0.16,
          0.5,
          0,
          tm('mintbot-l', b => {
            b.add(G.cylL, 0, -0.2, 0, 0.08, 0.36, 0.08, 0x9aa4b0);
            b.add(G.box, 0, -0.44, 0.06, 0.2, 0.12, 0.3, M);
          })
        );
      const arm = sx =>
        tpiv(
          sx * 0.4,
          0.96,
          0,
          tm('mintbot-a' + sx, b => {
            b.add(G.sphL, 0, 0, 0, 0.08, 0.08, 0.08, D);
            b.add(G.cylL, sx * 0.02, -0.2, 0, 0.06, 0.32, 0.06, 0x9aa4b0);
            b.add(G.sphM, sx * 0.02, -0.4, 0, 0.1, 0.1, 0.1, M);
          })
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], tail, h: 1.95 };
    }
  },
  {
    id: 'mossling',
    zh: '苔苔森灵',
    en: 'Mossling',
    gait: 'float',
    aura: 0xa8f07a,
    say: [
      ['树叶沙沙……我是森林的小精灵。', 'Rustle rustle, I am a little forest spirit.'],
      ['我身上长苔藓了，好软！', 'I am all soft and mossy!']
    ],
    build() {
      const Gr = 0x6dbb5a,
        L = 0x9ad86a,
        Dk = 0x3f8a3e;
      const body = tm('mossling-b', b => {
        b.add(G.sph, 0, 0.78, 0, 0.46, 0.6, 0.44, Gr);
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4,
            y = 0.45 + (i % 4) * 0.18;
          b.add(G.sphL, Math.cos(a) * 0.4, y, Math.sin(a) * 0.38, 0.1, 0.08, 0.06, i % 2 ? L : Dk, { jit: 0.2 });
        }
        b.add(G.sphM, 0, 0.92, 0.22, 0.32, 0.3, 0.24, 0xd8f0b0);
        tface(b, 0.98, 0.43, 1.05, { blush: 0xffa0a0, eye: 0x24301e });
        b.add(G.sphM, 0.02, 1.36, 0.02, 0.52, 0.06, 0.3, L, { rz: 0.18, rx: 0.1 });
        b.add(G.box, 0.02, 1.37, 0.02, 0.9, 0.012, 0.02, Dk, { rz: 0.18 });
        b.add(G.cylL, -0.06, 1.5, 0, 0.02, 0.2, 0.02, Dk, { rz: 0.2 });
        b.add(G.sphL, -0.14, 1.6, 0, 0.1, 0.03, 0.06, L, { rz: 0.5 });
        b.add(G.sphL, 0.02, 1.62, 0, 0.09, 0.03, 0.05, L, { rz: -0.6 });
        b.add(G.sphL, 0.2, 1.42, 0.12, 0.05, 0.05, 0.05, 0xffe07a, { glow: 0.8 });
      });
      const leg = sx =>
        tpiv(
          sx * 0.18,
          0.24,
          0.02,
          tm('mossling-l', b => {
            b.add(G.cylL, 0, -0.08, 0, 0.05, 0.14, 0.05, 0xf0e6cc);
            b.add(G.hemi, 0, -0.18, 0.02, 0.13, 0.09, 0.13, 0xe0503c);
            b.add(G.sphL, 0.05, -0.13, 0.08, 0.025, 0.02, 0.02, 0xffffff);
          })
        );
      const arm = sx =>
        tpiv(
          sx * 0.42,
          0.85,
          0,
          tm('mossling-a' + sx, b => {
            b.add(G.cylL, sx * 0.08, -0.12, 0, 0.025, 0.28, 0.025, 0x7a5232, { rz: sx * 0.6 });
            b.add(G.cylL, sx * 0.18, -0.2, 0.04, 0.018, 0.12, 0.018, 0x7a5232, { rz: -sx * 0.4 });
            b.add(G.sphL, sx * 0.2, -0.25, 0, 0.05, 0.025, 0.04, L);
          })
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], h: 1.65 };
    }
  },
  {
    id: 'comet',
    zh: '青焰少年',
    en: 'Comet Kid',
    gait: 'run',
    aura: 0x6fe8e8,
    say: [
      ['燃起来了！今天我是英雄！', 'Fired up! Today I am the hero!'],
      ['冲呀，向着星星前进！', 'Let us go, onward to the stars!']
    ],
    build() {
      const S = 0xffdcc0,
        H = 0x2fb8b0,
        W = 0xf6f4ee,
        Nv = 0x22305a,
        Gd = 0xf2c14e;
      const body = tm('comet-b', b => {
        b.add(G.cylT, 0, 0.82, 0, 0.27, 0.5, 0.2, W);
        b.add(G.box, 0, 0.82, 0.17, 0.12, 0.46, 0.04, Nv);
        b.add(G.box, 0, 0.6, 0, 0.56, 0.06, 0.42, Gd);
        b.add(STAR_G, 0, 0.9, 0.205, 0.06, 0.06, 0.06, Gd, { glow: 0.6 });
        for (const sx of [-1, 1]) b.add(G.box, sx * 0.14, 1.02, 0.15, 0.16, 0.16, 0.04, W, { rz: -sx * 0.5, rx: -0.3 });
        b.add(torusG(0.45, TAU, 6, 14), 0, 1.07, 0, 0.2, 0.2, 0.18, 0xff6a3c, { rx: Math.PI / 2 });
        b.add(G.box, -0.12, 0.95, -0.2, 0.1, 0.32, 0.04, 0xff6a3c, { rx: 0.5, rz: 0.2 });
        b.add(G.cylL, 0, 1.13, 0, 0.08, 0.1, 0.08, S);
        b.add(G.sph, 0, 1.45, 0, 0.37, 0.36, 0.34, S);
        tface(b, 1.42, 0.33, 1.25, {
          eye: 0x16323a,
          iris: 0x2fc0c0,
          ew: 1.05,
          eh: 1.25,
          brow: 0x1e6e6a,
          browA: -0.3,
          blush: 0xffa08a
        });
        for (let i = 0; i < 9; i++) {
          const a = -1.1 + i * 0.28;
          b.add(G.coneL, Math.sin(a) * 0.3, 1.62 + Math.cos(a) * 0.1, -0.06 - Math.abs(a) * 0.08, 0.12, 0.46, 0.12, H, {
            rz: -a * 0.9,
            rx: -0.4
          });
        }
        for (let i = 0; i < 5; i++) {
          const a = -0.9 + i * 0.45;
          b.add(G.coneL, Math.sin(a) * 0.18, 1.68, 0.2, 0.09, 0.28, 0.09, H, { rz: Math.PI - a * 0.5, rx: 0.5 });
        }
        b.add(G.sphM, 0, 1.62, -0.06, 0.36, 0.24, 0.33, H);
      });
      const leg = sx =>
        tpiv(
          sx * 0.12,
          0.44,
          0,
          tm('comet-l', b => {
            b.add(G.cylL, 0, -0.16, 0, 0.08, 0.3, 0.08, Nv);
            b.add(G.sphL, 0, -0.36, 0.05, 0.1, 0.08, 0.16, 0xd8382c);
            b.add(G.box, 0, -0.41, 0.05, 0.18, 0.03, 0.3, W);
          })
        );
      const arm = sx =>
        tpiv(
          sx * 0.3,
          0.98,
          0,
          tm('comet-a' + sx, b => {
            b.add(G.cylL, 0, -0.2, 0, 0.075, 0.38, 0.075, W);
            b.add(G.box, 0, -0.32, 0, 0.16, 0.04, 0.16, Gd);
            b.add(G.sphM, 0, -0.43, 0, 0.085, 0.085, 0.085, 0x2a2a32);
          })
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], h: 1.95 };
    }
  },
  {
    id: 'starlet',
    zh: '星愿魔法少女',
    en: 'Lilac Starlet',
    gait: 'twirl',
    aura: 0xe6a8ff,
    say: [
      ['以星星之名，送你一个心愿！', 'In the name of the stars, a wish for you!'],
      ['裙子转起来好漂亮～', 'Look how my skirt twirls!']
    ],
    build() {
      const S = 0xffe2cc,
        Hl = 0xb79be8,
        Pk = 0xffa8c8,
        W = 0xfff8fc,
        Rb = 0xff6fa8;
      const body = tm('starlet-b', b => {
        b.add(G.cone, 0, 0.5, 0, 0.5, 0.62, 0.5, Pk);
        b.add(torusG(0.3, TAU, 6, 18), 0, 0.2, 0, 0.47, 0.47, 0.47, W, { rx: Math.PI / 2 });
        b.add(G.cylT, 0, 0.9, 0, 0.2, 0.32, 0.17, W);
        b.add(G.box, 0, 0.78, 0, 0.42, 0.05, 0.36, Rb);
        b.add(STAR_G, 0, 0.95, 0.18, 0.06, 0.06, 0.06, 0xffd65a, { glow: 0.8 });
        b.add(G.cone, 0, 0.74, -0.08, 0.36, 0.5, 0.22, 0xfff0fa, { rx: 0.12 });
        for (const sx of [-1, 1]) b.add(G.sphM, sx * 0.22, 1.02, 0, 0.09, 0.07, 0.09, W);
        b.add(G.cylL, 0, 1.1, 0, 0.07, 0.08, 0.07, S);
        b.add(G.sph, 0, 1.43, 0, 0.35, 0.34, 0.32, S);
        tface(b, 1.4, 0.31, 1.25, { eye: 0x2a1e3a, iris: 0x9a6ae0, eh: 1.3, blush: 0xff9ab8 });
        b.add(G.sphM, 0, 1.54, -0.04, 0.37, 0.3, 0.35, Hl);
        for (let i = 0; i < 5; i++) b.add(G.sphL, -0.2 + i * 0.1, 1.6, 0.25, 0.09, 0.12, 0.06, Hl, { rx: 0.3 });
        for (const sx of [-1, 1]) {
          b.add(G.sphM, sx * 0.4, 1.12, -0.05, 0.13, 0.42, 0.13, Hl, { rz: sx * 0.15 });
          b.add(G.sphM, sx * 0.42, 0.75, -0.05, 0.09, 0.15, 0.09, Hl);
          b.add(G.sphM, sx * 0.42, 1.66, 0, 0.16, 0.1, 0.06, Rb, { rz: sx * 0.5 });
          b.add(G.sphM, sx * 0.28, 1.72, 0, 0.14, 0.09, 0.06, Rb, { rz: -sx * 0.4 });
          b.add(G.sphL, sx * 0.35, 1.68, 0.02, 0.05, 0.05, 0.05, 0xffd65a, { glow: 0.6 });
        }
      });
      const leg = sx =>
        tpiv(
          sx * 0.1,
          0.34,
          0,
          tm('starlet-l', b => {
            b.add(G.cylL, 0, -0.1, 0, 0.06, 0.22, 0.06, S);
            b.add(G.sphL, 0, -0.26, 0.04, 0.08, 0.08, 0.13, W);
          })
        );
      const arm = sx =>
        tpiv(
          sx * 0.24,
          0.98,
          0,
          tm('starlet-a' + sx, b => {
            b.add(G.cylL, 0, -0.18, 0, 0.05, 0.34, 0.05, S);
            b.add(G.cylL, 0, -0.3, 0, 0.065, 0.06, 0.065, W);
            b.add(G.sphL, 0, -0.37, 0, 0.06, 0.06, 0.06, S);
          })
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], h: 1.85 };
    }
  },
  {
    id: 'toffee',
    zh: '太妃狗狗',
    en: 'Toffee Pup',
    gait: 'walk',
    aura: 0xffc27a,
    say: [
      ['汪！我的耳朵好长好软！', 'Woof! My ears are so long and floppy!'],
      ['想一起去散步吗？', 'Want to go for a walk together?']
    ],
    build() {
      const Cr = 0xc8874a,
        Cm = 0xfbe6c8,
        Dk = 0x7a4a2a;
      const body = tm('toffee-b', b => {
        b.add(G.sph, 0, 0.62, 0, 0.36, 0.42, 0.32, Cr);
        b.add(G.sphM, 0, 0.58, 0.15, 0.24, 0.3, 0.2, Cm);
        b.add(G.box, 0, 0.94, 0.12, 0.36, 0.06, 0.2, 0xd23a3a, { rx: 0.2 });
        b.add(G.cone, 0, 0.86, 0.25, 0.16, 0.18, 0.03, 0xd23a3a, { rx: Math.PI });
        b.add(G.sph, 0, 1.3, 0.02, 0.42, 0.38, 0.38, Cr);
        b.add(G.sphM, 0, 1.2, 0.3, 0.22, 0.15, 0.16, Cm);
        b.add(G.sphL, 0, 1.27, 0.44, 0.07, 0.05, 0.05, 0x2a1a1a);
        b.add(G.sphL, 0.02, 1.29, 0.48, 0.02, 0.015, 0.01, 0xffffff, { glow: 0.5 });
        tface(b, 1.36, 0.33, 1.15, { eye: 0x2a1a14, blush: 0xff9a8a, mouth: false });
        b.add(torusG(0.25, Math.PI, 4, 10), 0, 1.14, 0.4, 0.05, 0.04, 0.03, 0x5a2030, { rz: Math.PI });
        b.add(G.sphL, 0, 1.1, 0.4, 0.035, 0.04, 0.02, 0xff7a8a);
        b.add(G.sphL, 0.16, 1.48, 0.24, 0.08, 0.06, 0.04, Dk);
      });
      const ear = sx =>
        tpiv(
          sx * 0.36,
          1.5,
          0,
          tm('toffee-e', b => b.add(G.sphM, 0, -0.24, 0, 0.12, 0.3, 0.07, Dk))
        );
      const tail = tpiv(
        0,
        0.6,
        -0.3,
        tm('toffee-t', b => {
          b.add(G.cylL, 0, 0.12, -0.05, 0.04, 0.26, 0.04, Cr, { rx: -0.5 });
          b.add(G.sphL, 0, 0.24, -0.12, 0.06, 0.06, 0.06, Cm);
        })
      );
      const leg = sx =>
        tpiv(
          sx * 0.15,
          0.32,
          0,
          tm('toffee-l', b => {
            b.add(G.cylL, 0, -0.12, 0, 0.08, 0.24, 0.08, Cr);
            b.add(G.sphM, 0, -0.27, 0.05, 0.11, 0.07, 0.15, Cm);
          })
        );
      const arm = sx =>
        tpiv(
          sx * 0.33,
          0.82,
          0,
          tm('toffee-a', b => {
            b.add(G.cylL, 0, -0.14, 0, 0.065, 0.26, 0.065, Cr);
            b.add(G.sphL, 0, -0.29, 0, 0.08, 0.08, 0.08, Cm);
          })
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], tail, ears: [ear(-1), ear(1)], h: 1.7 };
    }
  },
  {
    id: 'jelly',
    zh: '莓莓果冻',
    en: 'Berry Jelly',
    gait: 'wobble',
    aura: 0xff8fc0,
    say: [
      ['Q弹Q弹，抖一抖！', 'Wibble wobble, jiggle jiggle!'],
      ['头上的樱桃是我的帽子。', 'The cherry on top is my hat.']
    ],
    build() {
      const Pk = 0xff8fb8,
        Lt = 0xffc0d8;
      const body = tm('jelly-b', b => {
        b.add(G.box, 0, 0.6, 0, 0.9, 0.86, 0.86, Pk);
        b.add(G.box, 0, 0.6, 0, 0.84, 0.92, 0.8, Pk);
        b.add(G.box, 0, 0.6, 0, 0.96, 0.8, 0.8, Pk);
        b.add(G.box, 0, 1.03, 0, 0.8, 0.04, 0.76, Lt);
        b.add(G.box, -0.28, 0.86, 0.44, 0.1, 0.22, 0.01, 0xffffff, { glow: 0.7 });
        b.add(G.box, -0.28, 0.72, 0.44, 0.1, 0.05, 0.01, 0xffffff, { glow: 0.7 });
        tface(b, 0.66, 0.45, 1.3, { eye: 0x5a1a3a, blush: 0xff5a8a });
        b.add(G.sphM, 0.06, 1.16, 0, 0.13, 0.13, 0.13, 0xd8203a);
        b.add(G.sphL, 0.1, 1.2, 0.07, 0.035, 0.035, 0.02, 0xffffff, { glow: 0.8 });
        b.add(G.cylL, 0.1, 1.32, -0.02, 0.012, 0.2, 0.012, 0x3f8a3e, { rz: -0.4 });
        b.add(G.sphL, 0.18, 1.38, 0, 0.07, 0.025, 0.04, 0x6dbb5a, { rz: -0.3 });
      });
      const leg = sx =>
        tpiv(
          sx * 0.22,
          0.17,
          0.05,
          tm('jelly-l', b => b.add(G.sphM, 0, -0.07, 0.04, 0.13, 0.1, 0.17, Lt))
        );
      const arm = sx =>
        tpiv(
          sx * 0.5,
          0.62,
          0.05,
          tm('jelly-a', b => b.add(G.sphM, 0, -0.08, 0, 0.08, 0.14, 0.08, Lt))
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], h: 1.35 };
    }
  },
  {
    id: 'pumpkin',
    zh: '南瓜骑士',
    en: 'Sir Pumpkin',
    gait: 'march',
    aura: 0xffa94a,
    say: [
      ['南瓜骑士，前来守护小镇！', 'Sir Pumpkin, here to guard the town!'],
      ['我的盾牌上有一颗星星。', 'My shield has a star on it.']
    ],
    build() {
      const O = 0xf08a2a,
        Od = 0xc8641c,
        Sv = 0xa8b4c8,
        Gn = 0x3f8a3e;
      const body = tm('pumpkin-b', b => {
        b.add(G.cylT, 0, 0.82, 0, 0.28, 0.46, 0.22, Sv);
        b.add(G.box, 0, 0.84, 0.2, 0.24, 0.32, 0.04, Od);
        b.add(STAR_G, 0, 0.86, 0.225, 0.06, 0.06, 0.06, 0xffd65a, { glow: 0.5 });
        b.add(G.box, 0, 0.6, 0, 0.6, 0.07, 0.46, 0x6a4a2a);
        b.add(G.cone, 0, 0.66, -0.18, 0.4, 0.6, 0.1, 0x2d7a4e, { rx: 0.12 });
        for (const sx of [-1, 1]) b.add(G.hemi, sx * 0.28, 1.02, 0, 0.17, 0.13, 0.17, O);
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          b.add(G.sphM, Math.sin(a) * 0.2, 1.42, Math.cos(a) * 0.18, 0.22, 0.36, 0.22, i % 2 ? O : Od);
        }
        b.add(G.sph, 0, 1.42, 0, 0.4, 0.34, 0.36, O);
        b.add(G.box, 0, 1.42, 0.35, 0.46, 0.09, 0.04, 0x2a1a14);
        for (const sx of [-1, 1]) b.add(G.sphL, sx * 0.12, 1.42, 0.37, 0.05, 0.035, 0.02, 0xffe07a, { glow: 1 });
        b.add(G.cylL, 0, 1.8, 0, 0.05, 0.12, 0.05, 0x6a5a2a, { rz: 0.2 });
        b.add(G.sphL, 0.12, 1.86, 0, 0.14, 0.03, 0.07, Gn, { rz: -0.4 });
        b.add(G.sphL, -0.06, 1.9, 0, 0.1, 0.02, 0.05, Gn, { rz: 0.6 });
      });
      const leg = sx =>
        tpiv(
          sx * 0.13,
          0.44,
          0,
          tm('pumpkin-l', b => {
            b.add(G.cylL, 0, -0.16, 0, 0.09, 0.3, 0.09, Sv);
            b.add(G.box, 0, -0.38, 0.04, 0.17, 0.12, 0.26, 0x5a5a6a);
          })
        );
      const arm = sx =>
        tpiv(
          sx * 0.34,
          0.98,
          0,
          tm('pumpkin-a' + sx, b => {
            b.add(G.cylL, 0, -0.18, 0, 0.07, 0.36, 0.07, Sv);
            b.add(G.sphM, 0, -0.39, 0, 0.09, 0.09, 0.09, 0x5a5a6a);
            if (sx < 0) {
              b.add(G.cyl, -0.1, -0.3, 0.05, 0.26, 0.05, 0.26, 0x8a5a2e, { rz: Math.PI / 2 });
              b.add(torusG(0.12, TAU, 4, 16), -0.13, -0.3, 0.05, 0.26, 0.26, 0.26, 0xf2c14e, { ry: Math.PI / 2 });
              b.add(STAR_G, -0.14, -0.3, 0.05, 0.1, 0.1, 0.06, 0xffd65a, { ry: -Math.PI / 2, glow: 0.5 });
            } else {
              b.add(G.box, 0, -0.45, 0.25, 0.05, 0.05, 0.5, 0xb88a5a);
              b.add(G.box, 0, -0.45, 0.02, 0.18, 0.04, 0.04, 0xf2c14e);
            }
          })
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], h: 1.95 };
    }
  },
  {
    id: 'noodle',
    zh: '面条先生',
    en: 'Mr. Noodle',
    gait: 'bounce',
    aura: 0xfff0b0,
    say: [
      ['嘿哈！跟着节拍弹一弹！', 'Hey ho! Bounce along to the beat!'],
      ['我的胳膊像面条一样软。', 'My arms are bendy as noodles.']
    ],
    build() {
      const K = 0x2a2a34,
        Cm = 0xfbeedd;
      const body = tm('noodle-b', b => {
        b.add(G.sph, 0, 1.0, 0, 0.42, 0.62, 0.4, K);
        b.add(G.sphM, 0, 1.12, 0.17, 0.32, 0.36, 0.26, Cm);
        for (const sx of [-1, 1]) {
          b.add(G.sphM, sx * 0.1, 1.24, 0.38, 0.06, 0.13, 0.04, 0x15151a);
          b.add(G.box, sx * 0.1 + 0.025, 1.29, 0.41, 0.025, 0.06, 0.01, 0xffffff, { glow: 0.7, rz: 0.3 });
        }
        b.add(torusG(0.25, Math.PI, 4, 12), 0, 1.07, 0.4, 0.12, 0.08, 0.05, 0x3a1a1a, { rz: Math.PI });
        b.add(G.sphL, 0, 1.15, 0.43, 0.04, 0.03, 0.03, 0x15151a);
        b.add(G.sphL, -0.08, 0.68, 0.36, 0.1, 0.06, 0.04, 0xd23a3a, { rz: 0.3 });
        b.add(G.sphL, 0.08, 0.68, 0.36, 0.1, 0.06, 0.04, 0xd23a3a, { rz: -0.3 });
        b.add(G.sphL, 0, 0.68, 0.38, 0.04, 0.04, 0.04, 0xb02030);
        b.add(G.cyl, 0, 1.62, 0, 0.36, 0.04, 0.36, K);
        b.add(G.cyl, 0, 1.86, 0, 0.24, 0.46, 0.24, K);
        b.add(G.cyl, 0, 1.7, 0, 0.25, 0.08, 0.25, 0xd23a3a);
      });
      const leg = sx =>
        tpiv(
          sx * 0.16,
          0.5,
          0,
          tm('noodle-l', b => {
            b.add(G.cylL, 0, -0.2, 0, 0.035, 0.4, 0.035, K);
            b.add(G.sphM, 0, -0.42, 0.08, 0.13, 0.09, 0.2, 0x7a3a1a);
            b.add(G.sphL, 0.03, -0.38, 0.18, 0.04, 0.025, 0.03, 0xffffff, { glow: 0.4 });
          })
        );
      const arm = sx => {
        const up = tpiv(
          sx * 0.38,
          1.0,
          0,
          tm('noodle-u', b => b.add(G.cylL, 0, -0.13, 0, 0.03, 0.26, 0.03, K))
        );
        const lo = tpiv(
          0,
          -0.26,
          0,
          tm('noodle-lo', b => {
            b.add(G.cylL, 0, -0.13, 0, 0.03, 0.26, 0.03, K);
            b.add(G.sphM, 0, -0.3, 0, 0.1, 0.1, 0.1, Cm);
            b.add(torusG(0.3, TAU, 4, 10), 0, -0.22, 0, 0.07, 0.07, 0.07, Cm, { rx: Math.PI / 2 });
          })
        );
        up.add(lo);
        up.userData.lo = lo;
        return up;
      };
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], h: 2.05 };
    }
  },
  {
    id: 'ribbit',
    zh: '忍者呱呱',
    en: 'Ninja Ribbit',
    gait: 'hop',
    aura: 0x9af08a,
    say: [
      ['呱！忍法·变身之术！', 'Ribbit! Secret leaf-hop technique!'],
      ['嘘，我在悄悄巡逻。', 'Shh, I am on a quiet patrol.']
    ],
    build() {
      const Gr = 0x5fbf4a,
        Bl = 0xf4f0a8,
        Pu = 0x7a4ab8;
      const body = tm('ribbit-b', b => {
        b.add(G.sph, 0, 0.66, 0, 0.52, 0.5, 0.46, Gr);
        b.add(G.sphM, 0, 0.56, 0.22, 0.36, 0.32, 0.26, Bl);
        for (const sx of [-1, 1]) {
          b.add(G.sphM, sx * 0.24, 1.12, 0.12, 0.17, 0.17, 0.17, Gr);
          b.add(G.sphM, sx * 0.24, 1.14, 0.22, 0.12, 0.13, 0.1, 0xffffff);
          b.add(G.sphM, sx * 0.24, 1.14, 0.3, 0.065, 0.075, 0.04, 0x15151a);
          b.add(G.sphL, sx * 0.24 + 0.025, 1.17, 0.335, 0.02, 0.02, 0.01, 0xffffff, { glow: 0.9 });
          b.add(G.sphL, sx * 0.36, 0.84, 0.34, 0.07, 0.035, 0.02, 0xff8fa8);
        }
        b.add(torusG(0.22, TAU, 6, 20), 0, 1.08, 0.04, 0.48, 0.42, 0.44, Pu, { rx: Math.PI / 2 });
        b.add(torusG(0.3, Math.PI, 4, 14), 0, 0.86, 0.4, 0.2, 0.08, 0.06, 0x2a4a1e, { rz: Math.PI });
        b.add(G.box, 0, 0.98, -0.42, 0.08, 0.08, 0.08, Pu);
        b.add(STAR_G, 0.22, 0.72, -0.44, 0.1, 0.1, 0.05, 0xb8c4d4, { rz: 0.3 });
      });
      const tie = tpiv(
        0,
        0.98,
        -0.44,
        tm('ribbit-t', b => {
          b.add(G.box, 0.07, -0.15, -0.08, 0.07, 0.3, 0.02, Pu, { rz: -0.2, rx: 0.4 });
          b.add(G.box, -0.07, -0.17, -0.08, 0.07, 0.34, 0.02, Pu, { rz: 0.25, rx: 0.45 });
        })
      );
      const leg = sx =>
        tpiv(
          sx * 0.3,
          0.28,
          -0.05,
          tm('ribbit-l' + sx, b => {
            b.add(G.sphM, sx * 0.05, -0.05, 0, 0.14, 0.2, 0.2, Gr);
            b.add(G.sphM, sx * 0.08, -0.23, 0.12, 0.13, 0.05, 0.2, Gr);
          })
        );
      const arm = sx =>
        tpiv(
          sx * 0.44,
          0.72,
          0.1,
          tm('ribbit-a', b => {
            b.add(G.cylL, 0, -0.13, 0, 0.05, 0.24, 0.05, Gr);
            b.add(G.sphL, 0, -0.27, 0.02, 0.07, 0.05, 0.07, Bl);
          })
        );
      return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], tail: tie, h: 1.35 };
    }
  }
];
/* a toy goes back into the box when its ten seconds are over, and is taken out again for the next person */
const BOX = [];
export function toonBuild(def) {
  let T = BOX.find(q => q.def === def && !q.g.parent);
  if (!T) BOX.push((T = make(def)));
  T.ph = T.t = 0;
  T.body.scale.setScalar(1);
  T.toy.wake();
  return T;
}
function make(def) {
  const toy = (sewing = plush()),
    m = def.build(),
    g = new THREE.Group();
  g.name = 'toon:' + def.id;
  const body = new THREE.Group();
  body.add(m.body);
  g.add(body);
  for (const a of m.arms) body.add(a);
  if (m.tail) body.add(m.tail);
  if (m.ears) for (const e of m.ears) body.add(e);
  for (const l of m.legs) g.add(l);
  /* the glow around them, and two little stars circling */
  const aura = wandSprite(WAND_GLOW_TEX, def.aura, m.h * 1.5);
  aura.position.y = m.h * 0.5;
  aura.material.opacity = 0.55;
  g.add(aura);
  const orbs = [0, 1, 2].map(i => {
    const s = wandSprite(WAND_STAR_TEX, i === 1 ? 0xffffff : def.aura, 0.32);
    g.add(s);
    return s;
  });
  return { def, g, toy, body, arms: m.arms, legs: m.legs, tail: m.tail, ears: m.ears, aura, orbs, h: m.h, ph: 0, t: 0 };
}

/* ---------- the toon's own little animation (runs in place of the usual one) ---------- */
export function toonAnim(dt, c, far) {
  const T = WAND.toons.get(c);
  if (!T) return;
  T.t += dt;
  T.toy.wake();
  const t = T.t,
    g = T.def.gait;
  if (c.waveT > 0) c.waveT -= dt;
  if (c.hopT > 0) c.hopT -= dt;
  if (c.talkT > 0) c.talkT -= dt;
  if (c.happyT > 0) c.happyT -= dt;
  /* the aura breathes and two stars circle */
  const pul = 0.5 + 0.5 * Math.sin(t * 4);
  T.aura.material.opacity = 0.32 + 0.22 * pul;
  T.aura.scale.setScalar(T.h * (1.35 + 0.12 * pul));
  for (let i = 0; i < T.orbs.length; i++) {
    const a = t * 2.2 + (i * TAU) / 3;
    T.orbs[i].position.set(Math.cos(a) * 0.62, 0.3 + ((t * 0.45 + i / 3) % 1) * T.h, Math.sin(a) * 0.62);
    T.orbs[i].material.opacity = 0.5 + 0.5 * Math.sin(t * 6 + i);
  }
  if (far) return;
  const moving = c.speed > 0.15,
    s = clamp(c.speed / 4, 0, 1.6);
  if (moving) T.ph += dt * (5 + c.speed * 1.9);
  const sw = Math.sin(T.ph);
  let by = 0,
    brx = 0,
    brz = 0,
    bry = 0,
    sy = 1,
    sxz = 1,
    legA = moving ? sw * 0.6 : 0,
    armA = moving ? -sw * 0.7 : Math.sin(t * 2.1) * 0.05,
    armZ = 0.25,
    legLift = 0;
  switch (g) {
    case 'hop':
      if (moving) {
        const h = Math.abs(Math.sin(T.ph * 0.5));
        by = h * 0.32;
        legA = -h * 0.6;
        legLift = h * 0.05;
        sy = 1 + (h - 0.5) * 0.12;
        sxz = 1 - (h - 0.5) * 0.06;
      } else {
        sy = 1 + Math.sin(t * 3) * 0.025;
      }
      break;
    case 'robot':
      by = moving ? Math.abs(sw) * 0.04 : 0;
      legA = moving ? sw * 0.5 : 0;
      armA = moving ? -sw * 0.5 : 0;
      bry = moving ? sw * 0.06 : Math.sin(t * 0.9) * 0.15;
      break;
    case 'float':
      by = 0.16 + Math.sin(t * 2.2) * 0.07;
      legA = Math.sin(t * 2.2 + 1) * 0.18;
      armA = Math.sin(t * 2.2) * 0.3;
      armZ = 0.45 + Math.sin(t * 2.2) * 0.15;
      brz = Math.sin(t * 1.1) * 0.06;
      break;
    case 'run':
      by = moving ? Math.abs(sw) * 0.08 : Math.sin(t * 2) * 0.01;
      brx = moving ? 0.12 + s * 0.08 : 0;
      legA = moving ? sw * 0.85 : 0;
      armA = moving ? -sw * 1.0 : Math.sin(t * 2) * 0.05;
      armZ = moving ? 0.2 : 0.15;
      break;
    case 'twirl':
      by = moving ? Math.abs(sw) * 0.05 : Math.sin(t * 2) * 0.012;
      brz = moving ? sw * 0.06 : Math.sin(t * 1.4) * 0.05;
      armZ = 0.45;
      legA = moving ? sw * 0.45 : 0;
      break;
    case 'wobble': {
      const w = moving ? Math.abs(Math.sin(T.ph * 0.6)) : 0.3 + 0.3 * Math.sin(t * 5);
      by = moving ? w * 0.18 : 0;
      sy = 1 + Math.sin(t * 9) * 0.05 - (moving ? (1 - w) * 0.08 : 0);
      sxz = 1 - (sy - 1) * 0.6;
      legA = moving ? sw * 0.4 : 0;
      armA = Math.sin(t * 9) * 0.2;
      armZ = 0.5;
      break;
    }
    case 'march':
      by = moving ? Math.abs(sw) * 0.06 : 0;
      legA = moving ? sw * 0.7 : 0;
      armA = moving ? -sw * 0.9 : 0;
      armZ = 0.12;
      break;
    case 'bounce': {
      const bt = Math.abs(Math.sin(moving ? T.ph : t * 4.2));
      by = bt * 0.12;
      sy = 1 + (bt - 0.5) * 0.06;
      legA = moving ? sw * 0.55 : 0;
      armA = moving ? -sw * 0.9 : Math.sin(t * 4.2) * 0.4;
      armZ = 0.35;
      break;
    }
    default:
      by = moving ? Math.abs(sw) * 0.07 : Math.sin(t * 2) * 0.01;
      bry = moving ? sw * 0.08 : 0;
  }
  /* the happy spin when they first change, and any hop */
  if (t < 0.7) {
    const u = t / 0.7;
    bry += u * TAU;
    by += Math.sin(u * Math.PI) * 0.45;
  }
  if (c.hopT > 0) by += Math.sin((1 - c.hopT / 0.45) * Math.PI) * 0.28;
  const k = 1 - Math.exp(-14 * dt);
  const B = T.body;
  B.position.y += (by - B.position.y) * k;
  B.rotation.x += (brx - B.rotation.x) * k;
  B.rotation.z += (brz - B.rotation.z) * k;
  B.rotation.y = t < 0.7 ? bry : B.rotation.y + (bry - B.rotation.y) * k;
  B.scale.set(sxz, sy, sxz);
  T.legs[0].rotation.x += (legA - T.legs[0].rotation.x) * k;
  T.legs[1].rotation.x += (-legA - T.legs[1].rotation.x) * k;
  T.legs[0].position.y = T.legs[0].userData.y0 + Math.max(0, by * 0.6) + Math.max(0, -sw) * legLift;
  T.legs[1].position.y = T.legs[1].userData.y0 + Math.max(0, by * 0.6) + Math.max(0, sw) * legLift;
  let al = armA,
    ar = -armA,
    alz = -armZ,
    arz = armZ;
  if (c.waveT > 0) {
    arz = 2.55 + Math.sin(t * 13) * 0.35;
    ar = -0.15;
  }
  T.arms[0].rotation.x += (al - T.arms[0].rotation.x) * k;
  T.arms[1].rotation.x += (ar - T.arms[1].rotation.x) * k;
  T.arms[0].rotation.z += (alz - T.arms[0].rotation.z) * k;
  T.arms[1].rotation.z += (arz - T.arms[1].rotation.z) * k;
  for (const a of T.arms)
    if (a.userData.lo)
      a.userData.lo.rotation.x = g === 'bounce' ? -0.5 - Math.sin(t * 4.2 + a.position.x * 3) * 0.4 : 0;
  if (T.tail) T.tail.rotation.y = Math.sin(t * (T.def.id === 'toffee' ? 14 : 5)) * (T.def.id === 'toffee' ? 0.6 : 0.25);
  if (T.ears)
    for (const e of T.ears) {
      e.rotation.x = -by * 1.4 + Math.sin(t * 3) * 0.05;
      e.rotation.z = (e.position.x > 0 ? 1 : -1) * (0.15 + Math.abs(sw) * 0.15);
    }
}
