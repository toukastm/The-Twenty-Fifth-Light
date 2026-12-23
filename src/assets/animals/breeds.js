import { S, TAU, bell, cellular, lerp, noise, sat } from './maths.js';
const { sin, cos, sqrt, abs, min, max } = Math;

/* ======================================================================== *
 * 5. Breed sheets. Lengths in centimetres, colours in sRGB 0..1
 * ======================================================================== */

const put = (c, col) => {
  c[0] = col[0];
  c[1] = col[1];
  c[2] = col[2];
};
const mix = (c, col, a) => {
  if (a <= 0) return;
  if (a > 1) a = 1;
  c[0] += (col[0] - c[0]) * a;
  c[1] += (col[1] - c[1]) * a;
  c[2] += (col[2] - c[2]) * a;
};
const N1 = (q, f, o) => noise(q.x * f + (o || 0), q.y * f + 3.7, q.z * f - 1.9);
const isLeg = q => q.part === 'legF' || q.part === 'legH';

/** eyeliner, lips, mouth interior: shared by every breed */
function faceInk(q, c, A, liner, lips) {
  if (q.part === 'head') {
    const e = A.eyes[q.x >= 0 ? 0 : 1].c,
      r = A.er;
    const dx = q.x - e[0],
      dy = q.y - e[1],
      dz = q.z - e[2],
      d = sqrt(dx * dx + dy * dy + dz * dz) / r;
    c[3] = max(c[3], liner * (A.isCat ? 0.6 : 0.4) * S(1.34, 1.08, d));
    const yy = (q.y - A.my(q.z)) / lerp(A.mz[3], A.mz[4], sat(q.mt));
    const front = S(-0.35, 0.05, q.mt);
    if (A.isCat) {
      const fx = abs(q.x) / A.mz[2],
        fy = (q.y - A.nose[1]) / A.mz[4];
      const face = S(0.3, 0.8, q.nz) * S(0.2, 0.55, q.hz);
      c[3] = max(c[3], lips * face * S(0.1, 0.02, fx) * S(0, -0.25, fy));
      c[3] = max(c[3], lips * S(-0.7, -0.98, yy) * front);
    } else {
      c[3] = max(c[3], lips * S(-0.66, -0.9, yy + 0.06 * N1(q, 90)) * front);
      c[3] = max(c[3], 0.8 * lips * S(0.05, 0.01, abs(q.x) / A.mz[2]) * S(0.55, 0.9, q.nz) * S(0.85, 0.97, q.mt));
    }
  } else if (q.part === 'jaw') {
    c[3] = max(c[3], 0.92 * S(0.25, 0.6, q.ny));
  }
}
/** pink, finely furred inner ear */
function earInner(q, c, pink, hair, amount) {
  if (q.part !== 'ear') return;
  const a = S(0.15, 0.55, q.inner) * (amount === undefined ? 1 : amount);
  mix(
    c,
    pink.map(x => min(x * 1.12, 1)),
    a * 0.9 * S(1.1, 0.6, q.s)
  );
  mix(c, hair, a * (0.3 + 0.55 * S(0.45, 0, q.s)));
}

/** hair length map: turns a short table of lengths into a coat function */
function coatOf(t) {
  return (q, o) => {
    let len = 0,
      lift = 0.32,
      droop = 0.25,
      dens = 1;
    if (q.part === 'torso') {
      const neck = S(-0.1, 0.25, q.nk);
      len = lerp(t.body, t.neck, neck);
      const belly = S(-0.45, -0.85, q.v) * (1 - neck) * S(0.34, 0.2, q.zr);
      len = lerp(len, t.belly, belly);
      droop = lerp(droop, 0.55, belly);
      const chest = S(-0.1, 0.55, q.nz) * S(0.16, 0.3, q.zr) * S(0.35, -0.25, q.v) * S(1.05, 0.5, q.nk);
      len = lerp(len, t.chest, chest);
      lift = lerp(lift, 0.42, max(chest, neck * 0.6));
      droop = lerp(droop, 0.5, chest);
      const rump = S(-0.3, -0.42, q.zr) * S(0.95, 0.4, q.ny);
      len = lerp(len, t.rump, rump);
      lift = lerp(lift, 0.5, rump);
      droop = lerp(droop, 0.5, rump);
      if (q.nk > 0.98) dens = 0.1;
    } else if (q.part === 'legF') {
      const back = S(0.1, -0.6, q.nz) * S(0.16, 0.4, q.ly);
      len = lerp(t.leg || 0, t.legF, back);
      lift = lerp(0.2, 0.55, back);
      droop = 0.4;
      if (q.out < -0.5 && q.ly > 0.75) dens = 0.1;
    } else if (q.part === 'legH') {
      const back = S(0.05, -0.6, q.nz) * S(0.42, 0.62, q.ly);
      len = lerp(t.thigh === undefined ? t.leg || 0 : lerp(t.leg || 0, t.thigh, S(0.45, 0.7, q.ly)), t.legH, back);
      lift = lerp(0.22, 0.5, back);
      droop = 0.45;
      if (q.out < -0.5 && q.ly > 0.7) dens = 0.1;
    } else if (q.part === 'tail') {
      len =
        t.tail *
        lerp(t.tailRoot === undefined ? 0.55 : t.tailRoot, 1, S(0, 0.35, q.s)) *
        lerp(1, t.tailTip === undefined ? 0.8 : t.tailTip, S(0.7, 1, q.s));
      len *= lerp(1, t.tailTop === undefined ? 0.7 : t.tailTop, S(-0.2, 0.7, q.v));
      lift = t.tailLift || 0.5;
      droop = t.tailDroop === undefined ? 0.25 : t.tailDroop;
      dens = 2.6;
    } else if (q.part === 'head') {
      const cheek = S(0.3, 0.75, abs(q.hx)) * S(0.4, 0, q.hz) * S(0.55, 0, q.hy);
      const under = S(-0.3, -0.75, q.hy) * S(0.5, 0.1, q.hz);
      const crown = S(0.35, 0.8, q.ny) * S(0.55, 0.1, q.hz);
      len = max(t.cheek * max(cheek, under), (t.crown || 0) * crown);
      lift = 0.36;
      droop = 0.2;
      dens = 2.6;
    } else if (q.part === 'ear') {
      const edge = S(0.72, 0.95, abs(cos(TAU * q.u)));
      const tuft = S(0.3, 0.7, q.inner) * S(0.45, 0.1, q.s);
      len = max((t.ear || 0) * max(edge, t.earAll || 0), (t.earIn || 0) * tuft);
      lift = 0.3;
      droop = t.earDroop || 0;
      dens = 2.2;
    }
    o[0] = len;
    o[1] = dens * S(0.25, 1.1, len);
    o[2] = lift;
    o[3] = droop;
    o[4] = t.width || 1;
  };
}

const BROWN_EYE = {
  iris: 1.02,
  inner: [0.42, 0.22, 0.09],
  mid: [0.3, 0.15, 0.06],
  outer: [0.18, 0.09, 0.04],
  rim: [0.05, 0.03, 0.02],
  pupil: [0.5, 0.5],
  white: [0.72, 0.66, 0.6]
};
const catEye = (inner, mid, outer, slit) => ({
  iris: 0.74,
  inner,
  mid,
  outer,
  rim: [0.06, 0.05, 0.04],
  pupil: [slit || 0.4, 0.66],
  white: [0.8, 0.8, 0.78]
});

export const SHEETS = {};
const breed = (id, sheet) => {
  sheet.id = id;
  SHEETS[id] = sheet;
};

/* ------------------------------ dogs ------------------------------------ */

breed('golden_retriever', {
  type: 'dog',
  tufts: 6400,
  pant: 0.24,
  body: {
    L: 60,
    wy: 57,
    ry: 56,
    cd: 25,
    cw: 10.4,
    ld: 19.5,
    lw: 8.8,
    pd: 20,
    pw: 9.2,
    n0: 9.6,
    n1: 7.2,
    f: { r: [4.4, 3.6, 2.7, 2.4], sh: [4.6, 10.5, 7.6], paw: [3.6, 3.1, 5.0] },
    h: { r: [5.2, 4.0, 2.5, 2.2], th: [5.3, 12.5, 9.6] }
  },
  head: {
    at: [68.5, 37],
    skull: [7.1, 6.3, 7.4],
    muzzle: [8.2, 4.4, 4.0, 4.4, 3.8, -1.7, -2.1],
    brow: [2.7, 2.6, 3.6, 2.4, 2.0, 2.6],
    cheek: [3.4, -2.2, 1.5, 2.9, 2.8, 4.0],
    flews: [1.8, -1.7, 2.8, 2.2, 2.2, 3.0],
    jaw: [1, 2.8, 3.8, 2.9, 2.0, 1.65],
    nose: [2.05, 1.65, 1.5, 1.9],
    eye: { dir: [0.5, 0.34, 0.8], r: 1.2, look: [0.35, 0.05, 1], slant: 0.02, open: [0.46, 0.4], sink: 0.66 }
  },
  ear: {
    round: 0.62,
    base: [5.7, 2.6, -1.6],
    path: [
      [0, 0, 0],
      [1.9, 0.5, 0.3],
      [3.2, -2.4, 1.0],
      [3.3, -6.6, 1.8],
      [2.5, -10.8, 2.0]
    ],
    face: [0, -1, 0.1],
    w: [2.2, 3.2, 4.0, 4.2, 3.4],
    th: 0.5,
    cup: [-0.1, -0.22],
    hinge: 0.35
  },
  tail: {
    path: [
      [0, 0],
      [-1.2, -8],
      [-2.6, -17],
      [-0.8, -27],
      [5, -35]
    ],
    r: [3.2, 2.6, 2.2, 1.8, 1.0],
    wag: [0.3, 0.16, 8.5]
  },
  collar: { w: 2.4, th: 0.45, lift: 0.15, colour: '#b3202a' },
  fur: {
    len: { body: 3.2, head: 1.0, jaw: 0.8, ear: 2.0, legF: 1.4, legH: 1.8, tail: 4 },
    contrast: 0.3,
    wave: 0.55,
    rough: 0.66
  },
  coat: coatOf({
    body: 2.6,
    neck: 4.2,
    chest: 6.5,
    belly: 6,
    rump: 6.5,
    leg: 0.5,
    legF: 5,
    thigh: 2.4,
    legH: 6.5,
    tail: 9.5,
    tailTop: 0.55,
    tailTip: 0.9,
    tailDroop: 0.7,
    tailLift: 0.4,
    cheek: 2.2,
    crown: 0.5,
    ear: 2.2,
    earAll: 0.25,
    earDroop: 0.4
  }),
  eyes: BROWN_EYE,
  nose: [0.075, 0.06, 0.06],
  paint(q, c, A) {
    const n = N1(q, 9),
      f = N1(q, 34, 5);
    put(c, [0.8, 0.545, 0.265]);
    mix(c, [0.7, 0.43, 0.175], 0.75 * S(0.15, 0.95, q.ny + 0.25 * n));
    mix(c, [0.93, 0.76, 0.52], 0.8 * S(-0.05, -0.8, q.ny + 0.2 * n));
    if (q.part === 'torso') {
      mix(c, [0.93, 0.775, 0.54], 0.75 * S(0.1, 0.7, q.nz) * S(0.4, -0.4, q.v));
      mix(c, [0.92, 0.75, 0.5], 0.7 * S(-0.36, -0.46, q.zr) * S(0.6, 0, q.ny));
    }
    if (isLeg(q)) {
      mix(c, [0.93, 0.78, 0.55], 0.75 * S(0, -0.6, q.nz) * S(0.2, 0.5, q.ly));
      mix(c, [0.9, 0.71, 0.45], 0.55 * S(0.35, 0.05, q.ly));
    }
    if (q.part === 'tail') mix(c, [0.94, 0.79, 0.56], 0.85 * S(0.2, -0.5, q.v) + 0.3 * S(0.8, 1, q.s));
    if (q.part === 'ear') mix(c, [0.62, 0.36, 0.135], 0.85);
    if (q.part === 'head' || q.part === 'jaw') {
      mix(c, [0.9, 0.7, 0.44], 0.65 * S(-0.5, 0.3, q.mt));
      mix(c, [0.9, 0.72, 0.48], 0.5 * bell(q.hy, 0.55, 0.22) * bell(abs(q.hx), 0.42, 0.22) * S(0.2, 0.6, q.hz));
    }
    const k = 1 + 0.07 * f;
    c[0] *= k;
    c[1] *= k;
    c[2] *= k;
    faceInk(q, c, A, 0.9, 0.85);
  }
});

