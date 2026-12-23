import * as THREE from 'three';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { TAU } from '../core/kit.js';
import { scene } from '../world/map.js';
import { canvasTex } from '../world/christmas-tree.js';
import { CHARS, Char } from '../characters/character.js';
import { SANTA } from './route.js';

/* ---------- textures ---------- */
const SPX_GLOW = canvasTex(64, 64, g => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});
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

/* ---------- Santa's sleigh and the reindeer ---------- */
export const SLEIGH = (() => {
  const root = new THREE.Group();
  root.visible = false;
  root.rotation.order = 'YXZ';
  scene.add(root);
  const mats = [];
  const M = (c, o) => {
    const m = new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 30, specular: 0x2a2222 }, o || {}));
    mats.push(m);
    return m;
  };
  const red = M(0xb8261f, { shininess: 90, specular: 0x775555 }),
    gold = M(0xe2b65c, { shininess: 120, specular: 0xffe2a0, emissive: 0x3a2606 }),
    velvet = M(0x701626, { shininess: 8, specular: 0x110808 }),
    fur = M(0x8e5a3a, { shininess: 6 }),
    furL = M(0xe0be94, { shininess: 6 }),
    hoof = M(0x2a1c18),
    antlerM = M(0xe6d2a8, { shininess: 20 }),
    white = M(0xf6f4ef, { shininess: 4 }),
    strap = M(0xc62c2c, { shininess: 50 }),
    lampM = M(0xffe7a0, { emissive: 0xffc860 }),
    noseM = M(0xff2a20, { emissive: 0xff2414, shininess: 80 }),
    eyeM = M(0x14100e, { shininess: 90, specular: 0x888888 }),
    sackM = M(0x7a2a2a, { shininess: 10 });
  const add = (geo, mat, x, y, z, sx, sy, sz, par, rx, ry, rz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    (par || root).add(m);
    return m;
  };
  const SPH = new THREE.SphereGeometry(1, 16, 12),
    BOX = new THREE.BoxGeometry(1, 1, 1),
    CYL = new THREE.CylinderGeometry(1, 1, 1, 10),
    CONE = new THREE.ConeGeometry(1, 1, 8);
  /* the tub: a side profile with a curled front, extruded across the width */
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
  const tubG = new THREE.ExtrudeGeometry(sh, {
    depth: 1.7,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 10
  });
  tubG.rotateY(-Math.PI / 2);
  tubG.translate(0.85, 0, 0);
  root.add(new THREE.Mesh(tubG, red));
  const tube = (pts, r, mat) => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(c, 48, r, 7, false), mat));
  };
  for (const sx of [-1, 1]) {
    const x = sx * 0.92;
    tube(
      [
        [x, 1.42, 1.36],
        [x, 1.62, 1.5],
        [x, 1.5, 1.72],
        [x, 1.12, 1.8],
        [x, 0.72, 1.46],
        [x, 0.58, 1.0]
      ],
      0.045,
      gold
    ); // curl trim
    tube(
      [
        [x, 1.42, 1.36],
        [x, 1.13, 0.9],
        [x, 1.07, 0],
        [x, 1.15, -0.8],
        [x, 1.46, -1.3],
        [x, 1.8, -1.62]
      ],
      0.045,
      gold
    ); // top trim
    add(BOX, gold, x, 0.6, -0.32, 0.04, 0.06, 2.7);
    const rx = sx * 0.78;
    tube(
      [
        [rx, 0.04, -1.95],
        [rx, 0.04, 1.1],
        [rx, 0.16, 1.85],
        [rx, 0.58, 2.25],
        [rx, 0.98, 2.12],
        [rx, 1.0, 1.86],
        [rx, 0.82, 1.8]
      ],
      0.065,
      gold
    ); // runners
    for (const z of [-1.25, -0.1, 0.95]) add(CYL, gold, rx, 0.31, z, 0.04, 0.56, 0.04);
  }
  add(BOX, velvet, 0, 1.0, 0.42, 1.45, 0.16, 0.62); // Santa's seat
  add(BOX, velvet, 0, 1.13, -0.78, 1.5, 0.18, 0.64);
  add(BOX, velvet, 0, 1.5, -1.32, 1.5, 0.6, 0.14, root, 0.12); // her seat and backrest
  add(SPH, sackM, 0.62, 1.42, -1.42, 0.36, 0.42, 0.34);
  [
    [0xd23a3a, 0.5, 1.86, -1.4],
    [0x2d7a4e, 0.74, 1.8, -1.5],
    [0xf2c14e, 0.62, 1.95, -1.6]
  ].forEach(([c, x, y, z], k) => add(BOX, M(c, { shininess: 40 }), x, y, z, 0.22, 0.2, 0.22, root, 0, k * 0.5));
  const lamps = [];
  for (const sx of [-1, 1]) {
    add(BOX, gold, sx * 0.92, 1.72, 1.52, 0.07, 0.16, 0.07);
    add(BOX, lampM, sx * 0.92, 1.86, 1.52, 0.13, 0.16, 0.13);
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: SPX_GLOW,
        color: 0xffd890,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.9
      })
    );
    s.position.set(sx * 0.92, 1.86, 1.52);
    s.scale.setScalar(1.3);
    root.add(s);
    mats.push(s.material);
    lamps.push(s);
  }
  add(SPH, gold, 0, 1.66, 1.58, 0.09);
  /* the reindeer: two pairs and Rudolph in the lead */
  function deer(lead) {
    const g = new THREE.Group(),
      bod = new THREE.Group();
    g.add(bod);
    add(SPH, fur, 0, 1.05, 0, 0.42, 0.4, 0.72, bod);
    add(SPH, furL, 0, 0.94, 0.32, 0.33, 0.32, 0.46, bod);
    add(BOX, strap, 0, 1.42, -0.05, 0.62, 0.06, 0.62, bod);
    add(BOX, gold, 0, 1.4, -0.05, 0.66, 0.035, 0.66, bod);
    add(SPH, white, 0, 1.16, -0.72, 0.13, 0.15, 0.1, bod);
    const neck = add(CYL, fur, 0, 1.42, 0.55, 0.17, 0.62, 0.17, bod, -0.62);
    add(CYL, strap, 0, 1.27, 0.42, 0.24, 0.12, 0.24, bod, -0.62);
    for (const a of [-0.9, 0, 0.9])
      add(SPH, gold, Math.sin(a) * 0.24, 1.2, 0.44 + Math.cos(a) * 0.2, 0.06, 0.06, 0.06, bod);
    const head = new THREE.Group();
    head.position.set(0, 1.78, 0.78);
    bod.add(head);
    add(SPH, fur, 0, 0, 0, 0.3, 0.28, 0.34, head);
    add(SPH, furL, 0, -0.09, 0.28, 0.19, 0.16, 0.22, head);
    add(SPH, lead ? noseM : eyeM, 0, -0.05, 0.5, lead ? 0.095 : 0.06, head);
    for (const sx of [-1, 1]) {
      add(SPH, eyeM, sx * 0.15, 0.07, 0.24, 0.045, head);
      add(CONE, fur, sx * 0.27, 0.12, -0.04, 0.07, 0.2, 0.05, head, 0, 0, sx * -1.2);
      const a = new THREE.Group();
      a.position.set(sx * 0.12, 0.24, -0.06);
      a.rotation.set(-0.35, 0, sx * -0.5);
      head.add(a);
      add(CYL, antlerM, 0, 0.22, 0, 0.035, 0.46, 0.035, a);
      add(CYL, antlerM, sx * 0.08, 0.3, 0.06, 0.028, 0.22, 0.028, a, 0.6, 0, sx * -0.6);
      add(CYL, antlerM, sx * -0.05, 0.4, -0.04, 0.026, 0.2, 0.026, a, -0.5, 0, sx * 0.7);
      add(CYL, antlerM, 0.02 * sx, 0.47, 0.04, 0.024, 0.16, 0.024, a, 0.7, 0, 0);
    }
    let glow = null;
    if (lead) {
      glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: SPX_GLOW,
          color: 0xff3020,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 1
        })
      );
      glow.position.set(0, -0.05, 0.55);
      glow.scale.setScalar(0.9);
      head.add(glow);
      mats.push(glow.material);
    }
    const legs = [];
    for (const [x, z, ph] of [
      [-0.2, 0.38, 0],
      [0.2, 0.38, 0.5],
      [-0.2, -0.42, 2.2],
      [0.2, -0.42, 2.7]
    ]) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.95, z);
      bod.add(hip);
      add(CYL, fur, 0, -0.24, 0, 0.085, 0.5, 0.085, hip);
      const knee = new THREE.Group();
      knee.position.y = -0.48;
      hip.add(knee);
      add(CYL, fur, 0, -0.2, 0, 0.065, 0.42, 0.065, knee);
      add(BOX, hoof, 0, -0.43, 0.02, 0.13, 0.08, 0.16, knee);
      legs.push({ hip, knee, ph });
    }
    g.scale.setScalar(0.95);
    root.add(g);
    return { g, bod, head, legs, glow, neck };
  }
  const team = [
    [-0.72, 3.05],
    [0.72, 3.05],
    [-0.72, 5.0],
    [0.72, 5.0],
    [0, 6.95]
  ].map(([x, z], k) => {
    const d = deer(k === 4);
    d.g.position.set(x, 0, z);
    d.x = x;
    d.z = z;
    d.ph = k * 0.7;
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
  {
    const cl = new Map();
    drv.root.traverse(o => {
      if (o.material && !Array.isArray(o.material) && !o.material.isShaderMaterial) {
        if (!cl.has(o.material)) cl.set(o.material, o.material.clone());
        o.material = cl.get(o.material);
      }
    });
  }
  drv.pose = 'sit';
  drv.x = 0;
  drv.z = 0.42;
  drv.lift = 0.6;
  drv.yaw = 0;
  const seat = new THREE.Object3D();
  seat.position.set(0, 0.78, -0.8);
  root.add(seat);
  const dmats = [];
  drv.root.traverse(o => {
    if (o.material && dmats.indexOf(o.material) < 0 && !o.material.isSpriteMaterial && !o.material.isShaderMaterial)
      dmats.push(o.material);
  });
  for (const m of mats.concat(dmats)) {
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
    gold,
    fadeK: 1,
    /* fade the sleigh, team and driver out (k=0) or fully in (k=1); Santa's own materials are cloned so the townsfolk keep theirs */
    setFade(k) {
      this.fadeK = k;
      for (const m of mats.concat(dmats)) {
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
