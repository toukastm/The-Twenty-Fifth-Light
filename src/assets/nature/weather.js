import * as THREE from 'three';
import { ChristmasAssets } from '../registry.js';
import { DEG, TAU, clamp, fbm3, lerp, rng, smooth, snowGrid, snowLip, vec3 } from '../core/geometry.js';
import { textures } from '../textures/masonry.js';
import { GLINT_GLSL, materialLibrary, uniforms } from '../materials/building.js';
import {
  cameraFollowers,
  flakeTint,
  registerFactories,
  smokeTint,
  softDot,
  spriteScale,
  trackSpriteScale
} from '../core/runtime.js';
import { createForest, createTree, createTreeRow } from './trees.js';
import { createWinterSky, ornamentEnvScene, skyMaterial, skyUniforms } from './sky.js';
const { sin, cos, abs, min, max, hypot, pow } = Math;

/* ---------- Sky presets, reflections, snowfield, snowfall, smoke ---------- */

/** The four looks the assets were tuned for. Plain data: build your own lights from it.
   az/el = sun or moon azimuth and elevation in degrees (az 0 = +Z, 90 = +X) */
const SKY_PRESETS = {
  night: {
    top: '#060a2a',
    mid: '#111d4c',
    hor: '#32406f',
    gnd: '#222c4c',
    town: '#33241c',
    sun: '#b3c8f4',
    intensity: 1.35,
    az: -34,
    el: 38,
    environment: 1.15,
    exposure: 1.2,
    glow: 1,
    stars: 1,
    moon: 1,
    day: 0,
    fog: 0.0036,
    bloom: 0.34,
    lamps: 1,
    indoor: 1,
    flakes: '#8a9cc0'
  },
  blue: {
    top: '#14264f',
    mid: '#4a6090',
    hor: '#b0a3b4',
    gnd: '#6a7086',
    town: '#2a1c20',
    sun: '#b4c4ee',
    intensity: 1.5,
    az: -40,
    el: 32,
    environment: 1.2,
    exposure: 1.08,
    glow: 1,
    stars: 0.4,
    moon: 0.85,
    day: 0,
    fog: 0.0034,
    bloom: 0.3,
    lamps: 0.9,
    indoor: 1,
    flakes: '#d5dcee'
  },
  golden: {
    top: '#4a74b4',
    mid: '#bfa9bb',
    hor: '#ffc4a0',
    gnd: '#93879c',
    town: '#000000',
    sun: '#ffab66',
    intensity: 4.8,
    az: 34,
    el: 15,
    environment: 0.8,
    exposure: 0.92,
    glow: 0.6,
    stars: 0,
    moon: 0,
    day: 1,
    fog: 0.003,
    bloom: 0.16,
    lamps: 0.4,
    indoor: 1,
    flakes: '#d5dcee'
  },
  day: {
    top: '#3f7cc0',
    mid: '#8fbce0',
    hor: '#dbe8f2',
    gnd: '#bccadb',
    town: '#000000',
    sun: '#fff0d8',
    intensity: 4.1,
    az: 42,
    el: 27,
    environment: 0.66,
    exposure: 0.84,
    glow: 0.25,
    stars: 0,
    moon: 0,
    day: 1,
    fog: 0.0021,
    bloom: 0,
    lamps: 0.1,
    indoor: 1.25,
    flakes: '#ffffff'
  }
};

/** Sets the sky, window glow, lamp glass, flakes and smoke to one preset. Creates no lights: it returns what yours should use.
   { sun: { color, intensity, direction }, fog: { color, density }, exposure, environmentIntensity, bloomStrength, lampPower } */
function applySkyPreset(
  name = 'night',
  { cloud = 0.45, phase = 0.62, snow = 1, wet = 1, wind = 0.5, twinkle = 1 } = {}
) {
  const p = SKY_PRESETS[name],
    a = p.az * DEG,
    e = p.el * DEG,
    direction = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e));
  for (const k of ['top', 'mid', 'hor', 'gnd', 'town']) skyUniforms[k].value.set(p[k]);
  skyUniforms.sunC.value.set(p.sun).multiplyScalar(p.day ? p.intensity / 4 : 1);
  skyUniforms.sunD.value.copy(direction);
  skyUniforms.stars.value = p.stars;
  skyUniforms.moon.value = p.moon;
  skyUniforms.day.value = p.day;
  skyUniforms.cloud.value = cloud;
  skyUniforms.phase.value = phase;
  uniforms.uGlow.value = uniforms.uTree.value = uniforms.uLamp.value = p.glow;
  uniforms.uSnow.value = snow;
  uniforms.uWet.value = wet;
  uniforms.uWind.value = wind;
  uniforms.uTwinkle.value = twinkle;
  uniforms.uHaze.value = p.day ? 0.25 : 1;
  uniforms.uIndoor.value = p.indoor;
  flakeTint.value.set(p.flakes);
  smokeTint.value
    .set(p.hor)
    .lerp(new THREE.Color('#ffffff'), 0.35)
    .multiplyScalar(name === 'night' ? 1.7 : 1);
  return {
    sun: {
      color: new THREE.Color(p.sun),
      intensity: p.intensity * (p.day ? 1 : (0.35 + 0.9 * phase) * (1 - 0.35 * cloud)),
      direction
    },
    fog: { color: new THREE.Color(p.hor).lerp(new THREE.Color(p.mid), 0.4), density: p.fog },
    exposure: p.exposure,
    environmentIntensity: p.environment,
    bloomStrength: p.bloom * (0.4 + 0.6 * p.glow),
    lampPower: p.glow * p.lamps
  };
}
let reflections = null;