breed('corgi', {
  type: 'dog',
  tufts: 5200,
  pant: 0.22,
  body: {
    L: 47,
    wy: 29.5,
    ry: 29.5,
    cd: 16,
    cw: 8.4,
    ld: 14,
    lw: 7.8,
    pd: 15,
    pw: 8.3,
    rump: 5.2,
    n0: 7.8,
    n1: 6.3,
    f: { r: [3.3, 2.9, 2.35, 2.2], sh: [3.5, 6, 5.2], paw: [3.0, 2.4, 4.0] },
    h: { r: [4.0, 3.2, 2.2, 2.05], th: [4.4, 8.2, 7.6] }
  },
  head: {
    at: [40, 25.5],
    skull: [6.5, 5.5, 6.1],
    muzzle: [6.4, 3.3, 2.15, 3.1, 2.0, -1.5, -2.1],
    brow: [2.5, 2.2, 3.2, 2.2, 1.8, 2.2],
    cheek: [3.6, -1.9, 1.2, 3.0, 2.9, 3.4],
    jaw: [1, 2.0, 2.1, 1.75, 1.5, 1.1],
    nose: [1.35, 1.1, 1.05, 1.0],
    eye: { dir: [0.5, 0.26, 0.82], r: 1.06, look: [0.32, 0.05, 1], slant: 0.12, open: [0.5, 0.42], sink: 0.64 }
  },
  ear: {
    base: [3.6, 3.4, -1.0],
    round: 0.9,
    path: [
      [0, 0, 0],
      [0.9, 2.5, -0.1],
      [1.7, 5.1, -0.2],
      [2.4, 7.5, -0.3]
    ],
    face: [0.34, 0, 1],
    w: [3.8, 3.4, 2.5, 0.9],
    th: 0.5,
    cup: [0.55, 0.2],
    hinge: 0.5
  },
  tail: {
    y: 1,
    path: [
      [0, 0],
      [0.8, -1.4],
      [1.3, -2.8],
      [1.4, -4.0]
    ],
    r: [2.8, 2.8, 2.4, 1.4],
    wag: [0.34, 0.02, 11]
  },
  collar: { w: 1.9, th: 0.4, lift: 0.15, colour: '#1f6b45' },
  fur: {
    len: { body: 2.4, head: 0.9, jaw: 0.7, ear: 0.8, legF: 1.0, legH: 1.3, tail: 2.4 },
    contrast: 0.26,
    wave: 0.2,
    rough: 0.7
  },
  coat: coatOf({
    body: 1.7,
    neck: 3.2,
    chest: 4.4,
    belly: 2.8,
    rump: 4.6,
    leg: 0.4,
    legF: 1.6,
    thigh: 2.4,
    legH: 4.2,
    tail: 3.4,
    tailTop: 1,
    tailRoot: 0.9,
    tailLift: 0.6,
    cheek: 3.0,
    crown: 0.5,
    earIn: 1.8,
    ear: 0.4
  }),
  eyes: BROWN_EYE,
  nose: [0.07, 0.06, 0.06],
  paint(q, c, A) {
    const n = N1(q, 13),
      f = N1(q, 40, 2);
    const red = [0.745, 0.475, 0.235],
      white = [0.955, 0.935, 0.895];
    put(c, red);
    mix(c, [0.57, 0.33, 0.15], 0.55 * S(0.45, 1, q.ny + 0.3 * n));
    let w = 0;
    if (q.part === 'torso') {
      w = S(-0.38, -0.62, q.v + 0.16 * n);
      w = max(w, S(0.2, 0.34, q.nk + 0.1 * n) * S(0.98, 0.86, q.nk + 0.05 * n) * S(0.94, 0.75, q.v + 0.1 * n));
      w = max(w, S(0.2, 0.55, q.nz + 0.2 * n) * S(0.35, -0.05, q.v));
      mix(c, [0.9, 0.72, 0.48], 0.7 * S(-0.39, -0.47, q.zr) * S(0.8, 0.1, q.ny));
      w = max(w, 0.8 * S(-0.44, -0.5, q.zr) * S(0.2, -0.5, q.ny));
    } else if (q.part === 'legF') w = S(0.82, 0.62, q.ly + 0.1 * n);
    else if (q.part === 'legH') {
      w = S(0.42, 0.3, q.ly + 0.08 * n);
      w = max(w, S(0.2, -0.4, q.out));
      mix(c, [0.9, 0.72, 0.48], 0.7 * S(-0.2, -0.8, q.nz));
    } else if (q.part === 'tail') w = 0.8 * S(-0.5, -0.8, q.v);
    else if (q.part === 'head') {
      const ax = abs(q.hx);
      w = S(0.34, 0.2, ax + 0.03 * n) * S(-0.55, 0.05, q.hz); // blaze
      w = max(w, S(-0.45, -0.05, q.mt) * S(0.95, 0.35, q.hy + 0.35 * ax)); // muzzle
      w = max(w, S(-0.35, -0.62, q.hy + 0.25 * (ax - 0.6))); // throat
      mix(c, [0.87, 0.63, 0.36], 0.6 * bell(q.hy, 0.5, 0.2) * bell(ax, 0.45, 0.16) * S(0.4, 0.7, q.hz));
      mix(c, [0.86, 0.62, 0.34], 0.5 * S(0.5, 0.9, ax) * S(0.2, -0.3, q.hy));
    } else if (q.part === 'jaw') w = 1;
    else if (q.part === 'ear') mix(c, [0.55, 0.29, 0.11], 0.5 * S(0.5, 1, q.s));
    mix(c, white, w);
    const k = 1 + 0.05 * f;
    c[0] *= k;
    c[1] *= k;
    c[2] *= k;
    earInner(q, c, [0.8, 0.56, 0.5], [0.92, 0.84, 0.74]);
    faceInk(q, c, A, 0.92, 0.85);
  }
});

