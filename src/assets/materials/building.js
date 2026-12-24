import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import {
  NOISE_SIZE,
  makeCanvas,
  makeNoiseFields,
  noiseFields,
  texBrick,
  texClay,
  texInterior,
  texLead,
  texOf,
  texPaint,
  texPlaster,
  texRubble,
  texSandstone,
  texSnow,
  texTimber,
  textures
} from '../textures/masonry.js';
const { min } = Math;

/* ---------- Materials: masonry, wood, glass, indoor twins ---------- */
export const uniforms = {
  uSnow: { value: 1 },
  uGlow: { value: 1 },
  uTime: { value: 0 },
  uFlicker: { value: 1 },
  uNoise: { value: null }
};
export const materialLibrary = {};

/* Soot, rain streaks and settled snow. How much of each is a set of numbers per material, handed over as uniforms, so that
   every wall in town shares one shader program; only a shuffled tile or the ground needs different code. */
export function weathered(mat, o = {}) {
  const shuf = o.shuffle,
    age = { value: new THREE.Vector4(o.grime ?? 0.35, o.streak ?? 0.3, o.snow ?? 1, o.macro ?? 0.07) },
    cling = { value: new THREE.Vector3(o.lo ?? 0.5, o.hi ?? 0.82, o.vary ?? 1) };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSnow: uniforms.uSnow, uNoise: uniforms.uNoise, uAge: age, uCling: cling });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        { vec4 wp = vec4(transformed,1.0); vec3 wn = objectNormal;
          #ifdef USE_INSTANCING
            wp = instanceMatrix*wp; wn = mat3(instanceMatrix)*wn;
          #endif
          vWP = (modelMatrix*wp).xyz; vWN = mat3(modelMatrix)*wn; }`
      );
    if (shuf) {
      // break up texture repetition: jump whole bricks per tile, sampling with the original derivatives
      const T = (chunk, map, uv) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          `#include <${chunk}>`,
          THREE.ShaderChunk[chunk].replaceAll(
            `texture2D( ${map}, ${uv} )`,
            `textureGrad( ${map}, sUv(${uv}), dFdx(${uv}), dFdy(${uv}) )`
          )
        );
      };
      T('map_fragment', 'map', 'vMapUv');
      T('aomap_fragment', 'aoMap', 'vAoMapUv');
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <common>',
        `#include <common>\n vec2 sUv(vec2 u){ vec2 c = floor(u); vec2 r = fract(sin(vec2(dot(c,vec2(12.98,78.23)), dot(c,vec2(39.34,11.13))))*43758.5453); return u + floor(r*vec2(${shuf[0]}.,${shuf[1]}.))/vec2(${shuf[0]}.,${shuf[1]}.); }`
      );
    }
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uSnow; uniform vec4 uAge; uniform vec3 uCling; uniform sampler2D uNoise; float gSnow;'
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec3 an = abs(normalize(vWN)); vec2 q = an.x > an.z ? vWP.zy : vWP.xy; if (an.y > .75) q = vWP.xz;
          vec4 m1 = texture2D(uNoise, q*uAge.w), m2 = texture2D(uNoise, q*vec2(.31,.028)+.37), m3 = texture2D(uNoise, vWP.xz*.43 + vWP.y*.11);
          float g = smoothstep(.35,.75, m1.r), s = smoothstep(.48,.8, m2.g)*(1.0-an.y);
          diffuseColor.rgb *= mix(1.0, .48, g*uAge.x) * mix(1.0, .5, s*uAge.y);
          diffuseColor.rgb *= mix(.8, 1.12, mix(.5, m1.b, uCling.z));
          float up = normalize(vWN).y + (m3.b-.5)*.42 + (m3.r-.5)*.2;
          ${o.ground ? 'up = .62 + (texture2D(uNoise, vWP.xz*.021).r-.5)*1.1 + (texture2D(uNoise, vWP.xz*.083+.3).b-.5)*.7 + (m3.g-.5)*.3 + (1.0-texture2D(aoMap, vMapUv).r)*.75;' : ''}
          gSnow = smoothstep(uCling.x, uCling.y, up) * smoothstep(0.02,.45,uSnow) * uAge.z * (gl_FrontFacing ? 1.0 : 0.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.9,.97), gSnow); }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        (shuf
          ? THREE.ShaderChunk.roughnessmap_fragment.replaceAll(
              'texture2D( roughnessMap, vRoughnessMapUv )',
              'textureGrad( roughnessMap, sUv(vRoughnessMapUv), dFdx(vRoughnessMapUv), dFdy(vRoughnessMapUv) )'
            )
          : '#include <roughnessmap_fragment>') + '\n roughnessFactor = mix(roughnessFactor, .86, gSnow);'
      )
      .replace(
        '#include <normal_fragment_maps>',
        (shuf
          ? THREE.ShaderChunk.normal_fragment_maps.replaceAll(
              'texture2D( normalMap, vNormalMapUv )',
              'textureGrad( normalMap, sUv(vNormalMapUv), dFdx(vNormalMapUv), dFdy(vNormalMapUv) )'
            )
          : '#include <normal_fragment_maps>') + '\n normal = normalize(mix(normal, nonPerturbedNormal, gSnow*.8));'
      );
  };
  mat.customProgramCacheKey = () => 'weather' + [shuf, !!o.ground].join();
  return mat;
}

