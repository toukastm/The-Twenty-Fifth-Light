import * as THREE from 'three';
import { late } from '../../core/late.js';
import { IS_SMALL, clamp, damp } from '../../core/kit.js';
import { camera, canvas, gpuPanel, perf, renderer } from '../renderer.js';
import { buffer, compilePasses, draw } from './screen.js';
import { Bloom } from './bloom.js';
import { AIR_U, Air } from './air.js';
import { Lens } from './lens.js';
import { developer } from './develop.js';
import { lanternStep, lightAir, outdoorsIn } from './lanterns.js';

/* ---------- from light to picture ----------
   scene → HDR buffer (scene-linear, multisampled) → contact and air → bloom → lens → developed onto the canvas

   perf.tier 0  everything, 4× multisampling
             1  contact, air and bloom with fewer samples, 2× multisampling, no lens
             2  a small bloom only. 2× half-float samples weigh less than the 4× canvas they replace
   The tiers share one buffer format on purpose: three.js bakes the output format into every material's program, so a
   town that changed paths while someone walks through it would recompile a hundred programs in one frame.

   The direct path (no buffers at all, each material tone-maps itself with the same film) is chosen once, while loading:
   for software renderers, and where half-float buffers cannot be drawn into. */
const gl = renderer.getContext(),
  HDR_OK = !!gl.getExtension('EXT_color_buffer_float'),
  LAB = window.__TEST === 'lab';
export const post = {
  on: HDR_OK && (LAB || gpuPanel.kind !== 'soft'),
  /* what the running tier provides; the fake halos make room for the real ones by these */
  air: false,
  lens: 0
};
const TIERS = [
  { samples: 4, air: 1, lens: 1, start: 2, levels: 6, bloom: 0.2 },
  { samples: 2, air: 2, lens: 0, start: 2, levels: 5, bloom: 0.23 },
  { samples: 2, air: 0, lens: 0, start: 4, levels: 4, bloom: 0.27 }
];
const maxSamples = (() => {
  if (!HDR_OK || IS_SMALL) return 0;
  const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
  return s && s.length ? s[0] : 0;
})();

const slot = () => ({ value: null });
export const POST_U = {
  tMap: slot(),
  tBloom: slot(),
  tDepth: slot(),
  tLens: slot(),
  tAir: slot(),
  tZ: AIR_U.tZ,
  uZ: { value: new THREE.Vector2() },
  uFull: { value: new THREE.Vector2() },
  uLens: { value: new THREE.Vector3(10, 0, 6) },
  uFogC: { value: new THREE.Color() },
  uFogD: { value: 0 },
  uDeep: { value: 1.35 },
  uExposure: { value: 1 },
  uBloom: { value: 0.2 },
  uSeed: { value: 0 }
};
const U = POST_U,
  plain = developer(U, {}),
  airy = developer(U, { AIR: 1 }),
  filmed = developer(U, { AIR: 1, LENS: 1 });

let set = null; // the buffers of the present size and tier
function build() {
  const T = TIERS[perf.tier],
    w = canvas.width,
    h = canvas.height;
  if (set && set.w === w && set.h === h && set.T === T) return;
  scrap();
  const light = buffer(w, h, {
    depthBuffer: true,
    samples: Math.min(T.samples, maxSamples),
    resolveDepthBuffer: !!T.air
  });
  if (T.air) {
    light.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    light.depthTexture.minFilter = light.depthTexture.magFilter = THREE.NearestFilter;
  }
  set = {
    w,
    h,
    T,
    light,
    bloom: new Bloom(w, h, T.start, T.levels),
    air: T.air ? new Air(w, h, T.air > 1) : null,
    lens: T.lens ? new Lens(w, h, U) : null
  };
  post.air = !!T.air;
}
function scrap() {
  if (!set) return;
  set.light.depthTexture?.dispose();
  set.light.dispose();
  set.bloom.dispose();
  set.air?.dispose();
  set.lens?.dispose();
  set = null;
}
/* a restored context has forgotten every buffer: start again from nothing */
canvas.addEventListener('webglcontextrestored', scrap);