breed('shiba_inu', {
  type: 'dog',
  tufts: 5200,
  body: {
    L: 41,
    wy: 38.5,
    ry: 38,
    cd: 17.5,
    cw: 7.6,
    ld: 14,
    lw: 6.6,
    pd: 14.5,
    pw: 7.1,
    n0: 7.6,
    n1: 6.5,
    f: { r: [3.1, 2.6, 2.0, 1.85], sh: [3.3, 7.4, 5.6], paw: [2.6, 2.3, 3.6] },
    h: { r: [3.8, 2.9, 1.9, 1.7], th: [4.0, 9, 7.2] }
  },
  head: {
    at: [48.5, 25],
    skull: [6.0, 5.2, 5.5],
    muzzle: [5.4, 2.9, 2.05, 2.8, 1.95, -1.5, -2.0],
    brow: [2.3, 2.3, 2.9, 2.1, 1.7, 2.0],
    cheek: [3.5, -1.7, 0.8, 2.9, 2.9, 3.2],
    jaw: [1, 1.9, 1.95, 1.65, 1.45, 1.05],
    nose: [1.25, 1.0, 1.0, 0.95],
    eye: { dir: [0.47, 0.25, 0.84], r: 1.0, look: [0.3, 0.05, 1], slant: 0.34, open: [0.36, 0.34], sink: 0.66 }
  },
  ear: {
    base: [3.5, 3.5, -0.2],
    path: [
      [0, 0, 0],
      [0.6, 2.2, 0.35],
      [1.1, 4.4, 0.8],
      [1.5, 6.3, 1.3]
    ],
    face: [0.3, 0, 1],
    w: [2.5, 2.35, 1.5, 0.3],
    th: 0.55,
    cup: [0.5, 0.2],
    hinge: 0.5
  },
  tail: {
    y: 1.4,
    path: [
      [0, 0],
      [4.4, -3.6],
      [10, -3.4, 0.3],
      [13.6, 1.6, 0.8],
      [11.6, 7.4, 1.6],
      [6.6, 8.6, 2.6],
      [4.6, 5.0, 3.6]
    ],
    r: [2.2, 2.5, 2.7, 2.7, 2.5, 2.1, 1.0],
    wag: [0.14, 0.02, 9]
  },
  collar: { w: 1.7, th: 0.36, lift: 0.15, colour: '#a81e2b' },
  fur: {
    len: { body: 2.0, head: 0.8, jaw: 0.6, ear: 0.6, legF: 0.9, legH: 1.1, tail: 2.6 },
    contrast: 0.26,
    wave: 0.12,
    rough: 0.72,
    tick: [0.15, 0.08, 0.05]
  },
  coat: coatOf({
    body: 1.3,
    neck: 2.6,
    chest: 2.8,
    belly: 1.7,
    rump: 2.8,
    leg: 0.3,
    legF: 1.0,
    thigh: 1.6,
    legH: 2.6,
    tail: 3.6,
    tailTop: 1,
    tailRoot: 0.8,
    tailTip: 0.8,
    tailLift: 0.62,
    tailDroop: 0,
    cheek: 2.6,
    crown: 0.4,
    earIn: 1.2,
    ear: 0.3
  }),
  eyes: { ...BROWN_EYE, inner: [0.3, 0.15, 0.06], mid: [0.2, 0.1, 0.045], outer: [0.12, 0.06, 0.03] },
  nose: [0.065, 0.055, 0.055],
  paint(q, c, A) {
    const n = N1(q, 15),
      f = N1(q, 44, 2),
      ax = abs(q.hx);
    put(c, [0.745, 0.445, 0.215]);
    mix(c, [0.61, 0.335, 0.15], 0.6 * S(0.2, 0.95, q.ny + 0.3 * n));
    const cream = [0.965, 0.905, 0.81];
    let w = 0,
      t = 0;
    if (q.part === 'torso') {
      w = S(-0.2, -0.6, q.v + 0.14 * n);
      w = max(w, S(0.05, 0.6, q.nz + 0.15 * n) * S(0.3, -0.25, q.v) * S(0.1, 0.25, q.zr));
      w = max(w, 0.9 * S(-0.43, -0.49, q.zr) * S(0.3, -0.3, q.ny));
      t = 0.42 * S(0.1, 0.8, q.v + 0.2 * n);
    } else if (isLeg(q)) {
      w = max(S(0.15, -0.5, q.out), 0.75 * S(0.3, 0.08, q.ly + 0.06 * n));
      if (q.part === 'legH') w = max(w, S(-0.3, -0.85, q.nz) * S(0.35, 0.6, q.ly));
      else w = max(w, 0.5 * S(0, -0.8, q.nz));
      t = 0.12 * S(0.5, 1, q.ly);
    } else if (q.part === 'tail') {
      w = S(0.15, -0.35, q.v + 0.2 * n);
      t = 0.5 * S(0, 0.6, q.v);
    } else if (q.part === 'head') {
      w = S(0.42, 0.62, ax + 0.05 * n) * S(0.16, -0.1, q.hy) * S(-0.6, -0.2, q.hz); // cheeks
      w = max(w, S(-0.28, -0.5, q.hy + 0.1 * n)); // throat
      w = max(w, S(-0.35, 0.05, q.mt) * S(0.16, 0.34, ax + 0.06 * (1 - q.mt)) * S(0.35, 0, q.hy)); // muzzle sides
      w = max(w, S(0.82, 0.98, q.mt) * 0.8);
      const ex = (ax - 0.37) / 0.12,
        ey = (q.hy - 0.66) / 0.11;
      w = max(w, 0.95 * S(1.35, 0.6, sqrt(ex * ex + ey * ey)) * S(0.3, 0.5, q.hz)); // eyebrow dots
      t = 0.26 * S(0.3, 0.9, q.hy) * (1 - w);
      mix(c, [0.52, 0.26, 0.1], 0.35 * S(0.15, 0.05, ax) * S(-0.1, 0.4, q.mt));
    } else if (q.part === 'jaw') w = 1;
    else if (q.part === 'ear') {
      mix(c, [0.58, 0.28, 0.1], 0.5);
      t = 0.35;
    }
    mix(c, cream, w);
    c[7] = t * (1 - w);
    const k = 1 + 0.05 * f;
    c[0] *= k;
    c[1] *= k;
    c[2] *= k;
    earInner(q, c, [0.83, 0.62, 0.53], [0.95, 0.88, 0.78]);
    faceInk(q, c, A, 1, 0.9);
  }
});

breed('husky', {
  type: 'dog',
  tufts: 6000,
  body: {
    L: 57,
    wy: 56,
    ry: 55,
    cd: 23,
    cw: 9.3,
    ld: 17.5,
    lw: 7.9,
    pd: 18.5,
    pw: 8.4,
    n0: 9.6,
    n1: 7.9,
    f: { r: [4.0, 3.2, 2.5, 2.25], sh: [4.3, 10, 7.2], paw: [3.4, 2.9, 4.9] },
    h: { r: [4.8, 3.6, 2.35, 2.05], th: [5.0, 12.2, 9.2] }
  },
  head: {
    s: 1.05,
    at: [69, 34.5],
    skull: [6.9, 5.9, 6.6],
    muzzle: [8.0, 3.6, 2.8, 3.5, 2.7, -1.5, -2.0],
    brow: [2.6, 2.5, 3.4, 2.3, 1.8, 2.4],
    cheek: [3.5, -1.8, 1.0, 3.0, 3.0, 3.8],
    jaw: [1, 2.3, 2.5, 2.0, 1.8, 1.3],
    nose: [1.5, 1.25, 1.2, 1.2],
    eye: { dir: [0.48, 0.28, 0.82], r: 1.12, look: [0.32, 0.05, 1], slant: 0.3, open: [0.42, 0.36], sink: 0.66 }
  },
  ear: {
    base: [3.5, 3.9, -0.9],
    path: [
      [0, 0, 0],
      [0.5, 2.9, 0.1],
      [0.9, 5.8, 0.3],
      [1.2, 8.4, 0.5]
    ],
    face: [0.26, 0, 1],
    w: [2.9, 2.75, 1.75, 0.3],
    th: 0.65,
    cup: [0.55, 0.2],
    hinge: 0.5
  },
  tail: {
    y: 0.6,
    path: [
      [0, 0],
      [3.5, -7.5],
      [12, -13],
      [21.5, -11],
      [27, -3],
      [26, 4.5]
    ],
    r: [2.6, 3.4, 3.9, 3.9, 3.2, 1.2],
    wag: [0.16, 0.05, 6.5]
  },
  collar: { w: 2.2, th: 0.42, lift: 0.15, colour: '#20528f' },
  fur: {
    len: { body: 2.8, head: 0.9, jaw: 0.7, ear: 0.7, legF: 1.1, legH: 1.4, tail: 3.6 },
    contrast: 0.36,
    wave: 0.15,
    rough: 0.7,
    tick: [0.07, 0.07, 0.08]
  },
  coat: coatOf({
    body: 2.0,
    neck: 4.0,
    chest: 4.2,
    belly: 2.6,
    rump: 3.8,
    leg: 0.4,
    legF: 1.4,
    thigh: 2.2,
    legH: 3.8,
    tail: 6.2,
    tailTop: 1,
    tailRoot: 0.6,
    tailTip: 0.9,
    tailLift: 0.6,
    tailDroop: 0,
    cheek: 3.4,
    crown: 0.5,
    earIn: 1.8,
    ear: 0.4
  }),
  eyes: {
    iris: 0.96,
    inner: [0.62, 0.85, 1.0],
    mid: [0.4, 0.7, 0.96],
    outer: [0.22, 0.48, 0.82],
    rim: [0.05, 0.09, 0.2],
    pupil: [0.34, 0.34],
    white: [0.86, 0.86, 0.86]
  },
  nose: [0.06, 0.055, 0.06],
  paint(q, c, A) {
    const n = N1(q, 11),
      f = N1(q, 36, 2),
      ax = abs(q.hx);
    const black = [0.105, 0.105, 0.12],
      grey = [0.42, 0.42, 0.44],
      white = [0.955, 0.955, 0.95];
    put(c, black);
    let w = 0,
      g = 0; // g: wolf-grey transition band
    if (q.part === 'torso') {
      const line = q.v + 0.2 * n;
      w = S(-0.18, -0.42, line);
      g = S(0.22, -0.22, line);
      const ch = S(0.1, 0.5, q.nz + 0.15 * n) * S(0.3, -0.1, q.v);
      w = max(w, ch);
      w = max(w, S(0.35, -0.15, q.v + 0.1 * n) * S(0.25, 0.45, q.nk));
      g = max(g, 0.7 * S(0.2, 0.5, q.nk) * S(0.75, 0.3, q.v));
      const breech = S(-0.42, -0.48, q.zr) * S(0.4, -0.1, q.ny);
      w = max(w, breech);
    } else if (isLeg(q)) {
      const top = q.part === 'legF' ? 0.88 : 0.62;
      w = S(top + 0.06, top - 0.12, q.ly + 0.12 * n);
      g = S(top + 0.22, top - 0.05, q.ly + 0.12 * n);
      w = max(w, S(0.2, -0.4, q.out));
      if (q.part === 'legH') w = max(w, S(-0.35, -0.8, q.nz) * S(1.1, 0.8, q.ly));
    } else if (q.part === 'tail') {
      w = S(-0.05, -0.5, q.v + 0.2 * n);
      g = S(0.4, -0.2, q.v);
      w = max(w, 0.9 * S(0.88, 0.97, q.s));
    } else if (q.part === 'head') {
      // black cap that dips into a widow's peak between white brows, with a bar down the muzzle
      const cap = 0.42 + 0.16 * S(0.35, 0.85, ax) - 0.52 * S(0.2, 0.06, ax);
      w = S(cap + 0.06, cap - 0.1, q.hy + 0.05 * n);
      const bx = (ax - 0.36) / 0.17,
        by = (q.hy - 0.66) / 0.17;
      w = max(w, S(1.25, 0.75, sqrt(bx * bx + by * by)) * S(0.2, 0.45, q.hz));
      w = max(w, S(-0.2, -0.45, q.hz) * S(0.2, -0.15, q.hy));
      const bar = S(0.18, 0.1, ax + 0.03 * n) * S(-0.7, -0.4, q.mt) * S(0.75, 0.35, q.mt) * S(-0.1, 0.2, q.ny);
      w *= 1 - 0.85 * bar;
      g = max(S(cap + 0.16, cap - 0.02, q.hy), 0.6 * bar);
    } else if (q.part === 'jaw') w = 1;
    mix(c, grey, g * 0.8);
    mix(c, white, w);
    c[7] = 0.35 * g * (1 - w);
    const k = 1 + 0.06 * f;
    c[0] *= k;
    c[1] *= k;
    c[2] *= k;
    earInner(q, c, [0.78, 0.66, 0.62], [0.94, 0.93, 0.91]);
    faceInk(q, c, A, 1, 0.92);
  }
});

