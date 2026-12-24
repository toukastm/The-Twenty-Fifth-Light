import * as THREE from 'three';
import { textures } from '../textures/masonry.js';
import { texBarks, texCast, texNeedles, texPaper, texRibbon } from '../textures/nature.js';
import { materialLibrary, pbrMaterial, standardMaterial, uniforms, weathered } from './building.js';
const { min } = Math;

/* ---------- Materials: foliage, emitters, ornaments ---------- */
Object.assign(uniforms, {
  uWind: { value: 0.5 },
  uTree: { value: 1 },
  uLamp: { value: 1 },
  uTwinkle: { value: 0.35 },
  uWet: { value: 1 },
  uHaze: { value: 1 },
  uGB: { value: 0 }
});

/** gentle gusts: tips move most, every tree out of phase. Expects `tl` (tree-local position) and `ph` */
const SWAY_GLSL = `uniform float uTime, uWind; vec3 sway(vec3 tl, float ph){ float r = length(tl.xz), g = sin(uTime*.7+ph)*.5+sin(uTime*1.9+ph*2.3+tl.y*.35)*.3+sin(uTime*4.1+tl.x*2.1+tl.z*1.7)*.12; return vec3(.9,-.28,.45)*g*uWind*(.004*tl.y+.018*r); }`;

/** Alpha-cut foliage. mode 'inst' = one instance per spray (hero tree); 'baked' = whole tree baked, instanced as a unit.
   Lighting uses rounded crown normals; snow / frost comes from the atlas mask so the snow slider stays live. */
