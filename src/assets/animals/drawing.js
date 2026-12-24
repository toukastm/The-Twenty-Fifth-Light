import { buildAnatomy } from './anatomy.js';
import { SHEETS } from './breeds.js';
import { Builder, addCharts, addCurls, addLids, addTufts, addWet, buildCollar, paintCoat, paintWet } from './coat.js';

/* the part of a breed that is nothing but pixels and numbers, and nearly all of the work: done by a helper if there is one
   (workshop/foreman.js). `pixels` turns a canvas into something that can be handed over */
export function drawBreed(id, quality, pixels = canvas => canvas) {
  const sheet = SHEETS[id],
    A = buildAnatomy(sheet, quality),
    D = A.D,
    fur = new Builder(),
    wet = new Builder();
  if (!A.isCat) A.collar = buildCollar(A);
  addCharts(A, fur);
  addLids(A, fur);
  if (sheet.curls) addCurls(A, fur, sheet.curls * D.tufts);
  else addTufts(A, fur, (sheet.tufts || 0) * D.tufts);
  addWet(A, wet);
  const coat = paintCoat(A, D.atlas),
    w = paintWet(A);
  return {
    height: coat.height,
    pictures: [coat.colour, coat.relief, w.colour, w.relief, w.glow].map(pixels),
    shapes: { fur: fur.arrays(), wet: wet.arrays() }
  };
}
