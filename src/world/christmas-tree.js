import * as THREE from 'three';
import './lamps-and-gates.js'; // evaluation order: the loader awaits that module first
import { colCircle } from '../core/collision.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { scene } from './map.js';
import { A, cacheLights, stage } from '../engine/lighting.js';

export const GIFT_S = 1.45;

export let STAR = null;
/* a soft warm key light from the front, only for the card's materials, like the card's own keyLight */
export const KEY_W = new THREE.Vector3(-4, 8, 6).normalize();
export const KEYU = {
  uKeyD: { value: new THREE.Vector3() },
  uKeyC: { value: new THREE.Color(0xffdfb8).multiplyScalar(0.62) },
  uRim: { value: new THREE.Color(0x9fb4e8) }
};
function cardPatch(m, rim) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = KEYU.uRim;
    sh.uniforms.uKeyD = KEYU.uKeyD;
    sh.uniforms.uKeyC = KEYU.uKeyC;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim,uKeyD,uKeyC;')
      .replace(
        '#include <dithering_fragment>',
        `/* tuned as display colour; in the light buffer the same numbers would be far too strong */
         float lay=1.;
         #ifndef TONE_MAPPING
         lay=.4;
         #endif
         float rimF=pow(1.-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),2.6);gl_FragColor.rgb+=uRim*rimF*lay*${rim.toFixed(2)};
         gl_FragColor.rgb+=diffuseColor.rgb*uKeyC*lay*max(dot(normalize(normal),uKeyD),0.);
         #include <dithering_fragment>`
      );
  };
  m.customProgramCacheKey = () => 'card' + rim;
  return m;
}
export const pho = (c, o = {}, p = {}) =>
  cardPatch(
    new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 6, specular: 0x101010 }, o)),
    p.rim == null ? 0.4 : p.rim
  );
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 1;
  return t;
}
function glowTex(inner, outer) {
  return canvasTex(128, 128, (g, w) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, inner);
    r.addColorStop(0.25, outer);
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
}
export const warmGlow = glowTex('rgba(255,225,180,1)', 'rgba(255,130,70,.35)');
export const TREE_FX = {
  flU: { uScale: GLOW_MAT.uniforms.uScale, uBoost: { value: 0 }, uT: GLOW_MAT.uniforms.uT },
  starGlow: null,
  fir: null
};

