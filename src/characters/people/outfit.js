/* Clothes: coats cut for five figures, sleeves, mittens, trousers, boots, scarves, hats and the thing each person carries. */
import * as THREE from 'three';
import { JOINT as J, KIND as K, REST, TONE as T } from './skeleton.js';
import { Clay, bump, mix, smooth } from './clay.js';
import { HEAD_AT as H, brim, skull } from './head.js';

const { PI, sin, cos, sqrt, abs, max, min, pow } = Math;
const TAU = PI * 2,
  P = { x: 0, y: 0, z: 0 };

/* ---------- the coat ---------- */
/* rings from the neck down: height, half width, half depth, how far forward */
/* prettier-ignore */
const FIGURES = {
  m: [[1.262, .086, .080, -.005], [1.236, .130, .104, -.006], [1.200, .172, .124, -.005], [1.150, .201, .143, -.002], [1.080, .212, .153, .002],
      [.960, .208, .152, .004], [.860, .206, .153, .004], [.740, .220, .168, .002], [.620, .236, .184, 0], [.490, .250, .200, 0]],
  f: [[1.262, .082, .077, -.005], [1.236, .122, .098, -.006], [1.200, .160, .118, -.004], [1.150, .188, .138, .002], [1.080, .200, .154, .008],
      [.960, .186, .144, .006], [.880, .178, .140, .003], [.740, .218, .176, 0], [.600, .268, .226, -.003], [.430, .322, .280, -.006]],
  c: [[1.262, .084, .080, -.005], [1.236, .126, .104, -.006], [1.200, .162, .126, -.004], [1.150, .190, .148, 0], [1.080, .206, .166, .004],
      [.960, .216, .180, .006], [.860, .224, .190, .006], [.740, .244, .208, .003], [.600, .274, .236, 0], [.470, .298, .258, 0]],
  o: [[1.262, .084, .080, -.005], [1.236, .126, .106, -.008], [1.200, .164, .130, -.008], [1.150, .192, .152, -.003], [1.080, .206, .168, .004],
      [.960, .216, .186, .014], [.860, .226, .196, .018], [.740, .238, .202, .012], [.600, .256, .214, .004], [.455, .278, .234, 0]],
  s: [[1.262, .090, .084, -.005], [1.236, .140, .114, -.008], [1.200, .182, .142, -.006], [1.150, .214, .172, .002], [1.080, .238, .204, .014],
      [.960, .268, .246, .030], [.860, .282, .262, .036], [.740, .292, .262, .026], [.600, .306, .270, .012], [.420, .334, .300, 0]],
  /* the snowman, for his scarf */
  n: [[1.262, .170, .165, .004], [1.236, .205, .200, .004], [1.200, .240, .232, .004], [1.150, .272, .264, .004], [1.080, .305, .296, .004],
      [.960, .322, .312, .004], [.860, .300, .290, .004], [.740, .240, .230, .004], [.600, .400, .390, 0], [.400, .440, .430, 0]],
  r: [[1.262, .084, .080, -.005], [1.236, .124, .102, -.006], [1.200, .162, .122, -.004], [1.150, .188, .142, 0], [1.080, .202, .156, .004],
      [.960, .204, .158, .004], [.860, .212, .166, .002], [.640, .258, .214, 0], [.360, .312, .268, 0], [.045, .358, .316, 0]]
};
function ring(fig, y, k) {
  const R = FIGURES[fig];
  let i = 0;
  while (i < R.length - 2 && y < R[i + 1][0]) i++;
  const a = R[i],
    b = R[i + 1],
    p = R[max(0, i - 1)],
    n = R[min(R.length - 1, i + 2)],
    h = b[0] - a[0],
    t = max(0, min(1, (y - a[0]) / h)),
    m0 = i ? ((b[k] - p[k]) / (b[0] - p[0])) * h : b[k] - a[k],
    m1 = i < R.length - 2 ? ((n[k] - a[k]) / (n[0] - a[0])) * h : b[k] - a[k],
    t2 = t * t,
    t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1;
}
export const hemOf = fig => FIGURES[fig][9][0];
/* the outside of the coat at angle a (0 = front) and height y, lifted off by lift. Cloth hangs in soft folds below the hips */
export function onCoat(fig, a, y, lift, o) {
  const s = sin(a),
    c = cos(a),
    rx = ring(fig, y, 1),
    rz = ring(fig, y, 2),
    hem = hemOf(fig),
    fall = smooth(0.84, hem, y),
    fold =
      fall *
      (0.011 * sin(a * 7 + 0.6) + 0.007 * sin(a * 11 + 2)) *
      (fig === 'm' ? 0.6 : fig === 'r' ? 1.7 : 1) *
      (1 - 0.7 * bump(a, 0.35)),
    /* a little squarer than an ellipse, so shoulders and back read as cut cloth */
    q = 1 / pow(pow(abs(s), 2.35) + pow(abs(c), 2.35), 1 / 2.35),
    k = mix(1, q, 0.75);
  o.x = s * k * (rx + lift + fold);
  o.z = c * k * (rz + lift + fold) + ring(fig, y, 3);
  o.y = y;
  return o;
}
export const coatPoint = (fig, a, y, lift) => {
  onCoat(fig, a, y, lift, P);
  return [P.x, P.y, P.z];
};
/* the angle at which the front of the coat has a given x */
const angleAt = (fig, x, y) => Math.asin(max(-0.98, min(0.98, x / ring(fig, y, 1)))) * 0.97;
const torso = (x, y, z) => {
  const up = smooth(0.8, 1.0, y);
  if (y > 0.74) return [J.chest, up, J.hips, 1 - up];
  const a = Math.atan2(x, z),
    h = smooth(0.74, 0.52, y) * 0.96,
    f = 0.5 + 0.5 * cos(a),
    r = 0.5 + 0.5 * sin(a),
    w = [f * (1 - r), f * r, (1 - f) * (1 - r), (1 - f) * r],
    order = [0, 1, 2, 3].sort((p, q) => w[q] - w[p]).slice(0, 3),
    t = order.reduce((n, i) => n + w[i], 0),
    out = [J.hips, 1 - h];
  for (const i of order) out.push(J.hemFL + i, (w[i] / t) * h);
  return out;
};
export function addCoat(c, fig, q, o = {}) {
  const hem = hemOf(fig),
    top = 1.262,
    nv = q ? 17 : 6,
    kind = o.kind ?? K.wool,
    tone = o.tone ?? T.coat,
    cloth = (a, y, p) => {
      p.u = (a * 0.23) / 0.22;
      p.v = y / 0.22;
    };
  c.grid(
    q ? 32 : 10,
    nv + 2,
    (u, v, p) => {
      const a = u * TAU - PI,
        j = Math.round(v * (nv + 2)) - 2;
      if (j < 0) onCoat(fig, a, hem + (j === -1 ? -0.004 : 0.012), j === -1 ? -0.008 : -0.026, p);
      else {
        const y = mix(hem, top, j / nv);
        onCoat(fig, a, y, j ? 0 : 0.002, p);
      }
      cloth(a, p.y, p);
      p.s =
        (j < -1 ? 0.45 : 1) *
        mix(0.74, 1, smooth(1.262, 1.17, p.y)) *
        (1 - 0.16 * bump(p.y - 0.9, 0.12)) *
        mix(0.86, 1, smooth(hem, hem + 0.16, p.y));
    },
    { kind, tone, bone: torso }
  );
  if (q)
    c.grid(
      20,
      2,
      (u, v, p) => {
        const a = u * TAU - PI;
        onCoat(fig, a, hem + 0.012 + v * 0.24, -0.026 - v * 0.012, p);
        p.s = 0.45 - v * 0.2;
      },
      { kind: K.felt, tone: T.coatDark, bone: torso, flip: true }
    );
}
/* a piece of cloth laid on the coat between two heights and two angles, with soft edges */
function patch(c, fig, a0, a1, y0, y1, lift, o, nu = 6, nv = 6) {
  c.grid(
    nu,
    nv,
    (u, v, p) => {
      const e = min(1, min(u, 1 - u) * nu, min(v, 1 - v) * nv),
        k = o.shape ? o.shape(u, v) : 0;
      onCoat(fig, mix(a0, a1, u), mix(y0, y1, v) + k, e ? lift : -0.004, p);
      p.u = (mix(a0, a1, u) * 0.22) / (o.tile || 0.22);
      p.v = mix(y0, y1, v) / (o.tile || 0.22);
      p.s = e ? 1 : 0.8;
    },
    { bone: torso, ...o }
  );
}
/* a strip of cloth sewn on with one row of stitches: follows (angle, height) pairs over the coat */
function seam(c, fig, pts, w, lift, o = {}) {
  const n = pts.length - 1;
  let len = 0;
  const L = [0];
  for (let i = 1; i <= n; i++) {
    const p = coatPoint(fig, ...pts[i - 1], 0),
      r = coatPoint(fig, ...pts[i], 0);
    L.push((len += Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2])));
  }
  c.grid(
    4,
    n,
    (u, v, p) => {
      const i = Math.round(v * n),
        a = pts[max(0, i - 1)],
        b = pts[min(n, i + 1)],
        R = ring(fig, pts[i][1], 1);
      let da = (b[0] - a[0]) * R,
        dy = b[1] - a[1];
      const l = Math.hypot(da, dy) || 1;
      da /= l;
      dy /= l;
      const e = (u - 0.5) * w,
        edge = u === 0 || u === 1;
      onCoat(fig, pts[i][0] + (dy * e) / R, pts[i][1] - da * e, edge ? -0.003 : lift, p);
      p.u = u;
      p.v = L[i] / 0.1;
      p.m = o.thread ?? 1;
    },
    { kind: K.stitch, tone: T.coat, bone: torso, ...o }
  );
}
const _m = new THREE.Matrix4(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
/* put a small thing modelled facing +z onto the coat */
function pin(c, fig, a, y, lift, small, roll = 0) {
  const o = onCoat(fig, a, y, lift, {});
  _a.set(o.x, o.y, o.z);
  const e = onCoat(fig, a + 0.02, y, lift, {}),
    f = onCoat(fig, a, y + 0.01, lift, {});
  _b.set(e.x, e.y, e.z).sub(_a);
  _n.set(f.x, f.y, f.z).sub(_a);
  const n = _b.cross(_n).normalize().clone();
  _m.lookAt(n, new THREE.Vector3(), UP).setPosition(_a);
  if (roll) _m.multiply(new THREE.Matrix4().makeRotationZ(roll));
  c.merge(small, _m);
}
function button(r, tone, kind, bone, q) {
  const b = new Clay();
  const R = [
    [0, 0.6],
    [0.55, 0.55],
    [0.74, 0.85],
    [0.95, 0.8],
    [1, 0.35],
    [0.95, -0.4]
  ];
  b.grid(
    q ? 9 : 5,
    q ? 5 : 2,
    (u, v, o) => {
      const [k, h] = q
          ? R[Math.round(v * 5)]
          : [
              [0, 0.7],
              [0.9, 0.7],
              [1, -0.3]
            ][Math.round(v * 2)],
        a = u * TAU;
      o.x = cos(a) * k * r;
      o.y = sin(a) * k * r;
      o.z = h * r * 0.42;
      o.s = k < 0.3 ? 0.35 : k < 0.6 ? 0.85 : 1.05;
    },
    { kind, tone, bone, flip: true }
  );
  return b;
}
/* collar, front edge, fastenings and pockets of each cut */
export function addTailoring(c, fig, style, { scarf, fur, belt, apron }, q) {
  const hem = hemOf(fig),
    top = scarf ? 1.17 : 1.2,
    front = style === 'duffle' ? 0.05 : style === 'pea' ? 0.075 : 0.03,
    edge = angleAt(fig, front, 0.9);
  if (q) {
    if (style !== 'plain' && !apron)
      seam(
        c,
        fig,
        Array.from({ length: 15 }, (_, i) => {
          const y = mix(hem + 0.004, top, i / 14);
          return [angleAt(fig, front, y), y];
        }),
        0.032,
        0.007
      );
    seam(
      c,
      fig,
      Array.from({ length: 29 }, (_, i) => [mix(edge + 0.12, edge + TAU - 0.12, i / 28), hem + 0.03]),
      0.03,
      0.004
    );
  }
  /* pockets */
  for (const s of [-1, 1]) {
    const y = fig === 'c' || fig === 'm' ? 0.69 : 0.7,
      a = s * 0.78;
    if (style === 'duffle' || style === 'parka') {
      patch(
        c,
        fig,
        a - 0.33,
        a + 0.33,
        y - 0.075,
        y + 0.055,
        0.011,
        { kind: K.wool, tone: T.coat, shade: 0.94 },
        q ? 6 : 3,
        q ? 6 : 3
      );
      if (q) {
        patch(
          c,
          fig,
          a - 0.36,
          a + 0.36,
          y + 0.024,
          y + 0.07,
          0.019,
          { kind: K.wool, tone: T.coat, shade: 1.02 },
          6,
          4
        );
        seam(
          c,
          fig,
          [-1, -0.5, 0, 0.5, 1].map(t => [a + t * 0.31, y + 0.034]),
          0.018,
          0.0225
        );
      }
    } else if (q)
      seam(
        c,
        fig,
        [0, 1, 2, 3].map(i => [a + s * (i - 1.5) * 0.09, y + 0.05 - i * 0.03]),
        0.034,
        0.009,
        { tone: T.coat, shade: 0.8, thread: 0 }
      );
  }
  /* fastenings, unless an apron hides them */
  const closed = apron ? 'under an apron' : style;
  if (closed === 'pea') {
    const b = button(0.0175, T.button, K.metal, J.chest, q),
      h = button(0.0175, T.button, K.metal, J.hips, q);
    for (const y of belt ? [1.08, 0.98, 0.72] : [1.08, 0.97, 0.86, 0.75])
      for (const s of [-1, 1]) pin(c, fig, angleAt(fig, s * (y > 1.02 ? 0.082 : 0.07), y), y, 0.004, y > 0.9 ? b : h);
  } else if (closed === 'duffle') {
    for (const y of belt ? [1.07, 0.97, 0.7] : [1.08, 0.97, 0.86, 0.74]) {
      const bone = y > 0.9 ? J.chest : J.hips,
        t = new Clay();
      if (q) {
        for (const s of [-1, 1])
          t.tube(
            [
              [s * 0.062, 0.008, 0.002],
              [s * 0.03, 0.011, 0.008],
              [s * 0.004, 0.003, 0.012],
              [s * 0.03, -0.009, 0.008],
              [s * 0.062, -0.008, 0.002]
            ],
            [0.0042],
            4,
            { kind: K.felt, tone: T.cream, bone, steps: 6, cap: 1 }
          );
        for (const s of [-1, 1])
          t.ball(s * 0.066, 0, 0.001, 0.014, 0.017, 0.006, 6, { kind: K.leather, tone: T.leather, bone });
      }
      t.tube(
        [
          [-0.032, 0, 0.015],
          [0, 0, 0.018],
          [0.032, 0, 0.015]
        ],
        [0.006, 0.0105, 0.006],
        q ? 8 : 4,
        {
          kind: K.gloss,
          tone: T.button,
          bone,
          steps: q ? 6 : 2,
          up: [0, 1, 0]
        }
      );
      pin(c, fig, angleAt(fig, 0.018, y), y, 0.004, t);
    }
  } else if (closed === 'parka') {
    if (q) {
      const b = button(0.014, T.button, K.metal, J.chest, q),
        h = button(0.014, T.button, K.metal, J.hips, q);
      for (const y of [1.1, 1.0, 0.9, 0.8, 0.7, 0.6])
        if (y > hem + 0.06) pin(c, fig, angleAt(fig, front, y), y, 0.008, y > 0.9 ? b : h);
      /* a drawn waist */
      seam(
        c,
        fig,
        Array.from({ length: 33 }, (_, i) => [(i / 32) * TAU + 0.12, 0.875]),
        0.03,
        0.006,
        { tone: T.coatDark }
      );
    }
  }
  /* collar */
  if (fur || style === 'parka')
    c.tube(
      Array.from({ length: 14 }, (_, i) => {
        const a = 0.16 + (i / 13) * (TAU - 0.32);
        return [sin(a) * 0.132, 1.245 - 0.036 * cos(a), cos(a) * 0.118 - 0.006];
      }),
      [
        [0.034, 0.03],
        [0.044, 0.042],
        [0.046, 0.046],
        [0.044, 0.042],
        [0.034, 0.03]
      ],
      q ? 8 : 4,
      { kind: K.fur, tone: fur ? T.trim : T.cream, bone: J.chest, steps: q ? 22 : 7, up: [0, 1, 0], tile: 0.16 }
    );
  else if (!scarf) {
    const open = 0.07;
    c.grid(
      q ? 24 : 8,
      q ? 6 : 3,
      (u, v, p) => {
        const a = mix(open, TAU - open, u),
          f = smooth(1.5, open, min(a, TAU - a)),
          k = v * 3,
          /* base, fold, fall: radius and height */
          r =
            k < 1
              ? mix(0.086, 0.092, k)
              : k < 2
                ? mix(0.092, 0.118, sin(((k - 1) * PI) / 2))
                : mix(0.118, 0.158 + 0.02 * f, k - 2),
          y =
            k < 1
              ? mix(1.225, 1.282, k)
              : k < 2
                ? 1.282 + 0.008 * sin((k - 1) * PI)
                : mix(1.282, 1.222 - 0.055 * f, k - 2);
        p.x = sin(a) * r * 1.06 + (a < PI ? 1 : -1) * 0.02 * f * smooth(1.5, 3, k);
        p.z = cos(a) * r * 0.94 - 0.008 + 0.018 * f * smooth(2, 3, k);
        p.y = y - 0.018 * cos(a);
        p.u = (a * 0.14) / 0.2;
        p.v = k * 0.25;
        p.s = k < 1 ? 0.6 : v > 0.98 ? 0.86 : 1;
      },
      { kind: K.wool, tone: T.coatLight, bone: J.chest, flip: true }
    );
  }
  if (style === 'duffle')
    c.grid(
      q ? 14 : 5,
      q ? 7 : 3,
      (u, v, p) => {
        /* the hood, lying on the shoulders */
        const a = mix(-1.5, 1.5, u),
          e = 1 - pow(abs(a) / 1.5, 2.2) * 0.75,
          t = v * PI * 1.05,
          r = 0.045 * e + 0.012;
        p.x = -sin(a) * (0.15 + r * sin(t) * 0.7);
        p.z = -cos(a) * (0.115 + r * sin(t) * 1.35) - 0.012;
        p.y = 1.2 + 0.055 * (1 - e * 0.2) * cos(t) - 0.05 * e * smooth(0.4, 1, v) + 0.012;
        p.u = a * 0.9;
        p.v = v * 1.1;
        p.s = mix(0.72, 1, smooth(0, 0.3, v)) * (v > 0.95 ? 0.7 : 1);
      },
      { kind: K.wool, tone: T.coat, bone: J.chest, shade: 0.94, flip: true }
    );
}
export const addTrim = (c, fig, q) =>
  c.tube(
    Array.from({ length: 16 }, (_, i) => coatPoint(fig, (i / 16) * TAU, hemOf(fig) + 0.018, 0.006)),
    [[0.022, 0.034]],
    q ? 7 : 3,
    { kind: K.fur, tone: T.trim, bone: torso, loop: true, steps: q ? 32 : 10, up: [0, 1, 0], tile: 0.16 }
  );
export function addFurFront(c, fig, q) {
  if (q)
    c.tube(
      Array.from({ length: 9 }, (_, i) => {
        const y = mix(hemOf(fig) + 0.02, 1.2, i / 8);
        return coatPoint(fig, angleAt(fig, 0.0, y), y, 0.006);
      }),
      [[0.034, 0.018]],
      9,
      { kind: K.fur, tone: T.trim, bone: torso, steps: 20, up: [0, 0, 1], tile: 0.16 }
    );
}
export function addBelt(c, fig, q) {
  const y = 0.875;
  c.grid(
    q ? 28 : 10,
    q ? 4 : 1,
    (u, v, p) => {
      const e = v === 0 || v === 1;
      onCoat(fig, u * TAU - PI, y - 0.03 + v * 0.06, e ? 0.002 : 0.013, p);
      p.u = u * 8;
      p.v = v * 0.4;
      p.s = e ? 0.7 : 1;
    },
    { kind: K.leather, tone: T.black, bone: torso }
  );
  const b = new Clay(),
    o = { kind: K.metal, tone: T.gold, bone: J.hips };
  b.tube(
    [
      [-0.04, -0.034, 0],
      [0.04, -0.034, 0],
      [0.04, 0.034, 0],
      [-0.04, 0.034, 0]
    ].flatMap((p, i, A) => {
      const n = A[(i + 1) % 4];
      return [p, [(p[0] * 2 + n[0]) / 3, (p[1] * 2 + n[1]) / 3, 0], [(p[0] + n[0] * 2) / 3, (p[1] + n[1] * 2) / 3, 0]];
    }),
    [[0.0085, 0.006]],
    q ? 6 : 3,
    { ...o, loop: true, steps: q ? 20 : 8 }
  );
  if (q)
    b.tube(
      [
        [-0.036, 0, 0.004],
        [0, 0, 0.008],
        [0.028, 0, 0.004]
      ],
      [0.0045],
      5,
      { ...o, steps: 4 }
    );
  pin(c, fig, 0, y, 0.02, b);
}
export function addApron(c, fig, q) {
  const o = { kind: K.linen, tone: T.white, bone: torso };
  const A = (y, x) => angleAt(fig, x, y);
  c.grid(
    q ? 12 : 4,
    q ? 12 : 4,
    (u, v, p) => {
      const y = mix(hemOf(fig) + 0.05, 1.1, v),
        w = y > 0.9 ? mix(0.12, 0.105, smooth(0.9, 1.1, y)) : mix(0.12, 0.215, smooth(0.9, 0.82, y)),
        e = u === 0 || u === 1 || v === 0 || v === 1;
      onCoat(fig, A(y, mix(-w, w, u)), y, e ? 0.004 : 0.016 + 0.004 * sin(u * 17) * smooth(0.85, 0.6, y), p);
      p.u = u * 2;
      p.v = v * 3.4;
      p.s = e ? 0.86 : 1;
    },
    o
  );
  if (!q) return;
  c.grid(
    26,
    3,
    (u, v, p) => {
      const e = v === 0 || v === 1;
      onCoat(fig, u * TAU - PI, 0.868 + v * 0.034, e ? 0.002 : 0.02, p);
      p.u = u * 6;
      p.v = v * 0.2;
    },
    o
  );
  /* braces: up the chest, over the shoulders, down to the waistband behind */
  for (const s of [-1, 1]) {
    const top = [s * 0.128, 1.248, -0.012],
      strap = { ...o, bone: J.chest, steps: 10, cap: 1 };
    c.tube(
      [coatPoint(fig, A(1.09, s * 0.095), 1.08, 0.014), coatPoint(fig, s * 0.86, 1.185, 0.016), top],
      [[0.017, 0.004]],
      6,
      {
        ...strap,
        up: [0, 0.5, 1]
      }
    );
    c.tube(
      [
        top,
        coatPoint(fig, PI - s * 0.8, 1.18, 0.016),
        coatPoint(fig, PI - s * 0.42, 1.04, 0.014),
        coatPoint(fig, PI - s * 0.3, 0.89, 0.014)
      ],
      [[0.017, 0.004]],
      6,
      { ...strap, up: [0, 0.5, -1] }
    );
  }
  /* the pocket, and a bow behind */
  patch(c, fig, -0.34, 0.34, 0.68, 0.79, 0.022, { ...o, shade: 0.95 }, 6, 5);
  for (const s of [-1, 1])
    c.tube(
      [
        [s * 0.004, 0.885, -0.168],
        [s * 0.05, 0.915, -0.19],
        [s * 0.075, 0.885, -0.185],
        [s * 0.04, 0.868, -0.185],
        [s * 0.004, 0.882, -0.168]
      ],
      [[0.016, 0.004]],
      5,
      { ...o, bone: J.hips, steps: 12, up: [0, 0, -1] }
    );
}
/* a choir's surplice over the cassock */
export function addSurplice(c, q) {
  c.grid(
    q ? 40 : 10,
    q ? 9 : 3,
    (u, v, p) => {
      const a = u * TAU - PI,
        y = mix(0.56, 1.235, v);
      onCoat('r', a, y, 0.014 + 0.03 * smooth(1.05, 0.56, y) + 0.012 * sin(a * 13) * smooth(1.0, 0.56, y), p);
      if (v === 0) p.y += 0.008 * sin(a * 22);
      p.u = a * 1.2;
      p.v = y * 4.5;
      p.s = (v === 0 ? 0.88 : 1) * (0.92 + 0.08 * sin(a * 13) * smooth(1.0, 0.56, y));
    },
    { kind: K.linen, tone: T.white, bone: torso }
  );
  c.tube(
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * TAU;
      return [sin(a) * 0.105, 1.252 - 0.012 * cos(a), cos(a) * 0.1 - 0.006];
    }),
    [[0.02, 0.026]],
    q ? 8 : 4,
    {
      kind: K.linen,
      tone: T.white,
      bone: J.chest,
      loop: true,
      steps: q ? 48 : 12,
      up: [0, 1, 0],
      warp: q ? (o, t) => (o.y += 0.006 * sin(t * TAU * 16)) : null
    }
  );
}