/** Bakes the current sky into scene.environment and gives baubles, gilding and brass their own warm bokeh reflections.
   Call after applySkyPreset(), and again whenever the sky changes. Metal looks black without it. */
function refreshReflections(renderer, scene) {
  if (!reflections) {
    const sky = new THREE.Group();
    sky.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMaterial(true)));
    reflections = { pmrem: new THREE.PMREMGenerator(renderer), sky, ornaments: ornamentEnvScene(), targets: [] };
  }
  const R = reflections,
    old = R.targets,
    env = R.pmrem.fromScene(R.sky, 0, 0.1, 100),
    orn = R.pmrem.fromScene(R.ornaments, 0, 0.1, 100);
  R.targets = [env, orn];
  scene.environment = env.texture;
  for (const k of ['bauble', 'baubleSatin', 'gold', 'goldSatin', 'brass', 'copper']) {
    const d = materialLibrary[k];
    d.mat.envMap = orn.texture;
    if (d.indoor) d.indoor.envMap = orn.texture;
  }
  old.forEach(t => t.dispose());
}

/* terrain: a snowfield with low hills, an optional clearing for the plaza, and the village forest seated on it */
/** lowers the snow to just under street level along roads, easing back to the natural height beside them */
function carveRoads(x, z, height, { roads, y0 }) {
  for (const { path, width = 5.2, walk = 2 } of roads || []) {
    let distance = Infinity;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1],
        ex = path[i][0] - ax,
        ez = path[i][1] - az,
        t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez));
      distance = min(distance, hypot(x - ax - ex * t, z - az - ez * t));
    }
    const verge = width / 2 + walk + 0.9;
    height = lerp(y0 - 0.13, height, smooth(verge, verge + 4.4, distance));
  }
  return height;
}
const landHeight = (x, z, g) => {
  const R = hypot(x, z),
    q = R - g.plaza,
    f = g.flat;
  return carveRoads(
    x,
    z,
    g.y0 +
      (g.plaza ? 0.17 * snowLip(q, 0.9) : 0) +
      smooth(f, f + 18, R) * 0.6 * fbm3(x * 0.08, z * 0.08, g.seed, 3) +
      smooth(f + 18, 260, R) *
        26 *
        pow(fbm3(x * 0.011 + 4, z * 0.011, g.seed, 4), 1.6) *
        smooth(f + 26, max(f + 81, 210), R) +
      smooth(224, 332, R) * (8 + 11 * fbm3(x * 0.016, z * 0.016, 2.7, 5)) +
      smooth(279, 392, R) * (33 + 92 * pow(fbm3(x * 0.009, z * 0.009, 1.1, 5), 1.7)) +
      smooth(363, 520, R) * (79 + 110 * fbm3(x * 0.009, z * 0.009, 4.1, 5)),
    g
  );
};

/** Snow-covered ground, 840 m across, flat near the origin and rising to low hills.
   plaza = radius of a cleared, cobbled circle (needs streets-and-tree.js), flat = radius kept level, y0 = base height,
   forest = options for createForest(), seated on the terrain. roads = [{ path, width, walk }, …] keeps streets clear of snow,
   street.userData.road has the entry for a createStreet(). userData.heightAt(x, z) gives the snow height in metres. */
