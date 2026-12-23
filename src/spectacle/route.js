import * as THREE from 'three';
import { TOUR_DURATION, SPECTACLE_CFG } from '../config/card.js';
import { clamp, lerp } from '../core/kit.js';
import { CRUISE_ALTITUDE } from '../world/landmark.js';
import { NPCS } from '../characters/townsfolk.js';

/* ---- p6s_spectacle.js ---- */
/* ===== Christmas Town · the 30-second gift spectacle: each gift's fireworks, special snow and Santa's sleigh tour =====
   Settings: CRUISE_ALTITUDE, TOUR_DURATION and SPECTACLE_CFG at the top of this script.                                   */
export const SPX = SPECTACLE_CFG;
export const SANTA = NPCS.find(n => n.voice === 'santa');
/* one preset per gift; extra gifts get a theme from their index */
export function giftPreset(i) {
  const g = SPX.gifts[i];
  if (g) return g;
  const h = (i * 0.381966 + 0.07) % 1,
    col = (hh, s, l) => {
      const c = new THREE.Color().setHSL(((hh % 1) + 1) % 1, s, l);
      return [c.r, c.g, c.b];
    };
  const sh = SPX.autoShells,
    k = i % sh.length,
    kind = SPX.autoSnow[i % SPX.autoSnow.length];
  const labels = [
    ['拂晓玫瑰', 'Dawn rose'],
    ['松枝凝霜', 'Frosted pine'],
    ['星夜华尔兹', 'Starry waltz'],
    ['琥珀流萤', 'Amber fireflies'],
    ['雪落钟楼', 'Belfry snow'],
    ['白桦月光', 'Birch moon'],
    ['北方星河', 'Northern stars'],
    ['冬日焰火', 'Winter embers'],
    ['铃兰初雪', 'Lily bells'],
    ['紫罗兰之夜', 'Violet night'],
    ['金色颂歌', 'Golden carol'],
    ['蓝莓糖霜', 'Blueberry frost'],
    ['圣夜烛火', 'Candlelight'],
    ['薄荷雪晶', 'Mint crystals'],
    ['云杉之歌', 'Spruce song'],
    ['星光花环', 'Star wreath'],
    ['午夜风铃', 'Midnight chimes'],
    ['云上圆舞', 'Cloud waltz'],
    ['金箔星雨', 'Gilded rain'],
    ['冰湖倒影', 'Frozen lake'],
    ['冬青红果', 'Holly berries'],
    ['森林极光', 'Aurora'],
    ['平安夜之梦', 'Christmas eve']
  ];
  const [zh, name] = labels[(i - 3) % labels.length];
  return {
    name,
    zh,
    fireworks: {
      colors: [col(h, 0.9, 0.6), col(h + 0.33, 0.85, 0.62), col(h + 0.6, 0.6, 0.86)],
      shells: [sh[k], sh[(k + 3) % sh.length], sh[k], sh[(k + 5) % sh.length]],
      every: 0.48
    },
    snow: {
      kind,
      colors: [col(h, 0.6, 0.82), col(h + 0.33, 0.5, 0.85), [1, 1, 1]],
      sprites: kind === 'petals' ? [1] : kind === 'crystals' ? [0] : [2, 3],
      size: [0.2, 0.4],
      fall: 0.8,
      spin: 1.5,
      sway: 0.8,
      vortex: 0.7,
      twinkle: 0.5
    }
  };
}

