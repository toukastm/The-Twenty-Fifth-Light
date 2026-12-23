/* The alps round the town: one ring of real geometry, built once, lit by the same moon and hung in the same mist.

   Most of the light is worked out here and not in the shader. The moon never moves, so which face it reaches, and which
   lies in the shadow of the next ridge, is measured once per vertex; the shader only adds what is smaller than a vertex
   (rock breaking through snow, single trees) and the air in between. Faces nobody can ever see from the valley are left
   out, and of the ring only the arc in front of the lens is drawn, in a single call. */
import * as THREE from 'three';
import { SKY_BASE_GLSL, skyUniforms } from '../../assets/nature/sky.js';
import { uniforms } from '../../assets/materials/building.js';
import { TCFG } from '../../core/collision.js';
import { scene } from '../map.js';
import { stage } from '../../engine/lighting.js';
import { RANGE, landHeight, woods } from './heights.js';

const { sin, cos, min, max, hypot, floor, atan2, PI } = Math;
const AROUND = 1024,
  DEEP = 84,
  SECTORS = 32,
  COLS = AROUND / SECTORS;

/* The painted moon stands in the north-west, the lamp that stands for it shines from the south-west. Both agree on west,
   so the peaks are lit from the west; a part of it comes over your shoulder, or half of the ring would be only outline. */
const moonOver = (x, z, o) => {
  const r = hypot(x, z);
  return o.set(-0.74 - (x / r) * 0.34, 0.5, 0.14 - (z / r) * 0.34).normalize();
};

export const rangeUniforms = {
  ...skyUniforms,
  uNoise: uniforms.uNoise,
  moonC: { value: new THREE.Color() },
  skyC: { value: new THREE.Color() },
  gndC: { value: new THREE.Color() },
  /* the town's glow on the lowest slopes */
  lampC: { value: new THREE.Color(0, 0, 0) },
  fogDensity: { value: TCFG.fogDensity },
  hearth: { value: 1 }
};

await stage(47.4, '堆起雪山 · Alps');
const at = (i, j) => j * AROUND + (((i % AROUND) + AROUND) % AROUND),
  count = AROUND * DEEP,
  P = new Float32Array(count * 3),
  tall = new Float32Array(count);
const radius = j => RANGE.inner - 14 + (RANGE.outer - RANGE.inner + 14) * (j / (DEEP - 1));
/* 0 … AROUND, clockwise from north */
const bearing = (x, z) => ((atan2(x, -z) / (PI * 2) + 1) % 1) * AROUND;
for (let j = 0; j < DEEP; j++) {
  const r = radius(j);
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * PI * 2,
      k = at(i, j),
      x = sin(a) * r,
      z = -cos(a) * r;
    P[k * 3] = x;
    P[k * 3 + 2] = z;
    /* the first rows slip under the snowfield, the last ones under the horizon */
    P[k * 3 + 1] = tall[k] = landHeight(x, z) - 7 * max(0, 1 - j / 2) - 60 * max(0, j - DEEP + 3);
  }
  if (j % 24 === 23) await stage(47.4 + (j / DEEP) * 1.6, '堆起雪山 · Alps');
}
/* height between the rows, for looking towards the moon */
const heightAt = (x, z) => {
  const j = ((hypot(x, z) - radius(0)) / (radius(DEEP - 1) - radius(0))) * (DEEP - 1);
  if (j < 0 || j >= DEEP - 1) return -1e3;
  const u = bearing(x, z),
    i0 = floor(u),
    j0 = floor(j),
    fu = u - i0,
    fj = j - j0;
  return (
    (tall[at(i0, j0)] * (1 - fu) + tall[at(i0 + 1, j0)] * fu) * (1 - fj) +
    (tall[at(i0, j0 + 1)] * (1 - fu) + tall[at(i0 + 1, j0 + 1)] * fu) * fj
  );
};
export const HUTS = [
  { az: 14, R: 545, ry: 0.4 },
  { az: -61, R: 520, ry: -0.5 }
].map(h => {
  const a = (h.az * PI) / 180,
    x = sin(a) * h.R,
    z = -cos(a) * h.R;
  return { x, z, y: heightAt(x, z), ry: atan2(-x, -z) + h.ry };
});
/* a hut: four walls, two gables, two slabs of snowy roof */
const HUT_V = 4 * 6 + 2 * 3 + 2 * 6,
  total = count + HUT_V * HUTS.length;
