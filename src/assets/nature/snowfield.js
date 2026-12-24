import * as THREE from 'three';
import { textures } from '../textures/masonry.js';
import { SPARKLE_GLSL, uniforms } from '../materials/building.js';
import { registerFactories } from '../core/runtime.js';
import { skyUniforms } from './sky.js';

/* ---------- Snowfield ----------
   Open snow is never one white. It is blue where only the sky reaches it, it is combed by the wind, and where the light
   does strike it a few crystals answer. All of that is shading on one mesh; the mesh itself only carries the large forms. */
let material = null;
function fieldMaterial() {
  if (material) return material;
  const sn = textures.snow;
  material = new THREE.MeshStandardMaterial({
    map: sn.map,
    normalMap: sn.normalMap,
    roughnessMap: sn.orm,
    color: 0xdde4f5,
    normalScale: new THREE.Vector2(0.55, 0.55)
  });
  material.name = 'snowfield';
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uNoise: uniforms.uNoise, uAurora: skyUniforms.aurora });
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec2 cover; varying vec3 vSW; varying vec2 vCover; void main() {')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vSW = (modelMatrix*vec4(transformed,1.0)).xyz; vCover = cover;'
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vSW; varying vec2 vCover; uniform sampler2D uNoise; uniform float uAurora; float gStreet, gComb, gCrest; ${SPARKLE_GLSL}
        void main() {`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec4 big = texture2D(uNoise, vSW.xz*.0113), wide = texture2D(uNoise, vSW.xz*.0031+.2), mid = texture2D(uNoise, vSW.xz*.083+.4);
          /* old snow is a little grey, fresh snow a little blue, and nobody has walked where it is brightest */
          diffuseColor.rgb *= mix(vec3(.74,.77,.87), vec3(1.0,1.01,1.02), smoothstep(.3,.66,big.r*.5+wide.g*.3+mid.b*.2));
          diffuseColor.rgb *= mix(vec3(.4,.47,.62), vec3(1.0), vCover.x);
          /* far streets are not drawn; from the air they would leave the town without any, so their setts are painted here */
          gStreet = smoothstep(.35,.65,vCover.y)*smoothstep(.3,.62, mid.g*.55+big.b*.3+vCover.y*.34-.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.062,.06,.075)+.05*mid.r, gStreet*.86); }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { /* soft drifts, and over them ripples lying across the wind; both fade before they get too small to draw */
          vec2 p = vSW.xz, w = vec2(p.x*.83+p.y*.56, p.y*.83-p.x*.56), a = w*vec2(.021,.012), b = w*vec2(.19,.036); float near = 1.0-smoothstep(18.0,75.0,vFogDepth);
          float h = texture2D(uNoise,a).r, r = texture2D(uNoise,b).g, comb = (.22+.78*smoothstep(.34,.6,texture2D(uNoise,p*.017+.6).b))*near;
          vec2 s = vec2(texture2D(uNoise,a+vec2(.0117,0.0)).r-h, texture2D(uNoise,a+vec2(0.0,.0117)).r-h)*vec2(3.2,2.1) + vec2(texture2D(uNoise,b+vec2(.0039,0.0)).g-r, (texture2D(uNoise,b+vec2(0.0,.0039)).g-r)*.35)*7.5*comb;
          s = vec2(s.x*.83-s.y*.56, s.x*.56+s.y*.83)*(1.0-gStreet);
          gComb = comb*(1.0-gStreet); gCrest = r; normal = normalize(normal-mat3(viewMatrix)*vec3(s.x,0.0,s.y)); }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        /* what the moon does not reach is lit by the sky alone, and the sky is blue */
        reflectedLight.indirectDiffuse *= vec3(.80,.87,1.13)*mix(.62,1.0,vCover.x)*mix(1.0,.76+.44*smoothstep(.25,.75,gCrest),gComb);
        reflectedLight.indirectDiffuse += diffuseColor.rgb*vec3(.006,.05,.032)*uAurora;
        reflectedLight.directSpecular += reflectedLight.directDiffuse*sparkle(vSW)*7.0*(1.0-gStreet);`
      );
  };
  return material;
}

/** A sheet of snow over the grid lines xs × zs (ascending, in metres; closer together where the surface has more to say).
    height(x, z) → metres · cover(x, z) → [open sky 0…1, street 0…1] · within(x, z) → false leaves a cell out */
