import * as THREE from 'three';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL, R, RI, TAU, rand } from '../core/kit.js';
import { camera } from '../engine/renderer.js';
import { CRUISE_ALTITUDE } from '../world/landmark.js';
import { ADD_MAT, pointPool } from '../fx/particles.js';
import { AC, boom, fwInit, fwNoise, fwOut, fwSpot, ok, whoosh } from '../audio/sound.js';

/* ---------- each gift's fireworks: shells with their own patterns, bursting at the sleigh's height ---------- */
export const XF_N = IS_SMALL ? 4200 : 7600,
  xf = pointPool(XF_N, ADD_MAT, [1, 1, 1]);
const XV = new Float32Array(XF_N * 3),
  XL = new Float32Array(XF_N),
  XM = new Float32Array(XF_N),
  XG = new Float32Array(XF_N),
  XD = new Float32Array(XF_N),
  XK = new Uint8Array(XF_N),
  XE = new Float32Array(XF_N),
  XC2 = new Float32Array(XF_N * 3),
  XS = new Float32Array(XF_N);
let xfI = 0;
export const XR = [],
  XLATE = [];
const K_STAR = 0,
  K_WILLOW = 1,
  K_SPARK = 2,
  K_STROBE = 3,
  K_CRACKLE = 4,
  K_FLASH = 5,
  K_COMET = 6;