const nor = new Int8Array(total * 4),
  mixed = new Uint8Array(total * 4),
  pos = new Float32Array(total * 3);
pos.set(P);
{
  const L = new THREE.Vector3(),
    n = new THREE.Vector3(),
    u = new THREE.Vector3(),
    v = new THREE.Vector3();
  for (let j = 0; j < DEEP; j++)
    for (let i = 0; i < AROUND; i++) {
      const k = at(i, j),
        a = at(i - 1, j) * 3,
        b = at(i + 1, j) * 3,
        c = at(i, max(0, j - 1)) * 3,
        d = at(i, min(DEEP - 1, j + 1)) * 3;
      u.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
      v.set(P[d] - P[c], P[d + 1] - P[c + 1], P[d + 2] - P[c + 2]);
      n.crossVectors(u, v).normalize();
      if (n.y < 0) n.negate();
      const x = P[k * 3],
        y = P[k * 3 + 1],
        z = P[k * 3 + 2];
      moonOver(x, z, L);
      /* a soft-edged cast shadow: how clear does the way to the moon stay? */
      let clear = 1;
      if (n.dot(L) > -0.1)
        for (let t = 9, s = 0; s < 22 && clear > 0; s++, t *= 1.21)
          clear = min(clear, 0.5 + ((y + 3 + L.y * t - heightAt(x + L.x * t, z + L.z * t)) / t) * 9);
      /* hollows see less sky than crests do */
      const mean =
        (tall[at(i - 7, j)] + tall[at(i + 7, j)] + tall[at(i, max(0, j - 3))] + tall[at(i, min(DEEP - 1, j + 3))]) / 4;
      nor[k * 4] = n.x * 127;
      nor[k * 4 + 1] = n.y * 127;
      nor[k * 4 + 2] = n.z * 127;
      mixed[k * 4] = max(0, min(1, clear)) * 255;
      mixed[k * 4 + 1] = max(0, min(1, 0.72 + (y - mean) * 0.014)) * 255;
      mixed[k * 4 + 2] = woods(x, z, y) * 255;
    }
}
await stage(49.2, '堆起雪山 · Alps');
/* two shepherds' huts, high on the slope. Somebody up there is still awake */
{
  let k = count;
  for (const h of HUTS) {
    const c = cos(h.ry),
      s = sin(h.ry);
    const face = (pts, n, wood) => {
      for (const i of pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
        const p = pts[i];
        pos.set([h.x + p[0] * c + p[2] * s, h.y + p[1], h.z - p[0] * s + p[2] * c], k * 3);
        nor.set([(n[0] * c + n[2] * s) * 127, n[1] * 127, (n[2] * c - n[0] * s) * 127, 0], k * 4);
        mixed.set([255, 235, 0, wood], k * 4);
        k++;
      }
    };
    const w = 3.6,
      d = 2.9,
      eaves = 3.1,
      ridge = 5.6,
      e = 0.7;
    for (const q of [-1, 1]) {
      const x = q * w,
        z = q * d,
        X = q * (w + e),
        Z = q * (d + e);
      face(
        [
          [-x, -3, z],
          [x, -3, z],
          [x, eaves, z],
          [-x, eaves, z]
        ],
        [0, 0, q],
        255
      );
      face(
        [
          [x, -3, z],
          [x, -3, -z],
          [x, eaves, -z],
          [x, eaves, z]
        ],
        [q, 0, 0],
        255
      );
      face(
        [
          [x, eaves, z],
          [x, eaves, -z],
          [x, ridge, 0]
        ],
        [q, 0, 0],
        255
      );
      face(
        [
          [-X, eaves - 0.5, Z],
          [X, eaves - 0.5, Z],
          [X, ridge + 0.35, 0],
          [-X, ridge + 0.35, 0]
        ],
        [0, 0.76, q * 0.65],
        0
      );
    }
  }
}
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
geo.setAttribute('mixed', new THREE.BufferAttribute(mixed, 4, true));

/* can this face be seen from anywhere in the valley, or from the sleigh above it? */
const EYES = [
  [-190, 90, -190],
  [190, 90, -190],
  [190, 90, 190],
  [-190, 90, 190],
  [0, 2, 0]
];
const seen = (a, b, c) => {
  const ax = pos[a * 3],
    ay = pos[a * 3 + 1],
    az = pos[a * 3 + 2],
    ux = pos[b * 3] - ax,
    uy = pos[b * 3 + 1] - ay,
    uz = pos[b * 3 + 2] - az,
    vx = pos[c * 3] - ax,
    vy = pos[c * 3 + 1] - ay,
    vz = pos[c * 3 + 2] - az,
    nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  for (const e of EYES) if (nx * (e[0] - ax) + ny * (e[1] - ay) + nz * (e[2] - az) > 0) return true;
  return false;
};
const list = [],
  starts = [];