function createSnowGround({ plaza = 0, flat = 13, y0 = 0, seed = 5.1, forest = null, roads = [] } = {}) {
  const g = { plaza, flat, y0, seed, roads },
    G = new THREE.Group(),
    N = roads.length ? 336 : 168,
    st = [
      0, 0.05, 0.16, 0.34, 0.6, 1, 1.7, 2.8, 4.5, 7, 10, 14, 19, 26, 35, 47, 62, 82, 110, 150, 205, 214, 223, 231, 248,
      263, 278, 289, 297, 309, 328, 346, 357, 370, 390, 420, 440, 470, 520, 620, 840
    ];
  G.name = 'snowGround';
  if (roads.length) {
    const reach = max(...roads.flatMap(road => road.path.map(q => hypot(...q)))) + 18 - plaza;
    for (let q = 1.4; q < reach; q += 1.4) if (!st.some(v => abs(v - q) < 0.6)) st.push(q);
    st.sort((a, b) => a - b);
  }
  if (plaza) G.add(ChristmasAssets.createPlaza({ radius: plaza + 0.5 }));
  const rows = st.map(q =>
    Array.from({ length: N + 1 }, (_, i) => {
      const a = ((i % N) / N) * TAU,
        c = sin(a),
        s = cos(a),
        n = fbm3(c * 2.4 + g.seed, s * 2.4, g.seed, 3),
        m = fbm3(c * 9 + g.seed, s * 9, g.seed, 2),
        r = g.plaza ? g.plaza * (0.84 + 0.24 * n) + (m - 0.5) * 1.1 + q : q + 0.001,
        x = c * r,
        z = s * r,
        h = g.plaza
          ? carveRoads(
              x,
              z,
              g.y0 + 0.17 * snowLip(q, 0.9) + landHeight(x, z, { ...g, plaza: 0, y0: 0, roads: null }),
              g
            )
          : landHeight(x, z, g);
      return { p: [x, -0.14, z], d: [0, h + 0.14, 0], h: [0, 1, 0] };
    })
  );
  const q = snowGrid(rows),
    geo = new THREE.BufferGeometry(),
    t = [];
  for (let i = 0; i < q.p.length; i += 3) t.push(q.p[i] * 0.22, q.p[i + 2] * 0.22);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  const mesh = new THREE.Mesh(geo, fieldMaterial());
  mesh.receiveShadow = true;
  G.add(mesh);
  if (forest) G.add(createForest({ seed, height: (x, z) => landHeight(x, z, g), ...forest }));
  G.userData = {
    type: 'ground',
    title: 'Snowfield',
    forward: '+Z',
    anchors: {},
    heightAt: (x, z) => landHeight(x, z, g)
  };
  return G;
}
let snowFieldMaterial = null;

/** wind-packed snow that glitters towards the viewer */
function fieldMaterial() {
  if (snowFieldMaterial) return snowFieldMaterial;
  const sn = textures.snow;
  snowFieldMaterial = new THREE.MeshStandardMaterial({
    map: sn.map,
    normalMap: sn.normalMap,
    roughnessMap: sn.orm,
    color: 0xf1f4fa,
    normalScale: new THREE.Vector2(0.9, 0.9)
  });
  snowFieldMaterial.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vSW; void main() {')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vSW = (modelMatrix*vec4(transformed,1.0)).xyz;'
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'varying vec3 vSW;\n' + GLINT_GLSL + '\nvoid main() {')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += glint(vSW, 1.2);'
      );
  };
  return snowFieldMaterial;
}

/** Falling snow in a box that travels with the camera, animated in the vertex shader. Flakes brighten as they drift
   through lamplight. userData: follow(camera) · setLamps(root) · setDryInside(buildings) · uniforms */
