import './lod.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL } from '../core/kit.js';
import { MAP, TA } from '../core/collision.js';
import { CULL } from '../core/culling.js';
import { scene } from '../world/map.js';
import { camera, graphicsMode, perf, renderer, savedQ, startLevel } from './renderer.js';
import { A, Zoo } from './lighting.js';
import { LANDMARK } from '../world/landmark.js';
import { HOUSES, PERCHES, cathedral } from '../world/houses.js';
import { CATS, DOGS } from '../characters/animals.js';
import { P, player } from '../player/input.js';
import { musicUI } from '../audio/music.js';
import { updateHUD } from '../ui/hud.js';
import { refreshNear, trace } from '../player/navigation.js';
import { cover, firstOf, travel, treeLoc } from '../ui/places.js';
import { step } from './loop.js';

if (IS_SMALL) document.body.classList.add('small');
graphicsMode(savedQ, false);
startLevel();
refreshNear();
updateHUD();
musicUI();
cover();
travel(treeLoc);
cover();
step(0.016);
for (const b of [...[0, 1, 2, 3, 4].map(firstOf), cathedral]) trace(b);
TA.town = {
  perf,
  graphicsMode,
  MAP,
  HOUSES,
  DOGS,
  CATS,
  PERCHES,
  LANDMARK,
  scene,
  camera,
  renderer,
  CULL,
  assets: A,
  animalAssets: Zoo,
  cathedral,
  player,
  P
};
