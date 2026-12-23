import * as THREE from 'three';
import { colCircle } from '../core/collision.js';
import { scene } from './map.js';
import { GIFT_S, TREE_FX, canvasTex, mergeByMaterial, pho } from './christmas-tree.js';

/* ---------- the three gifts: plum blossom, bamboo, clouds ---------- */
export const GIFTS = [];
{
  let seed = 7;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  function rbox(w, h, d, r) {
    const s = new THREE.Shape(),
      x = -w / 2,
      y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(0.01, d - 2 * r),
      bevelEnabled: true,
      bevelThickness: r,
      bevelSize: r * 0.8,
      bevelSegments: 3,
      curveSegments: 4
    });
    g.center();
    return g;
  }
  function paperTex(bg, fg, kind) {
    const t = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(255,255,255,${rnd() * 0.04})`;
        g.fillRect(rnd() * w, rnd() * h, 2, 1);
      }
      g.fillStyle = fg;
      g.strokeStyle = fg;
      if (kind === 0) {
        for (let y = 16; y < h; y += 42)
          for (let x = ((y / 42) % 2) * 21 + 12; x < w; x += 42) {
            for (let k = 0; k < 5; k++) {
              const a = (k / 5) * 6.283 - 1.57;
              g.beginPath();
              g.arc(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, 4, 0, 7);
              g.fill();
            }
          }
      } else if (kind === 1) {
        g.lineWidth = 2;
        for (let x = 0; x < w; x += 18) {
          g.globalAlpha = 0.8;
          g.fillRect(x, 0, 2, h);
          g.globalAlpha = 0.35;
          g.fillRect(x + 6, 0, 1, h);
        }
        g.globalAlpha = 1;
      } else {
        g.lineWidth = 2.2;
        for (let y = 20; y < h; y += 48)
          for (let x = ((y / 48) % 2) * 32 + 16; x < w; x += 64) {
            g.beginPath();
            g.arc(x, y, 9, Math.PI, 0);
            g.arc(x + 13, y, 5, Math.PI, 0);
            g.arc(x - 12, y + 2, 6, Math.PI * 1.1, -0.2);
            g.stroke();
          }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.4, 2.4);
    return t;
  }
  const glintTex = canvasTex(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 14);
    r.addColorStop(0, 'rgba(255,250,230,1)');
    r.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,245,220,.95)';
    g.beginPath();
    g.moveTo(32, 2);
    g.lineTo(34, 30);
    g.lineTo(62, 32);
    g.lineTo(34, 34);
    g.lineTo(32, 62);
    g.lineTo(30, 34);
    g.lineTo(2, 32);
    g.lineTo(30, 30);
    g.closePath();
    g.fill();
  });
  const goldM = pho(0xd9b25c, { shininess: 120, specular: 0xffe0a0, emissive: 0x2a1a04 }, { rim: 0.3 });
  const hitM = new THREE.MeshBasicMaterial({ visible: false });
  const snowM = TREE_FX.snowM,
    tieRibbon = TREE_FX.bow;
  const DEF = [
    { p: [-1.1, 2.41], s: [0.92, 0.78, 0.83], r: 0.23, bg: '#9e1f1b', fg: '#e6c06a', k: 0, rib: 0xe8c46a },
    { p: [0.01, 2.84], s: [0.9, 0.62, 0.81], r: -0.19, bg: '#2f5d50', fg: '#d9b25c', k: 1, rib: 0xc9372c },
    { p: [1.13, 2.35], s: [0.84, 0.88, 0.76], r: -0.28, bg: '#efe6d4', fg: '#b3241e', k: 2, rib: 0xb3241e }
  ];
  DEF.forEach((d, i) => {
    const [w, h, dp] = d.s,
      bh = h * 0.8,
      lh = h * 0.2,
      grp = new THREE.Group();
    grp.position.set(d.p[0] * 1.82, 0.047, d.p[1] * 1.93);
    grp.rotation.y = d.r;
    grp.scale.setScalar(GIFT_S);
    scene.add(grp);
    const paperM = pho(0xffffff, { map: paperTex(d.bg, d.fg, d.k), shininess: 20, specular: 0x1a1a1a }, { rim: 0.35 });
    paperM.userData.tint = d.bg;
    const ribM2 = pho(d.rib, { shininess: 90, specular: 0x666666 }, { rim: 0.3 }),
      rw = Math.min(w, dp) * 0.16;
    const body = new THREE.Mesh(rbox(w, bh, dp, 0.02), paperM);
    body.position.y = bh / 2;
    grp.add(body);
    [
      [w + 0.046, bh * 1.004, rw],
      [rw, bh * 1.004, dp + 0.046]
    ].forEach(([a, b, c]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), ribM2);
      m.position.y = bh / 2;
      grp.add(m);
    });
    const hinge = new THREE.Group();
    hinge.position.set(0, bh, -dp * 0.53);
    grp.add(hinge);
    const lid = new THREE.Group();
    lid.position.set(0, 0, dp * 0.53);
    hinge.add(lid);
    const lm = new THREE.Mesh(rbox(w * 1.06, lh, dp * 1.06, 0.018), paperM);
    lm.position.y = lh / 2;
    lid.add(lm);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06 + 0.05, 0.028, dp * 1.06 + 0.05), goldM);
    trim.position.y = 0.012;
    lid.add(trim);
    [
      [w * 1.06 + 0.049, lh + 0.006, rw],
      [rw, lh + 0.006, dp * 1.06 + 0.049]
    ].forEach(([a, b, c]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), ribM2);
      m.position.y = lh / 2;
      lid.add(m);
    });
    const bw = new THREE.Group();
    bw.position.y = lh;
    lid.add(bw);
    const s = Math.min(w, dp);
    tieRibbon(bw, ribM2, goldM, s * 0.83);
    const dustG = new THREE.SphereGeometry(1, 10, 6);
    for (let k = 0; k < 3; k++) {
      const sn = new THREE.Mesh(dustG, snowM);
      sn.scale.set(w * (0.18 + rnd() * 0.12), 0.018, dp * (0.14 + rnd() * 0.1));
      sn.position.set((rnd() - 0.5) * w * 0.6, lh + 0.004, (rnd() - 0.5) * dp * 0.6);
      lid.add(sn);
    }
    const base = new THREE.Mesh(dustG, snowM);
    base.scale.set(w * 0.75, 0.05, dp * 0.75);
    grp.add(base);
    const gl = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glintTex,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0
      })
    );
    gl.position.set(w * 0.52, bh + lh, dp * 0.5);
    gl.scale.setScalar(0.22);
    grp.add(gl);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w * 1.4, h * 1.5, dp * 1.4), hitM);
    hit.position.y = h * 0.6;
    hit.userData = { kind: 'gift', i };
    grp.add(hit);
    mergeByMaterial(lid, new Set());
    mergeByMaterial(grp, new Set([hit]), new Set([hinge]));
    const x = grp.position.x,
      z = grp.position.z;
    colCircle(x, z, Math.max(w, dp) * GIFT_S * 0.5, 'gift');
    GIFTS.push({ i, grp, hinge, lid, gl, hit, h: h * GIFT_S, x, z, open: 0, phase: 0, ph: rnd() * 20, s0: GIFT_S });
  });
}
/* lids open and close with a little bounce, like in the card */
export function updateGifts(dt, t) {
  for (const gf of GIFTS) {
    if (gf.extra) {
      gf.gl.material.opacity = 0.12 + 0.35 * Math.max(0, Math.sin(t * 1.7 + gf.ph)) ** 10;
      continue;
    }
    const u = (gf.phase = Math.max(0, Math.min(1, gf.phase + (gf.open ? 1.58 : -1.25) * dt)));
    const k = gf.open ? 1 + 2.1 * (u - 1) ** 3 + 1.1 * (u - 1) ** 2 : u * u * (3 - 2 * u);
    gf.hinge.rotation.x = -2.05 * k;
    gf.lid.position.y = Math.sin(Math.PI * u) * 0.16;
    const a = 1 + 0.07 * Math.sin(Math.PI * 2 * u);
    gf.grp.scale.set(gf.s0 / Math.sqrt(a), gf.s0 * a, gf.s0 / Math.sqrt(a));
    const g = Math.max(0, Math.sin(t * 1.3 + gf.ph)) ** 18;
    gf.gl.material.opacity = gf.open ? 0.25 + 0.2 * Math.sin(t * 5 + gf.ph) : g * 0.9;
    gf.gl.material.rotation = t * 0.7 + gf.ph;
  }
}
