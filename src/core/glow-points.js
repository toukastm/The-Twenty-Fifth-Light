import * as THREE from 'three';
import { _col, rand } from './kit.js';
import { TCFG } from './collision.js';

/* ---------- glow points (bulbs, lamp halos, stars on trees) ---------- */
export class GlowPoints {
  constructor() {
    this.p = [];
    this.c = [];
    this.s = [];
    this.ph = [];
  }
  add(x, y, z, col, size, phase) {
    _col.set(col);
    this.p.push(x, y, z);
    this.c.push(_col.r, _col.g, _col.b);
    this.s.push(size);
    this.ph.push(phase === undefined ? rand() : phase);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(this.ph, 1));
    g.computeBoundingSphere();
    const m = new THREE.Points(g, GLOW_MAT);
    m.frustumCulled = false;
    return m;
  }
}
export const GLOW_MAT = new THREE.ShaderMaterial({
  uniforms: {
    uT: { value: 0 },
    uScale: { value: 600 },
    uOn: { value: 1 },
    uBig: { value: 1 },
    uWave: { value: new THREE.Vector3(0, 0, 999) }
  },
  vertexShader: `attribute float size;attribute float phase;attribute vec3 color;uniform float uT,uScale,uOn,uBig;uniform vec3 uWave;varying vec3 vC;varying float vA;
  void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);float tw=phase<0.0?1.0:0.5+0.5*sin(uT*(1.2+fract(phase*7.13)*2.4)+phase*6.2832);
    float fog=exp(-${(TCFG.fogDensity * 1.05).toFixed(5)}*length(mv.xyz));float wd=uWave.z-length(position.xz-uWave.xy);vC=color*fog*(1.0+1.6*smoothstep(9.0,0.0,abs(wd-5.0)));vA=tw*uOn*smoothstep(0.0,9.0,wd);gl_PointSize=max(1.5,size*uBig*uScale/(-mv.z));gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying vec3 vC;varying float vA;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;
    float halo=pow(1.0-r,2.2);float core=smoothstep(0.32,0.0,r);
    #ifdef TONE_MAPPING
    gl_FragColor=vec4(vC*halo*vA*0.85+vec3(1.0,0.97,0.9)*core*vA*0.75,1.0);
    #else
    /* into the light buffer: a small, really bright filament. The bloom makes the halo, so only a trace of it is painted */
    gl_FragColor=vec4(vC*(halo*halo*0.35+core*3.2)*vA+vec3(1.0,0.9,0.75)*core*core*vA*0.8,1.0);
    #endif
    }`,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});

/* soft round texture used by snow, smoke, shadows */
export function softTex(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d', { willReadFrequently: true });
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}
