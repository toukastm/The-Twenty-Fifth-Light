import * as THREE from 'three';
import '../world/houses.js'; // evaluation order: the loader awaits that module first
import { Batch, MAT_CH, R, TAU, rand } from '../core/kit.js';
import { scene } from '../world/map.js';
import { pavement } from '../world/streets.js';
import { dismiss, dyed, enlist, posed, unpick, upClose } from './people/crowd.js';
import { faceOf, paint, shapeOf } from './people/figure.js';
import { animate, newMotion } from './people/motion.js';
import { frame, newPose, solve } from './people/rig.js';
import { moonlight, shadowOf, shadowsBegin, shadowsEnd } from './people/shadows.js';
import { FACE_TEXEL, JOINT, SKULL } from './people/skeleton.js';

export { CHOIR_BEAT } from './people/motion.js';

/* ===== Christmas Town · townsfolk =====
   People are puppets: a felt head with glass eyes, knitted and tailored clothes, a skeleton of 31 joints. How they are
   modelled is in people/ (skeleton, clay, head, outfit, figure), what they are made of in people/fabric.js, how they move
   in people/rig.js and people/motion.js, and how two hundred of them are drawn in people/crowd.js. This module is what
   the rest of the town knows: a look, a Char, and everybody's list. */
export { HATS, SCARFS, randomLook } from './people/looks.js';

/* a small mesh put together from the shared shapes, cached by name (the wand's cartoons use it) */
const _gcache = new Map();
export function cmesh(key, build) {
  let g = _gcache.get(key);
  if (!g) {
    const b = new Batch();
    build(b);
    g = b.geo();
    _gcache.set(key, g);
  }
  return new THREE.Mesh(g, MAT_CH);
}

const headBox = new THREE.BoxGeometry(SKULL.rx * 2, SKULL.ry * 2, SKULL.rz * 2).translate(0, SKULL.y, SKULL.z);
/* The figure of one person. root stands on the ground and carries position, heading and size; body follows the chest
   (things in standing coordinates can be hung on it), head the head, handAnchor the right hand. */
export function buildChibi(look, p = {}) {
  const root = new THREE.Group(),
    body = new THREE.Group(),
    head = new THREE.Group(),
    headMesh = new THREE.Mesh(headBox),
    handAnchor = new THREE.Object3D();
  Object.assign(p, { root, body, head, headMesh, handAnchor });
  for (const o of [body, head, handAnchor]) o.matrixAutoUpdate = false;
  handAnchor.name = 'handAnchor';
  headMesh.visible = false; // only its box is ever asked for
  head.add(headMesh);
  root.add(body, head, handAnchor);
  /* limbs the game may hide or ask about; they have no meshes of their own */
  for (const k of ['armL', 'armR', 'footL', 'footR']) p[k] = { visible: true };
  p.rigPose = newPose();
  enlist(p);
  p.bodyMesh = p.mesh;
  body.add(p.mesh);
  wear(p, look);
  return p;
}
function wear(p, look) {
  p.look = look;
  p.shape = shapeOf(look);
  p.features = faceOf(look, p.shape);
  p.vital = look.vital ?? 1;
  paint(look, p.shape, p.tones);
  p.root.scale.setScalar(look.scale || 1);
  settle(p);
}
/* write the pose into the person's row and move what hangs on them */
function settle(p) {
  const f = (FACE_TEXEL + 1) * 4,
    out = p.rig,
    b = p.shape.body;
  solve(b, p.rigPose, out);
  const life = p.vital;
  out[f] = p.features.blush * (life < 1 ? 0.12 + 0.88 * life : 1) * (1 + 0.35 * Math.max(0, p.rigPose.smile - 0.5));
  out[f + 1] = p.features.age;
  out[f + 2] = p.features.freckles;
  out[f + 3] = p.cold || 0;
  out[f + 6] = p.snowOn || 0;
  frame(JOINT.chest, p.body.matrix, true);
  frame(JOINT.head, p.head.matrix, false);
  frame(JOINT.handR, p.handAnchor.matrix, false, 0, -0.07, 0.012);
  p.body.matrixWorldNeedsUpdate = p.head.matrixWorldNeedsUpdate = p.handAnchor.matrixWorldNeedsUpdate = true;
}