/* ---------- arms ---------- */
export function addSleeves(c, { cuff, wide, tone = T.coat, kind = K.wool }, q) {
  for (const s of [-1, 1]) {
    const A = s < 0 ? J.armL : J.armR,
      x = REST[A][0],
      top = REST[A][1],
      el = REST[A + 1][1],
      wr = REST[A + 2][1];
    const R = wide ? [0.074, 0.078, 0.084, 0.1, 0.116] : [0.074, 0.071, 0.063, 0.058, 0.055];
    c.grid(
      q ? 14 : 5,
      q ? 16 : 5,
      (u, v, p) => {
        const a = u * TAU,
          L = top + 0.062 - (wr + 0.012);
        let y = top + 0.062 - v * L,
          t = (top - y) / (top - wr),
          r;
        const i = max(0, min(3, Math.floor(t * 4)));
        r = mix(R[i], R[i + 1], max(0, t * 4 - i));
        if (y > top) r = R[0] * sqrt(max(0, 1 - pow((y - top) / 0.062, 2)));
        /* a few creases where the arm bends */
        const e = bump(y - el, 0.07);
        r += e * 0.002 * sin((y - el) * 150 + cos(a) * 1.5) + (v > 0.97 ? -0.006 : 0);
        p.x = x + sin(a) * r * 0.98 - s * 0.036 * smooth(top - 0.09, top + 0.05, y);
        p.y = y;
        p.z = cos(a) * r;
        p.u = (a * 0.065) / 0.22;
        p.v = y / 0.22;
        p.s = 1 - 0.1 * e - 0.25 * smooth(-0.2, 0.9, -sin(a) * s) * smooth(0.95, 1.12, y);
      },
      {
        kind,
        tone,
        flip: true,
        bone: (px, y) => {
          const w = smooth(el + 0.055, el - 0.055, y);
          return [A, 1 - w, A + 1, w];
        }
      }
    );
    if (cuff)
      c.tube(
        Array.from({ length: 8 }, (_, i) => [x + sin((i / 8) * TAU) * 0.052, wr + 0.014, cos((i / 8) * TAU) * 0.052]),
        [cuff === 'fur' ? [0.023, 0.034] : [0.012, 0.03]],
        q ? 8 : 4,
        {
          kind: cuff === 'fur' ? K.fur : K.rib,
          tone: cuff === 'fur' ? T.trim : T.cuff,
          bone: A + 1,
          loop: true,
          steps: q ? 13 : 6,
          up: [0, 1, 0],
          tile: cuff === 'fur' ? 0.16 : 0.12
        }
      );
  }
}
/* mittens; bare hands are the same hand with fingers suggested */
export function addHands(c, bare, q) {
  for (const s of [-1, 1]) {
    const h = s < 0 ? J.handL : J.handR,
      x = REST[h][0],
      y0 = REST[h][1],
      o = { kind: bare ? K.skin : K.knit, tone: bare ? T.skin : T.mitt, tile: 0.13 };
    const bone = (px, y) => {
      const w = smooth(y0 + 0.02, y0 - 0.02, y);
      return [h - 1, 1 - w, h, w];
    };
    /* the wrist */
    c.tube(
      [
        [x, y0 + 0.045, 0],
        [x, y0 - 0.005, 0.002]
      ],
      [bare ? 0.036 : 0.045, bare ? 0.034 : 0.043],
      q ? 12 : 5,
      {
        ...o,
        kind: bare ? K.skin : K.rib,
        bone,
        steps: q ? 3 : 1
      }
    );
    c.ball(
      x,
      y0 - 0.062,
      0.004,
      bare ? 0.034 : 0.041,
      bare ? 0.074 : 0.08,
      bare ? 0.05 : 0.059,
      q ? 12 : 5,
      { ...o, bone: h },
      (p, nx, ny, nz) => {
        /* flat palm, curled a little inwards and forwards */
        const t = -ny;
        p.x -= s * 0.016 * smooth(-0.2, 1, t);
        p.z += 0.01 * smooth(0, 1, t);
        p.x += s * (nx * s < 0 ? 0.006 : 0);
        if (bare && t > 0) {
          const g = abs(sin((nz * 0.5 + 0.5) * PI * 4 + 0.0001));
          p.s = 0.8 + 0.2 * pow(g, 0.5);
          p.x -= nx * 0.006 * (1 - pow(g, 0.4)) * smooth(0, 0.4, t);
        }
      }
    );
    c.tube(
      [
        [x - s * 0.006, y0 - 0.024, 0.03],
        [x - s * 0.018, y0 - 0.045, 0.063],
        [x - s * 0.026, y0 - 0.078, 0.074]
      ],
      bare ? [0.017, 0.015, 0.012] : [0.026, 0.025, 0.02],
      q ? 9 : 4,
      { ...o, bone: h, steps: q ? 6 : 2 }
    );
  }
}

