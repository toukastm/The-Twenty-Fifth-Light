import { phoneScreen } from '../core/geometry.js';
import { drawBreed, paint, textures, weave } from './jobs.js';

/* A helper at a bench of its own. It gets one job at a time and hands back plain pixels and numbers, which change hands
   without being copied. */
const pixels = image => {
  const { data, width, height } =
    image instanceof ImageData
      ? image
      : image.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, image.width, image.height);
  return { data, width, height }; // an ImageData would be copied on the way
};

self.onmessage = ({ data }) => {
  if (data.phone !== undefined) {
    phoneScreen.matches = data.phone;
    weave();
    return;
  }
  const gives = new Set();
  let result;
  if (data.breed) {
    result = drawBreed(data.breed, data.quality, pixels);
    for (const p of result.pictures) gives.add(p.data.buffer);
    for (const g of Object.values(result.shapes)) for (const a of Object.values(g)) gives.add(a.array.buffer);
  } else {
    /* two surfaces may share a sheet; structured cloning keeps that */
    const sheets = new Map(),
      send = t => {
        if (!sheets.has(t)) {
          const image = pixels(t.image);
          gives.add(image.data.buffer);
          sheets.set(t, { ...t, image });
        }
        return sheets.get(t);
      };
    result = paint(data.job).map(name => [
      name,
      Object.fromEntries(Object.entries(textures[name]).map(([slot, t]) => [slot, send(t)]))
    ]);
  }
  self.postMessage(result, [...gives]);
};
