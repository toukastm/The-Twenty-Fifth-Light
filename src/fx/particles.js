import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL, R, RI, TAU, _s3, _v3, pick, rand } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { SMOKE_SRC, scene } from '../world/map.js';
import { camera } from '../engine/renderer.js';
import { CRUISE_ALTITUDE } from '../world/landmark.js';
import { hLocal } from '../world/scenery.js';
import { _sm } from '../characters/character.js';
import { P, player } from '../player/input.js';

/* ---------- effects: snow, chimney smoke, sparkles, fireworks, footprints ---------- */
export const SOFT_MAT = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 600 } },
  transparent: true,
  depthWrite: false,
  vertexShader: `attribute float a;attribute float sz;attribute vec3 color;uniform float uScale;varying float vA;varying vec3 vC;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vA=a*exp(-${(TCFG.fogDensity * 1.05).toFixed(5)}*length(mv.xyz));vC=color;gl_PointSize=sz*uScale/(-mv.z);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying float vA;varying vec3 vC;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;gl_FragColor=vec4(vC,vA*pow(1.0-r,1.6));}`
});
export const ADD_MAT = SOFT_MAT.clone();
ADD_MAT.blending = THREE.AdditiveBlending;
ADD_MAT.uniforms = SOFT_MAT.uniforms;
export function pointPool(n, mat, col) {
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3),
    a = new Float32Array(n),
    s = new Float32Array(n),
    c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c[i * 3] = col[0];
    c[i * 3 + 1] = col[1];
    c[i * 3 + 2] = col[2];
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('a', new THREE.BufferAttribute(a, 1));
  g.setAttribute('sz', new THREE.BufferAttribute(s, 1));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return { g, p, a, s, c, n, pts };
}
export const SNOW_N = IS_SMALL ? 1100 : 1900,
  snow = pointPool(SNOW_N, SOFT_MAT, [1, 1, 1]),
  snowV = new Float32Array(SNOW_N * 2);
for (let i = 0; i < SNOW_N; i++) {
  snow.p[i * 3] = R(-35, 35);
  snow.p[i * 3 + 1] = R(0, 26);
  snow.p[i * 3 + 2] = R(-35, 35) + 117;
  snow.a[i] = R(0.55, 0.95);
  snow.s[i] = R(0.07, 0.15);
  snowV[i * 2] = R(0.7, 1.4);
  snowV[i * 2 + 1] = rand() * TAU;
}
export function updateSnow(dt, t) {
  const cx = camera.position.x,
    cz = camera.position.z,
    h = P.house;
  for (let i = 0; i < SNOW_N; i++) {
    const j = i * 3;
    let x = snow.p[j],
      y = snow.p[j + 1],
      z = snow.p[j + 2];
    y -= snowV[i * 2] * dt;
    x += Math.sin(t * 0.7 + snowV[i * 2 + 1]) * 0.35 * dt + 0.12 * dt;
    z += Math.cos(t * 0.5 + snowV[i * 2 + 1]) * 0.25 * dt;
    if (y < 0) {
      y += 26;
      x = cx + R(-35, 35);
      z = cz + R(-35, 35);
    }
    if (Math.abs(z - cz) > 70) z = cz + R(-35, 35);
    if (Math.abs(x - cx) > 70) x = cx + R(-35, 35);
    if (x - cx > 35) x -= 70;
    else if (x - cx < -35) x += 70;
    if (z - cz > 35) z -= 70;
    else if (z - cz < -35) z += 70;
    snow.p[j] = x;
    snow.p[j + 1] = y;
    snow.p[j + 2] = z;
    if (h) {
      const l = hLocal(h, x, z);
      snow.a[i] = Math.abs(l.x) < h.W / 2 && Math.abs(l.z) < h.D / 2 && y < h.H + 3 ? 0 : 0.8;
    } else snow.a[i] = late.CATH.snowCut && late.cathSnowIn(x, y, z) ? 0 : 0.8;
  }
  const cut = !!h || late.CATH.snowCut;
  snow.g.attributes.position.needsUpdate = true;
  if (cut || snow.dirtyA) {
    snow.g.attributes.a.needsUpdate = true;
    snow.dirtyA = cut;
  }
}
const SMK_PER = 5,
  smoke = pointPool(SMOKE_SRC.length * SMK_PER, SOFT_MAT, [0.78, 0.78, 0.88]);
