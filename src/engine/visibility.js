import * as THREE from 'three';
import { provide } from '../core/late.js';
import { hyp } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { camera } from './renderer.js';
import { dom } from '../world/landmark.js';
import { streetRoot } from '../world/streets.js';
import { forest } from '../world/forest.js';
import { PINE } from '../world/christmas-tree.js';
import { HOUSES } from '../world/houses.js';
import { parkConifers } from '../world/parks.js';
import { NPCS } from '../characters/townsfolk.js';
import { CAM, P, player } from '../player/input.js';
import { BUS } from '../world/bus.js';
import { TOUR } from '../spectacle/spectacle.js';
import { chooseDetail } from './lod.js';

const frustum = new THREE.Frustum(),
  frMatrix = new THREE.Matrix4(),
  spHere = new THREE.Sphere();
export function cullTown() {
  const eye = camera.position;
  if (BUS.g.visible && eye.y < 3.05 && hyp(BUS.x - eye.x, BUS.z - eye.z) < 2.99)
    BUS.g.visible = BUS.driver.root.visible = false;
  for (const n of NPCS) {
    if (!n.c.root.visible) continue;
    const c = n.c,
      y = eye.y - (c.lift || 0);
    if (y > -0.22 && y < 2.62 * c.scale && hyp(eye.x - c.x, eye.z - c.z) < 0.87 * c.scale) {
      c.root.visible = false;
      if (n.dog) n.dog.model.visible = n.dog.leash.visible = false;
    }
  }
  frustum.setFromProjectionMatrix(frMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const h of HOUSES) {
    const d = hyp(eye.x - h.x, eye.z - h.z);
    const close = d < 31,
      indoor = !!P.house && P.base < 8 && CAM.fpK < 0.2;
    spHere.center.set(h.x, h.H * 0.5, h.z);
    spHere.radius = 12;
    h.node.visible =
      h.near ||
      h === P.house ||
      !!h.restore ||
      (d < (indoor ? 29 : TOUR.cam ? 175 : TCFG.cull.house) && (close || frustum.intersectsSphere(spHere)));
  }
  spHere.center.set(0, 29, dom.position.z + 1);
  spHere.radius = 47;
  dom.visible = !!P.dom || (!(P.house && CAM.fpK < 0.3) && frustum.intersectsSphere(spHere));
  if (P.dom && P.base < 8 && P.region && Math.abs(player.z - dom.position.z) < 21) {
    for (const h of HOUSES) h.node.visible = false;
  }
  const indoor = (P.house && CAM.fpK < 0.25) || (P.dom && P.base < 6.1 && Math.abs(player.z - dom.position.z) < 21);
  streetRoot.visible = !indoor;
  PINE.visible = !indoor;
  parkConifers.visible = !indoor;
  if (indoor) {
    for (const h of HOUSES) if (h !== P.house) h.node.visible = false;
  }

  forest.visible = !P.house && !P.dom;
  chooseDetail(indoor);
}

/* reached from modules that load before this one */
provide({
  frustum,
  spHere
});