for (let s = 0; s < SECTORS; s++) {
  starts.push(list.length);
  for (let i = s * COLS; i < (s + 1) * COLS; i++)
    for (let j = 0; j < DEEP - 1; j++) {
      const a = at(i, j),
        b = at(i + 1, j),
        c = at(i + 1, j + 1),
        d = at(i, j + 1);
      if (seen(a, b, c)) list.push(a, b, c);
      if (seen(a, c, d)) list.push(a, c, d);
    }
  HUTS.forEach((h, n) => {
    if (floor(bearing(h.x, h.z) / COLS) === s) for (let v = 0; v < HUT_V; v++) list.push(count + n * HUT_V + v);
  });
}
/* the indices go round twice, so an arc across the seam is still one run of them */
const once = list.length;
geo.setIndex(new THREE.BufferAttribute(new Uint32Array(list.concat(list)), 1));
for (let s = 0; s < SECTORS; s++) starts.push(once + starts[s]);
starts.push(once * 2);

const material = new THREE.ShaderMaterial({
  uniforms: rangeUniforms,
  vertexShader: `attribute vec4 mixed; varying vec3 vW,vN; varying vec4 vM;
    void main(){ vW = position; vN = normal; vM = mixed; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`,
  fragmentShader: `varying vec3 vW,vN; varying vec4 vM; uniform vec3 moonC,skyC,gndC,lampC; uniform float fogDensity,aurora; uniform sampler2D uNoise; ${SKY_BASE_GLSL}
    void main(){
      vec3 eye = vW-cameraPosition, n = normalize(vN); float D = length(eye), h = max(vW.y,0.0), R = length(vW.xz); vec3 see = eye/D; vec2 away = vW.xz/R;
      /* a map that lies on the slope whichever way it faces: along the ring, up the mountain, and a little of the ground */
      float along = atan(vW.x,-vW.z)*760.0; vec2 q = vec2(along+vW.x*.3, vW.y*1.25+R*.32), k = q*vec2(.0127,.0093)+.37;
      vec4 a = texture2D(uNoise,q*.0041), b = texture2D(uNoise,k), c = texture2D(uNoise,q*vec2(.041,.029)+.71);
      float grain = a.r*.5+b.g*.32+c.g*.18; vec2 g = vec2(texture2D(uNoise,k+vec2(.0022,0.0)).g, texture2D(uNoise,k+vec2(0.0,.0022)).g)-b.g;
      n = normalize(n-vec3(-away.y*g.x,g.y,away.x*g.x)*5.5*(1.0-vM.w));
      vec3 L = normalize(vec3(-.74-away.x*.34,.5,.14-away.y*.34)); float lit = max(dot(n,L),0.0)*smoothstep(.12,.88,vM.x);
      /* snow keeps to what is not too steep, and fills the gullies first */
      float snow = smoothstep(.47,.64, n.y+(grain-.5)*.62+(.75-vM.y)*.3+smoothstep(40.0,300.0,h)*.03);
      vec3 rock = mix(vec3(.052,.06,.092),vec3(.115,.12,.15),smoothstep(.3,.75,b.g*.6+c.r*.4)), ground = mix(rock,vec3(.8,.86,.97),snow);
      /* the forest climbs as far as it can; its last trees stand alone */
      float tree = texture2D(uNoise,vec2(along*.066,vW.y*.031+R*.02)).g*.6+texture2D(uNoise,vec2(along*.171,vW.y*.083+R*.05)+.4).g*.4, wood = smoothstep(.36,.56,vM.z*1.12-.12+(tree-.5)*.9+(a.r-.5)*1.1*smoothstep(25.0,90.0,h)+(vM.y-.75)*1.3)*(1.0-vM.w);
      ground = mix(ground, mix(vec3(.017,.034,.046),vec3(.2,.25,.31),smoothstep(.46,.8,tree)*.85*smoothstep(.2,.7,n.y)), wood);
      ground = mix(ground, vec3(.05,.035,.03), step(.5,vM.w));
      vec3 air = mix(gndC,skyC,n.y*.5+.5)*vM.y*(1.0-.35*wood)+vec3(.02,.17,.11)*max(0.0,.5-away.y*.5)*max(n.y,0.0)*aurora;
      vec3 col = ground*(moonC*lit*(1.0-.3*wood)+air+lampC*exp(-h/46.0));
      /* mist lies in the valley and thins upwards, so the peaks stand out of it; the air itself takes the rest */
      float m = fogDensity*D, veil = exp(-m*m*exp(-h/31.0))*exp(-D/1750.0*(.55+.45*fogDensity/${TCFG.fogDensity.toFixed(5)}));
      gl_FragColor = vec4(mix(skyBase(vec3(see.x,max(see.y,0.0),see.z)),col,veil),1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
export const range = new THREE.Mesh(geo, material);
range.name = 'alps';
range.frustumCulled = false;
range.matrixAutoUpdate = false;
range.renderOrder = 90; // after everything that can stand in front of it, before the sky
range.userData.noAO = true;
/* the corners of each sector, for asking which of them the lens can see */
const HULL = Array.from({ length: SECTORS }, (_, s) => {
  const o = [];
  for (const a of [s, s + 1])
    for (const r of [RANGE.inner - 14, RANGE.outer / cos(PI / SECTORS)])
      for (const y of [-20, 440]) {
        const t = (a / SECTORS) * PI * 2;
        o.push(new THREE.Vector3(sin(t) * r, y, -cos(t) * r));
      }
  return o;
});
const frustum = new THREE.Frustum(),
  matrix = new THREE.Matrix4(),
  shown = new Uint8Array(SECTORS);
function inView(hull) {
  for (const plane of frustum.planes) {
    let inside = false;
    for (const v of hull)
      if (plane.distanceToPoint(v) > 0) {
        inside = true;
        break;
      }
    if (!inside) return false;
  }
  return true;
}
range.onBeforeRender = (_, inScene, camera) => {
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let n = 0;
  for (let s = 0; s < SECTORS; s++) n += shown[s] = inView(HULL[s]) ? 1 : 0;
  if (n === SECTORS) geo.setDrawRange(0, once);
  else if (!n) geo.setDrawRange(0, 0);
  else {
    /* from the first sector after a gap to the last one before the next */
    let a = 0;
    while (!shown[a] || shown[(a + SECTORS - 1) % SECTORS]) a++;
    let b = a;
    while (shown[b % SECTORS]) b++;
    geo.setDrawRange(starts[a], starts[b] - starts[a]);
  }
  rangeUniforms.fogDensity.value = inScene.fog.density;
};
scene.add(range);

/* their windows. Points, because a lit window half a kilometre away is smaller than a pixel and must not flicker */
const panes = new THREE.BufferGeometry();
{
  const p = [],
    k = [];
  HUTS.forEach((h, i) => {
    for (const x of [-1.5, 1.7]) {
      p.push(h.x + x * cos(h.ry) + 3.1 * sin(h.ry), h.y + 1.5, h.z - x * sin(h.ry) + 3.1 * cos(h.ry));
      k.push(i ? 0 : 0.42, x > 0 ? 1 : 0.6);
    }
  });
  panes.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  panes.setAttribute('kind', new THREE.Float32BufferAttribute(k, 2)); // what still burns in the dark, how bright
}
const px = { value: 1 },
  size = new THREE.Vector2();
export const hutLights = new THREE.Points(
  panes,
  new THREE.ShaderMaterial({
    uniforms: { hearth: rangeUniforms.hearth, uTime: uniforms.uTime, px },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 kind; uniform float hearth,uTime,px; varying float vA;
      void main(){ vA = kind.y*max(hearth,kind.x)*(.94+.06*sin(uTime*3.1+position.x)); gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); gl_PointSize = 13.0*px; }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord-.5)*2.0; if (r > 1.0) discard; gl_FragColor = vec4(vec3(1.0,.62,.25)*vA*(1.5*exp(-r*r*34.0)+.2*pow(1.0-r,2.4)),1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
);
hutLights.name = 'huts';
hutLights.frustumCulled = false;
hutLights.matrixAutoUpdate = false;
hutLights.onBeforeRender = renderer => {
  const t = renderer.getRenderTarget();
  px.value = max(0.7, (t ? t.height : renderer.getDrawingBufferSize(size).y) / 1000);
};
scene.add(hutLights);
