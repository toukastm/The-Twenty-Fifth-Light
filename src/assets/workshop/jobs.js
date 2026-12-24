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
/* What the jobs will deliver, known before anybody has lifted a brush, so that the materials can be mixed and the houses
   built at once. S: colours, relief, occlusion and roughness; R: the same with the height in the third channel;
   A: a cut-out sheet; G: colours and what glows. The foreman complains if something else arrives */
const S = { map: 'colour', normalMap: '', orm: 'two' },
  R = { map: 'colour', normalMap: '', orm: '' },
  A = { map: 'colour clamp', alphaMap: 'clamp two', normalMap: 'clamp', orm: 'clamp' },
  G = { map: 'colour', emissiveMap: 'colour' };
const plain =
  'barkSpruce barkBirch barkOak cast ribbon paper granite brickRed brickBrown sandstone rubble plaster timber paint clay ' +
  'snow lead fabric rug glaze ashlar carved pave';
export const PROMISED = {
  needles: A,
  twigs: A,
  fan: R,
  setts: R,
  moon: { map: 'clamp' },
  art: { map: 'colour' },
  interior: G,
  stained: G,
  rose: G,
  ...Object.fromEntries(plain.split(' ').map(name => [name, S]))
};
export const kindOf = ({ srgb, clamp, two }) =>
  [srgb && 'colour', clamp && 'clamp', two && 'two'].filter(Boolean).join(' ');
/** does job i and returns the names of what it has added to `textures`: sets of painted sheets */
export function paint(i) {
  const had = { ...textures };
  PAINTING[i][1]();
  return Object.keys(textures).filter(k => textures[k] !== had[k]);
}
export { drawBreed, textures };
