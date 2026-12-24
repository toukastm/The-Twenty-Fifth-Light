import * as THREE from 'three';

/** a painted sheet (textures/masonry.js, texOf) as a texture */
export function toTexture({ image, srgb, clamp, two }) {
  const t = new THREE.CanvasTexture(image);
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (two) t.format = THREE.RGFormat;
  return t;
}
