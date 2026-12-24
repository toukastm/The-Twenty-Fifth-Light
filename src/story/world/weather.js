import * as THREE from 'three';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL, mulberry32 } from '../../core/kit.js';
import { perf } from '../../engine/renderer.js';
import { SOFT_MAT } from '../../fx/particles.js';
import { AIR_GLSL, OUT_GLSL, W } from './air.js';

/* ---------- what you fly through: low cloud, ice in the air, and now and then the wind itself ----------
   All of it stands still in the world and only the sleigh moves, which is what makes it a speed. The card does the work:
   nothing here is touched from one frame to the next but a few uniforms. */
const THIN = [1, 0.6, 0.3]; // how much is drawn, by perf.tier
const U = {
  ...W,
  uScale: SOFT_MAT.uniforms.uScale,
  uAt: { value: new THREE.Vector3() }, // the sleigh
  uRush: { value: 0 }, // 0 … 1, how much of the wind can be seen
  uCalm: { value: 1 }
};
let clouds, ice, wind;

function buildClouds(scene, { W: width, HW, ground }) {
  const r = mulberry32(77),
    n = Math.round(Math.min(150, 54 + width * 0.05)),
    at = new Float32Array(n * 4),
    size = new Float32Array(n * 3),
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  for (let i = 0; i < n; i++) {
    const low = r() < 0.7,
      s = r() < 0.5 ? -1 : 1,
      x = (r() - 0.5) * (width + 900),
      over = Math.abs(x) > width / 2 + 60;
    if (low) {
      /* banks over the water and along the feet of the hills, never in front of a window */
      const z = over ? (r() - 0.5) * HW * 3 : s * (HW + 75 + r() * r() * 420),
        w = 110 + r() * 230;
      at.set([x, Math.max(ground(x, z), 0) + 9 + r() * 16, z, r()], i * 4);
      size.set([w, w * (0.13 + 0.1 * r()), 0.45 + 0.35 * r()], i * 3);
    } else {
      const w = 34 + r() * 60;
      at.set([x, 38 + r() * 50, s * (18 + r() * (HW + 120)), r()], i * 4);
      size.set([w, w * (0.2 + 0.1 * r()), 0.3 + 0.26 * r()], i * 3);
    }
  }
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
  g.setAttribute('size', new THREE.InstancedBufferAttribute(size, 3));
  g.instanceCount = n;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 at; attribute vec3 size; uniform float uTime,uHigh; uniform sampler2D tLight; uniform vec4 uMap; varying vec2 vU; varying vec4 vK; varying vec3 vP; varying float vWarm;
        void main(){ vec3 c = at.xyz+vec3(mod(uTime*(1.4+at.w)+at.w*90.0,90.0)-45.0,sin(uTime*.1+at.w*20.0)*1.5,0.0); float d = distance(c,cameraPosition);
          vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          /* a bank of cloud is wide and flat from every side: from above it opens */
          float over = abs(normalize(c-cameraPosition).y); vec3 w = c+right*position.x*size.x+up*position.y*size.y*mix(1.0,2.4,over*over); vU = position.xy; vP = w;
          vK = vec4(at.w, size.z*smoothstep(size.x*.16,size.x*.75,d)*smoothstep(1900.0,900.0,d)*(1.0-uHigh), size.x/size.y, 0.0);
          vec2 u = (c.xz-uMap.xy)*uMap.zw; vWarm = u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 ? texture2D(tLight,u).g : 0.0;
          gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); if (vK.y <= .003) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vK; varying vec3 vP; varying float vWarm; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uMoon,uMoonC,uSkyC,uLampC; ${AIR_GLSL}
        void main(){ vec2 p = vU*2.0, q = vec2(vU.x*vK.z,vU.y)*.085+vK.x*vec2(3.7,9.1); float t = uTime*.0022;
          float n = texture2D(uNoise,q+vec2(t,0.0)).r*.55+texture2D(uNoise,q*2.7-vec2(t,t)).g*.3+texture2D(uNoise,q*6.1+t).b*.18;
          float body = 1.0-smoothstep(.15,1.0,length(vec2(p.x,p.y*(p.y < 0.0 ? 1.5 : 1.0)))), a = smoothstep(.30,1.05,body*.8+(n-.5)*2.3+.12)*smoothstep(0.0,.3,body)*vK.y;
          vec3 v = normalize(vP-cameraPosition); float top = smoothstep(-.7,.8,p.y+(n-.5)*1.8), back = pow(max(dot(v,sunD),0.0),5.0);
          vec3 c = uSkyC*(.75+.5*top)*.95+uMoonC*(.22+.75*top)*.62+sunC*back*(1.0-a)*.45+uLampC*vWarm*(1.0-top)*.42;
          gl_FragColor = vec4(haze(c,vP),a*.8); ${OUT_GLSL} }`
    })
  );
  m.name = 'clouds';
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.userData.n = n;
  scene.add(m);
  return m;
}
/* needles of ice, in a box that travels with the lens and wraps round */
function buildIce(scene) {
  const r = mulberry32(78),
    n = IS_SMALL ? 320 : 620,
    p = new Float32Array(n * 3),
    k = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    p.set([r(), r(), r()], i * 3);
    k.set([r(), r()], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(k, 2));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec2 kind; uniform float uScale,uTime,uHigh; uniform vec3 uAt; varying vec3 vC;
        void main(){ vec3 w = position*52.0+vec3(uTime*.5,-uTime*(.5+kind.x),uTime*.2), rel = fract((w-cameraPosition)/52.0+.5)-.5; w = cameraPosition+rel*52.0; vec4 mv = viewMatrix*vec4(w,1.0); float d = length(mv.xyz);
          float real = (.028+.05*kind.y)*uScale/d, px = max(real,1.25), a = smoothstep(.5,.4,max(abs(rel.x),max(abs(rel.y),abs(rel.z))))*smoothstep(2.0,6.0,d)*min(1.0,real*real/(px*px)*2.0)*(1.0-uHigh);
          float glint = pow(.5+.5*sin(uTime*(2.0+5.0*kind.x)+kind.y*60.0),8.0), warm = 1.0/(1.0+dot(w-uAt,w-uAt)*.05);
          vC = (vec3(.34,.44,.72)*(.35+1.6*glint)+vec3(1.0,.55,.2)*warm*1.6)*a; gl_PointSize = px*2.0; gl_Position = projectionMatrix*mv; if (a <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5)*2.0; if (r > 1.0) discard; gl_FragColor = vec4(vC*pow(1.0-r,1.5),1.0); ${OUT_GLSL} }`
    })
  );
  m.name = 'ice';
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.userData.n = n;
  scene.add(m);
  return m;
}
/* a few long threads of air, only when the sleigh is really going */
function buildWind(scene) {
  const n = 18,
    r = mulberry32(79),
    at = new Float32Array(n * 4),
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(1, 1, 8, 1);
  for (let i = 0; i < n * 4; i++) at[i] = r();
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
  g.instanceCount = n;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 at; uniform float uTime,uRush; uniform vec3 uAt; varying vec2 vU; varying float vA;
        void main(){ float t = uTime*(.32+.2*at.w)+at.x, u = fract(t), id = floor(t); vec2 q = fract(at.yz+id*vec2(.618,.382)); float side = q.x < .5 ? -1.0 : 1.0;
          vec3 c = uAt+vec3(46.0-u*92.0, -13.0+q.y*20.0, side*(8.0+abs(q.x-.5)*62.0)); float x = position.x*(9.0+9.0*at.w);
          vec3 w = c+vec3(x,.35*sin(x*.35+at.w*20.0),.3*cos(x*.3+at.w*9.0)), e = normalize(cross(vec3(1.0,0.0,0.0),w-cameraPosition)); w += e*position.y*.055;
          vU = position.xy*2.0; vA = uRush*sin(u*3.14159)*step(.45,fract(at.w*7.0+id*.37))*smoothstep(4.0,12.0,distance(w,cameraPosition)); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); if (vA <= .004) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `varying vec2 vU; varying float vA; void main(){ gl_FragColor = vec4(vec3(.42,.55,.85)*vA*(1.0-vU.x*vU.x)*(1.0-vU.y*vU.y),1.0); ${OUT_GLSL} }`
    })
  );
  m.name = 'wind';
  m.frustumCulled = false;
  m.renderOrder = 6;
  scene.add(m);
  return m;
}

export function buildWeather(scene, map) {
  clouds = buildClouds(scene, map);
  ice = buildIce(scene);
  wind = buildWind(scene);
}
export function weatherStep(at, rush, still) {
  const k = THIN[perf.tier],
    low = W.uHigh.value < 0.98;
  U.uAt.value.copy(at);
  U.uRush.value = still ? 0 : rush;
  clouds.visible = ice.visible = low;
  wind.visible = low && !still && rush > 0.02 && perf.tier < 2;
  clouds.geometry.instanceCount = Math.round(clouds.userData.n * k);
  ice.geometry.setDrawRange(0, Math.round(ice.userData.n * k * (still ? 0.4 : 1)));
}
