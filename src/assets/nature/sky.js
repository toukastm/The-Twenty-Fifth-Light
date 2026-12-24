import * as THREE from 'three';
import { TAU, clamp, lerp, rng, vec3 } from '../core/geometry.js';
import { textures } from '../textures/masonry.js';
import { uniforms } from '../materials/building.js';
import { cameraFollowers } from '../core/runtime.js';
const { sin, cos, log, max, min, pow, PI, sqrt } = Math;

/* ---------- Winter sky ----------
   A dome that paints everything soft (the gradient, the Milky Way, moonlit cloud, the moon) and, riding on it, two small
   meshes for everything sharp: the stars, each a few pixels of its own, and the curtains of the northern lights. */
export const skyUniforms = {
  top: { value: new THREE.Color('#050822') },
  mid: { value: new THREE.Color('#101a46') },
  hor: { value: new THREE.Color('#3d4470') },
  gnd: { value: new THREE.Color('#141d33') },
  town: { value: new THREE.Color('#6b4a3a') },
  sunC: { value: new THREE.Color('#a9c3f5') },
  sunD: { value: vec3(-0.5, 0.55, 0.6).normalize() },
  stars: { value: 1 },
  moon: { value: 1 },
  phase: { value: 0.62 },
  cloud: { value: 0.45 },
  day: { value: 0 },
  uTime: uniforms.uTime,
  uNoise: uniforms.uNoise,
  moonTex: { value: null },
  /** the mist on the horizon; follows scene.fog, so the ground and the sky end in the same colour */
  fogC: { value: new THREE.Color('#2a3763') },
  /** 0 … 1, how brightly the northern lights burn */
  aurora: { value: 0 },
  /** the sky's own clock. It runs with uTime times `flow`, so a story that stops the snow can stop the clouds as well */
  drift: { value: 0 },
  flow: { value: 1 }
};

/** the sky without stars, clouds or moon, as a function of direction. Mountains fade into exactly this */
export const SKY_BASE_GLSL = `
  uniform vec3 top,mid,hor,town,sunC,sunD,fogC; uniform float moon,phase,day;
  vec3 skyBase(vec3 n){ float y = max(n.y,0.0), ang = acos(clamp(dot(n,sunD),-1.0,1.0)), lum = .35+.65*phase;
    vec3 c = mix(fogC, hor, smoothstep(0.0,.07,y)*.55); c = mix(c, mid, smoothstep(.03,.3,y)); c = mix(c, top, smoothstep(.16,.86,y));
    c += town*exp(-y*9.0)*(.55+.45*sin(atan(n.x,n.z)+.7))*(1.0-day);
    c = mix(c, vec3(.78,.95,1.5)*dot(c,vec3(.3,.5,.2)), .22);
    return c + sunC*moon*lum*(.1*exp(-ang*6.0)+.05*exp(-ang*2.1)); }`;

/** cloud cover along a direction: x = combed high cirrus, y = the softer veil under it */
const CLOUD_GLSL = `
  float n2(vec2 p){ return texture2D(uNoise,p).r; }
  vec2 cirrus(vec3 n){ vec2 p = n.xz/(n.y+.24); float t = drift*.0011; vec2 w = vec2(n2(p*.07+t), n2(p*.07+.43-t))-.5, a = mat2(.8,.6,-.6,.8)*p+w*1.5;
    float b = n2(a*vec2(.045,.085)+t*2.0), s = n2(a*vec2(.10,.30)+w*.4+vec2(t*3.0,.2)), f = n2(a*vec2(.26,1.15)+w*.5+vec2(t*4.0,.6)), v = b*.5+s*.34+f*.16; float hi = smoothstep(.72-cloud*.46, .98-cloud*.42, v)*(.35+.95*f);
    vec2 q = mat2(.5,-.87,.87,.5)*p+w*1.1; float l = n2(q*vec2(.06,.075)-vec2(t*1.4,t))*.62+n2(q*vec2(.17,.22)-vec2(t*2.0,0.0))*.28+n2(q*.6+w)*.1; return vec2(hi, smoothstep(.74-cloud*.40, 1.04-cloud*.40, l))*smoothstep(.015,.16,n.y); }`;