/* ---------- legs ---------- */
export function addTrousers(c, q) {
  for (const s of [-1, 1]) {
    const A = s < 0 ? J.thighL : J.thighR,
      x = REST[A][0],
      kn = REST[A + 1][1];
    c.tube(
      [
        [x * 0.9, 0.64, 0],
        [x, 0.5, 0.002],
        [x, kn, 0.004],
        [x, 0.2, -0.002]
      ],
      [0.092, 0.086, 0.074, 0.068],
      q ? 10 : 4,
      {
        kind: K.wool,
        tone: T.pants,
        cap: 1,
        steps: q ? 9 : 4,
        tile: 0.2,
        bone: (px, y) => {
          const w = smooth(kn + 0.06, kn - 0.06, y);
          return [A, 1 - w, A + 1, w];
        },
        warp: q ? (o, t) => (o.z += 0.003 * sin(o.y * 120) * bump(o.y - kn, 0.06)) : null
      }
    );
  }
}
export function addBoots(c, { fluff, skates, tall, plain }, q) {
  for (const s of [-1, 1]) {
    const F = s < 0 ? J.footL : J.footR,
      x = REST[F][0],
      top = tall ? 0.31 : 0.245;
    const ankle = (px, y) => {
      const w = smooth(0.15, 0.085, y);
      return [F - 1, 1 - w, F, w];
    };
    /* the leg of the boot, then the foot */
    c.grid(
      q ? 12 : 5,
      q ? 6 : 2,
      (u, v, o) => {
        const a = u * TAU,
          y = mix(0.07, top, v),
          r =
            mix(0.06, tall ? 0.083 : 0.079, smooth(0.05, 1, v)) +
            (v === 1 ? -0.012 : 0) +
            0.0035 * sin(y * 90) * bump(y - 0.13, 0.05);
        o.x = x + sin(a) * r;
        o.z = cos(a) * r * 1.04 - 0.004;
        o.y = y + (v === 1 ? 0.004 : 0);
        o.u = a * 0.6;
        o.v = y * 6;
        o.s = mix(0.86, 1, smooth(0, 0.4, v));
      },
      { kind: K.leather, tone: T.boots, bone: ankle }
    );
    c.ball(
      x,
      0.066,
      0.048,
      0.067,
      0.064,
      0.128,
      q ? 14 : 6,
      { kind: K.leather, tone: T.boots, bone: F, tile: 0.16 },
      (o, nx, ny, nz) => {
        /* a round toe, a narrow waist, a flat bottom */
        const t = nz;
        o.x = x + (o.x - x) * (1 - 0.16 * bump(t + 0.25, 0.35)) + s * 0.006 * t;
        if (ny > 0) o.y += 0.012 * bump(t - 0.55, 0.3) - 0.012 * bump(t, 0.3);
        o.y = max(o.y, 0.02);
      }
    );
    /* sole and heel */
    c.grid(
      q ? 16 : 6,
      q ? 4 : 1,
      (u, v, o) => {
        const a = u * TAU,
          t = cos(a),
          w = (0.071 - 0.012 * bump(t + 0.25, 0.35)) * (v === 0 ? 0.7 : 1),
          l = 0.134 * (v === 0 ? 0.92 : 1),
          k = q ? [0, 0, 0.4, 1, 1][Math.round(v * 4)] : v,
          i = q && Math.round(v * 4) === 4 ? 0.88 : 1;
        o.x = x + sin(a) * w * i + s * 0.006 * t;
        o.z = 0.048 + t * l * i;
        o.y = 0.002 + k * 0.026 + (t < -0.35 && k > 0 ? 0.004 : 0);
        o.u = a;
        o.v = v;
        o.s = v === 0 ? 0.4 : 1;
      },
      { kind: K.gloss, tone: T.black, bone: F, shade: 1.5 }
    );
    if (q && !plain) {
      /* laces */
      for (let i = 0; i < 4; i++) {
        const y = 0.112 + i * 0.03,
          z = i ? 0.068 + 0.006 * i * 0.6 : 0.086;
        c.tube(
          [
            [x - 0.03, y + 0.004, z - 0.012],
            [x, y, z + 0.0085],
            [x + 0.03, y + 0.004, z - 0.012]
          ],
          [0.0046],
          4,
          { kind: K.felt, tone: T.cream, shade: 0.85, cap: 1, steps: 3, bone: ankle }
        );
      }
    }
    if (fluff)
      c.tube(
        Array.from({ length: 8 }, (_, i) => [x + sin((i / 8) * TAU) * 0.076, top, cos((i / 8) * TAU) * 0.078 - 0.004]),
        [[0.021, 0.032]],
        q ? 8 : 4,
        { kind: K.fur, tone: T.cream, bone: F - 1, loop: true, steps: q ? 13 : 6, up: [0, 1, 0], tile: 0.16 }
      );
    if (skates) {
      const o = { kind: K.metal, tone: T.steel, bone: F };
      c.tube(
        [
          [x, -0.036, -0.1],
          [x, -0.042, 0],
          [x, -0.042, 0.12],
          [x, -0.02, 0.19]
        ],
        [[0.004, 0.011]],
        q ? 5 : 3,
        { ...o, steps: q ? 10 : 3, up: [0, 1, 0] }
      );
      for (const z of [-0.055, 0.105])
        c.tube(
          [
            [x, -0.036, z],
            [x, 0.006, z]
          ],
          [[0.005, 0.02]],
          q ? 6 : 3,
          { ...o, steps: 2 }
        );
    }
  }
}