breed('poodle', {
  type: 'dog',
  curls: 1700,
  curl: 2.1,
  lidRim: 0.3,
  body: {
    L: 33,
    wy: 33,
    ry: 33,
    cd: 14.5,
    cw: 7.0,
    ld: 13.5,
    lw: 6.8,
    pd: 14,
    pw: 7.0,
    n0: 6.2,
    n1: 5.6,
    f: { r: [3.2, 3.1, 3.0, 2.9], sh: [3.5, 6, 5.0], paw: [3.0, 2.5, 3.6], x: 4.6 },
    h: { r: [3.9, 3.4, 3.0, 2.8], th: [4.2, 7.6, 6.6], x: 5.0 }
  },
  head: {
    at: [44.5, 20],
    skull: [5.8, 5.5, 5.4],
    muzzle: [3.4, 3.4, 2.9, 3.1, 2.7, -2.0, -2.3],
    k: 1.4,
    crown: [2.2, -0.6, 5.9, 4.9, 5.4],
    cheek: [3.2, -1.9, 0.8, 2.9, 2.8, 2.9],
    jaw: [0.8, 2.2, 2.2, 2.3, 1.7, 1.7],
    nose: [1.15, 0.95, 0.95, 1.25],
    eye: { dir: [0.45, -0.02, 0.9], r: 0.98, look: [0.22, 0.02, 1], slant: 0, open: [0.56, 0.5], sink: 0.35 }
  },
  ear: {
    base: [5.0, 1.8, -0.9],
    path: [
      [0, 0, 0],
      [1.7, 0.5, 0.2],
      [3.1, -2.0, 0.6],
      [3.3, -5.4, 1.0],
      [2.7, -8.2, 1.1]
    ],
    face: [0, -1, 0.1],
    round: 0.6,
    w: [1.8, 2.8, 3.6, 3.8, 3.2],
    th: 1.4,
    cup: [0, -0.1],
    hinge: 0.35
  },
  tail: {
    y: 1.4,
    path: [
      [0, 0],
      [2.6, -2.2],
      [5.6, -3.4],
      [9.0, -3.8],
      [12.4, -3.8]
    ],
    r: [1.4, 1.2, 3.0, 4.0, 3.6],
    wag: [0.32, 0.03, 11]
  },
  collar: { w: 1.5, th: 0.4, lift: 0.15, colour: '#1d5fa8' },
  fur: {
    len: { body: 2.6, head: 2.1, jaw: 1.4, ear: 2.4, legF: 2.2, legH: 2.3, tail: 2.4 },
    contrast: 0.2,
    rough: 0.84,
    curl: true
  },
  coat(q, o, A) {
    let r = 1.4;
    if (q.part === 'head') {
      r = 1.25 * S(0.75, 0.25, q.mt);
      const e = A.eyes[q.x >= 0 ? 0 : 1].c,
        d = Math.hypot(q.x - e[0], q.y - e[1], q.z - e[2]) / A.er;
      if (d < 2.5) r = 0;
      else if (d < 3.4) r *= 0.6;
    }
    if (isLeg(q)) r = q.ly < 0.12 ? 0 : 1.05;
    if (q.part === 'tail') r = q.s < 0.4 ? 0 : 1.15;
    if (q.part === 'ear') r = q.inner > 0.2 ? 0 : 1.15;
    o[0] = r;
    o[1] = q.part === 'head' || q.part === 'ear' || q.part === 'tail' ? 1.5 : 1;
  },
  eyes: { ...BROWN_EYE, inner: [0.3, 0.15, 0.07], mid: [0.18, 0.09, 0.045], outer: [0.1, 0.05, 0.03], iris: 0.88 },
  nose: [0.09, 0.06, 0.055],
  paint(q, c, A) {
    const n = N1(q, 12),
      f = cellular(q.x * 70, q.y * 70, q.z * 70);
    put(c, [0.555, 0.325, 0.19]);
    mix(c, [0.6, 0.365, 0.225], 0.5 * S(-0.5, 0.6, n));
    mix(c, [0.455, 0.25, 0.14], 0.55 * S(0.35, 0.8, f));
    if (q.part === 'ear') mix(c, [0.46, 0.25, 0.135], 0.6);
    if (q.part === 'head') mix(c, [0.66, 0.43, 0.275], 0.45 * S(-0.4, 0.4, q.mt));
    faceInk(q, c, A, 0.75, 0.8);
  }
});

breed('dachshund', {
  type: 'dog',
  tufts: 240,
  body: {
    L: 50,
    wy: 23,
    ry: 22.5,
    cd: 13,
    cw: 6.4,
    ld: 10.8,
    lw: 5.6,
    pd: 11.5,
    pw: 5.8,
    n0: 5.8,
    n1: 4.5,
    k: 3.2,
    f: { r: [2.6, 2.25, 1.75, 1.7], sh: [2.8, 5.2, 5.0], paw: [2.5, 1.95, 3.3] },
    h: { r: [3.1, 2.4, 1.6, 1.5], th: [3.3, 6.2, 6.0], paw: [2.2, 1.8, 3.0] }
  },
  head: {
    at: [33.5, 29.5],
    skull: [4.4, 4.0, 5.4],
    muzzle: [8.8, 2.7, 1.85, 2.6, 1.8, -0.7, -1.6],
    brow: [1.7, 1.7, 2.8, 1.5, 1.3, 2.0],
    cheek: [2.3, -1.4, 1.0, 2.0, 2.0, 3.2],
    flews: [0.8, -0.7, 1.5, 1.0, 1.05, 1.7],
    jaw: [0.6, 1.7, 1.6, 1.35, 1.3, 0.9],
    nose: [1.05, 0.9, 0.95, 0.75],
    eye: { dir: [0.55, 0.36, 0.76], r: 0.92, look: [0.42, 0.06, 1], slant: 0.04, open: [0.5, 0.42], sink: 0.64 }
  },
  ear: {
    base: [3.5, 1.9, -1.5],
    path: [
      [0, 0, 0],
      [1.5, 0.35, 0.3],
      [2.5, -2.2, 0.9],
      [2.4, -6.4, 1.5],
      [1.5, -10.6, 1.8]
    ],
    face: [0, -1, 0.1],
    round: 0.62,
    w: [1.7, 2.4, 3.0, 3.4, 2.9],
    th: 0.34,
    cup: [-0.1, -0.2],
    hinge: 0.35
  },
  tail: {
    path: [
      [0, 0],
      [-0.5, -6],
      [0.6, -12],
      [3, -18],
      [6.6, -23]
    ],
    r: [1.6, 1.3, 1.05, 0.8, 0.35],
    wag: [0.24, 0.13, 10]
  },
  collar: { w: 1.5, th: 0.34, colour: '#c23a2b' },
  fur: {
    len: { body: 0.9, head: 0.5, jaw: 0.5, ear: 0.7, legF: 0.6, legH: 0.6, tail: 0.7 },
    contrast: 0.3,
    wave: 0.08,
    rough: 0.56,
    sheen: 0.5
  },
  coat: coatOf({
    body: 0.3,
    neck: 0.5,
    chest: 0.6,
    belly: 0.5,
    rump: 0.6,
    leg: 0,
    legF: 0.5,
    legH: 0.7,
    tail: 0.5,
    cheek: 0.4,
    tailLift: 0.2
  }),
  eyes: BROWN_EYE,
  nose: [0.06, 0.05, 0.05],
  paint(q, c, A) {
    const n = N1(q, 16),
      ax = abs(q.hx);
    const tan = [0.625, 0.35, 0.155];
    put(c, [0.085, 0.07, 0.068]);
    let t = 0;
    if (q.part === 'torso') {
      const px = (abs(q.x) / A.b.cw - 0.42) / 0.24,
        py = (q.y / A.wy - 0.62) / 0.13;
      t = S(1.2, 0.8, sqrt(px * px + py * py) + 0.15 * n) * S(0.3, 0.6, q.nz); // paired chest patches
      t = max(t, S(-0.43, -0.48, q.zr) * S(0.1, -0.35, q.ny));
      t = max(t, 0.55 * S(-0.88, -0.97, q.v) * S(0.3, 0.1, q.zr));
      t = max(t, S(0.75, 0.95, q.nk) * S(-0.35, -0.7, q.v));
    } else if (q.part === 'legF') t = max(S(0.5, 0.36, q.ly + 0.06 * n), S(0.1, -0.5, q.out) * S(1, 0.8, q.ly));
    else if (q.part === 'legH')
      t = max(S(0.36, 0.24, q.ly + 0.06 * n), max(S(0.1, -0.5, q.out), S(-0.5, -0.9, q.nz) * S(0.62, 0.48, q.ly)));
    else if (q.part === 'tail') t = S(-0.3, -0.7, q.v) * S(0.45, 0.2, q.s);
    else if (q.part === 'head') {
      const ex = (ax - 0.4) / 0.15,
        ey = (q.hy - 0.72) / 0.14;
      t = S(1.2, 0.7, sqrt(ex * ex + ey * ey)) * S(0.25, 0.45, q.hz); // eyebrow spots
      const my = (q.y - A.my(q.z)) / A.mz[3];
      t = max(t, S(-0.35, 0, q.mt) * S(0.42, 0.16, my + 0.06 * n) * S(1.02, 0.9, q.mt)); // muzzle sides
      t = max(t, S(-0.3, -0.5, q.hy + 0.1 * n) * S(0.15, 0.35, q.hz + 0.5)); // cheeks, throat
    } else if (q.part === 'jaw') t = 1;
    else if (q.part === 'ear') mix(c, [0.16, 0.11, 0.09], 0.5 * S(0.1, 0.5, q.inner));
    mix(c, tan, t);
    mix(c, [0.45, 0.2, 0.07], 0.35 * t * S(0, 0.6, N1(q, 30)));
    if (isLeg(q) && q.nz > 0.2)
      c[3] = 0.55 * S(0.1, 0.02, q.ly) * S(0.16, 0.03, abs(abs((q.x - q.side * A.front.P[0]) / A.front.paw[0]) - 0.22));
    faceInk(q, c, A, 0.95, 0.9);
  }
});

