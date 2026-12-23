import * as THREE from 'three';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL, R, TAU, pick, rand } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { scene } from '../world/map.js';
import { camera } from '../engine/renderer.js';
import { ADD_MAT, SOFT_MAT, pointPool, snow } from '../fx/particles.js';
import { clock } from '../characters/behaviour.js';
import { SPX_ATLAS } from './sleigh.js';

/* ---------- glowing ribbons behind the runners, stardust, slipstream streaks ---------- */
function mkRibbon(n) {
  const pos = new Float32Array(n * 6),
    col = new Float32Array(n * 6),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ix = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  m.frustumCulled = false;
  m.visible = false;
  scene.add(m);
  return { m, g, pos, col, n, hist: [] };
}
export const RIBBONS = [mkRibbon(46), mkRibbon(46)];
export function ribbonStep(R, p, side, width, fade, c) {
  const h = R.hist;
  if (!h.length || h.length < 2 || h[1].p.distanceToSquared(p) > 0.5) {
    h.unshift({ p: p.clone(), s: side.clone() });
    if (h.length > R.n) h.pop();
  } else {
    h[0].p.copy(p);
    h[0].s.copy(side);
  }
  for (let i = 0; i < R.n; i++) {
    const e = h[Math.min(i, h.length - 1)],
      k = i / (R.n - 1),
      w = width * (1 - k * 0.7) * 0.32,
      a = i < h.length ? (1 - k) * (1 - k) * fade * 0.52 : 0,
      j = i * 6;
    R.pos[j] = e.p.x + e.s.x * w;
    R.pos[j + 1] = e.p.y + e.s.y * w;
    R.pos[j + 2] = e.p.z + e.s.z * w;
    R.pos[j + 3] = e.p.x - e.s.x * w;
    R.pos[j + 4] = e.p.y - e.s.y * w;
    R.pos[j + 5] = e.p.z - e.s.z * w;
    const tw = 0.75 + 0.25 * Math.sin(i * 0.9 - clock.t * 9);
    R.col[j] = R.col[j + 3] = c[0] * a * tw;
    R.col[j + 1] = R.col[j + 4] = c[1] * a * tw;
    R.col[j + 2] = R.col[j + 5] = c[2] * a * tw;
  }
  R.g.attributes.position.needsUpdate = true;
  R.g.attributes.color.needsUpdate = true;
}
const SD_N = IS_SMALL ? 600 : 1000,
  sdust = pointPool(SD_N, ADD_MAT, [1, 0.9, 0.6]),
  sdV = new Float32Array(SD_N * 4);
let sdI = 0;
export function dust(x, y, z, vx, vy, vz, life, size, c) {
  const i = sdI++ % SD_N;
  sdust.p[i * 3] = x;
  sdust.p[i * 3 + 1] = y;
  sdust.p[i * 3 + 2] = z;
  sdV[i * 4] = vx;
  sdV[i * 4 + 1] = vy;
  sdV[i * 4 + 2] = vz;
  sdV[i * 4 + 3] = life;
  sdust.s[i] = size;
  sdust.c[i * 3] = c[0];
  sdust.c[i * 3 + 1] = c[1];
  sdust.c[i * 3 + 2] = c[2];
}
export function updateDust(dt) {
  for (let i = 0; i < SD_N; i++) {
    const L = sdV[i * 4 + 3];
    if (L <= 0) {
      sdust.a[i] = 0;
      continue;
    }
    sdV[i * 4 + 3] = L - dt;
    const d = Math.exp(-1.4 * dt);
    sdV[i * 4] *= d;
    sdV[i * 4 + 1] = sdV[i * 4 + 1] * d - 0.9 * dt;
    sdV[i * 4 + 2] *= d;
    sdust.p[i * 3] += sdV[i * 4] * dt;
    sdust.p[i * 3 + 1] += sdV[i * 4 + 1] * dt;
    sdust.p[i * 3 + 2] += sdV[i * 4 + 2] * dt;
    sdust.a[i] = Math.min(1, L * 1.2) * (0.6 + 0.4 * Math.sin(i * 3.1 + L * 24));
  }
  sdust.g.attributes.position.needsUpdate = true;
  sdust.g.attributes.a.needsUpdate = true;
  sdust.g.attributes.sz.needsUpdate = true;
  sdust.g.attributes.color.needsUpdate = true;
}
export const SL_N = IS_SMALL ? 50 : 80,
  slP = new Float32Array(SL_N * 6),
  slC = new Float32Array(SL_N * 6),
  slW = [];
export const slG = new THREE.BufferGeometry();
slG.setAttribute('position', new THREE.BufferAttribute(slP, 3));
slG.setAttribute('color', new THREE.BufferAttribute(slC, 3));
export const SLIP = new THREE.LineSegments(
  slG,
  new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
);
SLIP.frustumCulled = false;
SLIP.visible = false;
scene.add(SLIP);
for (let i = 0; i < SL_N; i++) slW.push(new THREE.Vector3(1e6, 0, 0));

/* ---------- special snow: sprites from the atlas that spin, sway and swirl around you ---------- */
export const SNOW_MAT = SOFT_MAT.clone();
SNOW_MAT.uniforms = { uScale: SOFT_MAT.uniforms.uScale, uFade: { value: 1 } };
SNOW_MAT.fragmentShader = SNOW_MAT.fragmentShader
  .replace('varying float vA;', 'uniform float uFade;varying float vA;')
  .replace('vA*pow(', 'uFade*vA*pow(');
