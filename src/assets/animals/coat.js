import * as THREE from 'three';
import {
  CM,
  S,
  TAU,
  bell,
  clamp,
  hashString,
  lerp,
  noise,
  rng,
  sat,
  spline,
  vadd,
  vcross,
  vdot,
  vlen,
  vmix,
  vnorm,
  vsub
} from './maths.js';
import { Chart } from './sculpt.js';
import { WET } from './anatomy.js';
const { PI, sin, cos, sqrt, abs, min, max, floor, exp, pow } = Math;

/* ======================================================================== *
 * 4. Coat: canvas textures painted hair by hair, and modelled fur tufts
 * ======================================================================== */

const ATLAS_PAD = 4; // texels (at 1024) kept as a bleed border around each chart

const HAIR = 48; // samples along a hair profile
let scratch = null; // reused float buffers, one set for all breeds

const makeProbe = () => ({
  part: '',
  side: 0,
  x: 0,
  y: 0,
  z: 0,
  nx: 0,
  ny: 0,
  nz: 0,
  s: 0,
  u: 0,
  v: 0,
  nk: 0,
  zr: 0,
  hx: 0,
  hy: 0,
  hz: 0,
  mt: 0,
  ly: 0,
  inner: 0,
  ao: 1,
  out: 0
});

/** sample a chart at fractional grid coordinates and describe that point anatomically */
function probe(A, c, u, s, q) {
  const gi = clamp(u, 0, 1) * c.nu,
    gj = clamp(s, 0, 1) * c.ns;
  const i = min(gi | 0, c.nu - 1),
    j = min(gj | 0, c.ns - 1),
    fu = gi - i,
    fs = gj - j;
  const a = (j * (c.nu + 1) + i) * 3,
    b = a + 3,
    d = a + (c.nu + 1) * 3,
    e = d + 3;
  const wa = (1 - fu) * (1 - fs),
    wb = fu * (1 - fs),
    wd = (1 - fu) * fs,
    we = fu * fs;
  const P = c.pos,
    N = c.nrm;
  q.x = P[a] * wa + P[b] * wb + P[d] * wd + P[e] * we;
  q.y = P[a + 1] * wa + P[b + 1] * wb + P[d + 1] * wd + P[e + 1] * we;
  q.z = P[a + 2] * wa + P[b + 2] * wb + P[d + 2] * wd + P[e + 2] * we;
  let nx = N[a] * wa + N[b] * wb + N[d] * wd + N[e] * we,
    ny = N[a + 1] * wa + N[b + 1] * wb + N[d + 1] * wd + N[e + 1] * we,
    nz = N[a + 2] * wa + N[b + 2] * wb + N[d + 2] * wd + N[e + 2] * we;
  const l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1);
  q.nx = nx * l;
  q.ny = ny * l;
  q.nz = nz * l;
  q.ao = c.ao[a / 3] * wa + c.ao[b / 3] * wb + c.ao[d / 3] * wd + c.ao[e / 3] * we;
  q.part = c.part;
  q.side = c.side;
  q.s = s;
  q.u = u;
  q.v = -cos(TAU * u);
  q.zr = q.z / A.L;
  q.nk = c.neck ? lerp(c.neck[j], c.neck[j + 1], fs) : 0;
  q.hx = q.x / A.sk[0];
  q.hy = (q.y - A.hc[1]) / A.sk[1];
  q.hz = (q.z - A.hc[2]) / A.sk[2];
  q.mt = (q.z - A.hc[2] - A.sk[2]) / (A.tipZ - A.hc[2] - A.sk[2]);
  q.ly = c.top ? q.y / c.top : q.y / A.wy;
  q.inner = c.part === 'ear' ? sin(TAU * u) : 0;
  q.out = q.nx * (c.side || (q.x >= 0 ? 1 : -1));
  return q;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Paint one breed's atlas. Markings are evaluated in 3D on the sculpt (no stretching, no seams
 * between body parts), then tens of thousands of individual hairs are laid over them like shingles.
 * Returns two canvases: colour, and packed relief (R = height for bumpMap, G = roughness).
 */
