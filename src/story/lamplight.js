import * as THREE from 'three';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { clamp, damp } from '../core/kit.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { dims, scene } from '../world/map.js';
import { camera } from '../engine/renderer.js';
import { sources } from '../engine/lighting.js';
import { hWorld } from '../world/scenery.js';
import { HOUSES } from '../world/houses.js';
import { CAM, P, player } from '../player/input.js';
import { ADD_MAT, nearSnow, pointPool, sparkle } from '../fx/particles.js';
import { STORY } from './clock.js';
import { MOOD, WAVE } from './mood.js';
import { kindle } from './score.js';

/* ---------- lamps that wake as you pass ---------- */
export const WAKE = (() => {
  const src = sources.filter(s => s.kind === 'lamp' && s.dist === 19),
    pool = pointPool(src.length, ADD_MAT, [1, 0.7, 0.34]);
  src.forEach((s, i) => {
    s.on = 0;
    s.want = 0;
    pool.p[i * 3] = s.p.x;
    pool.p[i * 3 + 1] = s.p.y + 0.34;
    pool.p[i * 3 + 2] = s.p.z;
    pool.s[i] = 1.9;
  });
  pool.g.attributes.position.needsUpdate = pool.g.attributes.sz.needsUpdate = true;
  pool.pts.visible = false;
  return { src, pool, n: 0 };
})();
export function wakeStep(dt) {
  const any = STORY.can.kindle && !STORY.free;
  if (!any) {
    if (WAKE.pool.pts.visible) {
      WAKE.pool.pts.visible = false;
      for (const s of WAKE.src) s.on = s.want = 0;
    }
    return;
  }
  WAKE.pool.pts.visible = true;
  WAKE.src.forEach((s, i) => {
    if (!s.want && !STORY.lock && !P.house && Math.hypot(s.p.x - player.x, s.p.z - player.z) < 8.5) {
      s.want = 1;
      kindle(WAKE.n++, 0.045);
      sparkle(s.p.x, s.p.y + 0.4, s.p.z, 8, [1, 0.8, 0.4]);
    }
    s.on = damp(s.on, s.want, 2.6, dt);
    WAKE.pool.a[i] = s.on * 0.95 * (1 - MOOD.bulb);
  });
  WAKE.pool.g.attributes.a.needsUpdate = true;
}

/* ---------- pools of lamplight on the snow, and a warm breath round every house ---------- */
const SHINE = (() => {
  const L = WAKE.src,
    N = L.length,
    g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    on = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(1), 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aOn', on);
  const m = new THREE.ShaderMaterial({
    uniforms: { uN: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    vertexShader:
      'attribute float aOn;uniform float uN;varying vec2 vU;varying float vA;void main(){vU=uv*2.-1.;vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);float q=length((modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz);vA=aOn*exp(-.0062*length(mv.xyz))*mix(uN,1.,smoothstep(9.,26.,q));gl_Position=projectionMatrix*mv;}',
    fragmentShader:
      'varying vec2 vU;varying float vA;void main(){float r=length(vU);if(r>1.)discard;float a=1.-r;\n#ifdef TONE_MAPPING\n gl_FragColor=vec4(vec3(1.,.36,.075)*a*a*(.28+.46*a)*vA,1.);\n#else\n gl_FragColor=vec4(vec3(1.,.43,.13)*a*a*(.16+1.1*a*a)*vA,1.);\n#endif\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  });
  const im = new THREE.InstancedMesh(g, m, N);
  L.forEach((s, i) => im.setMatrixAt(i, new THREE.Matrix4().makeScale(11, 1, 11).setPosition(s.p.x, 0.2, s.p.z)));
  im.frustumCulled = false;
  im.renderOrder = 2;
  scene.add(im);
  const H = pointPool(HOUSES.length * 2, ADD_MAT, [1, 0.62, 0.3]);
  HOUSES.forEach((h, i) => {
    for (const k of [0, 1]) {
      const w = hWorld(h, k ? 1.7 : -1.7, k ? 5.6 : 2.5, (dims[h.v][2] || 5) * 0.62),
        j = i * 2 + k;
      H.p[j * 3] = w.x;
      H.p[j * 3 + 1] = w.y;
      H.p[j * 3 + 2] = w.z;
      H.s[j] = k ? 8 : 9.5;
    }
  });
  H.g.attributes.position.needsUpdate = H.g.attributes.sz.needsUpdate = true;
  return { im, m, on, H, L };
})();
export function shineStep() {
  const S = SHINE,
    cx = camera.position.x,
    cz = camera.position.z,
    vis = !P.dom && !(P.house && CAM.fpK < 0.2);
  S.im.visible = S.H.pts.visible = vis;
  if (!vis) return;
  S.m.uniforms.uN.value = 0.5 - 0.35 * MOOD.bulb;
  let ch = false;
  S.L.forEach((s, i) => {
    const d = Math.hypot(s.p.x - WAVE.x, s.p.z - WAVE.z),
      v = Math.max(MOOD.bulb * clamp((WAVE.r - d) / 7, 0, 1), s.on || 0);
    if (Math.abs(v - S.on.array[i]) > 0.004) {
      S.on.array[i] = v;
      ch = true;
    }
  });
  if (ch) S.on.needsUpdate = true;
  HOUSES.forEach((h, i) => {
    const d = Math.hypot(h.x - cx, h.z - cz),
      k =
        h === P.active || !h.node
          ? 0
          : clamp((d - 13) / 16, 0, 1) *
            MOOD.glow *
            (STORY.on && STORY.phase === 'cover' ? clamp((WAVE.r - Math.hypot(h.x, h.z)) / 8, 0, 1) : 1) *
            0.3;
    S.H.a[i * 2] = k;
    S.H.a[i * 2 + 1] = k * 0.8;
  });
  S.H.g.attributes.a.needsUpdate = true;
  GLOW_MAT.uniforms.uBig.value = 1.25 + 0.75 * MOOD.lamp * (STORY.on ? 1 : 0.3);
}

/* ---------- near flakes: they hang motionless while the clock is stopped, and fall when it runs. The snowfall itself
   moves them (fx/particles.js, on STORY.flow); here they are only let in and out of the picture ---------- */
let near = 0;
export function nearStep(dt) {
  near = damp(near, STORY.on && !STORY.free && live.started && !P.house && !P.dom ? 1 : 0, 2.5, dt);
  nearSnow(near);
}
