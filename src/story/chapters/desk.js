import * as THREE from 'three';
import { provide } from '../../core/late.js';
import { IS_SMALL, NI, lerp } from '../../core/kit.js';
import { MAP } from '../../core/collision.js';
import { ROAD_RECTS, onRoad, scene } from '../../world/map.js';
import { renderer } from '../../engine/renderer.js';
import { A, Vec } from '../../engine/lighting.js';
import { dom } from '../../world/landmark.js';
import { PINE, canvasTex, warmGlow } from '../../world/christmas-tree.js';
import { HOUSES } from '../../world/houses.js';
import { POND } from '../../world/parks.js';
import { NPCS } from '../../characters/townsfolk.js';
import { player } from '../../player/input.js';
import { SOFT_MAT, pointPool } from '../../fx/particles.js';
import { bands, farDom } from '../../engine/lod.js';
import { calm } from '../../ui/prefs.js';
import { STORY, ease, easeIn, wait } from '../clock.js';
import { BASE, MOOD, MOODT } from '../mood.js';
import { altCam, setAlt } from '../stage.js';
import { fade, fadeEl } from '../dialogue.js';
import { chord, rnd } from '../score.js';
import { dress } from '../wardrobe.js';
import { GL } from '../glim.js';
import { STAR_W } from './star.js';
import { WHO_NAME } from './letter.js';