/* the plane of the Milky Way over a town at 50° north, one minute before Christmas */
const LAT = 0.873,
  SIDEREAL = 6.17; // hours
/** right ascension (hours) and declination (degrees) → direction in the town's sky; -z is north */
const overhead = (ra, dec) => {
  const H = ((SIDEREAL - ra) * PI) / 12,
    d = (dec * PI) / 180;
  return vec3(
    -cos(d) * sin(H),
    sin(LAT) * sin(d) + cos(LAT) * cos(d) * cos(H),
    -(cos(LAT) * sin(d) - sin(LAT) * cos(d) * cos(H))
  );
};
const GALAXY = overhead(12.857, 27.13).normalize();
const v3 = v => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
const GALAXY_X = vec3(0, 1, 0).cross(GALAXY).normalize(),
  GALAXY_Y = GALAXY.clone().cross(GALAXY_X);

const DOME_FRAG = `varying vec3 d; uniform float stars,cloud,aurora,drift; uniform sampler2D uNoise,moonTex; ${SKY_BASE_GLSL} ${CLOUD_GLSL}
  /* the river of stars: a broad glow, knots of brighter cloud in it and dark lanes of dust down the middle */
  vec3 milkyWay(vec3 n){ float b = dot(n,${v3(GALAXY)}); if (abs(b) > .55) return vec3(0.0); float l = atan(dot(n,${v3(GALAXY_Y)}),dot(n,${v3(GALAXY_X)}));
    vec2 q = vec2(l,b); float w = n2(q*vec2(.5,.9)+.31)-.5, bb = b+w*.16, wide = exp(-bb*bb*26.0), core = exp(-bb*bb*120.0);
    float knots = n2(q*vec2(.62,1.3)+vec2(.1,.6))*.6+n2(q*vec2(1.9,3.1)+.2)*.3+n2(q*vec2(5.3,7.9))*.14, dust = smoothstep(.42,.74,n2(q*vec2(.8,2.3)+vec2(.7,.2))*.62+n2(q*vec2(2.6,5.2)+.5)*.4);
    float g = (wide*.42+core*.75)*(.25+1.15*smoothstep(.28,.85,knots))*(1.0-dust*.72*exp(-bb*bb*150.0));
    return mix(vec3(.10,.122,.205), vec3(.20,.172,.20), core*(.35+.65*knots))*g; }
  void main(){ vec3 n = normalize(d); float y = n.y, sd = max(dot(n,sunD),0.0), ang = acos(clamp(dot(n,sunD),-1.0,1.0)), lum = .35+.65*phase; vec3 c = skyBase(n);
    c += sunC*(pow(sd,6.0)*.2*(1.0-smoothstep(0.0,.5,y))*day + pow(sd,60.0)*.35*day);
    if (y > -.02) {
      c += milkyWay(n)*stars*smoothstep(.04,.42,y)*(1.0-.75*exp(-ang*3.2)*moon);
      /* the diffuse part of the northern lights: the sky itself takes the colour */
      if (aurora > .002) { float north = smoothstep(.55,-.75,n.z), arc = exp(-pow((y-.30-.05*sin(n.x*3.0+drift*.02))/.21,2.0)); c += (vec3(.01,.056,.04)*arc+vec3(.02,.011,.042)*exp(-pow((y-.58)/.26,2.0)))*north*aurora*(.65+.5*n2(vec2(n.x*.22+drift*.002,y*.2))); }
      vec2 cl = cirrus(vec3(n.x,max(y,.0),n.z)); float dk = clamp(cl.x*.62+cl.y*.8,0.0,1.0);
      float R = .0235; vec3 mu = normalize(cross(vec3(0.0,1.0,0.0),sunD)), mv = cross(sunD,mu); vec2 q = vec2(dot(n,mu),dot(n,mv))/R; float qq = dot(q,q);
      if (moon > 0.0 && qq < 1.12 && dot(n,sunD) > 0.0) { vec3 tx = texture2D(moonTex, vec2(-q.x,q.y)/2.04+.5).rgb; float z = sqrt(max(0.0,1.0-qq)); vec3 N = normalize(vec3(q,z)+vec3(-(tx.r-.5),(tx.g-.5),0.0)*.75); float ph = (1.0-phase)*3.14159; vec3 L = normalize(vec3(sin(ph),.16*sin(ph),cos(ph))); float lit = smoothstep(-.03,.2,dot(N,L))*pow(max(dot(N,L),0.0)+.02,.38), ed = smoothstep(1.03,.965,sqrt(qq)); c = mix(c, vec3(1.0,.965,.89)*pow(tx.b,1.15)*(lit*1.25+.02), ed*moon*(1.0-dk*.5)); }
      c += sunC*moon*lum*(.3*exp(-ang*26.0)+.05*exp(-ang*6.5));
      /* cloud: dark against the stars, silver where it passes before the moon */
      float sil = .1+.8*pow(sd,5.0)+1.5*pow(sd,70.0); vec3 hc = mix(hor,mid,.4)*1.15+sunC*sil*(moon*lum*.5+day*.8), lc = mix(mid,hor,.35)*.8+sunC*sil*(moon*lum*.26+day*.6)+town*.14*(1.0-day);
      c = mix(c, hc*1.25, cl.x*(.46+.2*day)); c = mix(c, lc, cl.y*(.55+.1*day));
      if (day > .5) c += sunC*pow(sd,2600.0)*6.0;
    }
    gl_FragColor = vec4(max(c,0.0),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    /* a night gradient has only a few steps of grey in it: a whisper of noise keeps them from showing as bands */
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy,vec2(39.346,11.135)))*24634.6345)-1.0)/255.0;
  }`;

