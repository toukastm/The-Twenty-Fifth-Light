import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import { RECIPIENT } from '../../config/card.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, Batch, G, IS_SMALL, MAT, TAU, angWrap, clamp, damp, lerp, mulberry32 } from '../../core/kit.js';
import { scene } from '../../world/map.js';
import { canvas, renderer } from '../../engine/renderer.js';
import { A, Vec } from '../../engine/lighting.js';
import { canvasTex } from '../../world/christmas-tree.js';
import { CHARS, Char } from '../../characters/character.js';
import { joy, keys, player } from '../../player/input.js';
import { ADD_MAT, SOFT_MAT, _fy, pointPool } from '../../fx/particles.js';
import { cardBus, cel, jingle, noise, ok, sfxBus, tone } from '../../audio/sound.js';
import { NOTE, musicUI, toggleMute } from '../../audio/music.js';
import { RUNNER_TIPS, SLEIGH } from '../../spectacle/sleigh.js';
import { _sq, _sv, gallop, reinsUpdate, seatWorld, sleighPose } from '../../spectacle/spectacle.js';
import { byDevice, glyph, onDevice } from '../../ui/device.js';
import { STORY, ease, esc, marks, tween, until, wait } from '../clock.js';
import { altCam, setAlt } from '../stage.js';
import { bars, cap, capEl, fade, ffEl } from '../dialogue.js';
import { save } from '../save.js';
import { LANDS, WISHES } from '../script-lines.js';
import { at, chord, glimSound, hohoho, rnd } from '../score.js';
import { _gv } from '../glim.js';
import { CAST } from '../cast.js';

/* =====================================================================================
   chapter five: the whole world. Its houses stand where the strokes of one name would fall.
   ===================================================================================== */