export function paintCoat(A, size) {
  const sheet = A.sheet,
    fur = sheet.fur,
    R = rng(hashString(sheet.id));
  const k = size / 1024;
  const N = size * size;
  if (!scratch || scratch[0].length !== N) scratch = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(N));
  const [cr, cg, cb, ht, ro, ink] = scratch;
  cr.fill(0);
  cg.fill(0);
  cb.fill(0);
  ht.fill(0.4);
  ro.fill(0.85);
  ink.fill(0);
  // how opacity, brightness and height run from root to tip of a single hair
  const alphaAt = new Float32Array(HAIR),
    litAt = new Float32Array(HAIR),
    tallAt = new Float32Array(HAIR),
    tickAt = new Float32Array(HAIR);
  for (let i = 0; i < HAIR; i++) {
    const t = i / HAIR;
    alphaAt[i] = 0.8 * (t < 0.15 ? t / 0.15 : t > 0.75 ? (1 - t) / 0.25 : 1);
    litAt[i] = 0.86 + 0.26 * (fur.curl ? sin(PI * t) : t);
    tallAt[i] = sin(PI * min(0.15 + t * 0.85, 1));
    tickAt[i] = S(0.45, 0.8, t);
  }
  const q = makeProbe(),
    c = new Float32Array(8);
  const tick = fur.tick || [0.06, 0.05, 0.05];
  // relief depth follows the painted hair spacing, so short fine coats never look pitted
  const slope = fur.slope || (A.isCat ? 0.26 : 0.36);
  const depth = A.charts.map(
    ch => ((slope * 1.7 * ch.girth) / ch.rect[2]) * (fur.curl ? 1.15 : 1) * (ch.part === 'ear' ? 0.4 : 1)
  );
  const height = max(...depth);
  for (let ci = 0; ci < A.charts.length; ci++) {
    const ch = A.charts[ci],
      relief = depth[ci] / height;
    const X0 = round4(ch.rect[0] * k),
      Y0 = round4(ch.rect[1] * k),
      WW = round4(ch.rect[2] * k),
      HH = round4(ch.rect[3] * k);
    const pad = ATLAS_PAD * k,
      hw = WW >> 1,
      hh = HH >> 1;
    const base = new Float32Array(hw * hh * 8);
    for (let ty = 0; ty < hh; ty++)
      for (let tx = 0; tx < hw; tx++) {
        let u = ((tx + 0.5) * 2 - pad) / (WW - 2 * pad);
        if (ch.wrap) u -= floor(u);
        else u = sat(u);
        const s = sat(((ty + 0.5) * 2 - pad) / (HH - 2 * pad));
        probe(A, ch, u, s, q);
        c[3] = 0;
        c[7] = 0;
        sheet.paint(q, c, A);
        const o = (ty * hw + tx) * 8;
        for (let n = 0; n < 8; n++) base[o + n] = c[n];
      }
    // undercoat
    for (let y = 0; y < HH; y++)
      for (let x = 0; x < WW; x++) {
        const gx = min(max((x - 0.5) / 2, 0), hw - 1.001),
          gy = min(max((y - 0.5) / 2, 0), hh - 1.001);
        const ix = gx | 0,
          iy = gy | 0,
          fx = gx - ix,
          fy = gy - iy;
        const a = (iy * hw + ix) * 8,
          b = a + 8,
          d = a + hw * 8,
          e = d + 8;
        const w0 = (1 - fx) * (1 - fy),
          w1 = fx * (1 - fy),
          w2 = (1 - fx) * fy,
          w3 = fx * fy;
        const o = (Y0 + y) * size + X0 + x;
        const j = 0.84 + 0.06 * R();
        cr[o] = (base[a] * w0 + base[b] * w1 + base[d] * w2 + base[e] * w3) * j;
        cg[o] = (base[a + 1] * w0 + base[b + 1] * w1 + base[d + 1] * w2 + base[e + 1] * w3) * j;
        cb[o] = (base[a + 2] * w0 + base[b + 2] * w1 + base[d + 2] * w2 + base[e + 2] * w3) * j;
        ink[o] = base[a + 3] * w0 + base[b + 3] * w1 + base[d + 3] * w2 + base[e + 3] * w3;
        ht[o] = 0.3 + 0.12 * R() * relief;
      }
    // hairs, drawn from the tail end forward so each row overlaps the one behind it
    const pxPerM = HH / max(ch.arc[ch.ns], 0.01),
      pxAround = WW / ch.girth;
    const cmLen = fur.len[ch.part] === undefined ? fur.len.body : fur.len[ch.part];
    const len = clamp(cmLen * CM * pxPerM, 5 * k, 46 * k);
    const stepX = fur.curl ? 2.6 * k : 1.7 * k,
      stepY = max(len * 0.25, 1.7);
    const asp = clamp(pxAround / pxPerM, 0.5, 2);
    const contrast = fur.contrast,
      wave = fur.wave || 0;
    for (let y = HH + len * 0.3; y > -len; y -= stepY)
      for (let x = 0; x < WW; x += stepX) {
        const x0 = x + (R() - 0.5) * 3 * stepX,
          y0 = y + (R() - 0.5) * 2 * stepY;
        const bx = clamp(x0 / 2, 0, hw - 1) | 0,
          by = clamp(y0 / 2, 0, hh - 1) | 0;
        const o = (by * hw + bx) * 8;
        const clump = noise((x0 * 0.11) / k, (y0 * 0.035) / k, 3.1);
        const shade = 1 + contrast * ((R() - 0.5) * 1.5 + clump * 0.75);
        const r0 = base[o] * shade,
          g0 = base[o + 1] * shade,
          b0 = base[o + 2] * shade;
        const tk = base[o + 7] > 0 && R() < base[o + 7] ? 0.85 : 0;
        const Ln = len * (0.65 + 0.7 * R());
        let ang = noise((x0 * 0.02) / k, (y0 * 0.015) / k, 9.2) * (0.35 + wave) + (R() - 0.5) * 0.28;
        const turn = fur.curl ? ((R() < 0.5 ? -1 : 1) * (0.12 + 0.1 * R())) / k : wave * 0.04 * clump;
        if (fur.curl) ang = R() * TAU;
        let px = x0,
          py = y0;
        const tall = 0.5 + 0.5 * R();
        const n = max(3, Ln | 0),
          lutStep = HAIR / n,
          rough = fur.rough + (1 - tall) * 0.16,
          rise = 0.7 * relief * tall;
        let dx = sin(ang),
          dy = cos(ang),
          lu = 0;
        for (let i = 0; i < n; i++, lu += lutStep) {
          const li = lu | 0;
          px += dx * asp;
          py += dy;
          const dx1 = dx + dy * turn;
          dy -= dx * turn;
          dx = dx1;
          if (py < 0 || py >= HH) {
            if (py >= HH) break;
            continue;
          }
          let ix = px | 0;
          if (px < 0) ix += WW;
          else if (ix >= WW) ix -= WW;
          if (ix < 0 || ix >= WW) continue;
          const p = (Y0 + (py | 0)) * size + X0 + ix;
          const al = alphaAt[li],
            lit = litAt[li],
            m = tk * tickAt[li];
          cr[p] += (r0 * lit * (1 - m) + tick[0] * m - cr[p]) * al;
          cg[p] += (g0 * lit * (1 - m) + tick[1] * m - cg[p]) * al;
          cb[p] += (b0 * lit * (1 - m) + tick[2] * m - cb[p]) * al;
          ht[p] += (0.3 + rise * tallAt[li] - ht[p]) * al;
          ro[p] += (rough - ro[p]) * al;
        }
      }
    // crisp ink layer: eyeliner, lips, mouth line, paw seams
    for (let y = 0; y < HH; y++)
      for (let x = 0; x < WW; x++) {
        const o = (Y0 + y) * size + X0 + x,
          a = sat(ink[o]);
        if (a > 0.003) {
          const I = sheet.ink || [0.07, 0.05, 0.05];
          cr[o] = lerp(cr[o], I[0], a);
          cg[o] = lerp(cg[o], I[1], a);
          cb[o] = lerp(cb[o], I[2], a);
          ro[o] = lerp(ro[o], 0.55, a);
          ht[o] = lerp(ht[o], 0.3, a);
        }
      }
    // bleed border across the wrap
    const pd = floor(pad);
    if (ch.wrap)
      for (let y = 0; y < HH; y++)
        for (let x = 0; x < pd; x++) {
          const row = (Y0 + y) * size + X0,
            inner = WW - 2 * pd;
          for (const F of [cr, cg, cb, ht, ro]) {
            F[row + x] = F[row + x + inner];
            F[row + WW - 1 - x] = F[row + WW - 1 - x - inner];
          }
        }
  }
  const colour = makeCanvas(size, size),
    relief = makeCanvas(size, size);
  const g1 = colour.getContext('2d', { willReadFrequently: true }),
    g2 = relief.getContext('2d', { willReadFrequently: true });
  const i1 = g1.createImageData(size, size),
    i2 = g2.createImageData(size, size);
  const d1 = i1.data,
    d2 = i2.data;
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    d1[p] = cr[i] * 255;
    d1[p + 1] = cg[i] * 255;
    d1[p + 2] = cb[i] * 255;
    d1[p + 3] = 255;
    d2[p] = ht[i] * 255;
    d2[p + 1] = ro[i] * 255;
    d2[p + 2] = 0;
    d2[p + 3] = 255;
  }
  g1.putImageData(i1, 0, 0);
  g2.putImageData(i2, 0, 0);
  return { colour, relief, height: height / 0.7 };
}
const round4 = x => Math.round(x / 2) * 2;