/* the plain gradient the reflections are baked from */
const ENV_FRAG = `varying vec3 d; uniform vec3 top,mid,hor,gnd,town,sunC,sunD; uniform float moon,day;
  void main(){ vec3 n = normalize(d); float y = n.y; vec3 c = mix(hor, mid, smoothstep(-.01,.2,y)); c = mix(c, top, smoothstep(.12,.82,y)); float sd = max(dot(n,sunD),0.0), ang = acos(clamp(dot(n,sunD),-1.0,1.0));
    c += town*exp(-max(y,0.0)*9.0)*(.55+.45*sin(atan(n.x,n.z)*1.0+.7))*(1.0-day);
    c += sunC*(pow(sd,6.0)*.2*(1.0-smoothstep(0.0,.5,y))*day + pow(sd,60.0)*.35*day);
    c += sunC*moon*(.5*exp(-ang*5.0)); c = mix(c, gnd, smoothstep(0.0,-.08,y));
    gl_FragColor = vec4(max(c,0.0),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/* the dome lies at the far plane whatever its radius, and is drawn after the solid things, so nothing hidden is painted */
const AT_INFINITY = 'gl_Position.z = gl_Position.w*.999999;';
export const skyMaterial = env =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); ${env ? '' : AT_INFINITY} }`,
    fragmentShader: env ? ENV_FRAG : DOME_FRAG
  });

/* ---------- stars ----------
   The bright ones are the real ones, where they stand over the town on Christmas Eve at 23:59: name, hours, degrees,
   magnitude, warmth (0 blue … 1 orange). Orion is over the south gate; the Plough climbs behind the minster. */
