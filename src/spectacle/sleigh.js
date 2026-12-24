import * as THREE from 'three';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { G, NI, TAU, clamp, lerp, mulberry32 } from '../core/kit.js';
import { scene } from '../world/map.js';
import { canvasTex } from '../world/christmas-tree.js';
import { CHARS, Char } from '../characters/character.js';
import { SANTA } from './route.js';

/* ---------- textures ---------- */
/* the special snow atlas: 0 six-pointed ice crystal, 1 winter petal, 2 golden star, 3 stardust glow */
export const SPX_ATLAS = canvasTex(256, 256, g => {
  g.clearRect(0, 0, 256, 256);
  g.save();
  g.translate(64, 64);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.shadowColor = 'rgba(255,255,255,.95)';
  g.shadowBlur = 9;
  for (let k = 0; k < 6; k++) {
    g.save();
    g.rotate((k * Math.PI) / 3);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -52);
    g.stroke();
    g.lineWidth = 3.5;
    for (const [y, l] of [
      [-20, 15],
      [-34, 12],
      [-46, 7]
    ]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(-l, y - l * 0.85);
      g.moveTo(0, y);
      g.lineTo(l, y - l * 0.85);
      g.stroke();
    }
    g.restore();
  }
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, 0, 8, 0, TAU);
  g.fill();
  g.restore();
  g.save();
  g.translate(192, 64);
  const pg = g.createRadialGradient(0, 8, 4, 0, 0, 52);
  pg.addColorStop(0, 'rgba(255,255,255,1)');
  pg.addColorStop(0.7, 'rgba(255,255,255,.9)');
  pg.addColorStop(1, 'rgba(255,255,255,.55)');
  g.fillStyle = pg;
  g.shadowColor = 'rgba(255,255,255,.8)';
  g.shadowBlur = 8;
  g.beginPath();
  g.moveTo(0, 48);
  g.bezierCurveTo(-46, 22, -40, -34, -12, -46);
  g.lineTo(0, -34);
  g.lineTo(12, -46);
  g.bezierCurveTo(40, -34, 46, 22, 0, 48);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 40);
  g.lineTo(0, -20);
  g.stroke();
  g.restore();
  g.save();
  g.translate(64, 192);
  g.shadowColor = 'rgba(255,255,255,1)';
  g.shadowBlur = 14;
  g.fillStyle = '#fff';
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU - Math.PI / 2,
      r = k % 2 ? 14 : 50;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  const cg = g.createRadialGradient(0, 0, 0, 0, 0, 30);
  cg.addColorStop(0, 'rgba(255,255,255,1)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = cg;
  g.beginPath();
  g.arc(0, 0, 30, 0, TAU);
  g.fill();
  g.restore();
  g.save();
  g.translate(192, 192);
  const sg = g.createRadialGradient(0, 0, 0, 0, 0, 50);
  sg.addColorStop(0, 'rgba(255,255,255,1)');
  sg.addColorStop(0.18, 'rgba(255,255,255,.9)');
  sg.addColorStop(0.45, 'rgba(255,255,255,.25)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sg;
  g.beginPath();
  g.arc(0, 0, 50, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(-1.5, -40, 3, 80);
  g.fillRect(-40, -1.5, 80, 3);
  g.restore();
});

/* ---------- modelling ----------
   Everything here is one toy, so it is one material: paint, gilding, velvet, fur and horn differ only in four numbers per
   vertex (`surf`: roughness, metal, own light, fluff). A reindeer's body is one draw call, and so is the whole sleigh. */
function toyMaterial(o) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...o });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf; varying vec3 vToy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vToy = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSurf; varying vec3 vToy;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { /* the nap of fur and velvet: short strokes that catch the light unevenly */
          vec3 q = vToy*vec3(46.0,46.0,17.0); float n = fract(sin(dot(floor(q),vec3(12.9,78.2,37.7)))*4375.5), k = vSurf.w*clamp(1.0-length(fwidth(q))*.6,0.0,1.0);
          diffuseColor.rgb *= 1.0+(n-.5)*.34*k; }`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb*vSurf.z;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        { float rim = pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),2.6)*vSurf.w; reflectedLight.indirectDiffuse *= 1.0+rim*2.2; reflectedLight.directDiffuse *= 1.0+rim*.9; }`
      );
  };
  m.customProgramCacheKey = () => 'toy';
  return m;
}
const PAINT = [0.24, 0.1, 0, 0],
  GILT = [0.27, 1, 0.03, 0],
  VELVET = [0.9, 0, 0, 0.9],
  FUR = [0.92, 0, 0, 1],
  HORN = [0.55, 0, 0, 0],
  GLOSS = [0.12, 0, 0, 0],
  CLOTH = [0.85, 0, 0, 0.35],
  _c = new THREE.Color(),
  _p = new THREE.Vector3(),
  _e = new THREE.Euler(),
  _qt = new THREE.Quaternion(),
  _sc = new THREE.Vector3(),
  _mx = new THREE.Matrix4(),
  _nm = new THREE.Matrix3();