/* ---------- scarf ---------- */
export function addScarf(c, fig, q) {
  const o = { kind: K.knit, tone: T.scarf, tile: 0.17 };
  const loop = (r, y, tilt, rad, turn) =>
    c.tube(
      Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * TAU + turn;
        return [sin(a) * r * 1.05, y - tilt * cos(a), cos(a) * r * 0.95 + 0.004];
      }),
      [rad],
      q ? 9 : 4,
      {
        ...o,
        bone: (x, py, z) => {
          const w = 0.22 * smooth(1.2, 1.3, py) * (z < 0 ? 1 : 0.4);
          return [J.chest, 1 - w, J.head, w];
        },
        loop: true,
        steps: q ? 26 : 9,
        up: [0, 1, 0],
        warp: q
          ? (p, t, a) => {
              const w = 0.006 * sin(a * 3 + t * TAU * 3) + 0.004 * sin(a * 5 - t * TAU * 4),
                g = t * TAU + turn;
              p.x += sin(g) * w;
              p.z += cos(g) * w;
              p.y += w * 0.7;
              p.s = 0.92 + w * 12;
            }
          : null
      }
    );
  const snow = fig === 'n';
  loop(snow ? 0.185 : 0.13, snow ? 1.245 : 1.226, 0.014, [0.05, 0.046], 0);
  if (q) loop(snow ? 0.17 : 0.121, snow ? 1.288 : 1.272, 0.012, [0.036, 0.036], 0.5);
  /* the knot and two tails with a fringe */
  const kx = 0.072,
    ky = snow ? 1.2 : 1.19,
    kz = snow ? 0.236 : 0.158;
  c.ball(kx, ky, kz, 0.044, 0.04, 0.034, q ? 12 : 5, { ...o, bone: J.chest });
  const tail = (dx, len, lift, sway) => {
    const w = q ? 0.049 : 0.052,
      n = q ? 13 : 3,
      end = ky - len,
      at = (u, v, p, side) => {
        const y = mix(ky, end, v),
          x = kx + dx * smooth(0, 0.35, v) + sway * v * v,
          a = angleAt(fig, x, min(1.15, y)),
          e = onCoat(fig, a, min(y, 1.16), lift * smooth(0, 0.25, v) + 0.006 + 0.004 * sin(v * 7), {}),
          t = (u - 0.5) * 2;
        p.x = x + t * w * mix(0.62, 1, smooth(0, 0.3, v));
        p.y = y;
        p.z =
          mix(kz + 0.018, e.z + 0.006, smooth(0, 0.3, v)) +
          side * (0.011 * sqrt(max(0, 1 - t * t * 0.96))) -
          abs(t) * w * 0.28 * sin(a + 0.001);
        p.u = (t * w) / 0.17;
        p.v = y / 0.17;
        const band = v > 0.66 && v < 0.745 ? 1 : v > 0.82 && v < 0.905 ? 1 : 0;
        p.t = band ? T.scarf2 : T.scarf;
        p.s = 0.92 + 0.08 * side;
      },
      bone = (x, y) => {
        const s = smooth(ky, ky - 0.16, y);
        return [J.chest, 1 - s, J.scarf, s];
      };
    c.grid(q ? 4 : 2, n * (q ? 2 : 1), (u, v, p) => at(u, v, p, 1), { ...o, bone, flip: true });
    if (q) c.grid(4, n, (u, v, p) => at(u, v, p, -1), { ...o, bone });
    if (q)
      for (let i = 0; i < 6; i++) {
        const p = {};
        at((i + 0.5) / 6, 1, p, 0);
        c.tube(
          [
            [p.x, p.y + 0.004, p.z],
            [p.x + (i - 2.5) * 0.0012, p.y - 0.022, p.z + 0.002],
            [p.x + (i - 2.5) * 0.0026, p.y - 0.048, p.z]
          ],
          [0.0066, 0.006, 0.0068],
          4,
          { kind: K.felt, tone: T.scarf2, bone, steps: 2, cap: 1 }
        );
      }
  };
  tail(-0.032, 0.27, 0.01, -0.018);
  tail(0.036, 0.34, 0.022, 0.022);
}

