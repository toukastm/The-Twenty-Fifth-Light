import * as THREE from 'three';

/* ---------- the film: one tone curve and one night grade for every path a frame can take ----------
   The post pipeline applies it once, at the end. On machines that draw straight to the canvas each material applies the
   same function through three.js's custom tone mapping slot, so the town keeps its colours on every tier. */
export const FILM_GLSL = /* glsl */ `
vec3 filmCurve(vec3 v){ return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); }
/* scene-linear colour × exposure → display-linear colour */
vec3 film(vec3 c){
  c = max(c, vec3(0.0))/.6;
  vec3 v = mat3(.59719,.07600,.02840, .35458,.90834,.13383, .04823,.01566,.83777)*c;
  vec3 aces = clamp(mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602)*filmCurve(v), 0.0, 1.0);
  /* the curve bleaches lamplight to white: give part of the original hue back so amber stays amber. Blue needs no help */
  float peak = max(c.r, max(c.g, c.b))+1e-5, top = max(aces.r, max(aces.g, aces.b)), fire = clamp((c.r-c.b)/peak*1.5, 0.0, 1.0);
  vec3 g = sqrt(mix(aces, mix(c/peak, vec3(1.0), top*top*.5)*top, fire*.42));
  /* night grade, in a perceptual space: blue-violet in the shadows, honey where the light is already warm */
  float l = dot(g, vec3(.2126,.7152,.0722)), shade = (1.0-smoothstep(.0,.62,l))*smoothstep(-.05,.12,l);
  float warm = clamp((g.r-g.b)*2.4, 0.0, 1.0)*smoothstep(.3,.85,l);
  /* what is blue already (sky, far hills) is left alone, or it turns to ink */
  g += shade*vec3(-.004,-.012,.026)*(1.0-clamp((g.b-g.r)*3.0, 0.0, 1.0));
  g *= mix(vec3(1.0), vec3(1.025,1.0,.9), warm);
  g = mix(vec3(dot(g, vec3(.2126,.7152,.0722))), g, mix(.9, 1.06, clamp(1.0-(g.b-g.r)*2.0, 0.0, 1.0)));
  return clamp(g*g, 0.0, 1.0);
}`;

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  FILM_GLSL + '\nvec3 CustomToneMapping( vec3 color ) { return film( color*toneMappingExposure ); }'
);

/* ---------- effects that write finished display colours ----------
   Most of the particle, trail and glow shaders were written for the canvas: they put sRGB numbers straight into the
   frame. When the frame is a scene-linear buffer instead (three.js then leaves TONE_MAPPING undefined) those numbers have
   to be turned back into light. Every transparent ShaderMaterial that does not run the colour-space chunk itself is
   treated so, here, once: authors of new effects need not know. (Transparent, because three.js bakes its reflection maps
   with opaque ShaderMaterials of its own.) Alpha is bent as well: faint veils were tuned by eye in sRGB, and where light
   is added it is the product of colour and alpha that was meant, so there the whole curve applies. */
const TO_LIGHT = /* glsl */ `
#ifndef TONE_MAPPING
  { vec3 k = max(gl_FragColor.rgb, vec3(0.0)); gl_FragColor = vec4(k*k*(.34*k+.6)*(1.0+.4*max(k.r,max(k.g,k.b))), pow(clamp(gl_FragColor.a,0.0,1.0), VEIL)); }
#endif
}`;
/* One broken pixel (a zero-length normal at the rim of some triangle) is a black dot on a canvas, but bloom would make it
   a black square: nothing unreal may enter the buffer. */
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace(
  /gl_FragColor = vec4\( outgoingLight, diffuseColor\.a \);/,
  `if ( ! ( dot( outgoingLight, vec3( 1.0 ) ) < 200.0 ) ) outgoingLight = vec3( 0.0 );
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`
);
const forDisplay = m =>
  m.transparent && !m.isRawShaderMaterial && !/colorspace_fragment|TONE_MAPPING/.test(m.fragmentShader);
THREE.ShaderMaterial.prototype.onBeforeCompile = function (shader) {
  if (!forDisplay(this)) return;
  const f = shader.fragmentShader,
    veil = this.blending === THREE.AdditiveBlending ? '2.1' : '1.45';
  shader.fragmentShader = f.slice(0, f.lastIndexOf('}')) + TO_LIGHT.replace('VEIL', veil);
};
/* two materials may share a source and differ only in blending */
THREE.ShaderMaterial.prototype.customProgramCacheKey = function () {
  return forDisplay(this) ? 'display' + this.blending : this.onBeforeCompile.toString();
};
