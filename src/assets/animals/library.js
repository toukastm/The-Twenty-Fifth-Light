import * as THREE from 'three';
import { S, TAU, clamp, hash1, lerp, rng, vadd, vcross, vnorm, vsub } from './maths.js';
import { DETAIL, TAIL_N, buildAnatomy } from './anatomy.js';
import { Builder, buildCollar, makeCanvas } from './coat.js';
import { framed } from '../textures/hang.js';
import { drawBreed } from './drawing.js';
import { CAT_BREEDS, DOG_BREEDS, SHEETS } from './breeds.js';
import { REST_STATES, TRAIL, applyPose, legData, makeSkeleton, poseRest, poseWalk, settleRest } from './motion.js';
const { sin, cos, abs, min, max } = Math;

/* ======================================================================== *
 * 7. Breed cache, materials and the public API
 * ======================================================================== */

const cache = new Map(); // "breed|quality" -> shared geometry, textures, materials
const collarMats = new Map();

function canvasTexture(colour) {
  const t = new THREE.Texture();
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** sRGB colour -> working colour on every release (older ones do not convert by themselves) */
function hexColour(c) {
  const k = new THREE.Color(c),
    cm = THREE.ColorManagement;
  const auto = cm && (cm.enabled !== undefined ? cm.enabled : cm.legacyMode === false);
  if (!auto && k.convertSRGBToLinear) k.convertSRGBToLinear();
  return k;
}

/** MeshStandardMaterial plus a light-driven velvet rim, and bump heights in metres on every three.js release */
function furMaterial(opts, rim, sheen) {
  const m = new THREE.MeshStandardMaterial(opts);
  if ('skinning' in m) m.skinning = true; // needed before r129
  const uRim = { value: rim },
    uSheen = { value: sheen || 0 };
  m.onBeforeCompile = shader => {
    shader.uniforms.uFurRim = uRim;
    shader.uniforms.uFurSheen = uSheen;
    const chunk = (THREE.ShaderChunk && THREE.ShaderChunk.bumpmap_pars_fragment) || '';
    let f = shader.fragmentShader;
    if (chunk)
      f = f.replace(
        '#include <bumpmap_pars_fragment>',
        chunk.replace(/normalize\( (dFd[xy]\( surf_pos\.xyz \)) \)/g, '$1')
      );
    f =
      'uniform float uFurRim;\nuniform float uFurSheen;\n' +
      f.replace(
        '#include <normal_fragment_maps>',
        [
          '#ifdef DOUBLE_SIDED', // both faces of a fur clump share the skin's normal
          '  normal *= faceDirection; faceDirection = 1.0;',
          '#endif',
          '#include <normal_fragment_maps>',
          'float furEdge = 1.0 - clamp( abs( dot( normalize( vViewPosition ), normal ) ), 0.0, 1.0 );',
          'diffuseColor.rgb *= 1.0 + uFurRim * furEdge * furEdge;',
          'diffuseColor.rgb += uFurSheen * vec3( 0.030, 0.032, 0.042 ) * furEdge * furEdge * furEdge;'
        ].join('\n')
      );
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'christmas-animals-fur-1';
  return m;
}

const ordered = new Map(); // "breed|quality" -> what to do with the drawing when a helper brings it
function shape(arrays, g = new THREE.BufferGeometry()) {
  for (const [name, { array, size }] of Object.entries(arrays)) {
    const a = new THREE.BufferAttribute(array, size);
    if (name === 'index') g.setIndex(a);
    else g.setAttribute(name, a);
  }
  return g;
}
/** order breeds ahead of time: give(message) is workshop/foreman.js. Animals can be created at once, and get their coats when
    the drawings come in: await what this returns before one of them is looked at */
function order(ids, quality, give) {
  return Promise.all(
    ids.map(async id => {
      const key = id + '|' + quality;
      ordered.set(key, null);
      const drawing = (await give({ breed: id, quality })) || drawBreed(id, quality);
      const put = ordered.get(key);
      ordered.delete(key);
      if (put) put(drawing);
      else if (!cache.has(key)) getBreed(id, quality, drawing);
    })
  );
}

function getBreed(id, quality, drawing) {
  const sheet = SHEETS[id];
  if (!sheet)
    throw new Error(
      '[ChristmasAnimals] Unknown breed "' +
        id +
        '". Dogs: ' +
        DOG_BREEDS.join(', ') +
        '. Cats: ' +
        CAT_BREEDS.join(', ') +
        '.'
    );
  const q = DETAIL[quality] ? quality : 'high',
    key = id + '|' + q;
  let build = cache.get(key);
  if (build) return build;

  const A = buildAnatomy(sheet, q);
  if (!A.isCat) A.collar = buildCollar(A);
  const textures = [true, false, true, false, true].map(canvasTexture),
    [map, relief, wMap, wRel, wGlow] = textures,
    geo = { fur: new THREE.BufferGeometry(), wet: new THREE.BufferGeometry() };
  const furMat = furMaterial(
    {
      map,
      bumpMap: relief,
      roughnessMap: relief,
      roughness: 1,
      metalness: 0,
      vertexColors: true,
      side: THREE.DoubleSide,
      shadowSide: THREE.BackSide
    },
    sheet.rim === undefined ? 0.55 : sheet.rim,
    sheet.fur.sheen || 0
  );
  const wetMat = furMaterial(
    {
      map: wMap,
      bumpMap: wRel,
      bumpScale: 0.0004,
      roughnessMap: wRel,
      roughness: 1,
      metalness: 0,
      vertexColors: true,
      emissiveMap: wGlow,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.35
    },
    0,
    0
  );
  furMat.name = id + '_fur';
  wetMat.name = id + '_wet';
  const put = ({ height, pictures, shapes }) => {
    pictures.forEach((p, i) => {
      textures[i].image = framed(p);
      textures[i].needsUpdate = true;
    });
    furMat.bumpScale = height;
    shape(shapes.fur, geo.fur);
    shape(shapes.wet, geo.wet);
  };
  if (!drawing && ordered.has(key)) ordered.set(key, put);
  else put(drawing || drawBreed(id, q));

  const reach = max(A.L, A.hc[1] + A.sk[1]) * 1.15 + 0.1;
  const sphere = new THREE.Sphere(new THREE.Vector3(0, A.wy * 0.6, 0), reach);
  geo.fur.boundingSphere = sphere.clone();
  geo.wet.boundingSphere = sphere.clone();

  build = {
    id,
    quality: q,
    A,
    sheet,
    geo,
    sphere,
    furMat,
    wetMat,
    textures,
    legs: legData(A),
    chains: {},
    tailAxes: [],
    rest: null,
    swish: null
  };
  for (const n of ['chest', 'pelvis', 'head', 'neck2']) {
    const c = [];
    let i = A.index[n];
    while (i >= 0) {
      c.unshift(i);
      i = A.bones[i].parent;
    }
    build.chains[n] = c;
  }
  const tail = A.charts.find(c => c.id === 'tail');
  for (let i = 0; i < TAIL_N; i++) {
    const T = vnorm(vsub(tail.tailAt(min((i + 1) / TAIL_N, 0.999)), tail.tailAt(i / TAIL_N)));
    build.tailAxes.push(vnorm(vcross(T, [1, 0, 0])));
  }
  if (A.collar) build.collar = collarParts(A);
  if (A.isCat) settleRest(build);
  cache.set(key, build);
  return build;
}

/** shared collar hardware: buckle, D-ring and name tag, merged into one geometry */
function collarParts(A) {
  const C = A.collar,
    B = new Builder(),
    one = [[0, 1]];
  const torus = (ctr, x, y, R, r, sy) => {
    // ring in the plane of x and y
    const z = vcross(x, y),
      first = B.count,
      nu = 20,
      nv = 7;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const a = (TAU * i) / nu,
          b = (TAU * j) / nv,
          d = vadd([x[0] * cos(a), x[1] * cos(a), x[2] * cos(a)], y, sin(a) * sy);
        const n = vnorm(vadd([d[0] * cos(b), d[1] * cos(b), d[2] * cos(b)], z, sin(b)));
        B.vert(vadd(vadd(ctr, d, R), n, r), n, [0, 0], 1, one);
      }
    B.grid(first, nu, nv);
  };
  const sz = C.widthM;
  const D = C.topD,
    X = [1, 0, 0];
  const ringC = vadd(C.top, D, sz * 0.34);
  torus(vadd(C.top, D, sz * 0.02), C.axV, D, sz * 0.26, sz * 0.07, 0.8); // staple
  torus(ringC, X, D, sz * 0.36, sz * 0.075, 1); // the leash ring
  // buckle on the left of the neck
  const sideX = C.sideD,
    sideT = vnorm(vcross(C.axV, sideX));
  torus(vadd(C.side, sideX, 0.0005), C.axV, sideT, sz * 0.52, sz * 0.085, 0.8);
  // round tag lying against the chest fur
  const low = vnorm([-D[0], -D[1], -D[2]]),
    tn = C.tagN,
    hang = vnorm(vcross(X, tn)),
    tagC = vadd(C.tag, tn, sz * 0.2),
    nt = 22;
  torus(vadd(C.link, low, sz * 0.2), hang, tn, sz * 0.22, sz * 0.06, 1);
  const first = B.count;
  for (const [r, o, k] of [
    [0, 1, 0],
    [0.86, 1, 0],
    [1, 0.4, 0.8],
    [1, -0.4, 0.8],
    [0.86, -1, 0],
    [0, -1, 0]
  ])
    for (let i = 0; i <= nt; i++) {
      const a = (TAU * i) / nt,
        d = vadd([X[0] * cos(a), X[1] * cos(a), X[2] * cos(a)], hang, sin(a));
      B.vert(
        vadd(vadd(tagC, d, r * sz * 0.62), tn, o * sz * 0.06),
        vnorm(vadd([d[0] * k, d[1] * k, d[2] * k], tn, o)),
        [0, 0],
        1,
        one
      );
    }
  B.grid(first, nt, 5);
  const metal = shape(B.arrays());
  metal.deleteAttribute('skinIndex');
  metal.deleteAttribute('skinWeight');
  return { strap: shape(C.strap), metal, anchor: vadd(ringC, D, sz * 0.3) };
}

function strapMaterial(colour) {
  const key = 'strap|' + colour;
  if (!collarMats.has(key)) {
    const cv = makeCanvas(64, 64),
      g = cv.getContext('2d', { willReadFrequently: true }),
      rl = makeCanvas(64, 64),
      r = rl.getContext('2d', { willReadFrequently: true }),
      R = rng(9);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 64, 64);
    r.fillStyle = 'rgb(140,165,0)';
    r.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 900; i++) {
      const v = (205 + R() * 50) | 0;
      g.fillStyle = `rgba(${v},${v},${v},.6)`;
      g.fillRect(R() * 64, R() * 64, 1 + R() * 3, 1);
      r.fillStyle = `rgba(${(100 + R() * 80) | 0},${(150 + R() * 50) | 0},0,.5)`;
      r.fillRect(R() * 64, R() * 64, 2, 1);
    }
    for (const y of [17, 47])
      for (let x = 2; x < 64; x += 8) {
        g.fillStyle = '#fff6df';
        g.fillRect(x, y - 1, 5, 2);
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(x, y + 1, 5, 1);
        r.fillStyle = 'rgb(230,190,0)';
        r.fillRect(x, y - 1, 5, 2);
      }
    const map = canvasTexture(true),
      rel = canvasTexture(false);
    map.image = cv;
    rel.image = rl;
    for (const t of [map, rel]) {
      t.wrapS = THREE.RepeatWrapping;
      t.needsUpdate = true;
    }
    const m = new THREE.MeshStandardMaterial({
      map,
      bumpMap: rel,
      roughnessMap: rel,
      roughness: 1,
      metalness: 0,
      color: hexColour(colour)
    });
    m.bumpScale = /normalize\( dFdx/.test((THREE.ShaderChunk && THREE.ShaderChunk.bumpmap_pars_fragment) || '')
      ? 1.2
      : 0.0006;
    collarMats.set(key, m);
  }
  return collarMats.get(key);
}
function metalMaterial() {
  if (!collarMats.has('metal'))
    collarMats.set(
      'metal',
      new THREE.MeshStandardMaterial({ color: hexColour('#d9b25c'), roughness: 0.28, metalness: 0.65 })
    );
  return collarMats.get('metal');
}

