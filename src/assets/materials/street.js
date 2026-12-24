import * as THREE from 'three';
import { textures } from '../textures/masonry.js';
import { texFan, texGranite, texMoon, texSetts, texTwigs } from '../textures/street.js';
import { GLINT_GLSL, materialLibrary, pbrMaterial, standardMaterial, uniforms, weathered } from './building.js';
import { emitter, foliageMat } from './nature.js';

/* ---------- Materials: wet paving, bark, lamps ---------- */

/** Stone paving with parallax-occlusion depth, snow packed into the joints, wheel-worn tracks, a wet film and black ice.
   Geometry supplies aRoad = (−1…1 across the carriageway, metres along it). */
function pavingMat(t, o = {}) {
  // depth of the joints, snow in the middle and at the edge, and whether wheels run here: numbers, so one program
  const lay = { value: new THREE.Vector4(o.depth ?? 0.034, o.base ?? 0.4, o.edge ?? 0.7, o.road ? 1 : 0) };
  const m = standardMaterial({
    map: t.map,
    normalMap: t.normalMap,
    roughnessMap: t.orm,
    aoMap: t.orm,
    roughness: 1,
    metalness: 0,
    normalScale: new THREE.Vector2(1.15, 1.15)
  });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSnow: uniforms.uSnow, uNoise: uniforms.uNoise, uWet: uniforms.uWet, uLay: lay });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\n attribute vec2 aRoad; varying vec2 vRoad; varying vec3 vWP, vWN;'
      )
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vRoad = aRoad; vWP = (modelMatrix*vec4(transformed,1.0)).xyz; vWN = mat3(modelMatrix)*objectNormal;'
      );
    const C = (c, map, uv) =>
      THREE.ShaderChunk[c].replaceAll(`texture2D( ${map}, ${uv} )`, `textureGrad( ${map}, gUv, gdx, gdy )`);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        'void main() {',
        `varying vec2 vRoad; varying vec3 vWP, vWN; uniform float uSnow, uWet; uniform vec4 uLay; uniform sampler2D uNoise; vec2 gUv, gdx, gdy; float gH, gSnow, gWet, gIce; ${GLINT_GLSL}
      void parallax(){ gUv = vMapUv; gdx = dFdx(gUv); gdy = dFdy(gUv); vec3 V = vWP-cameraPosition; float D = length(V); V /= D; float k = 1.0-smoothstep(7.0,20.0,D);
        if (k > .01) { vec3 N = normalize(vWN), a = dFdx(vWP), b = dFdy(vWP), bp = cross(b,N), ap = cross(N,a); float det = dot(a,bp); if (abs(det) > 1e-12) { vec3 gu = (bp*gdx.x+ap*gdy.x)/det, gv = (bp*gdx.y+ap*gdy.y)/det; float c = max(-dot(V,N), .16); vec3 lat = (V+N*dot(-V,N))/c; vec2 st = vec2(dot(lat,gu),dot(lat,gv))*uLay.x*k/14.0, u = gUv; float z = 1.0, h = textureGrad(roughnessMap,u,gdx,gdy).b, pz = z, ph = h;
          for (int i = 0; i < 14; i++) { if (h >= z) break; pz = z; ph = h; z -= 1.0/14.0; u += st; h = textureGrad(roughnessMap,u,gdx,gdy).b; } float f = clamp((pz-ph)/max((pz-ph)-(z-h),1e-4),0.0,1.0); gUv = z < 1.0 ? mix(u-st,u,f) : u; } }
        gH = textureGrad(roughnessMap,gUv,gdx,gdy).b; }
      void main() { parallax();`
      )
      .replace('#include <map_fragment>', C('map_fragment', 'map', 'vMapUv'))
      .replace('#include <aomap_fragment>', C('aomap_fragment', 'aoMap', 'vAoMapUv'))
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { float a = texture2D(uNoise,vWP.xz*.043).r, b = texture2D(uNoise,vWP.xz*.17+.3).g, c = texture2D(uNoise,vWP.xz*.63+.7).b, e = abs(vRoad.x), w = (e-.37)/.14, trk = uLay.w*exp(-w*w);
          float cov = uSnow*(uLay.y + uLay.z*smoothstep(.58,1.02,e) + (a-.5)*1.15 + (b-.5)*.55 - trk*.34); gSnow = smoothstep(-.05,.17, cov-gH*.84+(c-.5)*.28)*smoothstep(0.0,.1,uSnow);
          gWet = uWet*clamp(smoothstep(.3,.66,b*.55+a*.45)+trk*.45,0.0,1.0)*(1.0-gSnow); gIce = uWet*smoothstep(.55,.66, texture2D(uNoise,vWP.xz*.093+.91).r*.62+c*.2+(1.0-gH)*.24)*(1.0-gSnow*.75);
          diffuseColor.rgb *= mix(.86,1.12,texture2D(uNoise,vWP.xz*.09+.5).b); diffuseColor.rgb *= mix(1.0,.5,gWet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2,.245,.31), gIce*.42); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.82,.865,.94),vec3(.6,.65,.73),smoothstep(.45,.8,b)*.55), gSnow); }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        C('roughnessmap_fragment', 'roughnessMap', 'vRoughnessMapUv') +
          '\n { float b = texture2D(uNoise,vWP.xz*.17+.3).g, c = texture2D(uNoise,vWP.xz*1.7).g; roughnessFactor = mix(roughnessFactor, .13+.22*c, gWet); roughnessFactor = mix(roughnessFactor, .05+.1*c, gIce); roughnessFactor = mix(roughnessFactor, mix(.88,.36,smoothstep(.5,.78,b)), gSnow); }'
      )
      .replace(
        '#include <normal_fragment_maps>',
        C('normal_fragment_maps', 'normalMap', 'vNormalMapUv') +
          '\n normal = normalize(mix(normal, nonPerturbedNormal, clamp(gSnow*.7+gIce*.8,0.0,.94)));'
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += glint(vWP, 1.2*gSnow+.5*gIce);'
      );
  };
  m.customProgramCacheKey = () => 'paving';
  return m;
}

