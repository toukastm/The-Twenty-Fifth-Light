import * as THREE from 'three';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { Batch, G, IS_SMALL, TAU } from '../../core/kit.js';
import { perf } from '../../engine/renderer.js';
import { SOFT_MAT } from '../../fx/particles.js';
import { AIR_GLSL, LAMP_GLSL, OUT_GLSL, W } from './air.js';

/* ---------- toy houses ----------
   One material for everything built or grown down there. `glow` marks what shines, `aLit` says whether somebody is home
   and awake: a pane is dark glass first and warm afterwards. */
const HOME = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
HOME.onBeforeCompile = s => {
  for (const k of ['uNoise', 'uTime', 'uLampC', 'tLight', 'uMap', 'uFogD', 'uHigh']) s.uniforms[k] = W[k];
  for (const k of ['top', 'mid', 'hor', 'town', 'sunC', 'sunD', 'fogC', 'moon', 'phase', 'day']) s.uniforms[k] = W[k];
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nattribute float glow; attribute float aLit; varying vec2 vGlow; varying vec3 vWp; varying float vUp, vWho;'
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vGlow = vec2(glow, aLit); vec4 wp = vec4(position,1.0); vWho = 0.0;
      #ifdef USE_INSTANCING
        wp = instanceMatrix*wp; vWho = fract(dot(instanceMatrix[3].xz,vec2(.137,.071)));
      #endif
      vUp = position.y; vWp = (modelMatrix*wp).xyz;`
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nvarying vec2 vGlow; varying vec3 vWp; varying float vUp, vWho; uniform sampler2D uNoise; uniform float uTime,uHigh; ${AIR_GLSL} ${LAMP_GLSL}`
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float pane = step(.01,vGlow.x); vec3 flame = diffuseColor.rgb; diffuseColor.rgb = mix(diffuseColor.rgb*(.88+.24*texture2D(uNoise,vWp.xz*.11+vWp.y*.07).g), vec3(.022,.032,.066), pane);`
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      { /* no two rooms are lit alike, and somebody walks past the lamp now and then */
        vec3 room = floor(vWp*.42+vWho*9.0); float r = fract(sin(dot(room,vec3(12.9,78.2,37.7)))*4375.5), move = texture2D(uNoise,vec2(r*7.0+uTime*.021,vWp.y*.05+r)).g;
        float in_ = .62+.55*texture2D(uNoise,vWp.xz*.17+vec2(vWp.y*.21,r)).b;
        totalEmissiveRadiance += flame*mix(vec3(1.0,.80,.52),vec3(1.0),r)*vGlow.x*vGlow.y*(.55+.75*r)*(.8+.4*move)*in_*mix(1.55,2.3,uHigh);
        /* what the snow throws back at the walls */
        vec2 l = lampAt(vWp.xz); totalEmissiveRadiance += (1.0-pane)*diffuseColor.rgb*uLampC*(l.r*.52+l.g*.12)*exp(-max(vUp,0.0)*.34)*(.75-.45*normalize(vNormal).y);
      }`
    )
    .replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\ngl_FragColor.rgb = haze(gl_FragColor.rgb, vWp);'
    );
};

