import * as THREE from 'three';
import './lod.js'; // evaluation order: the loader awaits that module first
import { scene } from '../world/map.js';
import { perf, renderer } from './renderer.js';
import { A, moonL } from './lighting.js';
import { DU, dom } from '../world/landmark.js';
import { MAP, TCFG } from '../core/collision.js';
import { HOUSES } from '../world/houses.js';
import { P, player } from '../player/input.js';
import { bands, churchShell, farDom, firTops, houseShells, lampShells, parkFirs, rows, streetLamps } from './lod.js';

/* ---------- what stands in the moon's way ----------
   The shadow map is drawn anew whenever she has walked eight metres or a door has opened, in the same frame as a picture.
   Everything near her in full detail would double the work of that one frame, and a hitch every few steps is felt more than
   a slow picture. A shadow is a silhouette at three centimetres to the texel, so houses, street lamps and the cathedral are
   drawn into it as one plain shell for each kind, all houses of a kind in a single call. The shells do not depend on where
   the camera looks, so nothing is missing from the map when she turns round. */
const casters = new THREE.Group();
casters.name = 'moonlight';
casters.visible = false;
scene.add(casters);

const snow = A.uniforms.uSnow.value;
/* the parts that throw a shadow, as bare positions: one shape for closed walls, one for whatever is a single sheet */
function shell(parts) {
  const sides = new Map();
  for (const [first, g] of parts) {
    if (!first.castShadow) continue;
    const side = first.material.shadowSide ?? first.material.side,
      list = sides.get(side) || [];
    list.push(g);
    sides.set(side, list);
  }
  return [...sides].map(([side, list]) => {
    const out = new Float32Array(list.reduce((n, g) => n + g.attributes.position.array.length, 0));
    let at = 0;
    for (const g of list) {
      const p = g.attributes.position.array,
        lie = g.attributes.aSnow?.array;
      for (let i = 0; i < p.length; i++) out[at++] = p[i] + (lie ? lie[i] * (snow - 1) : 0);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(out, 3));
    geometry.computeBoundingSphere();
    return { geometry, material: side === THREE.DoubleSide ? SHEET : WALL };
  });
}
const WALL = new THREE.MeshBasicMaterial(),
  SHEET = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function troop(parts, limit) {
  const places = new THREE.InstancedBufferAttribute(new Float32Array(limit * 16), 16).setUsage(THREE.DynamicDrawUsage);
  const meshes = shell(parts).map(({ geometry, material }) => {
    const m = new THREE.InstancedMesh(geometry, material, 0);
    m.instanceMatrix = places;
    m.castShadow = true;
    m.frustumCulled = false;
    casters.add(m);
    return m;
  });
  let n = 0;
  return {
    add(matrix) {
      matrix.toArray(places.array, n++ * 16);
    },
    commit() {
      for (const m of meshes) {
        m.count = n;
        m.visible = n > 0;
      }
      if (n) places.needsUpdate = true;
      n = 0;
    }
  };
}
/* close by the beams and sills count, farther off only the roofs */
const houses = houseShells.map(parts => troop(parts, HOUSES.length)),
  plain = houseShells.map((parts, v) =>
    troop(
      parts.map(([first], i) => [first, rows[v].forms[i][1]]),
      HOUSES.length
    )
  ),
  lamps = lampShells.map(parts => troop(parts, MAP.lampAnchors.length)),
  church = shell(churchShell).map(({ geometry, material }) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = true;
    m.position.copy(dom.position);
    casters.add(m);
    return m;
  });
const troops = [...houses, ...plain, ...lamps];
casters.traverse(o => {
  o.updateMatrix();
  o.updateMatrixWorld();
  o.matrixAutoUpdate = false;
});

const eye = new THREE.Matrix4(),
  at = new THREE.Vector3(),
  hidden = [],
  swapped = [];
/* does a ball stand in the box the moon looks through? */
function lit(x, y, z, r) {
  at.set(x, y, z).applyMatrix4(eye);
  return Math.abs(at.x) < TCFG.shadowRange + r && Math.abs(at.y) < TCFG.shadowRange + r;
}
const hide = o => {
  if (!o.visible) return;
  o.visible = false;
  hidden.push(o);
};
function muster() {
  const cam = moonL.shadow.camera;
  // as three.js is about to place it: from the lamp towards its target
  cam.position.setFromMatrixPosition(moonL.matrixWorld);
  cam.lookAt(at.setFromMatrixPosition(moonL.target.matrixWorld));
  eye.compose(cam.position, cam.quaternion, cam.scale).invert();
  for (const b of bands) hide(b.set);
  for (const h of HOUSES) {
    // an open house is itself: its roof is off and its door ajar
    if (h === P.active || h.restore || h.doorK > 0.01) continue;
    hide(h.node);
    if (!lit(h.x, h.H * 0.5, h.z, 9)) continue;
    const far = perf.tier === 2 || (h.x - player.x) ** 2 + (h.z - player.z) ** 2 > 19 ** 2;
    (far ? plain : houses)[h.v].add(h.node.matrixWorld);
  }
  for (const l of streetLamps) {
    hide(l.o);
    if (lit(l.it.x, 2.6, l.it.z, 3)) lamps[l.v].add(l.o.matrixWorld);
  }
  for (const t of troops) t.commit();
  const inside = P.dom || DU.interiorGroup.visible;
  for (const m of church) m.visible = !inside;
  if (!inside) hide(dom);
  hide(farDom);
  for (const list of [firTops, parkFirs])
    for (const [o, plain] of list) {
      if (o.geometry === plain) continue;
      swapped.push([o, o.geometry]);
      o.geometry = plain;
    }
  casters.visible = true;
}
function dismiss() {
  casters.visible = false;
  for (const o of hidden) o.visible = true;
  for (const [o, g] of swapped) o.geometry = g;
  hidden.length = swapped.length = 0;
}

/* The renderer asks for the shadows after it has listed what the picture will show, so nothing swapped here is seen. */
const moon = renderer.shadowMap,
  draw = moon.render;
moon.render = function (lights, sc, camera) {
  if (sc !== scene || !moon.enabled || !(moon.autoUpdate || moon.needsUpdate) || !lights.length)
    return draw.call(this, lights, sc, camera);
  muster();
  draw.call(this, lights, sc, camera);
  dismiss();
};