/* ---------- hats ---------- */
/* a point on the head along the edge of a hat, e above it, lifted by l */
const rim = (ax, e, l) => {
  skull(ax, brim(ax) + e, l, P);
  return [P.x, P.y, P.z];
};
const band = (c, q, n, e, l, rad, o) =>
  c.tube(
    Array.from({ length: n }, (_, i) => rim((i / n) * TAU, e, l)),
    [rad],
    q ? 8 : 3,
    { bone: J.head, loop: true, steps: q ? 28 : 9, up: [0, 1, 0], ...o }
  );
const pompom = (c, q, x, y, z, r, tone, bone) =>
  c.ball(x, y, z, r, r, r, q ? 12 : 5, { kind: K.fur, tone, bone, tile: 0.12 }, (o, nx, ny, nz) => {
    const w = q ? 1 + 0.09 * sin(nx * 13 + ny * 7) * sin(nz * 11 + ny * 9) : 1;
    o.x = x + (o.x - x) * w;
    o.y = y + (o.y - y) * w;
    o.z = z + (o.z - z) * w;
    o.s = 0.86 + 0.14 * w * (0.7 + 0.3 * ny);
  });
/* pointed hats start level; lean their mouth to the slope of the brim */
const seat = (o, t) => {
  const k = 1 - smooth(0, 0.34, t);
  o.y += k * (0.03 + (0.07 * (o.z - H.z)) / 0.27);
};
/* a soft crown over the head: high = how much room there is above it */
const crown = (
  c,
  q,
  { from = 0.02, lift = 0.026, high = 0.02, back = 0, kind, tone, tile = 0.17, wales = 0, shade = 1 }
) =>
  c.grid(
    q ? 32 : 9,
    q ? 8 : 3,
    (u, v, o) => {
      const ax = u * TAU - PI,
        e0 = brim(ax) + from,
        ay = mix(e0, PI / 2, v);
      skull(ax, ay, lift + high * smooth(0, 1, v) + 0.012 * sin(v * PI), o);
      o.z -= back * smooth(0.2, 1, v);
      if (wales && q) {
        const g = 0.0035 * pow(abs(sin((ax * wales) / 2)), 0.6) * (1 - v * v);
        o.x += sin(ax) * g;
        o.z += cos(ax) * g;
      }
      o.u = (ax * 0.27) / tile;
      o.v = ((ay - e0) * 0.3) / tile;
      o.s = mix(0.8, 1, smooth(0, 0.2, v)) * shade;
    },
    { kind, tone, bone: J.head }
  );
