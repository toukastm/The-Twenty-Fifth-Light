import * as THREE from 'three';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { MAT, MAT_CH, MAT_IN } from '../core/kit.js';
import { camera, canvas } from './renderer.js';
import { Vec } from './lighting.js';
import { dom } from '../world/landmark.js';
import { HOUSE_ROOT, archetypes } from '../world/houses.js';
import { CAM, P, player } from '../player/input.js';
import { TOUR } from '../spectacle/spectacle.js';

/* the round opening in walls that stand between the camera and someone indoors: x, y, depth, radius in pixels */
const wideClip = { value: new THREE.Vector4() },
  point = new Vec();
export function cutout() {
  point.set(player.x, player.y + P.baseShow + 1.04, player.z).applyMatrix4(camera.matrixWorldInverse);
  const depth = -point.z;
  point.applyMatrix4(camera.projectionMatrix);
  const W = canvas.width,
    H = canvas.height;
  wideClip.value.set(((point.x + 1) * W) / 2, ((point.y + 1) * H) / 2, depth - 0.48, 0);
  wideClip.value.w =
    (P.active || (P.region && P.region.doorK > 0.1)) && !TOUR.cam && CAM.fpK < 0.7
      ? Math.min(H * 0.38, (H * 1.18) / (Math.max(1, depth) * 2 * Math.tan((camera.fov * Math.PI) / 360)))
      : 0;
}
function installCut() {
  const done = new Set();
  function add(x) {
    const mat = x.material;
    if (
      !mat ||
      mat === MAT_CH ||
      mat === MAT ||
      mat === MAT_IN ||
      done.has(mat) ||
      mat.isShaderMaterial ||
      !mat.isMaterial
    )
      return;
    done.add(mat);
    const old = mat.onBeforeCompile,
      cache = mat.customProgramCacheKey();
    mat.onBeforeCompile = function (s, r) {
      old.call(this, s, r);
      s.uniforms.uReveal = wideClip;
      s.fragmentShader =
        'uniform vec4 uReveal;\n' +
        s.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
    if(uReveal.w>0.0 && 1.0/gl_FragCoord.w<uReveal.z){
     vec2 delta=(gl_FragCoord.xy-uReveal.xy)/uReveal.w;
     float a=length(delta*vec2(1.3,.89));
     float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
     if(a<.86+.19*threshold) discard;
    }`
        );
    };
    mat.customProgramCacheKey = () => cache + '|interiorLens';
  }
  for (const a of archetypes) a.traverse(add);
  dom.traverse(add);
  HOUSE_ROOT.traverse(o => {
    if (o.isMesh && !done.has(o.material)) add(o);
  });
}
installCut();
