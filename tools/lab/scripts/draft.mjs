#!/usr/bin/env node
/* A draft of the people without a browser: models, poses and colours drawn by a small software renderer in Node, in a
   second or two and outside the laboratory's queue. Good for silhouettes, fit, clipping and movement; cloth, light and
   shadow have to be judged in the town (people.mjs).
     node tools/lab/scripts/draft.mjs who [views] [out.png] [pose] [--far] [--size 300x420]
   who    names joined by + (a row each) or by , (side by side): you0 … you5, yousanta, youbeard, youhome, zhou, bei, ella,
          chen, baker, kid, lady, man, skater, santa, snowman, red, choir, hat:<name>, or a number for a drawn townsperson
   views  front quarter side back face full profile hands feet top line walk0 … walk9 run0 … run9
   pose   sit kneel crouch cold wave happy talk hold skate work sing hop choir play air cast */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../src');
globalThis.window = globalThis;
globalThis.innerWidth = globalThis.innerHeight = 900;
globalThis.document = { querySelector: () => null };
const load = f => import(path.join(SRC, f));
const { faceOf, figureGeometry, paint, shapeOf } = await load('characters/people/figure.js'),
  { animate, newMotion } = await load('characters/people/motion.js'),
  { newPose, solve } = await load('characters/people/rig.js'),
  { LOOKS, outfit, randomLook } = await load('characters/people/looks.js'),
  { KIND } = await load('characters/people/skeleton.js');

const argv = process.argv.slice(2),
  flag = k => {
    const i = argv.indexOf('--' + k);
    if (i < 0) return undefined;
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') && k !== 'far' ? argv.splice(i, 2)[1] : (argv.splice(i, 1), true);
    return v;
  },
  FAR = flag('far'),
  [CW, CH] = String(flag('size') || '300x420').split('x').map(Number),
  [who = 'youhome', views = 'front,quarter,side,back,face', out = '.lab/shots/draft.png', pose = ''] = argv;

const HOME = {
  coat: 0xf6eee0, skin: 0xffe2cc, hair: 0x2e211c, hairStyle: 'buns', hat: 'beanie', hatCol: 0xfaf8f4, hatCol2: 0xd23a3a,
  scarf: 0xd23a3a, scarf2: 0xf4f2f0, boots: 0x7a4a2e, mitt: 0xd23a3a, fluff: true, button: 0xd23a3a, trim: 0xf4dada,
  eyeCol: 0x5a3a24, pants: 0x3a3046, coatStyle: 'duffle', scale: 1
};
const drawn = [];
function lookOf(n) {
  if (n.startsWith('you')) return { home: HOME, santa: outfit('santa'), beard: outfit('santa', true) }[n.slice(3)] || outfit(+n.slice(3) || 0);
  if (n === 'red') return outfit('santa');
  if (n === 'choir') return { g: 'f', robe: true, hat: 'none', hairStyle: 'pony', coat: 0x8e1f2b, hair: 0x5a3a26, scarf: null, scale: 1 };
  const alias = { bei: 'post', ella: 'music', chen: 'toys', baker: 'bakery' }[n] || n;
  if (LOOKS[alias]) {
    const old = ['zhou', 'chen', 'santa'].includes(n),
      g = ['ella', 'kid', 'lady', 'skater'].includes(n) ? 'f' : 'm';
    return { g, age: n === 'kid' ? 'child' : old ? 'old' : 'adult', hairStyle: 'cap', scale: n === 'kid' ? 0.75 : 1, ...LOOKS[alias] };
  }
  if (n.startsWith('hat:')) return { ...HOME, trim: null, hat: n.slice(4), hatCol: 0x3a6b50, hairStyle: 'long', scarf: null };
  while (drawn.length <= +n) {
    const i = drawn.length,
      g = i % 2 ? 'f' : 'm',
      age = i % 5 === 4 ? 'child' : i % 5 === 3 ? 'old' : 'adult';
    drawn.push(randomLook({ g, age, ...(age === 'old' ? { old: true } : {}), ...(age === 'child' ? { scale: 0.75 } : {}) }));
  }
  return drawn[+n];
}
function figure(n) {
  const look = lookOf(n),
    shape = shapeOf(look),
    rig = new Float32Array(384),
    tones = new Float32Array(128),
    c = {
      look, shape, features: faceOf(look, shape), vital: look.vital ?? 1, scale: look.scale || 1, rigPose: newPose(), motion: newMotion(),
      x: 0, y: 0, z: 0, yaw: 0, speed: 0, phase: 0, t: 1.3, waveT: 0, happyT: 0, talkT: 0, blinkT: 99, hopT: 0, castT: 0, surprise: 0,
      pose: null, lookT: 99, lookW: 0, wt: 0, lookX: 0, lookY: 0, lookZ: 0, lookK: 0, cold: 0, seated: false, sitY: 0.33, holding: false
    };
  c.motion.shiftT = 99;
  c.motion.seed = 1;
  paint(look, shape, tones);
  const g = figureGeometry(look, shape, FAR ? 0 : 1);
  return { c, g, rig, tones };
}
function strike(f, v) {
  const { c } = f,
    m = /^(walk|run)(\d)$/.exec(v),
    P = { happy: ['happyT', 99], talk: ['talkT', 99], wave: ['waveT', 99], cold: ['cold', 1], hold: ['holding', true], air: ['y', 0.5] }[pose];
  c.pose = P ? null : pose === 'cast' ? null : pose || null;
  if (P) c[P[0]] = P[1];
  c.speed = 0;
  for (let i = 0; i < 60; i++) {
    if (pose === 'cast') c.castT = 0.34;
    animate(c, 0.04, true);
  }
  if (m) {
    c.speed = (m[1] === 'run' ? 4.45 : 1.4) * c.scale;
    for (let i = 0; i < 1500; i++) {
      animate(c, 0.01, true);
      if (i > 150 && Math.abs((((c.phase / 6.28319) % 1) + 1) % 1 - +m[2] / 10) < 0.02) break;
    }
  }
  solve(c.shape.body, c.rigPose, f.rig);
}