function createSnowfall({ count = 2600, box = 34 } = {}) {
  const g = new THREE.BufferGeometry(),
    a = new Float32Array(count * 3),
    b = new Float32Array(count),
    r = rng(12);
  for (let i = 0; i < count; i++) {
    a[i * 3] = r();
    a[i * 3 + 1] = r();
    a[i * 3 + 2] = r();
    b[i] = r();
  }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.setAttribute('s', new THREE.BufferAttribute(b, 1));
  const shader = {
    lamps: { value: Array.from({ length: 10 }, () => vec3(0, -999, 0)) },
    dry: { value: Array.from({ length: 8 }, () => new THREE.Matrix4()) },
    dryCount: { value: 0 },
    uLamp: uniforms.uLamp,
    t: uniforms.uTime,
    map: { value: softDot() },
    px: spriteScale,
    box: { value: box },
    at: { value: vec3() },
    col: flakeTint
  };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: shader,
    vertexShader: `attribute float s; uniform float t,px,box; uniform vec3 at, lamps[10]; uniform mat4 dry[8]; uniform int dryCount; uniform float uLamp; varying float v; varying float g;
      void main(){ vec3 p = position; p.y -= t*(.022+.02*s); p.x += sin(t*.5+s*30.0)*.012 + t*.006; p.z += cos(t*.4+s*21.0)*.012; p = fract(p - at/box)-.5; vec3 w = p*box + at;
        g = 0.0; for (int i = 0; i < 10; i++) { vec3 e = w-lamps[i]; g += 1.0/(1.0+dot(e,e)*.55); } g *= uLamp;
        vec4 q = viewMatrix*vec4(w,1.0); v = smoothstep(.5,.4,max(abs(p.x),max(abs(p.y),abs(p.z))))*smoothstep(1.0,4.0,-q.z);
        for (int i = 0; i < 8; i++) { if (i >= dryCount) break; vec3 e = abs((dry[i]*vec4(w,1.0)).xyz); if (max(e.x,max(e.y,e.z)) < 1.0) v = 0.0; }
        gl_Position = projectionMatrix*q; gl_PointSize = max(1.2, px*box*(.0007+.0011*s)/-q.z); }`,
    fragmentShader:
      'uniform sampler2D map; uniform vec3 col; varying float v; varying float g; void main(){ gl_FragColor = vec4(col + vec3(1.0,.62,.28)*min(g,1.6)*1.5, texture2D(map, gl_PointCoord).a*v*(.62+.3*min(g,1.0)));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  });
  const points = new THREE.Points(g, m),
    ahead = vec3();
  points.name = 'snowfall';
  points.frustumCulled = false;
  points.renderOrder = 7;
  points.onBeforeRender = trackSpriteScale;
  points.userData = { type: 'snowfall', noAO: true };
  const methods = {
    /** keeps the box around the viewer; ChristmasAssets.update(dt, camera) calls this */
    follow(camera) {
      camera.getWorldDirection(ahead);
      shader.at.value.copy(camera.position).addScaledVector(ahead, shader.box.value * 0.25);
    },
    /** tells the flakes where the first ten lamps inside root are */
    setLamps(root) {
      const P = [];
      root.updateWorldMatrix(true, true);
      root.traverse(o => {
        if (o.isPointLight && o.userData.i && o.name !== 'interiorLight') P.push(o.getWorldPosition(vec3()));
      });
      shader.lamps.value.forEach((v, i) => v.copy(P[i] || vec3(0, -999, 0)));
    },
    /** keeps snow out of up to eight walk-in buildings. Call again if one of them moves */
    setDryInside(buildings) {
      const c = vec3(),
        h = vec3();
      buildings.slice(0, 8).forEach((o, i) => {
        const { min: lo, max: hi } = o.userData.interiorBounds;
        o.updateWorldMatrix(true, false);
        c.set(lo.x + hi.x, lo.y + hi.y, lo.z + hi.z).multiplyScalar(0.5);
        h.set(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z).multiplyScalar(0.5);
        shader.dry.value[i].makeScale(h.x, h.y, h.z).setPosition(c).premultiply(o.matrixWorld).invert();
      });
      shader.dryCount.value = min(8, buildings.length);
    },
    uniforms: shader
  };
  for (const k in methods) Object.defineProperty(points.userData, k, { value: methods[k], enumerable: false });
  cameraFollowers.add(points);
  return points;
}

/** One chimney's drifting smoke, 4.6 m tall. Add it to each of house.userData.anchors.smoke */
function createChimneySmoke() {
  const n = 46,
    g = new THREE.BufferGeometry(),
    a = new Float32Array(n * 3),
    r = rng(3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = i / n;
    a[i * 3 + 1] = r();
    a[i * 3 + 2] = r();
  }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: uniforms.uTime, map: { value: softDot() }, px: spriteScale, col: smokeTint, amt: { value: 1 } },
    vertexShader:
      'uniform float t,px; varying float v; void main(){ float a = fract(position.x + t*.085); vec3 p = vec3(0.0); float s = position.y*6.28; p.y = a*4.6 + .1; p.x = a*a*1.9 + sin(s + a*5.0)*.28*a; p.z = cos(s*1.7 + a*4.0)*.3*a - a*a*.5; v = smoothstep(0.0,.08,a)*pow(1.0-a,1.5); vec4 q = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*q; gl_PointSize = px*(.2 + a*1.5)*(.8+.5*position.z)/-q.z; }',
    fragmentShader:
      'uniform sampler2D map; uniform vec3 col; uniform float amt; varying float v; void main(){ gl_FragColor = vec4(col, texture2D(map, gl_PointCoord).a*v*.26*amt);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  });
  const p = new THREE.Points(g, m);
  p.name = 'chimneySmoke';
  p.frustumCulled = false;
  p.renderOrder = 6;
  p.onBeforeRender = trackSpriteScale;
  p.userData = { type: 'smoke', noAO: true };
  return p;
}

/* ---------- Public API ---------- */
registerFactories({
  createWinterSky,
  createSnowfall,
  createSnowGround,
  createChimneySmoke,
  createTree,
  createTreeRow,
  createForest
});
Object.assign(ChristmasAssets, { applySkyPreset, refreshReflections, SKY_PRESETS, skyUniforms });
