import * as THREE from 'three';
import { TAU, rng, vec3 } from '../core/geometry.js';
import { textures } from '../textures/masonry.js';
import { uniforms } from '../materials/building.js';
import { cameraFollowers } from '../core/runtime.js';
const { sin, cos } = Math;

/* ---------- Winter sky ---------- */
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
  moonTex: { value: null }
};
const SKY_FRAG = `varying vec3 d; uniform vec3 top,mid,hor,gnd,town,sunC,sunD; uniform float stars,moon,phase,cloud,day,uTime; uniform sampler2D uNoise,moonTex;
  vec3 h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float n2(vec2 p){ return texture2D(uNoise,p).r; }
  /* one magnitude class: at most one star per lattice cell, drawn as a small gaussian */
  vec3 starLayer(vec3 n, float sc, float dens, float size, float amp){ vec3 p = n*sc, c = floor(p), r = h3(c); if (r.x > dens) return vec3(0.0); vec3 s = c+.28+.44*h3(c+19.7); if (abs(length(s)-sc) > .3) return vec3(0.0); float e = length(n-normalize(s))*sc; vec3 q = h3(c+7.3); float tw = 1.0+.42*sin(uTime*(2.2+6.0*q.x)+q.y*40.0)*sin(uTime*(1.1+2.0*q.z)+q.x*17.0)*(1.4-clamp(n.y*1.4,0.0,1.0));
    vec3 col = mix(vec3(.62,.75,1.0), mix(vec3(1.0),vec3(1.0,.74,.48),smoothstep(.72,1.0,q.z)), smoothstep(.2,.6,q.z)); float g = exp(-e*e/(size*size)); return col*amp*(.1+.9*q.y*q.y*q.y)*max(tw,.1)*(g + .12*exp(-e/(size*2.2))); }
  /* two decks: combed high cirrus and a softer veil below it */
  vec2 cirrus(vec3 n){ vec2 p = n.xz/(n.y+.24); float t = uTime*.0011; vec2 w = vec2(n2(p*.07+t), n2(p*.07+.43-t))-.5, a = mat2(.8,.6,-.6,.8)*p+w*1.5; float b = n2(a*vec2(.045,.085)+t*2.0), s = n2(a*vec2(.10,.30)+w*.4+vec2(t*3.0,.2)), f = n2(a*vec2(.26,1.15)+w*.5+vec2(t*4.0,.6)), v = b*.5+s*.34+f*.16; float hi = smoothstep(.72-cloud*.46, .98-cloud*.42, v)*(.35+.95*f);
    vec2 q = mat2(.5,-.87,.87,.5)*p+w*1.1; float l = n2(q*vec2(.06,.075)-vec2(t*1.4,t))*.62+n2(q*vec2(.17,.22)-vec2(t*2.0,0.0))*.28+n2(q*.6+w)*.1; return vec2(hi, smoothstep(.74-cloud*.40, 1.04-cloud*.40, l)); }
  void main(){ vec3 n = normalize(d); float y = n.y; vec3 c = mix(hor, mid, smoothstep(-.01,.2,y)); c = mix(c, top, smoothstep(.12,.82,y)); float sd = max(dot(n,sunD),0.0), ang = acos(clamp(dot(n,sunD),-1.0,1.0));
    c += town*exp(-max(y,0.0)*9.0)*(.55+.45*sin(atan(n.x,n.z)*1.0+.7))*(1.0-day);
    c += sunC*(pow(sd,6.0)*.2*(1.0-smoothstep(0.0,.5,y))*day + pow(sd,60.0)*.35*day);
    vec2 cl = vec2(0.0); float fadeH = smoothstep(.015,.16,y);
    #ifndef ENV
      vec3 st = vec3(0.0); if (stars > 0.0 && y > 0.0) { vec3 mw = normalize(vec3(.42,.36,.83)); float b = dot(n,mw), band = exp(-b*b*15.0); vec3 e1 = normalize(cross(mw,vec3(0.0,1.0,0.0))), e2 = cross(mw,e1); vec2 q = vec2(dot(n,e1)+b*.55, dot(n,e2)-b*.4)*.62; float dust = smoothstep(.4,.72,n2(q*vec2(.7,1.5)+.2)*.65+n2(q*2.3)*.35); c += vec3(.085,.095,.16)*band*(.3+1.0*n2(q*vec2(.9,1.2)+.6))*(1.0-dust*.7*exp(-b*b*60.0))*stars*smoothstep(.05,.5,y);
        st = starLayer(n,40.0,.02,.026,3.6)+starLayer(n,96.0,.035,.05,1.9)+starLayer(n,200.0,.07+.08*band,.105,1.0)+starLayer(n,350.0,.13+.32*band,.2,.5); st *= stars*smoothstep(.0,.22,y); }
      cl = cirrus(vec3(n.x,max(y,.0),n.z))*fadeH;
      float dk = clamp(cl.x*.62+cl.y*.8,0.0,1.0); c += st*(1.0-dk)*(1.0-smoothstep(.12,.0,ang)*.8*moon);
      /* moon */
      float R = .0235; vec3 mu = normalize(cross(vec3(0.0,1.0,0.0),sunD)), mv = cross(sunD,mu); vec2 q = vec2(dot(n,mu),dot(n,mv))/R; float qq = dot(q,q); if (moon > 0.0 && qq < 1.12 && dot(n,sunD) > 0.0) { vec3 tx = texture2D(moonTex, vec2(-q.x,q.y)/2.04+.5).rgb; float z = sqrt(max(0.0,1.0-qq)); vec3 N = normalize(vec3(q,z)+vec3(-(tx.r-.5),(tx.g-.5),0.0)*.75); float ph = (1.0-phase)*3.14159; vec3 L = normalize(vec3(sin(ph),.16*sin(ph),cos(ph))); float lit = smoothstep(-.03,.2,dot(N,L))*pow(max(dot(N,L),0.0)+.02,.38), ed = smoothstep(1.03,.965,sqrt(qq)); vec3 mc = vec3(1.0,.965,.89)*pow(tx.b,1.15)*(lit*1.25+.02); c = mix(c, mc, ed*moon*(1.0-dk*.5)); }
      float lum = .35+.65*phase; c += sunC*moon*lum*(.34*exp(-ang*26.0)+.12*exp(-ang*6.5)+.03*exp(-ang*2.0)); c += sunC*moon*lum*(.035+.1*cl.x)*smoothstep(.03,.0,abs(ang-.384))*(ang < .384 ? 1.0 : .55);
      /* cirrus, silvered where it crosses the moon */
      float sil = .1+.8*pow(sd,5.0)+1.5*pow(sd,70.0); vec3 hc = mix(mix(hor,mid,.4)*1.15, vec3(1.0)*dot(hor,vec3(.36)), day*.0)+sunC*sil*(moon*lum*.5+day*.8), lc = mix(mid,hor,.35)*.8+sunC*sil*(moon*lum*.26+day*.6)+town*.14*(1.0-day); c = mix(c, hc*1.25, cl.x*(.46+.2*day)); c = mix(c, lc, cl.y*(.55+.1*day));
      c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/300.0;
    #else
      c += sunC*moon*(.5*exp(-ang*5.0));
    #endif
    #ifdef ENV
      c = mix(c, gnd, smoothstep(0.0,-.08,y));
    #else
      c = mix(c, hor+town*.4*(1.0-day), smoothstep(.004,-.02,y)); if (day > .5) c += sunC*pow(sd,2600.0)*6.0;
    #endif
    gl_FragColor = vec4(max(c,0.0),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export const skyMaterial = env =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    defines: env ? { ENV: 1 } : {},
    vertexShader:
      'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: SKY_FRAG
  });

/** dome to add to the scene; keep it centred on the camera. Its look is set by applySkyPreset(), or directly through skyUniforms (sunD = direction of the moon or sun). */
export function createWinterSky(radius = 600) {
  skyUniforms.moonTex.value = textures.moon.map;
  skyUniforms.uNoise = uniforms.uNoise;
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), skyMaterial(false));
  m.name = 'winterSky';
  m.renderOrder = -10;
  m.frustumCulled = false;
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
