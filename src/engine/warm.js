import * as THREE from 'three';
import './lod.js'; // evaluation order: the loader awaits that module first
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import { scene } from '../world/map.js';
import { camera, renderer } from './renderer.js';
import { MEANS } from './post/means.js';
import { compileFor, forPicture, post } from './post/pipeline.js';
import { likenesses } from './lod.js';
import { tuneRooms } from '../audio/engine.js';
import { cutPatterns } from '../characters/people/crowd.js';
import { pictures } from './thrift.js';
import { SLEIGH } from '../spectacle/sleigh.js';
import { fadeEl } from '../story/dialogue.js';
import { MEM } from '../story/memory-stage.js';
import { WORLD } from '../story/chapters/flight.js';

/* ---------- the rehearsal ----------
   A shader, a picture or a shape that the graphics card has never seen costs a few milliseconds to a few tenths of a
   second the first time it is drawn, which is exactly when a chapter opens or a door does. So everything is drawn once,
   out of sight, a little at a time: while the cover is up, and then in the margins of the first minutes of play. */
const COVER = 11, // milliseconds of rehearsal in a frame of the cover, which is drawn twenty times a second
  PLAY = 2.5; // … and in a frame of the game
/* A software renderer would take longer to draw everything than to meet it. The laboratory is one, and rehearses only when a
   script asks for it, but then all of it, as on a real graphics card */
const lab = window.__TEST === 'lab',
  software = MEANS.software && !lab;

const WAIT = Symbol('wait'),
  corner = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }),
  hall = new THREE.Scene();
hall.matrixWorldAutoUpdate = false;
/* draw one thing under the lights of its own scene into a corner nobody sees, and if asked, its shadow */
function play(o, geometry, sc, cam, shadow = false) {
  const was = [o.visible, o.frustumCulled, o.geometry, renderer.autoClear, renderer.shadowMap.needsUpdate],
    lights = [];
  sc.traverseVisible(l => {
    if (l.isLight) lights.push(l);
  });
  hall.fog = sc.fog;
  hall.environment = sc.environment;
  hall.environmentIntensity = sc.environmentIntensity;
  hall.children = [...lights, o];
  o.visible = true;
  o.frustumCulled = false;
  if (geometry) o.geometry = geometry;
  renderer.shadowMap.needsUpdate = shadow;
  if (post.on) renderer.setRenderTarget(corner);
  else {
    // materials are compiled for the canvas they are shown on; the frame that follows paints over this one pixel
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 1, 1);
  }
  renderer.render(hall, cam);
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
  hall.children = [];
  [o.visible, o.frustumCulled, o.geometry, renderer.autoClear, renderer.shadowMap.needsUpdate] = was;
}

const drawable = o => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material && !Array.isArray(o.material);
/* every step ends with a yield, so that a frame can stop where it likes */
function* cast(sc, cam, guests = []) {
  const parts = new Map(); // one of each pair of surface and shape
  sc.traverse(o => {
    if (drawable(o) && o.material.visible) parts.set(o.material.id + ',' + (o.geometry?.id ?? ''), o);
  });
  const surfaces = new Set();
  for (const o of parts.values()) {
    if (surfaces.has(o.material)) continue;
    surfaces.add(o.material);
    forPicture(() => renderer.compile(o, cam, sc));
    yield;
  }
  for (const o of guests) {
    forPicture(() => renderer.compile(o, cam, sc));
    yield;
  }
  if (software) return; // drawing it would take longer than meeting it
  for (const o of parts.values()) {
    if (o.isSkinnedMesh) o.skeleton.update();
    play(o, null, sc, cam);
    yield;
  }
  /* shadows are drawn with surfaces of their own: one of each, and then the real shadow again */
  const veils = new Map();
  for (const o of parts.values())
    if (o.castShadow) veils.set((o.customDepthMaterial || o.material).id + ',' + !!o.isInstancedMesh, o);
  for (const o of veils.values()) {
    play(o, null, sc, cam, true);
    renderer.shadowMap.needsUpdate = true;
    yield;
  }
}
export function* programme() {
  yield* tuneRooms();
  yield* cutPatterns();
  for (const t of pictures) {
    renderer.initTexture(t);
    yield;
  }
  yield* cast(scene, camera);
  if (!software)
    for (const [o, g] of likenesses.pairs()) {
      play(o, g, scene, camera);
      yield;
    }
  /* the scenes of the story have lights of their own, and so need every surface they show prepared once more */
  let person;
  scene.traverse(o => {
    if (o.name === 'person') person ||= o;
  });
  for (const make of [MEM.premiere, late.DESK.premiere, () => (WORLD.build(), { scene: WORLD.S, camera: WORLD.cam })]) {
    // building one takes longer than a frame: while the cover is up, or behind a closed curtain, or not at all
    while (live.started && !(fadeEl.dataset.v > 0.98)) yield WAIT;
    const { scene: sc, camera: cam, guests = [] } = make();
    yield;
    yield* cast(sc, cam, [person, SLEIGH.root, ...guests]);
  }
}
let running = lab ? null : programme();
export const rehearsing = () => !!running;
/* called at the end of a frame, before the picture is drawn */
function warmStep() {
  if (!running || late.ALT) return;
  const until = performance.now() + (live.started ? PLAY : COVER);
  do {
    const { done, value } = running.next();
    if (value === WAIT) return;
    if (done) {
      running = null;
      corner.dispose();
      return;
    }
  } while (performance.now() < until);
}
/* for the laboratory: begin again, to be played in the margins of the frames that follow */
export function rehearse() {
  running = programme();
}
/* what the first picture needs, and no more: the rest comes while she reads the cover */
export function dressRehearsal() {
  const seen = new THREE.Object3D();
  scene.traverseVisible(o => {
    if (drawable(o)) seen.children.push(o);
  });
  return compileFor(scene, camera, seen);
}
provide({ warmStep });