/** snow-crystal glitter. Each cell of a fine lattice holds one crystal, a tiny mirror that flashes when it stands right
    between the eye and the moon. The lattice coarsens with distance, two sizes at a time and always blended, so a flash
    is never smaller than a pixel: it lights and dies as you walk, and does not boil */
export const SPARKLE_GLSL = `
  float crystals(vec2 p, float s, vec3 V){ vec2 c = floor(p/s), f = p/s-c-.5; vec3 r = fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(113.5,271.9))))*43758.5453);
    f += (r.xy-.5)*.5; vec3 m = normalize(vec3(r.x*2.0-1.0,.35+r.z*.9,r.y*2.0-1.0)); return smoothstep(.984,.998,dot(m,V))*exp(-dot(f,f)*22.0); }
  float sparkle(vec3 P){ vec3 V = cameraPosition-P; float d = length(V); if (d > 55.0) return 0.0; V /= d; float l = log2(max(d*.0036,.007)/.007), k = floor(l); l -= k; k = .007*exp2(k);
    vec3 H = normalize(V+vec3(-.44,.62,.65)); return (mix(crystals(P.xz+P.y*.7,k,H),crystals(P.xz+P.y*.7,k*2.0,H),l))*(1.0-smoothstep(22.0,55.0,d))*smoothstep(.03,.22,V.y+.05); }`;
export const GLINT_GLSL = `${SPARKLE_GLSL}
  vec3 glint(vec3 P, float k){ vec3 L = vec3(.25);
  #if NUM_DIR_LIGHTS > 0
    L += directionalLights[0].color;
  #endif
  return sparkle(P)*k*L; }`;
export const standardMaterial = p => new THREE.MeshStandardMaterial(p);
export const pbrMaterial = (t, p = {}) =>
  standardMaterial({
    map: t.map,
    normalMap: t.normalMap,
    roughnessMap: t.orm,
    aoMap: t.orm,
    roughness: 1,
    metalness: 0,
    vertexColors: true,
    ...p
  });

/** window panes show their painted room from the street but open onto the real street from indoors */
function clearFromInside(m) {
  const f = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    f(sh);
    sh.uniforms.uNoise = uniforms.uNoise;
    sh.fragmentShader = sh.fragmentShader.replace(
      'void main() {',
      `uniform sampler2D uNoise;\nvoid main() {\n if (!gl_FrontFacing) { vec2 c = fract(vMapUv*vec2(4.0,2.0)), e = min(c,1.0-c); float n = texture2D(uNoise, vMapUv*vec2(9.0,5.0)).r; if (e.x*1.6+e.y*.9+n*.34 > .36) discard; }`
    );
  };
  const k = m.customProgramCacheKey();
  m.customProgramCacheKey = () => 'win' + k;
  return m;
}

/* indoors
   Rooms get a soft warm bounce (uIndoor) instead of blue sky light, and no snow. */
uniforms.uIndoor = { value: 1 };