/* ---------- the desk ---------- */
const DESK = (() => {
  let S = null,
    cam,
    town,
    lampG,
    bulb,
    spotL,
    bloom,
    gl,
    mv = null,
    clk = 0,
    glK = 0,
    glTo = null,
    glFrom = new Vec(),
    steam,
    snowP,
    warm;
  const K = 0.029,
    HZ = -3.95; // metres to desk units; the hinge
  const tex = (w, h, fn) => {
    const t = canvasTex(w, h, fn);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.82, metalness: 0 }, o));
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (o.r) m.rotation.set(...o.r);
    if (o.s) m.scale.set(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
    m.castShadow = o.cast !== false;
    m.receiveShadow = true;
    (o.par || S).add(m);
    return m;
  };
  const force = r => {
    r.updateMatrix();
    const w = (o, p) => {
      if (o.matrixAutoUpdate) o.updateMatrix();
      o.matrixWorld.multiplyMatrices(p, o.matrix);
      for (const c of o.children) w(c, o.matrixWorld);
    };
    w(r, r.parent ? r.parent.matrixWorld : new THREE.Matrix4());
  };
  function build() {
    S = new THREE.Scene();
    S.background = new THREE.Color(0x0c0a12);
    cam = altCam(40, 0.04, 80);
    S.environment = scene.environment;
    S.environmentIntensity = 0.22;
    S.add(new THREE.HemisphereLight(0xaab8ea, 0x5a3a2a, 0.85));
    spotL = new THREE.SpotLight(0xffd29a, 0, 22, 0.82, 0.75, 1.15);
    spotL.castShadow = true;
    spotL.shadow.mapSize.set(IS_SMALL ? 1024 : 2048, IS_SMALL ? 1024 : 2048);
    spotL.shadow.bias = -0.0006;
    spotL.shadow.normalBias = 0.012;
    spotL.shadow.camera.near = 0.8;
    spotL.shadow.camera.far = 16;
    S.add(spotL, spotL.target);
    warm = new THREE.PointLight(0xffb873, 0, 17, 1.25);
    S.add(warm);
    const moon = new THREE.DirectionalLight(0x8fb0ff, 0.5);
    moon.position.set(-3, 5, -8);
    S.add(moon);
    /* wood */
    const wood = tex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#6b4128';
      g.fillRect(0, 0, w, h);
      for (let p = 0; p < 5; p++) {
        const y = (p * h) / 5,
          q = rnd(-9, 9);
        g.fillStyle = 'rgb(' + (112 + q * 1.6) + ',' + (68 + q) + ',' + (42 + q * 0.7) + ')';
        g.fillRect(0, y, w, h / 5 - 2);
        for (let i = 0; i < 70; i++) {
          g.strokeStyle = 'rgba(' + (i % 3 ? '48,24,12' : '170,112,70') + ',' + rnd(0.05, 0.2) + ')';
          g.lineWidth = rnd(0.6, 2.4);
          const a = y + rnd(2, h / 5 - 4);
          g.beginPath();
          g.moveTo(0, a);
          g.bezierCurveTo(w * 0.3, a + rnd(-7, 7), w * 0.7, a + rnd(-7, 7), w, a + rnd(-3, 3));
          g.stroke();
        }
        g.fillStyle = 'rgba(24,10,4,.7)';
        g.fillRect(0, y + h / 5 - 2, w, 2);
      }
    });
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(1.6, 1);
    add(new THREE.BoxGeometry(17, 0.4, 10.5), std({ map: wood, roughness: 0.55 }), 0, -0.2, 0, { cast: false });
    /* wall and window */
    add(new THREE.PlaneGeometry(40, 18), std({ color: 0x3a3140, roughness: 1 }), 0, 6, -6.4, { cast: false });
    const wx = -4.7;
    add(
      new THREE.PlaneGeometry(4.6, 5.4),
      new THREE.MeshBasicMaterial({
        map: tex(256, 300, (g, w, h) => {
          const q = g.createLinearGradient(0, 0, 0, h);
          q.addColorStop(0, '#0a1638');
          q.addColorStop(0.75, '#26407a');
          q.addColorStop(1, '#4b66a0');
          g.fillStyle = q;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#e8f0ff';
          for (let i = 0; i < 40; i++) {
            g.globalAlpha = rnd(0.2, 0.9);
            g.fillRect(rnd(0, w), rnd(0, h * 0.7), 1.4, 1.4);
          }
          g.globalAlpha = 1;
          g.fillStyle = '#16264e';
          for (let i = 0; i < 9; i++) {
            const x = i * 32,
              y = h - 40 - rnd(0, 36);
            g.fillRect(x, y, 30, 90);
            g.fillStyle = '#f3c877';
            for (let k = 0; k < 4; k++)
              if (Math.random() < 0.5) g.fillRect(x + 5 + (k % 2) * 13, y + 8 + (k >> 1) * 14, 6, 7);
            g.fillStyle = '#16264e';
          }
          g.fillStyle = '#dfe8fb';
          g.beginPath();
          g.ellipse(w / 2, h + 18, w * 0.7, 40, 0, 0, 7);
          g.fill();
        })
      }),
      wx,
      4.1,
      -6.32,
      { cast: false }
    );
    const fr = std({ color: 0xe9dcc6, roughness: 0.7 });
    for (const x of [-2.4, 0, 2.4]) add(new THREE.BoxGeometry(0.16, 5.7, 0.22), fr, wx + x, 4.1, -6.25);
    for (const y of [1.35, 4.1, 6.85]) add(new THREE.BoxGeometry(5, 0.16, 0.22), fr, wx, y, -6.25);
    add(new THREE.BoxGeometry(5.6, 0.16, 0.7), fr, wx, 1.25, -6.05);
    {
      const N = 150,
        p = pointPool(N, SOFT_MAT, [1, 1, 1]);
      S.add(p.pts);
      for (let i = 0; i < N; i++) {
        p.p[i * 3] = wx + rnd(-2.3, 2.3);
        p.p[i * 3 + 1] = rnd(1.4, 6.8);
        p.p[i * 3 + 2] = -6.29;
        p.a[i] = rnd(0.3, 0.9);
        p.s[i] = rnd(0.03, 0.07);
      }
      p.g.attributes.sz.needsUpdate = p.g.attributes.a.needsUpdate = true;
      snowP = p;
    }
    /* the card: two thick sheets and a fold */
    const paper = std({ color: 0xf7f1e4, roughness: 0.95 }),
      W = 4.9,
      D = 5.9,
      Hh = 4.5;
    const floor = tex(1024, 1232, (g, w, h) => {
      g.fillStyle = '#f3efe6';
      g.fillRect(0, 0, w, h);
      const q = w / (W / K),
        X = x => w / 2 + x * q,
        Z = z => ((z * K - HZ) / D) * h;
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = 'rgba(120,110,150,' + rnd(0.01, 0.05) + ')';
        g.fillRect(rnd(0, w), rnd(0, h), 2, 2);
      }
      g.fillStyle = '#d6dceb';
      for (const r of ROAD_RECTS) g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * q, (r.z1 - r.z0) * q);
      g.beginPath();
      g.arc(X(0), Z(0), 24 * q, 0, 7);
      g.fill();
      const pz = MAP.plots.cathedralPlaza;
      g.fillRect(X(pz.x0), Z(pz.z0), (pz.x1 - pz.x0) * q, (pz.z1 - pz.z0) * q);
      g.strokeStyle = 'rgba(90,100,150,.5)';
      g.setLineDash([9, 7]);
      g.lineWidth = 1.6;
      for (const r of ROAD_RECTS) g.strokeRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * q, (r.z1 - r.z0) * q);
      g.setLineDash([]);
      g.fillStyle = '#bfe0f2';
      g.beginPath();
      g.arc(X(POND.x), Z(POND.z), POND.r * q, 0, 7);
      g.fill();
      g.strokeStyle = '#c9963c';
      g.lineWidth = 5;
      g.strokeRect(22, 22, w - 44, h - 44);
    });
    add(new THREE.BoxGeometry(W, 0.05, D), paper, 0, 0.03, HZ + D / 2);
    add(
      new THREE.PlaneGeometry(W - 0.02, D - 0.02).rotateX(-Math.PI / 2),
      std({ map: floor, roughness: 0.95 }),
      0,
      0.057,
      HZ + D / 2,
      { cast: false }
    );
    const back = new THREE.Group();
    back.position.set(0, 0.05, HZ);
    back.rotation.x = -0.16;
    S.add(back);
    add(new THREE.BoxGeometry(W, Hh, 0.05), paper, 0, Hh / 2, -0.03, { par: back });
    const nm = WHO_NAME();
    const bk = tex(1024, 940, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#14224c');
      q.addColorStop(1, '#31437c');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d7a64a';
      g.lineWidth = 6;
      g.strokeRect(24, 24, w - 48, h - 48);
      g.lineWidth = 1.5;
      g.strokeRect(38, 38, w - 76, h - 76);
      g.fillStyle = '#fff3cf';
      for (let i = 0; i < 120; i++) {
        g.globalAlpha = rnd(0.2, 0.95);
        const r = rnd(0.8, 2.6);
        g.beginPath();
        g.arc(rnd(50, w - 50), rnd(50, h * 0.72), r, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      g.textAlign = 'center';
      g.shadowColor = 'rgba(255,200,110,.7)';
      g.shadowBlur = 26;
      g.fillStyle = '#ffe9b4';
      g.font = '600 58px "Songti SC","Noto Serif CJK SC",serif';
      g.fillText('致', w / 2, 160);
      let fs = 190;
      do {
        g.font = 'italic ' + fs + 'px Georgia,"Songti SC","Noto Serif CJK SC",serif';
        fs -= 8;
      } while (g.measureText(nm).width > w - 180 && fs > 40);
      g.fillText(nm, w / 2, 335);
      g.shadowBlur = 0;
      g.font = 'italic 38px Georgia,serif';
      g.fillStyle = '#e8cf95';
      g.fillText('Merry Christmas', w / 2, 410);
    });
    add(
      new THREE.PlaneGeometry(W - 0.02, Hh - 0.02),
      std({ map: bk, emissive: 0xffffff, emissiveMap: bk, emissiveIntensity: 0.5, roughness: 0.9 }),
      0,
      Hh / 2,
      0.001,
      { par: back, cast: false }
    );
    /* the real town, in paper-model size */
    town = new THREE.Group();
    town.scale.setScalar(K);
    town.position.set(0, 0.06, 0);
    S.add(town);
    town.updateMatrixWorld(true);
    const inTown = h => Math.abs(h.x) < 72 && h.z > -126 && h.z < 56;
    for (let v = 0; v < 5; v++) {
      const list = HOUSES.filter(h => h.v === v && inTown(h)),
        band = bands[v];
      if (!list.length || !band || !band.meshes) continue;
      for (const src of band.meshes) {
        const im = new THREE.InstancedMesh(src.geometry, src.material, list.length);
        list.forEach((h, i) => im.setMatrixAt(i, h.node.matrixWorld));
        im.castShadow = true;
        im.receiveShadow = true;
        im.renderOrder = src.renderOrder;
        im.frustumCulled = false;
        town.add(im);
      }
    }
    for (const m of farDom.children) {
      const c = new THREE.Mesh(m.geometry, m.material);
      c.position.set(0, 0, dom.position.z);
      c.castShadow = c.receiveShadow = true;
      c.renderOrder = m.renderOrder;
      c.frustumCulled = false;
      town.add(c);
    }
    const tr = new THREE.InstancedMesh(NI(new THREE.ConeGeometry(1, 1, 7)), std({ color: 0x3c6b55 }), 90),
      m4 = new THREE.Matrix4();
    let n = 0;
    for (let i = 0; i < 400 && n < 90; i++) {
      const x = rnd(-80, 80),
        z = rnd(-128, 60);
      if (
        onRoad(x, z, 4) ||
        Math.hypot(x, z) < 27 ||
        (Math.abs(x) < 26 && z < -34) ||
        HOUSES.some(h => Math.hypot(h.x - x, h.z - z) < 9)
      )
        continue;
      const s = rnd(4, 8);
      tr.setMatrixAt(
        n++,
        m4.compose(new Vec(x, s * 0.75, z), new THREE.Quaternion(), new Vec(s * 0.36, s * 1.5, s * 0.36))
      );
    }
    tr.count = n;
    tr.castShadow = tr.receiveShadow = true;
    town.add(tr);
    /* the lamp */
    lampG = new THREE.Group();
    S.add(lampG);
    const brass = std({ color: 0xc08a3c, roughness: 0.35, metalness: 0.8 }),
      green = std({ color: 0x1f4a3c, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide });
    const L = [4.15, 0, -0.9];
    add(new THREE.CylinderGeometry(0.72, 0.78, 0.14, 40), brass, L[0], 0.07, L[2], { par: lampG });
    const tube = (pts, r, mat) =>
      add(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new Vec(...p))), 40, r, 10, false),
        mat,
        0,
        0,
        0,
        { par: lampG }
      );
    tube(
      [
        [L[0], 0.1, L[2]],
        [L[0] + 0.2, 1.6, L[2] - 0.15],
        [L[0] - 0.15, 3.1, L[2] - 0.05],
        [L[0] - 0.95, 3.9, L[2] + 0.35]
      ],
      0.055,
      brass
    );
    const head = new THREE.Group();
    head.position.set(L[0] - 1.05, 3.88, L[2] + 0.4);
    head.lookAt(new Vec(0.2, 0.2, -0.7));
    lampG.add(head);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.72, 0.75, 40, 1, true), green);
    sh.rotation.x = -Math.PI / 2;
    sh.position.z = 0.25;
    sh.castShadow = false;
    head.add(sh);
    const cp = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 14), brass);
    cp.position.z = -0.14;
    head.add(cp);
    bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), new THREE.MeshBasicMaterial({ color: 0x5a4a36 }));
    bulb.position.z = 0.28;
    head.add(bulb);
    bloom = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlow,
        color: 0xffd79a,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0
      })
    );
    bloom.position.z = 0.5;
    bloom.scale.setScalar(3.4);
    head.add(bloom);
    head.updateWorldMatrix(true, true);
    bulb.getWorldPosition(spotL.position);
    spotL.target.position.set(0.1, 0, -0.2);
    warm.position.set(2.2, 3.1, 0.4);
    /* things left on the desk */
    add(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.42, 0],
          [0.46, 0.06],
          [0.46, 0.92],
          [0.42, 0.95],
          [0.39, 0.9],
          [0.39, 0.12],
          [0, 0.1]
        ].map(p => new THREE.Vector2(...p)),
        36
      ),
      std({ color: 0xb8302a, roughness: 0.35 }),
      -4.35,
      0,
      -1.5
    );
    add(new THREE.TorusGeometry(0.26, 0.06, 10, 24), std({ color: 0xb8302a, roughness: 0.35 }), -4.86, 0.5, -1.5);
    add(
      new THREE.CircleGeometry(0.39, 28).rotateX(-Math.PI / 2),
      std({ color: 0x4a2616, roughness: 0.2 }),
      -4.35,
      0.82,
      -1.5
    );
    const ink = std({ color: 0x2a2c38, roughness: 0.4 });
    const pencil = (x, z, a, c) => {
      const g = new THREE.Group();
      g.position.set(x, 0.07, z);
      g.rotation.y = a;
      S.add(g);
      add(
        new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6).rotateZ(Math.PI / 2),
        std({ color: c, roughness: 0.5 }),
        0,
        0,
        0,
        { par: g }
      );
      add(new THREE.ConeGeometry(0.06, 0.22, 6).rotateZ(-Math.PI / 2), std({ color: 0xe6c79a }), 0.96, 0, 0, {
        par: g
      });
      add(new THREE.ConeGeometry(0.022, 0.08, 6).rotateZ(-Math.PI / 2), ink, 1.04, 0, 0, { par: g });
      add(
        new THREE.CylinderGeometry(0.062, 0.062, 0.12, 10).rotateZ(Math.PI / 2),
        std({ color: 0xd98a94 }),
        -0.9,
        0,
        0,
        { par: g }
      );
    };
    pencil(-2.35, 2.6, 0.5, 0xe0a52e);
    pencil(3.4, 3.1, -0.7, 0x2f6d5c);
    pencil(-4.2, 2.7, 1.35, 0xc23b3b);
    /* crumpled paper */
    for (let i = 0; i < 6; i++) {
      const g = new THREE.IcosahedronGeometry(0.2, 3),
        p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k),
          y = p.getY(k),
          z = p.getZ(k),
          q = 1 + 0.28 * Math.sin(x * 31 + i * 3) * Math.cos(y * 27 + i) + 0.18 * Math.sin(z * 44 + x * 19);
        p.setXYZ(k, x * q, y * q, z * q);
      }
      g.computeVertexNormals();
      const a = i * 2.4,
        r = 0.22 + i * 0.11;
      add(
        g,
        std({ color: i % 3 ? 0xf4efe4 : 0xe9e2d2, roughness: 1, flatShading: true }),
        3.5 + Math.cos(a) * r,
        0.16 + (i === 5 ? 0.26 : 0),
        2.1 + Math.sin(a) * r * 0.8,
        { r: [i, i * 2, i * 0.7] }
      );
    }
    /* the first drawings: a lamp, a stair, a face with two buns, and a page of names */
    const sheet = (x, z, a, fn, w = 1.5, h = 1.9) =>
      add(
        new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2),
        std({
          map: tex(384, Math.round((384 * h) / w), (g, W_, H_) => {
            g.fillStyle = '#fbf7ec';
            g.fillRect(0, 0, W_, H_);
            g.strokeStyle = '#3c4568';
            g.fillStyle = '#3c4568';
            g.lineWidth = 3;
            g.lineCap = 'round';
            g.lineJoin = 'round';
            g.font = '22px "Kaiti SC","STKaiti",KaiTi,"Songti SC","Noto Serif CJK SC",serif';
            fn(g, W_, H_);
          }),
          roughness: 1
        }),
        x,
        0.012 + Math.abs(a) * 0.01,
        z,
        { r: [0, a, 0], cast: false }
      );
    const line = (g, ...p) => {
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]);
      g.stroke();
    };
    sheet(-3.3, 1.35, 0.22, (g, w, h) => {
      g.fillText('12.01', 24, 40);
      line(g, 190, 430, 190, 170);
      line(g, 150, 430, 230, 430);
      line(g, 190, 170, 235, 150, 250, 180);
      g.strokeRect(228, 182, 46, 62);
      line(g, 222, 182, 251, 158, 280, 182);
      g.strokeStyle = '#e0a030';
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        line(g, 251 + Math.cos(a) * 48, 212 + Math.sin(a) * 48, 251 + Math.cos(a) * 66, 212 + Math.sin(a) * 66);
      }
      g.fillText('放在哪个角落？', 100, 470);
    });
    sheet(-4.35, 0.35, -0.28, (g, w, h) => {
      g.fillText('12.03', 24, 40);
      for (let i = 0; i < 7; i++) {
        line(g, 70 + i * 34, 400 - i * 36, 104 + i * 34, 400 - i * 36);
        line(g, 104 + i * 34, 400 - i * 36, 104 + i * 34, 364 - i * 36);
      }
      line(g, 40, 400, 70, 400);
      g.strokeRect(40, 90, 290, 312);
      line(g, 30, 92, 185, 28, 340, 92);
      g.fillText('一直走到阁楼', 190, 440);
    });
    sheet(-3.75, 3.35, -0.12, (g, w, h) => {
      g.fillText('12.21', 24, 40);
      g.beginPath();
      g.arc(192, 190, 82, 0, 7);
      g.stroke();
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(192 + s * 78, 150, 30, 0, 7);
        g.stroke();
        g.beginPath();
        g.ellipse(192 + s * 30, 196, 8, 12, 0, 0, 7);
        g.fill();
      }
      g.beginPath();
      g.arc(192, 214, 18, 0.3, 2.84);
      g.stroke();
      g.strokeStyle = '#c8302c';
      g.lineWidth = 9;
      line(g, 130, 282, 254, 282);
      line(g, 222, 286, 236, 352);
      g.strokeStyle = '#3c4568';
      g.lineWidth = 3;
      line(g, 132, 292, 96, 430, 290, 430, 252, 292);
      g.fillText('米白色，红围巾', 110, 470);
    });
    sheet(4.7, 3.6, 0.3, (g, w, h) => {
      g.font = '19px "Kaiti SC","STKaiti",KaiTi,"Noto Serif CJK SC",serif';
      const a = NPCS.slice(0, 44).map(n => (Array.isArray(n.name) ? n.name[0] : ''));
      a.forEach((t, i) => g.fillText(t.slice(0, 9), 20 + (i % 2) * 180, 40 + (i >> 1) * 20));
    });
    /* the envelope */
    const en = add(
      new THREE.BoxGeometry(1.9, 0.035, 1.2),
      std({ color: 0xf3e6cb, roughness: 0.95 }),
      -0.95,
      0.02,
      2.75,
      { r: [0, 0.12, 0] }
    );
    add(
      new THREE.PlaneGeometry(1.88, 1.18).rotateX(-Math.PI / 2),
      std({
        map: tex(512, 322, (g, w, h) => {
          g.fillStyle = '#f3e6cb';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = 'rgba(120,80,40,.35)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(w / 2, h * 0.56);
          g.lineTo(w, 0);
          g.stroke();
          g.fillStyle = '#7a2226';
          g.textAlign = 'center';
          let fs = 54;
          do {
            g.font = 'italic ' + fs + 'px Georgia,"Songti SC","Noto Serif CJK SC",serif';
            fs -= 3;
          } while (g.measureText(nm).width > w * 0.6 && fs > 16);
          g.fillText(nm, w / 2, h * 0.88);
        }),
        roughness: 1
      }),
      0,
      0.019,
      0,
      { par: en, cast: false }
    );
    add(new THREE.CylinderGeometry(0.13, 0.14, 0.05, 24), std({ color: 0xa8242a, roughness: 0.35 }), 0, 0.04, 0.06, {
      par: en
    });
    /* a little calendar with twenty-four days crossed out */
    add(
      new THREE.PlaneGeometry(1.5, 1.3),
      std({
        map: tex(384, 332, (g, w, h) => {
          g.fillStyle = '#fffaf0';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#b8302a';
          g.fillRect(0, 0, w, 56);
          g.fillStyle = '#fff';
          g.font = '600 30px Georgia,serif';
          g.textAlign = 'center';
          g.fillText('12', w / 2, 39);
          g.font = '19px Georgia,serif';
          for (let d = 1; d <= 31; d++) {
            const i = d,
              x = 32 + (i % 7) * 53,
              y = 92 + Math.floor(i / 7) * 48;
            g.fillStyle = d === 25 ? '#b8302a' : '#4a4a5a';
            g.fillText(d, x, y);
            if (d < 25) {
              g.strokeStyle = 'rgba(184,48,42,.7)';
              g.lineWidth = 2.5;
              g.beginPath();
              g.moveTo(x - 12, y - 16);
              g.lineTo(x + 12, y + 5);
              g.stroke();
            }
            if (d === 25) {
              g.strokeStyle = '#e0a030';
              g.lineWidth = 4;
              g.beginPath();
              g.arc(x, y - 6, 19, 0, 7);
              g.stroke();
            }
          }
        }),
        roughness: 1,
        side: THREE.DoubleSide
      }),
      5.9,
      0.64,
      -1.9,
      { r: [-0.22, -0.45, 0] }
    );
    gl = new THREE.Group();
    const g1 = new THREE.Sprite(GL.halo.material.clone()),
      g2 = new THREE.Sprite(GL.wide.material.clone());
    g1.scale.setScalar(0.16);
    g2.scale.setScalar(0.5);
    gl.add(g1, g2);
    S.add(gl);
    const N = 26;
    steam = pointPool(N, SOFT_MAT, [0.9, 0.92, 1]);
    S.add(steam.pts);
  }
  const D = {
    /* the room without the town on the desk, for the rehearsal (engine/warm.js) */
    premiere() {
      if (!S) build();
      return { scene: S, camera: cam, guests: [PINE] };
    },
    get S() {
      return S;
    },
    get cam() {
      return cam;
    },
    open() {
      if (!S) build();
      renderer.shadowMap.needsUpdate = true;
      town.add(PINE);
      force(town);
      dress('home');
      town.add(player.root);
      player.x = 0;
      player.z = 9.6;
      player.y = 0;
      player.lift = 0.3;
      player.yaw = 0.15;
      player.pose = null;
      player.speed = 0;
      player.root.quaternion.identity();
      MOOD.tree = MOODT.tree = 1;
      A.uniforms.uTree.value = 1.1;
      A.uniforms.uGlow.value = BASE.glow;
      A.uniforms.uLamp.value = BASE.lamp;
      A.uniforms.uSnow.value = 0.92;
      glTo = null;
      glK = 0;
      gl.position.set(0, STAR_W.y * K + 0.1, 0);
      spotL.intensity = 22;
      warm.intensity = 4;
      bulb.material.color.setHex(0xffe9c4);
      bloom.material.opacity = 0.28;
      mv = null;
      setAlt({ scene: S, camera: cam, step: D.step });
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.needsUpdate = true;
    },
    shot(p0, l0, p1, l1, T) {
      const n = innerWidth < innerHeight ? 1.22 : 1;
      mv = {
        p0: p0 ? new Vec(...p0) : cam.position.clone(),
        l0: l0 ? new Vec(...l0) : mv ? mv.l.clone() : new Vec(),
        p1: new Vec(...p1),
        l1: new Vec(...l1),
        l: new Vec(),
        t: 0,
        T
      };
      if (n > 1) {
        const q = mv.p1.clone().sub(mv.l1).multiplyScalar(n);
        mv.p1.copy(mv.l1).add(q);
      }
      D.step(0);
    },
    lampOn() {
      gl.visible = false;
      D.lit = true;
      glTo = null;
      spotL.intensity = 44;
      warm.intensity = 13;
      bloom.material.opacity = 0.8;
    },
    glim(to) {
      glFrom.copy(gl.position);
      glTo = bulb.getWorldPosition(new Vec());
      glK = 0;
    },
    step(dt) {
      clk += dt;
      if (mv) {
        mv.t += STORY.fast ? dt * 6 : dt;
        const u = ease(Math.min(1, mv.t / mv.T));
        cam.position.lerpVectors(mv.p0, mv.p1, u);
        mv.l.lerpVectors(mv.l0, mv.l1, u);
        if (!calm()) cam.position.y += Math.sin(clk * 0.5) * 0.012;
        cam.lookAt(mv.l);
      }
      cam.updateMatrixWorld();
      if (glTo) {
        glK = Math.min(1, glK + dt / 3.4);
        const u = ease(glK);
        gl.position.lerpVectors(glFrom, glTo, u);
        gl.position.y += Math.sin(u * Math.PI) * 0.9;
        const k = easeIn(glK);
        spotL.intensity = lerp(22, 44, k);
        warm.intensity = lerp(4, 13, k);
        bloom.material.opacity = lerp(0.28, 0.8, k);
        gl.visible = glK < 1;
        if (glK >= 1 && !D.lit) {
          D.lit = true;
          chord(['C5', 'G5', 'E6'], 0.05, 0.08);
        }
      } else gl.position.y = STAR_W.y * K + 0.1 + Math.sin(clk * 2) * 0.012;
      const s = 1 + 0.1 * Math.sin(clk * 5);
      gl.children[0].scale.setScalar(0.16 * s);
      gl.children[1].scale.setScalar(0.5 * s);
      player.update(dt, 3);
      if (player.lookT < 0.5) player.lookW = 0;
      const sp = snowP;
      for (let i = 0; i < sp.n; i++) {
        sp.p[i * 3 + 1] -= dt * 0.35;
        sp.p[i * 3] += Math.sin(clk + i) * dt * 0.06;
        if (sp.p[i * 3 + 1] < 1.4) sp.p[i * 3 + 1] = 6.8;
      }
      sp.g.attributes.position.needsUpdate = true;
      for (let i = 0; i < steam.n; i++) {
        const a = (clk * 0.16 + i / steam.n) % 1;
        steam.p[i * 3] = -4.35 + Math.sin(a * 6 + i) * 0.09 * a * 2;
        steam.p[i * 3 + 1] = 0.9 + a * 1.3;
        steam.p[i * 3 + 2] = -1.5 + Math.cos(a * 5 + i) * 0.07;
        steam.a[i] = Math.sin(a * Math.PI) * 0.13;
        steam.s[i] = 0.16 + a * 0.34;
      }
      for (const q of ['position', 'a', 'sz']) steam.g.attributes[q].needsUpdate = true;
      A.uniforms.uTime.value += dt;
    },
    async goodnight() {
      D.shot(null, null, [0.4, 1.9, 3.2], [0, 0.6, -0.4], 2.6);
      fadeEl.style.background = '#fff4dc';
      await wait(1.2);
      await fade(1, 1.4);
    },
    close() {
      scene.add(PINE);
      force(PINE);
      scene.add(player.root);
      player.root.position.set(player.x, 0, player.z);
      setAlt(null);
    }
  };
  return D;
})();

/* reached from modules that load before this one */
provide({
  DESK
});
