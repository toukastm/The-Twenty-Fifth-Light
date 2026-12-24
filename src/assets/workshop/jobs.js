import {
  makeNoiseFields,
  texBrick,
  texClay,
  texInterior,
  texLead,
  texPaint,
  texPlaster,
  texRubble,
  texSandstone,
  texSnow,
  texTimber,
  textures
} from '../textures/masonry.js';
import { texBarks, texCast, texNeedles, texPaper, texRibbon } from '../textures/nature.js';
import { texFan, texGranite, texMoon, texSetts, texTwigs } from '../textures/street.js';
import { texArt, texFabric, texGlaze, texRug } from '../textures/interior.js';
import { texAshlar, texCarved, texPave, texStained } from '../textures/cathedral.js';
import { drawBreed } from '../animals/drawing.js';

/* Everything that is painted pixel by pixel while loading, as jobs that can be done in any order and on any bench: by the
   page itself, or by helpers beside it (bench.worker.js). All of them draw from the same woven noise. The longest come
   first, so that nobody is left with one at the end. */
export const weave = makeNoiseFields;
export const PAINTING = [
  ['Painting spruce needles', texNeedles],
  ['Laying fan setts', texFan],
  ['Frosting twigs', texTwigs],
  ['Growing bark', texBarks],
  ['Casting iron', texCast],
  ['Weaving ribbon', texRibbon],
  ['Printing gift wrap', texPaper],
  ['Laying staggered setts', texSetts],
  ['Quarrying granite', texGranite],
  ['Cratering the moon', texMoon],
  [
    'Firing red brick',
    () =>
      texBrick(
        'brickRed',
        [
          [158, 74, 52],
          [146, 66, 46],
          [172, 88, 62],
          [134, 58, 44],
          [164, 80, 50],
          [150, 62, 48]
        ],
        [158, 149, 136],
        1
      )
  ],
  [
    'Firing brown brick',
    () =>
      texBrick(
        'brickBrown',
        [
          [104, 66, 56],
          [92, 58, 52],
          [118, 74, 60],
          [84, 54, 50],
          [110, 62, 52],
          [98, 70, 62]
        ],
        [146, 138, 128],
        2
      )
  ],
  ['Cutting sandstone', texSandstone],
  [
    'Laying rubble',
    () =>
      texRubble(
        'rubble',
        8,
        [
          [150, 138, 120],
          [134, 124, 110],
          [164, 148, 124],
          [120, 112, 104],
          [156, 132, 108]
        ],
        7,
        21
      )
  ],
  ['Trowelling plaster', texPlaster],
  ['Hewing oak', texTimber],
  ['Brushing paint', texPaint],
  ['Firing roof tiles', texClay],
  ['Packing snow', texSnow],
  ['Beating lead', texLead],
  ['Lighting rooms', texInterior],
  [
    'Weaving linen and rugs',
    () => {
      texFabric();
      texRug(); // of the same linen
    }
  ],
  ['Glazing stove tiles', texGlaze],
  ['Hanging paintings', texArt],
  ['Dressing limestone', texAshlar],
  ['Carving stone', texCarved],
  ['Leading stained glass', texStained],
  ['Paving the nave', texPave]
];
/** does job i and returns the names of what it has added to `textures`: sets of painted sheets */
export function paint(i) {
  const had = new Set(Object.keys(textures));
  PAINTING[i][1]();
  return Object.keys(textures).filter(k => !had.has(k));
}
export { drawBreed, textures };
