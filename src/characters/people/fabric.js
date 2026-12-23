/* One material dresses everybody. Which cloth a point is made of comes with the vertex; the weave comes from a small
   stack of drawn swatches (relief in RG, hollows in B, the unevenness of the dye in A); the joints, the colours and the
   face come from two data textures with a row per person, so a crowd and a single close figure share one material. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/kit.js';
import { RIG_TEXELS, FACE_TEXEL, TONE_TEXELS, TRAIT_TEXEL } from './skeleton.js';

export const ROWS = 144;
const floatTex = (w, h) => {
  const t = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};
export const RIG_TEX = floatTex(RIG_TEXELS, ROWS),
  TONE_TEX = floatTex(TONE_TEXELS, ROWS);

/* ---------- the swatches ---------- */
const N = 256,
  LAYERS = ['nap', 'knit', 'rib', 'twill', 'hair', 'hide', 'fur', 'stitch'];
function swatches() {
  const rnd = mulberry32(1225),
    data = new Uint8Array(N * N * 4 * LAYERS.length),
    TAU = Math.PI * 2;
  const blank = v => new Float32Array(N * N).fill(v || 0);
  /* short soft lines, wrapped round the edges */
  const strokes = (h, n, len, amp, dir, spread, wide) => {
    for (let i = 0; i < n; i++) {
      let x = rnd() * N,
        y = rnd() * N,
        a = dir === null ? rnd() * TAU : dir + (rnd() - 0.5) * spread;
      const L = len * (0.5 + rnd()),
        k = amp * (rnd() - 0.35),
        bend = (rnd() - 0.5) * 0.09;
      for (let s = 0; s < L; s++) {
        const f = k * Math.sin((s / L) * Math.PI),
          xi = x | 0,
          yi = y | 0;
        h[((yi & 255) << 8) | (xi & 255)] += f;
        if (wide) {
          h[((yi & 255) << 8) | ((xi + 1) & 255)] += f * 0.7;
          h[((yi & 255) << 8) | ((xi - 1) & 255)] += f * 0.7;
        }
        x += Math.cos(a) + N;
        y += Math.sin(a) + N;
        x %= N;
        y %= N;
        a += bend;
      }
    }
    return h;
  };
  /* one knitted V, seen in a cell with s across and t along the wale, both 0 … 1 */
  const purl = (s, t) => {
    let h = 0;
    for (let row = -1; row <= 1; row++)
      for (const k of [-1, 1]) {
        const dx = s - 0.5 - k * 0.24,
          dy = t - 0.5 - row,
          c = 0.878,
          n = 0.479 * k,
          u = (dx * c - dy * n) / 0.235,
          v = (dx * n + dy * c) / 0.72,
          q = 1 - u * u - v * v;
        if (q > 0) h = Math.max(h, Math.sqrt(q));
      }
    return h;
  };
  const fibre = strokes(blank(), 5200, 16, 0.3, null, 0, false),
    make = {
      nap: () => {
        const h = strokes(blank(0.5), 3600, 22, 0.34, null, 0, true);
        for (let i = 0; i < h.length; i++) h[i] += fibre[i] * 0.45;
        return h;
      },
      knit: () => {
        const h = blank();
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) h[y * N + x] = purl((x / 32) % 1, (y / 25.6) % 1) + fibre[y * N + x] * 0.16;
        return h;
      },
      rib: () => {
        const h = blank();
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const wale = (x / 32) % 1,
              lift = Math.pow(Math.max(0, Math.sin(wale * Math.PI)), 0.8);
            h[y * N + x] =
              purl((x / 16) % 1, (y / 21.333) % 1) * 0.42 * (0.35 + lift) + lift * 1.15 + fibre[y * N + x] * 0.14;
          }
        return h;
      },
      twill: () => {
        const h = blank();
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const band = Math.floor(x / 32) & 1,
              d = band ? x + y : x - y + N,
              th = Math.sin((d / 8) * TAU * 0.5);
            h[y * N + x] = 0.5 + th * th * 0.34 + fibre[y * N + x] * 0.8;
          }
        return strokes(h, 1500, 14, 0.26, null, 0, true);
      },
      hair: () => {
        const h = blank(0.4);
        for (let k = 0; k < 90; k++) {
          const x0 = rnd() * N,
            w = 1.5 + rnd() * 5,
            a = rnd() * 0.5 - 0.12,
            ph = rnd() * TAU,
            am = 1 + rnd() * 5;
          for (let y = 0; y < N; y++) {
            const cx = x0 + Math.sin((y / N) * TAU + ph) * am;
            for (let d = -Math.ceil(w); d <= w; d++)
              h[y * N + ((((cx + d) | 0) + N) & 255)] += a * Math.max(0, 1 - Math.abs(d) / w);
          }
        }
        return h;
      },
      hide: () => {
        const h = blank(1),
          M = 18,
          cell = N / M,
          px = [],
          py = [];
        for (let i = 0; i < M * M; i++) {
          px.push(rnd());
          py.push(rnd());
        }
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const cx = Math.floor(x / cell),
              cy = Math.floor(y / cell);
            let a = 9,
              b = 9;
            for (let j = -1; j <= 1; j++)
              for (let i = -1; i <= 1; i++) {
                const q = ((cy + j + M) % M) * M + ((cx + i + M) % M),
                  d = Math.hypot(cx + i + px[q] - x / cell, cy + j + py[q] - y / cell);
                if (d < a) {
                  b = a;
                  a = d;
                } else if (d < b) b = d;
              }
            h[y * N + x] = Math.min(1, (b - a) * 2.4) * 0.5 + 0.4;
          }
        return h;
      },
      fur: () => {
        const h = strokes(blank(0.3), 1500, 42, 0.5, Math.PI / 2, 1.5, true);
        return strokes(h, 2600, 24, 0.3, Math.PI / 2, 2.2, false);
      },
      stitch: () => {
        /* felt with one running stitch down the middle of the strip */
        const h = blank(0.5);
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const t = ((y / 64) % 1) - 0.5,
              dx = (x - 128) / 15,
              dy = t / 0.33,
              q = 1 - dx * dx - Math.pow(Math.abs(dy), 5),
              hole = Math.exp(-(dx * dx * 1.2 + Math.pow((Math.abs(t) - 0.4) / 0.09, 2)));
            h[y * N + x] = 0.5 + (q > 0 ? 0.25 + Math.sqrt(q) * 0.75 : 0) - hole * 0.45 + fibre[y * N + x] * 0.4;
          }
        return h;
      }
    };
  LAYERS.forEach((name, l) => {
    const src = make[name](),
      h = blank(),
      at = l * N * N * 4;
    let lo = 1e9,
      hi = -1e9;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const L = y * N + ((x + 255) & 255),
          Q = y * N + ((x + 1) & 255),
          U = ((y + 255) & 255) * N + x,
          D = ((y + 1) & 255) * N + x,
          v = src[y * N + x] * 0.4 + (src[L] + src[Q] + src[U] + src[D]) * 0.15;
        h[y * N + x] = v;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    const k = { nap: 1.5, knit: 2.6, rib: 2.6, twill: 1.7, hair: 1.5, hide: 1.3, fur: 1.7, stitch: 2.4 }[name];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = at + (y * N + x) * 4,
          dx = (h[y * N + ((x + 1) & 255)] - h[y * N + ((x + 255) & 255)]) * k,
          dy = (h[((y + 1) & 255) * N + x] - h[((y + 255) & 255) * N + x]) * k,
          s = 1 / Math.hypot(dx, dy, 1);
        data[i] = (-dx * s * 0.5 + 0.5) * 255;
        data[i + 1] = (-dy * s * 0.5 + 0.5) * 255;
        data[i + 2] = ((h[y * N + x] - lo) / (hi - lo)) * 255;
        data[i + 3] = Math.max(0, Math.min(255, 128 + fibre[y * N + x] * 210));
      }
  });
  const t = new THREE.DataArrayTexture(data, N, N, LAYERS.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/* ---------- the material ---------- */
/* swatch, relief, roughness, fuzz · wrap, scatter, metal, hollow; in the order of KIND */
/* prettier-ignore */
const CLOTH = [
  /* skin    */ [0, 0.22, 0.66, 0.42], [0.34, 1.0, 0, 0.05],
  /* face    */ [0, 0.22, 0.66, 0.42], [0.34, 1.0, 0, 0.05],
  /* wool    */ [3, 0.62, 0.95, 0.80], [0.20, 0.0, 0, 0.42],
  /* knit    */ [1, 1.00, 0.95, 0.75], [0.24, 0.0, 0, 0.72],
  /* rib     */ [2, 1.00, 0.95, 0.75], [0.24, 0.0, 0, 0.70],
  /* hair    */ [4, 0.75, 0.52, 0.42], [0.22, 0.15, 0, 0.50],
  /* felt    */ [0, 0.62, 0.95, 0.85], [0.22, 0.0, 0, 0.34],
  /* fur     */ [6, 1.00, 0.98, 1.35], [0.45, 0.0, 0, 0.52],
  /* leather */ [5, 0.40, 0.46, 0.05], [0.08, 0.0, 0, 0.30],
  /* metal   */ [0, 0.08, 0.34, 0.00], [0.00, 0.0, 0.9, 0.05],
  /* eye     */ [0, 0.00, 0.08, 0.00], [0.25, 0.1, 0, 0.00],
  /* gloss   */ [0, 0.06, 0.36, 0.00], [0.10, 0.0, 0, 0.05],
  /* snow    */ [0, 0.55, 0.88, 0.55], [0.50, 0.0, 0, 0.16],
  /* glow    */ [0, 0.00, 0.80, 0.00], [0.20, 0.0, 0, 0.00],
  /* linen   */ [3, 0.42, 0.92, 0.45], [0.26, 0.0, 0, 0.30],
  /* stitch  */ [7, 1.00, 0.95, 0.70], [0.20, 0.0, 0, 0.40]
];
const table = CLOTH.map(r => 'vec4(' + r.map(x => x.toFixed(3)).join(',') + ')').join(',\n  ');

const VERTEX_HEAD = /* glsl */ `
attribute vec4 aMat;
attribute vec4 aBone;
attribute vec4 aSkin;
#ifndef USE_BATCHING
attribute float aRow;
#endif
uniform highp sampler2D uRig;
uniform highp sampler2D uTone;
varying vec2 vCloth;
varying vec4 vDye;
varying float vFree;
varying vec3 vUpW;
flat varying float vKind;
flat varying vec4 vFaceA;
flat varying vec4 vFaceB;
flat varying vec4 vFaceC;
flat varying vec4 vTrait;
vec4 rigA, rigB, rigC;
`;
const VERTEX_RIG = /* glsl */ `
#ifdef USE_BATCHING
int row = int(getIndirectIndex(gl_DrawID) + 0.5);
#else
int row = int(aRow + 0.5);
#endif
rigA = vec4(0.0); rigB = vec4(0.0); rigC = vec4(0.0);
for (int k = 0; k < 4; k++) {
  float w = aSkin[k];
  if (w <= 0.0) continue;
  int at = int(aBone[k] + 0.5) * 3;
  rigA += w * texelFetch(uRig, ivec2(at, row), 0);
  rigB += w * texelFetch(uRig, ivec2(at + 1, row), 0);
  rigC += w * texelFetch(uRig, ivec2(at + 2, row), 0);
}
vec3 objectNormal = normalize(vec3(dot(rigA.xyz, normal), dot(rigB.xyz, normal), dot(rigC.xyz, normal)));
vCloth = uv;
vKind = aMat.x;
vDye = vec4(texelFetch(uTone, ivec2(int(aMat.y + 0.5), row), 0).rgb, aMat.z / 128.0);
vFree = aMat.w / 255.0;
vFaceA = texelFetch(uRig, ivec2(${FACE_TEXEL}, row), 0);
vFaceB = texelFetch(uRig, ivec2(${FACE_TEXEL + 1}, row), 0);
vFaceC = texelFetch(uRig, ivec2(${FACE_TEXEL + 2}, row), 0);
vTrait = texelFetch(uTone, ivec2(${TRAIT_TEXEL}, row), 0);
`;
const VERTEX_POINT = /* glsl */ `
vec4 rest = vec4(position, 1.0);
vec3 transformed = vec3(dot(rigA, rest), dot(rigB, rest), dot(rigC, rest));
`;
/* People are not drawn into the moon's shadow map (it is refreshed only every few metres), so the houses' shadow is looked
   up a little towards the moon: they stand in it, but never catch the ragged shadow of their own hat. */
const VERTEX_SHADOW = /* glsl */ `
#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
{
  mat4 M = directionalShadowMatrix[0];
  vDirectionalShadowCoord[0].z -= 0.9 * length(vec3(M[0][2], M[1][2], M[2][2]));
}
#endif
vUpW = inverseTransformDirection(transformedNormal, viewMatrix);
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform highp sampler2DArray uSwatch;
varying vec2 vCloth;
varying vec4 vDye;
varying float vFree;
varying vec3 vUpW;
flat varying float vKind;
flat varying vec4 vFaceA;
flat varying vec4 vFaceB;
flat varying vec4 vFaceC;
flat varying vec4 vTrait;
const vec4 CLOTH[32] = vec4[32](
  ${table}
);
float gWrap, gScatter, gFuzz, gRim, gGlint, gRough, gMetal, gSparkle;
vec3 gFuzzTint, gRelief;

float softLine(float d, float w) {
  float a = fwidth(d) + 1e-5;
  return 1.0 - smoothstep(w - a, w + a, d);
}
float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
/* what is painted on a face: blush, freckles, the lines of age and a mouth. p is measured in quarter metres from the
   middle of the skull. vFaceA: open, smile, width, round · vFaceB: blush, age, freckles, cold · vTrait: lip colour, … */
vec3 paintFace(vec3 skin, vec2 p, float on, inout float rough, inout vec2 dent) {
  float life = vFaceB.x;
  vec3 warm = skin * mix(vec3(1.0), vec3(1.10, 0.63, 0.60), clamp(0.72 * life, 0.0, 1.0));
  vec2 c = vec2(abs(p.x) - 0.60, p.y + 0.36 - 0.05 * max(vFaceA.y, 0.0));
  float cheek = exp(-dot(c * c, vec2(17.0, 27.0)));
  float nose = exp(-dot(vec2(p.x, p.y + 0.215) * vec2(p.x, p.y + 0.215), vec2(70.0, 80.0)));
  skin = mix(skin, warm, on * clamp(cheek * 0.95 + nose * 0.55 * (0.5 + vFaceB.w), 0.0, 1.0));
  /* tired eyes when there is little life in the face */
  vec2 bag = vec2(abs(p.x) - 0.40, p.y + 0.385);
  skin *= 1.0 - on * 0.20 * (1.0 - min(life, 1.0)) * exp(-dot(bag * bag, vec2(60.0, 320.0)));
  /* freckles */
  if (vFaceB.z > 0.01) {
    vec2 g = p * 15.0, id = floor(g), f = fract(g) - 0.5;
    float r = hash12(id), zone = exp(-dot(vec2(abs(p.x) - 0.36, p.y + 0.35) * vec2(abs(p.x) - 0.36, p.y + 0.35), vec2(13.0, 45.0)));
    f += (vec2(hash12(id + 7.0), hash12(id + 19.0)) - 0.5) * 0.5;
    skin *= 1.0 - on * vFaceB.z * zone * step(0.45, r) * 0.42 * (1.0 - smoothstep(0.10, 0.19, length(f)));
  }
  float ax = abs(p.x);
  float age = vFaceB.y;
  if (age > 0.01) {
    /* smile folds, crow's feet, the brow */
    float fold = abs(length(vec2(ax - 0.10, p.y + 0.52) * vec2(1.0, 0.92)) - 0.335 - 0.02 * vFaceA.y);
    float inFold = smoothstep(-0.70, -0.60, p.y) * smoothstep(-0.27, -0.40, p.y) * smoothstep(0.2, 0.3, ax);
    float l = exp(-fold * fold * 2600.0) * inFold;
    for (int i = 0; i < 3; i++) {
      float s = (float(i) - 1.0) * 0.30 + 0.05;
      vec2 q = vec2(ax - 0.665, p.y + 0.085);
      float d = abs(q.y - s * q.x - s * 0.12);
      l = max(l, exp(-d * d * 9000.0) * smoothstep(0.0, 0.03, q.x) * smoothstep(0.15, 0.07, q.x) * 0.8);
      float y = p.y - 0.42 - float(i) * 0.075 - 0.10 * p.x * p.x * (1.0 - float(i));
      l = max(l, exp(-y * y * 6000.0) * smoothstep(0.42, 0.2, ax) * 0.45);
    }
    skin *= mix(vec3(1.0), vec3(0.74, 0.60, 0.58), on * age * l);
  }
  /* the mouth: a curve that can open */
  float open = vFaceA.x, smile = vFaceA.y, wide = vFaceA.z, o = vFaceA.w;
  float w = mix(0.215 * wide, 0.085, o);
  vec2 m = vec2(p.x, p.y + 0.555);
  float t = clamp(m.x / w, -1.0, 1.0), arc = 1.0 - t * t;
  float line = smile * 0.075 * (t * t - 0.62) * (1.0 - o);
  float up = line + open * mix(0.045, 0.095, o) * pow(arc, mix(0.75, 0.5, o)) * (1.0 - 0.55 * max(smile, 0.0));
  float dn = line - open * mix(0.13, 0.095, o) * pow(arc, 0.55);
  float half_ = 0.5 * (up - dn), mid = 0.5 * (up + dn);
  float side = (abs(m.x) - w) * 0.9;
  float d = max(abs(m.y - mid) - half_, side);
  float aa = fwidth(m.y) + 1e-5;
  float lip = 1.0 - smoothstep(0.010, 0.030 + aa, max(abs(d), side));
  vec3 lipCol = skin * vec3(0.80, 0.42, 0.42);
  /* a faint fuller lower lip, tinted a little more on some faces */
  float lower = exp(-pow((m.y - dn + 0.030) / 0.034, 2.0)) * smoothstep(w * 0.95, w * 0.35, ax);
  skin = mix(skin, skin * vec3(0.98, 0.66, 0.66), on * lower * (0.30 + 0.70 * vTrait.x));
  skin *= 1.0 - on * 0.16 * exp(-pow((m.y - dn + 0.085) / 0.03, 2.0)) * smoothstep(w, w * 0.3, ax);
  skin = mix(skin, lipCol * 0.62, on * lip * smoothstep(w + 0.028, w - 0.01, ax));
  float hole = (1.0 - smoothstep(-aa, aa, d)) * step(0.02, open) * on;
  if (hole > 0.0) {
    vec3 inside = vec3(0.085, 0.012, 0.018);
    float tongue = smoothstep(0.02, -0.02, m.y - dn - half_ * 0.62 + t * t * 0.02);
    inside = mix(inside, vec3(0.42, 0.075, 0.085), tongue);
    float teeth = smoothstep(up - 0.030 - aa, up - 0.030 + aa, m.y) * (1.0 - o) * smoothstep(0.9, 0.7, abs(t)) * smoothstep(0.15, 0.4, open);
    inside = mix(inside, vec3(0.62, 0.58, 0.52), teeth);
    skin = mix(skin, inside, hole);
    rough = mix(rough, 0.35, hole);
  }
  dent.y += on * lip * sign(m.y - mid) * 0.18;
  return skin;
}
/* a glass eye. p is the direction on the eyeball, so the iris turns with it */
vec3 paintEye(vec3 iris, vec2 p, inout float rough) {
  float r = length(p), aa = fwidth(r) + 1e-5, R = 0.70, k = r / R, a = atan(p.y, p.x);
  vec3 white = vec3(0.80, 0.80, 0.79) * mix(1.0, 0.72, smoothstep(0.62, 1.0, r));
  float rays = 0.5 + 0.5 * sin(a * 23.0 + sin(a * 7.0) * 2.0);
  vec3 col = iris * mix(0.62, 1.75, smoothstep(0.30, 0.95, k) * smoothstep(0.55, -0.75, p.y / R)) * (0.86 + 0.28 * rays);
  col = mix(col, iris * 0.16, smoothstep(0.78, 1.0, k));
  col = mix(vec3(0.006, 0.005, 0.008), col, smoothstep(0.44 - aa / R, 0.47 + aa / R, k));
  /* the shade of the upper lid */
  col *= 1.0 - 0.50 * smoothstep(0.05, 0.75, p.y);
  white *= 1.0 - 0.42 * smoothstep(0.1, 0.85, p.y);
  return mix(col, white, smoothstep(R - aa, R + aa, r));
}
`;
const FRAGMENT_COLOUR = /* glsl */ `
#include <color_fragment>
int kind = int(vKind + 0.5);
vec4 clothA = CLOTH[kind * 2], clothB = CLOTH[kind * 2 + 1];
if (vFaceC.w < 0.999) {
  if (vFaceC.w <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00583)))) + 0.001) discard;
}
vec4 swatch = texture(uSwatch, vec3(kind == 1 ? vCloth * 1.55 : vCloth, clothA.x));
gRelief = vec3(swatch.rg * 2.0 - 1.0, clothA.y);
gWrap = clothB.x; gScatter = clothB.y; gFuzz = clothA.w; gRough = clothA.z; gMetal = clothB.z; gGlint = 0.0; gSparkle = 0.0;
vec3 dye = vDye.rgb;
vec2 dent = vec2(0.0);
if (kind == 1) {
  dye = paintFace(dye * (0.93 + 0.14 * swatch.a), vCloth, vFree, gRough, dent);
  gRelief.xy += dent / clothA.y;
} else if (kind == 10) {
  dye = paintEye(dye, vCloth, gRough);
  gGlint = 1.0;
} else if (kind == 0) {
  dye *= 0.93 + 0.14 * swatch.a;
} else {
  if (kind == 15) dye = mix(dye, dye * 0.55 + vec3(0.30, 0.28, 0.25), smoothstep(0.62, 0.8, swatch.b) * vFree);
  dye *= mix(1.0, 0.45 + 0.85 * swatch.b, clothB.w) * mix(1.0, 0.72 + 0.56 * swatch.a, min(1.0, gFuzz));
}
/* snow that has settled on hats and shoulders */
float settled = vFaceC.z;
if (settled > 0.0 && kind != 10 && kind != 1 && kind != 9) {
  float lies = smoothstep(0.62, 0.98, normalize(vUpW).y + (swatch.b - 0.5) * 0.5 + settled * 0.34 - 0.34);
  dye = mix(dye, vec3(0.72, 0.78, 0.90), lies * 0.9 * step(0.001, settled));
  gFuzz = mix(gFuzz, 0.5, lies);
}
if (kind == 12) gSparkle = step(0.985, hash12(floor(vCloth * 260.0)));
diffuseColor.rgb = dye * vDye.a;
`;
const FRAGMENT_NORMAL = /* glsl */ `
{
  vec3 ex = dFdx(-vViewPosition), ey = dFdy(-vViewPosition);
  vec2 tx = dFdx(vCloth), ty = dFdy(vCloth);
  vec3 n1 = cross(ey, normal), n0 = cross(normal, ex);
  vec3 T = n1 * tx.x + n0 * ty.x, B = n1 * tx.y + n0 * ty.y;
  float det = max(dot(T, T), dot(B, B));
  if (det > 0.0 && gRelief.z > 0.0) {
    float s = inversesqrt(det);
    vec2 r = gRelief.xy * gRelief.z;
    normal = normalize(T * s * r.x + B * s * r.y + normal * sqrt(max(0.05, 1.0 - min(0.95, dot(r, r)))));
  }
}
`;
/* light: a wrapped, slightly red edge on skin; fibres that catch light at the outline of cloth */
const FRAGMENT_LIGHT = /* glsl */ `
#include <lights_physical_pars_fragment>
void RE_Direct_Puppet(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  float nl = dot(geometryNormal, directLight.direction);
  float w = clamp((nl + gWrap) / (1.0 + gWrap), 0.0, 1.0);
  w = mix(w, w * w, gWrap * 0.5);
  vec3 lit = mix(vec3(w), vec3(pow(w, 0.68), w, pow(w, 1.12)), gScatter);
  reflectedLight.directDiffuse += lit * directLight.color * BRDF_Lambert(material.diffuseColor);
  float back = 0.35 + 0.65 * pow(clamp(dot(-geometryViewDir, directLight.direction) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  float side = clamp(nl * 0.6 + 0.4, 0.0, 1.0);
  reflectedLight.directDiffuse += directLight.color * gFuzzTint * (gRim * gFuzz * back * side * RECIPROCAL_PI);
  if (nl > 0.0) reflectedLight.directSpecular += nl * directLight.color * BRDF_GGX(directLight.direction, geometryViewDir, geometryNormal, material);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Puppet
`;
const FRAGMENT_LIGHT_BEGIN = /* glsl */ `
#include <lights_physical_fragment>
{
  float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  gRim = pow(1.0 - nv, 2.6);
  gFuzzTint = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))), 0.25) * 1.5 + 0.035;
}
`;
const FRAGMENT_LIGHT_END = /* glsl */ `
{
  vec3 around = irradiance + iblIrradiance;
  reflectedLight.indirectDiffuse += around * gFuzzTint * (gRim * gFuzz * 0.8 * RECIPROCAL_PI);
  if (gGlint > 0.0) {
    /* two catchlights that stay put while the eye turns */
    vec3 n = normalize(vNormal);
    float a = smoothstep(0.955, 0.972, dot(n, normalize(vec3(-0.36, 0.44, 0.82))));
    float b = smoothstep(0.985, 0.992, dot(n, normalize(vec3(0.34, -0.30, 0.90))));
    reflectedLight.directSpecular += (a + b * 0.45) * (vec3(0.16) + around * 0.22) * vDye.a;
  }
  reflectedLight.directSpecular += gSparkle * around * 0.5;
}
#include <lights_fragment_end>
`;

const uniforms = { uRig: { value: RIG_TEX }, uTone: { value: TONE_TEX }, uSwatch: { value: null } };
export const PEOPLE_MAT = (() => {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  m.name = 'people';
  m.envMapIntensity = 1;
  uniforms.uSwatch.value = swatches();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    const swap = (from, to) => code => code.replace(from, () => to);
    s.vertexShader = [
      swap('#include <common>', '#include <common>\n' + VERTEX_HEAD),
      swap('#include <beginnormal_vertex>', VERTEX_RIG),
      swap('#include <begin_vertex>', VERTEX_POINT),
      swap('#include <shadowmap_vertex>', VERTEX_SHADOW)
    ].reduce((c, f) => f(c), s.vertexShader);
    s.fragmentShader = [
      swap('#include <common>', '#include <common>\n' + FRAGMENT_HEAD),
      swap('#include <color_fragment>', FRAGMENT_COLOUR),
      swap('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;'),
      swap('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;'),
      swap('#include <normal_fragment_maps>', FRAGMENT_NORMAL),
      swap(
        '#include <emissivemap_fragment>',
        'if (kind == 13) totalEmissiveRadiance += diffuseColor.rgb * (0.4 + 3.0 * vFree);'
      ),
      swap('#include <lights_physical_pars_fragment>', FRAGMENT_LIGHT),
      swap('#include <lights_physical_fragment>', FRAGMENT_LIGHT_BEGIN),
      swap('#include <lights_fragment_end>', FRAGMENT_LIGHT_END)
    ].reduce((c, f) => f(c), s.fragmentShader);
  };
  m.customProgramCacheKey = () => 'people-1';
  return m;
})();