function xstar(x, y, z, vx, vy, vz, life, g, drag, kind, c, c2, size) {
  const i = xfI++ % XF_N;
  xf.p[i * 3] = x;
  xf.p[i * 3 + 1] = y;
  xf.p[i * 3 + 2] = z;
  XV[i * 3] = vx;
  XV[i * 3 + 1] = vy;
  XV[i * 3 + 2] = vz;
  XL[i] = XM[i] = life;
  XG[i] = g;
  XD[i] = drag;
  XK[i] = kind;
  XE[i] = rand() * 0.05;
  xf.c[i * 3] = c[0];
  xf.c[i * 3 + 1] = c[1];
  xf.c[i * 3 + 2] = c[2];
  const d = c2 || c;
  XC2[i * 3] = d[0];
  XC2[i * 3 + 1] = d[1];
  XC2[i * 3 + 2] = d[2];
  XS[i] = size;
  xf.s[i] = size;
  return i;
}
export const _xa = new THREE.Vector3(),
  _xb = new THREE.Vector3(),
  _xn = new THREE.Vector3(),
  _xu = new THREE.Vector3(),
  _xw = new THREE.Vector3();
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function sphereDir(o) {
  const u = rand() * 2 - 1,
    a = rand() * TAU,
    q = Math.sqrt(1 - u * u);
  return o.set(q * Math.cos(a), u, q * Math.sin(a));
}
/* a plane facing the camera (with some tilt) for rings, spirals and petals */
function facingPlane(x, y, z) {
  _xn.set(camera.position.x - x, camera.position.y - y, camera.position.z - z).normalize();
  _xn.x += R(-0.35, 0.35);
  _xn.y += R(-0.25, 0.25);
  _xn.normalize();
  _xu.set(0, 1, 0);
  if (Math.abs(_xn.y) > 0.9) _xu.set(1, 0, 0);
  _xa.crossVectors(_xu, _xn).normalize();
  _xb.crossVectors(_xn, _xa).normalize();
}
const SHELL = {
  chrysDouble(x, y, z, pal) {
    for (let k = 0; k < 110; k++) {
      sphereDir(_xw);
      const v = R(15.5, 17);
      xstar(
        x,
        y,
        z,
        _xw.x * v,
        _xw.y * v,
        _xw.z * v,
        R(2.4, 2.9),
        3,
        1.25,
        K_STAR,
        pal[1],
        dim(pal[1], 0.35),
        R(0.95, 1.2)
      );
    }
    for (let k = 0; k < 75; k++) {
      sphereDir(_xw);
      const v = R(8, 9.2);
      xstar(x, y, z, _xw.x * v, _xw.y * v, _xw.z * v, R(2.0, 2.4), 2.5, 1.2, K_STAR, pal[0], pal[2], R(0.85, 1.05));
    }
    xstar(x, y, z, 0, 0, 0, 0.22, 0, 0, K_FLASH, [1, 0.95, 0.85], null, 7);
    return 'big';
  },
  willow(x, y, z, pal) {
    for (let k = 0; k < 72; k++) {
      sphereDir(_xw);
      const v = R(10, 12);
      xstar(
        x,
        y,
        z,
        _xw.x * v,
        _xw.y * v + 2,
        _xw.z * v,
        R(4.2, 5.0),
        5.2,
        1.55,
        K_WILLOW,
        pal[0],
        dim(pal[0], 0.55),
        R(0.75, 0.95)
      );
    }
    xstar(x, y, z, 0, 0, 0, 0.25, 0, 0, K_FLASH, pal[0], null, 6);
    return 'soft';
  },
  chrysWillow(x, y, z, pal) {
    for (let k = 0; k < 95; k++) {
      sphereDir(_xw);
      const v = R(15, 17);
      xstar(
        x,
        y,
        z,
        _xw.x * v,
        _xw.y * v,
        _xw.z * v,
        R(2.3, 2.7),
        3,
        1.25,
        K_STAR,
        pal[1],
        dim(pal[1], 0.3),
        R(0.95, 1.15)
      );
    }
    for (let k = 0; k < 48; k++) {
      sphereDir(_xw);
      const v = R(7, 8.5);
      xstar(
        x,
        y,
        z,
        _xw.x * v,
        _xw.y * v + 1.5,
        _xw.z * v,
        R(4, 4.6),
        5,
        1.5,
        K_WILLOW,
        pal[0],
        dim(pal[0], 0.5),
        0.85
      );
    }
    xstar(x, y, z, 0, 0, 0, 0.22, 0, 0, K_FLASH, [1, 0.92, 0.8], null, 7);
    return 'big';
  },
  spiral(x, y, z, pal) {
    facingPlane(x, y, z);
    const arms = 6,
      per = 21;
    for (let a = 0; a < arms; a++)
      for (let j = 0; j < per; j++) {
        const th = (a / arms) * TAU + j * 0.12,
          sp = 5 + j * 0.55,
          c = Math.cos(th),
          s = Math.sin(th),
          tg = sp * 0.35;
        const vx = (_xa.x * c + _xb.x * s) * sp + (-_xa.x * s + _xb.x * c) * tg,
          vy = (_xa.y * c + _xb.y * s) * sp + (-_xa.y * s + _xb.y * c) * tg,
          vz = (_xa.z * c + _xb.z * s) * sp + (-_xa.z * s + _xb.z * c) * tg;
        xstar(x, y, z, vx, vy, vz, R(2.4, 2.8), 1.6, 1.05, K_STAR, a % 2 ? pal[1] : pal[0], pal[2], 0.9);
      }
    for (let k = 0; k < 72; k++) {
      const th = (k / 72) * TAU,
        c = Math.cos(th),
        s = Math.sin(th),
        sp = 16.5;
      xstar(
        x,
        y,
        z,
        (_xa.x * c + _xb.x * s) * sp,
        (_xa.y * c + _xb.y * s) * sp,
        (_xa.z * c + _xb.z * s) * sp,
        2.5,
        1.4,
        1.1,
        K_STAR,
        pal[2],
        pal[0],
        0.95
      );
    }
    xstar(x, y, z, 0, 0, 0, 0.2, 0, 0, K_FLASH, pal[0], null, 6);
    return 'big';
  },
  bloom(x, y, z, pal) {
    for (let k = 0; k < 40; k++) {
      sphereDir(_xw);
      const v = R(5, 6.5);
      xstar(x, y, z, _xw.x * v, _xw.y * v, _xw.z * v, 1.4, 1.5, 1.2, K_STAR, pal[1], pal[2], 0.85);
    }
    xstar(x, y, z, 0, 0, 0, 0.2, 0, 0, K_FLASH, pal[1], null, 5);
    facingPlane(x, y, z);
    const ca = _xa.clone(),
      cb = _xb.clone();
    for (let p = 0; p < 5; p++) {
      const th = (p / 5) * TAU + R(0, 1),
        px = x + (ca.x * Math.cos(th) + cb.x * Math.sin(th)) * 10,
        py = y + (ca.y * Math.cos(th) + cb.y * Math.sin(th)) * 10,
        pz = z + (ca.z * Math.cos(th) + cb.z * Math.sin(th)) * 10;
      XLATE.push({
        t: 0.42 + p * 0.07,
        fn: () => {
          facingPlane(px, py, pz);
          const rot = rand() * TAU;
          for (let k = 0; k < 64; k++) {
            const th2 = (k / 64) * TAU,
              r = Math.abs(Math.cos(2.5 * th2)),
              sp = 1.2 + 7.5 * r,
              c = Math.cos(th2 + rot),
              s = Math.sin(th2 + rot);
            xstar(
              px,
              py,
              pz,
              (_xa.x * c + _xb.x * s) * sp,
              (_xa.y * c + _xb.y * s) * sp,
              (_xa.z * c + _xb.z * s) * sp,
              R(1.8, 2.2),
              1.2,
              1.15,
              K_STAR,
              r > 0.6 ? pal[0] : pal[1],
              pal[2],
              0.8
            );
          }
          xstar(px, py, pz, 0, 0, 0, 0.16, 0, 0, K_FLASH, pal[1], null, 4);
          xPop(px, py, pz, 0.55);
        }
      });
    }
    return 'soft';
  },
  starburst(x, y, z, pal) {
    for (let k = 0; k < 26; k++) {
      sphereDir(_xw);
      const v = R(17, 19);
      xstar(x, y, z, _xw.x * v, _xw.y * v, _xw.z * v, R(1.7, 2.1), 2.4, 0.95, K_COMET, pal[2], pal[0], 1.0);
    }
    for (let k = 0; k < 34; k++) {
      sphereDir(_xw);
      const v = R(4, 6);
      xstar(x, y, z, _xw.x * v, _xw.y * v, _xw.z * v, R(1.3, 1.7), 1.5, 1.2, K_CRACKLE, pal[1], pal[1], 0.8);
    }
    xstar(x, y, z, 0, 0, 0, 0.22, 0, 0, K_FLASH, pal[2], null, 7);
    return 'big';
  },
  strobe(x, y, z, pal) {
    for (let k = 0; k < 125; k++) {
      sphereDir(_xw);
      const v = R(11.5, 13.5),
        c = pal[k % 3];
      xstar(x, y, z, _xw.x * v, _xw.y * v, _xw.z * v, R(2.7, 3.2), 2.4, 1.35, K_STROBE, c, c, R(0.95, 1.2));
    }
    xstar(x, y, z, 0, 0, 0, 0.2, 0, 0, K_FLASH, pal[2], null, 6);
    return 'crackle';
  },
  crackle(x, y, z, pal) {
    for (let k = 0; k < 95; k++) {
      sphereDir(_xw);
      const v = R(11, 13);
      xstar(
        x,
        y,
        z,
        _xw.x * v,
        _xw.y * v,
        _xw.z * v,
        R(1.5, 2.0),
        3,
        1.3,
        K_CRACKLE,
        k % 2 ? pal[2] : pal[0],
        pal[1],
        0.95
      );
    }
    for (let k = 0; k < 40; k++) {
      sphereDir(_xw);
      const v = R(6, 7);
      xstar(x, y, z, _xw.x * v, _xw.y * v, _xw.z * v, R(2.2, 2.6), 2, 1.2, K_STROBE, pal[1], pal[1], 0.9);
    }
    xstar(x, y, z, 0, 0, 0, 0.2, 0, 0, K_FLASH, pal[2], null, 6);
    return 'crackle';
  },
  cometHead(x, y, z, pal) {
    for (let k = 0; k < 30; k++) {
      sphereDir(_xw);
      const v = R(5, 7);
      xstar(x, y, z, _xw.x * v, _xw.y * v, _xw.z * v, R(1.1, 1.5), 2, 1.3, K_CRACKLE, pal[k % 3], pal[2], 0.8);
    }
    return 'crackle';
  }
};
/* launch a shell: it rises from the ground below the burst point and bursts there */
export function xLaunch(tx, ty, tz, shell, pal, opt) {
  opt = opt || {};
  const fuse = opt.fuse || R(2.2, 2.6),
    g = opt.g || 9;
  const sx = opt.sx === undefined ? tx + R(-2, 2) : opt.sx,
    sz = opt.sz === undefined ? tz + R(-2, 2) : opt.sz,
    sy = opt.sy || 0;
  ty = CRUISE_ALTITUDE;
  const r = {
    tx,
    ty,
    tz,
    x: sx,
    y: sy,
    z: sz,
    vx: (tx - sx) / fuse,
    vz: (tz - sz) / fuse,
    vy: (ty - sy) / fuse + 0.5 * g * fuse,
    g,
    t: 0,
    fuse,
    shell,
    pal,
    comet: !!opt.comet,
    tr: 0
  };
  XR.push(r);
  if (rand() < 0.55 || opt.comet) whoosh(r);
  return r;
}
function xBurst(r) {
  const kind = SHELL[r.shell](r.x, r.y, r.z, r.pal);
  boom(r);
  if (kind === 'crackle') XLATE.push({ t: R(1.0, 1.5), fn: () => xCrackle(r.x, r.y, r.z, RI(26, 40)) });
}
/* small sound for petal pops; a long crackle for strobes */
function xPop(x, y, z, v) {
  if (!ok()) return;
  fwInit();
  const sp = fwSpot(x, y, z),
    t = AC.currentTime + Math.min(sp.d / 340, 0.3),
    out = fwOut(sp.pan, 0.4);
  fwNoise(t, 0.06, 0.5 * v * sp.vol, 'highpass', 1800, 0, out, 0.001);
  fwNoise(t, 0.5, 0.25 * v * sp.vol, 'lowpass', 1400, 180, out, 0.004);
}
function xCrackle(x, y, z, n) {
  if (!ok()) return;
  fwInit();
  const sp = fwSpot(x, y, z),
    t = AC.currentTime + Math.min(sp.d / 340, 0.3),
    out = fwOut(sp.pan, 0.45);
  for (let k = 0; k < n; k++)
    fwNoise(t + R(0, 1.2), R(0.01, 0.03), R(0.08, 0.25) * sp.vol, 'highpass', R(2600, 5200), 0, out, 0.001);
}
export function updateXF(dt, t) {
  for (let k = XLATE.length - 1; k >= 0; k--) {
    const e = XLATE[k];
    e.t -= dt;
    if (e.t <= 0) {
      XLATE.splice(k, 1);
      e.fn();
    }
  }
  for (let k = XR.length - 1; k >= 0; k--) {
    const r = XR[k];
    r.t += dt;
    r.vy -= r.g * dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.z += r.vz * dt;
    r.tr -= dt;
    if (r.tr <= 0) {
      r.tr = r.comet ? 0.012 : 0.03;
      const c = r.comet ? r.pal[(k + ((r.t * 8) | 0)) % 3] : [1, 0.78, 0.5];
      xstar(
        r.x + R(-0.1, 0.1),
        r.y,
        r.z + R(-0.1, 0.1),
        R(-0.4, 0.4),
        R(-1.5, -0.5),
        R(-0.4, 0.4),
        r.comet ? R(0.8, 1.2) : 0.5,
        1.2,
        1.5,
        K_SPARK,
        c,
        dim(c, 0.3),
        r.comet ? R(0.6, 0.9) : 0.42
      );
    }
    if (r.t >= r.fuse) {
      r.x = r.tx;
      r.y = r.ty;
      r.z = r.tz;
      XR.splice(k, 1);
      if (r.comet) {
        SHELL.cometHead(r.x, r.y, r.z, r.pal);
        boom(r);
        XLATE.push({ t: R(0.6, 1.0), fn: () => xCrackle(r.x, r.y, r.z, 18) });
      } else xBurst(r);
    }
  }
  for (let i = 0; i < XF_N; i++) {
    const L = XL[i];
    if (L <= 0) {
      xf.a[i] = 0;
      continue;
    }
    const nl = L - dt;
    XL[i] = nl;
    const kind = XK[i];
    if (nl <= 0 && kind === K_CRACKLE) {
      for (let m = 0; m < 3; m++)
        xstar(
          xf.p[i * 3] + R(-0.6, 0.6),
          xf.p[i * 3 + 1] + R(-0.6, 0.6),
          xf.p[i * 3 + 2] + R(-0.6, 0.6),
          0,
          0,
          0,
          R(0.08, 0.2),
          0,
          0,
          K_FLASH,
          [1, 0.96, 0.82],
          null,
          R(1.0, 1.6)
        );
      xf.a[i] = 0;
      continue;
    }
    const d = Math.exp(-XD[i] * dt);
    XV[i * 3] *= d;
    XV[i * 3 + 1] = XV[i * 3 + 1] * d - XG[i] * dt;
    XV[i * 3 + 2] *= d;
    xf.p[i * 3] += XV[i * 3] * dt;
    xf.p[i * 3 + 1] += XV[i * 3 + 1] * dt;
    xf.p[i * 3 + 2] += XV[i * 3 + 2] * dt;
    const u = 1 - nl / XM[i];
    let a = Math.min(1, nl * 1.4);
    if (kind === K_WILLOW || kind === K_COMET) {
      XE[i] -= dt;
      if (XE[i] <= 0) {
        XE[i] = kind === K_COMET ? 0.03 : 0.075;
        const c = [xf.c[i * 3], xf.c[i * 3 + 1], xf.c[i * 3 + 2]];
        xstar(
          xf.p[i * 3],
          xf.p[i * 3 + 1],
          xf.p[i * 3 + 2],
          XV[i * 3] * 0.1,
          XV[i * 3 + 1] * 0.1 - 0.3,
          XV[i * 3 + 2] * 0.1,
          kind === K_WILLOW ? R(1.0, 1.5) : R(0.4, 0.7),
          kind === K_WILLOW ? 1.6 : 2,
          1.8,
          K_SPARK,
          c,
          dim(c, 0.25),
          kind === K_WILLOW ? 0.5 : 0.45
        );
      }
    }
    if (kind === K_STROBE) a *= Math.sin(t * 46 + i * 1.7) > 0.15 ? 1 : 0.08;
    else if (kind === K_FLASH) a = nl / XM[i];
    else if (kind === K_STAR || kind === K_CRACKLE) a *= 0.8 + 0.2 * Math.sin(i + nl * 30);
    xf.a[i] = a;
    xf.s[i] = kind === K_FLASH ? XS[i] * (0.6 + (0.4 * nl) / XM[i]) : XS[i] * (1 - u * 0.35);
    if (u > 0.35) {
      const w = ((u - 0.35) / 0.65) * dt * 1.6;
      xf.c[i * 3] += (XC2[i * 3] - xf.c[i * 3]) * w;
      xf.c[i * 3 + 1] += (XC2[i * 3 + 1] - xf.c[i * 3 + 1]) * w;
      xf.c[i * 3 + 2] += (XC2[i * 3 + 2] - xf.c[i * 3 + 2]) * w;
    }
  }
  xf.g.attributes.position.needsUpdate = true;
  xf.g.attributes.a.needsUpdate = true;
  xf.g.attributes.sz.needsUpdate = true;
  xf.g.attributes.color.needsUpdate = true;
}