/** eye, nose leather, mouth and claw textures for one breed */
export function paintWet(A) {
  const size = 256,
    sh = A.sheet,
    col = makeCanvas(size, size),
    rel = makeCanvas(size, size),
    glow = makeCanvas(size, size);
  const g = col.getContext('2d', { willReadFrequently: true }),
    r = rel.getContext('2d', { willReadFrequently: true }),
    w = glow.getContext('2d', { willReadFrequently: true });
  const css = (c, a) => `rgba(${c.map(x => Math.round(sat(x) * 255)).join(',')},${a === undefined ? 1 : a})`;
  const R = rng(hashString(sh.id) ^ 77);
  const rough = (cell, v, h) => {
    r.fillStyle = `rgb(${Math.round((h === undefined ? 0.5 : h) * 255)},${Math.round(v * 255)},0)`;
    r.fillRect(...cell);
  };
  w.fillStyle = '#000';
  w.fillRect(0, 0, size, size);
  // eye, seen from the front
  const E = sh.eyes,
    cx = 64,
    cy = 64,
    ir = 64 * E.iris;
  g.fillStyle = css(E.white || [0.86, 0.82, 0.78]);
  g.fillRect(0, 0, 128, 128);
  let gr = g.createRadialGradient(cx, cy, ir * 0.1, cx, cy, ir);
  gr.addColorStop(0, css(E.inner));
  gr.addColorStop(0.55, css(E.mid));
  gr.addColorStop(0.86, css(E.outer));
  gr.addColorStop(1, css(E.rim));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(cx, cy, ir, 0, TAU);
  g.fill();
  for (let i = 0; i < 260; i++) {
    // iris fibres
    const a = R() * TAU,
      r0 = ir * (0.2 + 0.25 * R()),
      r1 = ir * (0.6 + 0.34 * R());
    g.strokeStyle = css(R() < 0.5 ? E.inner.map(x => x * 1.25) : E.outer.map(x => x * 0.75), 0.28);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(cx + cos(a) * r0, cy + sin(a) * r0);
    g.lineTo(cx + cos(a + 0.06) * r1, cy + sin(a + 0.06) * r1);
    g.stroke();
  }
  g.strokeStyle = css([0.03, 0.025, 0.03], 0.85);
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy, ir - 1, 0, TAU);
  g.stroke();
  g.fillStyle = '#050406';
  g.beginPath();
  g.ellipse(cx, cy, ir * E.pupil[0], ir * E.pupil[1], 0, 0, TAU);
  g.fill();
  // soft sky reflection and a catch-light, so eyes stay alive without an environment map
  gr = g.createLinearGradient(0, 18, 0, 70);
  gr.addColorStop(0, 'rgba(255,255,255,.34)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(cx, cy - ir * 0.36, ir * 0.72, ir * 0.42, 0, 0, TAU);
  g.fill();
  for (const [ctx, a] of [
    [g, 1],
    [w, 0.75]
  ]) {
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.ellipse(cx - ir * 0.3, cy - ir * 0.36, ir * 0.15, ir * 0.19, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${a * 0.5})`;
    ctx.beginPath();
    ctx.arc(cx + ir * 0.34, cy + ir * 0.34, ir * 0.07, 0, TAU);
    ctx.fill();
  }
  rough([0, 0, 128, 128], 0.06);
  // nose leather, seen from the front
  const C = sh.nose;
  g.fillStyle = css(C);
  g.fillRect(128, 0, 128, 128);
  rough([128, 0, 128, 128], 0.4);
  for (let i = 0; i < 1500; i++) {
    const x = 128 + R() * 128,
      y = R() * 128,
      v = R();
    g.fillStyle = css(
      C.map(c => c * (0.8 + 0.5 * v)),
      0.5
    );
    g.fillRect(x, y, 1.6, 1.6);
    r.fillStyle = `rgba(${Math.round(40 + 200 * v)},${Math.round(80 + 60 * v)},0,.8)`;
    r.fillRect(x, y, 2.2, 2.2);
  }
  const nost = A.isCat
    ? [[0.42, 0.16, 0.13, 0.09, 0.5]]
    : [
        [0.4, 0.04, 0.17, 0.2, 0.2],
        [0.62, 0.2, 0.18, 0.08, 0.5]
      ];
  for (const sd of [-1, 1])
    for (const n of nost) {
      g.fillStyle = css(
        C.map(c => c * 0.12),
        0.95
      );
      g.beginPath();
      g.ellipse(192 + sd * n[0] * 62, 64 + n[1] * 62, n[2] * 62, n[3] * 62, sd * n[4], 0, TAU);
      g.fill();
    }
  g.strokeStyle = css(
    C.map(c => c * 0.3),
    0.9
  );
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(192, 74);
  g.lineTo(192, 128);
  g.stroke();
  // tongue and mouth
  gr = g.createLinearGradient(0, 128, 0, 256);
  gr.addColorStop(0, '#8d3f46');
  gr.addColorStop(0.45, '#d8757c');
  gr.addColorStop(1, '#e68b8e');
  g.fillStyle = gr;
  g.fillRect(0, 128, 128, 128);
  rough([0, 128, 128, 128], 0.32);
  g.strokeStyle = 'rgba(120,40,50,.55)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(64, 128);
  g.lineTo(64, 246);
  g.stroke();
  for (let i = 0; i < 500; i++) {
    r.fillStyle = `rgba(${Math.round(80 + 150 * R())},80,0,.6)`;
    r.fillRect(R() * 128, 128 + R() * 128, 2, 2);
  }
  g.fillStyle = css(sh.claw || [0.16, 0.13, 0.12]);
  g.fillRect(128, 128, 64, 64);
  rough([128, 128, 64, 64], 0.42);
  g.fillStyle = css(sh.whisker || [0.95, 0.94, 0.92]);
  g.fillRect(192, 128, 64, 64);
  rough([192, 128, 64, 64], 0.5);
  g.fillStyle = css(sh.pad || [0.2, 0.15, 0.15]);
  g.fillRect(128, 192, 128, 64);
  rough([128, 192, 128, 64], 0.7);
  return { colour: col, relief: rel, glow };
}

/* ---- geometry assembly ------------------------------------------------- */

export class Builder {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.c = [];
    this.si = [];
    this.sw = [];
    this.i = [];
    this.count = 0;
  }
  vert(p, n, uv, col, skin) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.t.push(uv[0], uv[1]);
    if (col.length) this.c.push(col[0], col[1], col[2]);
    else this.c.push(col, col, col);
    let tot = 0,
      m = min(skin.length, 4);
    for (let k = 0; k < m; k++) tot += skin[k][1];
    for (let k = 0; k < 4; k++) {
      this.si.push(k < m ? skin[k][0] : 0);
      this.sw.push(k < m ? skin[k][1] / tot : 0);
    }
    return this.count++;
  }
  tri(a, b, c) {
    this.i.push(a, b, c);
  }
  /** closed or open grid of (nu+1) x (ns+1) vertices; fixes its own winding from the normals */
  grid(first, nu, ns) {
    const id = (i, j) => first + j * (nu + 1) + i;
    let vote = 0;
    const P = v => [this.p[v * 3], this.p[v * 3 + 1], this.p[v * 3 + 2]];
    for (let j = 0; j < ns; j += 2)
      for (let i = 0; i < nu; i += 2) {
        const a = id(i, j),
          n = vcross(vsub(P(id(i + 1, j)), P(a)), vsub(P(id(i, j + 1)), P(a)));
        vote += n[0] * this.n[a * 3] + n[1] * this.n[a * 3 + 1] + n[2] * this.n[a * 3 + 2];
      }
    for (let j = 0; j < ns; j++)
      for (let i = 0; i < nu; i++) {
        const a = id(i, j),
          b = id(i + 1, j),
          c = id(i + 1, j + 1),
          d = id(i, j + 1);
        if (vote > 0) this.i.push(a, b, c, a, c, d);
        else this.i.push(a, c, b, a, d, c);
      }
  }
  geometry() {
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    G.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    G.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    G.setIndex(this.i);
    return G;
  }
}

const chartUV = (c, u, s) => [
  (c.rect[0] + ATLAS_PAD + u * (c.rect[2] - 2 * ATLAS_PAD)) / 1024,
  1 - (c.rect[1] + ATLAS_PAD + s * (c.rect[3] - 2 * ATLAS_PAD)) / 1024
];

export function addCharts(A, B) {
  for (const c of A.charts) {
    const first = B.count;
    for (let j = 0; j <= c.ns; j++)
      for (let i = 0; i <= c.nu; i++)
        B.vert(c.get(i, j), c.getN(i, j), chartUV(c, i / c.nu, j / c.ns), c.ao[c.idx(i, j)], c.skin(i, j));
    B.grid(first, c.nu, c.ns);
  }
}

/** layered, curved fur clumps. Each one samples the coat texture at its own root, so markings carry over. */
export function addTufts(A, B, budget) {
  const sheet = A.sheet,
    R = rng(hashString(sheet.id) ^ 4242),
    q = makeProbe();
  const out = [0, 0, 0, 0, 0];
  const cells = [];
  let totalW = 0;
  const collar = A.collar;
  for (const c of A.charts) {
    if (c.id === 'jaw') continue;
    for (let j = 0; j < c.ns; j++)
      for (let i = 0; i < c.nu; i++) {
        probe(A, c, (i + 0.5) / c.nu, (j + 0.5) / c.ns, q);
        out[0] = 0;
        out[1] = 1;
        out[2] = 0.35;
        out[3] = 0.25;
        out[4] = 1;
        sheet.coat(q, out, A);
        if (!(out[0] > 0.15) || !(out[1] > 0.01)) continue;
        const p0 = c.get(i, j),
          a = vsub(c.get(i + 1, j), p0),
          d = vsub(c.get(i, j + 1), p0);
        const area = vlen(vcross(a, d)) * 1e4; // cm2
        const w = (area * out[1]) / pow(out[0], 1.15);
        if (w <= 0) continue;
        totalW += w;
        cells.push([c, i, j, w]);
      }
  }
  if (!cells.length) return;
  const N = floor(budget);
  let acc = (R() * totalW) / N,
    run = 0;
  const down = [0, -1, 0];
  for (const [c, i, j, w] of cells) {
    run += w;
    while (acc < run) {
      acc += totalW / N;
      const u = (i + R()) / c.nu,
        s = (j + R()) / c.ns;
      probe(A, c, u, s, q);
      out[0] = 0;
      out[1] = 1;
      out[2] = 0.35;
      out[3] = 0.25;
      out[4] = 1;
      sheet.coat(q, out, A);
      let len = out[0] * CM * (0.7 + 0.6 * R());
      if (len < 0.0012) continue;
      const n = [q.nx, q.ny, q.nz],
        p = [q.x, q.y, q.z];
      if (collar && c.id === 'torso') {
        // keep the collar visible
        const at = s * c.ns;
        const d = ((collar.s1 - at) / c.ns) * c.arc[c.ns];
        if (at > collar.s0 - 0.4 && at < collar.s1 + 0.4) continue;
        if (at < collar.s0 && len > d * 0.55) len = max(d * 0.55, 0.004);
      }
      if (c.part.slice(0, 3) === 'leg' && q.y < 0.012) continue;
      if (
        collar &&
        c.id === 'torso' &&
        s * c.ns > collar.s1 &&
        ((s * c.ns - collar.s1) / c.ns) * c.arc[c.ns] < 0.045 &&
        abs(q.x) < 0.03 &&
        q.v < 0
      )
        len *= 0.3; // window for the name tag
      // hair direction: along +s, with a little scatter
      const j0 = min(floor(s * c.ns), c.ns - 1),
        i0 = min(floor(u * c.nu), c.nu - 1);
      let fl = vsub(c.get(i0, j0 + 1), c.get(i0, j0));
      fl = vnorm(vadd(fl, n, -vdot(fl, n)));
      const side = vcross(fl, n),
        yaw = (R() - 0.5) * 0.9;
      fl = vadd([fl[0] * cos(yaw), fl[1] * cos(yaw), fl[2] * cos(yaw)], side, sin(yaw));
      const lift = out[2] * (0.6 + 0.8 * R());
      let d0 = vadd([fl[0] * cos(lift), fl[1] * cos(lift), fl[2] * cos(lift)], n, sin(lift));
      let d1 = vnorm(vadd(vadd(d0, down, out[3]), n, -0.22));
      const wd = vnorm(vadd(vcross(d0, n), n, (R() - 0.5) * 0.7));
      const half = len * 0.115 * out[4] * (0.7 + 0.6 * R());
      const root = vadd(p, n, -min(len * 0.1, 0.004));
      const m = vadd(root, d0, len * 0.5),
        tip = vadd(m, d1, len * 0.52);
      const sm = c.skin(min(Math.round(u * c.nu), c.nu), min(Math.round(s * c.ns), c.ns));
      const ds = (len / max(c.arc[c.ns], 0.02)) * 0.5;
      const uv0 = chartUV(c, u, s),
        uv1 = chartUV(c, u, min(s + ds * 0.5, 1)),
        uv2 = chartUV(c, u, min(s + ds, 1));
      const du = (((half / c.girth) * c.rect[2]) / 1024) * 0.8;
      const nr = vnorm(vadd(n, d0, -0.12)),
        nt = vnorm(vadd(n, wd, (R() - 0.5) * 0.5));
      const t0 = q.ao * 0.9,
        t1 = min(q.ao * 1.12, 1.06) * (0.94 + 0.12 * R());
      const a = B.vert(vadd(root, wd, -half * 0.8), nr, [uv0[0] - du, uv0[1]], t0, sm);
      const b = B.vert(vadd(root, wd, half * 0.8), nr, [uv0[0] + du, uv0[1]], t0, sm);
      const e = B.vert(vadd(m, wd, -half), nt, [uv1[0] - du, uv1[1]], (t0 + t1) / 2, sm);
      const f = B.vert(vadd(m, wd, half), nt, [uv1[0] + du, uv1[1]], (t0 + t1) / 2, sm);
      const g = B.vert(tip, nt, uv2, t1, sm);
      B.i.push(a, b, f, a, f, e, e, f, g); // drawn double-sided
    }
  }
}

/** small domes of wool for curly coats */
export function addCurls(A, B, budget) {
  const R = rng(hashString(A.sheet.id) ^ 991),
    q = makeProbe(),
    out = [0, 0, 0, 0, 0],
    cells = [];
  let tot = 0;
  for (const c of A.charts) {
    if (c.id === 'jaw') continue;
    for (let j = 0; j < c.ns; j++)
      for (let i = 0; i < c.nu; i++) {
        probe(A, c, (i + 0.5) / c.nu, (j + 0.5) / c.ns, q);
        out[0] = 0;
        out[1] = 1;
        A.sheet.coat(q, out, A);
        if (out[0] <= 0) continue;
        const p0 = c.get(i, j),
          w = (vlen(vcross(vsub(c.get(i + 1, j), p0), vsub(c.get(i, j + 1), p0))) * 1e4 * out[1]) / (out[0] * out[0]);
        tot += w;
        cells.push([c, i, j, w]);
      }
  }
  const N = floor(budget);
  let acc = (R() * tot) / N,
    run = 0;
  for (const [c, i, j, w] of cells) {
    run += w;
    while (acc < run) {
      acc += tot / N;
      const u = (i + R()) / c.nu,
        s = (j + R()) / c.ns;
      probe(A, c, u, s, q);
      A.sheet.coat(q, out, A);
      if (A.collar && c.id === 'torso' && s * c.ns > A.collar.s0 - 1.3 && s * c.ns < A.collar.s1 + 1.3) continue;
      const r = out[0] * CM * (0.7 + 0.6 * R()),
        n = [q.nx, q.ny, q.nz];
      if (q.y < r * 1.3) continue;
      const x = vnorm(vcross(n, abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
        y = vcross(n, x);
      const ctr = vadd([q.x, q.y, q.z], n, -r * 0.16),
        sm = c.skin(min(Math.round(u * c.nu), c.nu), min(Math.round(s * c.ns), c.ns));
      const uv = chartUV(c, u, s),
        du = ((r / c.girth) * c.rect[2]) / 1024,
        dv = ((r / c.arc[c.ns]) * c.rect[3]) / 1024;
      const top = B.vert(vadd(ctr, n, r), n, uv, q.ao * 1.1, sm),
        sp = R() * 6;
      const ring = [];
      for (const [el, rad] of [
        [0.95, 0.62],
        [0.2, 1.0]
      ])
        for (let a = 0; a < 6; a++) {
          const th = (TAU * (a + el)) / 6 + sp,
            wob = 1 + 0.16 * (R() - 0.5);
          const dirv = vadd(vadd([0, 0, 0], x, cos(th) * rad), y, sin(th) * rad);
          ring.push(
            B.vert(
              vadd(vadd(ctr, dirv, r * wob), n, r * sin(el) * 0.95),
              vnorm(vadd(dirv, n, el * 0.9 + 0.12)),
              [
                uv[0] + cos(th) * rad * du,
                clamp(uv[1] + sin(th) * rad * dv, 1 - (c.rect[1] + c.rect[3] - 2) / 1024, 1 - (c.rect[1] + 2) / 1024)
              ],
              q.ao * (el > 0.5 ? 1.02 : 0.66),
              sm
            )
          );
        }
      for (let a = 0; a < 6; a++) {
        const b = (a + 1) % 6;
        B.i.push(top, ring[a], ring[b], ring[a], ring[6 + a], ring[6 + b], ring[a], ring[6 + b], ring[b]);
      }
    }
  }
}

export function addLids(A, B) {
  const hc = A.head,
    w = n => [[A.bones.findIndex(b => b.name === n), 1]];
  const nearest = p => {
    let best = 0,
      d = 9;
    for (let i = 0; i < hc.pos.length; i += 3) {
      const x = hc.pos[i] - p[0],
        y = hc.pos[i + 1] - p[1],
        z = hc.pos[i + 2] - p[2],
        e = x * x + y * y + z * z;
      if (e < d) {
        d = e;
        best = i / 3;
      }
    }
    const i = best % (hc.nu + 1),
      j = (best / (hc.nu + 1)) | 0;
    return chartUV(hc, i / hc.nu, j / hc.ns);
  };
  const E = A.eyeSheet,
    nu = 12;
  for (const e of A.eyes)
    for (const up of [1, 0]) {
      const r = A.er,
        first = B.count;
      const edge = up ? E.open[0] : -E.open[1],
        far = up ? 2.5 : -2.3,
        R1 = r * (A.isCat ? (up ? 1.075 : 1.05) : up ? 1.12 : 1.08);
      const rows = [
        [r * 1.0, edge - (up ? 0.03 : -0.03)],
        [R1 * 0.99, edge],
        [R1 * 1.015, lerp(edge, far, 0.1)],
        [R1, lerp(edge, far, 0.28)],
        [R1, lerp(edge, far, 0.6)],
        [R1 * 0.96, far]
      ];
      rows.forEach(([rad, ph], j) => {
        for (let i = 0; i <= nu; i++) {
          const la = lerp(-1.45, 1.45, i / nu),
            cl = cos(la);
          const l = [sin(la), cl * sin(ph), cl * cos(ph)];
          const n = [0, 1, 2].map(k => e.x[k] * l[0] + e.y[k] * l[1] + e.z[k] * l[2]);
          const p = vadd(e.c, n, rad);
          const rim = j < 2 ? (A.sheet.lidRim === undefined ? 0.16 : A.sheet.lidRim) : j === 2 ? 0.6 : 0.95;
          const uv = nearest(vadd(e.c, vnorm(vadd(n, e.y, up ? 1.1 : -1.1)), r * (A.isCat ? 1.6 : 2.1)));
          B.vert(p, n, uv, rim, w(up ? 'lid' + e.n : 'head'));
        }
      });
      B.grid(first, nu, rows.length - 1);
    }
}

const cellUV = (cell, x, y) => [(cell[0] + 2 + x * (cell[2] - 4)) / 256, 1 - (cell[1] + 2 + y * (cell[3] - 4)) / 256];

/** eyeballs, nose, tongue, claws, whiskers: everything that should glisten */
export function addWet(A, B) {
  const w = n => [[A.bones.findIndex(b => b.name === n), 1]];
  const [nu, ns] = A.D.eye;
  for (const e of A.eyes) {
    const first = B.count;
    for (let j = 0; j <= ns; j++)
      for (let i = 0; i <= nu; i++) {
        const th = (PI * 0.62 * j) / ns,
          a = (TAU * i) / nu;
        const l = [sin(th) * cos(a), sin(th) * sin(a), cos(th)];
        const n = [0, 1, 2].map(k => e.x[k] * l[0] + e.y[k] * l[1] + e.z[k] * l[2]);
        B.vert(
          vadd(e.c, n, A.er * (1 + 0.05 * S(0.5, 0, th))),
          n,
          cellUV(WET.eye, 0.5 + l[0] * 0.5, 0.5 - l[1] * 0.5),
          1,
          w('eye' + e.n)
        );
      }
    B.grid(first, nu, ns);
  }
  {
    // nose
    const [nw, nh, nd] = A.h.nose,
      mu = 22,
      ms = 14,
      first = B.count,
      pts = [];
    for (let j = 0; j <= ms; j++)
      for (let i = 0; i <= mu; i++) {
        const th = (PI * 0.8 * j) / ms,
          a = (TAU * i) / mu;
        let x = sin(th) * cos(a),
          y = sin(th) * sin(a),
          z = cos(th);
        const u = cellUV(WET.nose, 0.5 + x * 0.5, 0.5 - y * 0.5);
        let dent = 0;
        if (A.isCat) {
          const d = Math.hypot((abs(x) - 0.42) / 0.2, (y + 0.16) / 0.14);
          dent = 0.22 * exp(-d * d);
          x *= lerp(0.2, 1.05, S(-0.95, 0.35, y));
          if (y > 0) y *= 0.72;
        } else {
          const d = Math.hypot((abs(x) - 0.42) / 0.23, (y + 0.06) / 0.24),
            d2 = Math.hypot((abs(x) - 0.68) / 0.2, (y + 0.26) / 0.1);
          dent = 0.42 * exp(-d * d) + 0.26 * exp(-d2 * d2) + 0.1 * bell(x, 0, 0.1) * S(0.1, -0.4, y);
          x = Math.sign(x) * pow(abs(x), 0.86) * lerp(0.62, 1.04, S(-1, 0.45, y));
          if (y > 0) y = pow(y, 0.9) * 0.92;
          z = z > 0 ? pow(z, 0.85) : z;
        }
        pts.push([A.nose[0] + x * nw, A.nose[1] + y * nh, A.nose[2] + (z - dent) * nd, u]);
      }
    const tmp = new Chart('nose', mu, ms, [0, 0, 1, 1]);
    pts.forEach((p, n) => {
      tmp.pos[n * 3] = p[0];
      tmp.pos[n * 3 + 1] = p[1];
      tmp.pos[n * 3 + 2] = p[2];
    });
    tmp.gridNormals();
    const m = tmp.idx(0, ms >> 1) * 3; // +x side must face +x
    if (tmp.nrm[m] < 0) {
      tmp.flip = true;
      tmp.gridNormals();
    }
    for (let i = 0; i <= mu; i++) tmp.setN(i, 0, [0, 0, 1]);
    pts.forEach((p, n) => B.vert(p, [tmp.nrm[n * 3], tmp.nrm[n * 3 + 1], tmp.nrm[n * 3 + 2]], p[3], 1, w('head')));
    B.grid(first, mu, ms);
  }
  if (A.isCat || A.sheet.pant) {
    // tongue
    const a = A.jawA,
      b = A.jawB,
      jr = A.jw[5],
      tw = A.jw[3] * (A.isCat ? 0.62 : 0.72),
      first = B.count,
      mu = 12,
      ms = 10;
    const y = jr * 0.85;
    const pts = A.isCat
      ? [
          [a[1] + y * 0.7, lerp(a[2], b[2], 0.3)],
          [b[1] + y * 0.9, lerp(a[2], b[2], 0.7)],
          [b[1] + y * 0.95, b[2]],
          [b[1] + y * 0.7, b[2] + jr * 0.5]
        ]
      : [
          [a[1] + y, lerp(a[2], b[2], 0.3)],
          [b[1] + y * 1.15, lerp(a[2], b[2], 0.65)],
          [b[1] + y * 1.35, b[2] + jr * 0.5],
          [b[1] + y * 0.3, b[2] + jr * 1.65],
          [b[1] - y * 1.5, b[2] + jr * 1.9]
        ];
    for (let j = 0; j <= ms; j++) {
      const s = j / ms,
        p = spline(pts, s),
        p1 = spline(pts, min(s + 0.04, 1)),
        p0 = spline(pts, max(s - 0.04, 0));
      const T = vnorm([0, p1[0] - p0[0], p1[1] - p0[1]]),
        U = [0, T[2], -T[1]];
      const wd = tw * (s > 0.75 ? sqrt(max(1 - pow((s - 0.75) / 0.25, 2), 0.02)) : lerp(0.85, 1, s)),
        th = jr * 0.2;
      for (let i = 0; i <= mu; i++) {
        const an = (TAU * i) / mu,
          cx = cos(an),
          sy = sin(an);
        const lift = th * sy + (cx * cx - 0.4) * tw * 0.22;
        B.vert(
          [cx * wd, p[0] + U[1] * lift, p[1] + U[2] * lift],
          vnorm([cx * 0.4 - cx * 0.4 * (sy > 0 ? 1.6 : 0), U[1] * (sy || 0.01), U[2] * (sy || 0.01)]),
          cellUV(WET.mouth, 0.5 + cx * 0.46, s),
          1,
          w('tongue')
        );
      }
    }
    B.grid(first, mu, ms);
  }
  if (!A.isCat)
    for (const [g, pre] of [
      [A.front, 'f'],
      [A.hind, 'h']
    ])
      for (const sd of [1, -1])
        for (let t = 0; t < 4; t++) {
          // claws
          const [pw, ph, pl] = g.paw,
            tx = [-0.66, -0.23, 0.23, 0.66][t] * pw,
            tz = [0.42, 0.64, 0.64, 0.42][t] * pl;
          const o = [sd * (g.P[0] + tx), ph * 0.42, g.P[2] + tz + pl * 0.34],
            tip = [o[0], ph * 0.06, o[2] + pl * 0.13],
            r = pw * 0.085;
          const id = [];
          for (let i = 0; i < 5; i++) {
            const a = (TAU * i) / 5;
            id.push(
              B.vert(
                [o[0] + cos(a) * r, o[1] + sin(a) * r * 1.5, o[2]],
                vnorm([cos(a), sin(a), 0.4]),
                cellUV(WET.claw, 0.5, 0.2),
                1,
                w(pre + (sd > 0 ? 'L' : 'R') + '4')
              )
            );
          }
          const q = B.vert(tip, [0, 0, 1], cellUV(WET.claw, 0.5, 0.8), 1.2, w(pre + (sd > 0 ? 'L' : 'R') + '4'));
          for (let i = 0; i < 5; i++) B.tri(id[i], id[(i + 1) % 5], q);
        }
  if (A.isCat) {
    // whiskers and brow whiskers
    const R = rng(5),
      mz = A.mz;
    const hair = (p, d, len, sag, wid) => {
      const sideV = vnorm(vcross(d, [0, 1, 0])),
        up = vcross(sideV, d),
        id = [];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4,
          c = vadd(vadd(p, d, len * t), [0, -1, 0], sag * len * t * t),
          h = wid * (1 - t * 0.85);
        id.push(
          B.vert(vadd(c, up, h), up, cellUV(WET.white, 0.3, t), 1, w('head')),
          B.vert(vadd(c, up, -h), up, cellUV(WET.white, 0.7, t), 1, w('head'))
        );
      }
      for (let k = 0; k < 4; k++) {
        const a = id[k * 2],
          b = id[k * 2 + 1],
          c = id[k * 2 + 2],
          e = id[k * 2 + 3];
        B.i.push(a, b, c, b, e, c, a, c, b, b, c, e);
      }
    };
    for (const sd of [1, -1]) {
      for (let n = 0; n < 7; n++) {
        const row = n % 3,
          o = [
            sd * mz[1] * (0.55 + 0.12 * (n >> 1)),
            A.my(A.tipZ) + mz[4] * (0.25 - 0.32 * row),
            A.tipZ - mz[4] * (0.55 + 0.14 * n)
          ];
        const dir = vnorm([sd, 0.28 - 0.24 * row + 0.1 * (R() - 0.5), 0.22 - 0.1 * (n >> 1)]);
        const hit = A.skullS.march([0, o[1], o[2]], [sd, 0, 0], 0.1);
        hair([sd * (hit - 0.0006), o[1], o[2]], dir, 0.052 + 0.016 * R(), 0.22, 0.00032);
      }
      const e = A.eyes[sd > 0 ? 0 : 1].c;
      for (let n = 0; n < 2; n++)
        hair(
          [e[0] + sd * 0.001, e[1] + A.er * 1.5, e[2] + A.er * 0.2],
          vnorm([sd * (0.35 + 0.3 * n), 1, 0.5]),
          0.028,
          0.35,
          0.00025
        );
    }
  }
}

/** neck strap geometry, following the real cross-section of the neck */
export function buildCollar(A) {
  const c = A.torso,
    sheet = A.sheet,
    rest = A.bones[A.index.neck2].p;
  const widthM = (sheet.collar.w || 1.8) * CM;
  const a1 = lerp(A.arc[A.iN2], A.arc[A.iHd], sheet.collar.at === undefined ? 0.3 : sheet.collar.at);
  const st = c.stations;
  const row = a => {
    let j = 0;
    while (j < c.ns - 1 && st[j + 1].a < a) j++;
    return j + clamp((a - st[j].a) / (st[j + 1].a - st[j].a), 0, 1);
  };
  const s0 = row(a1 - widthM / 2),
    s1 = row(a1 + widthM / 2);
  const nu = 40,
    B = new Builder(),
    th = sheet.collar.th * CM || 0.004,
    lift = (sheet.collar.lift || 0) * CM + 0.0015;
  const samp = (u, s) => {
    const gi = u * c.nu,
      i = floor(gi) % c.nu,
      fu = gi - floor(gi),
      j = min(floor(s), c.ns - 1),
      fs = s - j;
    const m = get => vmix(vmix(get(i, j), get(i + 1, j), fu), vmix(get(i, j + 1), get(i + 1, j + 1), fu), fs);
    return [m((x, y) => c.get(x, y)), vnorm(m((x, y) => c.getN(x, y)))];
  };
  // average radius per angle gives a clean, unlumpy strap
  const prof = [
    [-0.5, -0.9],
    [-0.5, 0.75],
    [-0.4, 1],
    [0, 1.06],
    [0.4, 1],
    [0.5, 0.75],
    [0.5, -0.9]
  ];
  const first = B.count,
    mid = samp(0.5, (s0 + s1) / 2),
    low = samp(0, (s0 + s1) / 2);
  const jm = (s0 + s1) / 2,
    axisDir = st[min(Math.round(jm), c.ns)].t;
  const ctr = vmix(mid[0], low[0], 0.5),
    upV = vnorm(vsub(mid[0], low[0])),
    axV = vnorm(vadd(axisDir, upV, -vdot(axisDir, upV)));
  const radii = [];
  for (let i = 0; i < nu; i++) {
    const a = (TAU * i) / nu,
      d = vnorm(vadd([sin(a), 0, 0], upV, -cos(a)));
    let r = 0;
    for (const s of [s0, jm, s1]) r += vdot(vsub(samp(i / nu, s)[0], ctr), d) / 3;
    radii.push(r);
  }
  const smooth = radii.map((_, i) => {
    let m = 0,
      w = 0;
    for (let k = -1; k <= 1; k++) {
      const g = 2 - abs(k);
      m += radii[(i + k + nu) % nu] * g;
      w += g;
    }
    return max(m / w, radii[i] - 0.001);
  });
  const at = (i, along, out) => {
    const a = (TAU * i) / nu,
      d = vadd([sin(a), 0, 0], upV, -cos(a));
    return [vsub(vadd(vadd(ctr, d, smooth[((i % nu) + nu) % nu] + lift + out), axV, along), rest), d];
  };
  for (let j = 0; j < prof.length; j++)
    for (let i = 0; i <= nu; i++) {
      const [p, d] = at(i, prof[j][0] * widthM, prof[j][1] * th);
      const edge = prof[j][0] * 2;
      B.vert(
        p,
        vnorm(
          vadd(
            [d[0] * (1 - abs(edge) * 0.6), d[1] * (1 - abs(edge) * 0.6), d[2] * (1 - abs(edge) * 0.6)],
            axV,
            edge * 0.8
          )
        ),
        [(i / nu) * 12, 1 - j / (prof.length - 1)],
        1,
        [[0, 1]]
      );
    }
  B.grid(first, nu, prof.length - 1);
  const strap = B.geometry();
  strap.deleteAttribute('skinIndex');
  strap.deleteAttribute('skinWeight');
  const [top, topD] = at(nu / 2, 0, th),
    [bot] = at(0, 0, th),
    [side, sideD] = at(Math.round(nu * 0.28), 0, th);
  const rest0 = samp(0, row(a1 + widthM * 1.25)),
    rest1 = samp(0, row(a1 + widthM * 0.62)); // where the tag lies on the chest
  return {
    tag: vsub(rest0[0], rest),
    tagN: rest0[1],
    link: vsub(rest1[0], rest),
    strap,
    s0,
    s1,
    top,
    topD,
    bot,
    side,
    sideD,
    axV,
    upV,
    widthM,
    th
  };
}