let spawned = 0;

function spawn(type, breedId, options) {
  const opt = options || {};
  const sheet = SHEETS[breedId];
  if (!sheet || sheet.type !== type)
    throw new Error(
      '[ChristmasAnimals] "' +
        breedId +
        '" is not a ' +
        type +
        ' breed. Use one of: ' +
        (type === 'dog' ? DOG_BREEDS : CAT_BREEDS).join(', ') +
        '.'
    );
  const build = getBreed(breedId, opt.quality || ChristmasAnimals.defaultQuality);
  const A = build.A;
  const group = new THREE.Group();
  group.name = type + ':' + breedId;

  const { list } = makeSkeleton(A);
  const bones = {};
  list.forEach(b => {
    bones[b.name] = b;
  });
  group.add(list[0]);
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  const cast = opt.castShadow !== false,
    receive = opt.receiveShadow !== false;
  const meshes = [
    ['fur', build.geo.fur, build.furMat],
    ['wet', build.geo.wet, build.wetMat]
  ].map(([n, g, m]) => {
    const mesh = new THREE.SkinnedMesh(g, m);
    mesh.name = n;
    mesh.castShadow = cast && n === 'fur';
    mesh.receiveShadow = receive;
    group.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.boundingSphere = build.sphere.clone(); // stays valid in every pose, so no per-frame recompute
    return mesh;
  });

  const index = spawned++;
  const seed = opt.seed === undefined ? ((index * 0.618034) % 1) * 10 + 0.37 : opt.seed;
  const scale = opt.scale || 1;
  group.scale.setScalar(scale);
  const n = A.bones.length * 3 + TRAIL;
  const state = type === 'dog' ? 'walk' : opt.state === 'walk' || REST_STATES[opt.state] ? opt.state : 'walk';
  const data = {
    type,
    breed: breedId,
    rig: null,
    state,
    phase: opt.phase === undefined ? hash1(seed) * TAU : opt.phase
  };
  const rig = {
    build,
    root: list[0],
    bones,
    skeleton,
    meshes,
    data,
    scale,
    seed,
    time: seed * 7.3,
    speed: 0,
    tongue: 0,
    state,
    pose: new Float32Array(n),
    goal: new Float32Array(n),
    from: new Float32Array(n),
    blend: 1,
    blendTime: opt.blendTime || 0.7,
    toJSON() {
      return { breed: breedId, quality: build.quality };
    },
    dispose() {
      if (skeleton.dispose) skeleton.dispose();
      if (group.parent) group.parent.remove(group);
    }
  };
  data.rig = rig;

  if (type === 'dog') {
    const at = list[A.index.neck2],
      strap = new THREE.Mesh(
        build.collar.strap,
        strapMaterial(opt.collarColor === undefined ? sheet.collar.colour : opt.collarColor)
      );
    const metal = new THREE.Mesh(build.collar.metal, metalMaterial());
    strap.name = 'collar';
    metal.name = 'collar_hardware';
    strap.castShadow = metal.castShadow = cast;
    strap.receiveShadow = metal.receiveShadow = receive;
    const anchor = new THREE.Object3D();
    anchor.name = 'leashAnchor';
    anchor.position.set(...build.collar.anchor);
    at.add(strap, metal, anchor);
    data.leashAnchor = anchor;
  }
  group.userData = data;
  // Object3D.clone() cannot copy a live skeleton, so cloning spawns a sibling instead
  group.clone = () => {
    const g = spawn(type, breedId, { ...opt, seed: undefined, phase: undefined, state: data.state });
    g.position.copy(group.position);
    g.quaternion.copy(group.quaternion);
    g.scale.copy(group.scale);
    return g;
  };
  updateAnimal(group, 0, 0);
  group.updateMatrixWorld(true);
  return group;
}