snow.pts.material = SNOW_MAT;
const SPS_N = IS_SMALL ? 900 : 1500;
export const SPS_MAT = new THREE.ShaderMaterial({
  uniforms: { uScale: SOFT_MAT.uniforms.uScale, uFade: { value: 0 }, uTex: { value: SPX_ATLAS } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `attribute float a;attribute float sz;attribute vec3 color;attribute float rot;attribute float spr;uniform float uScale,uFade;varying float vA;varying vec3 vC;varying float vR;varying float vS;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);float d=length(mv.xyz);vA=a*uFade*exp(-${(TCFG.fogDensity * 0.8).toFixed(5)}*d)*smoothstep(0.7,2.4,d);vC=color;vR=rot;vS=spr;
      gl_PointSize=sz*uScale/(-mv.z);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `uniform sampler2D uTex;varying float vA;varying vec3 vC;varying float vR;varying float vS;
    void main(){vec2 p=gl_PointCoord-0.5;float c=cos(vR),s=sin(vR);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+0.5;if(p.x<0.0||p.y<0.0||p.x>1.0||p.y>1.0)discard;
      float tx=mod(vS,2.0),ty=floor(vS/2.0);vec4 t=texture2D(uTex,vec2((tx+p.x)*0.5,1.0-(ty+p.y)*0.5));gl_FragColor=vec4(vC*t.rgb,vA*t.a);}`
});
export const SPS = (() => {
  const g = new THREE.BufferGeometry(),
    n = SPS_N;
  const p = new Float32Array(n * 3),
    a = new Float32Array(n),
    s = new Float32Array(n),
    c = new Float32Array(n * 3),
    r = new Float32Array(n),
    sp = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('a', new THREE.BufferAttribute(a, 1));
  g.setAttribute('sz', new THREE.BufferAttribute(s, 1));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('rot', new THREE.BufferAttribute(r, 1));
  g.setAttribute('spr', new THREE.BufferAttribute(sp, 1));
  const pts = new THREE.Points(g, SPS_MAT);
  pts.frustumCulled = false;
  pts.visible = false;
  scene.add(pts);
  return {
    g,
    p,
    a,
    s,
    c,
    r,
    sp,
    n,
    pts,
    vy: new Float32Array(n),
    ph: new Float32Array(n),
    spin: new Float32Array(n),
    base: new Float32Array(n),
    preset: null
  };
})();
export function spsSeed(ps) {
  const S = SPS,
    cx = camera.position.x,
    cy = camera.position.y,
    cz = camera.position.z;
  S.preset = ps;
  for (let i = 0; i < S.n; i++) {
    S.p[i * 3] = cx + R(-30, 30);
    S.p[i * 3 + 1] = cy + R(-18, 16);
    S.p[i * 3 + 2] = cz + R(-30, 30);
    const col = pick(ps.colors);
    S.c[i * 3] = col[0];
    S.c[i * 3 + 1] = col[1];
    S.c[i * 3 + 2] = col[2];
    S.s[i] = R(ps.size[0], ps.size[1]);
    S.sp[i] = pick(ps.sprites);
    S.r[i] = rand() * TAU;
    S.vy[i] = R(0.6, 1.25) * ps.fall;
    S.ph[i] = rand() * TAU;
    S.spin[i] = R(-1, 1) * ps.spin;
    S.base[i] = R(0.6, 1);
  }
  for (const k of ['color', 'sz', 'spr']) S.g.attributes[k].needsUpdate = true;
}
export function spsUpdate(dt, t) {
  const S = SPS,
    ps = S.preset;
  if (!ps || !S.pts.visible) return;
  const cx = camera.position.x,
    cy = camera.position.y,
    cz = camera.position.z;
  for (let i = 0; i < S.n; i++) {
    const j = i * 3;
    let x = S.p[j],
      y = S.p[j + 1],
      z = S.p[j + 2];
    const dx = x - cx,
      dz = z - cz,
      rr = Math.hypot(dx, dz) + 1;
    const sw = Math.sin(t * 1.3 + S.ph[i]) * ps.sway,
      vt = ps.vortex * (0.6 + rr / 30);
    x += (sw * 0.6 + (-dz / rr) * vt + 0.15) * dt;
    z += (Math.cos(t * 0.9 + S.ph[i]) * ps.sway * 0.5 + (dx / rr) * vt) * dt;
    y -= S.vy[i] * dt * (1 + 0.3 * Math.sin(t * 2 + S.ph[i]));
    if (x - cx > 30) x -= 60;
    else if (x - cx < -30) x += 60;
    if (z - cz > 30) z -= 60;
    else if (z - cz < -30) z += 60;
    if (y - cy < -18) y += 34;
    else if (y - cy > 16) y -= 34;
    S.p[j] = x;
    S.p[j + 1] = y;
    S.p[j + 2] = z;
    S.r[i] += S.spin[i] * dt;
    S.a[i] = S.base[i] * (1 - ps.twinkle * 0.55 + ps.twinkle * 0.55 * Math.sin(t * 5 + S.ph[i] * 7));
  }
  S.g.attributes.position.needsUpdate = true;
  S.g.attributes.a.needsUpdate = true;
  S.g.attributes.rot.needsUpdate = true;
}