/* a window with a frame, a cross and snow on the sill; `turn` is how many quarter turns from +z */
function win(b, x, y, z, w, h, turn = 0, col = 0xffbe62, frame = 0x4a3226, glow = 1.5) {
  const side = turn % 2,
    s = turn > 1 ? -1 : 1,
    at = (u, v, out, sw, sh, sd, c, o) =>
      side
        ? b.add(G.box, x + out * s, y + v, z + u, sd, sh, sw, c, o)
        : b.add(G.box, x + u, y + v, z + out * s, sw, sh, sd, c, o);
  at(0, 0, 0, w, h, 0.08, col, { glow });
  at(0, 0, 0.04, 0.07, h, 0.08, frame);
  at(0, h * 0.08, 0.04, w, 0.07, 0.08, frame);
  at(0, -h / 2 - 0.05, 0.1, w + 0.3, 0.13, 0.26, 0xeaf0ff);
}
/* little coloured lamps along an eave */
const BULBS = [0xff5a3c, 0xffc04a, 0x58c878, 0x5a9cff];
function bulbs(b, x0, x1, y, z, n, sag = 0.18) {
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    b.add(
      G.sphXL,
      x0 + (x1 - x0) * u,
      y - sag * Math.abs(Math.sin(u * Math.PI * 3)),
      z,
      0.12,
      0.14,
      0.12,
      BULBS[i % 4],
      {
        glow: 1.7
      }
    );
  }
}
/* a gable roof one metre each way: the ridge runs along x */
const ROOF = (() => {
  const A = [-0.5, 0, -0.5],
    B = [-0.5, 0, 0.5],
    C = [-0.5, 1, 0],
    D = [0.5, 0, -0.5],
    E = [0.5, 0, 0.5],
    F = [0.5, 1, 0],
    g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([A, B, C, D, F, E, A, E, B, A, D, E, B, F, C, B, E, F, A, F, D, A, C, F].flat(), 3)
  );
  g.computeVertexNormals();
  return g;
})();
/* half the width and depth of each kind of house, walls only */
export const EXT = [
  [3.2, 2.7],
  [3.7, 2.5],
  [3.3, 3.1],
  [3.1, 2.5],
  [3.5, 3.5],
  [3.2, 3.2]
];
/* where the smoke leaves, for the kinds that have a hearth */
export const CHIMNEY = [[2, 8.7, -1], [-2.4, 6.4, 0], null, [1.7, 7.6, -0.9], null, [0, 6, 0]];
const both = f => () => [0, 1].map(v => f(new Batch(), v).geo());
/* one set of houses per land: [near variant, other variant] */
const HOUSE = [
  /* the snow country: log cabins */
  both((b, v) => {
    const log = v ? 0x7d5238 : 0x93643f;
    b.add(G.box, 0, 2.1, 0, 6.2, 4.2, 5.2, log);
    for (let y = 1.2; y < 4.2; y += 0.6)
      for (const z of [-2.6, 2.6]) b.add(G.box, 0, y, z, 6.7, 0.42, 0.24, y % 1.2 < 0.6 ? 0x8a5c3a : log);
    for (const x of [-3.1, 3.1]) for (let y = 1.5; y < 4.2; y += 0.6) b.add(G.box, x, y, 0, 0.24, 0.42, 5.7, log);
    b.add(G.box, 0, 0.5, 0, 6.8, 1, 5.8, 0x7e808e);
    b.add(ROOF, 0, 4.1, 0, 8.4, 3.6, 7, 0x4c3026);
    b.add(ROOF, 0, 4.5, 0, 8.9, 3.72, 7.3, 0xf1f5ff);
    b.add(G.box, 0, 7.98, 0, 9, 0.34, 0.7, 0xf7f9ff);
    for (const z of [-2.78, 2.78]) for (const x of [-1.9, 1.9]) win(b, x, 2.35, z, 1.15, 1.25, z > 0 ? 0 : 2);
    win(b, 0, 2.35, -2.78, 1.15, 1.25, 2);
    b.add(G.box, 0, 1.75, 2.76, 1.2, 2.3, 0.1, 0x8d2c26);
    b.add(torusRing, 0, 2.3, 2.86, 0.3, 0.3, 0.3, 0x2f6d4c);
    for (const x of [-3.28, 3.28]) win(b, x, 2.35, 0, 1.5, 1.2, x > 0 ? 1 : 3);
    b.add(G.box, 0, 0.35, 3.3, 1.8, 0.3, 1, 0xdfe6f5);
    b.add(G.box, 2, 7, -1, 0.9, 2.6, 0.9, 0x6b6470);
    b.add(G.box, 2, 8.4, -1, 1.15, 0.3, 1.15, 0xf4f7ff);
    /* firewood under the eave, and a small tree somebody has hung with lights */
    for (let i = 0; i < 5; i++)
      b.add(G.cylL, -4 + (i % 3) * 0.02, 1 + (i % 3) * 0.42, -1.4 + (i >> 1) * 0.5, 0.2, 1.1, 0.2, 0xa9784c, {
        rx: 1.57
      });
    if (v) lightTree(b, 4.6, 2.6);
    bulbs(b, -3.9, 3.9, 4.02, 3.56, 11);
    return b;
  }),
  /* the country of tiled roofs and paper windows */
  both((b, v) => {
    const L = v ? 8.4 : 6.6;
    b.add(G.box, 0, 2, 0, L, 4, 5, 0xe0dfd6);
    b.add(G.box, 0, 0.35, 0, L + 0.8, 0.7, 5.8, 0x5f656c);
    b.add(ROOF, 0, 3.9, 0, L + 1.6, 2.1, 7, 0x2a2f3a);
    for (const s of [-1, 1]) {
      b.add(G.box, s * (L / 2 + 0.65), 4.5, 3.2, 0.5, 0.5, 1, 0x2a2f3a, { rx: -0.5 });
      b.add(G.box, s * (L / 2 + 0.65), 4.5, -3.2, 0.5, 0.5, 1, 0x2a2f3a, { rx: 0.5 });
      b.add(G.box, s * L * 0.5, 3.2, 0, 0.3, 3.6, 5.2, 0xdad9d0);
      b.add(G.cylL, s * (L / 2 - 0.2), 2, 2.9, 0.16, 4, 0.16, 0x7a2f28);
    }
    b.add(ROOF, 0, 4.42, 0, L + 0.5, 1.72, 5.2, 0xdce4f2);
    /* rows of round tiles showing through the snow */
    for (let x = -L / 2; x <= L / 2 + 0.01; x += L / 6)
      for (const s of [-1, 1]) b.add(G.box, x, 5.08, s * 1.72, 0.2, 0.2, 3.9, 0x353b48, { rx: s * 0.54 });
    b.add(G.box, 0, 6.12, 0, L + 1.2, 0.3, 0.44, 0x2a2f3a);
    for (const x of [-2, 2]) win(b, x, 2, 2.56, 1.4, 1.7, 0, 0xffbd70, 0x5a3a2c, 1.35);
    b.add(G.box, 0, 1.75, 2.54, 1.4, 2.3, 0.1, 0x6a2f28);
    win(b, 0, 2.1, -2.56, 3.2, 1.4, 2, 0xffbd70, 0x5a3a2c, 1.25);
    for (const x of [-L / 2 + 0.5, L / 2 - 0.5]) {
      b.add(G.sphL, x, 3, 3.2, 0.46, 0.56, 0.46, 0xff3420, { glow: 1.6 });
      b.add(G.box, x, 2.2, 3.2, 0.14, 0.5, 0.14, 0xffb23a, { glow: 0.9 });
      b.add(G.box, x, 3.6, 3.2, 0.3, 0.12, 0.3, 0x2a2f3a);
    }
    b.add(G.box, -2.4, 5.6, 0, 0.6, 1.4, 0.6, 0x6d6a6c);
    return b;
  }),
  /* the warm country: flat roofs and domes */
  both((b, v) => {
    b.add(G.box, 0, 2, 0, 6.6, 4, 6.2, 0xd2a970);
    b.add(G.box, 0, 0.3, 0, 7, 0.6, 6.6, 0xa97c50);
    b.add(G.box, 0, 4.1, 0, 7, 0.4, 6.6, 0xba8c58);
    for (const z of [-3.2, 3.2]) for (let x = -3; x <= 3; x += 1.2) b.add(G.box, x, 4.5, z, 0.6, 0.5, 0.3, 0xc79a64);
    if (!v) {
      b.add(G.cyl, 0, 4.6, 0, 2.4, 0.9, 2.4, 0xdebd88);
      b.add(G.hemi, 0, 5, 0, 2.5, 2.6, 2.5, 0x3d8a8a);
      b.add(G.sphL, 0, 7.8, 0, 0.26, 0.44, 0.26, 0xf2b23e, { glow: 0.9 });
    } else {
      b.add(G.box, 1.4, 5.5, 1, 3, 2.6, 3.2, 0xdcb880);
      win(b, 1.4, 5.6, 2.62, 1, 1.1, 0, 0xffb050, 0x7a4a2c);
      b.add(G.box, -1.6, 4.9, -1, 2.6, 0.1, 2.4, 0xb23a34); // a carpet, airing
    }
    for (const x of [-1.9, 1.9])
      for (const z of [-3.15, 3.15]) {
        win(b, x, 1.9, z, 0.9, 1.5, z > 0 ? 0 : 2, 0xffb050, 0x7a4a2c);
        b.add(G.sphL, x, 2.65, z, 0.45, 0.45, 0.07, 0xffb050, { glow: 1.5 });
      }
    b.add(G.box, 0, 1.6, 3.14, 1.2, 2.4, 0.1, 0x2f6a70);
    b.add(G.sphL, 0, 2.8, 3.14, 0.6, 0.6, 0.08, 0x2f6a70);
    for (const z of [-1.3, 1.3])
      for (const x of [-3.35, 3.35]) win(b, x, 2, z, 0.8, 1.4, x > 0 ? 1 : 3, 0xffb050, 0x7a4a2c);
    for (const x of [-1, 1]) {
      b.add(G.cylL, x, 1.7, 3.6, 0.05, 0.5, 0.05, 0x5a4030);
      b.add(G.sphL, x, 1.36, 3.6, 0.17, 0.22, 0.17, 0xffa030, { glow: 1.9 });
    }
    return b;
  }),
  /* the country of the fjords; the second is its lighthouse */
  both((b, v) => {
    if (v) {
      b.add(G.cylT, 0, 5, 0, 2, 10, 2, 0xe9e7e2);
      for (const y of [2, 5, 8]) b.add(G.cyl, 0, y, 0, 1.99 - y * 0.036, 1, 1.99 - y * 0.036, 0xb8342d);
      b.add(G.cyl, 0, 10.05, 0, 2, 0.24, 2, 0x3a3a44);
      b.add(G.cyl, 0, 10.8, 0, 1.15, 1.4, 1.15, 0xffdf92, { glow: 2.6 });
      b.add(G.cone, 0, 12.2, 0, 1.8, 1.5, 1.8, 0x7c2422);
      b.add(G.box, 2.6, 1.3, 0, 3, 2.6, 3.4, 0xa9342c);
      b.add(ROOF, 2.6, 2.6, 0, 3.8, 1.6, 4, 0xf0f4fb);
      win(b, 2.6, 1.4, 1.75, 1.1, 1.1);
    } else {
      b.add(G.box, 0, 2.2, 0, 6.2, 3.2, 5, 0xa9342c);
      for (const x of [-3.02, 3.02]) for (const z of [-2.42, 2.42]) b.add(G.box, x, 2.2, z, 0.3, 3.2, 0.3, 0xefece4);
      for (const x of [-2.6, 2.6]) for (const z of [-2, 2]) b.add(G.cylL, x, 0.2, z, 0.18, 1.8, 0.18, 0x4c3a2e);
      b.add(G.box, 0, 0.58, 3.2, 5.6, 0.16, 1.5, 0x6a5444); // the landing stage
      b.add(ROOF, 0, 3.75, 0, 7.6, 2.9, 6.2, 0x2c323d);
      b.add(ROOF, 0, 4.12, 0, 7.9, 2.86, 6.4, 0xeef3fc);
      b.add(G.box, 1.7, 6.4, -0.9, 0.8, 2, 0.8, 0x7a4a42);
      b.add(G.box, 1.7, 7.5, -0.9, 1, 0.26, 1, 0xf4f7ff);
      for (const x of [-1.9, 1.9])
        for (const z of [-2.55, 2.55]) win(b, x, 2.4, z, 1.1, 1.2, z > 0 ? 0 : 2, 0xffbe62, 0xf1eee6);
      win(b, 0, 2.4, -2.55, 1.1, 1.2, 2, 0xffbe62, 0xf1eee6);
      b.add(G.box, 0, 1.8, 2.54, 1.15, 2.2, 0.1, 0x2c4a66);
      for (const x of [-3.15, 3.15]) win(b, x, 2.4, 0, 1.4, 1.1, x > 0 ? 1 : 3, 0xffbe62, 0xf1eee6);
      bulbs(b, -3.6, 3.6, 3.74, 3.14, 9);
    }
    return b;
  }),
  /* the city */
  both((b, v) => {
    const h = v ? 13 : 21,
      w = v ? 7.4 : 6;
    b.add(G.box, 0, h / 2, 0, w, h, w, v ? 0x6a5560 : 0x4b5474);
    b.add(G.box, 0, 1.3, 0, w + 0.3, 2.6, w + 0.3, v ? 0x59464f : 0x3c445f);
    b.add(G.box, 0, h + 0.3, 0, w + 0.5, 0.6, w + 0.5, 0x39405a);
    b.add(G.box, 0, h + 0.68, 0, w + 0.2, 0.2, w + 0.2, 0xe8eefa);
    if (!v) {
      b.add(G.box, 0, h + 2, 0, w * 0.6, 3, w * 0.6, 0x4b5474);
      b.add(G.box, 0, h + 3.6, 0, w * 0.66, 0.24, w * 0.66, 0xe8eefa);
      b.add(G.cylL, 0, h + 5.6, 0, 0.1, 4, 0.1, 0x8a90a8);
      b.add(G.sphL, 0, h + 7.6, 0, 0.3, 0.3, 0.3, 0xff4a3a, { glow: 2.2 });
    } else {
      /* the water tower on the roof */
      for (const x of [-0.8, 0.8])
        for (const z of [-0.8, 0.8]) b.add(G.cylL, x + 1.2, h + 1.5, z - 1, 0.1, 1.8, 0.1, 0x4c3a34);
      b.add(G.cyl, 1.2, h + 3.1, -1, 1.3, 1.8, 1.3, 0x7a5a44);
      b.add(G.coneL, 1.2, h + 4.5, -1, 1.6, 1.1, 1.6, 0xe8eefa);
    }
    /* somebody is always up: one pane in four stays dark, and not the same one in every street */
    for (let y = 2; y < h - 1; y += 2.3)
      for (const q of [-1, 0, 1]) {
        const s = (w / 3.2) * q;
        for (const [x, z, a, c] of [
          [s, w / 2 + 0.05, 1.05, 0.1],
          [s, -w / 2 - 0.05, 1.05, 0.1],
          [w / 2 + 0.05, s, 0.1, 1.05],
          [-w / 2 - 0.05, s, 0.1, 1.05]
        ]) {
          const on = (Math.round(y * 7 + q * 5 + x * 3 + z) & 3) !== 1;
          b.add(G.box, x, y, z, a, 1.3, c, (y + q) % 2 < 1 ? 0xffd08a : 0xffb258, { glow: on ? 1.35 : 0.03 });
        }
      }
    return b;
  }),
  /* the grassland: round huts under thatch, and a fire outside */
  both((b, v) => {
    const r = v ? 2.5 : 3.2;
    b.add(G.cyl, 0, 1.5, 0, r, 3, r, 0x9c613c);
    b.add(G.cyl, 0, 0.9, 0, r + 0.06, 0.34, r + 0.06, 0xdcb87e);
    b.add(G.cyl, 0, 1.5, 0, r + 0.05, 0.12, r + 0.05, 0x3a2a26);
    for (let k = 0; k < 3; k++)
      b.add(
        G.cone,
        0,
        3.75 + k * 0.85,
        0,
        r * (1.5 - k * 0.36),
        1.9,
        r * (1.5 - k * 0.36),
        k % 2 ? 0xa3843f : 0xb99a55
      );
    b.add(G.sphL, 0, 6.3, 0, 0.3, 0.4, 0.3, 0x6a4a2a);
    b.add(G.box, 0, 1.3, r, 1.2, 2.2, 0.2, 0xffa048, { glow: 1.3 });
    b.add(G.box, r, 1.8, 0, 0.2, 0.8, 0.8, 0xffa048, { glow: 1.3 });
    b.add(G.box, -r, 1.8, 0, 0.2, 0.8, 0.8, 0xffa048, { glow: 1.3 });
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      b.add(G.sphXL, r + 1.8 + Math.cos(a) * 0.7, 0.4, 2 + Math.sin(a) * 0.7, 0.24, 0.2, 0.24, 0x55483f);
    }
    b.add(G.coneL, r + 1.8, 0.85, 2, 0.4, 1.1, 0.4, 0xff7a26, { glow: 2.4 });
    for (let i = 0; i < 9; i++) {
      const a = 2.2 + i * 0.36;
      b.add(G.cylL, Math.cos(a) * (r + 2.6), 0.7, Math.sin(a) * (r + 2.6), 0.1, 1.5, 0.1, 0x6a4a30, {
        rz: (i % 3) * 0.08 - 0.08
      });
    }
    return b;
  })
];
const torusRing = new THREE.TorusGeometry(1, 0.34, 6, 12).toNonIndexed();
function lightTree(b, x, z) {
  b.add(G.cylL, x, 0.6, z, 0.2, 1.4, 0.2, 0x4b3326);
  for (let k = 0; k < 3; k++) b.add(G.coneL, x, 2 + k * 1.1, z, 1.35 - k * 0.36, 1.8, 1.35 - k * 0.36, 0x27553f);
  for (let i = 0; i < 12; i++) {
    const u = i / 12,
      r = 1.3 * (1 - u * 0.86),
      a = i * 2.2;
    b.add(G.sphXL, x + Math.cos(a) * r, 1.35 + u * 3.2, z + Math.sin(a) * r, 0.13, 0.13, 0.13, BULBS[i % 4], {
      glow: 1.8
    });
  }
  b.add(G.sphL, x, 5.1, z, 0.22, 0.22, 0.22, 0xffd070, { glow: 2.4 });
}