export const CHARS = [];
export class Char {
  constructor(look) {
    this.scale = look.scale || 1;
    this.r = 0.42 * this.scale;
    this.x = 0;
    this.z = 0;
    this.y = 0;
    this.vy = 0;
    this.yaw = 0;
    this.speed = 0;
    this.phase = rand() * TAU;
    this.t = rand() * 10;
    this.waveT = 0;
    this.happyT = 0;
    this.talkT = 0;
    this.blinkT = R(1, 4);
    this.hopT = 0;
    this.castT = 0;
    this.surprise = 0;
    this.pose = null;
    this.lod = 2;
    this.active = true;
    this.look_ = 0;
    this.lookW = 0;
    this.lookT = R(2, 6);
    this.tilt = 0;
    this.wt = R(0, 10);
    /* somewhere to look: a point in the town and how much it matters (0 … 1) */
    this.lookX = this.lookY = this.lookZ = this.lookK = 0;
    this.cold = 0; // 1 hugs itself and shivers
    this.snowOn = 0; // snow lying on hat and shoulders
    this.seated = false;
    this.sitY = 0.33; // how high the seat holds the hips
    this.lag = 0;
    this.motion = newMotion();
    buildChibi(look, this);
    scene.add(this.root);
    CHARS.push(this);
  }
  place(x, z, yaw) {
    this.x = x;
    this.z = z;
    if (yaw !== undefined) this.yaw = yaw;
    return this;
  }
  /* other clothes, the same person: nothing that hangs on them has to be moved */
  dress(look) {
    unpick(this);
    this.scale = look.scale || 1;
    this.r = 0.42 * this.scale;
    wear(this, look);
    dyed(this);
    posed(this);
  }
  /* 0 … 1: dissolve this one person */
  setFade(k) {
    this.rig[(FACE_TEXEL + 2) * 4 + 3] = k;
    posed(this);
  }
  update(dt, camD) {
    this.t += dt;
    const root = this.root;
    root.position.set(this.x, this.y + (this.lift || 0), this.z);
    root.rotation.y = this.yaw;
    this.lod = camD > 44 ? 0 : camD > 28 ? 1 : 2;
    if (this.toonUpd) {
      this.toonUpd(dt, this, camD > 44);
      return;
    }
    /* far away nobody can see a finger move: take fewer, longer steps */
    this.lag += dt;
    if (camD > 44 && this.lag < 0.09) return;
    const step = Math.min(this.lag, 0.12);
    this.lag = 0;
    animate(this, step, camD < 28);
    settle(this);
    posed(this);
    if (this.elsewhere()) upClose(this);
  }
  /* in a scene of their own rather than in the town */
  elsewhere() {
    let n = this.root;
    while (n.parent) n = n.parent;
    return n !== scene;
  }
  leave() {
    this.root.removeFromParent();
    dismiss(this);
  }
}

/* a matrix to work with, shared by whoever places footprints and hoofprints */
export const _sm = new THREE.Matrix4();

/* soft shadows under everyone (one instanced draw) */
export function updateShadows(extra) {
  shadowsBegin();
  const moon = moonlight();
  for (const c of CHARS) {
    if (!c.root.visible || c.lod === 0) continue;
    const y = c.lift || 0,
      up = 1 / (1 + c.y * 0.9);
    shadowOf(c.x, y + 0.019, c.z, c.scale * up, 0.42 * c.scale, 0.4 * c.scale, c.indoors ? 0 : moon * up, up);
  }
  for (const e of extra) shadowOf(e[0], pavement(e[0], e[1]) + 0.021, e[1], 1, e[2] * 0.62, e[3] * 0.62, 0, 0.8);
  shadowsEnd();
}