export const HAT = {
  beanie(c, q) {
    crown(c, q, { kind: K.knit, tone: T.hat, high: 0.03, wales: 26 });
    band(c, q, 14, 0.055, 0.026, [0.02, 0.046], { kind: K.rib, tone: T.hat2, tile: 0.12 });
    pompom(c, q, 0, H.y + 0.372, H.z - 0.008, 0.062, T.hat2, J.hat);
  },
  santa(c, q) {
    c.tube(
      [
        [0, H.y + 0.05, H.z - 0.012],
        [0, H.y + 0.19, H.z - 0.02],
        [0.016, H.y + 0.31, H.z - 0.034],
        [0.085, H.y + 0.395, H.z - 0.05],
        [0.18, H.y + 0.365, H.z - 0.05],
        [0.246, H.y + 0.262, H.z - 0.034],
        [0.276, H.y + 0.15, H.z - 0.012]
      ],
      [
        [0.274, 0.268],
        [0.258, 0.25],
        [0.182, 0.176],
        [0.108, 0.106],
        [0.066, 0.066],
        [0.042, 0.042],
        [0.02, 0.02]
      ],
      q ? 18 : 7,
      {
        kind: K.felt,
        tone: T.hat,
        steps: q ? 22 : 7,
        round: 0.05,
        up: [0, 0, 1],
        bone: (x, y) => {
          const w = smooth(0.05, 0.16, x);
          return [J.head, 1 - w, J.hat, w];
        },
        warp: q
          ? (o, t, a) => {
              seat(o, t);
              const k = 0.007 * sin(t * 34 + cos(a) * 2.2) * bump(t - 0.52, 0.2);
              o.y += k;
              o.x += k * 0.5;
            }
          : seat
      }
    );
    band(c, q, 14, 0.04, 0.03, [0.036, 0.05], { kind: K.fur, tone: T.hat2, tile: 0.16 });
    pompom(c, q, 0.282, H.y + 0.115, H.z - 0.006, 0.056, T.hat2, J.hat);
  },
  elf(c, q) {
    c.tube(
      [
        [0, H.y + 0.06, H.z - 0.012],
        [0, H.y + 0.2, H.z - 0.022],
        [-0.01, H.y + 0.34, H.z - 0.05],
        [-0.04, H.y + 0.47, H.z - 0.11],
        [-0.075, H.y + 0.55, H.z - 0.2],
        [-0.095, H.y + 0.53, H.z - 0.275]
      ],
      [
        [0.27, 0.264],
        [0.246, 0.238],
        [0.156, 0.152],
        [0.082, 0.08],
        [0.036, 0.036],
        [0.012, 0.012]
      ],
      q ? 18 : 7,
      {
        kind: K.felt,
        tone: T.hat,
        steps: q ? 18 : 6,
        round: 0.05,
        warp: seat,
        up: [0, 0, 1],
        bone: (x, y) => {
          const w = smooth(H.y + 0.36, H.y + 0.5, y);
          return [J.head, 1 - w, J.hat, w];
        }
      }
    );
    /* a brim cut in points */
    c.grid(
      q ? 48 : 16,
      q ? 4 : 2,
      (u, v, o) => {
        const ax = u * TAU,
          z = abs(((u * 8) % 1) - 0.5) * 2;
        skull(ax, brim(ax) - 0.06 + v * (0.12 + 0.24 * z), 0.03 + 0.024 * sin(v * PI * 0.8) + (v === 1 ? 0.018 : 0), o);
        o.u = u * 8;
        o.v = v * 0.5;
        o.s = v === 0 ? 0.8 : 1;
      },
      { kind: K.felt, tone: T.hat2, bone: J.head }
    );
    c.ball(-0.097, H.y + 0.5, H.z - 0.286, 0.03, 0.03, 0.03, q ? 12 : 5, { kind: K.metal, tone: T.gold, bone: J.hat });
  },
  earmuff(c, q) {
    c.tube(
      Array.from({ length: 9 }, (_, i) => {
        const a = mix(-1.42, 1.42, i / 8);
        return [sin(a) * (0.282 + 0.012 * cos(a)), H.y + 0.01 + cos(a) * 0.315, H.z - 0.01];
      }),
      [[0.01, 0.022]],
      q ? 7 : 4,
      { kind: K.felt, tone: T.hat, bone: J.head, steps: q ? 22 : 8, up: [0, 0, 1] }
    );
    for (const s of [-1, 1]) {
      pompom(c, q, s * 0.283, H.y - 0.03, H.z - 0.008, 0.076, T.hat2, J.head);
      c.ball(s * 0.34, H.y - 0.03, H.z - 0.008, 0.014, 0.05, 0.05, q ? 12 : 5, {
        kind: K.felt,
        tone: T.hat,
        bone: J.head
      });
    }
  },
  antlers(c, q) {
    c.tube(
      Array.from({ length: 9 }, (_, i) => {
        const a = mix(-1.5, 1.5, i / 8);
        return [sin(a) * 0.284, H.y + cos(a) * 0.312, H.z + 0.03];
      }),
      [[0.009, 0.018]],
      q ? 7 : 4,
      { kind: K.felt, tone: T.hat, bone: J.head, steps: q ? 22 : 8, up: [0, 0, 1] }
    );
    const o = { kind: K.felt, tone: T.wood, bone: J.head };
    for (const s of [-1, 1]) {
      const b = [s * 0.13, H.y + 0.27, H.z + 0.03];
      c.tube(
        [
          b,
          [s * 0.17, b[1] + 0.09, b[2] - 0.01],
          [s * 0.25, b[1] + 0.17, b[2] - 0.02],
          [s * 0.255, b[1] + 0.27, b[2] - 0.01]
        ],
        [0.021, 0.019, 0.016, 0.009],
        q ? 8 : 4,
        { ...o, steps: q ? 14 : 4 }
      );
      c.tube(
        [
          [s * 0.18, b[1] + 0.1, b[2] - 0.01],
          [s * 0.15, b[1] + 0.16, b[2] + 0.01],
          [s * 0.152, b[1] + 0.215, b[2] + 0.02]
        ],
        [0.016, 0.014, 0.008],
        q ? 7 : 3,
        { ...o, steps: q ? 8 : 2 }
      );
      c.tube(
        [
          [s * 0.24, b[1] + 0.16, b[2] - 0.02],
          [s * 0.3, b[1] + 0.18, b[2] - 0.01],
          [s * 0.345, b[1] + 0.23, b[2]]
        ],
        [0.015, 0.013, 0.008],
        q ? 7 : 3,
        { ...o, steps: q ? 8 : 2 }
      );
      /* felt ears */
      c.ball(s * 0.215, b[1] + 0.01, b[2] - 0.01, 0.062, 0.026, 0.02, q ? 10 : 5, { ...o, tone: T.wood });
    }
    c.ball(0, H.y - 0.06, H.z + 0.29, 0.032, 0.03, 0.028, q ? 12 : 5, {
      kind: K.glow,
      tone: T.red,
      bone: J.head,
      extra: 40
    });
  },
  tophat(c, q) {
    const y0 = H.y + 0.128,
      prof = [
        [0.262, -0.012],
        [0.352, 0.0],
        [0.372, 0.02],
        [0.356, 0.024],
        [0.262, 0.012],
        [0.246, 0.026],
        [0.236, 0.12],
        [0.246, 0.262],
        [0.256, 0.284],
        [0.238, 0.296],
        [0, 0.292]
      ],
      tilt = o => {
        /* worn a little back and to one side */
        const y = o.y - y0,
          z = o.z,
          x = o.x;
        o.z = z * 0.99 - y * 0.12 + H.z - 0.006;
        o.y = y0 + y + z * 0.12 + x * 0.05;
        o.x = x - y * 0.05;
      };
    c.grid(
      q ? 36 : 12,
      prof.length - 1,
      (u, v, o) => {
        const a = u * TAU,
          [r, h] = prof[Math.round(v * (prof.length - 1))],
          k = r > 0.3 ? 1 + 0.02 * cos(2 * a) : 1;
        o.x = sin(a) * r * k;
        o.z = cos(a) * r * 0.965;
        o.y = y0 + h + (r > 0.3 ? 0.028 * sin(a) * sin(a) : 0);
        tilt(o);
        o.u = a;
        o.v = h * 4;
        o.s = r > 0.3 ? 0.95 : 1.05;
      },
      { kind: K.felt, tone: T.black, shade: 1.7, bone: J.head }
    );
    c.grid(
      q ? 32 : 12,
      q ? 4 : 2,
      (u, v, o) => {
        const a = u * TAU,
          e = v === 0 || v === 1;
        o.x = sin(a) * (0.24 + (e ? 0 : 0.008));
        o.z = cos(a) * (0.24 + (e ? 0 : 0.008)) * 0.965;
        o.y = y0 + 0.022 + v * 0.062;
        tilt(o);
        o.u = a * 1.5;
        o.v = v * 0.4;
      },
      { kind: K.felt, tone: T.hat, bone: J.head }
    );
    /* a sprig of holly in the ribbon */
    if (q) {
      const at = [0.17, y0 + 0.07, H.z + 0.178];
      for (const [r, x, y] of [
        [0.6, 0.03, 0.03],
        [-0.5, -0.025, 0.035]
      ])
        c.ball(
          at[0] + x,
          at[1] + y,
          at[2] - abs(x) * 0.3,
          0.017,
          0.042,
          0.007,
          8,
          { kind: K.felt, tone: T.accent, bone: J.head },
          o => {
            const dx = o.x - at[0] - x,
              dy = o.y - at[1] - y;
            o.x = at[0] + x + dx * cos(r) + dy * sin(r);
            o.y = at[1] + y - dx * sin(r) + dy * cos(r);
          }
        );
      for (const [x, y] of [
        [0, 0],
        [0.02, -0.012],
        [-0.014, -0.018]
      ])
        c.ball(at[0] + x, at[1] + y, at[2] + 0.012, 0.0125, 0.0125, 0.0125, 8, {
          kind: K.gloss,
          tone: T.red,
          bone: J.head
        });
    }
  },
  bow(c, q) {
    const x = 0.115,
      y = H.y + 0.262,
      z = H.z + 0.05,
      o = { kind: K.felt, tone: T.hat, bone: J.head };
    for (const s of [-1, 1]) {
      c.ball(x + s * 0.062, y + 0.03 - s * 0.012, z, 0.064, 0.05, 0.026, q ? 14 : 5, o, (p, nx, ny, nz) => {
        const t = nx * s;
        p.y = y + 0.03 - s * 0.012 + (p.y - (y + 0.03 - s * 0.012)) * mix(0.35, 1.1, smooth(-1, 0.4, t));
        if (q && t > 0) p.z -= 0.016 * bump(sqrt((nx * s - 0.55) ** 2 + ny * ny), 0.4) * (nz > 0 ? 1 : 0);
        p.s = 1 - 0.3 * bump(t + 1, 0.6);
      });
      c.tube(
        [
          [x + s * 0.01, y + 0.018, z + 0.01],
          [x + s * 0.05, y - 0.012, z + 0.03],
          [x + s * 0.082, y - 0.056, z + 0.035]
        ],
        [
          [0.014, 0.005],
          [0.022, 0.006],
          [0.026, 0.005]
        ],
        q ? 6 : 3,
        { ...o, steps: q ? 6 : 2, up: [0, 0.4, 1] }
      );
    }
    c.ball(x, y + 0.03, z + 0.012, 0.021, 0.026, 0.022, q ? 9 : 4, o);
  },
  hood(c, q) {
    c.grid(
      q ? 32 : 10,
      q ? 16 : 6,
      (u, v, o) => {
        const a = mix(0.92, TAU - 0.92, u),
          ay = mix(-0.98, PI / 2, v),
          f = bump(min(a, TAU - a) - 0.92, 0.3);
        skull(a, ay, 0.055 + 0.03 * smooth(0.3, 1.5, ay) + 0.012 * f, o);
        o.u = a * 1.3;
        o.v = ay * 1.4;
      },
      { kind: K.wool, tone: T.hat, bone: J.head }
    );
    c.tube(
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * TAU;
        return [sin(a) * 0.236, H.y + 0.012 + cos(a) * 0.3, H.z + 0.12 + 0.05 * cos(a)];
      }),
      [[0.036, 0.032]],
      q ? 9 : 4,
      { kind: K.fur, tone: T.hat2, bone: J.head, loop: true, steps: q ? 36 : 12, up: [0, 0, 1], tile: 0.16 }
    );
  },
  /* a postman's cap: a flat soft top, a stiff peak and a brass badge */
  cap(c, q) {
    c.grid(
      q ? 36 : 12,
      q ? 9 : 5,
      (u, v, o) => {
        const a = u * TAU,
          S = [
            [0.27, 0.09, 0.002],
            [0.276, 0.115, 0],
            [0.277, 0.178, 0],
            [0.288, 0.205, 0.004],
            [0.326, 0.242, 0.012],
            [0.332, 0.268, 0.016],
            [0.296, 0.298, 0.014],
            [0.2, 0.318, 0.008],
            [0.1, 0.324, 0],
            [0, 0.326, 0]
          ],
          [r, h, f] = S[(Math.round(v * (q ? 9 : 5)) * (q ? 1 : 1.8)) | 0];
        o.x = sin(a) * r;
        o.z = cos(a) * r * 0.97 + H.z - 0.006;
        o.y = H.y + h + 0.03 * cos(a) + f * cos(a) * 1.6;
        o.u = a * 1.3;
        o.v = h * 4;
        o.s = h < 0.17 ? 0.82 : 1;
      },
      { kind: K.wool, tone: T.hat, bone: J.head }
    );
    c.grid(
      q ? 18 : 6,
      q ? 4 : 2,
      (u, v, o) => {
        const a = mix(-1.02, 1.02, u),
          e = 1 - pow(abs(a) / 1.02, 2.4);
        const k = q ? [0, 0.5, 1, 1, 0.1][Math.round(v * 4)] : v,
          d = q && v > 0.7 ? -0.009 : 0;
        const r = 0.262 + 0.108 * k * e;
        o.x = sin(a) * r;
        o.z = cos(a) * r * 0.97 + H.z;
        o.y = H.y + 0.13 - 0.05 * k * k * e + d;
        o.s = 1.6;
      },
      { kind: K.gloss, tone: T.black, bone: J.head, flip: true }
    );
    c.ball(0, H.y + 0.175, H.z + 0.276, 0.026, 0.028, 0.01, q ? 12 : 5, { kind: K.metal, tone: T.gold, bone: J.head });
    if (q)
      c.tube(
        [-1, -0.5, 0, 0.5, 1].map(t => [sin(t) * 0.281, H.y + 0.128 + 0.016 * cos(t), cos(t) * 0.275 + H.z]),
        [0.0055],
        5,
        { kind: K.metal, tone: T.gold, bone: J.head, steps: 12 }
      );
  },
  /* a baker's hat */
  toque(c, q) {
    band(c, q, 14, 0.09, 0.014, [0.012, 0.058], { kind: K.linen, tone: T.white });
    c.grid(
      q ? 45 : 10,
      q ? 9 : 4,
      (u, v, o) => {
        const a = u * TAU,
          t = v * PI,
          [bx, by, bz] = rim(a, 0.2, 0.004),
          r = v < 0.5 ? mix(1, 1.24, sin(t)) : 1.24 * pow(max(0, sin(t)), 0.62),
          h = v < 0.5 ? v * 0.5 : mix(0.25, 0.3, sin((v - 0.5) * PI)),
          g = (0.034 * sin(a * 15) + 0.05 * sin(a * 4 + 1)) * sin(t);
        o.x = bx * (r + g) + 0.02 * v;
        o.z = H.z - 0.01 * v + (bz - H.z) * (r + g);
        o.y = mix(by, H.y + 0.19, smooth(0, 0.6, v)) + h * 0.86 + 0.012 * sin(a * 5) * sin(t);
        o.u = a * 1.4;
        o.v = v * 2;
        o.s = 0.94 + 1.6 * (g > 0 ? g * 0.5 : g);
      },
      { kind: K.linen, tone: T.white, bone: J.head }
    );
  },
  /* a beret, worn to one side */
  beret(c, q) {
    band(c, q, 14, 0.03, 0.012, [0.012, 0.024], { kind: K.rib, tone: T.hat, shade: 0.8 });
    c.grid(
      q ? 28 : 9,
      q ? 9 : 4,
      (u, v, o) => {
        const a = u * TAU,
          t = v * PI,
          r =
            v < 0.4
              ? mix(0.268, 0.318, sin((v / 0.4) * PI * 0.5))
              : 0.318 * pow(cos(((v - 0.4) / 0.6) * PI * 0.5), 0.8),
          h = mix(0.1, 0.335, smooth(0, 1, v)) + 0.02 * sin(t);
        o.x = sin(a) * r + 0.035 * smooth(0, 0.6, v);
        o.z = cos(a) * r * 0.97 + H.z - 0.018;
        o.y =
          H.y +
          h +
          0.066 * cos(a) * (1 - 0.6 * v) -
          0.075 * sin(a) * smooth(0.1, 0.55, v) * (1 - v * 0.4) -
          0.013 * sin(a * 3 + 1) * sin(t);
        o.u = a * 1.4;
        o.v = v * 1.8;
        o.s = v < 0.2 ? 0.78 : 1;
      },
      { kind: K.felt, tone: T.hat, bone: J.head }
    );
    if (q)
      c.tube(
        [
          [0.035, H.y + 0.325, H.z - 0.02],
          [0.04, H.y + 0.362, H.z - 0.022]
        ],
        [0.009, 0.006],
        6,
        {
          kind: K.felt,
          tone: T.hat,
          bone: J.head,
          steps: 2
        }
      );
  },
  /* a tweed flat cap */
  flatcap(c, q) {
    c.grid(
      q ? 36 : 12,
      q ? 10 : 5,
      (u, v, o) => {
        const a = u * TAU,
          f = max(0, cos(a)),
          e = sin(v * PI * 0.5),
          r = mix(0.27 + 0.05 * f * f, 0, pow(v, 1.7)) + 0.02 * sin(v * PI);
        o.x = sin(a) * r * 1.02;
        o.z = cos(a) * r + H.z - 0.004;
        o.y = H.y + 0.1 + e * 0.225 + 0.055 * cos(a) * (1 - v) - 0.03 * f * f * sin(v * PI);
        o.u = a * 1.4;
        o.v = v * 1.8;
        o.s = v < 0.15 ? 0.85 : 1;
      },
      { kind: K.wool, tone: T.hat, bone: J.head }
    );
    c.grid(
      q ? 16 : 5,
      q ? 4 : 2,
      (u, v, o) => {
        const a = mix(-0.95, 0.95, u),
          e = 1 - pow(abs(a) / 0.95, 2.2),
          k = q ? [0, 0.55, 1, 1, 0.1][Math.round(v * 4)] : v,
          r = 0.268 + 0.092 * k * e;
        o.x = sin(a) * r;
        o.z = cos(a) * r * 0.98 + H.z;
        o.y = H.y + 0.152 - 0.04 * k * k * e + (q && v > 0.7 ? -0.012 : 0);
        o.u = a;
        o.v = k * 0.4;
      },
      { kind: K.wool, tone: T.hat, bone: J.head, flip: true, shade: 0.92 }
    );
  }
};
/* hats that press the hair flat */
export const COVERS = new Set(['beanie', 'santa', 'elf', 'tophat', 'hood', 'cap', 'toque', 'beret', 'flatcap']);