export function foliageMat(t, o) {
  const m = standardMaterial({
    map: t.map,
    alphaMap: t.alphaMap,
    normalMap: t.normalMap,
    roughnessMap: t.orm,
    aoMap: t.orm,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 1,
    metalness: 0,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    vertexColors: true,
    color: o.color || 0xffffff
  });
  m.alphaToCoverage = true;
  m.allowOverride = false;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, {
      uSnow: uniforms.uSnow,
      uNoise: uniforms.uNoise,
      uTime: uniforms.uTime,
      uWind: uniforms.uWind,
      uTree: uniforms.uTree,
      uGB: uniforms.uGB
    });
    const inst = o.mode === 'inst',
      px = t.map.image.width,
      /* the little cushions melt out of the smaller mip levels; a wood seen from afar would lose its snow without this */
      far =
        inst || o.frost
          ? 'float laden = 0.0;'
          : `vec2 tm = vAlphaMapUv*${px}.0; float laden = clamp(.5*log2(max(dot(dFdx(tm),dFdx(tm)),dot(dFdy(tm),dFdy(tm))))*.085,0.0,.3);`;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n attribute float aGlow; attribute vec3 aCN; varying float vGlow; varying vec3 vCN, vWP; ${SWAY_GLSL}`
      )
      .replace(
        '#include <defaultnormal_vertex>',
        inst
          ? `#include <defaultnormal_vertex>
        vec3 tl0 = (instanceMatrix*vec4(position,1.0)).xyz, cn = normalize(mat3(instanceMatrix)*normal); vec3 rad = normalize(vec3(tl0.x, .42*length(tl0.xz)+.2, tl0.z)); transformedNormal = normalMatrix*normalize(mix(cn, rad, .5)); vCN = mat3(modelMatrix)*cn;`
          : `#include <defaultnormal_vertex>\n vCN = aCN;\n #ifdef USE_INSTANCING\n vCN = mat3(instanceMatrix)*vCN;\n #endif\n vCN = mat3(modelMatrix)*vCN;`
      )
      .replace(
        '#include <project_vertex>',
        inst
          ? `vec4 mvPosition = instanceMatrix*vec4(transformed,1.0); mvPosition.xyz += sway(mvPosition.xyz, 0.0); vWP = (modelMatrix*mvPosition).xyz; mvPosition = modelViewMatrix*mvPosition; gl_Position = projectionMatrix*mvPosition; vGlow = aGlow;`
          : `float ph = 0.0;\n #ifdef USE_INSTANCING\n ph = instanceMatrix[3].x*.7+instanceMatrix[3].z*1.3;\n #endif\n transformed += sway(transformed, ph);\n #include <project_vertex>\n { vec4 wp = vec4(transformed,1.0);\n #ifdef USE_INSTANCING\n wp = instanceMatrix*wp;\n #endif\n vWP = (modelMatrix*wp).xyz; } vGlow = aGlow;`
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\n varying float vGlow; varying vec3 vCN, vWP; uniform float uSnow, uTree, uGB; uniform sampler2D uNoise; float gSnow;'
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 om = texture2D(roughnessMap, vRoughnessMapUv).rgb; float sm = om.b, up = (gl_FrontFacing ? 1.0 : -1.0)*normalize(vCN).y, nz = texture2D(uNoise, vWP.xz*.55+vWP.y*.31).g;
        float n4 = texture2D(uNoise, vWP.xz*2.3+vWP.y*1.7).g; ${far} gSnow = smoothstep(.0,.5, ${o.frost ? '0.0' : '(.6-om.r)*.75'} + laden + sm*${(o.snow ?? 1).toFixed(2)} + (nz-.5)*.8 + (n4-.5)*.3 - ${(o.cut ?? 0.5).toFixed(2)} - (1.0-min(uSnow,1.4))*.9) * smoothstep(${o.frost ? '-1.2,-.4' : o.mode === 'inst' ? '-.12,.4' : '-.42,.3'}, up);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${o.frost ? 'vec3(.8,.87,.97)' : 'vec3(.84,.885,.96)'}, gSnow*${o.frost ? '.8' : '.95'});`
      )
      .replace(
        '#include <alphamap_fragment>',
        `{ float al = texture2D(alphaMap, vAlphaMapUv).g; al = max(al, gSnow*smoothstep(${o.frost ? '.45,.75' : '.2,.55'},sm)); vec2 tx = vAlphaMapUv*${px}.0; float mip = max(0.0, .5*log2(max(dot(dFdx(tx),dFdx(tx)), dot(dFdy(tx),dFdy(tx))))); diffuseColor.a *= al*(1.0+mip*${(o.mip ?? 0.34).toFixed(2)}); }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .84, gSnow);'
      )
      .replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,.56,.2)*vGlow*uTree;`
      )
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n if (uGB > .5) gl_FragColor = vec4(normalize(normal)*.5+.5, 1.0);'
      );
  };
  m.customProgramCacheKey = () => 'foliage' + JSON.stringify(o);
  return m;
}

/** emitters: per-instance flicker phase. src = uniform that dims the family */
export function emitter(m, src, amt, tw, far) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSrc: uniforms[src], uTime: uniforms.uTime, uTw: uniforms.uTwinkle });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n varying float vPh;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n vec3 ip = modelMatrix[3].xyz;\n #ifdef USE_INSTANCING\n ip += instanceMatrix[3].xyz;\n #endif\n vPh = fract(sin(dot(ip, vec3(12.9898,78.233,37.719)))*43758.5453)*6.2832;${far ? '\n { float D = distance(cameraPosition, ip), k = clamp(D/13.0, 1.0, 2.2); transformed = vec3(0.0,-.065,0.0)+(transformed-vec3(0.0,-.065,0.0))*k; }' : ''}`
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n varying float vPh; uniform float uSrc,uTime,uTw;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n { float s = sin(uTime*1.7+vPh)*.6+sin(uTime*3.1+vPh*2.7)*.4; totalEmissiveRadiance *= uSrc*${amt.toFixed(2)}*(1.0+uTw*${tw.toFixed(2)}*s); }`
      );
  };
  m.customProgramCacheKey = () => 'emit' + src + amt + tw + !!far;
  return m;
}

/** Lamps are not mathematical points: cap the inverse-distance term so nearby iron & foliage never burn out */
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(
  '1.0 / max( pow( lightDistance, decayExponent ), 0.01 )',
  '1.0 / ( pow( lightDistance, decayExponent ) + 1.1 )'
);

export function makeNatureMaterials(maxAniso) {
  for (const k of [
    'needles',
    'twigs',
    'barkSpruce',
    'barkBirch',
    'barkOak',
    'fan',
    'setts',
    'granite',
    'cast',
    'ribbon',
    'paper',
    'moon'
  ])
    for (const x of Object.values(textures[k] || {}))
      x.anisotropy = min(maxAniso, k === 'fan' || k === 'setts' ? 16 : 6);
  const D = (k, mat, o = {}) => {
      mat.name = k;
      materialLibrary[k] = { mat, ...o };
    },
    N = s => new THREE.Vector2(s, s);
  if (textures.needles)
    D('needles', foliageMat(textures.needles, { mode: 'inst', snow: 1.0, cut: 0.5 }), { uv: 'keep' });
  if (textures.needles)
    D('foliage', foliageMat(textures.needles, { mode: 'baked', snow: 1.1, cut: 0.34 }), { uv: 'keep' });
  if (textures.barkSpruce)
    D(
      'barkSpruce',
      weathered(pbrMaterial(textures.barkSpruce, { normalScale: N(1.2) }), {
        grime: 0.3,
        streak: 0.2,
        lo: 0.5,
        hi: 0.85,
        snow: 0.95
      }),
      { uv: 'keep' }
    );
  if (textures.cast)
    D(
      'cast',
      weathered(pbrMaterial(textures.cast, { color: 0x44544e, metalness: 0.5, normalScale: N(1) }), {
        grime: 0.15,
        streak: 0.1,
        lo: 0.5,
        hi: 0.86,
        snow: 0.95
      }),
      { scale: 1.8 }
    );
  D('gold', standardMaterial({ color: 0xe8b04a, roughness: 0.24, metalness: 1, vertexColors: true }));
  if (textures.cast)
    D('goldSatin', pbrMaterial(textures.cast, { color: 0xd9a648, metalness: 1, roughness: 0.9 }), { scale: 4 });
  D(
    'bauble',
    standardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0.88, vertexColors: true, envMapIntensity: 1.25 })
  );
  if (textures.cast)
    D(
      'baubleSatin',
      pbrMaterial(textures.cast, { color: 0xffffff, metalness: 0.72, roughness: 0.95, normalScale: N(0.5) }),
      {
        scale: 3
      }
    );
  if (textures.ribbon)
    D('ribbon', pbrMaterial(textures.ribbon, { normalScale: N(0.7), side: THREE.DoubleSide }), {
      uv: 'keep',
      scale: 1
    });
  if (textures.paper)
    D(
      'paper',
      weathered(pbrMaterial(textures.paper, { normalScale: N(0.5) }), {
        grime: 0,
        streak: 0,
        lo: 0.72,
        hi: 1.02,
        snow: 0.9,
        vary: 0
      }),
      { uv: 'keep', scale: 1 }
    );
  D('cable', standardMaterial({ color: 0x12261b, roughness: 0.6, vertexColors: true }));
  D(
    'bulb',
    emitter(
      standardMaterial({ color: 0x5a3818, emissive: 0xffa244, roughness: 0.3, vertexColors: true }),
      'uTree',
      4.6,
      0.75,
      true
    ),
    { cast: false }
  );
  D(
    'starGlass',
    emitter(
      standardMaterial({
        color: 0x6a4c22,
        emissive: 0xffbf62,
        roughness: 0.25,
        vertexColors: true,
        side: THREE.DoubleSide
      }),
      'uTree',
      1.25,
      0.1
    ),
    { cast: false }
  );
}
export const DECOR_TEXTURE_JOBS = [
  ['Painting spruce needles', texNeedles],
  ['Growing bark', texBarks],
  ['Casting iron', texCast],
  ['Weaving ribbon', texRibbon],
  ['Printing gift wrap', texPaper]
];