/* what grows (or lies) in each land */
const TREE = [
  b => {
    b.add(G.cylL, 0, 1, 0, 0.35, 2, 0.35, 0x4b3326);
    for (let k = 0; k < 4; k++) {
      const w = 2.45 - k * 0.52,
        y = 2.7 + k * 1.7;
      b.add(G.coneL, 0, y, 0, w, 3, w, k % 2 ? 0x2b5747 : 0x244c3f, { ry: k * 0.7, rz: 0.05 * (k % 2 ? 1 : -1) });
      /* snow lies in armfuls on the boughs, not in rings */
      for (let i = 0; i < 3; i++) {
        const q = k * 1.3 + i * 2.09;
        b.add(
          G.sphXL,
          Math.cos(q) * w * 0.46,
          y - 0.5 + (i % 2) * 0.35,
          Math.sin(q) * w * 0.46,
          w * 0.42,
          0.34 + w * 0.09,
          w * 0.42,
          0xcbd7f1,
          { rz: -Math.cos(q) * 0.6, rx: Math.sin(q) * 0.6 }
        );
      }
    }
    b.add(G.coneL, 0, 9, 0, 0.42, 1.2, 0.42, 0xd6e0f6);
  },
  b => {
    b.add(G.cylL, 0, 2, 0, 0.3, 4, 0.3, 0x4a3c30, { rz: 0.1 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      b.add(G.sphL, Math.cos(a) * 1.5, 4 - 0.5 * (i % 2), Math.sin(a) * 1.5, 1.2, 0.9, 1.2, 0x2f5a4a);
      if (i % 2) b.add(G.sphL, Math.cos(a) * 1.5, 4.4, Math.sin(a) * 1.5, 1.05, 0.4, 1.05, 0xdce6f8);
    }
    b.add(G.sphL, 0, 5, 0, 1.9, 1.1, 1.9, 0x3a6a56);
    b.add(G.sphL, 0, 5.6, 0, 1.5, 0.7, 1.5, 0xe2eafa);
  },
  b => {
    b.add(G.cylL, 0.3, 2.8, 0, 0.26, 5.8, 0.26, 0x8a6a45, { rz: -0.1 });
    for (let i = 0; i < 8; i++) {
      const a = i * 0.79;
      b.add(G.sphL, 0.6 + Math.cos(a) * 1.4, 5.5 - 0.3 * (i % 2), Math.sin(a) * 1.4, 1.7, 0.16, 0.4, 0x4a7446, {
        ry: -a,
        rz: -0.38
      });
    }
    for (let i = 0; i < 3; i++)
      b.add(G.sphXL, 0.6 + Math.cos(i * 2) * 0.3, 5.1, Math.sin(i * 2) * 0.3, 0.2, 0.24, 0.2, 0x9a5a34);
  },
  b => {
    b.add(G.sphL, 0, 0.6, 0, 2, 1.4, 1.7, 0x5c6672);
    b.add(G.sphL, 0, 1.5, 0, 1.7, 0.6, 1.4, 0xeaf0fa);
    b.add(G.sphL, 1.8, 0.3, 0.6, 1, 0.8, 1, 0x525c68);
    b.add(G.sphL, 1.8, 0.85, 0.6, 0.8, 0.35, 0.8, 0xeaf0fa);
  },
  b => {
    b.add(G.cylL, 0, 1.4, 0, 0.16, 2.8, 0.16, 0x3b3138);
    b.add(G.sphL, 0, 4, 0, 1.5, 1.8, 1.5, 0x2f5a4a);
    b.add(G.sphL, 0, 5.2, 0, 1.2, 0.6, 1.2, 0xe4ecfa);
  },
  b => {
    b.add(G.cylL, 0, 1.8, 0, 0.24, 3.6, 0.24, 0x6b4a30, { rz: 0.12 });
    b.add(G.sphL, 0, 4, 0, 3, 0.6, 3, 0x5f7a3a);
    b.add(G.sphL, 1.4, 4.6, 0.8, 1.8, 0.45, 1.8, 0x6d8a44);
    b.add(G.sphL, -1.5, 4.4, -0.6, 1.5, 0.4, 1.5, 0x56703a);
  }
].map(f => () => {
  const b = new Batch();
  f(b);
  return b.geo();
});

/* The same houses and trees from three streets away: walls, roof, and one bar of light put right through the house for
   every pair of windows that face each other */
const bar = (b, x, y, w, h, deep, col = 0xffbe62) => b.add(G.box, x, y, 0, w, h, deep, col, { glow: 1.5 });
const PLAIN = [
  (b, v) => {
    b.add(G.box, 0, 2.1, 0, 6.4, 4.2, 5.4, v ? 0x7d5238 : 0x93643f);
    b.add(ROOF, 0, 4.5, 0, 8.9, 3.72, 7.3, 0xf1f5ff);
    for (const x of [-1.9, 1.9]) bar(b, x, 2.35, 1.15, 1.25, 5.66);
    bar(b, 0, 2.35, 6.72, 1.2, 1.5);
  },
  (b, v) => {
    const L = v ? 8.4 : 6.6;
    b.add(G.box, 0, 2, 0, L, 4, 5, 0xe0dfd6);
    b.add(ROOF, 0, 3.9, 0, L + 1.6, 2.1, 7, 0x2a2f3a);
    b.add(ROOF, 0, 4.42, 0, L + 0.5, 1.72, 5.2, 0xdce4f2);
    for (const x of [-2, 2]) bar(b, x, 2, 1.4, 1.7, 5.2, 0xffbd70);
  },
  (b, v) => {
    b.add(G.box, 0, 2.1, 0, 6.6, 4.4, 6.2, 0xd2a970);
    if (v) b.add(G.box, 1.4, 5.5, 1, 3, 2.6, 3.2, 0xdcb880);
    else b.add(G.sphXL, 0, 5, 0, 2.5, 2.6, 2.5, 0x3d8a8a);
    for (const x of [-1.9, 1.9]) bar(b, x, 2.05, 0.9, 1.9, 6.4, 0xffb050);
    bar(b, 0, 2, 6.8, 1.4, 1.6, 0xffb050);
  },
  (b, v) => {
    if (v) {
      b.add(G.cylL, 0, 5, 0, 1.8, 10, 1.8, 0xd8a49c);
      b.add(G.box, 0, 10.8, 0, 1.9, 1.4, 1.9, 0xffdf92, { glow: 2.6 });
      b.add(ROOF, 2.6, 1.3, 0, 3.8, 3, 4, 0xf0f4fb);
      return;
    }
    b.add(G.box, 0, 2.2, 0, 6.2, 3.2, 5, 0xa9342c);
    b.add(ROOF, 0, 4.05, 0, 7.9, 2.9, 6.4, 0xeef3fc);
    for (const x of [-1.9, 1.9]) bar(b, x, 2.4, 1.1, 1.2, 5.2);
    bar(b, 0, 2.4, 6.4, 1.1, 1.4);
  },
  (b, v) => {
    const h = v ? 13 : 21,
      w = v ? 7.4 : 6;
    b.add(G.box, 0, h / 2, 0, w, h, w, v ? 0x6a5560 : 0x4b5474);
    b.add(G.box, 0, h + 0.4, 0, w + 0.4, 0.5, w + 0.4, 0xe8eefa);
    if (!v) b.add(G.box, 0, h + 2, 0, w * 0.6, 3, w * 0.6, 0x4b5474);
    for (let y = 2; y < h - 1; y += 2.3) {
      const x = ((Math.round(y) % 3) - 1) * (w / 3.2);
      bar(b, x, y, 1.05, 1.3, w + 0.12, 0xffc478);
      b.add(G.box, 0, y, -x, w + 0.12, 1.3, 1.05, 0xffc478, { glow: 1.4 });
    }
  },
  (b, v) => {
    const r = v ? 2.5 : 3.2;
    b.add(G.cylL, 0, 1.5, 0, r, 3, r, 0x9c613c);
    b.add(G.coneL, 0, 4.4, 0, r * 1.5, 3.4, r * 1.5, 0xb99a55);
    bar(b, 0, 1.5, 1.2, 1.8, r * 2 + 0.2, 0xffa048);
    b.add(G.coneL, r + 1.8, 0.85, 2, 0.4, 1.1, 0.4, 0xff7a26, { glow: 2.4 });
  }
];
const BUSH = [
  b => {
    b.add(G.coneL, 0, 3.6, 0, 2.4, 5, 2.4, 0x264f42);
    b.add(G.coneL, 0, 6.6, 0, 1.6, 5, 1.6, 0x5a7a80);
  },
  b => {
    b.add(G.cylL, 0, 2, 0, 0.3, 4, 0.3, 0x4a3c30);
    b.add(G.sphXL, 0, 4.4, 0, 2.5, 1.4, 2.5, 0x2f5a4a);
    b.add(G.sphXL, 0, 5.4, 0, 1.8, 0.8, 1.8, 0xe2eafa);
  },
  b => {
    b.add(G.cylL, 0.3, 2.8, 0, 0.26, 5.8, 0.26, 0x8a6a45, { rz: -0.1 });
    b.add(G.sphXL, 0.6, 5.3, 0, 2.7, 0.5, 2.7, 0x4a7446);
  },
  b => {
    b.add(G.sphXL, 0, 0.6, 0, 2, 1.4, 1.7, 0x5c6672);
    b.add(G.sphXL, 0, 1.5, 0, 1.7, 0.6, 1.4, 0xeaf0fa);
  },
  b => {
    b.add(G.cylL, 0, 1.4, 0, 0.16, 2.8, 0.16, 0x3b3138);
    b.add(G.sphXL, 0, 3.8, 0, 1.5, 2, 1.5, 0x2f5a4a);
    b.add(G.sphXL, 0, 5.2, 0, 1.2, 0.6, 1.2, 0xe4ecfa);
  },
  b => {
    b.add(G.cylL, 0, 1.8, 0, 0.24, 3.6, 0.24, 0x6b4a30, { rz: 0.12 });
    b.add(G.sphXL, 0, 4.2, 0, 3.1, 0.7, 3.1, 0x5f7a3a);
  }
];
const simple = (f, v) => {
  const b = new Batch();
  f(b, v);
  return b.geo();
};

/** every house and tree, land by land, each land once in full and once plain. Fills in y, s and the handles of a house */
export function buildHomes(scene, map, houses, rand) {
  const { lands, landOf, near, ground, DZ } = map,
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s3 = new THREE.Vector3(),
    p3 = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    blocks = [];
  function pair(land, full, plain, n, at) {
    const a = new THREE.InstancedMesh(full, HOME, n),
      b = new THREE.InstancedMesh(plain, HOME, n);
    b.instanceMatrix = a.instanceMatrix;
    if (at) {
      full.setAttribute('aLit', at);
      plain.setAttribute('aLit', at);
    }
    b.visible = false;
    scene.add(a, b);
    blocks.push({ land, a, b });
    return a;
  }
  lands.forEach((land, i) => {
    HOUSE[land.type]().forEach((g, v) => {
      const list = houses.filter(h => h.land === i && h.v === v);
      if (!list.length) return;
      const at = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1).setUsage(THREE.DynamicDrawUsage),
        im = pair(land, g, simple(PLAIN[land.type], v), list.length, at);
      list.forEach((h, j) => {
        const s = 0.92 + rand() * 0.3;
        h.y = ground(h.x, h.z);
        p3.set(h.x, h.y - 0.3, h.z);
        s3.set(s, s * (land.type === 4 ? 0.7 + rand() * 0.8 : 1), s);
        im.setMatrixAt(j, m.compose(p3, q.setFromAxisAngle(up, h.ry), s3));
        Object.assign(h, { at, j, s, im });
      });
    });
    const a = land.x0 - 60,
      b = land.x1 + 60,
      most = Math.round((land.type === 3 ? 90 : IS_SMALL ? 110 : 230) * Math.min(1, (b - a) / 380)),
      list = [];
    for (let k = 0; k < most * 3 && list.length < most; k++) {
      const x = a + (b - a) * rand(),
        z = (rand() * 2 - 1) * (340 + DZ);
      if (landOf(x) !== i || near(x, z) < 0.75) continue;
      const y = ground(x, z);
      if (y > -1.4 && y < 60) list.push([x, y, z]);
    }
    if (!list.length) return;
    const im = pair(land, TREE[land.type](), simple(BUSH[land.type]), list.length);
    list.forEach(([x, y, z], j) => {
      const s = 1 + rand() * 1.1;
      im.setMatrixAt(j, m.compose(p3.set(x, y - 0.2, z), q.setFromAxisAngle(up, rand() * 6), s3.setScalar(s)));
    });
  });
  for (const { a, b } of blocks) {
    a.computeBoundingSphere();
    b.boundingSphere = a.boundingSphere;
  }
  return {
    step(eye) {
      const far = perf.tier ? 110 : 180;
      for (const { land, a, b } of blocks) {
        const full = eye.y < 150 && eye.x > land.x0 - far && eye.x < land.x1 + far * 0.8;
        if (a.visible === full) continue;
        a.visible = full;
        b.visible = !full;
      }
    }
  };
}