export const WORLD = (() => {
  let S = null,
    cam,
    houses = [],
    NAME = null,
    HW = 150,
    DZ = 0,
    W = 0,
    X0 = 0,
    chars = [],
    lands = [],
    litA = [],
    lit = 0,
    pts,
    sparks,
    gifts = [],
    moonW,
    hemiW,
    glowW,
    skyW,
    running = false,
    sx = 0,
    sy = 0,
    sz = 0,
    vz = 0,
    vy = 0,
    speed = 14,
    tunei = 0,
    thrown = 0,
    cool = 0,
    spV,
    spI = 0,
    top = 0,
    end = 0;
  const H = 300,
    SP = 13.6;
  const MATW = new THREE.MeshLambertMaterial({ vertexColors: true });
  MATW.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;attribute float aLit;varying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow*aLit;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow*1.35;'
      );
  };
  /* read the name off a canvas: which metres of the ground belong to a letter.
    A name of several words stands in rows, one word under the other, so it stays large on a narrow screen;
    a short one keeps a real word space. Spaces never become a land of their own. */
  function rowsOf(text) {
    const w = text.normalize('NFC').trim().split(/\s+/),
      len = a => marks(a.join('')).length,
      n = len(w);
    if (w.length < 2 || n < 8) return [w.join(' ')];
    const R = Math.min(w.length, n > 21 ? 3 : 2);
    let best = null,
      bl = 1e9;
    const go = (i, left, out) => {
      if (left === 1) {
        const o = [...out, w.slice(i).join(' ')],
          m = Math.max(...o.map(s => marks(s).length));
        if (m < bl) {
          bl = m;
          best = o;
        }
        return;
      }
      for (let j = i + 1; j <= w.length - left + 1; j++) go(j, left - 1, [...out, w.slice(i, j).join(' ')]);
    };
    go(0, R, []);
    return best;
  }
  function letters(text) {
    const rows = rowsOf(text),
      c = document.createElement('canvas');
    let px = 320,
      g = c.getContext('2d', { willReadFrequently: true });
    const FONT = p => 'bold ' + p + 'px Georgia,"Songti SC","Noto Serif CJK SC","STSong",serif';
    const lay = p => {
      g.font = FONT(p);
      return rows.map(r => {
        let x = 0;
        const ch = [];
        for (const q of marks(r)) {
          if (!q.trim()) {
            x += p * 0.34;
            continue;
          }
          const w = g.measureText(q).width;
          ch.push({ q, x, w });
          x += w + p * 0.16;
        }
        return { ch, w: Math.max(1, x - p * 0.16) };
      });
    };
    let L = lay(px),
      total = Math.max(...L.map(r => r.w));
    if (total > 7000) {
      px = Math.max(90, Math.floor((px * 7000) / total));
      L = lay(px);
      total = Math.max(...L.map(r => r.w));
    }
    const pitch = px * 1.1;
    c.width = Math.ceil(total + 40);
    c.height = Math.ceil(px * 1.5 + pitch * (rows.length - 1));
    g = c.getContext('2d', { willReadFrequently: true });
    g.font = FONT(px);
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#fff';
    L.forEach((r, i) => {
      r.o = 20 + (total - r.w) / 2;
      for (const h of r.ch) g.fillText(h.q, r.o + h.x, px * 1.08 + i * pitch);
    });
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let y0 = c.height,
      y1 = 0;
    for (let y = 0; y < c.height; y++)
      for (let q = 0; q < c.width; q += 3)
        if (d[(y * c.width + q) * 4 + 3] > 128) {
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    const half = [150, 262, 372][rows.length - 1],
      k = (half * 2) / Math.max((60 * px) / 320, y1 - y0),
      Wm = c.width * k,
      main = L.reduce((a, r) => (r.w > a.w ? r : a));
    return {
      rows,
      half,
      list: main.ch.map(h => h.q),
      spans: main.ch.map(h => [(main.o + h.x) * k - Wm / 2, (main.o + h.x + h.w) * k - Wm / 2]),
      W: Wm,
      k,
      at: (wx, wz) => {
        const q = Math.round((wx + Wm / 2) / k),
          y = Math.round(wz / k + (y0 + y1) / 2);
        return q >= 0 && y >= 0 && q < c.width && y < c.height && d[(y * c.width + q) * 4 + 3] > 128;
      }
    };
  }
  const landOf = x => {
    for (let i = 0; i < lands.length; i++)
      if (x < lands[i].x1 + (i + 1 < lands.length ? (lands[i + 1].x0 - lands[i].x1) / 2 : 1e9)) return i;
    return lands.length - 1;
  };
  const PAL = [
    [0xdfe8fb, 0xb9c8ea],
    [0x49655f, 0x2d4a55],
    [0xc99f6b, 0xa97a52],
    [0xd5e0ee, 0x8fa6b4],
    [0x59607c, 0x41465f],
    [0x8d8a4e, 0x6b6238]
  ];
  /* one set of houses per land: [near variant, other variant] */
  const HOUSE = [
    () =>
      [0, 1].map(v => {
        const b = new Batch();
        b.add(G.box, 0, 2.1, 0, 6.4, 4.2, 5.4, v ? 0x7d5238 : 0x93643f);
        b.add(G.box, 0, 0.5, 0, 6.7, 1, 5.7, 0x8f939e);
        b.add(G.prism, 0, 4.1, 0, 8.4, 3.6, 7, 0x5c3b2c);
        b.add(G.prism, 0, 4.55, 0, 8.8, 3.7, 7.2, 0xf1f5ff);
        for (const x of [-1.7, 0, 1.7])
          for (const z of [-2.75, 2.75]) b.add(G.box, x, 2.3, z, 1, 1.2, 0.1, 0xffc46a, { glow: 1.5 });
        for (const x of [-3.25, 3.25]) b.add(G.box, x, 2.3, 0, 0.1, 1.2, 1.6, 0xffc46a, { glow: 1.5 });
        b.add(G.box, 0, 5.2, 3.4, 1.1, 1, 0.5, 0xffc46a, { glow: 1.3 });
        b.add(G.box, 2, 7, -1, 0.9, 2.6, 0.9, 0x77727c);
        b.add(G.box, 2, 8.4, -1, 1.1, 0.3, 1.1, 0xf4f7ff);
        return b.geo();
      }),
    () =>
      [0, 1].map(v => {
        const b = new Batch(),
          L = v ? 8.4 : 6.6;
        b.add(G.box, 0, 2, 0, L, 4, 5, 0xe9ebe6);
        b.add(G.box, 0, 0.35, 0, L + 0.8, 0.7, 5.8, 0x6d747a);
        b.add(G.prism, 0, 3.9, 0, L + 1.6, 2.1, 7, 0x2e343e);
        for (const s of [-1, 1]) {
          b.add(G.box, s * (L / 2 + 0.65), 4.5, 3.2, 0.5, 0.5, 1, 0x2e343e, { rx: -0.5 });
          b.add(G.box, s * (L / 2 + 0.65), 4.5, -3.2, 0.5, 0.5, 1, 0x2e343e, { rx: 0.5 });
          b.add(G.box, s * L * 0.5, 3.2, 0, 0.3, 3.6, 5.2, 0xe9ebe6);
        }
        b.add(G.prism, 0, 4.35, 0, L + 0.6, 1.75, 5, 0xdce4f2);
        for (const x of [-2, 0, 2]) b.add(G.box, x, 1.9, 2.55, 1.1, 1.8, 0.1, 0xffb860, { glow: 1.4 });
        b.add(G.box, 0, 2, -2.55, 3.4, 1.4, 0.1, 0xffb860, { glow: 1.2 });
        for (const x of [-L / 2 + 0.5, L / 2 - 0.5]) {
          b.add(G.sphL, x, 3, 3.2, 0.5, 0.6, 0.5, 0xff3b2a, { glow: 1.8 });
          b.add(G.box, x, 2.2, 3.2, 0.16, 0.5, 0.16, 0xffcf5a, { glow: 1 });
        }
        return b.geo();
      }),
    () =>
      [0, 1].map(v => {
        const b = new Batch();
        b.add(G.box, 0, 2, 0, 6.6, 4, 6.2, 0xd9b27c);
        b.add(G.box, 0, 4.1, 0, 7, 0.4, 6.6, 0xc79a64);
        if (!v) {
          b.add(G.cyl, 0, 4.6, 0, 2.4, 0.9, 2.4, 0xe4c694);
          b.add(G.hemi, 0, 5, 0, 2.5, 2.6, 2.5, 0x4f9c9a);
          b.add(G.sphL, 0, 7.8, 0, 0.3, 0.5, 0.3, 0xf2c14e, { glow: 0.8 });
        } else {
          b.add(G.box, 1.4, 5.5, 1, 3, 2.6, 3.2, 0xe0bd88);
          for (const x of [-3, 3]) for (const z of [-2.8, 2.8]) b.add(G.box, x, 4.6, z, 0.6, 0.8, 0.6, 0xc79a64);
        }
        for (const x of [-1.9, 0, 1.9])
          for (const z of [-3.15, 3.15]) {
            b.add(G.box, x, 1.9, z, 0.9, 1.5, 0.1, 0xffb45a, { glow: 1.5 });
            b.add(G.sphL, x, 2.65, z, 0.45, 0.45, 0.06, 0xffb45a, { glow: 1.5 });
          }
        for (const z of [-1.3, 1.3])
          for (const x of [-3.35, 3.35]) b.add(G.box, x, 2, z, 0.1, 1.4, 0.8, 0xffb45a, { glow: 1.5 });
        return b.geo();
      }),
    () =>
      [0, 1].map(v => {
        const b = new Batch();
        if (v) {
          b.add(G.cylT, 0, 5, 0, 2, 10, 2, 0xf4f2ee);
          for (const y of [2, 5, 8]) b.add(G.cyl, 0, y, 0, 1.95 - y * 0.03, 1, 1.95 - y * 0.03, 0xc23b34);
          b.add(G.cyl, 0, 10.4, 0, 1.5, 1.4, 1.5, 0xffe29a, { glow: 2 });
          b.add(G.cone, 0, 11.8, 0, 1.9, 1.5, 1.9, 0x8e2a28);
          b.add(G.box, 2.6, 1.3, 0, 3, 2.6, 3.4, 0xb33a32);
          b.add(G.prism, 2.6, 2.6, 0, 3.8, 1.6, 4, 0xf0f4fb);
          b.add(G.box, 2.6, 1.4, 1.75, 1, 1, 0.1, 0xffc46a, { glow: 1.5 });
        } else {
          b.add(G.box, 0, 2.2, 0, 6.2, 3.2, 5, 0xb33a32);
          for (const x of [-2.6, 2.6]) for (const z of [-2, 2]) b.add(G.cylL, x, 0.2, z, 0.18, 1.8, 0.18, 0x5a4636);
          b.add(G.prism, 0, 3.75, 0, 7.6, 2.9, 6.2, 0x343b46);
          b.add(G.prism, 0, 4.2, 0, 7.8, 2.8, 6.3, 0xeef3fc);
          for (const x of [-1.9, 0, 1.9])
            for (const z of [-2.55, 2.55]) {
              b.add(G.box, x, 2.3, z, 1.25, 1.35, 0.06, 0xf6f4ee);
              b.add(G.box, x, 2.3, z * 1.01, 0.95, 1.05, 0.1, 0xffc46a, { glow: 1.5 });
            }
          b.add(G.box, -3.15, 2.2, 0, 0.1, 1.1, 1.4, 0xffc46a, { glow: 1.5 });
          b.add(G.box, 3.15, 2.2, 0, 0.1, 1.1, 1.4, 0xffc46a, { glow: 1.5 });
        }
        return b.geo();
      }),
    () =>
      [0, 1].map(v => {
        const b = new Batch(),
          h = v ? 13 : 21,
          w = v ? 7.4 : 6;
        b.add(G.box, 0, h / 2, 0, w, h, w, v ? 0x55607e : 0x454d6b);
        b.add(G.box, 0, h + 0.3, 0, w + 0.4, 0.6, w + 0.4, 0x39405a);
        if (!v) {
          b.add(G.box, 0, h + 2, 0, w * 0.6, 3, w * 0.6, 0x4b5474);
          b.add(G.cylL, 0, h + 5, 0, 0.1, 4, 0.1, 0x8a90a8);
          b.add(G.sphL, 0, h + 7, 0, 0.3, 0.3, 0.3, 0xff5a4a, { glow: 2 });
        } else b.add(G.box, 0, h + 0.7, 0, w, 0.3, w, 0xe8eefa);
        for (let y = 2; y < h - 1; y += 2.3)
          for (const q of [-1, 0, 1]) {
            const s = (w / 3.2) * q;
            for (const [x, z, a, c] of [
              [s, w / 2 + 0.05, 1.1, 0.1],
              [s, -w / 2 - 0.05, 1.1, 0.1],
              [w / 2 + 0.05, s, 0.1, 1.1],
              [-w / 2 - 0.05, s, 0.1, 1.1]
            ])
              if ((Math.round(y * 7 + q * 5 + x * 3 + z) & 3) !== 1)
                b.add(G.box, x, y, z, a, 1.25, c, (y + q) % 2 < 1 ? 0xffd48a : 0xffc06a, { glow: 1.4 });
          }
        return b.geo();
      }),
    () =>
      [0, 1].map(v => {
        const b = new Batch(),
          r = v ? 2.5 : 3.2;
        b.add(G.cyl, 0, 1.5, 0, r, 3, r, 0xa56a42);
        b.add(G.cyl, 0, 1.2, 0, r + 0.06, 0.5, r + 0.06, 0xe2c28a);
        b.add(G.cone, 0, 4.3, 0, r * 1.45, 3, r * 1.45, 0xb99a55);
        b.add(G.box, 0, 1.3, r, 1.2, 2.2, 0.2, 0xffae55, { glow: 1.5 });
        b.add(G.box, r, 1.7, 0, 0.2, 0.8, 0.8, 0xffae55, { glow: 1.4 });
        b.add(G.box, -r, 1.7, 0, 0.2, 0.8, 0.8, 0xffae55, { glow: 1.4 });
        b.add(G.sphL, r + 1.6, 0.4, 2, 0.5, 0.6, 0.5, 0xff8a3a, { glow: 1.8 });
        return b.geo();
      })
  ];
  const TREE = [
    () => {
      const b = new Batch();
      b.add(G.cylL, 0, 1, 0, 0.35, 2, 0.35, 0x4b3326);
      for (let k = 0; k < 3; k++) {
        b.add(G.coneL, 0, 3 + k * 2.1, 0, 2.5 - k * 0.6, 3.2, 2.5 - k * 0.6, 0x244d3f);
        b.add(G.coneL, 0, 3.5 + k * 2.1, 0, 2.1 - k * 0.55, 2.4, 2.1 - k * 0.55, 0xe7eefc);
      }
      return b.geo();
    },
    () => {
      const b = new Batch();
      b.add(G.cylL, 0, 2, 0, 0.3, 4, 0.3, 0x4a3c30);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        b.add(G.sphL, Math.cos(a) * 1.5, 4 - 0.5 * (i % 2), Math.sin(a) * 1.5, 1.1, 2, 1.1, 0x3d6a58);
      }
      b.add(G.sphL, 0, 5, 0, 1.9, 1.4, 1.9, 0x4a7a64);
      return b.geo();
    },
    () => {
      const b = new Batch();
      b.add(G.cylL, 0.3, 2.8, 0, 0.26, 5.8, 0.26, 0x8a6a45, { rz: -0.1 });
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        b.add(G.sphL, 0.6 + Math.cos(a) * 1.5, 5.6 - 0.4, Math.sin(a) * 1.5, 1.6, 0.16, 0.42, 0x4f7a48, {
          ry: -a,
          rz: -0.35
        });
      }
      return b.geo();
    },
    () => {
      const b = new Batch();
      b.add(G.sphL, 0, 0.6, 0, 2, 1.4, 1.7, 0x6f7b86);
      b.add(G.sphL, 0, 1.5, 0, 1.7, 0.6, 1.4, 0xeaf0fa);
      b.add(G.sphL, 1.8, 0.3, 0.6, 1, 0.8, 1, 0x616c78);
      return b.geo();
    },
    () => {
      const b = new Batch();
      b.add(G.cylL, 0, 1.4, 0, 0.16, 2.8, 0.16, 0x3b3138);
      b.add(G.sphL, 0, 4, 0, 1.5, 1.8, 1.5, 0x2f5a4a);
      b.add(G.sphL, 0, 5.2, 0, 1.2, 0.6, 1.2, 0xe4ecfa);
      return b.geo();
    },
    () => {
      const b = new Batch();
      b.add(G.cylL, 0, 1.8, 0, 0.24, 3.6, 0.24, 0x6b4a30);
      b.add(G.sphL, 0, 4, 0, 3, 0.6, 3, 0x5f7a3a);
      b.add(G.sphL, 1.4, 4.6, 0.8, 1.8, 0.45, 1.8, 0x6d8a44);
      return b.geo();
    }
  ];
  const n3 = (x, z) => (A.utils.fbm3 ? A.utils.fbm3(x, z, 3.3, 3) : 0.5 + 0.25 * Math.sin(x * 3.1) * Math.cos(z * 2.7));
  let near = null;
  function ground(x, z) {
    const az = Math.max(0, Math.abs(z) - DZ),
      l = landOf(x),
      t = lands[l]?.type ?? 0,
      m = near ? near(x, z) : 1,
      n = n3(x * 0.012, z * 0.012) - 0.5,
      f = n3(x * 0.045 + 9, z * 0.045) - 0.5;
    if (t === 0)
      return m * (18 * Math.max(0, n + 0.18) + f * 5) + Math.pow(clamp((az - 190) / 230, 0, 1), 1.4) * 150 * (n + 0.75);
    if (t === 1) return m * (n * 9 + f * 3) - m * 1.5 + Math.pow(clamp((az - 240) / 200, 0, 1), 1.3) * 40 * (n + 0.7);
    if (t === 2)
      return (
        m * (Math.pow(Math.abs(Math.sin(x * 0.021 + z * 0.013 + n * 3)), 1.6) * 9 + f * 2) +
        Math.pow(clamp((az - 230) / 200, 0, 1), 1.2) * 36 * (n + 0.7)
      );
    if (t === 3) return m * -7.5 + (1 - m) * 0.8 + f * 2 * (1 - m) + (m > 0.95 ? Math.max(0, n - 0.16) * 70 : 0);
    if (t === 4) return (1 - m) * 0.2 + m * (f * 1.5) + Math.pow(clamp((az - 260) / 200, 0, 1), 1.3) * 30;
    return m * (n * 7 + f * 2) + Math.pow(clamp((az - 250) / 200, 0, 1), 1.3) * 30 * (n + 0.7);
  }
  function build() {
    if (S) return;
    const L = (NAME = letters(RECIPIENT));
    W = L.W;
    HW = L.half;
    DZ = HW - 150;
    lands = L.spans.map(([a, b], i) => ({ x0: a, x1: b, type: i % LANDS.length, n: 0, lit: 0, said: false }));
    X0 = -W / 2;
    S = new THREE.Scene();
    const sky0 = 0x0a1436;
    S.background = new THREE.Color(sky0);
    S.fog = new THREE.FogExp2(0x2a2f68, 0.00135);
    cam = altCam(52, 0.5, 4200);
    hemiW = new THREE.HemisphereLight(0x8ba3ee, 0x232046, 0.74);
    S.add(hemiW);
    glowW = new THREE.PointLight(0xffc27a, 26, 15, 1.4);
    S.add(glowW);
    moonW = new THREE.DirectionalLight(0xa6c0ff, 0.82);
    moonW.position.set(-0.5, 0.8, -0.6);
    S.add(moonW);
    skyW = A.createWinterSky(1900);
    S.add(skyW);
    /* houses: a loose hand-scattered fill of every stroke */
    const cell = new Map(),
      key = (x, z) => Math.round(x / SP) + ',' + Math.round(z / SP),
      r = mulberry32(1224);
    const far = (x, z) => {
      const i = Math.round(x / SP),
        j = Math.round(z / SP);
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++)
          for (const h of cell.get(i + a + ',' + (j + b)) || [])
            if (Math.hypot(h.x - x, h.z - z) < SP * 0.93) return false;
      return true;
    };
    for (let pass = 0; pass < 3; pass++)
      for (let x = X0; x < -X0; x += SP * 0.5)
        for (let z = -HW * 1.24; z < HW * 1.24; z += SP * 0.5) {
          const px = x + (r() - 0.5) * SP * 0.45,
            pz = z + (r() - 0.5) * SP * 0.45;
          if (!L.at(px, pz) || !L.at(px + 3, pz) || !L.at(px - 3, pz) || !far(px, pz)) continue;
          const h = {
            x: px,
            z: pz,
            i: houses.length,
            land: landOf(px),
            lit: 0,
            k: 0,
            n: [],
            v: r() < 0.24 ? 1 : 0,
            ry: (Math.floor(r() * 4) * Math.PI) / 2 + (r() - 0.5) * 0.5,
            d: 1e9
          };
          houses.push(h);
          const q = key(px, pz);
          cell.has(q) ? cell.get(q).push(h) : cell.set(q, [h]);
        }
    for (const h of houses) {
      lands[h.land].n++;
      for (const o of houses)
        if (o !== h && Math.abs(o.x - h.x) < 21 && Math.hypot(o.x - h.x, o.z - h.z) < 20.5) h.n.push(o);
    }
    for (let i = 0; i < lands.length; i++)
      if (lands[i].type === 3) {
        let c = 0;
        for (const h of houses)
          if (h.land === i && h.v) {
            if (c++) h.v = 0;
          }
      }
    const grid = new Map();
    for (const h of houses) {
      const a = Math.floor(h.x / 30),
        b = Math.floor(h.z / 30);
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const q = (a + i) * 1000 + b + j;
          (grid.get(q) || grid.set(q, []).get(q)).push(h);
        }
    }
    near = (x, z) => {
      let d = 1e9;
      for (const h of grid.get(Math.floor(x / 30) * 1000 + Math.floor(z / 30)) || [])
        d = Math.min(d, Math.hypot(h.x - x, h.z - z));
      return A.utils.smooth ? A.utils.smooth(9, 30, d) : clamp((d - 9) / 21, 0, 1);
    };
    /* terrain, with the colours of each land running into the next */
    const tw = W + 900,
      td = 920 + DZ * 2,
      nx = Math.round(tw / 9.5),
      nz = Math.round(td / 9.6),
      geo = new THREE.PlaneGeometry(tw, td, nx, nz).rotateX(-Math.PI / 2),
      P_ = geo.attributes.position,
      col = new Float32Array(P_.count * 3),
      c1 = new THREE.Color(),
      c2 = new THREE.Color(),
      c3 = new THREE.Color();
    for (let i = 0; i < P_.count; i++) {
      const x = P_.getX(i),
        z = P_.getZ(i),
        y = ground(x, z);
      P_.setY(i, y);
      const l = landOf(x),
        t = lands[l].type,
        k = clamp(n3(x * 0.03, z * 0.03) * 1.6 - 0.3, 0, 1);
      c1.setHex(PAL[t][0]);
      c2.setHex(PAL[t][1]);
      c1.lerp(c2, k);
      for (const o of [l - 1, l + 1])
        if (lands[o]) {
          const edge = o < l ? (lands[o].x1 + lands[l].x0) / 2 : (lands[l].x1 + lands[o].x0) / 2,
            q = clamp(0.5 - Math.abs(x - edge) / 46, 0, 0.5);
          if (q > 0) {
            c3.setHex(PAL[lands[o].type][0]);
            c1.lerp(c3, q);
          }
        }
      if (y > 26) c1.lerp(c3.setHex(0xe9f0ff), clamp((y - 26) / 30, 0, 1));
      col.set([c1.r, c1.g, c1.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    S.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(tw + 16000, 18000).rotateX(-Math.PI / 2),
      new THREE.MeshPhongMaterial({ color: 0x14305a, shininess: 70, specular: 0x6f8cc8 })
    );
    sea.position.y = -2.1;
    S.add(sea);
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      s3 = new Vec(),
      p3 = new Vec();
    for (let i = 0; i < lands.length; i++) {
      const gs = HOUSE[lands[i].type]();
      gs.forEach((g, v) => {
        const list = houses.filter(h => h.land === i && h.v === v);
        if (!list.length) return;
        const at = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1).setUsage(
          THREE.DynamicDrawUsage
        );
        g.setAttribute('aLit', at);
        const im = new THREE.InstancedMesh(g, MATW, list.length);
        list.forEach((h, j) => {
          const s = 0.92 + r() * 0.3;
          h.y = ground(h.x, h.z);
          im.setMatrixAt(
            j,
            m.compose(
              p3.set(h.x, h.y - 0.3, h.z),
              q.setFromAxisAngle(_fy, h.ry),
              s3.set(s, s * (lands[i].type === 4 ? 0.7 + r() * 0.8 : 1), s)
            )
          );
          h.at = at;
          h.j = j;
          h.s = s;
          h.im = im;
        });
        im.computeBoundingSphere();
        S.add(im);
        litA.push(at);
      });
      const tg = TREE[lands[i].type](),
        tl = [],
        a = lands[i].x0 - 60,
        b = lands[i].x1 + 60;
      for (let k = 0; k < 420 && tl.length < (IS_SMALL ? 90 : 170); k++) {
        const x = lerp(a, b, r()),
          z = lerp(-260 - DZ, 260 + DZ, r());
        if (landOf(x) !== i || near(x, z) < 0.75) continue;
        const y = ground(x, z);
        if (y < -1.4 || y > 60) continue;
        tl.push([x, y, z]);
      }
      if (tl.length) {
        const im = new THREE.InstancedMesh(tg, MAT, tl.length);
        tl.forEach(([x, y, z], j) => {
          const s = 1 + r() * 1.1;
          im.setMatrixAt(j, m.compose(p3.set(x, y - 0.2, z), q.setFromAxisAngle(_fy, r() * 6), s3.set(s, s, s)));
        });
        im.computeBoundingSphere();
        S.add(im);
      }
    }
    const FAR_MAT = ADD_MAT.clone();
    FAR_MAT.uniforms = SOFT_MAT.uniforms;
    FAR_MAT.vertexShader = FAR_MAT.vertexShader.replace(/vA=a\*exp\([^;]*;/, 'vA=a;');
    pts = pointPool(houses.length, FAR_MAT, [1, 0.56, 0.2]);
    S.add(pts.pts);
    houses.forEach((h, i) => {
      pts.p[i * 3] = h.x;
      pts.p[i * 3 + 1] = h.y + 4;
      pts.p[i * 3 + 2] = h.z;
      pts.s[i] = 19;
    });
    pts.g.attributes.position.needsUpdate = pts.g.attributes.sz.needsUpdate = true;
    sparks = pointPool(900, ADD_MAT, [1, 0.85, 0.5]);
    S.add(sparks.pts);
    spV = new Float32Array(900 * 4);
    const bx = new Batch();
    bx.add(G.box, 0, 0, 0, 1.5, 1.5, 1.5, 0xd8342c);
    bx.add(G.box, 0, 0, 0, 1.56, 1.56, 0.3, 0xffd56a, { glow: 0.5 });
    bx.add(G.box, 0, 0, 0, 0.3, 1.56, 1.56, 0xffd56a, { glow: 0.5 });
    for (const k of [-1, 1]) bx.add(G.sphL, k * 0.3, 0.9, 0, 0.34, 0.2, 0.2, 0xffd56a, { rz: k * 0.5, glow: 0.5 });
    const bg = bx.geo();
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Mesh(bg, MAT);
      g.visible = false;
      S.add(g);
      gifts.push({ g, on: false, p: g.position, v: new Vec(), t: 0, h: null });
    }
    speed = clamp((W + 260) / Math.min(112, Math.max(58, lands.length * 15.5)), 11, 26);
    NAME.box = houses.reduce(
      (b, h) => ({
        x0: Math.min(b.x0, h.x),
        x1: Math.max(b.x1, h.x),
        z0: Math.min(b.z0, h.z),
        z1: Math.max(b.z1, h.z)
      }),
      { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }
    );
    vigBuild();
  }
  const spG = new Float32Array(900).fill(1);
  function spark(x, y, z, vx, vy, vz, life, size, c, g = 1) {
    const i = spI++ % 900,
      s = sparks;
    spG[i] = g;
    s.p.set([x, y, z], i * 3);
    s.c.set(c, i * 3);
    s.s[i] = size;
    spV.set([vx, vy, vz, life], i * 4);
    s.a[i] = 1;
  }
  /* every light remembers who it came from: your hand, or Glim's. Kindness that spreads from a house keeps the name of the one who started it */
  function light(h, hop, delay = 0, by = 'glim') {
    if (h.lit || h.d <= delay) return;
    h.d = delay;
    h.hop = hop;
    h.by = by;
  }
  function chain(dt) {
    for (const h of houses) {
      if (!h.lit && h.d < 1e8) {
        h.d -= dt;
        if (h.d <= 0) {
          h.lit = 1;
          h.d = 0;
          lit++;
          lands[h.land].lit++;
          if (F()) F()[h.by === 'you' ? 'you' : 'glim']++;
          if (h.hop > 0)
            for (const o of h.n)
              if (!o.lit && o.d > 1e8 && !o.hold) {
                o.d = rnd(0.1, 0.24);
                o.hop = h.hop - 1;
                o.by = h.by;
              }
          if (ok() && Math.random() < 0.22)
            cel(NOTE(['C6', 'D6', 'E6', 'G6', 'A6'][Math.floor(Math.random() * 5)]), 0, 0.012, 0.8, cardBus);
        }
      }
      if (h.k < h.lit) {
        h.k = Math.min(1, h.k + dt * 2.4);
        h.at.array[h.j] = h.k;
        h.at.needsUpdate = true;
        const f = h.k < 1 ? 1.35 : 1;
        pts.a[h.i] = h.k * 0.7 * f;
      } else if (h.lit) pts.a[h.i] = (0.7 + 0.3 * top + 0.07 * Math.sin(clk * 1.7 + h.i)) * (h.dim || 1);
    }
    pts.g.attributes.a.needsUpdate = true;
  }
  let clk = 0;
  const N = [
    'E5',
    'G5',
    'A5',
    'G5',
    'E5',
    'D5',
    'E5',
    'G5',
    'D5',
    'C5',
    'E5',
    'G5',
    'A5',
    'G5',
    'E5',
    'D5',
    'C5',
    'D5',
    'E5',
    'G5',
    'C6',
    'B5',
    'A5',
    'G5',
    'A5',
    'E5',
    'G5',
    'F5',
    'A5',
    'C6',
    'G5',
    'E5',
    'D5',
    'B4',
    'C5'
  ];
  const F = () => STORY.fly,
    now = () => speed * pace * (STORY.fast && !V.busy ? 2.6 : 1),
    lead = () => Math.sqrt((2 * Math.max(6, sy - 4)) / 26) + 0.25;
  let pace = 1,
    seq = 0,
    help = 'off',
    idleT = 0,
    missRun = 0,
    askN = 0,
    gT = 0,
    guideH = null,
    camFrom = null;
  const helping = () => help === 'on' || STORY.fast;
  /* the dark window a gift would reach if it were let go now */
  function aim() {
    const T = lead(),
      lx = sx + now() * T * 0.9,
      lz = sz + vz * 0.3;
    let b = null,
      bd = 64;
    if (guideH && !guideH.lit && Math.abs(guideH.x - lx) < 62 && Math.abs(guideH.z - lz) < 96) return guideH;
    for (const h of houses) {
      if (h.lit || (h.claim && clk - h.claim < 3)) continue;
      const d = Math.hypot((h.x - lx) * 0.75, h.z - lz);
      if (d < bd) {
        bd = d;
        b = h;
      }
    }
    return b;
  }
  /* Glim can reach further, and goes for the darkest corner still ahead */
  function glimAim() {
    let b = null,
      bs = 1e9;
    const lx = sx + now() * 1.5;
    for (const h of houses) {
      if (h.lit || h.d < 1e8 || (h.claim && clk - h.claim < 3)) continue;
      const dx = h.x - lx;
      if (dx < -24 || dx > 130) continue;
      const s = Math.abs(dx - 30) * 0.5 + Math.abs(h.z - sz) * 0.22;
      if (s < bs) {
        bs = s;
        b = h;
      }
    }
    return b;
  }
  /* the first gift is pointed at one window that can actually be reached */
  function guideStep() {
    if (!F() || F().first || V.busy) {
      guideH = null;
      return;
    }
    if (guideH && !guideH.lit && guideH.x > sx + now() * lead() * 0.9 - 50) return;
    guideH = null;
    let bs = 1e9;
    const lx = sx + now() * lead() * 0.9;
    for (const h of houses) {
      if (h.lit || h.x < lx - 10) continue;
      const s = h.x - lx + Math.abs(h.z - sz) * 1.5;
      if (s < bs) {
        bs = s;
        guideH = h;
      }
    }
  }
  const wishNow = () => WISHES.find(q => q.id === STORY.bless[seq % Math.max(1, STORY.bless.length)]);
  function toss(by = 'you') {
    if (!running || cool > 0 || V.busy) return false;
    const mine = by === 'you',
      h = mine ? aim() : glimAim();
    if (!mine && !h) return false;
    const f = gifts.find(g => !g.on);
    if (!f) return false;
    cool = mine ? 0.34 : 0.2;
    f.on = true;
    f.t = 0;
    f.by = by;
    f.w = wishNow();
    seq++;
    f.g.visible = true;
    f.g.scale.setScalar(mine ? 1 : 0.72);
    if (mine && ++F().throws > 3) document.body.classList.add('flown'); // you know how by now
    f.n = F().throws;
    if (mine) {
      idleT = 0;
      player.castT = 0.55;
      if (help === 'ask') answer(false, true);
    }
    f.p.set(sx - 1, sy - 1, sz + rnd(-0.8, 0.8));
    f.v.set(now() * 0.9, 3, vz * 0.35);
    f.h = h;
    if (h) h.claim = clk;
    f.T = Math.max(lead(), h ? Math.hypot(h.x - sx, h.z - sz) / 70 : 0);
    if (ok()) {
      tone(mine ? 660 : 990, at(), 0.12, 0.04, 'triangle', sfxBus);
      noise(at(), 0.18, 0.04, 2200, 'bandpass', sfxBus);
    }
    hudStep(true);
    return true;
  }
  const tagEl = $('#tags');
  function tag(x, y, z, txt, cls = '') {
    const v = new Vec(x, y, z).project(cam);
    if (v.z > 1) return;
    const e = document.createElement('span');
    e.textContent = txt;
    e.className = cls;
    e.style.left = (v.x * 0.5 + 0.5) * 100 + '%';
    e.style.top = (-v.y * 0.5 + 0.5) * 100 + '%';
    tagEl.append(e);
    setTimeout(() => e.remove(), 2300);
  }
  function hit(f) {
    f.on = false;
    f.g.visible = false;
    const p = f.p;
    for (let k = 0; k < 34; k++) {
      const a = rnd(0, TAU),
        u = rnd(2, 9);
      spark(
        p.x,
        p.y + 1,
        p.z,
        Math.cos(a) * u,
        rnd(4, 15),
        Math.sin(a) * u,
        rnd(0.8, 1.7),
        rnd(1, 2.6),
        k % 3 ? [1, 0.82, 0.42] : [1, 0.5, 0.4]
      );
    }
    let h = f.h;
    if (h && h.lit) {
      /* somebody got there first: take it to the nearest window that is still dark */ let b = null,
        bd = 46;
      for (const o of houses)
        if (!o.lit && o.d > 1e8) {
          const d = Math.hypot(o.x - p.x, o.z - p.z);
          if (d < bd) {
            bd = d;
            b = o;
          }
        }
      h = b;
    }
    if (h && !h.lit) {
      const mine = f.by === 'you',
        w = f.w;
      F()[mine ? 'hits' : 'helped']++;
      if (mine) missRun = 0;
      if (F().first) tag(h.x, h.y + 14, h.z, w ? w.zh : '圣诞快乐', mine ? '' : 'g');
      if (ok()) {
        cel(NOTE(N[tunei % N.length]), 0, 0.12, 2, cardBus);
        cel(NOTE(N[tunei % N.length]) / 2, 0.01, 0.06, 2, cardBus);
        jingle(0.05, 0, cardBus);
      }
      tunei++;
      if (!F().first) {
        F().first = { wish: w ? w.id : '', by: f.by, at: f.n };
        save();
        firstLight(h, f.by, w);
      } else light(h, 7, 0, f.by);
    } else if (houses.some(o => o.lit && Math.hypot(o.x - p.x, o.z - p.z) < 34)) {
      /* a street that is already bright: one present more, and nobody minds */ if (f.by === 'you') F().extra++;
      if (ok()) cel(NOTE('C6'), 0, 0.04, 1, cardBus);
    } else {
      if (ok()) noise(at(), 0.2, 0.05, 700, 'lowpass', sfxBus);
      if (f.by === 'you' && !f.h) {
        F().misses++;
        missRun++;
        if (missRun === 1 && !F().first)
          tip('还差一点。等光圈落到窗上再投。', 'Not quite. Wait until the ring is on a window.');
      }
    }
  }

  /* ---------- the first window ----------
    Whoever's door the first gift reaches, something happens there, and it depends on the wish inside. */
  const V = { busy: false, open: 0, w: 0, g: null };
  const LOOK = [() => CAST.baker.c.look, () => ({ ...CAST.kid.c.look, scale: 0.74 }), () => CAST.lady.c.look];
  function vigBuild() {
    const g = (V.g = new THREE.Group());
    g.visible = false;
    S.add(g);
    const k = new Batch();
    k.add(G.box, 0, 1.28, -0.02, 1.62, 2.66, 0.2, 0x4b2f20);
    k.add(G.box, 0, 0.09, 0.5, 2.1, 0.18, 1, 0xdbe2f0);
    k.add(G.box, 0, 2.72, 0.34, 2.1, 0.14, 0.9, 0x5c3b2c);
    k.add(G.box, 0, 2.84, 0.36, 2.2, 0.12, 0.96, 0xf1f5ff);
    const fr = k.mesh(MAT);
    fr.matrixAutoUpdate = true;
    g.add(fr);
    V.inn = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.3), new THREE.MeshBasicMaterial({ color: 0xffcf86 }));
    V.inn.position.set(0, 1.28, 0.09);
    g.add(V.inn);
    V.leaf = new THREE.Group();
    V.leaf.position.set(-0.62, 0.13, 0.12);
    const b = new Batch();
    b.add(G.box, 0.62, 1.15, 0, 1.24, 2.3, 0.08, 0x8d2c26);
    b.add(G.sphL, 1.08, 1.1, 0.07, 0.05, 0.05, 0.05, 0xf2c14e);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      b.add(
        G.sphL,
        0.62 + Math.cos(a) * 0.27,
        1.62 + Math.sin(a) * 0.27,
        0.08,
        0.09,
        0.09,
        0.06,
        i % 4 ? 0x2f6d4c : 0xd23a3a
      );
    }
    const lf = b.mesh(MAT);
    lf.matrixAutoUpdate = true;
    V.leaf.add(lf);
    g.add(V.leaf);
    V.L = new THREE.PointLight(0xffb868, 0, 19, 1.5);
    S.add(V.L);
    V.steps = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.17, 10).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x4c5f9a,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
      }),
      96
    );
    V.steps.count = 0;
    V.steps.frustumCulled = false;
    S.add(V.steps);
    V.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 0.35, 34, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd98a,
        map: canvasTex(4, 128, (g, w, h) => {
          const q = g.createLinearGradient(0, 0, 0, h);
          q.addColorStop(0, '#000');
          q.addColorStop(0.55, '#666');
          q.addColorStop(1, '#fff');
          g.fillStyle = q;
          g.fillRect(0, 0, w, h);
        }),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    V.beam.visible = false;
    S.add(V.beam);
    V.who = LOOK.map(f => {
      const c = new Char(f());
      CHARS.splice(CHARS.indexOf(c), 1);
      scene.remove(c.root);
      S.add(c.root);
      c.root.visible = false;
      return c;
    });
  }
  const EXT = [
    [3.2, 2.7],
    [3.7, 2.5],
    [3.3, 3.1],
    [3.1, 2.5],
    [3.5, 3.5],
    [3.2, 3.2]
  ];
  /* which side of the house to film: the door in front, the neighbour's window beside it, and nothing in the way */
  function staging(h) {
    const e = EXT[lands[h.land].type],
      s = h.s || 1,
      nar = innerWidth < innerHeight,
      ns = [...h.n]
        .sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))
        .filter(o => !o.lit);
    let best = null,
      bs = -1e9;
    for (let k = 0; k < 4; k++) {
      const a = h.ry + (k * Math.PI) / 2,
        nx = Math.sin(a),
        nz = Math.cos(a),
        off = (k % 2 ? e[0] : e[1]) * s + 0.06,
        dx = h.x + nx * off,
        dz = h.z + nz * off;
      for (const q of [0, 0.35, -0.35, 0.7, -0.7, 1, -1])
        for (const [R, Hc] of nar
          ? [
              [17, 7],
              [16, 10.5]
            ]
          : [
              [13.5, 5.4],
              [14, 8],
              [12.5, 11]
            ]) {
          const cx = dx + Math.sin(a + q) * R,
            cz = dz + Math.cos(a + q) * R;
          let block = 0;
          for (const o of houses) {
            const D = Math.hypot(o.x - h.x, o.z - h.z);
            if (o === h || D > 34) continue;
            for (let i = 0; i <= 10; i++) {
              const t = i / 10,
                x = lerp(cx, dx, t),
                z = lerp(cz, dz, t),
                y = lerp(Hc, 1.5, t);
              if (Math.hypot(o.x - x, o.z - z) < 5.4 && y < 8.4) block++;
            }
          }
          for (const o of [null, ...ns.slice(0, 6)]) {
            let sc = -block * 9 - Math.abs(q) * 1.1 - Hc * 0.25;
            if (o) {
              const ca = Math.atan2(dx - cx, dz - cz),
                oa = Math.atan2(o.x - cx, o.z - cz),
                df = Math.abs(angWrap(oa - ca)),
                D = Math.hypot(o.x - cx, o.z - cz);
              sc += df < (nar ? 0.3 : 0.62) && df > 0.16 && D < 34 ? 7 - D * 0.05 : 1;
            }
            if (sc > bs) {
              bs = sc;
              best = { a, nx, nz, dx, dz, cx, cz, Hc, o };
            }
          }
        }
    }
    if (!best.o && ns[0]) best.o = ns[0];
    return best;
  }
  const ptY = (x, z) => ground(x, z) + 0.1;
  /* a line of footprints, with somebody walking at the end of it */
  function trail(c, from, to, T, n0) {
    const mx = (from.x + to.x) / 2 + (to.z - from.z) * 0.16,
      mz = (from.z + to.z) / 2 - (to.x - from.x) * 0.16,
      P_ = (u, o) => {
        const i = 1 - u;
        return o.set(i * i * from.x + 2 * i * u * mx + u * u * to.x, 0, i * i * from.z + 2 * i * u * mz + u * u * to.z);
      },
      L = Math.hypot(to.x - from.x, to.z - from.z) * 1.05,
      cnt = Math.max(4, Math.round(L / 0.62)),
      q = new Vec(),
      q2 = new Vec(),
      m = new THREE.Matrix4(),
      r = new THREE.Quaternion(),
      s = new Vec(1, 1, 1.6);
    let done = 0;
    c.root.visible = true;
    c.pose = null;
    return tween(
      T,
      u => {
        P_(u, q);
        P_(Math.min(1, u + 0.02), q2);
        if (u < 0.98) c.yaw = Math.atan2(q2.x - q.x, q2.z - q.z);
        c.x = q.x;
        c.z = q.z;
        c.lift = ptY(q.x, q.z) - 0.04;
        c.speed = u < 1 ? L / T : 0;
        while (done < cnt && done / cnt <= u) {
          P_(done / cnt, q2);
          const a = c.yaw,
            sd = done % 2 ? 0.17 : -0.17;
          V.steps.setMatrixAt(
            (n0 + done) % 96,
            m.compose(
              new Vec(q2.x + Math.cos(a) * sd, ptY(q2.x, q2.z), q2.z - Math.sin(a) * sd),
              r.setFromAxisAngle(_fy, a),
              s
            )
          );
          done++;
          V.steps.count = Math.max(V.steps.count, n0 + done);
          V.steps.instanceMatrix.needsUpdate = true;
        }
      },
      x => x
    );
  }
  async function firstLight(h, by, w) {
    V.busy = true;
    V.w = 0;
    help === 'ask' && answer(false, true);
    const st = staging(h),
      id = w ? w.id : 'home',
      o = st.o,
      sc = h.s || 1,
      nar = innerWidth < innerHeight;
    if (o) o.hold = true;
    h.hold = true;
    light(h, 0, 0, by);
    const g = V.g,
      D = { x: st.dx, z: st.dz },
      out = (n, t = 0) => ({ x: D.x + st.nx * n + st.nz * t, z: D.z + st.nz * n - st.nx * t }),
      y0 = h.y - 0.1,
      [A_, B_, C_] = V.who;
    for (const c of V.who) {
      c.root.visible = false;
      c.speed = 0;
      c.waveT = c.happyT = 0;
    }
    V.steps.count = 0;
    V.open = 0;
    V.leaf.rotation.y = 0;
    g.position.set(D.x, y0, D.z);
    g.rotation.y = st.a;
    g.visible = true;
    V.L.position.set(D.x + st.nx * 1.5, y0 + 2.1, D.z + st.nz * 1.5);
    V.L.intensity = 0;
    const tx = o ? o.x - D.x : 0,
      tz = o ? o.z - D.z : 0,
      tl = Math.hypot(tx, tz) || 1,
      pull = nar ? 1.4 : 2.6,
      lk = new Vec(D.x + (tx / tl) * pull, y0 + (nar ? 0.9 : 1.05), D.z + (tz / tl) * pull),
      up_ = { warm: 1.75, seen: 1.6, laugh: 0.7, sleep: 1.1, gentle: 0.35 }[id] || 0,
      fr_ = 1 + ({ warm: 0.3, seen: 0.28, laugh: 0.14, sleep: 0.2 }[id] || 0),
      c0 = new Vec(D.x + (st.cx - D.x) * fr_, y0 + st.Hc * (fr_ > 1 ? 1.12 : 1), D.z + (st.cz - D.z) * fr_);
    lk.y += up_;
    blend(1.15);
    let ck = 0;
    camMode = dt => {
      ck += dt;
      cam.up.set(0, 1, 0);
      cam.position.set(c0.x + (D.x - c0.x) * 0.05 * ck * 0.3, c0.y - 0.05 * ck, c0.z + (D.z - c0.z) * 0.05 * ck * 0.3);
      cam.lookAt(lk);
    };
    bars(true);
    const side = o && tx * st.nz - tz * st.nx > 0 ? -1 : 1,
      door = async (c = B_) => {
        if (ok()) {
          noise(at(), 0.16, 0.05, 420, 'lowpass', sfxBus);
        }
        if (c) {
          const q = out(0.55);
          c.x = q.x;
          c.z = q.z;
          c.yaw = st.a;
          c.lift = y0 + 0.18;
          c.root.visible = true;
        }
        await tween(0.7, u => {
          V.leaf.rotation.y = -1.95 * u;
          V.L.intensity = 15 * u;
        });
        if (c) {
          c.waveT = 2.2;
          c.happyT = 3;
        }
      };
    await wait(0.75);
    cap(
      w ? '<i class="wish">' + w.zh + ' · ' + w.en + '</i>' + w.scene[0] : '门开了。',
      w ? w.scene[1] : 'A door opens.',
      3.5,
      'low'
    );
    if (id === 'home') {
      await trail(A_, out(8.6, side * 5), out(2, side * 1.05), 2.1, 0);
      A_.yaw = st.a + Math.PI - side * 0.45;
      await door();
      A_.happyT = 3;
      A_.hopT = 0.45;
    } else if (id === 'sleep') {
      await wait(0.5);
      await tween(1.5, u => {
        h.dim = 1 - 0.66 * u;
        h.at.array[h.j] = 1 - 0.7 * u;
        h.at.needsUpdate = true;
      });
      for (let i = 0; i < 14; i++) {
        const a = rnd(0, TAU);
        spark(
          h.x + Math.cos(a) * 2,
          h.y + 5.5 + rnd(0, 2),
          h.z + Math.sin(a) * 2,
          rnd(-0.3, 0.3),
          rnd(0.8, 1.6),
          rnd(-0.3, 0.3),
          rnd(2.6, 3.8),
          rnd(0.35, 0.7),
          [0.5, 0.64, 1],
          0
        );
        await wait(0.09);
      }
    } else if (id === 'brave') {
      await door(null);
      const q = out(0.6);
      B_.root.visible = false;
      C_.root.visible = false;
      await trail(V.who[1], q, out(7, side * -3.2), 2.1, 0);
      V.who[1].yaw = st.a + side * -1;
      V.who[1].waveT = 2;
    } else if (id === 'meet') {
      const a = trail(A_, out(6.8, side * 6), out(2.3, 0.62), 2.1, 0);
      await trail(C_, out(6.8, -side * 6), out(2.3, -0.62), 2.1, 40);
      await a;
      A_.yaw = Math.atan2(C_.x - A_.x, C_.z - A_.z);
      C_.yaw = A_.yaw + Math.PI;
      for (const c of [A_, C_]) {
        c.hopT = 0.45;
        c.happyT = 3;
      }
      await tween(0.6, u => {
        V.leaf.rotation.y = -1.95 * u;
        V.L.intensity = 15 * u;
      });
    } else if (id === 'gentle') {
      await door(C_);
      C_.waveT = 0;
      await wait(0.3);
      for (let i = 0; i < 16; i++) {
        const q = out(1.5);
        spark(
          q.x,
          y0 + 1.4,
          q.z,
          st.nx * 1.5 + rnd(-0.25, 0.25),
          0.5 + rnd(-0.1, 0.5),
          st.nz * 1.5 + rnd(-0.25, 0.25),
          rnd(1.5, 2.4),
          rnd(0.4, 0.8),
          [0.12, 0.14, 0.18],
          0.02
        );
        await wait(0.05);
      }
    } else if (id === 'warm') {
      door(A_);
      for (let i = 0; i < 26; i++) {
        spark(
          h.x + 2 * sc * Math.cos(h.ry) - 1 * sc * Math.sin(h.ry),
          h.y + 8.6 * sc,
          h.z - 2 * sc * Math.sin(h.ry) - 1 * sc * Math.cos(h.ry),
          rnd(-0.3, 0.5),
          1.5 + rnd(0, 0.9),
          rnd(-0.3, 0.3),
          rnd(2.2, 3.2),
          rnd(1, 2),
          [0.3, 0.31, 0.37],
          0
        );
        await wait(0.08);
      }
    } else if (id === 'laugh') {
      await door(C_);
      const m = new THREE.Matrix4(),
        m0 = new THREE.Matrix4(),
        sv = new Vec();
      h.im.getMatrixAt(h.j, m0);
      if (ok()) hohoho();
      C_.hopT = 0.45;
      await tween(
        1.5,
        u => {
          const k = Math.sin(u * TAU * 4.5) * (1 - u) * 0.1;
          h.im.setMatrixAt(h.j, m.copy(m0).scale(sv.set(1 - k * 0.5, 1 + k, 1 - k * 0.5)));
          h.im.instanceMatrix.needsUpdate = true;
          h.at.array[h.j] = 0.75 + 0.5 * Math.abs(Math.sin(u * TAU * 4.5));
          h.at.needsUpdate = true;
        },
        x => x
      );
      h.at.array[h.j] = 1;
      h.at.needsUpdate = true;
    } else {
      await door(A_);
      A_.gaze = 0.4;
      V.beam.position.set(D.x + st.nx * 1.2, y0 + 18, D.z + st.nz * 1.2);
      V.beam.visible = true;
      tween(0.8, u => {
        V.beam.material.opacity = 0.2 * u;
      });
      if (o)
        for (let i = 0; i < 3; i++) {
          o.at.array[o.j] = 1;
          o.at.needsUpdate = true;
          pts.a[o.i] = 1;
          if (ok()) cel(NOTE('E6'), 0, 0.06, 1, cardBus);
          await wait(0.22);
          o.at.array[o.j] = 0;
          o.at.needsUpdate = true;
          pts.a[o.i] = 0;
          await wait(0.2);
        }
    }
    await wait(0.35);
    if (o) {
      light(o, 0, 0, by);
      tag(o.x, o.y + 10, o.z, '✦');
      if (ok()) chord(['G5', 'C6', 'E6'], 0.06, 0.08);
      cap('隔壁的窗，也跟着亮了。', 'And next door, another window comes on.', 2.6, 'low');
    }
    await wait(2.5);
    if (by !== 'you') {
      cap('第一份，是小光替你送到的。心愿是你选的。', 'Glim carried the first one. The wish was yours.', 2.8, 'low');
      await wait(1.6);
    }
    /* and from that one door it spreads */
    h.hold = false;
    if (o) o.hold = false;
    h.dim = 0;
    for (const c of [h, o]) if (c) for (const q of c.n) light(q, 7, rnd(0.1, 0.6), by);
    if (id === 'sleep') {
      h.at.array[h.j] = 0.55;
      h.at.needsUpdate = true;
    }
    blend(1.5);
    camMode = null;
    bars(false);
    tween(1, u => {
      V.L.intensity = V.L.intensity * (1 - u);
      V.beam.material.opacity *= 1 - u;
    }).then(() => {
      g.visible = V.beam.visible = false;
      V.steps.count = 0;
      V.L.intensity = 0;
      for (const c of V.who) {
        c.root.visible = false;
        c.gaze = 0;
      }
    });
    V.busy = false;
    idleT = 0;
    save();
  }
  /* ease from wherever the camera is now into whatever it does next */
  function blend(T) {
    camFrom = { p: cam.position.clone(), q: cam.quaternion.clone(), t: 0, T };
  }

  /* ---------- Glim offers, and Glim carries ---------- */
  const askEl = $('#askGlim'),
    glimBtn = $('#bGlim'),
    tipEl = $('#flyTip');
  let tipT = 0;
  function tip(zh, en, T = 4) {
    tipEl.innerHTML = '<b>' + zh + '</b><small>' + en + '</small>';
    tipEl.hidden = false;
    tipT = T;
  }
  function ask() {
    const m = missRun > 2;
    help = 'ask';
    askN++;
    idleT = missRun = 0;
    askEl.querySelector('p').innerHTML = m
      ? '风有点大。要不要我帮你送？<small>It’s windy. Shall I carry some for you?</small>'
      : '要不要我帮你送几份？<small>Shall I carry some for you?</small>';
    askEl.hidden = false;
    glimSound();
  }
  function answer(yes, quiet) {
    askEl.hidden = true;
    help = yes ? 'on' : 'off';
    idleT = 0;
    if (yes) {
      gT = 0.3;
      if (!quiet)
        tip('好，我来送。你想投的时候，随时投。', 'I’ll carry them. Throw one yourself whenever you like.', 4.5);
    }
    helpUI();
  }
  function helpUI() {
    glimBtn.hidden = !running;
    glimBtn.classList.toggle('on', helping());
    glimBtn.innerHTML = helping() ? '小光在帮忙<small>Glim is helping</small>' : '请小光帮忙<small>Ask Glim</small>';
  }
  for (const b of askEl.querySelectorAll('button'))
    b.onclick = e => {
      e.stopPropagation();
      answer(b.dataset.h === '1');
    };
  glimBtn.onclick = e => {
    e.stopPropagation();
    if (STORY.fast) return;
    answer(help !== 'on');
  };
  function helpStep(dt) {
    if (V.busy) return;
    const reach = !!aim();
    if (helping()) {
      if ((gT -= dt) < 0) {
        if (toss('glim')) gT = STORY.fast ? 0.28 : rnd(0.8, 1.25);
        else gT = 0.2;
      }
    } else if (reach) {
      idleT += dt;
      if (help === 'off' && ((missRun >= 3 && askN < 3) || idleT > (askN ? 16 : 7))) {
        missRun >= 3 && (idleT = 0);
        ask();
      } else if (help === 'ask' && idleT > 7) {
        answer(true, true);
        tip(
          '那我先帮你送着。你想投的时候，随时投。',
          'I’ll carry some for now. Throw one yourself whenever you like.',
          5
        );
      }
    } else if (help === 'off' && missRun >= 3 && askN < 3) ask();
    if (tipT > 0 && (tipT -= dt) <= 0) tipEl.hidden = true;
  }
  const aimEl = $('#aim');
  let hudT = 0,
    hSt = '';
  function hudStep(force) {
    const fl = F();
    if (!fl) return;
    if (!force && (hudT += 1) % 6) return;
    hud.querySelector('.who').innerHTML =
      '你送到 <b>' +
      fl.hits +
      '</b> 户' +
      (fl.helped ? ' · 小光 <b>' + fl.helped + '</b> 户' : '') +
      '<small>' +
      (fl.helped ? 'you ' + fl.hits + ', Glim ' + fl.helped : 'delivered by you') +
      '</small>';
    const w = wishNow();
    if (w) {
      const x = w.id;
      if (x !== hSt) {
        hSt = x;
        hud.querySelector('.next').innerHTML = '<i></i><span>' + w.zh + '<small>' + w.en + '</small></span>';
      }
    }
    helpUI();
  }
  const _pv = new Vec();
  function aimStep() {
    const g = guideH,
      h = V.busy ? null : g || aim(),
      first = !!g;
    if (!h) {
      aimEl.hidden = true;
      return;
    }
    _pv.set(h.x, h.y + 3, h.z).project(cam);
    if (_pv.z > 1 || Math.abs(_pv.x) > 0.97 || Math.abs(_pv.y) > 0.92) {
      aimEl.hidden = true;
      return;
    }
    const on = aim() === h;
    aimEl.hidden = false;
    aimEl.style.transform =
      'translate(' +
      ((_pv.x * 0.5 + 0.5) * innerWidth).toFixed(1) +
      'px,' +
      ((-_pv.y * 0.5 + 0.5) * innerHeight).toFixed(1) +
      'px)';
    const k = (first ? 'f' : '') + (on ? 'o' : '');
    if (aimEl.dataset.k !== k) {
      aimEl.dataset.k = k;
      aimEl.querySelector('span').innerHTML = !first
        ? ''
        : on
          ? '就是这扇窗，投！<small>This window. Now!</small>'
          : '先去那扇暗着的窗<small>That dark window first</small>';
    }
  }
  const hud = $('#flight'),
    mouse = { x: 0, y: 0, on: false };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') {
      mouse.x = (e.clientX / innerWidth) * 2 - 1;
      mouse.y = (e.clientY / innerHeight) * 2 - 1;
      mouse.on = true;
    }
  });
  const downs = new Map();
  canvas.addEventListener('pointerdown', e => {
    if (!running) return;
    if (e.pointerType === 'mouse' || e.clientX > innerWidth * 0.45) toss();
  });
  $('#bThrow').addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    toss();
  });
  $('#fMute').onclick = e => {
    e.stopPropagation();
    toggleMute();
  };
  function keysUI() {
    hud.querySelector('.keys').innerHTML = byDevice({
      keys: 'WASD 或移动鼠标转向 · 点击或空格投下礼物 · H 请小光帮忙<small>WASD or the mouse to steer, click or Space to drop gifts, H for Glim’s help</small>',
      touch: '左边拖动转向 · 点右边投下礼物<small>Drag left to steer, tap right to drop gifts</small>',
      pad:
        '左摇杆转向 · ' +
        glyph('go') +
        ' 投下礼物 · ' +
        glyph('help') +
        ' 请小光帮忙<small>Left stick to steer, then drop gifts, or ask Glim to help</small>'
    });
  }
  onDevice(keysUI);
  let camMode = null;
  function step(dt) {
    clk += dt;
    if (STORY.fast && V.busy) dt = Math.min(dt * 3, 0.12);
    skyW.position.copy(cam.position);
    cool -= dt;
    A.uniforms.uTime.value += dt;
    if (running) {
      let ix = 0,
        iy = 0;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;
      if (keys.KeyW || keys.ArrowUp) iy += 1;
      if (keys.KeyS || keys.ArrowDown) iy -= 1;
      if (joy.id !== null) {
        ix = joy.x;
        iy = -joy.y;
      } else if (!ix && !iy && mouse.on) {
        const dz = v => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) * 1.2);
        ix = clamp(dz(mouse.x), -1, 1);
        iy = -clamp(dz(mouse.y), -1, 1) * 0.7;
      }
      if (ix || iy) mouse.on = mouse.on && !(keys.KeyA || keys.KeyD || keys.KeyW || keys.KeyS);
      vz = damp(vz, ix * 38, 2.4, dt);
      vy = damp(vy, iy * 15, 2.2, dt);
      const lim = HW * 1.12;
      sz = clamp(sz + vz * dt, -lim, lim);
      sy = clamp(sy + vy * dt, 27, 66);
      if (Math.abs(sz) >= lim) vz *= 0.8;
      sx += now() * dt;
      pace = damp(pace, V.busy ? 0.04 : 1, V.busy ? 5 : 1.6, dt);
      guideStep();
      helpStep(dt);
      aimStep();
      hudStep();
      const l = landOf(sx + 18),
        Q = lands[l];
      if (!Q.said && sx > Q.x0 - 58 && !V.busy) {
        Q.said = true;
        const d = LANDS[Q.type];
        hud.querySelector('.land').innerHTML = '<b>' + d.zh + '</b><small>' + d.en + '</small><em>' + d.hi + '</em>';
        hud.classList.remove('show');
        void hud.offsetWidth;
        hud.classList.add('show');
      }
      for (let i = 0; i < lands.length; i++) {
        const q = lands[i];
        if (!q.fin && sx > q.x1 + 42 && !V.busy) {
          q.fin = true;
          F().land = i + 1;
          const left = houses.filter(h => h.land === i && !h.lit);
          if (left.length) {
            const s = houses.filter(h => h.land === i && h.lit);
            if (s.length) for (const h of s) for (const o of h.n) light(o, 99, rnd(0.1, 1), h.by);
            else {
              /* nothing reached this land: Glim goes back for it, and says so */ F().helped++;
              if (!F().first) {
                const w = wishNow(),
                  h = left.reduce((a, b) => (b.x - Math.abs(b.z - sz) * 0.5 > a.x - Math.abs(a.z - sz) * 0.5 ? b : a));
                seq++;
                F().first = { wish: w ? w.id : '', by: 'glim', at: F().throws };
                firstLight(h, 'glim', w);
              } else {
                light(left[0], 99, 0, 'glim');
                tip('这一片，我来。', 'I’ll take care of this one.');
              }
            }
            finishers.push({ i, t: 2.2 });
          }
          save();
        }
      }
      hud.querySelector('.n').textContent = lit;
      hud.querySelector('.bar i').style.transform = 'scaleX(' + lit / houses.length + ')';
    }
    for (let k = finishers.length - 1; k >= 0; k--) {
      const f = finishers[k];
      if (V.busy) break;
      f.t -= dt;
      if (f.t < 0) {
        finishers.splice(k, 1);
        let n = 0;
        for (const h of houses)
          if (h.land === f.i && !h.lit && h.d > 1e8) {
            if (n++ % 14 === 0) {
              /* a street the others could not reach: it catches from the nearest lit window */ let by = 'glim',
                bd = 1e9;
              for (const o of houses)
                if (o.lit && Math.abs(o.x - h.x) < 90) {
                  const d = Math.hypot(o.x - h.x, o.z - h.z);
                  if (d < bd) {
                    bd = d;
                    by = o.by;
                  }
                }
              light(h, 99, rnd(0, 1.4), by);
            }
          }
        if (houses.some(h => h.land === f.i && !h.lit && h.d > 1e8)) finishers.push({ i: f.i, t: 1.4 });
      }
    }
    for (const f of gifts)
      if (f.on) {
        f.t += dt;
        f.v.y -= 26 * dt;
        if (f.h) {
          const r = Math.max(0.06, f.T - f.t);
          f.v.x = damp(f.v.x, clamp((f.h.x - f.p.x) / r, -90, 90), 5, dt);
          f.v.z = damp(f.v.z, clamp((f.h.z - f.p.z) / r, -90, 90), 5, dt);
        }
        f.p.addScaledVector(f.v, dt);
        f.g.rotation.x += dt * 3;
        f.g.rotation.z += dt * 2.2;
        if (Math.random() < dt * 50)
          spark(
            f.p.x,
            f.p.y,
            f.p.z,
            rnd(-1, 1),
            rnd(-1, 1),
            rnd(-1, 1),
            0.8,
            f.by === 'you' ? 0.9 : 1.3,
            f.by === 'you' ? [1, 0.82, 0.45] : [1, 0.95, 0.75]
          );
        const gy = f.h ? f.h.y + 5 : ground(f.p.x, f.p.z);
        if (f.p.y < gy || f.t > 4) hit(f);
      }
    chain(dt);
    const s = sparks;
    for (let i = 0; i < 900; i++) {
      const L = spV[i * 4 + 3];
      if (L <= 0) {
        s.a[i] = 0;
        continue;
      }
      spV[i * 4 + 3] = L - dt;
      spV[i * 4 + 1] -= 9 * dt * spG[i];
      for (let k = 0; k < 3; k++) s.p[i * 3 + k] += spV[i * 4 + k] * dt;
      s.a[i] = Math.min(1, L * 1.5);
    }
    for (const k of ['position', 'a', 'sz', 'color']) s.g.attributes[k].needsUpdate = true;
    const yaw = Math.PI / 2 - vz * 0.011;
    sleighPose(sx, sy + Math.sin(clk * 1.1) * 0.5, sz, yaw, vy * 0.018, -vz * 0.013, 1);
    gallop(dt, 11);
    reinsUpdate();
    glowW.position.set(sx + 2.4, sy + 3.4, sz + 1.2);
    const q = seatWorld();
    player.root.position.copy(q);
    player.root.quaternion.copy(_sq);
    player.pose = 'sit';
    player.x = sx;
    player.z = sz;
    player.yaw = yaw;
    player.update(0, 2);
    {
      const r = player.root;
      r.position.copy(q);
      r.quaternion.copy(_sq);
      player.pose = 'sit';
      player.t += dt;
    }
    for (const t of RUNNER_TIPS)
      if (Math.random() < dt * 36) {
        _sv.copy(t).applyMatrix4(SLEIGH.root.matrixWorld);
        spark(
          _sv.x,
          _sv.y,
          _sv.z,
          rnd(-1, 1),
          rnd(-1, 0.6),
          rnd(-1, 1),
          rnd(0.8, 1.5),
          rnd(0.5, 1.1),
          Math.random() < 0.5 ? [1, 0.86, 0.5] : [1, 0.5, 0.42]
        );
      }
    if (camMode) camMode(dt);
    else {
      const nrw = innerWidth < innerHeight;
      _gv.set(sx - (nrw ? 21 : 17.5), sy + (nrw ? 11 : 8.6), sz * 0.94);
      cam.position.x = _gv.x;
      cam.position.y = damp(cam.position.y, _gv.y, 4, dt);
      cam.position.z = damp(cam.position.z, _gv.z, 4, dt);
      cam.up.set(0, 1, 0);
      cam.lookAt(sx + 22, sy - 8, lerp(cam.position.z, sz, 0.6));
    }
    if (camFrom) {
      camFrom.t += dt;
      const u = ease(Math.min(1, camFrom.t / camFrom.T));
      _pv.copy(cam.position);
      cam.position.lerpVectors(camFrom.p, _pv, u);
      cam.quaternion.copy(_cq.copy(camFrom.q).slerp(cam.quaternion, u));
      if (u >= 1) camFrom = null;
    }
    if (V.g && V.g.visible) for (const c of V.who) if (c.root.visible) c.update(dt, 6);
    cam.updateMatrixWorld();
  }
  const _cq = new THREE.Quaternion();
  const finishers = [];
  const newFly = () => ({
    throws: 0,
    hits: 0,
    misses: 0,
    extra: 0,
    helped: 0,
    you: 0,
    glim: 0,
    total: houses.length,
    land: 0,
    first: null
  });
  /* lands that were finished before an interruption are simply lit again, with the same people to thank */
  function relight(n) {
    const fl = F();
    let y = fl.you,
      all = 0;
    for (const h of houses)
      if (h.land < n) {
        h.lit = 1;
        h.k = 1;
        h.d = 0;
        h.by = y-- > 0 ? 'you' : 'glim';
        h.at.array[h.j] = 1;
        h.at.needsUpdate = true;
        pts.a[h.i] = 0.7;
        all++;
        lands[h.land].lit++;
      }
    lit = all;
    fl.you = Math.min(fl.you, all);
    fl.glim = all - fl.you;
    for (let i = 0; i < n; i++) lands[i].fin = lands[i].said = true;
  }
  async function run(from) {
    build();
    if (!F() || !from || (F().total !== houses.length && from === 'voyage'))
      STORY.fly = Object.assign(
        newFly(),
        from && F()
          ? {
              first: F().first,
              throws: F().throws,
              hits: F().hits,
              misses: F().misses | 0,
              extra: F().extra | 0,
              helped: F().helped
            }
          : {}
      );
    STORY.phase = 'world';
    S.add(SLEIGH.root, player.root);
    SLEIGH.root.visible = true;
    const L0 = from === 'voyage' ? clamp(F().land | 0, 0, lands.length - 1) : 0;
    sx = L0 ? lands[L0].x0 - 96 : X0 - 128;
    sy = 44;
    sz = 0;
    vz = vy = 0;
    pace = 1;
    help = 'off';
    askN = idleT = missRun = 0;
    guideH = null;
    camFrom = null;
    camMode = null;
    seq = F().throws + F().helped;
    if (from === 'lit') relight(lands.length);
    else if (L0) relight(L0);
    cam.position.set(sx - 18, sy + 9, 0);
    setAlt({ scene: S, camera: cam, step });
    renderer.toneMappingExposure = 1.25;
    renderer.compile(S, cam);
    if (from === 'lit') {
      sx = W / 2 + 170;
      sy = 50;
      cam.position.set(sx - 18, sy + 9, 0);
      return arrive(true);
    }
    save('voyage');
    bars(false);
    ffEl.hidden = false;
    hud.querySelector('.tot').textContent = houses.length;
    keysUI();
    document.body.classList.toggle('flown', F().throws > 3);
    hud.hidden = false;
    document.body.classList.add('fly');
    running = true;
    hSt = '';
    hudStep(true);
    musicUI();
    /* Space, E, Enter drop a gift and H asks Glim. Steering, sound (M) and picture quality (P) go on to their usual handlers */
    const mode = {
      pass: true,
      key: e => {
        if (['Space', 'KeyE', 'Enter'].includes(e.code)) {
          toss();
          return true;
        }
        if (e.code === 'KeyH') {
          if (!e.repeat && !STORY.fast) answer(help !== 'on');
          return true;
        }
        return !/^(Key[WASDMP]|Arrow)/.test(e.code);
      }
    };
    STORY.mode = mode;
    await fade(0, 1.4);
    if (!L0)
      cap(
        '窗户都黑着。他们以为，今年不会有人来了。',
        'All the windows are dark. They thought nobody was coming this year.',
        4.4,
        'low'
      );
    if (STORY.own && L0 < lands.length - 1)
      until(
        () =>
          STORY.phase !== 'world' ||
          (running && !V.busy && F().first && sx > (L0 ? lands[L0].x0 + 60 : 0) && !capEl.classList.contains('on'))
      ).then(() => {
        if (STORY.phase === 'world')
          cap(
            '你写的那句话，也跟着风，进了每一户人家。<i class="own">' + esc(STORY.own) + '</i>',
            'The line you wrote travels with the wind, into every home.',
            5,
            'low'
          );
      });
    await until(() => sx > W / 2 + 80 && !V.busy);
    arrive();
  }
  async function arrive(again) {
    running = false;
    hud.hidden = true;
    askEl.hidden = glimBtn.hidden = aimEl.hidden = tipEl.hidden = true;
    document.body.classList.remove('fly');
    STORY.mode = null;
    bars(true);
    tagEl.innerHTML = '';
    vz *= 0.2;
    let drift = speed;
    until(dt => {
      drift = damp(drift, 2.4, 0.45, dt);
      sx += drift * dt;
      vz = damp(vz, 0, 1.5, dt);
      sz = damp(sz, 0, 0.6, dt);
      sy = damp(sy, 50, 0.8, dt);
      vy = 0;
      return STORY.phase !== 'world' && STORY.phase !== 'last';
    });
    /* come round in front: a face, and behind it everything that is lit */
    {
      let k = again ? 0.6 : 0;
      const z0 = sz;
      camMode = dt => {
        k = Math.min(1, k + dt / 4.2);
        const e = ease(k),
          a = lerp(Math.PI, 0.98, e),
          r = lerp(18, innerWidth < innerHeight ? 11 : 7.9, e);
        cam.up.set(0, 1, 0);
        cam.position.set(sx + Math.cos(a) * r, sy + lerp(8.6, 3.5, e), sz + Math.sin(a) * r);
        _pv.set(lerp(sx + 22, sx - 6, e), lerp(sy - 8, sy + 0.35, e), lerp(sz, sz - 3.6, e));
        cam.lookAt(_pv);
      };
    }
    if (again) fade(0, 1.4);
    await until(
      () =>
        houses.every(h => h.lit) ||
        (!finishers.length &&
          !gifts.some(g => g.on) &&
          (light(houses.find(h => !h.lit && h.d > 1e8) || houses[0], 99), false))
    );
    F().land = lands.length;
    save('lit');
    late.lastGift('lit');
  }
  /* ---------- the climb to where everything can be seen at once ----------
    The height comes from where the houses really are, the shape of the screen, and the strip at the bottom that belongs to the words.
    It is worked out again every frame, so turning the phone on the way up is fine. */
  const REVEAL = {};
  function framing() {
    const a = innerWidth / innerHeight,
      tv = Math.tan(((a < 1 ? Math.min(78, 52 * 1.42) : 52) * Math.PI) / 360),
      th = tv * a,
      b = NAME.box,
      m = 13,
      top_ = innerHeight < 480 ? 0.08 : 0.11,
      bot = innerHeight < 480 ? 0.62 : a < 1 ? 0.7 : 0.66,
      hw = (b.x1 - b.x0) / 2 + m,
      hh = (b.z1 - b.z0) / 2 + m,
      xc = (b.x0 + b.x1) / 2,
      zc = (b.z0 + b.z1) / 2;
    const y = Math.max(hw / (th * 0.93), hh / (tv * (bot - top_)), 260),
      ndc = 1 - (top_ + bot);
    return Object.assign(REVEAL, {
      x: xc,
      y,
      z: zc + ndc * tv * y,
      far: Math.max(4200, y * 1.5 + 900),
      near: Math.max(0.5, y * 0.004)
    });
  }
  function rise() {
    const p0 = cam.position.clone(),
      q0 = cam.quaternion.clone(),
      q1 = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(new Vec(0, 1, 0), new Vec(0, 0, 0), new Vec(0, 0, -1))
      );
    top = 0;
    camFrom = null;
    pts.pts.material.depthTest = false;
    camMode = () => {
      const r = framing(),
        e = ease(top),
        pt = innerWidth < innerHeight;
      cam.position.set(lerp(p0.x, r.x, e), lerp(p0.y, r.y, Math.pow(top, 1.5)), lerp(p0.z, r.z, e));
      cam.quaternion.slerpQuaternions(q0, q1, ease(clamp(top * 1.25, 0, 1)));
      if (cam.far !== r.far || cam.near !== lerp(0.5, r.near, e)) {
        cam.far = r.far;
        cam.near = lerp(0.5, r.near, e);
        cam.updateProjectionMatrix();
      }
      S.fog.density = lerp(0.00135, Math.min(0.0001, 0.22 / r.y), ease(clamp(top * 1.6, 0, 1)));
      const sz_ = 19 * (1 + e * (pt ? 1.4 : 0.8));
      for (let i = 0; i < houses.length; i++) pts.s[i] = sz_;
      pts.g.attributes.sz.needsUpdate = true;
      hemiW.intensity = lerp(0.74, pt ? 0.05 : 0.2, e);
      moonW.intensity = lerp(0.82, pt ? 0.03 : 0.16, e);
    };
    return k => {
      top = clamp(k, 0, 1);
    };
  }
  function leave() {
    running = false;
    camMode = null;
    pts.pts.material.depthTest = true;
    hemiW.intensity = 0.74;
    moonW.intensity = 0.82;
    S.fog.density = 0.00135;
    cam.near = 0.5;
    cam.far = 4200;
    cam.updateProjectionMatrix();
    scene.add(SLEIGH.root, player.root);
  }
  return {
    build,
    run,
    rise,
    leave,
    light,
    toss,
    framing,
    answer,
    staging,
    aim,
    V,
    get name() {
      return NAME;
    },
    get help() {
      return help;
    },
    get running() {
      return running;
    },
    get guide() {
      return guideH;
    },
    get houses() {
      return houses;
    },
    get lands() {
      return lands;
    },
    get S() {
      return S;
    },
    get cam() {
      return cam;
    },
    get lit() {
      return lit;
    },
    set sx(v) {
      sx = v;
    },
    get sx() {
      return sx;
    }
  };
})();

/* reached from modules that load before this one */
provide({
  WORLD
});