export function indoorPatch(m, base, key) {
  m.envMapIntensity = 0.3;
  m.onBeforeCompile = sh => {
    if (base) base(sh);
    sh.uniforms.uIndoor = uniforms.uIndoor;
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uIndoor;\nvoid main() {')
      .replace('* (gl_FrontFacing ? 1.0 : 0.0);', '* 0.0;')
      .replace('gSnow = smoothstep(.0,.5,', 'gSnow = 0.0*smoothstep(.0,.5,')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n { vec3 wn = inverseTransformDirection(normal, viewMatrix); totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,.74,.5)*uIndoor*(.17+.05*wn.y+.04*wn.x+.025*wn.z); }`
      );
  };
  m.customProgramCacheKey = () => 'indoor' + (base ? key : ''); // without a base the code is always the same
  return m;
}
const EMITTERS = new Set([
  'bulb',
  'lamp',
  'glass',
  'stained',
  'rose',
  'starGlass',
  'filament',
  'lampGlass',
  'halo',
  'ice',
  'flame',
  'fire',
  'ember'
]);

/** warm, snow-free twin of a library material (made once, shared) */
export function indoorMat(k) {
  const d = materialLibrary[k];
  if (d.indoor) return d.indoor;
  if (EMITTERS.has(k) || k === 'inner' || d.room) return (d.indoor = d.mat);
  const m = d.mat.clone();
  m.alphaToCoverage = d.mat.alphaToCoverage;
  m.allowOverride = d.mat.allowOverride;
  return (d.indoor = indoorPatch(m, d.mat.onBeforeCompile, d.mat.customProgramCacheKey()));
}

/** light-emitting glass: uGlow (night factor) × a slow candle flicker that differs per window */
export const windowGlow = (mat, amt, flick) => {
  const pane = { value: new THREE.Vector2(amt, flick) };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, {
      uGlow: uniforms.uGlow,
      uTime: uniforms.uTime,
      uFlicker: uniforms.uFlicker,
      uPane: pane
    });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
        vP = floor((modelMatrix * vec4(position,1.0)).xyz*.5);`
    );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vP; uniform float uGlow,uTime,uFlicker; uniform vec2 uPane;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        { float ph = dot(vP, vec3(1.7,2.9,4.3)); float f = 1.0 + uFlicker*uPane.y*(sin(uTime*2.1+ph)+.6*sin(uTime*5.3+ph*1.7)+.4*sin(uTime*11.0+ph*.6)); totalEmissiveRadiance *= uGlow*f*uPane.x; }`
      );
  };
  mat.customProgramCacheKey = () => 'glow';
  return mat;
};

export function makeMaterials(maxAniso) {
  const nc = makeCanvas(NOISE_SIZE),
    ng = nc.getContext('2d', { willReadFrequently: true }),
    id = ng.createImageData(NOISE_SIZE, NOISE_SIZE);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
    id.data[i * 4] = noiseFields.soft[i] * 255;
    id.data[i * 4 + 1] = noiseFields.mid[i] * 255;
    id.data[i * 4 + 2] = noiseFields.blot[i] * 255;
    id.data[i * 4 + 3] = 255;
  }
  ng.putImageData(id, 0, 0);
  uniforms.uNoise.value = texOf(nc, false, 4);
  for (const t of Object.values(textures)) for (const x of Object.values(t)) x.anisotropy = min(maxAniso, 12);
  const D = (k, mat, o = {}) => {
    mat.name = k;
    materialLibrary[k] = { mat, ...o };
  };
  const N = s => new THREE.Vector2(s, s);
  // masonry
  D('trim', weathered(pbrMaterial(textures.sandstone, { color: 0xf6efe2 }), { grime: 0.3, streak: 0.4, lo: 0.5 }), {
    scale: 0.6
  });
  D(
    'brick',
    weathered(pbrMaterial(textures.brickRed, { normalScale: N(1.1) }), {
      grime: 0.42,
      streak: 0.4,
      macro: 0.11,
      shuffle: [9, 13]
    }),
    { scale: 0.5 }
  );
  D(
    'brickDark',
    weathered(pbrMaterial(textures.brickBrown, { normalScale: N(1.1) }), {
      grime: 0.42,
      streak: 0.4,
      macro: 0.11,
      shuffle: [9, 13]
    }),
    { scale: 0.5 }
  );
  D('clayBrick', weathered(pbrMaterial(textures.clay, {}), { grime: 0.3, streak: 0.3 }), { scale: 1.7 }); // single shaped bricks (arches, coping)
  D('rubble', weathered(pbrMaterial(textures.rubble, { normalScale: N(1.2) }), { grime: 0.4, streak: 0.3 }), {
    scale: 1 / 2.4
  });
  D(
    'plaster',
    weathered(pbrMaterial(textures.plaster, { normalScale: N(0.9) }), {
      grime: 0.24,
      streak: 0.5,
      macro: 0.12,
      snow: 0.8
    }),
    { scale: 0.4 }
  );
  D('inner', indoorPatch(pbrMaterial(textures.plaster, { color: 0xe9d6b4, normalScale: N(0.5) }), null, 'inner'), {
    scale: 0.4,
    cast: false
  });
  // timber & joinery
  D(
    'timber',
    weathered(pbrMaterial(textures.timber, { color: 0x8a6443, normalScale: N(1.1) }), {
      grime: 0.3,
      streak: 0.25,
      snow: 0.9,
      lo: 0.6,
      hi: 0.9
    }),
    { scale: 0.625, uv: 'keep' }
  );
  D(
    'board',
    weathered(pbrMaterial(textures.timber, { color: 0x8a6a4e }), { grime: 0.3, streak: 0.2, lo: 0.7, hi: 0.95 }),
    {
      scale: 0.625
    }
  );
  D(
    'paint',
    weathered(pbrMaterial(textures.paint, { color: 0xffffff }), { grime: 0.18, streak: 0.2, lo: 0.62, hi: 0.9 }),
    {
      scale: 1.2
    }
  );
  // roofs
  D(
    'tile',
    weathered(pbrMaterial(textures.clay, { side: THREE.DoubleSide }), {
      grime: 0.3,
      streak: 0.2,
      lo: 0.8,
      hi: 1.05,
      snow: 0.75
    }),
    { scale: 1.6 }
  );
  D(
    'lead',
    weathered(pbrMaterial(textures.lead, { metalness: 0.35, normalScale: N(0.8) }), {
      grime: 0.4,
      streak: 0.4,
      lo: 0.62,
      hi: 0.92
    }),
    { scale: 0.25 }
  );
  // metal
  D(
    'iron',
    weathered(standardMaterial({ color: 0x17181b, roughness: 0.5, metalness: 0.75, vertexColors: true }), {
      grime: 0.1,
      streak: 0,
      lo: 0.75,
      hi: 1
    }),
    {}
  );
  D('brass', standardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.95, vertexColors: true }), {});
  D(
    'greens',
    weathered(standardMaterial({ color: 0xffffff, roughness: 0.85, vertexColors: true }), {
      grime: 0.2,
      streak: 0,
      lo: 0.72,
      hi: 1.1,
      snow: 0.85
    }),
    {}
  );
  // snow & ice
  const snow = pbrMaterial(textures.snow, { color: 0xf3f7ff, normalScale: N(0.55), side: THREE.FrontSide });
  snow.onBeforeCompile = sh => {
    sh.uniforms.uSnow = uniforms.uSnow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSnow; uniform float uSnow;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n transformed += aSnow*(uSnow-1.0) - normal*(1.0-smoothstep(0.0,.12,uSnow))*.09;'
      )
      .replace('void main() {', 'varying vec3 vSW; void main() {')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\n { vec4 wp = vec4(transformed,1.0);\n #ifdef USE_INSTANCING\n wp = instanceMatrix*wp;\n #endif\n vSW = (modelMatrix*wp).xyz; }`
      );
    if (sh.fragmentShader.includes('#include <emissivemap_fragment>'))
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'varying vec3 vSW;\n' + GLINT_GLSL + '\nvoid main() {')
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance += glint(vSW, 1.1);'
        );
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = sh => {
    sh.uniforms.uSnow = uniforms.uSnow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSnow; uniform float uSnow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += aSnow*(uSnow-1.0);');
  };
  D('snow', snow, { scale: 0.5, disp: true, depth });
  D(
    'ice',
    standardMaterial({
      color: 0xcfe6f7,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      opacity: 0.62,
      vertexColors: true,
      envMapIntensity: 1.6
    }),
    { cast: false, receive: false, order: 3 }
  );
  D(
    'glass',
    clearFromInside(
      windowGlow(
        standardMaterial({
          map: textures.interior.map,
          emissiveMap: textures.interior.emissiveMap,
          emissive: 0xffffff,
          roughness: 0.07,
          metalness: 0,
          envMapIntensity: 1.5,
          vertexColors: true,
          side: THREE.DoubleSide
        }),
        1.5,
        0.045
      )
    ),
    { uv: 'keep', cast: false }
  );
  D(
    'lamp',
    windowGlow(
      standardMaterial({ color: 0x4a2c10, emissive: 0xffa640, roughness: 0.4, vertexColors: true }),
      3.2,
      0.09
    ),
    { cast: false }
  );
}
export const TEXTURE_JOBS = [
  ['Weaving noise fields', makeNoiseFields],
  [
    'Firing red brick',
    () =>
      texBrick(
        'brickRed',
        [
          [158, 74, 52],
          [146, 66, 46],
          [172, 88, 62],
          [134, 58, 44],
          [164, 80, 50],
          [150, 62, 48]
        ],
        [158, 149, 136],
        1
      )
  ],
  [
    'Firing brown brick',
    () =>
      texBrick(
        'brickBrown',
        [
          [104, 66, 56],
          [92, 58, 52],
          [118, 74, 60],
          [84, 54, 50],
          [110, 62, 52],
          [98, 70, 62]
        ],
        [146, 138, 128],
        2
      )
  ],
  ['Cutting sandstone', texSandstone],
  [
    'Laying rubble',
    () =>
      texRubble(
        'rubble',
        8,
        [
          [150, 138, 120],
          [134, 124, 110],
          [164, 148, 124],
          [120, 112, 104],
          [156, 132, 108]
        ],
        7,
        21
      )
  ],
  ['Trowelling plaster', texPlaster],
  ['Hewing oak', texTimber],
  ['Brushing paint', texPaint],
  ['Firing roof tiles', texClay],
  ['Packing snow', texSnow],
  ['Beating lead', texLead],
  ['Lighting rooms', texInterior]
];

/* reached from modules that load before this one */
provide({
  materialLibrary,
  indoorMat
});
