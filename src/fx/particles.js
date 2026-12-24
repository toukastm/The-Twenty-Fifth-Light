import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL, R, RI, TAU, _s3, _v3, damp, mulberry32, pick, rand } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { SMOKE_SRC, scene } from '../world/map.js';
import { perf } from '../engine/renderer.js';
import { MOON_DIR, moonL, sources } from '../engine/lighting.js';
import { CRUISE_ALTITUDE, DU, dom } from '../world/landmark.js';
import { WIND } from '../world/sky/night.js';
import { PRINT_SIZE, printGeometry, printMaterial } from '../world/terrain/tracks.js';
import { _sm } from '../characters/character.js';
import { P, player } from '../player/input.js';

/* ---------- effects: snow, chimney smoke, sparkles, fireworks, footprints ---------- */
export const SOFT_MAT = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 600 } },
  transparent: true,
  depthWrite: false,
  vertexShader: `attribute float a;attribute float sz;attribute vec3 color;uniform float uScale;varying float vA;varying vec3 vC;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vA=a*exp(-${(TCFG.fogDensity * 1.05).toFixed(5)}*length(mv.xyz));vC=color;gl_PointSize=sz*uScale/(-mv.z);gl_Position=projectionMatrix*mv;}`,
  /* colours are given as they should look on the screen; the first line turns them back into light */
  fragmentShader: `varying float vA;varying vec3 vC;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;vec3 c=vC*vC;gl_FragColor=vec4(c*(0.7+0.9*c),vA*pow(1.0-r,1.6));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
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
/* ---------- falling snow ----------
   Four veils of it, each a box of flakes that travels with the lens: a few close enough to be out of focus, a crowd at
   talking distance, a fine far one that gives the air its depth, and one the story lays over them (see nearStep).
   The card moves every flake. What it is given is only how far the snow has fallen and drifted so far, so when the town's
   clock stands still that number stands still and every flake hangs where it was, for as long as anybody cares to look. */
const VEILS = [
    { n: 70, box: 10, size: [0.012, 0.02] },
    { n: 900, box: 10, size: [0.02, 0.046], story: true },
    { n: 1250, box: 30, size: [0.02, 0.042] },
    { n: 2300, box: 60, size: [0.034, 0.066] }
  ],
  THIN = [1, 0.72, 0.46], // how much of it a slower machine draws, by perf.tier; the far veil goes first
  WRAP = 480, // every box goes into it a whole number of times, also at an eighth of the speed
  LAMPS = 6,
  INDOORS = 6;
const SNOW_MAT = new THREE.ShaderMaterial({
  uniforms: {
    uScale: SOFT_MAT.uniforms.uScale,
    uFade: { value: 1 },
    uNear: { value: 0 },
    uFall: { value: new THREE.Vector3() },
    uSway: { value: 0 },
    uSky: { value: new THREE.Color() },
    uMoon: { value: new THREE.Color() },
    uMoonDir: { value: MOON_DIR },
    /* the lamps nearby: a flake that sinks through their light turns gold */
    uLampP: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -99, 0, 0)) },
    uLampC: { value: Array.from({ length: LAMPS }, () => new THREE.Color()) },
    /* places with a roof, as (x, z, half width, half depth) and (cos, sin, height) */
    uRoof: { value: Array.from({ length: INDOORS }, () => new THREE.Vector4()) },
    uRoofT: { value: Array.from({ length: INDOORS }, () => new THREE.Vector3(1, 0, 0)) },
    uRoofs: { value: 0 }
  },
  transparent: true,
  depthWrite: false,
  vertexShader: `attribute vec4 kind; uniform float uScale,uFade,uNear,uSway; uniform vec3 uFall,uSky,uMoon,uMoonDir; uniform vec4 uLampP[${LAMPS}]; uniform vec3 uLampC[${LAMPS}]; uniform vec4 uRoof[${INDOORS}]; uniform vec3 uRoofT[${INDOORS}]; uniform int uRoofs; varying vec4 vC; varying float vBlur;
    void main(){ float box = kind.x, ph = kind.z*6.2832, speed = (6.0+floor(kind.w*7.0))/8.0;
      vec3 w = position*box+uFall*vec3(1.0,speed,1.0)+vec3(sin(uSway*(.5+kind.w)+ph),0.0,cos(uSway*(.4+kind.z)+ph*1.7))*(.10+.012*box);
      vec3 rel = fract((w-cameraPosition)/box+.5)-.5; w = cameraPosition+rel*box; vec4 mv = viewMatrix*vec4(w,1.0); float d = max(length(mv.xyz),.05);
      float a = smoothstep(.5,.38,max(abs(rel.x),max(abs(rel.y),abs(rel.z))))*smoothstep(.25,.9,d)*uFade; if (box < 20.0 && kind.y < 0.0) a *= uNear;
      for (int i = 0; i < ${INDOORS}; i++) { if (i >= uRoofs) break; vec2 q = w.xz-uRoof[i].xy; q = abs(vec2(q.x*uRoofT[i].x-q.y*uRoofT[i].y,q.x*uRoofT[i].y+q.y*uRoofT[i].x)); if (q.x < uRoof[i].z && q.y < uRoof[i].w && w.y < uRoofT[i].z) a = 0.0; }
      vec3 see = (w-cameraPosition)/d; float back = pow(max(dot(see,uMoonDir),0.0),5.0), facet = pow(.5+.5*sin(ph*9.0+dot(see,vec3(31.0,23.0,27.0))*(1.0+kind.w)),10.0);
      vec3 c = uSky+uMoon*(.42+.9*back+.55*facet);
      for (int i = 0; i < ${LAMPS}; i++) { vec3 e = w-uLampP[i].xyz; c += uLampC[i]*uLampP[i].w/(1.2+dot(e,e)*.62); }
      /* a flake at arm's length is a wide pale disc, one farther off a point; the light in it is the same */
      float real = abs(kind.y)*uScale/d, blur = uScale*.0105*max(0.0,1.0/d-.24), px = max(1.35,real+blur); a *= clamp(real*real/(px*px)*1.7,0.0,1.0);
      vBlur = clamp(blur/px,0.0,1.0); vC = vec4(c,a*exp(-${(TCFG.fogDensity * 1.05).toFixed(5)}*d)); gl_PointSize = px*2.0; gl_Position = projectionMatrix*mv; if (a <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
  fragmentShader: `varying vec4 vC; varying float vBlur; void main(){ float r = length(gl_PointCoord-.5)*2.0; if (r > 1.0) discard; float soft = pow(1.0-r,1.25)*1.35, disc = smoothstep(1.0,.45,r)*.6;
      gl_FragColor = vec4(vC.rgb, vC.a*min(1.0,mix(soft,disc,vBlur)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
export const snow = (() => {
  const r = mulberry32(1225),
    p = [],
    k = [];
  VEILS.forEach(({ n, box, size, story }) => {
    if (IS_SMALL) n = Math.round(n * 0.6);
    for (let i = 0; i < n; i++) {
      p.push(r(), r(), r());
      /* the story's own veil is told apart by the sign of its size */
      k.push(box, (size[0] + (size[1] - size[0]) * r()) * (story ? -1 : 1), r(), r());
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(k, 4));
  const pts = new THREE.Points(g, SNOW_MAT);
  pts.name = 'snowfall';
  pts.frustumCulled = false;
  pts.matrixAutoUpdate = false;
  pts.renderOrder = 7;
  scene.add(pts);
  return { pts, n: k.length / 4 };
})();
/* the halls under the minster's roof, in the same order the choir looks them up */
const HALLS = DU.floorBounds.flat().map(b => ({
  x: (b.min.x + b.max.x) / 2,
  z: (b.min.z + b.max.z) / 2 + dom.position.z,
  w: (b.max.x - b.min.x) / 2 + 0.6,
  d: (b.max.z - b.min.z) / 2 + 0.6
}));
/** dt is story time, 0 while the clock stands still; t runs with it and rocks the flakes */
export function updateSnow(dt, t) {
  const U = SNOW_MAT.uniforms,
    f = U.uFall.value,
    h = P.house;
  f.y = (f.y - 1.02 * dt) % WRAP;
  f.x = (f.x + (0.1 + 2.3 * WIND.x) * dt) % WRAP;
  f.z = (f.z + 2.3 * WIND.z * dt) % WRAP;
  U.uSway.value = t;
  snow.pts.geometry.setDrawRange(0, Math.round(snow.n * THIN[perf.tier]));
  U.uMoon.value.copy(moonL.color).multiplyScalar(moonL.intensity * 0.5);
  U.uSky.value.setRGB(0.1, 0.13, 0.21).multiplyScalar(scene.environmentIntensity);
  let n = 0;
  if (h) {
    U.uRoof.value[0].set(h.x, h.z, h.W / 2, h.D / 2);
    U.uRoofT.value[0].set(Math.cos(h.ry), Math.sin(h.ry), h.H + 3);
    n = 1;
  } else if (late.CATH.snowCut)
    for (const b of HALLS) {
      if (n === INDOORS) break;
      U.uRoof.value[n].set(b.x, b.z, b.w, b.d);
      U.uRoofT.value[n++].set(1, 0, 35);
    }
  U.uRoofs.value = n;
  /* lightStep keeps the brightest sources in front */
  for (let i = 0; i < LAMPS; i++) {
    const s = sources[i],
      L = U.uLampP.value[i];
    if (!s || !(s.weight > 0) || s.kind === 'glim') {
      L.w = damp(L.w, 0, 6, dt);
      continue;
    }
    if (L.x !== s.p.x || L.z !== s.p.z) L.w *= 0.2;
    L.set(s.p.x, s.p.y, s.p.z, damp(L.w, Math.min(1.4, s.weight * 0.09), 3, Math.max(dt, 0.016)));
    U.uLampC.value[i].copy(s.color);
  }
}
/** how much of the story's own veil shows, 0 … 1 */
export const nearSnow = k => (SNOW_MAT.uniforms.uNear.value = k);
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
/* ---------- the player's own footprints: the same pressed snow as every other track in town ---------- */
const FP_N = 260,
  foot = new THREE.InstancedMesh(printGeometry('boot'), printMaterial(), FP_N);
foot.count = 0;
foot.frustumCulled = false;
foot.receiveShadow = true;
foot.renderOrder = -5;
scene.add(foot);
let fpI = 0;
export const _fq = new THREE.Quaternion(),
  _fy = new THREE.Vector3(0, 1, 0);
export function footprint(side) {
  const a = player.yaw + side * 0.09,
    c = Math.cos(a),
    s = Math.sin(a);
  _fq.setFromAxisAngle(_fy, a);
  _sm.compose(
    _v3.set(player.x + side * 0.12 * c, P.base + 0.016, player.z - side * 0.12 * s),
    _fq,
    _s3.set(PRINT_SIZE.boot[0] * 0.86, 1, PRINT_SIZE.boot[1] * 0.86)
  );
  foot.setMatrixAt(fpI % FP_N, _sm);
  fpI++;
  foot.count = Math.min(FP_N, fpI);
  foot.instanceMatrix.needsUpdate = true;
}

/* reached from modules that load before this one */
provide({
  SOFT_MAT
});