/* ---------- the route: take-off leg + the closed loop over every district + landing leg ---------- */
export const RIDE = (() => {
  const pad = SPX.pad,
    ld = SPX.land,
    H = CRUISE_ALTITUDE,
    V = (x, y, z) => new THREE.Vector3(x, y, z);
  const hp = { x: Math.sin(pad.heading), z: Math.cos(pad.heading) },
    hl = { x: Math.sin(ld.heading), z: Math.cos(ld.heading) };
  const loopPts = SPX.route.map(r => V(r.x, H + r.dy, r.z));
  const LOOP = new THREE.CatmullRomCurve3(
    loopPts.map(v => v.clone()),
    true,
    'centripetal'
  ); // the closed tour loop
  const out = [
    V(pad.x, 0, pad.z),
    V(pad.x + hp.x * 16.5, 5, pad.z + hp.z * 16.5),
    V(pad.x + hp.x * 42, H * 0.36, pad.z + hp.z * 42),
    V(pad.x + hp.x * 76 - 1.5, H * 0.62, pad.z + hp.z * 76)
  ];
  const back = [
    V(ld.x - hl.x * 38 + 0.5, H * 0.38, ld.z - hl.z * 38),
    V(ld.x - hl.x * 12, 6, ld.z - hl.z * 12),
    V(ld.x, 0, ld.z)
  ];
  const curve = new THREE.CatmullRomCurve3(out.concat(loopPts, back), false, 'centripetal');
  const N = 2400,
    L = curve.getLength(),
    ds = L / N,
    P = new Float32Array((N + 1) * 3),
    v = new Float32Array(N + 1),
    tc = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N);
    P[i * 3] = p.x;
    P[i * 3 + 1] = Math.min(H, p.y);
    P[i * 3 + 2] = p.z;
  }
  /* speed: quicker in dives, slower in climbs, easing out of the take-off and into the landing */
  const raw = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const a = Math.max(0, i - 4),
      b = Math.min(N, i + 4),
      slope = (P[b * 3 + 1] - P[a * 3 + 1]) / ((b - a) * ds);
    const d = Math.min(i, N - i) * ds,
      ramp = 0.12 + 0.88 * (x => x * x * (3 - 2 * x))(clamp(d / 55, 0, 1));
    raw[i] = clamp(1 - 0.9 * slope, 0.62, 1.55) * ramp;
  }
  for (let i = 0; i <= N; i++) {
    let s = 0,
      n = 0;
    for (let k = -14; k <= 14; k++) {
      const j = i + k;
      if (j < 0 || j > N) continue;
      s += raw[j];
      n++;
    }
    v[i] = s / n;
  }
  v[0] = raw[0];
  v[N] = raw[N];
  for (let i = 1; i <= N; i++) tc[i] = tc[i - 1] + ds / ((v[i - 1] + v[i]) / 2);
  const sc = TOUR_DURATION / tc[N];
  for (let i = 0; i <= N; i++) {
    tc[i] *= sc;
    v[i] /= sc;
  }
  let vSum = 0;
  for (let i = 0; i <= N; i++) vSum += v[i];
  const vAvg = L / TOUR_DURATION;
  /* nearest route point for each sample, for the "flying over" label */
  const near = new Int16Array(N + 1).fill(-1);
  for (let i = 0; i <= N; i++) {
    let bd = 60,
      bk = -1;
    for (let k = 0; k < loopPts.length; k++) {
      const p = loopPts[k],
        d = Math.hypot(P[i * 3] - p.x, P[i * 3 + 2] - p.z);
      if (d < bd) {
        bd = d;
        bk = k;
      }
    }
    near[i] = bk;
  }
  function idx(t) {
    t = clamp(t, 0, TOUR_DURATION);
    let lo = 0,
      hi = N;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (tc[m] <= t) lo = m;
      else hi = m;
    }
    const f = (t - tc[lo]) / Math.max(1e-6, tc[hi] - tc[lo]);
    return lo + clamp(f, 0, 1);
  }
  function pos(fi, o) {
    const i = Math.min(N - 1, Math.floor(fi)),
      f = fi - i;
    return o.set(
      lerp(P[i * 3], P[i * 3 + 3], f),
      lerp(P[i * 3 + 1], P[i * 3 + 4], f),
      lerp(P[i * 3 + 2], P[i * 3 + 5], f)
    );
  }
  function tan(fi, o) {
    const a = Math.max(0, Math.floor(fi) - 3),
      b = Math.min(N, Math.floor(fi) + 4);
    return o.set(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]).normalize();
  }
  function heading(i) {
    i = clamp(Math.round(i), 0, N);
    const a = Math.max(0, i - 3),
      b = Math.min(N, i + 3);
    return Math.atan2(P[b * 3] - P[a * 3], P[b * 3 + 2] - P[a * 3 + 2]);
  }
  function speed(fi) {
    return v[clamp(Math.round(fi), 0, N)];
  }
  return { curve, LOOP, loopPts, N, L, ds, P, v, tc, vAvg, near, idx, pos, tan, heading, speed };
})();