breed('border_collie', {
  type: 'dog',
  tufts: 6600,
  pant: 0.16,
  body: {
    L: 54,
    wy: 51,
    ry: 50,
    cd: 21,
    cw: 8.4,
    ld: 16,
    lw: 7.2,
    pd: 17.5,
    pw: 7.8,
    n0: 8.4,
    n1: 6.6,
    f: { r: [3.6, 2.9, 2.15, 1.95], sh: [3.9, 9.2, 6.5], paw: [3.0, 2.6, 4.4] },
    h: { r: [4.4, 3.3, 2.1, 1.85], th: [4.5, 11.2, 8.4] }
  },
  head: {
    at: [60, 35.5],
    skull: [5.8, 5.2, 6.4],
    muzzle: [8.4, 3.0, 2.25, 3.1, 2.3, -1.3, -1.8],
    brow: [2.3, 2.3, 3.2, 2.0, 1.7, 2.3],
    cheek: [3.0, -1.8, 1.0, 2.5, 2.5, 3.5],
    jaw: [0.8, 2.1, 2.3, 1.85, 1.6, 1.2],
    nose: [1.4, 1.15, 1.1, 1.1],
    eye: { dir: [0.5, 0.3, 0.8], r: 1.08, look: [0.34, 0.05, 1], slant: 0.14, open: [0.5, 0.42], sink: 0.64 }
  },
  ear: {
    base: [3.8, 3.4, -1.3],
    round: 0.78,
    path: [
      [0, 0, 0],
      [0.9, 2.4, -0.2],
      [1.7, 4.6, 0],
      [2.2, 6.1, 0.9],
      [2.5, 6.2, 2.6]
    ],
    face: [0.4, 0, 1],
    w: [2.8, 2.9, 2.5, 1.9, 1.0],
    th: 0.6,
    cup: [0.45, 0.1],
    hinge: 0.5
  },
  tail: {
    path: [
      [0, 0],
      [-4, -6],
      [-11, -11.5],
      [-17, -18],
      [-18.5, -27],
      [-14, -34]
    ],
    r: [2.3, 2.2, 2.1, 2.0, 1.7, 0.8],
    wag: [0.2, 0.14, 6.5]
  },
  collar: { w: 2.0, th: 0.4, lift: 0.15, colour: '#d0362f' },
  fur: {
    len: { body: 3.2, head: 0.9, jaw: 0.7, ear: 1.1, legF: 1.2, legH: 1.6, tail: 4 },
    contrast: 0.34,
    wave: 0.45,
    rough: 0.58,
    sheen: 0.3
  },
  coat: coatOf({
    body: 2.8,
    neck: 5.2,
    chest: 7,
    belly: 5,
    rump: 5.6,
    leg: 0.4,
    legF: 4.2,
    thigh: 2.6,
    legH: 6,
    tail: 9,
    tailTop: 0.8,
    tailTip: 1,
    tailDroop: 0.45,
    tailLift: 0.45,
    cheek: 3.2,
    crown: 0.5,
    ear: 0.8,
    earIn: 1.8
  }),
  eyes: { ...BROWN_EYE, inner: [0.5, 0.27, 0.1], mid: [0.36, 0.18, 0.07] },
  nose: [0.06, 0.055, 0.055],
  paint(q, c, A) {
    const n = N1(q, 12),
      f = N1(q, 38, 4),
      ax = abs(q.hx);
    const white = [0.96, 0.955, 0.94];
    put(c, [0.068, 0.064, 0.07]);
    let w = 0;
    if (q.part === 'torso') {
      w = S(0.02, 0.16, q.nk + 0.08 * n) * S(0.98, 0.84, q.nk + 0.06 * n); // full ruff
      w = max(w, S(0.1, 0.4, q.nz + 0.2 * n) * S(0.5, 0.1, q.v) * S(0.2, 0.3, q.zr));
      w = max(w, S(-0.62, -0.82, q.v + 0.14 * n));
    } else if (q.part === 'legF') w = S(0.8, 0.66, q.ly + 0.12 * n);
    else if (q.part === 'legH') {
      w = S(0.4, 0.26, q.ly + 0.1 * n);
      w = max(w, 0.9 * S(0, -0.6, q.out) * S(0.8, 0.6, q.ly));
    } else if (q.part === 'tail') w = S(0.78, 0.86, q.s + 0.04 * n);
    else if (q.part === 'head') {
      w = S(0.25, 0.15, ax + 0.05 * n - 0.1 * S(0, 0.6, q.hy)); // blaze
      w = max(w, S(-0.18, 0.12, q.mt + 0.06 * n) * S(0.9, 0.3, (q.y - A.my(q.z)) / A.mz[3] - 0.15));
      w = max(w, S(-0.5, -0.75, q.hy) * S(0.2, 0.5, q.hz + 0.3));
    } else if (q.part === 'jaw') w = 1;
    mix(c, white, w);
    if (w > 0.5 && q.part === 'head')
      mix(c, [0.2, 0.18, 0.18], 0.5 * S(0.5, 0.72, noise(q.x * 150, q.y * 150, q.z * 150)) * S(0, 0.4, q.mt)); // freckles
    const k = 1 + 0.05 * f;
    c[0] *= k;
    c[1] *= k;
    c[2] *= k;
    earInner(q, c, [0.42, 0.32, 0.3], [0.55, 0.5, 0.48], 0.8);
    faceInk(q, c, A, 1, 0.9);
  }
});

/* ------------------------------ cats ------------------------------------ */

const CAT_TAIL = [
  [0, 0],
  [0.6, -4.5],
  [3.6, -9],
  [9, -11.2],
  [14.6, -10.6],
  [19.5, -12]
];

breed('orange_tabby', {
  type: 'cat',
  tufts: 2200,
  mass: 1.1,
  body: {
    L: 36,
    wy: 25,
    ry: 25.5,
    cd: 13,
    cw: 6.1,
    ld: 12.6,
    lw: 6.3,
    pd: 12.2,
    pw: 6.2,
    belly: 5.2,
    n0: 5.0,
    n1: 4.3,
    f: { r: [2.3, 1.9, 1.5, 1.4], sh: [2.4, 5.2, 4.1], paw: [1.85, 1.45, 2.3] },
    h: { r: [2.9, 2.3, 1.45, 1.25], th: [2.9, 6.6, 5.5] }
  },
  head: {
    s: 1.12,
    at: [30.2, 21.6],
    skull: [5.0, 4.35, 4.5],
    muzzle: [0.9, 2.0, 1.5, 1.8, 1.25, -1.5, -1.65],
    cheek: [2.9, -1.5, 1.3, 2.3, 2.1, 2.5],
    flews: [0.95, -0.15, 0.9, 1.25, 0.98, 1.15],
    brow: [1.9, 1.7, 2.3, 1.5, 1.2, 1.4],
    jaw: [1.2, 1.65, 1.3, 1.1, 1.15, 0.74],
    nose: [0.62, 0.52, 0.45, 0.72],
    eye: {
      dir: [0.45, 0.1, 0.88],
      r: 1.36,
      look: [0.22, 0.02, 1],
      slant: 0.14,
      open: [0.56, 0.46],
      sink: 0.75,
      front: 0.72
    }
  },
  ear: {
    base: [3.0, 2.9, -0.4],
    path: [
      [0, 0, 0],
      [0.7, 1.5, 0],
      [1.3, 2.9, 0],
      [1.75, 4.1, 0.1]
    ],
    face: [0.42, 0, 1],
    w: [2.6, 2.1, 1.35, 0.35],
    th: 0.35,
    cup: [0.6, 0.25],
    hinge: 0.45
  },
  tail: { path: CAT_TAIL, r: [1.9, 1.75, 1.65, 1.6, 1.5, 1.0] },
  fur: {
    len: { body: 1.5, head: 0.7, jaw: 0.5, ear: 0.5, legF: 0.7, legH: 0.8, tail: 1.5 },
    contrast: 0.24,
    wave: 0.12,
    rough: 0.7
  },
  coat: coatOf({
    body: 0.7,
    neck: 1.2,
    chest: 1.6,
    belly: 1.6,
    rump: 1.2,
    leg: 0.1,
    legF: 0.4,
    thigh: 0.6,
    legH: 1.0,
    tail: 1.3,
    tailTop: 1,
    tailLift: 0.3,
    tailDroop: 0,
    cheek: 1.5,
    crown: 0.3,
    earIn: 1.3
  }),
  eyes: catEye([0.93, 0.72, 0.28], [0.8, 0.52, 0.14], [0.55, 0.32, 0.07]),
  nose: [0.83, 0.5, 0.46],
  pad: [0.85, 0.55, 0.52],
  paint(q, c, A) {
    const n = N1(q, 16),
      f = N1(q, 50, 2),
      ax = abs(q.hx);
    const base = [0.885, 0.585, 0.285],
      stripe = [0.7, 0.335, 0.095],
      white = [0.965, 0.95, 0.92];
    put(c, base);
    mix(c, [0.95, 0.75, 0.5], 0.6 * S(0, -0.8, q.ny));
    let s = 0,
      w = 0;
    const warp = 0.9 * n + 0.5 * f;
    if (q.part === 'torso') {
      const bars = sin(q.z * 190 + q.v * 1.3 * Math.sign(0.2 - q.zr) + warp * 1.6);
      s = S(0.1, 0.65, bars) * S(-0.65, -0.15, q.v) * (0.7 + 0.3 * S(-0.4, 0.4, f));
      s = max(s, 0.95 * S(0.955, 0.985, q.v) * S(0.7, 0.4, q.nk)); // spine line
      w = S(-0.6, -0.85, q.v + 0.12 * n);
      w = max(w, S(0.2, 0.6, q.nz + 0.15 * n) * S(0.15, -0.3, q.v) * S(0.12, 0.26, q.zr));
    } else if (isLeg(q)) {
      s = S(0.15, 0.7, sin(q.y * 230 + warp * 1.5)) * S(-0.6, 0.2, q.out) * S(0.12, 0.3, q.ly);
      w = q.part === 'legF' ? S(0.3, 0.2, q.ly + 0.05 * n) : S(0.22, 0.13, q.ly + 0.05 * n);
    } else if (q.part === 'tail') {
      s = S(0, 0.55, sin(q.s * 46 + warp * 0.8)) * S(-0.9, -0.2, q.v);
      s = max(s, S(0.9, 0.95, q.s));
    } else if (q.part === 'head') {
      const m = S(0.45, 0.8, cos(ax * 15.5 + 0.35 * n)) * S(0.95, 0.7, ax); // forehead M
      s = m * S(0.3, 0.55, q.hy);
      const cl =
        S(0.35, 0.8, sin((q.hy + 0.35 * q.hz) * 15 + 0.6 + warp)) *
        S(0.5, 0.7, ax) *
        S(0.35, 0.05, q.hy) *
        S(-0.65, -0.4, q.hy); // cheek bars
      s = max(s, cl);
      w = S(0.5, 0.92, q.hz) * S(-0.12, -0.3, q.hy + 0.28 * (ax - 0.2));
      w = max(w, S(0.15, 0.06, ax + 0.03 * n) * S(0.55, 0.2, q.hy) * S(0.6, 0.8, q.hz) * 0.9);
      w = max(w, S(-0.5, -0.7, q.hy));
      mix(
        c,
        [0.97, 0.83, 0.62],
        0.6 *
          bell(Math.hypot(q.x - A.eyes[q.x >= 0 ? 0 : 1].c[0], q.y - A.eyes[0].c[1]) / A.er, 1.7, 0.55) *
          S(0.3, 0.6, q.hz)
      );
    } else if (q.part === 'jaw') w = 1;
    else if (q.part === 'ear') mix(c, stripe, 0.35);
    mix(c, stripe, 0.92 * s);
    mix(c, white, w);
    earInner(q, c, [0.9, 0.62, 0.56], [0.97, 0.9, 0.8]);
    faceInk(q, c, A, 0.55, 0.6);
  },
  ink: [0.28, 0.12, 0.09]
});