const BRIGHT =
  `Sirius 6.75 -16.7 -1.4 .1|Arcturus 14.26 19.2 0 .8|Vega 18.62 38.8 0 .15|Capella 5.28 46 .1 .5|Rigel 5.24 -8.2 .1 .05|Procyon 7.65 5.2 .3 .35|Betelgeuse 5.92 7.4 .5 1|Aldebaran 4.6 16.5 .9 .9|Pollux 7.76 28 1.1 .7|Castor 7.58 31.9 1.6 .15|Regulus 10.14 12 1.4 .1|Deneb 20.69 45.3 1.3 .2|Bellatrix 5.42 6.3 1.6 .05|Elnath 5.44 28.6 1.7 .1|Alnilam 5.6 -1.2 1.7 0|Alnitak 5.68 -1.9 1.8 0|Mintaka 5.53 -.3 2.2 0|Saiph 5.8 -9.7 2.1 .05|Meissa 5.59 9.9 3.4 0|Sword 5.59 -5.4 2.8 .1|Dubhe 11.06 61.75 1.8 .7|Merak 11.03 56.4 2.4 .1|Phecda 11.9 53.7 2.4 .1|Megrez 12.26 57 3.3 .15|Alioth 12.9 56 1.8 .1|Mizar 13.4 54.9 2.2 .1|Alkaid 13.79 49.3 1.9 .05|Polaris 2.53 89.3 2 .4|Kochab 14.85 74.2 2.1 .8|Pherkad 15.35 71.8 3 .15|Yildun 17.54 86.6 4.3 .1|EpsUMi 16.77 82 4.2 .5|Schedar .68 56.5 2.2 .7|Caph .15 59.1 2.3 .3|GamCas .95 60.7 2.5 0|Ruchbah 1.43 60.2 2.7 .2|Segin 1.91 63.7 3.4 .05|Mirfak 3.41 49.9 1.8 .4|Algol 3.14 41 2.1 .1|Alpheratz .14 29.1 2.1 .05|Mirach 1.16 35.6 2.1 .9|Almach 2.06 42.3 2.2 .7|Hamal 2.12 23.5 2 .7|Alcyone 3.79 24.1 2.9 0|Atlas 3.82 24.05 3.6 0|Electra 3.75 24.1 3.7 0|Maia 3.76 24.4 3.9 0|Merope 3.77 23.95 4.1 0|Taygeta 3.75 24.5 4.3 0|Menkalinan 6 44.9 1.9 .2|Alhena 6.63 16.4 1.9 .15|Denebola 11.82 14.6 2.1 .15|Algieba 10.33 19.8 2.1 .7|Adhara 6.98 -29 1.5 0|Mirzam 6.38 -18 2 0|Wezen 7.14 -26.4 1.8 .4`
    .split('|')
    .map(l => l.split(' ').slice(1).map(Number));
const CHILL = [
  [0.62, 0.75, 1],
  [0.86, 0.92, 1],
  [1, 0.97, 0.9],
  [1, 0.8, 0.56]
];
function starField(count) {
  const p = [],
    c = [],
    b = [],
    r = rng(2359),
    add = (v, mag, warm) => {
      if (v.y < 0.02) return;
      const i = min(2, warm * 3) | 0,
        f = min(1, warm * 3 - i);
      p.push(v.x * 100, v.y * 100, v.z * 100);
      for (let k = 0; k < 3; k++) c.push(lerp(CHILL[i][k], CHILL[i + 1][k], f));
      b.push(pow(10, -0.4 * (mag - 2.6)), r());
    };
  for (const [ra, dec, mag, warm] of BRIGHT) add(overhead(ra, dec), mag, warm);
  /* the rest by the law of large numbers: about two and a half times as many for every step fainter */
  for (let i = 0; i < count;) {
    const y = r(0.02, 1),
      a = r(TAU),
      q = sqrt(1 - y * y),
      v = vec3(sin(a) * q, y, cos(a) * q),
      g = v.dot(GALAXY),
      band = Math.exp(-g * g * 16);
    if (r() > 0.34 + 0.66 * band) continue;
    i++;
    add(v, max(2.6, 6.4 + log(max(1e-6, r())) / log(2.55)) - 0.12 * band, clamp(0.34 + 0.4 * (r() + r() + r() - 1.5)));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('flux', new THREE.Float32BufferAttribute(b, 2));
  const px = { value: 1 },
    size = new THREE.Vector2();
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...skyUniforms, px },
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      /* a faint star is a dim dot, never a small one: under two pixels it would blink as the camera turns */
      vertexShader: `attribute vec3 color; attribute vec2 flux; varying vec3 vC; varying float vR,vK; uniform float stars,cloud,drift,px,moon; uniform vec3 sunD; uniform sampler2D uNoise; ${CLOUD_GLSL}
        void main(){ vec3 n = normalize(position); vec2 cl = cirrus(n); float air = exp(-.16/(n.y+.05)), ph = flux.y*6.2832;
          float tw = 1.0+(.12+.3*(1.0-n.y))*sin(drift*(1.6+4.0*flux.y)+ph)*sin(drift*(.9+2.3*fract(flux.y*7.0))+ph*3.0);
          float f = flux.x*air*stars*tw*(1.0-clamp(cl.x*.7+cl.y*.85,0.0,1.0))*(1.0-.8*smoothstep(.34,.02,acos(clamp(dot(n,sunD),-1.0,1.0)))*moon);
          vK = clamp(log2(1.0+f*1.7),0.0,2.6); vR = (1.6+vK*1.9)*px; vC = color*min(f*3.1,1.6)*step(.012,f);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); ${AT_INFINITY} gl_PointSize = vR*2.0; }`,
      fragmentShader: `varying vec3 vC; varying float vR,vK; uniform float px; void main(){ vec2 q = (gl_PointCoord-.5)*2.0*vR/px; float e = dot(q,q), edge = 1.0-smoothstep(.6,1.0,sqrt(e)*px/vR);
        float a = exp(-e*1.15) + .085*vK*exp(-sqrt(e)*1.05)*edge + .05*vK*max(0.0,vK-1.0)*(exp(-abs(q.x)*3.2-abs(q.y)*.62)+exp(-abs(q.y)*3.2-abs(q.x)*.62))*edge;
        gl_FragColor = vec4(vC*a,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }`
    })
  );
  m.name = 'stars';
  m.frustumCulled = false;
  m.renderOrder = -9;
  m.userData.noAO = true;
  m.onBeforeRender = renderer => {
    const t = renderer.getRenderTarget();
    px.value = max(0.75, (t ? t.height : renderer.getDrawingBufferSize(size).y) / 1000);
  };
  return m;
}