export function updateSmoke(t) {
  for (let k = 0; k < SMOKE_SRC.length; k++) {
    const s = SMOKE_SRC[k];
    for (let j = 0; j < SMK_PER; j++) {
      const i = k * SMK_PER + j,
        age = (t * 0.22 + j / SMK_PER + k * 0.137) % 1;
      smoke.p[i * 3] = s.x + age * 1.6 + Math.sin(t + k) * 0.2 * age;
      smoke.p[i * 3 + 1] = s.y + age * 3.4;
      smoke.p[i * 3 + 2] = s.z + age * 0.5;
      smoke.s[i] = 0.5 + age * 1.6;
      smoke.a[i] = s.house.node.visible && s.house.roofM.visible ? Math.sin(age * Math.PI) * 0.3 : 0;
    }
  }
  smoke.g.attributes.position.needsUpdate = true;
  smoke.g.attributes.a.needsUpdate = true;
  smoke.g.attributes.sz.needsUpdate = true;
}
const SPK_N = 120,
  spk = pointPool(SPK_N, ADD_MAT, [1, 0.85, 0.4]),
  spkV = new Float32Array(SPK_N * 4);
let spkI = 0;
export function sparkle(x, y, z, n, col) {
  for (let k = 0; k < n; k++) {
    const i = spkI++ % SPK_N;
    spk.p[i * 3] = x;
    spk.p[i * 3 + 1] = y;
    spk.p[i * 3 + 2] = z;
    const a = rand() * TAU,
      u = R(0.6, 1.8);
    spkV[i * 4] = Math.cos(a) * u;
    spkV[i * 4 + 1] = R(1.2, 3);
    spkV[i * 4 + 2] = Math.sin(a) * u;
    spkV[i * 4 + 3] = 1;
    spk.s[i] = R(0.12, 0.26);
    const c = col || (rand() < 0.5 ? [1, 0.85, 0.4] : [1, 0.6, 0.7]);
    spk.c[i * 3] = c[0];
    spk.c[i * 3 + 1] = c[1];
    spk.c[i * 3 + 2] = c[2];
  }
  spk.g.attributes.color.needsUpdate = true;
}
export function updateSparks(dt) {
  for (let i = 0; i < SPK_N; i++) {
    if (spkV[i * 4 + 3] <= 0) {
      spk.a[i] = 0;
      continue;
    }
    spkV[i * 4 + 3] -= dt * 0.9;
    spkV[i * 4 + 1] -= dt * 2.2;
    spk.p[i * 3] += spkV[i * 4] * dt;
    spk.p[i * 3 + 1] += spkV[i * 4 + 1] * dt;
    spk.p[i * 3 + 2] += spkV[i * 4 + 2] * dt;
    spk.a[i] = Math.max(0, spkV[i * 4 + 3]);
  }
  spk.g.attributes.position.needsUpdate = true;
  spk.g.attributes.a.needsUpdate = true;
  spk.g.attributes.sz.needsUpdate = true;
}
const FW_N = 1400,
  fw = pointPool(FW_N, ADD_MAT, [1, 1, 1]),
  fwV = new Float32Array(FW_N * 4);