function createSnowfield({ xs, zs, height, cover, within = () => true }) {
  const W = xs.length,
    H = zs.length,
    p = new Float32Array(W * H * 3),
    n = new Float32Array(W * H * 3),
    uv = new Float32Array(W * H * 2),
    c = new Uint8Array(W * H * 2),
    ix = [];
  for (let j = 0, k = 0; j < H; j++)
    for (let i = 0; i < W; i++, k++) {
      p[k * 3] = xs[i];
      p[k * 3 + 1] = height(xs[i], zs[j]);
      p[k * 3 + 2] = zs[j];
      uv[k * 2] = xs[i] * 0.31;
      uv[k * 2 + 1] = zs[j] * 0.31;
      const [open, street] = cover(xs[i], zs[j]);
      c[k * 2] = open * 255;
      c[k * 2 + 1] = street * 255;
    }
  /* each cell is split along the diagonal that bends less; k = index of the height of its first corner */
  const bends = k => Math.abs(p[k] - p[k + W * 3 + 3]) <= Math.abs(p[k + 3] - p[k + W * 3]);
  const v = new THREE.Vector3();
  for (let j = 0, k = 0; j < H; j++)
    for (let i = 0; i < W; i++, k++) {
      const a = k - (i > 0 ? 1 : 0),
        b = k + (i < W - 1 ? 1 : 0),
        d = k - (j > 0 ? W : 0),
        e = k + (j < H - 1 ? W : 0);
      v.set(
        (p[a * 3 + 1] - p[b * 3 + 1]) / (p[b * 3] - p[a * 3]),
        1,
        (p[d * 3 + 1] - p[e * 3 + 1]) / (p[e * 3 + 2] - p[d * 3 + 2])
      )
        .normalize()
        .toArray(n, k * 3);
      if (i < W - 1 && j < H - 1 && within((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) {
        if (bends(k * 3 + 1)) ix.push(k, k + W, k + W + 1, k, k + W + 1, k + 1);
        else ix.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('cover', new THREE.BufferAttribute(c, 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, fieldMaterial());
  mesh.name = 'snowfield';
  mesh.receiveShadow = true;
  mesh.renderOrder = 60; // everything stands on it: drawn after, hardly any of it is painted twice
  /* the surface exactly as drawn, for feet and for everything that leaves a mark on it */
  const before = (lines, v) => {
    let a = 0,
      b = lines.length - 2;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (lines[m] <= v) a = m;
      else b = m - 1;
    }
    return a;
  };
  const heightAt = (x, z) => {
    const i = before(xs, x),
      j = before(zs, z),
      u = Math.min(1, Math.max(0, (x - xs[i]) / (xs[i + 1] - xs[i]))),
      w = Math.min(1, Math.max(0, (z - zs[j]) / (zs[j + 1] - zs[j]))),
      k = (j * W + i) * 3 + 1,
      a = p[k],
      b = p[k + 3],
      d = p[k + W * 3],
      e = p[k + W * 3 + 3];
    if (bends(k)) return u > w ? a + (b - a) * u + (e - b) * w : a + (d - a) * w + (e - d) * u;
    return u + w < 1 ? a + (b - a) * u + (d - a) * w : e + (d - e) * (1 - u) + (b - e) * (1 - w);
  };
  mesh.userData = { type: 'ground', title: 'Snowfield', heightAt };
  return mesh;
}

/** A low ring of shovelled snow in the same material, from radius r0 to r1 round (x, z). height(x, z) → metres */
function createSnowRing({ x = 0, z = 0, r0, r1, rings = 9, around = 72, height }) {
  const p = [],
    uv = [],
    c = [],
    ix = [],
    N = around + 1;
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i < N; i++) {
      const a = (i / around) * Math.PI * 2,
        r = r0 + ((r1 - r0) * j) / rings,
        px = x + Math.sin(a) * r,
        pz = z + Math.cos(a) * r;
      p.push(px, height(px, pz), pz);
      uv.push(px * 0.31, pz * 0.31);
      c.push(1, 0);
      if (i < around && j < rings) {
        const k = j * N + i;
        ix.push(k, k + N, k + 1, k + 1, k + N, k + N + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('cover', new THREE.Float32BufferAttribute(c, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  /* close the seam */
  const n = g.attributes.normal;
  for (let j = 0; j <= rings; j++) n.setXYZ(j * N + around, n.getX(j * N), n.getY(j * N), n.getZ(j * N));
  const m = new THREE.Mesh(g, fieldMaterial());
  m.receiveShadow = true;
  m.name = 'snowring';
  return m;
}
registerFactories({ createSnowfield, createSnowRing });
