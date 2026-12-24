import * as THREE from 'three';
import { ChristmasAssets } from '../registry.js';
import { Kit, TAU, placeAt } from '../core/geometry.js';
import { registerFactories } from '../core/runtime.js';
import { createHeroTree } from './fir.js';
import { createPlaza, createStreet, createStreetlamp, garland, lampLight, lampPart } from './paving-and-lamps.js';
const { PI, sin, cos } = Math;

/* ---------- Christmas square ---------- */

/** A ready-made Christmas square: hero tree ringed by eight lamps and light garlands, the four houses, the cathedral
   and a street leading in. Needs houses.js and cathedral.js as well. Every building stays reachable in userData.buildings.
   For the ground, use createSnowGround({ plaza: 25, flat: 34, roads: [square.userData.parts.street.userData.road] }) */
function createChristmasSquare({ treeDetail = 1, cathedralDetail = 0.5 } = {}) {
  const G = new THREE.Group(),
    put = (o, x, z, ry = 0) => {
      o.position.set(x, 0, z);
      o.rotation.y = ry;
      G.add(o);
      return o;
    };
  G.name = 'christmasSquare';
  const buildings = {
    cathedral: put(ChristmasAssets.createCologneCathedral({ detail: cathedralDetail }), 0, -56),
    fachwerkGable: put(ChristmasAssets.createFachwerkGable(), -22, 12, 1.2),
    stepGable: put(ChristmasAssets.createStepGable(), -24.5, 0, 1.35),
    bellGable: put(ChristmasAssets.createBellGable(), 24, 0.5, -1.35),
    cornerOriel: put(ChristmasAssets.createCornerOriel(), 22, 14, -1.15)
  };
  const tree = put(createHeroTree({ detail: treeDetail }), 0, 0);
  const k = new Kit(),
    top = [],
    n = 8;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * TAU) / n,
      x = sin(a) * 13.5,
      z = cos(a) * 13.5,
      dbl = i & 1;
    k.put(lampPart(dbl ? 'double' : 'single', dbl), placeAt(x, 0, z, { ry: a + PI / 2 }));
    top.push([x, dbl ? 4.1 : 3.34, z]);
    if (i % 2 === 0) {
      const l = lampLight(x, 3.7, z, 34);
      l.distance = 24;
      G.add(l);
    }
  }
  for (let i = 0; i < n; i++) garland(k, top[i], top[(i + 1) % n], { slack: 1.03, seed: i + 1, spacing: 0.4 });
  G.add(k.toGroup('squareLamps'));
  const street = createStreet({
    path: [
      [0, 24],
      [0.6, 33],
      [-0.8, 43],
      [0.4, 53]
    ],
    lamps: true,
    seed: 8,
    open: 'start'
  });
  G.add(street);
  G.userData = { type: 'set', title: 'Christmas square', forward: '+Z', height: 64, footprint: [60, 110], anchors: {} };
  Object.defineProperty(G.userData, 'buildings', { value: buildings, enumerable: false });
  Object.defineProperty(G.userData, 'parts', { value: { tree, street }, enumerable: false });
  return G;
}

/* ---------- Public API ---------- */
registerFactories({ createHeroTree, createStreetlamp, createStreet, createPlaza, createChristmasSquare });
