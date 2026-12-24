import * as THREE from 'three';

/** what a helper hands over is bare pixels; the renderer wants them framed */
export const framed = p => (p.data ? new ImageData(p.data, p.width, p.height) : p);
/** a painted sheet (textures/masonry.js, texOf) as a texture */
export function toTexture({ image, srgb, clamp, two }) {
  const t = new THREE.CanvasTexture(framed(image));
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (two) t.format = THREE.RGFormat;
  return t;
}