breed('tuxedo', {
  type: 'cat',
  tufts: 1500,
  mass: 1,
  body: {
    L: 36,
    wy: 25.5,
    ry: 26,
    cd: 12.2,
    cw: 5.3,
    ld: 11,
    lw: 5.2,
    pd: 11.5,
    pw: 5.5,
    belly: 4,
    n0: 4.5,
    n1: 3.8,
    f: { r: [2.1, 1.7, 1.3, 1.2], sh: [2.2, 5.1, 3.9], paw: [1.7, 1.35, 2.2] },
    h: { r: [2.7, 2.1, 1.3, 1.12], th: [2.6, 6.5, 5.2] }
  },
  head: {
    s: 1.12,
    at: [30.6, 21.6],
    skull: [4.6, 4.15, 4.4],
    muzzle: [1.15, 1.9, 1.4, 1.75, 1.2, -1.4, -1.55],
    cheek: [2.5, -1.4, 1.2, 2.0, 1.9, 2.4],
    flews: [0.88, -0.12, 0.85, 1.15, 0.92, 1.1],
    brow: [1.8, 1.6, 2.2, 1.4, 1.1, 1.4],
    jaw: [1.2, 1.6, 1.24, 1.01, 1.1, 0.69],
    nose: [0.6, 0.5, 0.45, 0.68],
    eye: {
      dir: [0.45, 0.12, 0.88],
      r: 1.34,
      look: [0.22, 0.02, 1],
      slant: 0.18,
      open: [0.57, 0.46],
      sink: 0.75,
      front: 0.72
    }
  },
  ear: {
    base: [2.75, 2.8, -0.4],
    path: [
      [0, 0, 0],
      [0.65, 1.6, 0],
      [1.2, 3.1, 0],
      [1.6, 4.4, 0.1]
    ],
    face: [0.4, 0, 1],
    w: [2.5, 2.1, 1.3, 0.3],
    th: 0.32,
    cup: [0.6, 0.25],
    hinge: 0.45
  },
  tail: { path: CAT_TAIL.map(p => [p[0] * 1.08, p[1] * 1.05]), r: [1.6, 1.45, 1.35, 1.3, 1.2, 0.75] },
  fur: {
    len: { body: 1.3, head: 0.6, jaw: 0.5, ear: 0.5, legF: 0.7, legH: 0.7, tail: 1.2 },
    slope: 0.2,
    contrast: 0.3,
    wave: 0.1,
    rough: 0.52,
    sheen: 0.5
  },
  coat: coatOf({
    body: 0.5,
    neck: 0.9,
    chest: 1.4,
    belly: 1.2,
    rump: 0.9,
    leg: 0.1,
    legF: 0.3,
    thigh: 0.4,
    legH: 0.8,
    tail: 1.0,
    tailTop: 1,
    tailLift: 0.28,
    tailDroop: 0,
    cheek: 1.1,
    crown: 0.2,
    earIn: 1.2
  }),
  eyes: catEye([0.8, 0.86, 0.4], [0.58, 0.7, 0.24], [0.34, 0.46, 0.12], 0.42),
  nose: [0.85, 0.52, 0.5],
  paint(q, c, A) {
    const n = N1(q, 18),
      f = N1(q, 42, 3),
      ax = abs(q.hx);
    const white = [0.965, 0.96, 0.945];
    put(c, [0.062, 0.058, 0.064]);
    let w = 0;
    if (q.part === 'torso') {
      w = S(-0.62, -0.76, q.v + 0.14 * n + 0.06 * f);
      w = max(w, S(0.22, 0.4, q.nz + 0.12 * n) * S(0.3, 0.1, q.v + 0.1 * n));
      w = max(w, S(0.25, 0.45, q.nk) * S(-0.2, -0.36, q.v + 0.1 * n));
    } else if (q.part === 'legF') w = S(0.44, 0.38, q.ly + 0.05 * n + (q.side > 0 ? 0.12 : 0));
    else if (q.part === 'legH')
      w = max(S(0.4, 0.34, q.ly + 0.06 * n + (q.side > 0 ? 0 : 0.1)), S(-0.3, -0.5, q.out) * S(0.85, 0.7, q.ly));
    else if (q.part === 'tail') w = S(0.93, 0.95, q.s);
    else if (q.part === 'head') {
      // lopsided cow-cat blaze: wider on the cat's left, with a black smudge beside the nose
      const x = q.hx - 0.06 - 0.05 * n;
      const half = lerp(0.06, 0.62, S(0.62, -0.35, q.hy));
      w = S(half + 0.05, half - 0.05, x > 0 ? x * 0.82 : -x * 1.12) * S(0.1, 0.3, q.hz);
      w = max(w, S(-0.36, -0.46, q.hy + 0.08 * n));
      const sx = (q.hx + 0.2) / 0.11,
        sy = (q.y - A.my(A.tipZ) - 0.0005) / 0.0075;
      w *= 1 - S(1.15, 0.85, sqrt(sx * sx + sy * sy) + 0.15 * f) * S(0.7, 0.9, q.hz);
    } else if (q.part === 'jaw') w = 1;
    mix(c, white, w);
    earInner(q, c, [0.62, 0.4, 0.4], [0.5, 0.46, 0.46], 0.9);
    faceInk(q, c, A, 0.9, 0.55);
  },
  ink: [0.1, 0.06, 0.06]
});

breed('ragdoll', {
  type: 'cat',
  tufts: 5600,
  mass: 1.15,
  body: {
    L: 41,
    wy: 28,
    ry: 28,
    cd: 14.2,
    cw: 6.5,
    ld: 13.2,
    lw: 6.5,
    pd: 13,
    pw: 6.6,
    belly: 4.6,
    n0: 5.6,
    n1: 4.7,
    ruff: 5.2,
    f: { r: [2.5, 2.1, 1.7, 1.6], sh: [2.7, 5.8, 4.5], paw: [2.1, 1.65, 2.6] },
    h: { r: [3.2, 2.5, 1.65, 1.45], th: [3.2, 7.2, 6.0] }
  },
  head: {
    s: 1.1,
    at: [33.6, 24.4],
    skull: [5.2, 4.6, 4.8],
    muzzle: [1.2, 2.1, 1.6, 1.9, 1.35, -1.6, -1.75],
    cheek: [2.9, -1.6, 1.2, 2.3, 2.2, 2.6],
    flews: [1.0, -0.15, 0.95, 1.3, 1.05, 1.2],
    brow: [2.0, 1.8, 2.4, 1.6, 1.2, 1.5],
    jaw: [1.2, 1.7, 1.4, 1.14, 1.2, 0.78],
    nose: [0.66, 0.55, 0.48, 0.76],
    eye: {
      dir: [0.46, 0.12, 0.88],
      r: 1.46,
      look: [0.22, 0.02, 1],
      slant: 0.16,
      open: [0.56, 0.48],
      sink: 0.75,
      front: 0.72
    }
  },
  ear: {
    base: [3.3, 3.0, -0.5],
    path: [
      [0, 0, 0],
      [0.8, 1.5, 0],
      [1.4, 2.8, 0],
      [1.9, 4.0, 0.1]
    ],
    face: [0.42, 0, 1],
    w: [2.7, 2.25, 1.5, 0.4],
    th: 0.4,
    cup: [0.6, 0.25],
    hinge: 0.45
  },
  tail: {
    path: [
      [0, 0],
      [0.4, -5],
      [3.4, -10.4],
      [9.5, -13.6],
      [16.5, -13.6],
      [23, -15.5]
    ],
    r: [2.0, 2.2, 2.4, 2.4, 2.1, 1.0]
  },
  fur: {
    len: { body: 3.0, head: 0.9, jaw: 0.6, ear: 0.7, legF: 1.1, legH: 1.4, tail: 3 },
    contrast: 0.2,
    wave: 0.4,
    rough: 0.72
  },
  coat: coatOf({
    body: 2.3,
    neck: 4.0,
    chest: 5.4,
    belly: 4.2,
    rump: 4.6,
    leg: 0.4,
    legF: 1.6,
    thigh: 2.2,
    legH: 4.2,
    tail: 5.2,
    tailTop: 1,
    tailRoot: 0.5,
    tailTip: 0.85,
    tailLift: 0.4,
    tailDroop: 0.06,
    cheek: 3.0,
    crown: 0.4,
    earIn: 2.2,
    ear: 0.6
  }),
  eyes: catEye([0.5, 0.76, 1.0], [0.26, 0.56, 0.93], [0.12, 0.34, 0.74], 0.42),
  nose: [0.42, 0.29, 0.28],
  paint(q, c, A) {
    const n = N1(q, 12),
      f = N1(q, 40, 3),
      ax = abs(q.hx);
    const cream = [0.945, 0.905, 0.84],
      seal = [0.335, 0.245, 0.2];
    put(c, cream);
    mix(c, [0.8, 0.7, 0.59], 0.55 * S(0.2, 0.95, q.ny + 0.2 * n) * (q.part === 'torso' ? S(0.6, 0, q.nk) : 0.6));
    let p = 0;
    if (q.part === 'torso') {
      mix(c, [0.98, 0.965, 0.93], 0.85 * S(0.15, 0.45, q.nk) + 0.8 * S(0.1, 0.5, q.nz) * S(0.3, -0.2, q.v));
      p = 0.35 * S(-0.42, -0.5, q.zr);
    } else if (isLeg(q)) p = S(0.55, 0.12, q.ly + 0.06 * n);
    else if (q.part === 'tail') p = S(0, 0.22, q.s);
    else if (q.part === 'ear') p = 1;
    else if (q.part === 'head') {
      p = S(0.98, 0.45, Math.hypot(q.hx * 0.95, (q.hy + 0.12) * 0.95) + 0.05 * n) * S(0.15, 0.55, q.hz);
      p = max(p, 0.8 * S(0.6, 0.95, q.hy) * S(0.2, 0.45, ax));
      mix(c, [0.98, 0.96, 0.92], S(-0.4, -0.6, q.hy));
    } else if (q.part === 'jaw') p = 0.45;
    mix(c, seal, 0.95 * p);
    if (q.part === 'head') mix(c, [0.24, 0.17, 0.14], 0.5 * p * S(0.6, 1, q.hz) * S(0.2, -0.2, q.hy));
    const k = 1 + 0.04 * f;
    c[0] *= k;
    c[1] *= k;
    c[2] *= k;
    earInner(q, c, [0.6, 0.42, 0.38], [0.88, 0.8, 0.72], 0.85);
    faceInk(q, c, A, 0.85, 0.6);
  },
  ink: [0.13, 0.08, 0.07]
});