class Toy {
  p = [];
  n = [];
  c = [];
  s = [];
  /** colour: a hex number, or (x, y, z, normal) => hex number, in the part's own coordinates */
  add(geo, colour, surf, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const P = geo.attributes.position,
      N = geo.attributes.normal;
    _mx.compose(_p.set(x, y, z), _qt.setFromEuler(_e.set(rx, ry, rz)), _sc.set(sx, sy, sz));
    _nm.getNormalMatrix(_mx);
    for (let i = 0; i < P.count; i++) {
      _p.fromBufferAttribute(N, i);
      _c.set(typeof colour === 'function' ? colour(P.getX(i), P.getY(i), P.getZ(i), _p) : colour);
      _p.applyMatrix3(_nm).normalize().toArray(this.n, this.n.length);
      _p.fromBufferAttribute(P, i).applyMatrix4(_mx).toArray(this.p, this.p.length);
      _c.toArray(this.c, this.c.length);
      this.s.push(...surf);
    }
    return this;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(this.s, 4));
    return new THREE.Mesh(g, mat);
  }
}
/* a skin over a row of ovals: [x, y, z, half width, half height]. `up` is which way the ovals' height points */
function loft(rings, seg = 16, steps = 4, up = [0, 1, 0]) {
  const R = [],
    cr = (a, b, c, d, t) =>
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < steps; k++)
      R.push(
        rings[i].map((_, q) =>
          cr(
            rings[Math.max(0, i - 1)][q],
            rings[i][q],
            rings[i + 1][q],
            rings[Math.min(rings.length - 1, i + 2)][q],
            k / steps
          )
        )
      );
  R.push(rings[rings.length - 1]);
  const p = [],
    ix = [],
    t = new THREE.Vector3(),
    side = new THREE.Vector3(),
    top = new THREE.Vector3(),
    U = new THREE.Vector3(...up);
  R.forEach((r, i) => {
    const a = R[Math.max(0, i - 1)],
      b = R[Math.min(R.length - 1, i + 1)];
    t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    side.crossVectors(U, t).normalize();
    top.crossVectors(t, side);
    for (let j = 0; j < seg; j++) {
      const g = (j / seg) * TAU,
        x = Math.cos(g) * Math.max(0.001, r[3]),
        y = Math.sin(g) * Math.max(0.001, r[4]);
      p.push(r[0] + side.x * x + top.x * y, r[1] + side.y * x + top.y * y, r[2] + side.z * x + top.z * y);
      if (i < R.length - 1) {
        const q = i * seg + j,
          w = i * seg + ((j + 1) % seg);
        ix.push(q, w, q + seg, w, w + seg, q + seg);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
/* a round, tapering twig through some points */
const twig = (pts, r0, r1, seg = 6, up = [0, 0, 1]) =>
  loft(
    pts.map((q, i) => {
      const r = lerp(r0, r1, i / (pts.length - 1));
      return [...q, r, r];
    }),
    seg,
    3,
    up
  );
/* a stuffed box: flat in the middle, round at every edge */
function cushion(w, h, d, round = 0.42, n = 7) {
  const g = new THREE.BoxGeometry(2, 2, 2, n, n, n),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    _p.fromBufferAttribute(P, i);
    const l = (Math.abs(_p.x) ** 5 + Math.abs(_p.y) ** 5 + Math.abs(_p.z) ** 5) ** 0.2;
    _p.multiplyScalar(lerp(1, 1 / l, round * 2));
    P.setXYZ(i, (_p.x * w) / 2, (_p.y * h) / 2, (_p.z * d) / 2);
  }
  g.computeVertexNormals();
  return NI(g);
}
const BALL = NI(new THREE.SphereGeometry(1, 16, 11)),
  BEAD = NI(new THREE.SphereGeometry(1, 9, 6)),
  ring = (tube, arc = TAU) => NI(new THREE.TorusGeometry(1, tube, 6, 20, arc));

/* ---------- a reindeer ----------
   `young` is the fawn: a big head on a small neck, long lashes, buds where the antlers will be, last summer's spots still on
   its back. `lead` has the nose. The parts that move are groups of their own (head, neck, four hips, four knees); the
   harness is one mesh that can be left off. */
const COAT = { back: 0x6e4028, side: 0x99623d, pale: 0xe6cba6, sock: 0xf0e2cc, dark: 0x3a241a };
const _a = new THREE.Color(),
  _b = new THREE.Color();
const blendHex = (a, b, k) =>
  _a
    .set(a)
    .lerp(_b.set(b), clamp(k, 0, 1))
    .getHex();
const HALO = canvasTex(64, 64, g => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 10; i++)
    r.addColorStop(i / 10, 'rgba(255,255,255,' + (Math.exp(-i * 0.46) * (1 - i / 10)).toFixed(3) + ')');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});
/** how bright the nose is; the halo is only the breath of light around it. k: 1 at rest */
export function noseGlow(d, k, fade = 1) {
  d.nose.material.emissiveIntensity = 0.6 * k;
  d.glow.material.opacity = 0.5 * k * fade;
  d.glow.scale.setScalar(0.42 + 0.2 * k);
}
export function makeDeer({ lead = false, young = false, mat = toyMaterial() } = {}) {
  const g = new THREE.Group(),
    bod = new THREE.Group(),
    r = mulberry32(young ? 7 : 5);
  g.add(bod);
  const spots = [];
  for (let i = 0; i < 26; i++) spots.push([(r() - 0.5) * 0.7, r() * 1.2 - 0.62, 0.028 + r() * 0.022]);
  const coat = (x, y, z, n) => {
    const under = clamp(-n.y * 1.5 + 0.12, 0, 1),
      top = clamp(n.y * 1.3 - 0.1, 0, 1);
    let c = blendHex(blendHex(COAT.side, COAT.back, top), COAT.pale, under);
    if (z < -0.6) c = blendHex(c, COAT.pale, (-0.6 - z) * 7);
    if (young && n.y > 0.1) for (const s of spots) if (Math.hypot(s[0] - x, s[1] - z) < s[2]) return COAT.sock;
    return c;
  };
  const body = new Toy();
  body.add(
    loft(
      [
        [0, 1.13, -0.79, 0.03, 0.04],
        [0, 1.13, -0.74, 0.2, 0.22],
        [0, 1.11, -0.56, 0.35, 0.35],
        [0, 1.06, -0.25, 0.39, 0.37],
        [0, 1.05, 0.06, 0.38, 0.38],
        [0, 1.09, 0.34, 0.37, 0.42],
        [0, 1.15, 0.54, 0.3, 0.38],
        [0, 1.2, 0.67, 0.16, 0.24],
        [0, 1.21, 0.72, 0.03, 0.05]
      ],
      young ? 34 : 22,
      young ? 6 : 4
    ),
    coat,
    FUR
  );
  /* shoulders and haunches, so the legs grow out of something */
  for (const s of [-1, 1]) {
    body.add(BALL, coat, FUR, s * 0.21, 1.0, 0.36, 0.17, 0.27, 0.2);
    body.add(BALL, coat, FUR, s * 0.21, 1.0, -0.44, 0.19, 0.3, 0.24);
  }
  /* a white scut, and the thick pale fur at the chest */
  body.add(
    loft(
      [
        [0, 1.24, -0.72, 0.05, 0.05],
        [0, 1.34, -0.84, 0.1, 0.08],
        [0, 1.46, -0.86, 0.07, 0.05],
        [0, 1.52, -0.82, 0.01, 0.01]
      ],
      10
    ),
    COAT.sock,
    FUR
  );
  body.add(BALL, COAT.pale, FUR, 0, 1.2, 0.5, 0.2, 0.27, 0.23);
  for (let i = 0; i < 13; i++) {
    const u = (i % 7) / 6 - 0.5,
      low = i > 6;
    body.add(
      BEAD,
      i % 2 ? COAT.sock : COAT.pale,
      FUR,
      u * (low ? 0.24 : 0.34),
      low ? 0.98 : 1.09,
      (low ? 0.6 : 0.64) - Math.abs(u) * 0.22,
      0.045,
      0.12,
      0.045,
      0.3,
      0,
      u * 0.9
    );
  }
  bod.add(body.mesh(mat));

  /* the neck follows the head wherever it goes: see aimNeck */
  const neck = new THREE.Group(),
    nk = new Toy();
  nk.add(
    loft(
      [
        [0, -0.12, 0, 0.26, 0.28],
        [0, 0.14, 0.0, 0.2, 0.22],
        [0, 0.42, 0.0, 0.155, 0.17],
        [0, 0.7, 0, 0.15, 0.16],
        [0, 0.8, 0, 0.05, 0.05]
      ],
      16,
      4,
      [0, 0, 1]
    ),
    (x, y, z) => blendHex(COAT.side, z > 0 ? COAT.pale : COAT.back, Math.abs(z) * 5 - 0.1),
    FUR
  );
  nk.add(BALL, COAT.pale, FUR, 0, 0.26, 0.09, 0.12, 0.3, 0.1);
  neck.position.set(0, 1.26, 0.42);
  neck.add(nk.mesh(mat));
  bod.add(neck);

  const head = new THREE.Group(),
    hd = new Toy();
  head.position.set(0, 1.78, 0.78);
  bod.add(head);
  const short = young ? 0.84 : 1;
  hd.add(
    loft(
      [
        [0, 0.0, -0.27, 0.03, 0.03],
        [0, 0.01, -0.22, 0.17, 0.17],
        [0, 0.03, -0.06, 0.255, 0.25],
        [0, 0.02, 0.1, 0.235, 0.225],
        [0, -0.04, 0.25 * short, 0.165, 0.16],
        [0, -0.075, 0.38 * short, 0.145, 0.13],
        [0, -0.085, 0.47 * short, 0.115, 0.105],
        [0, -0.085, 0.52 * short, 0.03, 0.03]
      ],
      22
    ),
    (x, y, z, n) =>
      blendHex(
        blendHex(COAT.side, COAT.back, n.y * 0.9 - 0.2),
        COAT.pale,
        (z / short - 0.24) * 6 + clamp(-n.y, 0, 1) * 0.8
      ),
    FUR
  );
  const ez = young ? 0.13 : 0.12,
    er = young ? 0.078 : 0.056;
  for (const s of [-1, 1]) {
    hd.add(BALL, COAT.pale, FUR, s * 0.172, 0.045, ez, er * 1.35, er * 1.45, er * 1.2, 0, s * 0.6);
    hd.add(BALL, 0x120b08, GLOSS, s * 0.196, 0.05, ez + 0.03, er, er * 1.16, er, 0, s * 0.6);
    hd.add(BEAD, 0xffffff, [0.3, 0, 0.55, 0], s * 0.212, 0.082, ez + 0.03 + er * 0.72, er * 0.27);
    hd.add(BEAD, 0xcfe0ff, [0.3, 0, 0.2, 0], s * 0.236, 0.03, ez + 0.03 + er * 0.56, er * 0.14);
    /* lid and lashes */
    hd.add(
      ring(0.1, Math.PI),
      COAT.dark,
      CLOTH,
      s * 0.196,
      0.052,
      ez + 0.03,
      er * 1.06,
      er * 1.22,
      er * 1.02,
      0.1,
      s * 0.98
    );
    hd.add(BEAD, 0xe08a72, FUR, s * 0.152, -0.05, 0.22 * short, 0.045, 0.032, 0.03);
    hd.add(
      loft(
        [
          [0, 0, 0, 0.03, 0.02],
          [s * 0.1, 0.05, -0.01, 0.075, 0.03],
          [s * 0.22, 0.08, -0.02, 0.07, 0.025],
          [s * 0.33, 0.06, -0.02, 0.012, 0.01]
        ],
        12,
        4,
        [0, 0.3, 1]
      ),
      (x, y, z, n) => (n.z > 0.35 ? 0xd9a184 : COAT.side),
      FUR,
      s * 0.2,
      0.12,
      -0.08,
      young ? 1.18 : 1
    );
    /* antlers: one beam that sweeps back and up, and the tines that grow forward from it */
    const A_ = young
      ? [
          [
            [0, 0, 0],
            [s * 0.03, 0.1, -0.03],
            [s * 0.07, 0.19, -0.03]
          ],
          [
            [s * 0.03, 0.09, -0.03],
            [s * 0.02, 0.15, 0.04]
          ]
        ]
      : [
          [
            [0, 0, 0],
            [s * 0.1, 0.17, -0.1],
            [s * 0.26, 0.38, -0.13],
            [s * 0.3, 0.6, -0.02],
            [s * 0.24, 0.78, 0.1]
          ],
          [
            [s * 0.03, 0.05, -0.03],
            [s * 0.05, 0.13, 0.12],
            [s * 0.03, 0.22, 0.22]
          ],
          [
            [s * 0.21, 0.31, -0.13],
            [s * 0.2, 0.42, 0.02],
            [s * 0.14, 0.53, 0.1]
          ],
          [
            [s * 0.29, 0.47, -0.09],
            [s * 0.39, 0.56, -0.12],
            [s * 0.45, 0.68, -0.08]
          ],
          [
            [s * 0.3, 0.62, 0],
            [s * 0.36, 0.72, 0.06],
            [s * 0.36, 0.82, 0.12]
          ]
        ];
    A_.forEach((q, i) => {
      const w = young ? 0.034 : i ? 0.024 : 0.042;
      hd.add(
        twig(q, w, w * (young ? 0.72 : 0.4)),
        (x, y) => blendHex(0x8a6a48, 0xefe0c0, y * (young ? 5 : 1.6)),
        young ? FUR : HORN,
        s * 0.1,
        0.22,
        -0.07
      );
    });
  }
  /* a small smile */
  hd.add(ring(0.09, 2.2), 0x4a2a20, CLOTH, 0, -0.1, 0.475 * short, 0.06, 0.05, 0.05, 0.25, 0, -2.67);
  for (let i = 0; i < 5; i++)
    hd.add(G.coneL, COAT.back, FUR, (i - 2) * 0.05, 0.27, -0.04, 0.045, 0.14, 0.04, -0.5, 0, (2 - i) * 0.3);
  if (!lead) hd.add(BALL, 0x1a1210, GLOSS, 0, -0.045, 0.5 * short, 0.062, 0.048, 0.045);
  const face = hd.mesh(mat);
  head.add(face);
  if (young) head.scale.setScalar(1.22);

  let glow = null,
    nose = null;
  if (lead) {
    nose = new THREE.Mesh(
      BALL,
      new THREE.MeshStandardMaterial({ color: 0x900a04, emissive: new THREE.Color(1, 0.02, 0.006), roughness: 0.3 })
    );
    nose.position.set(0, -0.035, 0.52 * short);
    nose.scale.set(0.074, 0.068, 0.066);
    nose.name = 'nose';
    glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: HALO,
        color: new THREE.Color(1, 0.05, 0.02),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true
      })
    );
    glow.position.set(0, -0.035, 0.6 * short);
    head.add(nose, glow);
  }

  /* what they wear: a red cloth with a gilt hem, a collar of bells, a bridle */
  const tk = new Toy(),
    cloth = (x, y, z) => (Math.abs(z + 0.05) > 0.3 || Math.abs(x) > 0.36 ? 0xd9a441 : 0x961a1f);
  tk.add(saddleCloth(), cloth, [0.8, 0, 0, 0.5]);
  tk.add(ring(0.05), 0x8e1a1e, PAINT, 0, 1.1, 0.0, 0.4, 0.4, 1.1, 0, 0, 0);
  tk.add(ring(0.2), 0xb0262a, CLOTH, 0, 1.33, 0.49, 0.235, 0.25, 0.26, -0.98 + Math.PI / 2 - 0.55);
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.44;
    tk.add(BEAD, 0xf0c050, GILT, Math.sin(a) * 0.27, 1.27 - Math.cos(a) * 0.06, 0.5 + Math.cos(a) * 0.22, 0.05);
  }
  /* the traces belong to those who pull; the fawn only leads */
  if (!young)
    for (const s of [-1, 1])
      tk.add(
        twig(
          [
            [s * 0.36, 1.1, 0.1],
            [s * 0.42, 1.06, -0.4],
            [s * 0.34, 1.05, -0.9]
          ],
          0.018,
          0.018,
          6,
          [0, 1, 0]
        ),
        0x5a2a1c,
        PAINT
      );
  const harness = tk.mesh(mat);
  bod.add(harness);
  const br = new Toy();
  br.add(ring(0.075), 0xb0262a, PAINT, 0, -0.07, 0.33 * short, 0.163, 0.152, 0.17, 0.12);
  br.add(ring(0.055), 0xb0262a, PAINT, 0, 0.02, -0.06, 0.263, 0.256, 0.26, 0.5);
  for (const s of [-1, 1]) br.add(BEAD, 0xf0c050, GILT, s * 0.165, -0.07, 0.33 * short, 0.03);
  const bridle = br.mesh(mat);
  head.add(bridle);

  const legs = [];
  for (const [x, z, ph] of [
    [-0.2, 0.38, 0],
    [0.2, 0.38, 0.5],
    [-0.2, -0.42, 2.2],
    [0.2, -0.42, 2.7]
  ]) {
    const hip = new THREE.Group(),
      knee = new THREE.Group(),
      up = z > 0 ? LEG.fore : LEG.hind;
    hip.position.set(x, 0.95, z);
    knee.position.y = -0.48;
    hip.add(new THREE.Mesh(up.geometry, mat), knee);
    knee.add(new THREE.Mesh(LEG.shin.geometry, mat));
    bod.add(hip);
    legs.push({ hip, knee, ph });
  }
  const d = { g, bod, head, legs, glow, nose, neck, mat, tack: [harness, bridle] };
  aimNeck(d);
  if (lead) noseGlow(d, 1);
  return d;
}
/** turn and stretch the neck from the shoulders to wherever the head is now */
export function aimNeck(d) {
  const y = d.head.position.y - d.neck.position.y,
    z = d.head.position.z - 0.06 - d.neck.position.z;
  d.neck.rotation.x = Math.atan2(z, y);
  d.neck.scale.y = Math.hypot(y, z) / 0.62;
}
/* the same four bones for all of them */
const LEG = (() => {
  const upper = w => {
      const t = new Toy();
      t.add(
        loft(
          [
            [0, 0.12, 0, 0.05, 0.06],
            [0, 0.04, 0, 0.12 * w, 0.14 * w],
            [0, -0.14, 0, 0.1 * w, 0.125 * w],
            [0, -0.34, 0, 0.07, 0.075],
            [0, -0.5, 0, 0.062, 0.066],
            [0, -0.55, 0, 0.02, 0.02]
          ],
          14,
          3,
          [0, 0, 1]
        ),
        COAT.side,
        FUR
      );
      return t.mesh();
    },
    s = new Toy();
  s.add(
    loft(
      [
        [0, 0.04, 0, 0.03, 0.03],
        [0, 0, 0, 0.062, 0.066],
        [0, -0.18, 0, 0.045, 0.05],
        [0, -0.32, 0, 0.052, 0.056],
        [0, -0.38, 0.01, 0.07, 0.075],
        [0, -0.4, 0.01, 0.03, 0.03]
      ],
      12,
      3,
      [0, 0, 1]
    ),
    (x, y) => blendHex(COAT.dark, COAT.sock, -y * 5 - 0.7),
    FUR
  );
  for (const x of [-0.034, 0.034]) s.add(cushion(0.068, 0.1, 0.15, 0.42, 2), 0x2a1c18, [0.35, 0, 0, 0], x, -0.42, 0.03);
  return { fore: upper(0.92), hind: upper(1.12), shin: s.mesh() };
})();
/* a cloth laid over the back */
function saddleCloth() {
  const p = [],
    ix = [],
    N = 28,
    M = 16;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const a = (i / N - 0.5) * 2.5,
        z = (j / M - 0.5) * 0.66 - 0.05,
        q = 1 + 0.012 * Math.sin(j * 0.9 + i * 0.6);
      p.push(Math.sin(a) * 0.415 * q, 1.06 + Math.cos(a) * 0.405 * q, z);
      if (i < N && j < M) {
        const k = i * (M + 1) + j;
        ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/* ---------- Santa's sleigh and the reindeer ---------- */
export const SLEIGH = (() => {
  const root = new THREE.Group();
  root.visible = false;
  root.rotation.order = 'YXZ';
  scene.add(root);
  const toy = toyMaterial(),
    mats = [toy];
  /* the side of the tub, with its curl */
  const sh = new THREE.Shape();
  sh.moveTo(-1.65, 0.55);
  sh.lineTo(1.0, 0.55);
  sh.splineThru([
    new THREE.Vector2(1.45, 0.72),
    new THREE.Vector2(1.78, 1.1),
    new THREE.Vector2(1.72, 1.5),
    new THREE.Vector2(1.5, 1.62),
    new THREE.Vector2(1.36, 1.42)
  ]);
  sh.splineThru([
    new THREE.Vector2(0.9, 1.13),
    new THREE.Vector2(0, 1.07),
    new THREE.Vector2(-0.8, 1.15),
    new THREE.Vector2(-1.3, 1.46),
    new THREE.Vector2(-1.62, 1.8)
  ]);
  sh.lineTo(-1.76, 1.78);
  sh.lineTo(-1.74, 0.9);
  sh.closePath();
  const wall = new THREE.ExtrudeGeometry(sh, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 14
  }).rotateY(-Math.PI / 2);
  const t = new Toy(),
    RED = (x, y) => blendHex(0x7c1016, 0xb81f1c, (y - 0.5) * 1.1),
    V3 = q => new THREE.Vector3(...q),
    tube = (pts, r, colour = 0xe6b455, surf = GILT, n = 40) =>
      t.add(NI(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), n, r, 8, false)), colour, surf);
  /* sheets bent across the width: the curled dash in front, the back, the floor */
  const sheet = (line, half, thick) => {
    const c = new THREE.CatmullRomCurve3(line.map(([y, z]) => new THREE.Vector3(0, y, z)));
    return loft(
      c.getPoints(line.length * 5).map(q => [0, q.y, q.z, half, thick]),
      24,
      1,
      [0, 0.001, 1]
    );
  };
  for (const s of [-1, 1]) t.add(wall, RED, PAINT, s * 0.86 + 0.035, 0, 0);
  t.add(
    sheet(
      [
        [0.6, 0.8],
        [0.68, 1.36],
        [1.08, 1.72],
        [1.46, 1.68],
        [1.58, 1.5],
        [1.44, 1.38]
      ],
      0.86,
      0.035
    ),
    RED,
    PAINT
  );
  t.add(
    sheet(
      [
        [0.6, -1.6],
        [0.95, -1.7],
        [1.4, -1.7],
        [1.8, -1.68]
      ],
      0.86,
      0.04
    ),
    RED,
    PAINT
  );
  t.add(G.box, 0x4a1016, VELVET, 0, 0.6, -0.35, 1.72, 0.08, 2.7);
  for (const s of [-1, 1]) {
    const x = s * 0.92;
    tube(
      [
        [x, 1.42, 1.36],
        [x, 1.62, 1.5],
        [x, 1.5, 1.72],
        [x, 1.12, 1.8],
        [x, 0.72, 1.46],
        [x, 0.58, 1.0],
        [x, 0.56, 0],
        [x, 0.56, -1.66]
      ],
      0.04
    );
    tube(
      [
        [x, 1.42, 1.36],
        [x, 1.13, 0.9],
        [x, 1.07, 0],
        [x, 1.15, -0.8],
        [x, 1.46, -1.3],
        [x, 1.81, -1.62],
        [x, 1.86, -1.74],
        [x, 1.78, -1.79]
      ],
      0.045
    );
    /* gilt scrollwork, and a star in the middle of it */
    const w = s * 0.945;
    tube(
      [
        [w, 0.8, 1.2],
        [w, 0.98, 1.44],
        [w, 1.24, 1.5],
        [w, 1.34, 1.36],
        [w, 1.24, 1.24],
        [w, 1.14, 1.32]
      ],
      0.02
    );
    tube(
      [
        [w, 0.74, 1.0],
        [w, 0.92, 0.62],
        [w, 0.8, 0.28],
        [w, 0.7, 0.42],
        [w, 0.79, 0.52]
      ],
      0.018
    );
    tube(
      [
        [w, 0.74, -1.3],
        [w, 0.98, -0.86],
        [w, 0.82, -0.42],
        [w, 0.71, -0.56],
        [w, 0.8, -0.68]
      ],
      0.018
    );
    tube(
      [
        [w, 0.8, -1.52],
        [w, 1.12, -1.6],
        [w, 1.4, -1.5],
        [w, 1.38, -1.34],
        [w, 1.25, -1.36]
      ],
      0.018
    );
    for (let i = 0; i < 5; i++)
      t.add(
        G.coneL,
        0xf0c050,
        GILT,
        w,
        0.85 + Math.cos((i * TAU) / 5) * 0.07,
        -0.07 + Math.sin((i * TAU) / 5) * 0.07,
        0.034,
        0.13,
        0.02,
        (i * TAU) / 5
      );
    t.add(BEAD, 0xf0c050, GILT, w, 0.85, -0.07, 0.02, 0.05, 0.05);
    /* runners: ash wood shod with gilt, on turned legs */
    const rx = s * 0.78,
      run = [
        [rx, 0.05, -2.05],
        [rx, 0.05, -0.8],
        [rx, 0.05, 1.1],
        [rx, 0.17, 1.85],
        [rx, 0.58, 2.27],
        [rx, 1.0, 2.14],
        [rx, 1.02, 1.88],
        [rx, 0.86, 1.86],
        [rx, 0.84, 1.98]
      ];
    tube(run, 0.05, 0xe6b455, GILT, 70);
    tube(
      run.slice(0, 5).map(([a, b, c]) => [a, b + 0.075, c - (b > 0.3 ? 0.07 : 0)]),
      0.04,
      0x6a3a22,
      [0.5, 0, 0, 0],
      40
    );
    for (const z of [-1.25, -0.1, 0.95])
      t.add(
        loft(
          [
            [0, 0.1, 0, 0.05, 0.05],
            [0, 0.2, 0, 0.03, 0.03],
            [0, 0.3, 0, 0.055, 0.055],
            [0, 0.42, 0, 0.03, 0.03],
            [0, 0.57, 0, 0.06, 0.06]
          ],
          9,
          3,
          [0, 0, 1]
        ),
        0xe6b455,
        GILT,
        rx,
        0,
        z
      );
  }
  for (const z of [-1.25, 0.95])
    t.add(G.cylL, 0x6a3a22, [0.5, 0, 0, 0], 0, 0.24, z, 0.035, 1.56, 0.035, 0, 0, Math.PI / 2);
  /* two benches, buttoned */
  const DEEP = 0x5e0f1e;
  t.add(cushion(1.52, 0.2, 0.52), DEEP, VELVET, 0, 0.98, 0.36);
  t.add(cushion(1.56, 0.56, 0.16), DEEP, VELVET, 0, 1.28, 0.03, 1, 1, 1, -0.14);
  t.add(cushion(1.54, 0.22, 0.66), DEEP, VELVET, 0, 1.12, -0.8);
  t.add(cushion(1.56, 0.74, 0.18), DEEP, VELVET, 0, 1.52, -1.36, 1, 1, 1, -0.16);
  t.add(G.box, 0x3a0c14, VELVET, 0, 0.8, 0.3, 1.6, 0.3, 0.4);
  t.add(G.box, 0x3a0c14, VELVET, 0, 0.84, -0.82, 1.6, 0.42, 0.5);
  for (let i = 0; i < 5; i++) {
    t.add(BEAD, 0xf0c050, GILT, (i - 2) * 0.3, 1.32, 0.125, 0.026);
    for (const y of [1.44, 1.66]) t.add(BEAD, 0xf0c050, GILT, (i - 2) * 0.3, y, -1.27 - (y - 1.44) * 0.16, 0.026);
  }
  /* a thick rug of white fur over the edge of the dash */
  for (let i = 0; i < 15; i++)
    t.add(BEAD, 0xf0ece4, FUR, (i / 14 - 0.5) * 1.72, 1.6 + 0.015 * (i % 2), 1.5, 0.085, 0.075, 0.095);
  t.add(BALL, 0xf0c050, GILT, 0, 1.72, 1.56, 0.08);
  /* a spruce garland along the back, with berries */
  for (let i = 0; i < 13; i++) {
    const u = i / 12 - 0.5,
      y = 1.84 - 0.12 * (1 - Math.abs(Math.cos(u * TAU)));
    t.add(
      G.coneL,
      i % 2 ? 0x2c6044 : 0x214c38,
      CLOTH,
      u * 1.72,
      y,
      -1.76,
      0.1,
      0.22,
      0.1,
      0.4 * (i % 3) - 0.4,
      0,
      1.3 + (i % 2) * 0.5
    );
    if (i % 3 === 0) t.add(BEAD, 0xd02a26, GLOSS, u * 1.72, y + 0.03, -1.86, 0.045);
  }
  /* two carriage lamps on brackets */
  for (const s of [-1, 1]) {
    const x = s * 0.98;
    tube(
      [
        [s * 0.92, 1.3, 1.6],
        [x + s * 0.06, 1.42, 1.72],
        [x, 1.62, 1.7]
      ],
      0.02
    );
    t.add(G.cylL, 0xe6b455, GILT, x, 1.66, 1.7, 0.09, 0.04, 0.09);
    for (let i = 0; i < 4; i++)
      t.add(
        G.cylL,
        0xe6b455,
        GILT,
        x + Math.cos((i * TAU) / 4) * 0.075,
        1.79,
        1.7 + Math.sin((i * TAU) / 4) * 0.075,
        0.01,
        0.22,
        0.01
      );
    t.add(G.coneL, 0xe6b455, GILT, x, 1.95, 1.7, 0.12, 0.12, 0.12);
    t.add(BEAD, 0xe6b455, GILT, x, 2.03, 1.7, 0.028);
  }
  root.add(t.mesh(toy));

  /* the sack, on a shelf of its own behind, and what would not go in. Empty until it is packed */
  const l = new Toy();
  for (const y of [0.62, 0.7])
    for (const x of [-0.6, -0.2, 0.2, 0.6]) l.add(G.cylL, 0xe6b455, GILT, x, y, -2.04, 0.022, 0.72, 0.022, Math.PI / 2);
  l.add(ring(0.05), 0xe6b455, GILT, 0, 0.72, -2.04, 0.72, 0.38, 0.6, Math.PI / 2);
  l.add(
    loft(
      [
        [0, 0.7, -2.02, 0.4, 0.26],
        [0, 0.82, -2.04, 0.62, 0.4],
        [0, 1.15, -2.06, 0.68, 0.44],
        [0, 1.52, -2.02, 0.54, 0.36],
        [0, 1.74, -1.98, 0.36, 0.26],
        [0, 1.86, -1.96, 0.44, 0.32],
        [0, 1.9, -1.96, 0.3, 0.2]
      ],
      24,
      5,
      [0, 0, 1]
    ),
    (x, y, z) => blendHex(0x7a2420, 0xa8483a, 0.5 + 0.5 * Math.sin(Math.atan2(z + 2.03, x) * 7 + y * 3)),
    [0.95, 0, 0, 0.7]
  );
  l.add(ring(0.09), 0xf0c050, [0.6, 0.2, 0, 0], 0, 1.73, -1.98, 0.38, 0.28, 0.3, Math.PI / 2);
  for (const [c, rib, x, y, z, w, a] of [
    [0x2d7a4e, 0xf0d080, -0.18, 1.98, -1.98, 0.3, 0.4],
    [0xf2c14e, 0xc02a2a, 0.17, 1.95, -2.06, 0.26, 1],
    [0x3a5a9c, 0xf2f2f2, 0.05, 2.12, -1.9, 0.22, 0.2],
    [0xc8302c, 0xf0d080, -0.5, 0.84, -2.42, 0.28, 0.5],
    [0xe8e2d4, 0xb0262a, 0.46, 0.83, -2.42, 0.26, -0.3]
  ]) {
    l.add(G.box, c, [0.5, 0, 0, 0], x, y, z, w, w * 0.86, w, 0, a);
    l.add(G.box, rib, GILT, x, y, z, w * 1.03, w * 0.88, w * 0.2, 0, a);
    l.add(G.box, rib, GILT, x, y, z, w * 0.2, w * 0.88, w * 1.03, 0, a);
    for (const s of [-1, 1])
      l.add(
        BEAD,
        rib,
        GILT,
        x + Math.cos(a) * s * w * 0.16,
        y + w * 0.5,
        z - Math.sin(a) * s * w * 0.16,
        w * 0.17,
        w * 0.1,
        w * 0.09,
        0,
        a,
        s * 0.5
      );
  }
  const load = l.mesh(toy);
  root.add(load);

  const lamps = [];
  for (const s of [-1, 1]) {
    const q = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: HALO,
        color: new THREE.Color(1, 0.62, 0.24),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.5
      })
    );
    q.scale.setScalar(1.1);
    /* flame and halo go out together, and leave an empty lantern */
    const lamp = new Toy().add(G.cylL, 0xffc870, [0.4, 0, 3.4, 0], 0, 0, 0, 0.062, 0.2, 0.062).mesh(toy);
    lamp.position.set(s * 0.98, 1.79, 1.7);
    lamp.add(q);
    root.add(lamp);
    mats.push(q.material);
    lamps.push(lamp);
  }

  /* two pairs, and in front of them the fawn that lights the way */
  const team = [
    [-0.72, 3.05],
    [0.72, 3.05],
    [-0.72, 5.0],
    [0.72, 5.0],
    [0, 6.95]
  ].map(([x, z], k) => {
    const d = makeDeer({ lead: k === 4, young: k === 4, mat: toy });
    d.g.position.set(x, 0, z);
    d.g.scale.setScalar(k === 4 ? 0.62 : 0.95);
    d.x = x;
    d.z = z;
    d.ph = k * 0.7;
    if (d.glow) mats.push(d.glow.material, d.nose.material);
    root.add(d.g);
    return d;
  });
  /* reins and traces: glowing gold lines from Santa's hands to each collar */
  const rp = new Float32Array(team.length * 2 * 3 * 2),
    rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const reinM = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95 });
  mats.push(reinM);
  const reins = new THREE.LineSegments(rg, reinM);
  reins.frustumCulled = false;
  root.add(reins);
  /* Santa drives; her seat is behind him */
  const drv = new Char(Object.assign({}, SANTA ? SANTA.c.look : { hat: 'santa', beard: true }, { scale: 1.06 }));
  CHARS.splice(CHARS.indexOf(drv), 1);
  root.add(drv.root);
  drv.pose = 'sit';
  drv.x = 0;
  drv.z = 0.42;
  drv.lift = 0.6;
  drv.yaw = 0;
  const seat = new THREE.Object3D();
  seat.position.set(0, 0.78, -0.8);
  root.add(seat);
  for (const m of mats) {
    m.userData.o0 = m.opacity;
    m.userData.t0 = m.transparent;
  }
  return {
    root,
    mats,
    team,
    reins,
    rp,
    drv,
    seat,
    lamps,
    load,
    fadeK: 1,
    /* fade the sleigh, team and driver out (k=0) or fully in (k=1); Santa dissolves by himself, so the townsfolk keep their material */
    setFade(k) {
      this.fadeK = k;
      drv.setFade(k);
      for (const m of mats) {
        const tr = k < 0.999 ? true : m.userData.t0;
        if (m.transparent !== tr) {
          m.transparent = tr;
          m.needsUpdate = true;
        }
        m.opacity = m.userData.o0 * k;
      }
    }
  };
})();
export const RUNNER_TIPS = [new THREE.Vector3(-0.78, 0.06, -1.95), new THREE.Vector3(0.78, 0.06, -1.95)];