/* ---------- what somebody carries ---------- */
export const PROP = {
  /* a postman's satchel: the strap crosses the chest, two letters stick out */
  satchel(c, fig, q) {
    const n = q ? 26 : 8,
      A = [
        [-0.62, 1.19],
        [-0.3, 1.08],
        [0.12, 0.96],
        [0.6, 0.86],
        [1.15, 0.79],
        [1.8, 0.8],
        [2.6, 0.95],
        [3.3, 1.08],
        [4.0, 1.17],
        [4.7, 1.215],
        [5.35, 1.215]
      ];
    c.grid(
      q ? 4 : 1,
      n,
      (u, v, o) => {
        const f = v * (A.length - 1),
          i = min(A.length - 2, Math.floor(f)),
          a = mix(A[i][0], A[i + 1][0], f - i),
          y = mix(A[i][1], A[i + 1][1], f - i),
          e = (u - 0.5) * 0.042,
          edge = q && (u === 0 || u === 1);
        onCoat(fig, a + e * 1.6, y + e * 0.8, edge ? 0.008 : 0.017, o);
        o.u = u * 0.3;
        o.v = v * 6;
      },
      { kind: K.leather, tone: T.leather, bone: torso, flip: true }
    );
    const b = new Clay(),
      o = { kind: K.leather, tone: T.leather, bone: J.hips };
    const box = (w, h, d, y, z, opt) =>
      b.ball(0, y, z, w, h, d, q ? 16 : 6, opt, (p, nx, ny, nz) => {
        const k = 1 / pow(pow(abs(nx), 5) + pow(abs(ny), 5) + pow(abs(nz), 5), 0.2);
        p.x = nx * k * w;
        p.y = y + ny * k * h;
        p.z = z + nz * k * d;
      });
    box(0.115, 0.082, 0.036, 0, 0.034, o);
    b.grid(
      q ? 8 : 3,
      q ? 7 : 3,
      (u, v, p) => {
        const x = (u - 0.5) * 0.236;
        p.x = x;
        p.y = 0.088 - 0.122 * v + 0.016 * v * abs(u - 0.5) * 2;
        p.z = v < 0.15 ? 0.03 : 0.077 - 0.004 * v;
        p.u = u;
        p.v = v * 0.6;
        p.s = v === 1 ? 0.7 : 1.12;
      },
      { ...o, flip: true }
    );
    if (q) {
      for (const [x, r, t] of [
        [-0.03, 0.12, T.white],
        [0.035, -0.09, T.cream]
      ])
        b.grid(
          1,
          1,
          (u, v, p) => {
            const X = (u - 0.5) * 0.115,
              Y = v * 0.08;
            p.x = x + X * cos(r) - Y * sin(r);
            p.y = 0.066 + X * sin(r) + Y * cos(r);
            p.z = x < 0 ? 0.024 : 0.03;
          },
          { kind: K.linen, tone: t, bone: J.hips }
        );
      b.merge(button(0.012, T.gold, K.metal, J.hips, q), new THREE.Matrix4().makeTranslation(0, -0.018, 0.077));
    }
    pin(c, fig, 1.22, 0.7, 0.004, b);
  },
  /* a gatekeeper's ring of keys */
  keys(c, fig, q) {
    const b = new Clay(),
      o = { kind: K.metal, bone: J.hips };
    b.tube(
      Array.from({ length: 8 }, (_, i) => [sin((i / 8) * TAU) * 0.034, cos((i / 8) * TAU) * 0.034, 0.012]),
      [0.0045],
      q ? 5 : 3,
      { ...o, tone: T.gold, loop: true, steps: q ? 18 : 8 }
    );
    for (const [r, l, t] of [
      [-0.42, 0.095, T.gold],
      [0.02, 0.115, T.steel],
      [0.42, 0.085, T.gold]
    ]) {
      const X = l * sin(r),
        Y = -l * cos(r),
        x0 = 0.03 * sin(r),
        y0 = -0.03 * cos(r);
      b.tube(
        [
          [x0, y0, 0.018],
          [x0 + X, y0 + Y, 0.02]
        ],
        [0.0058],
        q ? 6 : 3,
        { ...o, tone: t, steps: 2 }
      );
      if (q) {
        b.tube(
          Array.from({ length: 6 }, (_, i) => [
            x0 + sin((i / 6) * TAU) * 0.014,
            y0 - 0.012 + cos((i / 6) * TAU) * 0.014,
            0.018
          ]),
          [0.0042],
          5,
          { ...o, tone: t, loop: true, steps: 10 }
        );
        for (const k of [0.82, 0.97])
          b.tube(
            [
              [x0 + X * k, y0 + Y * k, 0.02],
              [x0 + X * k + 0.02 * cos(r), y0 + Y * k + 0.02 * sin(r), 0.02]
            ],
            [0.005],
            4,
            { ...o, tone: t, steps: 1 }
          );
      }
    }
    pin(c, fig, -0.72, 0.82, 0.006, b);
  },
  /* a watch chain, the watch half out of the pocket */
  watch(c, fig, q) {
    const p = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8,
        x = mix(0.004, -0.105, t);
      return coatPoint(fig, angleAt(fig, x, 0.93), 0.935 - 0.05 * sin(t * PI) - 0.01 * t, 0.024);
    });
    c.tube(p, [0.0046], q ? 5 : 3, {
      kind: K.metal,
      tone: T.gold,
      bone: J.chest,
      steps: q ? 24 : 5,
      warp: q ? (o, t) => (o.y += 0.0022 * sin(t * 90)) : null
    });
    const b = new Clay();
    b.ball(0, 0, 0.006, 0.03, 0.03, 0.009, q ? 16 : 6, { kind: K.metal, tone: T.gold, bone: J.chest });
    b.ball(0, 0, 0.0125, 0.0235, 0.0235, 0.004, q ? 12 : 5, { kind: K.gloss, tone: T.white, bone: J.chest });
    pin(c, fig, angleAt(fig, -0.112, 0.91), 0.91, 0.02, b);
  },
  /* tools in the apron pocket */
  tools(c, fig, q) {
    for (const [x, h, t] of [
      [-0.03, 0.06, T.wood],
      [0.005, 0.075, T.red],
      [0.04, 0.052, T.wood]
    ]) {
      const a = coatPoint(fig, angleAt(fig, x, 0.8), 0.78, 0.026),
        b = coatPoint(fig, angleAt(fig, x * 1.2, 0.8), 0.8 + h, 0.034);
      c.tube([a, b], [0.0095, 0.0115], q ? 7 : 3, { kind: K.gloss, tone: t, bone: J.hips, steps: 3 });
    }
  },
  /* music under the arm: a rolled sheet with a ribbon, held in the hand */
  music(c, fig, q) {
    const x = REST[J.handL][0],
      y = REST[J.handL][1] - 0.066;
    c.tube(
      [
        [x + 0.01, y + 0.02, -0.13],
        [x + 0.012, y, 0.05],
        [x + 0.014, y - 0.02, 0.21]
      ],
      [0.021],
      q ? 12 : 5,
      { kind: K.linen, tone: T.white, bone: J.handL, steps: q ? 6 : 2, round: 0.05 }
    );
    c.tube(
      Array.from({ length: 6 }, (_, i) => [
        x + 0.013 + sin((i / 6) * TAU) * 0.022,
        y - 0.006 + cos((i / 6) * TAU) * 0.022,
        0.1
      ]),
      [0.005],
      q ? 5 : 3,
      { kind: K.felt, tone: T.accent, bone: J.handL, loop: true, steps: q ? 14 : 6 }
    );
  },
  /* a brooch on the collar */
  brooch(c, fig, q) {
    const b = new Clay();
    b.ball(0, 0, 0.004, 0.02, 0.02, 0.007, q ? 12 : 5, { kind: K.metal, tone: T.gold, bone: J.chest });
    b.ball(0, 0, 0.01, 0.0105, 0.0105, 0.006, q ? 9 : 4, { kind: K.gloss, tone: T.accent, bone: J.chest });
    pin(c, fig, -0.5, 1.11, 0.012, b);
  },
  /* a cloth over the shoulder */
  towel(c, fig, q) {
    c.grid(
      q ? 6 : 2,
      q ? 16 : 6,
      (u, v, o) => {
        const x = -0.12 + (u - 0.5) * 0.085,
          t = v * 2 - 1,
          y = 1.2 - pow(abs(t), 1.25) * 0.24,
          front = t < 0,
          Y = min(y, 1.185),
          a = angleAt(fig, x, Y),
          e = onCoat(fig, front ? a : PI - a, Y, 0.016, {});
        o.x = x;
        o.y = y + 0.014 + (abs(t) < 0.2 ? 0.012 : 0);
        o.z = abs(t) < 0.16 ? mix(-0.06, 0.06, (0.16 - t) / 0.32) : e.z;
        o.u = u * 0.6;
        o.v = v * 2.4;
        o.t = v < 0.12 && v > 0.05 ? T.accent : T.white;
      },
      { kind: K.linen, tone: T.white, bone: J.chest }
    );
  }
};