/* ---------- the northern lights ----------
   Real curtains: ribbons of light hung in space along a wandering line, high in the north. Where a fold turns edge-on you
   look through more of it and it burns brighter, which is the whole look of the thing and costs a few hundred triangles. */
function auroraCurtains() {
  const p = [],
    k = [],
    ix = [],
    N = 190,
    V = 7;
  /* [distance north, half length, height of the curtain, phase, how bright, from which level it appears] */
  for (const [z, half, tall, ph, gain, from] of [
    [1.75, 4.6, 1.15, 0.4, 1, 0],
    [2.75, 6.2, 1.3, 2.7, 0.62, 0.12],
    [0.72, 3.4, 1.35, 5.1, 0.72, 0.45],
    [3.9, 7.5, 1.4, 8.2, 0.4, 0.3]
  ]) {
    const o = p.length / 3;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= V; j++) {
        p.push((i / N) * 2 - 1, j / V, z);
        k.push(half, tall, ph, gain + 10 * Math.round(from * 100));
        if (i < N && j < V) {
          const a = o + i * (V + 1) + j,
            b = a + V + 1;
          ix.push(a, b, b + 1, a, b + 1, a + 1);
        }
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(k, 4));
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 kind; varying vec2 vU; varying vec3 vN,vK; uniform float drift,aurora;
        vec2 path(float s, float z, float ph){ float x = s*kind.x, t = drift*.011;
          return vec2(x+.22*sin(x*2.6+ph+t*3.1)+.09*sin(x*6.1-t*5.0+ph), -z+.5*sin(x*.62+ph+t)+.24*sin(x*1.55-ph*1.7-t*1.9)+.11*sin(x*4.3+ph+t*3.7)+.045*sin(x*9.7+t*6.0)); }
        void main(){ float gain = mod(kind.w,10.0), from = floor(kind.w/10.0)*.01; vec2 a = path(position.x,position.z,kind.z), b = path(position.x+.004,position.z,kind.z), e = normalize(b-a);
          float h = .62+position.y*kind.y; vec3 w = vec3(a.x+.12*position.y,h,a.y+.2*position.y);
          vU = vec2(position.x*kind.x+kind.z,position.y); vN = normalize(w);
          float facing = abs(dot(normalize(vec3(-e.y,0.0,e.x)),vN));
          vK = vec3(gain*smoothstep(from,from+.35,aurora+.001)*min(1.9,.66/(facing+.24))*smoothstep(0.0,.3,facing)*smoothstep(1.0,.5,abs(position.x)), position.x, facing);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(vN*100.0,1.0); ${AT_INFINITY} }`,
      fragmentShader: `varying vec2 vU; varying vec3 vN,vK; uniform float drift,aurora,cloud; uniform sampler2D uNoise; ${CLOUD_GLSL}
        void main(){ float t = drift*.004, v = vU.y, broad = n2(vec2(vU.x*.075+t*.7,.13+t*.3)), rays = n2(vec2(vU.x*.36-t*1.7,.37+v*.012))*.6+n2(vec2(vU.x*1.35+t*2.6,.71+v*.02))*.4;
          rays = mix(.62, smoothstep(.22,.86,rays)*1.5, .8); float reach = .16+.34*rays+.2*broad;
          float body = smoothstep(0.0,.045,v)*exp(-max(0.0,v-.035)/reach)*(1.0-smoothstep(.72,1.0,v)), a = body*rays*smoothstep(.2,.72,broad)*vK.x*aurora;
          vec3 c = mix(vec3(.13,.66,.36), vec3(.13,.42,.5), smoothstep(.08,.42,v)); c = mix(c, vec3(.33,.19,.55), smoothstep(.26,.8,v)*.85); c += vec3(.35,.05,.2)*exp(-v*26.0)*.35*smoothstep(.5,1.0,aurora);
          vec2 cl = cirrus(vN); a *= smoothstep(.03,.2,vN.y)*(1.0-clamp(cl.x*.5+cl.y*.7,0.0,1.0));
          gl_FragColor = vec4(c*a*.3,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
  );
  m.name = 'aurora';
  m.frustumCulled = false;
  m.renderOrder = -8;
  m.userData.noAO = true;
  return m;
}

/** dome to add to the scene; keep it centred on the camera. Its look is set by applySkyPreset(), or directly through
    skyUniforms (sunD = direction of the moon or sun, aurora = 0 … 1). Every dome shares those uniforms. */
export function createWinterSky(radius = 600) {
  skyUniforms.moonTex.value = textures.moon.map;
  skyUniforms.uNoise = uniforms.uNoise;
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), skyMaterial(false));
  m.name = 'winterSky';
  m.renderOrder = 100;
  m.frustumCulled = false;
  const stars = starField(6400),
    lights = auroraCurtains();
  m.add(stars, lights);
  let last = uniforms.uTime.value;
  m.onBeforeRender = (_, scene) => {
    const now = uniforms.uTime.value;
    skyUniforms.drift.value += clamp(now - last, 0, 0.25) * skyUniforms.flow.value;
    last = now;
    if (scene.fog) skyUniforms.fogC.value.copy(scene.fog.color);
    stars.visible = skyUniforms.stars.value > 0.01;
    lights.visible = skyUniforms.aurora.value > 0.004;
  };
  m.userData = { type: 'sky', noAO: true, follow: camera => m.position.copy(camera.position) };
  cameraFollowers.add(m);
  return m;
}

