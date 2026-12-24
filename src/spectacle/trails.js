import * as THREE from 'three';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL, R, TAU, pick, rand } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { scene } from '../world/map.js';
import { camera } from '../engine/renderer.js';
import { A } from '../engine/lighting.js';
import { SOFT_MAT, pointPool, snow } from '../fx/particles.js';
import '../characters/behaviour.js'; // evaluation order: the loader awaits that module first
import { SPX_ATLAS } from './sleigh.js';

/* ---------- ribbons of light behind the runners ----------
   A strip that remembers where the runner has been. Across, it is a thin bright thread in a soft veil; along, it cools
   from candle gold to the colour it was given, thins out and is gone. Nothing is allocated while it runs. */
const RIBBON_MAT = new THREE.ShaderMaterial({
  uniforms: { uTime: A.uniforms.uTime },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec4 tint; attribute vec2 along; varying vec4 vC; varying vec2 vU; void main(){ vC = tint; vU = along; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  /* the tints are given as they should look on the screen: squared, they are light */
  fragmentShader: `uniform float uTime; varying vec4 vC; varying vec2 vU;
    void main(){ float x = abs(vU.x), k = vU.y, thread = exp(-x*x*70.0), veil = pow(1.0-x,2.2);
      float shimmer = .62+.38*sin(k*46.0-uTime*7.0+sin(k*17.0+uTime*2.0)*1.6+x*2.0);
      vec3 c = mix(vec3(1.0,.80,.42),vC.rgb*vC.rgb,smoothstep(.0,.55,k));
      gl_FragColor = vec4(c*(thread*(1.0-k)*.5+veil*(.40-.2*k))*shimmer*vC.a,1.0);
      /* laid over a finished picture the same light counts for more */
      #ifdef TONE_MAPPING
        gl_FragColor.rgb *= .4;
      #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
export function mkRibbon(n, parent, gap = 0.7) {
  const pos = new Float32Array(n * 6),
    tint = new Float32Array(n * 8),
    along = new Float32Array(n * 4),
    ix = [],
    g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) {
    along.set([-1, i / (n - 1), 1, i / (n - 1)], i * 4);
    if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('along', new THREE.BufferAttribute(along, 2));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, RIBBON_MAT);
  m.name = 'ribbon';
  m.frustumCulled = false;
  m.visible = false;
  parent.add(m);
  /* past: x, y, z of the runner and the direction across it, newest first; `hist.length = 0` forgets them */
  return { m, g, pos, tint, n, gap: gap * gap, past: new Float32Array(n * 6), hist: { length: 0 } };
}
export const RIBBONS = [mkRibbon(60, scene), mkRibbon(60, scene)];
export function ribbonStep(R, p, side, width, fade, c) {
  const h = R.past,
    d = R.hist.length > 1 ? (h[6] - p.x) ** 2 + (h[7] - p.y) ** 2 + (h[8] - p.z) ** 2 : 1e9;
  if (d > R.gap) {
    h.copyWithin(6, 0, h.length - 6);
    R.hist.length = Math.min(R.n, R.hist.length + 1);
  }
  h[0] = p.x;
  h[1] = p.y;
  h[2] = p.z;
  h[3] = side.x;
  h[4] = side.y;
  h[5] = side.z;
  /* the strip slides with its newest point, or it would tick every time a new one is added */
  const slide = d > R.gap ? 0 : Math.sqrt(d / R.gap),
    last = R.hist.length - 1;
  for (let i = 0; i < R.n; i++) {
    const e = Math.min(i, last) * 6,
      k = Math.min(1, (i + (i ? slide : 0)) / (R.n - 1)),
      w = width * (0.42 + 1.5 * k),
      a = i <= last ? (1 - k) * (1 - k) * fade : 0;
    for (let q = 0; q < 3; q++) {
      R.pos[i * 6 + q] = h[e + q] + h[e + 3 + q] * w;
      R.pos[i * 6 + 3 + q] = h[e + q] - h[e + 3 + q] * w;
      R.tint[i * 8 + q] = R.tint[i * 8 + 4 + q] = c[q];
    }
    R.tint[i * 8 + 3] = R.tint[i * 8 + 7] = a;
  }
  R.g.attributes.position.needsUpdate = true;
  R.g.attributes.tint.needsUpdate = true;
}

/* ---------- stardust ----------
   Grains, not discs: each has a hard bright heart a few centimetres wide and next to nothing around it. Under a pixel
   and a half it stops shrinking and grows dim instead, so far dust is a shimmer and near dust a spark. */
export const DUST_MAT = new THREE.ShaderMaterial({
  uniforms: { uScale: SOFT_MAT.uniforms.uScale },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `attribute float a; attribute float sz; attribute vec3 color; uniform float uScale; varying vec3 vC;
    void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); float d = length(mv.xyz), real = sz*.42*uScale/d, px = clamp(real,1.5,18.0);
      vC = color*color*a*min(1.0,real*real/(px*px)*1.6+.1)*exp(-${(TCFG.fogDensity * 0.5).toFixed(5)}*d); gl_PointSize = px*4.0; gl_Position = projectionMatrix*mv; if (a <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 q = (gl_PointCoord-.5)*2.0; float r = length(q); if (r > 1.0) discard;
      gl_FragColor = vec4(vC*(exp(-r*r*26.0)*3.4+.13*exp(-r*4.6)*(1.0-r)+.35*exp(-abs(q.x*q.y)*260.0)*exp(-r*7.0)),1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const SD_N = IS_SMALL ? 600 : 1000,
  sdust = pointPool(SD_N, DUST_MAT, [1, 0.9, 0.6]),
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
export const SNOW_MAT = snow.pts.material;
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
      rr = Math.sqrt(dx * dx + dz * dz) + 1;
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