/* ---------- seen from far away ----------
   A house at half a mile is a handful of lit panes. Four points stand in for them, each never smaller than a pixel and
   dimmer instead, so the windows neither blink nor run together. */
const PANES = 4;
const FAR = new THREE.ShaderMaterial({
  uniforms: { ...W, uScale: SOFT_MAT.uniforms.uScale },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec2 kind; attribute float aLit; uniform float uScale,uTime,uFogD,uHigh; varying vec3 vC; varying float vS;
    void main(){ vec4 mv = viewMatrix*vec4(position,1.0); float d = length(mv.xyz), real = mix(1.5,2.5,uHigh)*uScale/d, px = max(real,1.7);
      float on = aLit*smoothstep(60.0,190.0,d)*exp(-pow(uFogD*d*.8,2.0)), tw = .8+.2*sin(uTime*(.5+kind.y)+kind.x*6.28);
      vC = mix(vec3(1.0,.42,.11),vec3(1.0,.66,.30),kind.y)*on*tw*(.45+.9*kind.x)*min(1.0,real*real/(px*px)+.16)*mix(1.9,2.7,uHigh); vS = px;
      gl_PointSize = px*4.0; gl_Position = projectionMatrix*mv; if (on <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
  fragmentShader: `varying vec3 vC; varying float vS; void main(){ float r = length(gl_PointCoord-.5)*2.0; if (r > 1.0) discard;
      gl_FragColor = vec4(vC*(exp(-r*r*22.0)+.07*exp(-r*5.0)*(1.0-r)),1.0); ${OUT_GLSL} }`
});
export function buildPanes(scene, houses, landType, rand) {
  const n = houses.length * PANES,
    p = new Float32Array(n * 3),
    kind = new Float32Array(n * 2),
    lit = new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
  houses.forEach((h, i) => {
    const t = landType(h),
      [ex, ez] = EXT[t],
      c = Math.cos(h.ry),
      s = Math.sin(h.ry);
    for (let k = 0; k < PANES; k++) {
      const q = (k + 0.5) / PANES,
        x = (k % 2 ? 1 : -1) * (ex * 0.8 + 0.6 * rand()),
        z = (k > 1 ? 1 : -1) * (ez + 0.4) * (0.7 + 0.4 * rand()),
        j = i * PANES + k;
      p.set([h.x + c * x + s * z, h.y + (t === 4 ? 3 + q * 13 : 2.2 + rand()), h.z - s * x + c * z], j * 3);
      kind.set([rand(), rand()], j * 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 2));
  g.setAttribute('aLit', lit);
  const m = new THREE.Points(g, FAR);
  m.name = 'far windows';
  m.frustumCulled = false;
  m.renderOrder = 3;
  scene.add(m);
  return {
    set(i, k) {
      if (lit.array[i * PANES] === k) return;
      for (let j = 0; j < PANES; j++) lit.array[i * PANES + j] = k;
      lit.needsUpdate = true;
    },
    /* on the way up nothing may stand before a window */
    through: on => {
      FAR.depthTest = !on;
    }
  };
}

/* ---------- somebody has put another log on ---------- */
export function buildSmoke(scene, houses, landType) {
  const list = houses.filter(h => CHIMNEY[landType(h)] && !(landType(h) === 3 && h.v)),
    at = new Float32Array(list.length * 4),
    lit = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1).setUsage(THREE.DynamicDrawUsage),
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  list.forEach((h, i) => {
    const [x, y, z] = CHIMNEY[landType(h)],
      c = Math.cos(h.ry) * h.s,
      s = Math.sin(h.ry) * h.s;
    at.set([h.x + c * x + s * z, h.y - 0.3 + y * h.s, h.z - s * x + c * z, (i * 0.618) % 1], i * 4);
    h.smoke = i;
  });
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
  g.setAttribute('aLit', lit);
  g.instanceCount = list.length;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: W,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 at; attribute float aLit; uniform float uTime; varying vec2 vU; varying vec3 vK,vP;
        void main(){ float h = position.y, d = distance(at.xyz,cameraPosition), a = aLit*smoothstep(330.0,150.0,d)*smoothstep(9.0,20.0,d); vec2 e = normalize(at.zx-cameraPosition.zx)*vec2(1.0,-1.0);
          vec3 w = at.xyz+vec3(0.0,h*11.0*aLit,0.0); w.xz += vec2(.75,.3)*h*h*5.0+.7*h*vec2(sin(uTime*.5+at.w*40.0+h*3.0),cos(uTime*.4+at.w*30.0+h*2.0)); w.xz += e*position.x*(.7+3.6*h);
          vU = vec2(position.x+.5,h); vK = vec3(at.w,a,0.0); vP = w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); if (a <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `varying vec2 vU; varying vec3 vK,vP; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uMoonC,uSkyC,uLampC; ${AIR_GLSL}
        void main(){ float x = abs(vU.x-.5)*2.0, n = texture2D(uNoise,vec2(vU.x*.09+vK.x*3.0,vU.y*.16-uTime*.024+vK.x*7.0)).g, m = texture2D(uNoise,vec2(vU.x*.2+vK.x,vU.y*.34-uTime*.05)).r;
          float a = smoothstep(1.0,.1,x+(n-.5)*.9)*smoothstep(.0,.07,vU.y)*pow(1.0-vU.y,1.2)*smoothstep(.22,.7,n*.6+m*.5)*.62*vK.y;
          vec3 c = vec3(.62,.66,.78)*(uMoonC*.9+uSkyC*1.2)+uLampC*.10*exp(-vU.y*7.0); gl_FragColor = vec4(haze(c,vP),a); ${OUT_GLSL} }`
    })
  );
  m.name = 'smoke';
  m.frustumCulled = false;
  m.renderOrder = 4;
  scene.add(m);
  return {
    mesh: m,
    set(h, k) {
      if (h.smoke === undefined || lit.array[h.smoke] === k) return;
      lit.array[h.smoke] = k;
      lit.needsUpdate = true;
    }
  };
}