/* ---------- focus ---------- */
const seen = new THREE.Vector3(),
  toward = new THREE.Vector3(),
  axis = new THREE.Vector3();
let focus = 10,
  blur = 0;
/* `point` is what the lens looks at, or null when the player holds the camera */
function focusStep(dt, cam, point) {
  let want = 0;
  if (point && set?.lens) {
    /* along the axis, because that is how depth is measured */
    const d = Math.max(0.4, toward.copy(point).sub(cam.position).dot(cam.getWorldDirection(axis)));
    /* a cut lands in focus; a glide pulls it */
    focus = cam.position.distanceToSquared(seen) > 2.2 || blur < 0.01 ? d : damp(focus, d, 7, dt);
    /* close shots only: from a rooftop everything is far, and far is sharp */
    want = clamp((17 - focus) / 12, 0, 1);
  }
  seen.copy(cam.position);
  blur = damp(blur, want, want > blur ? 3.2 : 5, dt);
  post.lens = blur < 0.015 ? 0 : blur;
}

export function postStep(dt, cam = camera, point = null) {
  if (!post.on) return;
  if (post.air && cam === camera) lanternStep(dt, cam);
  focusStep(dt, cam, point);
}

/* ---------- one frame ---------- */
export function drawFrame(scene, cam) {
  if (!post.on) return renderer.render(scene, cam);
  build();
  const { w, h, T, light } = set;
  renderer.setRenderTarget(light);
  renderer.render(scene, cam);
  /* the passes below belong to the same frame: keep counting, and do not clear what they are about to cover */
  const { autoReset } = renderer.info;
  renderer.info.autoReset = renderer.autoClear = false;
  const fog = scene.fog,
    n = cam.near,
    f = cam.far;
  U.tMap.value = light.texture;
  U.tDepth.value = light.depthTexture;
  U.uZ.value.set((n * f) / (f - n), f / (f - n));
  U.uFull.value.set(w, h);
  U.uExposure.value = renderer.toneMappingExposure;
  U.uSeed.value = (U.uSeed.value + 17.13) % 251;
  U.uFogD.value = fog && fog.isFogExp2 ? fog.density : 0;
  if (fog) U.uFogC.value.copy(fog.color);
  if (set.air) {
    lightAir(cam, fog, outdoorsIn(scene));
    set.air.draw(light.depthTexture, U.uZ.value, cam, w, h);
    U.tAir.value = set.air.texture;
  }
  set.bloom.draw(light.texture, w, h);
  U.tBloom.value = set.bloom.texture;
  U.uBloom.value = T.bloom;
  let last = set.air ? airy : plain;
  if (set.lens && post.lens) {
    U.uLens.value.set(focus, post.lens, h * 0.0062);
    set.lens.draw();
    U.tLens.value = set.lens.texture;
    last = filmed;
  }
  draw(last, null);
  renderer.autoClear = true;
  renderer.info.autoReset = autoReset;
}

/* Compile a scene for the buffer it will be drawn into (three.js would otherwise prepare it for the canvas). Returns the
   promise when the driver can compile in parallel. */
export function compileFor(scene, cam) {
  if (post.on) {
    build();
    renderer.setRenderTarget(set.light);
    /* half-float drawing is promised by the extension; a driver that breaks the promise gets the direct path */
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      renderer.setRenderTarget(null);
      scrap();
      post.on = post.air = false;
    } else compilePasses();
  }
  const later = renderer.extensions.has('KHR_parallel_shader_compile') ? renderer.compileAsync(scene, cam) : null;
  if (!later) renderer.compile(scene, cam);
  renderer.setRenderTarget(null);
  return later;
}
/* for the laboratory: look at the other path without reloading */
export function postPath(hdr) {
  post.on = hdr && HDR_OK;
  if (!post.on) {
    scrap();
    post.air = false;
    post.lens = 0;
  }
}
/* … and at what is in the buffers */
export const postBuffers = () => set;