/** small reflection set for glossy ornaments: the live sky plus warm bokeh lights and dark facades */
export function ornamentEnvScene() {
  const s = new THREE.Group(),
    r = rng(77);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMaterial(true)));
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 8.2, 3) }),
    win = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.7, 1.1), side: THREE.DoubleSide }),
    dark = new THREE.MeshBasicMaterial({ color: 0x0b0f1c, side: THREE.DoubleSide });
  for (let i = 0; i < 90; i++) {
    const a = r(TAU),
      y = r(-0.5, 0.75),
      m = new THREE.Mesh(new THREE.SphereGeometry(r(0.16, 0.42), 8, 6), warm);
    m.position.set(sin(a) * 17, y * 17, cos(a) * 17);
    s.add(m);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9 + 0.2,
      h = r(7, 13),
      b = new THREE.Mesh(new THREE.PlaneGeometry(9, h), dark);
    b.position.set(sin(a) * 34, h / 2 - 3, cos(a) * 34);
    b.lookAt(0, h / 2 - 3, 0);
    s.add(b);
    for (let j = 0; j < 5; j++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.7), win);
      w.position
        .copy(b.position)
        .multiplyScalar(0.985)
        .add(vec3(r(-3, 3), r(-h * 0.3, h * 0.3), r(-3, 3)));
      w.lookAt(0, w.position.y, 0);
      s.add(w);
    }
  }
  return s;
}