function createDog(breedId, options) {
  return spawn('dog', breedId === undefined ? DOG_BREEDS[0] : breedId, options);
}
function createCat(breedId, options) {
  return spawn('cat', breedId === undefined ? CAT_BREEDS[0] : breedId, options);
}

function updateAnimal(group, deltaTime, moveSpeed) {
  const data = group && group.userData,
    rig = data && data.rig;
  if (!rig || !rig.pose) return;
  const dt = clamp(+deltaTime || 0, 0, 0.1),
    A = rig.build.A;
  rig.time += dt;
  rig.scale = abs(group.scale.y) || 1;
  const state = A.isCat && REST_STATES[data.state] ? data.state : 'walk';
  if (state !== rig.state) {
    rig.from.set(rig.pose);
    rig.blend = 0;
    rig.state = state;
  }
  rig.tongue = 0;
  const breath = state === 'walk' ? poseWalk(rig, rig.goal, dt, +moveSpeed || 0) : poseRest(rig, rig.goal, dt, state);
  if (rig.blend < 1) {
    rig.blend = min(1, rig.blend + dt / rig.blendTime);
    const k = S(0, 1, rig.blend),
      P = rig.pose,
      F = rig.from,
      G = rig.goal;
    for (let i = 0; i < P.length; i++) P[i] = lerp(F[i], G[i], k);
  } else rig.pose.set(rig.goal);
  applyPose(A, rig.skeleton.bones, rig.pose, breath, rig.tongue);
}

/** build breeds ahead of time (for a loading bar); returns the number built */
function preload(ids, quality) {
  const list = ids || DOG_BREEDS.concat(CAT_BREEDS);
  list.forEach(id => getBreed(id, quality || ChristmasAnimals.defaultQuality));
  return list.length;
}

/** free every shared geometry, texture and material */
function dispose() {
  cache.forEach(b => {
    b.geo.fur.dispose();
    b.geo.wet.dispose();
    b.furMat.dispose();
    b.wetMat.dispose();
    b.textures.forEach(t => t.dispose());
    if (b.collar) {
      b.collar.strap.dispose();
      b.collar.metal.dispose();
    }
  });
  collarMats.forEach(m => {
    if (m.map) m.map.dispose();
    if (m.bumpMap) m.bumpMap.dispose();
    m.dispose();
  });
  cache.clear();
  collarMats.clear();
}

export const ChristmasAnimals = {
  DOG_BREEDS,
  CAT_BREEDS,
  CAT_STATES: ['walk', 'loaf', 'sleep', 'groom', 'sit'],
  defaultQuality: 'high',
  createDog,
  createCat,
  updateAnimal,
  preload,
  order,
  dispose
};