export function makeStreetMaterials() {
  const D = (k, mat, o = {}) => {
      mat.name = k;
      materialLibrary[k] = { mat, ...o };
    },
    N = s => new THREE.Vector2(s, s);
  if (textures.twigs)
    D('twigs', foliageMat(textures.twigs, { mode: 'baked', frost: true, snow: 1.15, cut: 0.2, mip: 0.06 }), {
      uv: 'keep'
    });
  if (textures.barkBirch)
    D(
      'barkBirch',
      weathered(pbrMaterial(textures.barkBirch, { normalScale: N(1) }), {
        grime: 0.14,
        streak: 0.1,
        lo: 0.5,
        hi: 0.85,
        snow: 0.95
      }),
      { uv: 'keep' }
    );
  if (textures.barkOak)
    D(
      'barkOak',
      weathered(pbrMaterial(textures.barkOak, { normalScale: N(1.3) }), {
        grime: 0.25,
        streak: 0.2,
        lo: 0.42,
        hi: 0.8,
        snow: 0.95
      }),
      { uv: 'keep' }
    );
  if (textures.fan) D('fan', pavingMat(textures.fan, { road: true, base: 0.4, edge: 0.62 }));
  if (textures.fan) D('fanPlaza', pavingMat(textures.fan, { base: 0.26, edge: 0.6 }));
  if (textures.setts) D('setts', pavingMat(textures.setts, { base: 0.44, edge: 0.55, depth: 0.026 }));
  if (textures.granite)
    D(
      'granite',
      weathered(pbrMaterial(textures.granite, { normalScale: N(1.1) }), {
        grime: 0.3,
        streak: 0.3,
        lo: 0.62,
        hi: 0.95
      }),
      { scale: 1.25 }
    );
  D(
    'filament',
    emitter(
      standardMaterial({ color: 0x402000, emissive: 0xffb04e, roughness: 0.4, vertexColors: true }),
      'uLamp',
      16,
      0.06
    ),
    { cast: false }
  );
  D(
    'lampGlass',
    emitter(
      standardMaterial({
        color: 0xfff0d8,
        emissive: 0xffa64a,
        roughness: 0.12,
        transparent: true,
        opacity: 0.2,
        vertexColors: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        envMapIntensity: 1.5
      }),
      'uLamp',
      0.42,
      0.05
    ),
    { cast: false, receive: false, order: 4, noAO: true }
  );
  D(
    'halo',
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uLamp: uniforms.uLamp, uHaze: uniforms.uHaze },
      vertexShader: `varying vec2 q; void main(){ q = position.xy*2.0; vec4 c = vec4(0.0,0.0,0.0,1.0); float s = 1.0;\n #ifdef USE_INSTANCING\n c = instanceMatrix*c; s = length(instanceMatrix[0].xyz);\n #endif\n c = modelViewMatrix*c; c.xyz += normalize(-c.xyz)*.4; c.xy += position.xy*s; gl_Position = projectionMatrix*c; }`,
      fragmentShader: `varying vec2 q; uniform float uLamp,uHaze; void main(){ float r = length(q); if (r > 1.0) discard; float f = (1.0-r)*(1.0-r), a = f*(.04 + .11*exp(-r*5.0) + .2*exp(-r*22.0)); a += (fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)*.004*f; gl_FragColor = vec4(mix(vec3(1.0,.52,.2),vec3(1.0,.8,.5),exp(-r*9.0))*a*uLamp*uHaze, 1.0);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }`
    }),
    { cast: false, receive: false, order: 9, noAO: true }
  );
}
export const STREET_TEXTURE_JOBS = [
  ['Frosting twigs', texTwigs],
  ['Laying fan setts', texFan],
  ['Laying staggered setts', texSetts],
  ['Quarrying granite', texGranite],
  ['Cratering the moon', texMoon]
];