let fwI = 0;
live.fwT = 0;
live.fwNext = 0;
export const ROCKETS = [];
const FW_COLS = [
  [1, 0.35, 0.35],
  [1, 0.82, 0.35],
  [0.45, 1, 0.6],
  [0.45, 0.7, 1],
  [1, 0.5, 0.9],
  [1, 1, 1],
  [0.75, 0.5, 1]
];
export function launch() {
  const r = {
    x: R(-14, 14),
    z: R(-14, 14),
    y: 2,
    vy: R(19, 23),
    fuse: R(1.1, 1.5),
    col: pick(FW_COLS),
    col2: pick(FW_COLS)
  };
  r.vy = (CRUISE_ALTITUDE - r.y) / r.fuse + 3 * r.fuse;
  ROCKETS.push(r);
  late.whoosh(r);
}
function burst(r) {
  const n = RI(70, 110),
    sp = R(6, 9);
  for (let k = 0; k < n; k++) {
    const i = fwI++ % FW_N;
    const u = rand() * 2 - 1,
      a = rand() * TAU,
      q = Math.sqrt(1 - u * u);
    const v = sp * R(0.85, 1);
    fw.p[i * 3] = r.x;
    fw.p[i * 3 + 1] = r.y;
    fw.p[i * 3 + 2] = r.z;
    fwV[i * 4] = q * Math.cos(a) * v;
    fwV[i * 4 + 1] = u * v;
    fwV[i * 4 + 2] = q * Math.sin(a) * v;
    fwV[i * 4 + 3] = R(1.6, 2.4);
    const c = k % 3 ? r.col : r.col2;
    fw.c[i * 3] = c[0];
    fw.c[i * 3 + 1] = c[1];
    fw.c[i * 3 + 2] = c[2];
    fw.s[i] = R(0.45, 0.7);
  }
  fw.g.attributes.color.needsUpdate = true;
  late.boom(r);
}
export function updateFireworks(dt) {
  if (live.fwT > 0) {
    live.fwT -= dt;
    live.fwNext -= dt;
    if (live.fwNext <= 0) {
      launch();
      live.fwNext = R(0.35, 0.9);
    }
  }
  for (let k = ROCKETS.length - 1; k >= 0; k--) {
    const r = ROCKETS[k];
    r.y += r.vy * dt;
    r.vy -= 6 * dt;
    r.fuse -= dt;
    const i = fwI++ % FW_N;
    fw.p[i * 3] = r.x + R(-0.1, 0.1);
    fw.p[i * 3 + 1] = r.y;
    fw.p[i * 3 + 2] = r.z;
    fwV[i * 4] = 0;
    fwV[i * 4 + 1] = -1;
    fwV[i * 4 + 2] = 0;
    fwV[i * 4 + 3] = 0.5;
    fw.s[i] = 0.35;
    fw.c[i * 3] = 1;
    fw.c[i * 3 + 1] = 0.8;
    fw.c[i * 3 + 2] = 0.5;
    fw.g.attributes.color.needsUpdate = true;
    if (r.fuse <= 0) {
      r.y = CRUISE_ALTITUDE;
      burst(r);
      ROCKETS.splice(k, 1);
    }
  }
  for (let i = 0; i < FW_N; i++) {
    const L = fwV[i * 4 + 3];
    if (L <= 0) {
      fw.a[i] = 0;
      continue;
    }
    fwV[i * 4 + 3] = L - dt;
    const drag = Math.exp(-1.6 * dt);
    fwV[i * 4] *= drag;
    fwV[i * 4 + 1] = fwV[i * 4 + 1] * drag - 3.2 * dt;
    fwV[i * 4 + 2] *= drag;
    fw.p[i * 3] += fwV[i * 4] * dt;
    fw.p[i * 3 + 1] += fwV[i * 4 + 1] * dt;
    fw.p[i * 3 + 2] += fwV[i * 4 + 2] * dt;
    fw.a[i] = Math.min(1, L) * (0.75 + 0.25 * Math.sin(i + L * 30));
  }
  fw.g.attributes.position.needsUpdate = true;
  fw.g.attributes.a.needsUpdate = true;
  fw.g.attributes.sz.needsUpdate = true;
}
const FP_N = 140,
  foot = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.17, 0.27).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x8793bd,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      alphaMap: (() => {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 48;
        const x = c.getContext('2d');
        x.fillStyle = '#000';
        x.fillRect(0, 0, 32, 48);
        x.filter = 'blur(1.200px)';
        x.fillStyle = '#fff';
        x.beginPath();
        x.ellipse(16, 16, 9.5, 13, 0, 0, 7);
        x.fill();
        x.beginPath();
        x.ellipse(16, 38, 7.5, 7, 0, 0, 7);
        x.fill();
        return new THREE.CanvasTexture(c);
      })()
    }),
    FP_N
  );
foot.count = 0;
foot.frustumCulled = false;
scene.add(foot);
let fpI = 0;
export const _fq = new THREE.Quaternion(),
  _fy = new THREE.Vector3(0, 1, 0);
export function footprint(side) {
  const a = player.yaw,
    c = Math.cos(a),
    s = Math.sin(a);
  _fq.setFromAxisAngle(_fy, a);
  _sm.compose(_v3.set(player.x + side * 0.15 * c, P.base + 0.014, player.z - side * 0.15 * s), _fq, _s3.set(1, 1, 1));
  foot.setMatrixAt(fpI % FP_N, _sm);
  fpI++;
  foot.count = Math.min(FP_N, fpI);
  foot.instanceMatrix.needsUpdate = true;
}

/* reached from modules that load before this one */
provide({
  SOFT_MAT
});