/* merge many small meshes that share a material into one draw call */
export function mergeByMaterial(root, keep, skip) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const walk = (o, f) => {
    if (skip && skip.has(o)) return;
    f(o);
    for (const c of o.children.slice()) walk(c, f);
  };
  walk(root, o => {
    if (!o.isMesh || o.isInstancedMesh || keep.has(o) || (o.material && o.material.visible === false)) return;
    const m = o.material;
    const key = [
      m.type,
      m.color ? m.color.getHexString() : '',
      m.vertexColors,
      m.side,
      m.map ? m.map.uuid : '',
      m.shininess || 0,
      m.specular ? m.specular.getHexString() : '',
      m.emissive ? m.emissive.getHexString() : ''
    ].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const names = Object.keys(list[0].geometry.attributes).filter(n => list.every(o => o.geometry.attributes[n]));
    const data = {};
    names.forEach(n => (data[n] = []));
    const idx = [];
    let base = 0;
    for (const o of list) {
      const g = o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const cnt = g.attributes.position.count;
      for (const n of names) {
        const a = g.attributes[n];
        for (let i = 0; i < cnt * a.itemSize; i++) data[n].push(a.array[i]);
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base);
      } else for (let i = 0; i < cnt; i++) idx.push(i + base);
      base += cnt;
      o.parent.remove(o);
    }
    const geo = new THREE.BufferGeometry();
    for (const n of names)
      geo.setAttribute(n, new THREE.Float32BufferAttribute(data[n], list[0].geometry.attributes[n].itemSize));
    geo.setIndex(base > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    if (!geo.attributes.normal && list[0].material.type !== 'MeshBasicMaterial') geo.computeVertexNormals();
    root.add(new THREE.Mesh(geo, list[0].material));
  }
}
await stage(51, '装点主树 · The Christmas fir');
export const PINE = A.createHeroTree({ detail: 1, seed: 11 });
PINE.position.y = 0.047;
scene.add(PINE);
cacheLights(PINE, 'tree');
STAR = PINE.userData.anchors.star;
{
  const snowM = pho(0xd8e4fa, {}, { rim: 0.23 });
  const starGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: warmGlow,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.72
    })
  );
  starGlow.position.copy(STAR.position);
  starGlow.scale.setScalar(2.38);
  PINE.add(starGlow);
  TREE_FX.starGlow = starGlow;
  TREE_FX.snowM = snowM;
  const T = THREE,
    V = (...a) => new T.Vector3(...a),
    root = PINE;
  const add = (parent, obj, x = 0, y = 0, z = 0) => {
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };
  const group = (p, x, y, z) => add(p, new T.Group(), x, y, z);
  const mesh = (p, geom, mat, x, y, z) => add(p, new T.Mesh(geom, mat), x, y, z);
  function tube(p, points, r, m, n = 24, seg = 6) {
    return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(points), n, r, seg, false), m);
  }
  const ballGeo = new T.SphereGeometry(1, 14, 9);
  function ball(p, v, r, m) {
    const q = mesh(p, ballGeo, m, v.x, v.y, v.z);
    q.scale.setScalar(r);
    return q;
  }
  const attr3 = a => new T.Float32BufferAttribute(a, 3);
  const honey = pho(0xeaac48, { shininess: 54, specular: 0xb19149 }, { rim: 0.25 });
  function ribbon(parent, points, width, vertical, mat, edge) {
    const curve = new T.CatmullRomCurve3(points),
      pos = [],
      ix = [],
      l = [],
      r = [];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26,
        p = curve.getPoint(u),
        t = curve.getTangent(u);
      let w;
      if (vertical)
        w = V(0, 0, 1)
          .cross(t)
          .normalize()
          .multiplyScalar(0.54)
          .add(V(0, 0.02, 0.8))
          .normalize();
      else w = V(t.y, -t.x, 0).normalize();
      const n = t.clone().cross(w).normalize();
      for (let j = 0; j <= 6; j++) {
        const f = j / 3 - 1,
          a = p
            .clone()
            .addScaledVector(w, width * f)
            .addScaledVector(n, width * 0.39 * (1 - f * f));
        pos.push(...a.toArray());
        if (j === 0) l.push(a);
        if (j === 6) r.push(a);
        const v = i * 7 + j;
        if (i * j) ix.push(v, v - 7, v - 1, v - 1, v - 7, v - 8);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', attr3(pos));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    mat.side = T.DoubleSide;
    mesh(parent, geo, mat);
    if (edge) {
      tube(parent, l, 0.006, edge, 25, 4);
      tube(parent, r, 0.006, edge, 25, 4);
    }
  }
  function bow(g, mat, shadow, k, stand = false) {
    const node = group(g);
    node.scale.setScalar(k);
    for (const j of [-1, 1]) {
      const h = j === 1 ? 1 : 0.89;
      ribbon(
        node,
        [
          V(0, 0.02, 0),
          V(0.22 * j, 0.27 * h, 0),
          V(0.46 * j, 0.28 * h, 0.055),
          V(0.52 * j, 0.13, 0.089),
          V(0.31 * j, 0.055, 0.114),
          V(0.035 * j, 0, 0.057)
        ],
        0.095,
        !stand,
        mat,
        stand ? null : honey
      );
      ribbon(
        node,
        stand
          ? [V(0, 0, -0.03), V(0.12 * j, -0.17, 0.02), V(0.18 * j, -0.39, 0), V(0.28 * j, -0.53, 0.052)]
          : [
              V(0, 0.015, 0.04),
              V(0.185 * j, 0.063, 0.25),
              V(0.26 * j, 0.023, 0.46),
              V(0.34 * j, -0.046, 0.64),
              V(0.39 * j, -0.239, 0.67)
            ],
        0.087,
        false,
        mat,
        stand ? null : honey
      );
    }
    const knot = ball(node, V(0, 0.082, 0.099), 0.135, mat);
    knot.scale.set(0.145, 0.117, 0.116);
  }
  TREE_FX.bow = bow;
}
colCircle(0, 0, 1.72, 'tree');