/* ---------- the renderer ---------- */
const SS = 2;
const norm = (a, k = 1) => {
  const l = Math.hypot(...a) || 1;
  return a.map(x => (x / l) * k);
};
const KEY = norm([-0.45, 0.75, 0.62]),
  RIM = norm([0.6, 0.45, -0.75]);
const smooth = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const mix = (a, b, t) => a + (b - a) * t;
function paintFace(col, x, y, free, F, feat) {
  const ax = Math.abs(x),
    [open, smile, wide, round] = F;
  const cheek = Math.exp(-((ax - 0.6) ** 2 * 17 + (y + 0.36) ** 2 * 27)) * 0.9 * free * 0.72 * feat.blush;
  let c = [col[0] * (1 + 0.1 * cheek), col[1] * (1 - 0.37 * cheek), col[2] * (1 - 0.4 * cheek)];
  if (feat.age) {
    const fold = Math.abs(Math.hypot(ax - 0.1, (y + 0.52) * 0.92) - 0.335 - 0.02 * smile),
      l = Math.exp(-fold * fold * 2600) * smooth(-0.7, -0.6, y) * smooth(-0.27, -0.4, y) * smooth(0.2, 0.3, ax) * feat.age * free;
    c = [c[0] * (1 - 0.26 * l), c[1] * (1 - 0.4 * l), c[2] * (1 - 0.42 * l)];
  }
  const w = mix(0.215 * wide, 0.085, round),
    t = Math.max(-1, Math.min(1, x / w)),
    arc = 1 - t * t,
    line = smile * 0.075 * (t * t - 0.62) * (1 - round),
    up = line + open * mix(0.045, 0.095, round) * arc ** mix(0.75, 0.5, round) * (1 - 0.55 * Math.max(smile, 0)),
    dn = line - open * mix(0.13, 0.095, round) * arc ** 0.55,
    my = y + 0.555,
    d = Math.max(Math.abs(my - (up + dn) / 2) - (up - dn) / 2, (ax - w) * 0.9);
  const lip = (1 - smooth(0.01, 0.035, Math.max(Math.abs(d), (ax - w) * 0.9))) * free * smooth(w + 0.028, w - 0.01, ax);
  c = [mix(c[0], c[0] * 0.5, lip), mix(c[1], c[1] * 0.26, lip), mix(c[2], c[2] * 0.26, lip)];
  if (open > 0.02 && d < 0 && free > 0.5) c = my < dn + (up - dn) * 0.35 ? [0.42, 0.08, 0.09] : [0.09, 0.015, 0.02];
  return c;
}
function paintEye(iris, x, y) {
  const r = Math.hypot(x, y),
    k = r / 0.7;
  if (k > 1) return [0.8, 0.8, 0.79].map(q => q * (1 - 0.42 * smooth(0.1, 0.85, y)));
  if (k < 0.46) return [0.006, 0.005, 0.008];
  const b = mix(0.62, 1.75, smooth(0.3, 0.95, k) * smooth(0.55, -0.75, y / 0.7)) * mix(1, 0.2, smooth(0.8, 1, k));
  return iris.map(q => q * b * (1 - 0.5 * smooth(0.05, 0.75, y)));
}
function draw(list, view, W, H) {
  const w = W * SS,
    h = H * SS,
    buf = new Float32Array(w * h * 3),
    zb = new Float32Array(w * h).fill(1e9);
  for (let y = 0; y < h; y++) {
    const t = y / h;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      buf[i] = mix(0.05, 0.2, t);
      buf[i + 1] = mix(0.07, 0.23, t);
      buf[i + 2] = mix(0.16, 0.34, t);
    }
  }
  const [a, d, ly, cy] = view,
    eye = [Math.sin(a) * d, cy, Math.cos(a) * d],
    fz = norm([eye[0], eye[1] - ly, eye[2]]),
    fx = norm([fz[2], 0, -fz[0]]),
    fy = [fz[1] * fx[2] - fz[2] * fx[1], fz[2] * fx[0] - fz[0] * fx[2], fz[0] * fx[1] - fz[1] * fx[0]],
    foc = h / 2 / Math.tan((20 * Math.PI) / 180);
  for (const { f, x: ox } of list) {
    const G = f.g.attributes,
      P = G.position.array,
      N = G.normal.array,
      U = G.uv.array,
      M = G.aMat.array,
      B = G.aBone.array,
      S = G.aSkin.array,
      n = P.length / 3,
      sx = new Float32Array(n),
      sy = new Float32Array(n),
      sz = new Float32Array(n),
      nn = new Float32Array(n * 3),
      R = f.rig,
      T = f.tones,
      sc = f.c.scale,
      yy = f.c.y;
    for (let i = 0; i < n; i++) {
      let p0 = 0, p1 = 0, p2 = 0, n0 = 0, n1 = 0, n2 = 0;
      const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = N[i * 4], ny = N[i * 4 + 1], nz = N[i * 4 + 2];
      for (let k = 0; k < 4; k++) {
        const wt = S[i * 4 + k] / 255;
        if (!wt) continue;
        const o = B[i * 4 + k] * 12;
        p0 += wt * (R[o] * px + R[o + 1] * py + R[o + 2] * pz + R[o + 3]);
        p1 += wt * (R[o + 4] * px + R[o + 5] * py + R[o + 6] * pz + R[o + 7]);
        p2 += wt * (R[o + 8] * px + R[o + 9] * py + R[o + 10] * pz + R[o + 11]);
        n0 += wt * (R[o] * nx + R[o + 1] * ny + R[o + 2] * nz);
        n1 += wt * (R[o + 4] * nx + R[o + 5] * ny + R[o + 6] * nz);
        n2 += wt * (R[o + 8] * nx + R[o + 9] * ny + R[o + 10] * nz);
      }
      p0 = p0 * sc + ox;
      p1 = (p1 + yy) * sc;
      p2 *= sc;
      const X = p0 - eye[0], Y = p1 - eye[1], Z = p2 - eye[2],
        c0 = X * fx[0] + Y * fx[1] + Z * fx[2],
        c1 = X * fy[0] + Y * fy[1] + Z * fy[2],
        c2 = -(X * fz[0] + Y * fz[1] + Z * fz[2]);
      sx[i] = w / 2 + (c0 / c2) * foc;
      sy[i] = h / 2 - (c1 / c2) * foc;
      sz[i] = c2;
      const l = Math.hypot(n0, n1, n2) || 1;
      nn[i * 3] = n0 / l;
      nn[i * 3 + 1] = n1 / l;
      nn[i * 3 + 2] = n2 / l;
    }
    const I = f.g.index.array,
      F = R.subarray(93 * 4, 93 * 4 + 4),
      feat = { ...f.c.features };
    feat.blush *= 0.12 + 0.88 * f.c.vital;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      if (sz[a] < 0.05 || sz[b] < 0.05 || sz[c] < 0.05) continue;
      const area = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (sy[b] - sy[a]);
      if (area >= 0) continue; // facing away
      const x0 = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[c]))),
        x1 = Math.min(w - 1, Math.ceil(Math.max(sx[a], sx[b], sx[c]))),
        y0 = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[c]))),
        y1 = Math.min(h - 1, Math.ceil(Math.max(sy[a], sy[b], sy[c]))),
        kind = M[a * 4],
        ia = 1 / area;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const X = x + 0.5, Y = y + 0.5,
            wb = ((X - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (Y - sy[a])) * ia,
            wc = ((sx[b] - sx[a]) * (Y - sy[a]) - (X - sx[a]) * (sy[b] - sy[a])) * ia,
            wa = 1 - wb - wc;
          if (wa < 0 || wb < 0 || wc < 0) continue;
          const z = wa * sz[a] + wb * sz[b] + wc * sz[c],
            i = y * w + x;
          if (z >= zb[i]) continue;
          zb[i] = z;
          let q0 = wa * nn[a * 3] + wb * nn[b * 3] + wc * nn[c * 3],
            q1 = wa * nn[a * 3 + 1] + wb * nn[b * 3 + 1] + wc * nn[c * 3 + 1],
            q2 = wa * nn[a * 3 + 2] + wb * nn[b * 3 + 2] + wc * nn[c * 3 + 2];
          const l = Math.hypot(q0, q1, q2) || 1;
          q0 /= l;
          q1 /= l;
          q2 /= l;
          const u = wa * U[a * 2] + wb * U[b * 2] + wc * U[c * 2],
            v = wa * U[a * 2 + 1] + wb * U[b * 2 + 1] + wc * U[c * 2 + 1],
            free = (wa * M[a * 4 + 3] + wb * M[b * 4 + 3] + wc * M[c * 4 + 3]) / 255,
            shade = (wa * M[a * 4 + 2] + wb * M[b * 4 + 2] + wc * M[c * 4 + 2]) / 128,
            tone = o => wa * T[M[a * 4 + 1] * 4 + o] + wb * T[M[b * 4 + 1] * 4 + o] + wc * T[M[c * 4 + 1] * 4 + o];
          let col = [tone(0), tone(1), tone(2)];
          if (kind === KIND.face) col = paintFace(col, u, v, free, F, feat);
          else if (kind === KIND.eye) col = paintEye(col, u, v);
          else if (kind === KIND.knit || kind === KIND.rib) {
            const s = Math.abs((((u * 8) % 1) + 1) % 1 - 0.5) * 2,
              g = (((v * 10 + s * 0.6) % 1) + 1) % 1;
            col = col.map(k => k * (0.78 + 0.3 * Math.sin(g * Math.PI) * (0.4 + 0.6 * s)));
          } else if (kind === KIND.stitch) {
            const s = (((v * 4) % 1) + 1) % 1;
            if (Math.abs(u - 0.5) < 0.07 && Math.abs(s - 0.5) < 0.3) col = col.map(k => k * 0.5 + 0.3);
          } else if (kind === KIND.hair) col = col.map(k => k * (0.85 + 0.25 * Math.sin(u * 40)));
          const key = Math.max(0, (q0 * KEY[0] + q1 * KEY[1] + q2 * KEY[2] + 0.2) / 1.2),
            rim = Math.max(0, q0 * RIM[0] + q1 * RIM[1] + q2 * RIM[2]),
            up = q1 * 0.5 + 0.5;
          let e = [1.05 * key + 0.75 * rim + 0.42 * up + 0.2, 0.98 * key + 0.85 * rim + 0.46 * up + 0.2, 0.9 * key + 1.05 * rim + 0.56 * up + 0.24];
          col = col.map((k, j) => k * e[j] * shade);
          if (kind === KIND.eye) {
            const nv = [q0 * fx[0] + q2 * fx[2], q0 * fy[0] + q1 * fy[1] + q2 * fy[2], q0 * fz[0] + q1 * fz[1] + q2 * fz[2]],
              g = nv[0] * -0.36 + nv[1] * 0.44 + nv[2] * 0.82;
            if (g > 0.962) col = [1, 1, 1];
          }
          buf[i * 3] = col[0];
          buf[i * 3 + 1] = col[1];
          buf[i * 3 + 2] = col[2];
        }
    }
  }
  const px = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let k = 0; k < 3; k++) {
        let s = 0;
        for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) s += buf[((y * SS + j) * w + x * SS + i) * 3 + k];
        s /= SS * SS;
        s = (s * (2.51 * s + 0.03)) / (s * (2.43 * s + 0.59) + 0.14);
        px[(y * W + x) * 3 + k] = Math.min(255, 255 * Math.pow(Math.max(0, s), 1 / 2.2));
      }
  return px;
}
function png(px, W, H) {
  const table = Array.from({ length: 256 }, (_, n) => {
      for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
      return n >>> 0;
    }),
    chunk = (type, data) => {
      const b = Buffer.alloc(data.length + 12);
      b.writeUInt32BE(data.length, 0);
      b.write(type, 4, 'ascii');
      data.copy(b, 8);
      let c = 0xffffffff;
      for (let i = 4; i < data.length + 8; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8);
      b.writeUInt32BE((c ^ 0xffffffff) >>> 0, data.length + 8);
      return b;
    },
    head = Buffer.alloc(13),
    raw = Buffer.alloc((W * 3 + 1) * H);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head[8] = 8;
  head[9] = 2;
  for (let y = 0; y < H; y++) Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const VIEW = {
  front: [0, 3.05, 0.98, 1.2],
  quarter: [0.75, 3.05, 0.98, 1.35],
  side: [Math.PI / 2, 3.05, 0.98, 1.2],
  back: [Math.PI, 3.05, 0.98, 1.35],
  face: [0.35, 1.25, 1.55, 1.64],
  full: [0, 1.15, 1.56, 1.58],
  profile: [1.4, 1.25, 1.55, 1.6],
  hands: [0.9, 1.3, 0.8, 0.95],
  feet: [0.6, 1.2, 0.25, 0.5],
  top: [0.6, 1.7, 1.45, 2.5],
  line: [0.05, 4.6, 0.95, 1.25]
};
const rows = who.split('+').map(r => r.split(',')),
  vs = views.split(','),
  W = CW * vs.length,
  H = CH * rows.length,
  sheet = new Uint8Array(W * H * 3);
const started = Date.now();
rows.forEach((names, r) => {
  const list = names.map((n, i) => ({ f: figure(n), x: (i - (names.length - 1) / 2) * 0.95 }));
  vs.forEach((v, k) => {
    for (const { f } of list) strike(f, v);
    const base = VIEW[v] || VIEW.side,
      s = names.length > 1 ? 1 : list[0].f.c.scale,
      px = draw(list, [base[0], base[1] * s, base[2] * s, base[3] * s], CW, CH);
    for (let y = 0; y < CH; y++) sheet.set(px.subarray(y * CW * 3, (y + 1) * CW * 3), ((r * CH + y) * W + k * CW) * 3);
  });
  if (r < 14) console.log(names.join(','), list.map(q => q.f.g.index.count / 3 + ' triangles, ' + q.f.g.attributes.position.count + ' vertices').join(' · '));
});
mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
writeFileSync(out, png(sheet, W, H));
console.log(path.resolve(out), Date.now() - started + ' ms');