breed('british_shorthair', {
  type: 'cat',
  tufts: 3000,
  mass: 1.3,
  body: {
    L: 36,
    wy: 25,
    ry: 25,
    cd: 14.6,
    cw: 7.2,
    ld: 14,
    lw: 7.2,
    pd: 13.2,
    pw: 7.0,
    belly: 5.6,
    n0: 6.2,
    n1: 5.4,
    f: { r: [2.8, 2.45, 2.0, 1.9], sh: [3.0, 5.4, 4.6], paw: [2.3, 1.7, 2.6], x: 4.5 },
    h: { r: [3.4, 2.7, 1.95, 1.75], th: [3.4, 6.8, 6.0] }
  },
  head: {
    s: 1.1,
    at: [30.6, 21.2],
    skull: [5.8, 5.0, 4.9],
    muzzle: [0.6, 2.3, 1.8, 2.0, 1.4, -1.6, -1.7],
    k: 1.6,
    cheek: [3.5, -1.8, 1.2, 2.9, 2.6, 2.9],
    flews: [1.1, -0.15, 0.95, 1.4, 1.08, 1.2],
    brow: [2.2, 1.8, 2.3, 1.7, 1.3, 1.6],
    jaw: [1.2, 1.75, 1.44, 1.23, 1.3, 0.83],
    nose: [0.66, 0.55, 0.45, 0.8],
    eye: {
      dir: [0.44, 0.1, 0.9],
      r: 1.46,
      look: [0.2, 0.02, 1],
      slant: 0.03,
      open: [0.66, 0.58],
      sink: 0.72,
      front: 0.72
    }
  },
  ear: {
    base: [4.0, 3.2, -0.5],
    path: [
      [0, 0, 0],
      [0.75, 1.1, 0],
      [1.3, 2.2, 0],
      [1.7, 3.2, 0.1]
    ],
    face: [0.5, 0, 1],
    w: [2.3, 2.1, 1.5, 0.6],
    th: 0.45,
    cup: [0.55, 0.25],
    hinge: 0.45
  },
  tail: { path: CAT_TAIL.map(p => [p[0] * 0.78, p[1] * 0.85]), r: [2.2, 2.15, 2.1, 2.05, 1.95, 1.5] },
  fur: {
    len: { body: 1.3, head: 0.8, jaw: 0.6, ear: 0.5, legF: 0.8, legH: 0.9, tail: 1.3 },
    contrast: 0.24,
    wave: 0.05,
    rough: 0.8
  },
  coat: coatOf({
    body: 1.0,
    neck: 1.5,
    chest: 1.6,
    belly: 1.4,
    rump: 1.4,
    leg: 0.5,
    legF: 0.7,
    thigh: 1.0,
    legH: 1.2,
    tail: 1.5,
    tailTop: 1,
    tailTip: 1,
    tailLift: 0.4,
    tailDroop: 0,
    cheek: 1.7,
    crown: 0.6,
    earIn: 1.0
  }),
  eyes: catEye([1.0, 0.7, 0.22], [0.9, 0.46, 0.09], [0.62, 0.25, 0.04], 0.5),
  nose: [0.25, 0.27, 0.32],
  whisker: [0.85, 0.87, 0.9],
  paint(q, c) {
    const n = N1(q, 10),
      f = N1(q, 46, 3);
    put(c, [0.455, 0.5, 0.575]);
    mix(c, [0.37, 0.41, 0.485], 0.6 * S(0.1, 0.95, q.ny + 0.3 * n));
    mix(c, [0.56, 0.6, 0.665], 0.55 * S(0, -0.8, q.ny));
    const k = 1 + 0.07 * f;
    c[0] *= k;
    c[1] *= k;
    c[2] *= k;
    if (q.part === 'head') mix(c, [0.54, 0.585, 0.65], 0.4 * S(0.6, 0.95, q.hz) * S(0.1, -0.2, q.hy));
    earInner(q, c, [0.52, 0.45, 0.5], [0.62, 0.65, 0.71], 0.9);
    faceInk(q, c, arguments[2], 0.8, 0.6);
  },
  ink: [0.13, 0.14, 0.18]
});

breed('siamese', {
  type: 'cat',
  tufts: 260,
  mass: 0.85,
  body: {
    L: 36,
    wy: 28,
    ry: 28.8,
    cd: 10.8,
    cw: 4.3,
    ld: 9.2,
    lw: 4.0,
    pd: 10,
    pw: 4.5,
    n0: 3.6,
    n1: 2.9,
    k: 2.4,
    f: { r: [1.75, 1.35, 1.05, 0.98], sh: [1.9, 5.2, 3.5], paw: [1.4, 1.15, 2.0] },
    h: { r: [2.3, 1.75, 1.08, 0.95], th: [2.2, 6.8, 4.9] }
  },
  head: {
    s: 1.1,
    at: [34, 22.4],
    skull: [3.95, 3.65, 4.3],
    muzzle: [2.1, 1.75, 1.15, 1.65, 1.05, -1.1, -1.5],
    cheek: [1.9, -1.1, 1.2, 1.6, 1.5, 2.1],
    flews: [0.68, -0.1, 0.8, 0.88, 0.8, 1.0],
    brow: [1.5, 1.3, 2.0, 1.2, 1.0, 1.4],
    jaw: [1.2, 1.55, 1.03, 0.84, 0.95, 0.6],
    nose: [0.55, 0.45, 0.42, 0.58],
    eye: {
      dir: [0.47, 0.13, 0.87],
      r: 1.28,
      look: [0.28, 0.02, 1],
      slant: 0.36,
      open: [0.48, 0.42],
      sink: 0.76,
      front: 0.72
    }
  },
  ear: {
    base: [2.5, 2.1, -0.6],
    path: [
      [0, 0, 0],
      [1.4, 2.2, 0],
      [2.5, 4.2, 0.1],
      [3.4, 6.1, 0.2]
    ],
    face: [0.45, 0, 1],
    w: [2.7, 2.35, 1.5, 0.3],
    th: 0.28,
    cup: [0.6, 0.3],
    hinge: 0.45
  },
  tail: {
    path: [
      [0, 0],
      [0.4, -5.5],
      [4.2, -11],
      [11.5, -13.4],
      [19, -12.4],
      [25.5, -14]
    ],
    r: [1.1, 0.95, 0.85, 0.75, 0.65, 0.35]
  },
  fur: {
    len: { body: 0.8, head: 0.45, jaw: 0.4, ear: 0.4, legF: 0.5, legH: 0.5, tail: 0.6 },
    contrast: 0.18,
    wave: 0.06,
    rough: 0.6,
    sheen: 0.25
  },
  coat: coatOf({
    body: 0.25,
    neck: 0.4,
    chest: 0.7,
    belly: 0.6,
    rump: 0.5,
    leg: 0,
    legF: 0.2,
    legH: 0.4,
    tail: 0.4,
    tailTop: 1,
    tailLift: 0.2,
    tailDroop: 0,
    cheek: 0.5,
    earIn: 1.0
  }),
  eyes: catEye([0.42, 0.66, 1.0], [0.2, 0.42, 0.92], [0.1, 0.22, 0.68], 0.4),
  nose: [0.17, 0.11, 0.1],
  paint(q, c) {
    const n = N1(q, 13),
      ax = abs(q.hx);
    const cream = [0.93, 0.87, 0.765],
      seal = [0.2, 0.125, 0.092];
    put(c, cream);
    mix(c, [0.79, 0.67, 0.53], 0.6 * S(0.1, 0.95, q.ny + 0.25 * n));
    let p = 0;
    if (q.part === 'torso') p = 0.45 * S(-0.44, -0.5, q.zr) + 0.16 * S(0.6, 1, q.nk);
    else if (isLeg(q)) p = S(0.56, 0.2, q.ly + 0.05 * n);
    else if (q.part === 'tail') p = S(-0.05, 0.14, q.s);
    else if (q.part === 'ear') p = 1;
    else if (q.part === 'jaw') p = 0.9;
    else if (q.part === 'head') {
      p = S(1.08, 0.62, Math.hypot(q.hx * 0.95, (q.hy + 0.1) * 0.9) + 0.04 * n) * S(0.0, 0.5, q.hz);
      p = max(p, 0.6 * S(0.5, 0.95, q.hy) * S(0.25, 0.7, ax) * S(0.6, 0.2, q.hz));
    }
    mix(c, seal, 0.97 * p);
    earInner(q, c, [0.45, 0.3, 0.27], [0.42, 0.31, 0.26], 0.7);
    faceInk(q, c, arguments[2], 0.9, 0.7);
  },
  ink: [0.08, 0.045, 0.04]
});

