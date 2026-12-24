import * as THREE from 'three';
import { TAU, rng } from '../core/geometry.js';
import { makeCanvas } from '../textures/masonry.js';
import { uniforms } from '../materials/building.js';
import { registerFactories } from '../core/runtime.js';
import { SKY_BASE_GLSL, skyUniforms } from './sky.js';
const { sin, cos, min } = Math;

/* ---------- Pond ice ----------
   Black ice is a window with things frozen into it. One drawing carries the marks, a colour to each kind: red for
   cracks, green for what skates have scratched, blue for trapped bubbles. The shader looks at it several times along the
   refracted ray, so a crack is a sheet that goes down into the ice and the bubbles hang below the surface. */
function iceDrawing(S = 1024) {
  const c = makeCanvas(S),
    g = c.getContext('2d'),
    r = rng(4711),
    m = S / 2;
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  /* cracks: long ones that start at the bank, wander and fork */
  const crack = (x, y, a, len, w) => {
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < len; s += 9) {
      a += r(-0.24, 0.24);
      x += cos(a) * 9;
      y += sin(a) * 9;
      g.lineTo(x, y);
      if (len > 60 && r() < 0.055) {
        g.strokeStyle = `rgba(255,0,0,${min(1, 0.3 + w * 0.3)})`;
        g.lineWidth = w;
        g.stroke();
        crack(x, y, a + (r() < 0.5 ? 1 : -1) * r(0.45, 1.1), (len - s) * r(0.3, 0.7), w * 0.66);
        g.beginPath();
        g.moveTo(x, y);
      }
    }
    g.strokeStyle = `rgba(255,0,0,${min(1, 0.3 + w * 0.3)})`;
    g.lineWidth = w;
    g.stroke();
  };
  for (let i = 0; i < 11; i++) {
    const a = r(TAU);
    crack(m + cos(a) * m * 0.99, m + sin(a) * m * 0.99, a + Math.PI + r(-0.7, 0.7), S * r(0.35, 0.95), r(1.1, 2.4));
  }
  /* skates: big arcs with the turn of the town in them, a few figures of eight, one long stop */
  for (let i = 0; i < 130; i++) {
    const R = r(S * 0.06, S * 0.4),
      d = r(m * 0.72),
      a = r(TAU),
      t = r(TAU);
    g.strokeStyle = `rgba(0,255,0,${r(0.12, 0.5)})`;
    g.lineWidth = r(0.7, 1.5);
    g.beginPath();
    g.arc(m + cos(a) * d, m + sin(a) * d, R, t, t + r(0.35, 1.7));
    g.stroke();
  }
  for (const [x, y, q, t] of [
    [0.42, 0.55, 0.075, 0.4],
    [0.6, 0.4, 0.06, 1.7]
  ])
    for (let k = 0; k < 7; k++) {
      g.strokeStyle = 'rgba(0,255,0,.3)';
      g.lineWidth = 1.1;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * TAU,
          R = S * q * (1 + r(-0.012, 0.012) + k * 0.018),
          px = sin(a) * R * 1.7,
          py = sin(a * 2) * R * 0.85;
        g.lineTo(S * x + px * cos(t) - py * sin(t), S * y + px * sin(t) + py * cos(t));
      }
      g.stroke();
    }
  /* bubbles: columns of flat white discs, a colony here and there */
  for (let i = 0; i < 26; i++) {
    const a = r(TAU),
      d = Math.sqrt(r()) * m * 0.9,
      n = r.int(5, 34),
      w = r(8, 42);
    for (let k = 0; k < n; k++) {
      const q = r(1, 5.4) * (r() < 0.12 ? 1.8 : 1);
      g.fillStyle = `rgba(0,0,255,${r(0.25, 0.85)})`;
      g.beginPath();
      g.arc(m + cos(a) * d + (r() + r() - 1) * w, m + sin(a) * d + (r() + r() - 1) * w, q, 0, TAU);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 12;
  return t;
}

/** A round sheet of ice of the given radius, its surface at y = 0.
    ring = { radius, height, sag, spans, bulbs, colours, on } describes a festoon hung round it, whose lamps it mirrors;
    on is the uniform that dims them */
function createPondIce({ radius = 7, ring } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0, envMapIntensity: 1.5 }),
    own = {
      ...skyUniforms,
      uNoise: uniforms.uNoise,
      uTree: uniforms.uTree,
      uGlow: uniforms.uGlow,
      uIce: { value: iceDrawing() },
      uBulbs: { value: ring.colours.map(c => new THREE.Color(c)) },
      uBulbOn: ring.on,
      uCentre: { value: new THREE.Vector3() }
    };
  m.name = 'pond ice';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, own);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vSW; void main() {')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vSW = (modelMatrix*vec4(transformed,1.0)).xyz;'
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vSW; uniform sampler2D uIce,uNoise; uniform vec3 uBulbs[${ring.colours.length}],uCentre; uniform float uBulbOn,uTree,uGlow; ${SKY_BASE_GLSL}
        float gMatt, gFine; vec3 gLook;
        void main() {`
      )
      .replace(
        '#include <color_fragment>',
        `vec2 P = vSW.xz-uCentre.xz; gLook = normalize(vSW-cameraPosition); vec2 lean = gLook.xz/max(.22,-gLook.y)*.76/${(radius * 2).toFixed(3)}, u = P/${(radius * 2).toFixed(3)}+.5; float R = length(P)/${radius.toFixed(3)};
        vec3 top0 = texture2D(uIce,u).rgb; vec4 n1 = texture2D(uNoise,P*.045+.1), n2 = texture2D(uNoise,P*.23+.6);
        /* deep water in the middle, a pale shelf at the bank, and clouds where it froze slowly */
        vec3 c = mix(vec3(.010,.030,.046), vec3(.052,.115,.142), smoothstep(.45,1.0,R+(n1.r-.5)*.5)); c += vec3(.03,.05,.06)*smoothstep(.5,.85,n1.g)*(.4+.6*n2.r);
        float sheet = top0.r; for (int i = 1; i < 5; i++) { float f = float(i); sheet = max(sheet, texture2D(uIce,u+lean*f*.055,f*.55).r*(1.0-f*.19)); }
        c = mix(c, vec3(.34,.46,.52), min(1.0,sheet)*.62); c += vec3(.30,.38,.42)*(texture2D(uIce,u+lean*.30,1.0).b*.55+texture2D(uIce,u*1.0+lean*.62+.13,2.2).b*.3);
        /* the skin of it: scratches, and powder the wind has left */
        float drift = smoothstep(.56,.80,n1.b*.55+n2.g*.35+smoothstep(.72,1.02,R)*.52); gFine = top0.g; gMatt = clamp(drift+smoothstep(.86,1.0,R+(n2.r-.5)*.12)*.8,0.0,1.0);
        c = mix(c, vec3(.42,.5,.56), gFine*.5); diffuseColor.rgb = mix(c, vec3(.70,.76,.88), gMatt*.86);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor = clamp(.10+.16*n2.r+gFine*.5+gMatt*.8,.05,1.0);'
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { float h = n2.g, k = .0039; vec2 g = vec2(texture2D(uNoise,P*.23+.6+vec2(k,0.0)).g-h, texture2D(uNoise,P*.23+.6+vec2(0.0,k)).g-h); normal = normalize(normal-mat3(viewMatrix)*vec3(g.x,0.0,g.y)*(.22+gMatt)); }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        { /* the lights round the pond, found where the mirrored ray meets the wire they hang on, and drawn long as wet
             things draw them. No second picture of the town is needed for it */
          vec3 N = inverseTransformDirection(normal,viewMatrix), M = reflect(gLook,normalize(mix(vec3(0.0,1.0,0.0),N,.35))); M.y = max(M.y,.004); float F = .03+.97*pow(1.0-max(dot(-gLook,vec3(0.0,1.0,0.0)),0.0),4.0), clean = (1.0-gMatt)*(1.0-.5*gFine); vec3 seen = vec3(0.0);
          vec2 d = normalize(M.xz); float b = dot(P,d), W = ${ring.radius.toFixed(3)}, reach = -b+sqrt(max(0.0,b*b-dot(P,P)+W*W)); vec2 hit = P+d*reach; float y = M.y/length(M.xz)*reach;
          float turn = fract(atan(hit.y,hit.x)/6.28318)*${ring.spans.toFixed(1)}, span = fract(turn)*${ring.bulbs.toFixed(1)}, k = floor(span)+.5, lamp = mod(floor(span),${ring.colours.length.toFixed(1)}); vec3 hue = vec3(0.0); for (int i = 0; i < ${ring.colours.length}; i++) if (abs(float(i)-lamp) < .5) hue = uBulbs[i];
          vec2 off = vec2((span-k)*6.28318*W/${(ring.spans * ring.bulbs).toFixed(1)}, y-(${ring.height.toFixed(2)}-${ring.sag.toFixed(2)}*sin(k/${ring.bulbs.toFixed(1)}*3.14159))); float soft = 1.0+reach*.12;
          seen += hue*uBulbOn*(1.9*exp(-dot(off*vec2(13.0,2.7)/soft,off*vec2(13.0,2.7)/soft))+.2*exp(-dot(off*vec2(3.4,.95)/soft,off*vec2(3.4,.95)/soft)))/soft;
          /* beyond them the great tree, and lit windows low along the streets */
          vec2 home = normalize(-uCentre.xz); float side = dot(M.xz,vec2(-home.y,home.x)), up = M.y; float fir = step(0.0,dot(M.xz,home))*exp(-pow(side/max(.02,.15-up*.36),2.0)*1.6)*smoothstep(.44,.30,up);
          seen += vec3(1.0,.52,.16)*uTree*fir*(.10+.5*smoothstep(.55,.9,texture2D(uNoise,vec2(side*2.7,up*.7)).g));
          seen += vec3(1.0,.44,.13)*uGlow*exp(-pow((up-.055)/.05,2.0))*smoothstep(.52,.78,texture2D(uNoise,vec2(atan(M.x,M.z)*.62,.3)).g)*.55;
          seen += skyBase(M)*1.1; reflectedLight.directSpecular += seen*F*clean; }`
      );
  };
  const ice = new THREE.Mesh(new THREE.CircleGeometry(radius, 64).rotateX(-Math.PI / 2), m);
  ice.name = 'ice';
  ice.receiveShadow = true;
  ice.renderOrder = 61;
  ice.userData.place = (x, y, z) => {
    ice.position.set(x, y, z);
    own.uCentre.value.set(x, y, z);
    return ice;
  };
  return ice;
}

registerFactories({ createPondIce });