/* ---------- Mr. Snowman ---------- */
export function addSnowman(c, q) {
  const o = { kind: K.snow, tone: T.white, tile: 0.35 },
    lumps = r => (p, nx, ny, nz) => {
      const w = 1 + r * (0.5 * sin(nx * 5 + ny * 3) + 0.35 * sin(nz * 7 + nx * 4) + 0.25 * sin(ny * 9 + nz * 5));
      p.x *= w;
      p.z *= w;
    };
  c.ball(0, 0.4, 0, 0.44, 0.4, 0.43, q ? 40 : 14, { ...o, bone: J.hips }, lumps(0.03));
  c.ball(0, 0.99, 0.004, 0.315, 0.29, 0.305, q ? 36 : 12, { ...o, bone: J.chest }, lumps(0.03));
  c.ball(H.x, H.y - 0.02, H.z, 0.272, 0.27, 0.262, q ? 36 : 12, { ...o, bone: J.head }, lumps(0.02));
  /* coal, one lump different from the next */
  for (const [x, y, z, r, b] of [
    [0.004, 1.09, 0.29, 0.034, J.chest],
    [-0.006, 0.95, 0.31, 0.038, J.chest],
    [0.008, 0.6, 0.4, 0.04, J.hips]
  ])
    c.ball(
      x,
      y,
      z,
      r,
      r * 0.92,
      r * 0.7,
      q ? 9 : 5,
      { kind: K.gloss, tone: T.black, bone: b, shade: 1.4 },
      (p, nx, ny, nz) => {
        const w = 1 + 0.12 * sin(nx * 9 + ny * 6 + y * 30) * sin(nz * 7);
        p.x = x + (p.x - x) * w;
        p.y = y + (p.y - y) * w;
      }
    );
  /* a carrot he is proud of */
  c.tube(
    [
      [0, H.y - 0.055, H.z + 0.23],
      [0.004, H.y - 0.05, H.z + 0.34],
      [-0.004, H.y - 0.06, H.z + 0.45],
      [0.002, H.y - 0.072, H.z + 0.53]
    ],
    [0.046, 0.038, 0.024, 0.006],
    q ? 14 : 6,
    {
      kind: K.gloss,
      tone: T.button,
      bone: J.head,
      steps: q ? 22 : 5,
      warp: q ? (p, t) => (p.y += 0.0018 * sin(t * 60)) : null
    }
  );
  for (const s of [-1, 1]) {
    const e = [s * 0.094, H.y + 0.03, H.z + 0.238];
    c.ball(
      ...e,
      0.034,
      0.04,
      0.022,
      q ? 12 : 5,
      { kind: K.eye, tone: T.black, bone: s < 0 ? J.eyeL : J.eyeR },
      p => (p.u = p.v = 0)
    );
    c.tube(
      [
        [s * 0.05, H.y + 0.112, H.z + 0.244],
        [s * 0.1, H.y + 0.122, H.z + 0.236],
        [s * 0.15, H.y + 0.092, H.z + 0.216]
      ],
      [0.0075, 0.009, 0.005],
      q ? 6 : 3,
      { kind: K.gloss, tone: T.wood, bone: s < 0 ? J.browL : J.browR, steps: q ? 7 : 2 }
    );
  }
  /* a smile of small coals */
  for (let i = 0; i < 6; i++) {
    const t = i / 5 - 0.5;
    skull(t * 0.95, -0.6 + 1.0 * t * t, 0.012, P);
    c.ball(P.x, P.y, P.z + 0.006, 0.0155, 0.015, 0.012, q ? 7 : 4, {
      kind: K.gloss,
      tone: T.black,
      bone: J.head,
      shade: 1.4
    });
  }
  /* twig arms */
  for (const s of [-1, 1]) {
    const A = s < 0 ? J.armL : J.armR,
      x = REST[A][0] + s * 0.03,
      t = { kind: K.gloss, tone: T.wood },
      bone = (px, y) => {
        const e = REST[A + 1][1],
          w = smooth(e + 0.03, e - 0.03, y);
        return [A, 1 - w, A + 1, w];
      };
    c.tube(
      [
        [x - s * 0.06, 1.12, 0],
        [x, 1.02, 0.004],
        [x + s * 0.008, 0.86, -0.004],
        [x, 0.7, 0.006],
        [x + s * 0.004, 0.62, 0.012]
      ],
      [0.024, 0.021, 0.018, 0.014, 0.007],
      q ? 7 : 4,
      { ...t, bone, steps: q ? 14 : 4 }
    );
    for (const [y0, dx, dy, dz] of [
      [0.72, 0.075, -0.06, 0.02],
      [0.7, -0.05, -0.085, 0.035],
      [0.9, 0.06, -0.03, -0.03]
    ])
      c.tube(
        [
          [x, y0, 0],
          [x + s * dx * 0.6, y0 + dy * 0.5, dz * 0.6],
          [x + s * dx, y0 + dy, dz]
        ],
        [0.012, 0.0095, 0.004],
        q ? 6 : 3,
        { ...t, bone: y0 > 0.85 ? A + 1 : A + 2, steps: q ? 6 : 2 }
      );
  }
}
