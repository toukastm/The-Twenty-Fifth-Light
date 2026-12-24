import * as THREE from 'three';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { IS_SMALL, TAU } from '../../core/kit.js';
import { canvas, renderer } from '../../engine/renderer.js';
import { W } from './air.js';

/* ---------- lamplight on the snow ----------
   Several hundred houses throw light on the ground, and none of them is a light source: their pools are drawn, seen from
   above, into one picture of the whole country, and the snow, the sea, the walls and the clouds look their light up in it.
   It is drawn again only while a window is coming on. */
const POOL = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uMap: W.uMap },
  vertexShader: `uniform vec4 uMap; attribute vec4 spot; attribute vec3 plot; attribute float aLit; varying vec2 vP; varying vec3 vK;
    void main(){ vK = vec3(plot.xy, aLit); vP = position.xy*34.0; float c = cos(plot.z), s = sin(plot.z);
      vec2 p = vec2(c*vP.x+s*vP.y, -s*vP.x+c*vP.y)+spot.xy; gl_Position = vec4((p-uMap.xy)*uMap.zw*2.0-1.0, 0.0, 1.0); if (aLit <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
  /* (TONE_MAPPING is of no concern here: these are amounts, not colours) */
  fragmentShader: `varying vec2 vP; varying vec3 vK;
    void main(){ vec2 q = abs(vP)-vK.xy; float d = length(max(q,0.0))+min(max(q.x,q.y),0.0);
      /* light leaves by the windows: brighter in front of them than at the corners */
      float side = q.x > q.y ? vP.y/vK.y : vP.x/vK.x, pane = .55+.45*cos(clamp(side,-1.3,1.3)*2.2);
      float pool = exp(-max(d,0.0)*.30)*mix(.8,pane,.7)*smoothstep(-2.5,0.0,d+.8), glow = exp(-dot(vP,vP)/420.0)*smoothstep(34.0,24.0,length(vP));
      gl_FragColor = vec4(pool*.72, glow*.42, 0.0, 1.0)*vec4(vK.zzz,1.0); }`
});
const clear = new THREE.Color(),
  eye = new THREE.Camera(); // the shader places everything itself
export const LIGHTMAP = {
  target: null,
  scene: null,
  dirty: true,
  build(name, houses, extent) {
    const w = name.W + 190,
      d = name.half * 2.48 + 190,
      px = Math.min(IS_SMALL ? 0.9 : 1.7, 2048 / w),
      cw = Math.round(w * px),
      ch = Math.round(d * px);
    W.uMap.value.set(-w / 2, -d / 2, 1 / w, 1 / d);
    this.target = new THREE.WebGLRenderTarget(cw, ch, { depthBuffer: false, generateMipmaps: true });
    this.target.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.target.texture.anisotropy = 4;
    W.tLight.value = this.target.texture;
    this.scene = new THREE.Scene();
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(2, 2),
      spot = new Float32Array(houses.length * 4),
      plot = new Float32Array(houses.length * 3);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    houses.forEach((h, i) => {
      const [ex, ez] = extent(h);
      spot.set([h.x, h.z, 0, 0], i * 4);
      plot.set([ex, ez, h.ry], i * 3);
    });
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4));
    g.setAttribute('plot', new THREE.InstancedBufferAttribute(plot, 3));
    this.lit = new THREE.InstancedBufferAttribute(new Float32Array(houses.length), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aLit', this.lit);
    g.instanceCount = houses.length;
    const m = new THREE.Mesh(g, POOL);
    m.frustumCulled = false;
    this.scene.add(m);
    W.tPlan.value = plan(houses, extent, w, d, cw, ch);
  },
  set(i, k) {
    if (this.lit.array[i] === k) return;
    this.lit.array[i] = k;
    this.lit.needsUpdate = this.dirty = true;
  },
  draw() {
    if (!this.dirty || !this.scene) return;
    this.dirty = false;
    const was = renderer.getRenderTarget(),
      a = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 1);
    renderer.clear();
    renderer.render(this.scene, eye);
    renderer.setClearColor(clear, a);
    renderer.setRenderTarget(was);
  }
};
/* a restored context has forgotten the picture */
canvas.addEventListener('webglcontextrestored', () => (LIGHTMAP.dirty = true));
/* What stands and what walks here leaves its mark on the snow. Red: the shade at the foot of a wall. Green: paths, trodden
   from door to door, because these people do visit one another. */
function plan(houses, extent, w, d, cw, ch) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d'),
    k = cw / w;
  c.width = cw;
  c.height = ch;
  g.fillStyle = '#000';
  g.fillRect(0, 0, cw, ch);
  g.globalCompositeOperation = 'lighter';
  g.setTransform(k, 0, 0, k, cw / 2, ch / 2);
  g.lineCap = 'round';
  for (const h of houses) {
    const near = [...h.n].sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
    for (const o of near.slice(0, 2)) {
      if (o.i < h.i && o.n.length && near.indexOf(o) === 1) continue;
      const mx = (h.x + o.x) / 2 + (o.z - h.z) * 0.18,
        mz = (h.z + o.z) / 2 - (o.x - h.x) * 0.18;
      for (const [width, a] of [
        [3.2, 0.22],
        [1.9, 0.38]
      ]) {
        g.strokeStyle = 'rgba(0,255,0,' + a + ')';
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(h.x, h.z);
        g.quadraticCurveTo(mx, mz, o.x, o.z);
        g.stroke();
      }
    }
  }
  for (const h of houses) {
    const [ex, ez] = extent(h);
    g.save();
    g.translate(h.x, h.z);
    g.rotate(-h.ry);
    for (let i = 0; i < 6; i++) {
      const o = 0.3 + i * 0.55;
      g.fillStyle = 'rgba(255,0,0,.16)';
      g.beginPath();
      g.roundRect(-ex - o, -ez - o, (ex + o) * 2, (ez + o) * 2, o + 0.4);
      g.fill();
    }
    g.fillStyle = 'rgba(0,255,0,.3)';
    g.beginPath();
    g.ellipse(0, 0, ex + 1.8, ez + 1.8, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}