breed('calico', {
  type: 'cat',
  tufts: 1700,
  mass: 1,
  body: {
    L: 35,
    wy: 25,
    ry: 25.5,
    cd: 12.2,
    cw: 5.4,
    ld: 11.2,
    lw: 5.3,
    pd: 11.5,
    pw: 5.6,
    belly: 4.1,
    n0: 4.5,
    n1: 3.85,
    f: { r: [2.1, 1.7, 1.32, 1.22], sh: [2.2, 5.0, 3.9], paw: [1.7, 1.35, 2.2] },
    h: { r: [2.7, 2.1, 1.32, 1.14], th: [2.65, 6.4, 5.2] }
  },
  head: {
    s: 1.13,
    at: [30.2, 21],
    skull: [4.7, 4.2, 4.35],
    muzzle: [1.0, 1.9, 1.4, 1.75, 1.2, -1.45, -1.6],
    cheek: [2.6, -1.5, 1.2, 2.1, 2.0, 2.4],
    flews: [0.88, -0.12, 0.85, 1.15, 0.92, 1.1],
    brow: [1.8, 1.6, 2.2, 1.4, 1.1, 1.4],
    jaw: [1.2, 1.6, 1.24, 1.01, 1.1, 0.69],
    nose: [0.6, 0.5, 0.45, 0.68],
    eye: {
      dir: [0.45, 0.1, 0.89],
      r: 1.38,
      look: [0.2, 0.02, 1],
      slant: 0.12,
      open: [0.58, 0.48],
      sink: 0.75,
      front: 0.72
    }
  },
  ear: {
    base: [2.85, 2.8, -0.4],
    path: [
      [0, 0, 0],
      [0.7, 1.5, 0],
      [1.3, 2.9, 0],
      [1.7, 4.1, 0.1]
    ],
    face: [0.42, 0, 1],
    w: [2.5, 2.1, 1.35, 0.35],
    th: 0.32,
    cup: [0.6, 0.25],
    hinge: 0.45
  },
  tail: { path: CAT_TAIL, r: [1.65, 1.5, 1.4, 1.35, 1.25, 0.8] },
  fur: {
    len: { body: 1.4, head: 0.65, jaw: 0.5, ear: 0.5, legF: 0.7, legH: 0.7, tail: 1.3 },
    contrast: 0.2,
    wave: 0.12,
    rough: 0.66
  },
  coat: coatOf({
    body: 0.55,
    neck: 1.0,
    chest: 1.4,
    belly: 1.3,
    rump: 1.0,
    leg: 0.1,
    legF: 0.3,
    thigh: 0.5,
    legH: 0.8,
    tail: 1.1,
    tailTop: 1,
    tailLift: 0.28,
    tailDroop: 0,
    cheek: 1.2,
    crown: 0.2,
    earIn: 1.2
  }),
  eyes: catEye([0.8, 0.86, 0.46], [0.62, 0.7, 0.26], [0.38, 0.46, 0.14], 0.42),
  nose: [0.87, 0.57, 0.54],
  paint(q, c, A) {
    const f = N1(q, 45, 3),
      edge = 0.1 * N1(q, 70, 1) + 0.12 * N1(q, 26, 8);
    const orange = [0.84, 0.475, 0.175],
      black = [0.085, 0.075, 0.078],
      white = [0.97, 0.96, 0.94];
    put(c, white);
    let o = 0,
      b = 0;
    const a = noise(q.x * 11 + 4.1, q.y * 9 + 1.3, q.z * 11 + 2.2) + edge,
      d = noise(q.x * 10 + 11.7, q.y * 9 + 8.1, q.z * 10 + 5.3) + edge;
    if (q.part === 'torso') {
      const top = S(0.44, 0.52, q.y / A.wy + 0.4 * edge);
      o = S(0.04, 0.12, a) * top;
      b = S(0.1, 0.18, d) * top;
      const ring = S(0.5, 0.38, q.nk + edge),
        cap = S(0.78, 0.9, q.nk + 0.5 * edge) * S(-0.15, 0.1, q.v + edge);
      o = max(o * ring, cap * S(0, 0.004, q.x));
      b = max(b * ring, cap * S(0, -0.004, q.x));
    } else if (q.part === 'tail') {
      const t = q.s * 3.1 + edge;
      b = S(0.2, 0.3, t % 2) * S(1.1, 1.0, t % 2);
      o = 1 - b;
    } else if (isLeg(q)) {
      const up = S(0.44, 0.52, q.y / A.wy + 0.4 * edge);
      o = up * S(0.04, 0.12, a);
      b = up * S(0.1, 0.18, d);
    } else if (q.part === 'ear') {
      if (q.side > 0) o = 1;
      else b = 1;
    } else if (q.part === 'head') {
      const split = q.hx + 0.6 * edge,
        low = q.hy + 0.42 * S(0.1, 0.75, abs(q.hx)) + 0.5 * edge;
      o = S(0.1, 0.2, split) * S(0.1, 0.22, low);
      b = S(-0.14, -0.24, split) * S(0.02, 0.14, low);
      o = max(o, S(0.2, 0.1, abs(split + 0.02)) * S(0.72, 0.82, q.hy) * S(0.6, 0.3, q.hz));
      const ck = Math.hypot((q.hx + 0.66) / 0.2, (q.hy + 0.36) / 0.2, (q.hz - 0.35) / 0.35);
      o = max(o, S(1.1, 0.85, ck + edge));
    }
    mix(c, orange, o);
    mix(c, [0.7, 0.35, 0.11], 0.45 * o * S(0.1, 0.5, sin(q.z * 210 + q.y * 120 + 2 * f)));
    mix(c, black, b);
    earInner(q, c, [0.88, 0.62, 0.58], [0.95, 0.89, 0.83], 0.95);
    faceInk(q, c, A, 0.6, 0.5);
  },
  ink: [0.16, 0.09, 0.08]
});

breed('black_cat', {
  type: 'cat',
  tufts: 620,
  mass: 0.9,
  body: {
    L: 38,
    wy: 27,
    ry: 27.8,
    cd: 11.4,
    cw: 4.7,
    ld: 9.8,
    lw: 4.5,
    pd: 10.8,
    pw: 4.9,
    n0: 4.1,
    n1: 3.4,
    k: 2.7,
    f: { r: [1.95, 1.5, 1.16, 1.08], sh: [2.1, 5.2, 3.8], paw: [1.55, 1.25, 2.1] },
    h: { r: [2.55, 1.95, 1.18, 1.02], th: [2.45, 6.8, 5.2] }
  },
  head: {
    s: 1.12,
    at: [32, 22.8],
    skull: [4.3, 3.95, 4.35],
    muzzle: [1.35, 1.8, 1.3, 1.7, 1.12, -1.3, -1.5],
    cheek: [2.2, -1.3, 1.2, 1.8, 1.7, 2.3],
    flews: [0.8, -0.1, 0.85, 1.05, 0.88, 1.05],
    brow: [1.7, 1.5, 2.1, 1.35, 1.05, 1.4],
    jaw: [1.2, 1.6, 1.15, 0.92, 1.05, 0.64],
    nose: [0.58, 0.48, 0.43, 0.64],
    eye: {
      dir: [0.46, 0.12, 0.87],
      r: 1.36,
      look: [0.24, 0.02, 1],
      slant: 0.22,
      open: [0.58, 0.46],
      sink: 0.75,
      front: 0.72
    }
  },
  ear: {
    base: [2.5, 2.6, -0.5],
    path: [
      [0, 0, 0],
      [0.8, 2.1, 0],
      [1.45, 3.8, 0.1],
      [1.9, 5.4, 0.2]
    ],
    face: [0.4, 0, 1],
    w: [2.4, 2.05, 1.3, 0.3],
    th: 0.3,
    cup: [0.6, 0.25],
    hinge: 0.45
  },
  tail: {
    path: [
      [0, 0],
      [0.2, -5],
      [2.4, -10.5],
      [8.4, -14],
      [15.4, -13.6],
      [21.5, -11]
    ],
    r: [1.35, 1.2, 1.1, 1.05, 0.95, 0.55]
  },
  fur: {
    len: { body: 1.0, head: 0.5, jaw: 0.5, ear: 0.4, legF: 0.6, legH: 0.6, tail: 0.9 },
    slope: 0.08,
    contrast: 0.4,
    wave: 0.08,
    rough: 0.4,
    sheen: 1.0
  },
  coat: coatOf({
    body: 0.35,
    neck: 0.6,
    chest: 1.0,
    belly: 0.9,
    rump: 0.7,
    leg: 0,
    legF: 0.3,
    thigh: 0.3,
    legH: 0.6,
    tail: 0.7,
    tailTop: 1,
    tailLift: 0.24,
    tailDroop: 0,
    cheek: 0.8,
    crown: 0.1,
    earIn: 1.1
  }),
  eyes: catEye([1.0, 0.86, 0.26], [0.97, 0.66, 0.08], [0.72, 0.38, 0.03], 0.3),
  nose: [0.085, 0.07, 0.075],
  whisker: [0.5, 0.5, 0.53],
  paint(q, c) {
    const n = N1(q, 12);
    put(c, [0.058, 0.054, 0.062]);
    mix(c, [0.095, 0.078, 0.076], 0.6 * S(0, 0.8, n));
    earInner(q, c, [0.25, 0.19, 0.2], [0.17, 0.15, 0.16], 0.8);
    faceInk(q, c, arguments[2], 0.8, 0.5);
  },
  ink: [0.02, 0.018, 0.02]
});

export const DOG_BREEDS = ['golden_retriever', 'corgi', 'shiba_inu', 'husky', 'poodle', 'dachshund', 'border_collie'];
export const CAT_BREEDS = ['orange_tabby', 'tuxedo', 'ragdoll', 'british_shorthair', 'siamese', 'calico', 'black_cat'];
