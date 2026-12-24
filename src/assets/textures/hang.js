import * as THREE from 'three';

/** what a helper hands over is bare pixels; the renderer wants them framed */
export const framed = p => (p.data ? new ImageData(p.data, p.width, p.height) : p);
/** an empty texture for a kind of sheet: any of 'colour', 'clamp', 'two' (see textures/masonry.js, texOf) */
export function toTexture(kind) {
  const t = new THREE.Texture();
  t.wrapS = t.wrapT = kind.includes('clamp') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (kind.includes('colour')) t.colorSpace = THREE.SRGBColorSpace;
  if (kind.includes('two')) t.format = THREE.RGFormat;
  return t;
}
