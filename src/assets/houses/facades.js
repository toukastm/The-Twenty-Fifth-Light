import * as THREE from 'three';
import {
  Geo,
  TAU,
  bandKit,
  basis,
  chamferBox,
  clamp,
  edgeSpacing,
  extrude,
  fbm3,
  frustum,
  gableSnow,
  hash2,
  lathe,
  lerp,
  noise3,
  part,
  pillow,
  placeAt,
  quadSnow,
  rectProfile,
  rectPts,
  rng,
  segPts,
  shift,
  smooth,
  snowGrid,
  snowLip,
  sweep,
  toLinearRgb,
  tube,
  vec3
} from '../core/geometry.js';
import { attachNav } from '../core/navigation.js';
import { berryPart, finishUserData, firSprigPart, iciclePart, wreath } from '../parts/facade.js';
const { PI, sin, cos, abs, min, max, floor, ceil, round, atan2, hypot, pow } = Math;

/* ---------- Facades, windows, doors, roofs ---------- */
export const opening = o => shift(segPts(o.w, o.h - (o.rise || 0), o.rise || 0), o.x || 0, o.y || 0);

/** wall frame for one side of a storey */
export const facadeFrame = (side, w, zf, zb, y) =>
  side === 'front'
    ? placeAt(0, y, zf)
    : side === 'back'
      ? placeAt(0, y, zb, { ry: PI })
      : side === 'right'
        ? placeAt(w / 2, y, (zf + zb) / 2, { ry: PI / 2 })
        : placeAt(-w / 2, y, (zf + zb) / 2, { ry: -PI / 2 });

/** Extruded wall with real openings; the room-side face is given the interior plaster */
export function wallWithOpenings(k, outline, holes, t, mat, o = {}) {
  if (k.log)
    for (const h of holes) {
      const xs = h.map(p => p[0]),
        ys = h.map(p => p[1]);
      k.log.push({
        m: k.m.clone(),
        x: (min(...xs) + max(...xs)) / 2,
        y: min(...ys),
        w: max(...xs) - min(...xs),
        h: max(...ys) - min(...ys),
        t
      });
    }
  const g = extrude(outline, holes, t).translate(0, 0, -t).attributes,
    P = g.position.array,
    N = g.normal.array,
    A = new Geo(),
    B = new Geo();
  for (let i = 0; i < P.length; i += 9) {
    const q = N[i + 2] < -0.9 ? B : A;
    for (let j = 0; j < 9; j++) {
      q.p.push(P[i + j]);
      q.n.push(N[i + j]);
    }
    q.t.push(0, 0, 0, 0, 0, 0);
  }
  k.add(mat, A, { color: o.color });
  k.add(o.inner || 'inner', B);
}

/** Hand-hewn beam along a planar polyline, slightly wavering in line and width */
let beamCounter = 0;

export function timberBeam(k, pts, w = 0.2, z1 = 0.05, o = {}) {
  const sd = ++beamCounter * 3.7,
    path = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      b = pts[i + 1],
      l = hypot(b[0] - a[0], b[1] - a[1]),
      n = max(1, round(l / 0.55));
    for (let j = 0; j < n; j++) path.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]);
  }
  path.push(pts[pts.length - 1]);
  const wob = o.wob === undefined ? 0.012 : o.wob,
    pp = path.map((p, i) => [p[0] + (noise3(i * 0.8, sd, 1) - 0.5) * wob, p[1] + (noise3(i * 0.8, sd, 5) - 0.5) * wob]);
  k.add(
    o.mat || 'timber',
    sweep(rectProfile(w, o.z0 === undefined ? -0.07 : o.z0, z1, 0.014), pp, {
      scale: t => 0.95 + 0.1 * noise3(t * 5, sd, 9),
      u0: (sd * 1.31) % 7,
      v0: (sd * 0.77) % 5
    }),
    {
      color: o.color || [
        lerp(0.8, 1.12, hash2(beamCounter, 3)),
        lerp(0.8, 1.08, hash2(beamCounter, 3)),
        lerp(0.8, 1.05, hash2(beamCounter, 3))
      ]
    }
  );
}
export const bowedPath = (a, b, s, n = 6) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      q = 4 * t * (1 - t) * s,
      l = hypot(b[0] - a[0], b[1] - a[1]);
    return [lerp(a[0], b[0], t) - ((b[1] - a[1]) / l) * q, lerp(a[1], b[1], t) + ((b[0] - a[0]) / l) * q];
  });
const pegPart = () =>
  part('peg', k =>
    k.add('timber', new THREE.CylinderGeometry(0.016, 0.018, 0.035, 6).rotateX(PI / 2), { color: [1.5, 1.4, 1.2] })
  );
const addPeg = (k, x, y, z = 0.06) => k.put(pegPart(), placeAt(x, y, z));

/** Multi-pane casement in a recessed frame. Origin: bottom-centre of the opening. */
export function casement(k, o) {
  const { w, h, rise = 0, leaves = 2, cols = 1, rows = 3, cell = 0, z = -0.13, color = '#ece5d6' } = o,
    hr = h - rise,
    fw = 0.06,
    trans = o.transom ? o.transom : rise > 0.02 ? hr : 0,
    c = { color };
  k.add(
    'paint',
    sweep(rectProfile(fw, z - 0.06, z + 0.05, 0.012), segPts(w - fw, hr - fw / 2, rise, 12, fw / 2), { closed: true }),
    { uv: 'keep', ...c }
  );
  const glass = new Geo(),
    cc = cell % 4,
    cr = floor(cell / 4) % 2,
    vs = clamp((h / w) * 0.58, 0.6, 1),
    px = (a, b, c0, d) => {
      // one slightly tilted pane
      const n = vec3((hash2(beamCounter, a * 99) - 0.5) * 0.05, (hash2(b * 77, beamCounter) - 0.5) * 0.05, 1)
          .normalize()
          .toArray(),
        uv = (x, y) => [
          (cc + 0.04 + 0.92 * clamp(x / w + 0.5)) / 4,
          1 - (cr + 1) / 2 + 0.005 + 0.485 * vs * clamp(y / h)
        ];
      beamCounter++;
      glass.quad([a, b, z], [c0, b, z], [c0, d, z], [a, d, z], n, n, n, n, uv(a, b), uv(c0, b), uv(c0, d), uv(a, d));
    };
  const zone = (y0, y1, rr, leaf) => {
    const lw = (w - fw * 2) / leaves,
      bw = leaf ? 0.045 : 0.02;
    for (let l = 0; l < leaves; l++) {
      const x0 = -w / 2 + fw + l * lw,
        x1 = x0 + lw;
      if (leaf)
        k.add(
          'paint',
          sweep(
            rectProfile(bw, z - 0.03, z + 0.034, 0.01),
            rectPts((x0 + x1) / 2, y0 + bw / 2, lw - bw - 0.006, y1 - y0 - bw),
            { closed: true }
          ),
          { uv: 'keep', ...c }
        );
      else if (l) k.add('paint', chamferBox(0.05, y1 - y0, 0.08, 0.01), { m: placeAt(x0, (y0 + y1) / 2, z), ...c });
      const gx0 = x0 + bw,
        gx1 = x1 - bw,
        gy0 = y0 + bw * 0.6,
        gy1 = y1 - bw * 0.6;
      for (let i = 1; i < cols; i++)
        k.add('paint', chamferBox(0.022, gy1 - gy0, 0.04, 0.006), {
          m: placeAt(lerp(gx0, gx1, i / cols), (gy0 + gy1) / 2, z + 0.004),
          ...c
        });
      for (let j = 1; j < rr; j++)
        k.add('paint', chamferBox(gx1 - gx0, 0.022, 0.036, 0.006), {
          m: placeAt((gx0 + gx1) / 2, lerp(gy0, gy1, j / rr), z + 0.004),
          ...c
        });
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rr; j++)
          px(
            lerp(gx0, gx1, i / cols),
            lerp(gy0, gy1, j / rr),
            lerp(gx0, gx1, (i + 1) / cols),
            lerp(gy0, gy1, (j + 1) / rr)
          );
      if (leaf && l)
        k.add('brass', chamferBox(0.016, 0.1, 0.02, 0.004), { m: placeAt(x0 + 0.01, (y0 + y1) / 2, z + 0.045) });
    }
  };
  if (trans) {
    zone(fw, trans - 0.025, rows, o.leaf !== false);
    k.add('paint', chamferBox(w - 0.04, 0.065, 0.12, 0.014), { m: placeAt(0, trans, z), ...c });
    zone(trans + 0.03, h - (rise ? 0.012 : fw), o.topRows || 1, false);
  } else zone(fw, h - fw, rows, o.leaf !== false);
  k.add('glass', glass);
  if (o.sill !== false) {
    const st = o.sill || 'trim',
      sw = w + 0.22;
    k.add(st, chamferBox(sw, 0.085, 0.3, 0.018), { m: placeAt(0, -0.042, 0.0), color: o.sillColor });
    k.add('snow', pillow(sw - 0.03, 0.2, 0.1), { m: placeAt(0, 0, 0.055) });
    k.add('snow', pillow(w - 0.05, 0.12, 0.07), { m: placeAt(0, fw * 0.2, z + 0.085) });
  }
}

/** Shutter leaf (hinged open against the wall). side ±1, w/h = leaf size */
export function shutter(k, side, x, y, w, h, o = {}) {
  const col = o.color || '#3f6148',
    style = o.style || 'heart',
    ang = o.angle === undefined ? 0.16 : o.angle;
  k.at(placeAt(x, y, 0.035, { ry: -side * ang }), () => {
    const cx = (side * w) / 2,
      t = 0.04,
      put = (g, mx, my, mz, c = col) => k.add('paint', g, { m: placeAt(mx, my, mz), color: c });
    if (style === 'heart') {
      // ledged boards with a pierced heart
      const hs = min(0.075, w * 0.2),
        heart = Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * TAU;
          return [
            cx + hs * pow(sin(a), 3) * 1.05,
            h * 0.74 + hs * (0.8125 * cos(a) - 0.3125 * cos(2 * a) - 0.125 * cos(3 * a) - 0.0625 * cos(4 * a))
          ];
        });
      k.add('paint', extrude(rectPts(cx, 0, w, h), [heart], t, 0.006), { color: col });
      const n = max(2, round(w / 0.14));
      for (let i = 1; i < n; i++)
        for (const [a, b] of [
          [0, h * 0.6],
          [h * 0.87, h]
        ])
          put(chamferBox(0.01, b - a, 0.008, 0.002), (side * w * i) / n, (a + b) / 2, t + 0.001, '#1d241f');
      for (const q of [0.16, 0.5, 0.9]) put(chamferBox(w * 0.94, 0.085, 0.03, 0.01), cx, h * q, t + 0.014);
    } else if (style === 'louver') {
      k.add('paint', sweep(rectProfile(0.07, 0, t, 0.008), rectPts(cx, 0.035, w - 0.07, h - 0.07), { closed: true }), {
        uv: 'keep',
        color: col
      });
      put(chamferBox(w - 0.1, 0.07, t, 0.008), cx, h * 0.5, t / 2);
      for (let i = 0, n = floor(h / 0.062); i < n; i++) {
        const yy = 0.1 + (i * (h - 0.2)) / n;
        if (abs(yy - h * 0.5) > 0.05)
          k.add('paint', chamferBox(w - 0.13, 0.062, 0.012, 0.003), {
            m: placeAt(cx, yy, t * 0.5, { rx: -0.75 }),
            color: col
          });
      }
    } else {
      // raised-and-fielded panels; 'hourglass' adds the painted Dutch zandloper
      put(chamferBox(w, h, t * 0.7, 0.008), cx, h / 2, t * 0.35);
      k.add(
        'paint',
        sweep(rectProfile(0.075, t * 0.5, t + 0.012, 0.008), rectPts(cx, 0.037, w - 0.075, h - 0.075), {
          closed: true
        }),
        { uv: 'keep', color: col }
      );
      if (style === 'hourglass') {
        const a = 0.085,
          A = [cx - w / 2 + a, a],
          B = [cx + w / 2 - a, a],
          C = [cx + w / 2 - a, h - a],
          D = [cx - w / 2 + a, h - a],
          m = [cx, h / 2],
          tr = (p, q, c) => k.add('paint', extrude([p, q, m], [], 0.006), { m: placeAt(0, 0, t * 0.7), color: c });
        tr(A, B, o.alt || '#e9e2d0');
        tr(C, D, o.alt || '#e9e2d0');
        tr(B, C, o.hot || '#a22a22');
        tr(D, A, o.hot || '#a22a22');
      } else {
        put(chamferBox(w - 0.1, 0.07, 0.02, 0.008), cx, h * 0.55, t + 0.002);
        for (const [a, b] of [
          [0.1, h * 0.51],
          [h * 0.59, h - 0.1]
        ])
          put(chamferBox(w - 0.2, b - a - 0.04, 0.03, 0.022), cx, (a + b) / 2, t * 0.75);
      }
    }
    for (const q of [0.14, 0.86]) {
      k.add('iron', chamferBox(w * 0.62, 0.028, 0.012, 0.003), { m: placeAt(side * w * 0.31, h * q, t + 0.03) });
      k.add('iron', new THREE.CylinderGeometry(0.014, 0.014, 0.07, 6), { m: placeAt(0, h * q, 0.02) });
    }
  });
  k.add('snow', pillow(w * 0.9, 0.06, 0.045), { m: placeAt(x + (side * w) / 2, y + h, 0.055 + w * 0.5 * sin(ang)) });
}

/** One bay-framed Fachwerk wall panel. spec = {posts:[x…], bays:[…], color, rail, mann:[postIndex…]} */
export function fachwerk(k, W, H, s) {
  const pw = s.pw || 0.2,
    holes = [],
    wins = [];
  s.bays.forEach((b, i) => {
    if (b.t === 'win') {
      const x0 = s.posts[i],
        x1 = s.posts[i + 1],
        o = { ...b, x: (x0 + x1) / 2, y: b.sill ?? 0.95, w: b.w || x1 - x0 - pw + 0.04, h: b.h || 1.25 };
      holes.push(opening(o));
      wins.push(o);
    }
  });
  if (s.open) holes.push(opening({ x: s.open.x, y: 0.08, w: s.open.w, h: s.open.h, rise: 0.3 }));
  wallWithOpenings(k, rectPts(0, 0, W, H), holes, 0.24, 'plaster', { color: s.color });
  // plaster cushions between timbers catch raking light
  timberBeam(
    k,
    [
      [-W / 2, 0.11],
      [W / 2, 0.11]
    ],
    0.22,
    0.062
  );
  timberBeam(
    k,
    [
      [-W / 2, H - 0.095],
      [W / 2, H - 0.095]
    ],
    0.19,
    0.058
  );
  const yb = 0.22,
    yt = H - 0.19,
    mid = s.rail || H * 0.52;
  s.posts.forEach((x, i) => {
    const edge = i === 0 ? pw / 2 : i === s.posts.length - 1 ? -pw / 2 : 0;
    timberBeam(
      k,
      [
        [x + edge, yb - 0.02],
        [x + edge, yt + 0.02]
      ],
      pw,
      0.054
    );
    for (const y of [0.11, H - 0.095]) {
      addPeg(k, x + edge - 0.04, y + 0.03);
      addPeg(k, x + edge + 0.04, y - 0.03);
    }
  });
  s.bays.forEach((b, i) => {
    const x0 = s.posts[i] + (i ? pw / 2 : pw),
      x1 = s.posts[i + 1] - (i === s.bays.length - 1 ? pw : pw / 2),
      cx = (x0 + x1) / 2;
    const X = (a, c, ya, yc, cv, w = 0.13) => {
      timberBeam(k, bowedPath([a, ya], [c, yc], cv), w, 0.036);
      timberBeam(k, bowedPath([c, ya], [a, yc], -cv), w, 0.042);
    };
    if (b.t === 'win') {
      const y0 = b.sill ?? 0.95,
        y1 = y0 + (b.h || 1.25);
      timberBeam(
        k,
        [
          [x0 - 0.01, y0 - 0.075],
          [x1 + 0.01, y0 - 0.075]
        ],
        0.15,
        0.046
      );
      if (y1 < yt - 0.12)
        timberBeam(
          k,
          [
            [x0 - 0.01, y1 + 0.07],
            [x1 + 0.01, y1 + 0.07]
          ],
          0.14,
          0.046
        );
      const u = b.u || 'curve',
        lo = yb,
        hi = y0 - 0.15;
      if (u === 'curve') X(x0, x1, lo, hi, 0.09);
      else if (u === 'x') X(x0, x1, lo, hi, 0);
      else if (u === 'diamond') {
        const m = (lo + hi) / 2;
        for (const [p, q] of [
          [
            [cx, hi],
            [x1, m]
          ],
          [
            [x1, m],
            [cx, lo]
          ],
          [
            [cx, lo],
            [x0, m]
          ],
          [
            [x0, m],
            [cx, hi]
          ]
        ])
          timberBeam(k, [p, q], 0.1, 0.036);
      } else if (u === 'stud')
        timberBeam(
          k,
          [
            [cx, lo],
            [cx, hi]
          ],
          0.14,
          0.04
        );
      if (u === 'curve' || u === 'x') addPeg(k, cx, (lo + hi) / 2, 0.05);
    } else if (b.t === 'x') {
      X(x0, x1, yb, yt, b.c || 0, 0.15);
      addPeg(k, cx, (yb + yt) / 2, 0.05);
    } else {
      if (b.rail !== false)
        timberBeam(
          k,
          [
            [x0 - 0.01, mid],
            [x1 + 0.01, mid]
          ],
          0.14,
          0.046
        );
      if (b.t === '/') timberBeam(k, bowedPath([x0, yb], [x1, yt], b.c ?? 0.06), 0.16, 0.038);
      if (b.t === '\\') timberBeam(k, bowedPath([x0, yt], [x1, yb], b.c ?? 0.06), 0.16, 0.038);
    }
  });
  for (const i of s.mann || []) {
    const x = s.posts[i] + (i === 0 ? pw : i === s.posts.length - 1 ? -pw : 0);
    for (const sd of [-1, 1]) {
      if ((i === 0 && sd < 0) || (i === s.posts.length - 1 && sd > 0)) continue;
      const nx = s.posts[i + sd] - (sd * pw) / 2 - (i + sd === 0 || i + sd === s.posts.length - 1 ? (sd * pw) / 2 : 0),
        a = x + (i === 0 || i === s.posts.length - 1 ? 0 : (sd * pw) / 2);
      timberBeam(k, bowedPath([a, H * 0.66], [lerp(a, nx, 0.92), yb], sd * -0.07), 0.17, 0.04);
      timberBeam(k, bowedPath([a, H * 0.6], [lerp(a, nx, 0.62), yt], sd * 0.03), 0.14, 0.034);
    }
  }
  wins.forEach(o =>
    k.at(placeAt(o.x, o.y, 0), () => {
      casement(k, { ...o, sill: 'board' });
      if (o.shut)
        for (const sd of [-1, 1]) shutter(k, sd, sd * (o.w / 2 + 0.02), 0.01, min(o.w * 0.5, 0.46), o.h - 0.02, o.shut);
      if (o.box) flowerBox(k, o.w + 0.1);
    })
  );
}

export function flowerBox(k, w) {
  const r = rng(floor(w * 1000) + beamCounter);
  k.add('board', chamferBox(w, 0.18, 0.2, 0.02), { m: placeAt(0, -0.2, 0.19) });
  for (const s of [-1, 1]) k.add('iron', chamferBox(0.02, 0.2, 0.22, 0.005), { m: placeAt(s * w * 0.36, -0.22, 0.18) });
  for (let i = 0, n = round(w * 34); i < n; i++) {
    const a = r(-1.1, 1.1);
    k.put(
      firSprigPart(),
      placeAt(r(-w / 2, w / 2) * 0.94, -0.12 + r(0.03), 0.19 + r(-0.06, 0.08), {
        ry: a * 1.3,
        rx: r(-0.9, 0.5),
        rz: r(-0.5, 0.5),
        s: r(0.7, 1.15)
      })
    );
    if (i % 3 === 0) k.put(berryPart(), placeAt(r(-w / 2, w / 2) * 0.9, -0.07 + r(0.05), 0.24 + r(0.06)));
  }
  k.add('snow', pillow(w * 0.5, 0.15, 0.07), { m: placeAt(r(-0.2, 0.2) * w, -0.07, 0.19) });
}

/** Paneled entrance door. Returned kit origin is the hinge, so the leaf can swing. */
export function doorLeaf(k, w, h, o = {}) {
  const c = o.color || '#5a2a1e',
    t = 0.06,
    rise = o.rise || 0;
  k.at(placeAt(w / 2, 0, 0), () => {
    const P = (g, x, y, z, col = c) => k.add('paint', g, { m: placeAt(x, y, z), color: col });
    k.add('paint', extrude(segPts(w, h - rise, rise, 14), [], t).translate(0, 0, -t), { color: c });
    if (o.style === 'plank') {
      const n = 6;
      for (let i = 1; i < n; i++)
        P(
          chamferBox(0.012, h - rise * 0.4 - 0.06, 0.006, 0.002),
          -w / 2 + (w * i) / n,
          (h - rise * 0.4) / 2,
          0.002,
          '#1a0f0a'
        );
      for (const y of [0.35, h - rise - 0.22]) {
        k.add('iron', chamferBox(w * 0.78, 0.055, 0.014, 0.004), { m: placeAt(-w * 0.08, y, 0.008) });
        k.add(
          'iron',
          tube(
            [
              [w * 0.3, y, 0.01],
              [w * 0.38, y + 0.05, 0.012],
              [w * 0.44, y + 0.02, 0.012]
            ],
            0.014,
            8,
            5
          )
        );
        k.add(
          'iron',
          tube(
            [
              [w * 0.3, y, 0.01],
              [w * 0.38, y - 0.05, 0.012],
              [w * 0.44, y - 0.02, 0.012]
            ],
            0.014,
            8,
            5
          )
        );
        for (let i = 0; i < 5; i++)
          k.add('iron', new THREE.SphereGeometry(0.016, 6, 4), { m: placeAt(-w * 0.42 + i * w * 0.16, y, 0.018) });
      }
      k.add('paint', sweep(rectProfile(0.06, 0, 0.018, 0.006), segPts(0.42, 0.5, 0.0), { closed: true }), {
        m: placeAt(0, h * 0.58, 0),
        uv: 'keep',
        color: c
      });
      const g = new Geo().quad(
        [-0.18, 0.03, 0.006],
        [0.18, 0.03, 0.006],
        [0.18, 0.47, 0.006],
        [-0.18, 0.47, 0.006],
        [0, 0, 1],
        [0, 0, 1],
        [0, 0, 1],
        [0, 0, 1],
        [0.06, 0.6],
        [0.2, 0.6],
        [0.2, 0.9],
        [0.06, 0.9]
      );
      k.add('glass', g, { m: placeAt(0, h * 0.58, 0) });
      for (const x of [-0.06, 0.06])
        k.add('iron', chamferBox(0.012, 0.46, 0.014, 0.003), { m: placeAt(x, h * 0.58 + 0.25, 0.012) });
      for (const y of [0.17, 0.33])
        k.add('iron', chamferBox(0.36, 0.012, 0.014, 0.003), { m: placeAt(0, h * 0.58 + y, 0.014) });
    } else {
      const hh = h - rise,
        st = 0.11;
      P(chamferBox(w, st, 0.03, 0.008), 0, st / 2 + 0.03, 0.006);
      P(chamferBox(w, st, 0.03, 0.008), 0, hh - st / 2, 0.006);
      P(chamferBox(w, st, 0.03, 0.008), 0, hh * 0.42, 0.006);
      for (const x of [-w / 2 + st / 2, 0, w / 2 - st / 2]) P(chamferBox(st, hh, 0.03, 0.008), x, hh / 2, 0.005);
      for (const s of [-1, 1]) {
        const pw = w / 2 - st * 1.5,
          cx = s * (w / 4 - 0);
        for (const [a, b] of [
          [st + 0.03, hh * 0.42 - st / 2],
          [hh * 0.42 + st / 2, hh - st]
        ]) {
          k.add(
            'paint',
            sweep(
              [
                [0.02, 0],
                [0.012, 0.02],
                [-0.005, 0.012],
                [-0.02, 0]
              ],
              rectPts(cx, a + 0.02, pw - 0.04, b - a - 0.04),
              {
                closed: true
              }
            ),
            { uv: 'keep', color: c }
          );
          P(chamferBox(pw - 0.1, b - a - 0.1, 0.03, 0.024), cx, (a + b) / 2, 0.002);
        }
      }
      P(chamferBox(w * 0.5, 0.05, 0.05, 0.012), 0, hh * 0.42 + 0.0, 0.02);
    }
    const hx = w * 0.36;
    k.add(
      'brass',
      lathe(
        [
          [0, 0],
          [0.035, 0],
          [0.035, 0.008],
          [0.012, 0.014],
          [0.012, 0.035],
          [0.03, 0.05],
          [0.034, 0.065],
          [0.02, 0.085],
          [0, 0.09]
        ],
        12
      ),
      {
        m: placeAt(hx, h * 0.44, 0.02, { rx: PI / 2 })
      }
    );
    k.add('brass', chamferBox(0.05, 0.16, 0.008, 0.003), { m: placeAt(hx, h * 0.44 - 0.02, 0.022) });
    k.add('brass', new THREE.TorusGeometry(0.055, 0.011, 6, 16), {
      m: placeAt(0, h * 0.7 - (o.wreath ? 0.42 : 0), 0.05)
    });
    if (o.wreath !== false) k.at(placeAt(0, min(h * 0.72, h - rise - 0.2), 0.02), () => wreath(k, 0.2));
  });
}

/** rounded-nose stone steps with trodden centre */
export function steps(k, w, n, rise, run, o = {}) {
  for (let i = 0; i < n; i++) {
    const y = (n - i) * rise,
      d = run + 0.04,
      z = i * run;
    const nose = [
      [0, 0],
      [0, y]
    ];
    nose.push([d - 0.05, y]);
    for (let a = 0; a <= 4; a++) nose.push([d - 0.035 + 0.05 * sin((a * PI) / 8), y - 0.05 + 0.05 * cos((a * PI) / 8)]);
    nose.push([d - 0.0, y - 0.07], [d - 0.02, 0]);
    const ww = w + i * (o.flare || 0);
    k.add(
      o.mat || 'trim',
      extrude(
        nose.map(p => [p[0], p[1]]),
        [],
        ww
      ),
      { m: placeAt(ww / 2, 0, z, { ry: -PI / 2 }), color: o.color }
    );
    for (const s of [-1, 1])
      k.add('snow', pillow(ww * 0.27, run * 0.9, 0.09), { m: placeAt(s * ww * 0.37, y, z + run * 0.5) });
    k.add('snow', pillow(ww * 0.6, 0.1, 0.05), { m: placeAt(0, y, z + 0.06) });
  }
}

/** stoop railing: posts, handrail, twisted balusters and C-scrolls */
export function railing(k, pts, h = 0.85) {
  const top = pts.map(p => [p[0], p[1] + h, p[2]]);
  k.add('iron', tube(top, 0.022, pts.length * 10, 7));
  k.add(
    'iron',
    tube(
      pts.map(p => [p[0], p[1] + 0.12, p[2]]),
      0.013,
      pts.length * 8,
      5
    )
  );
  const c = new THREE.CatmullRomCurve3(
      pts.map(p => vec3(...p)),
      false,
      'centripetal'
    ),
    L = c.getLength(),
    n = max(3, round(L / 0.16));
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n),
      e = i === 0 || i === n;
    k.add('iron', new THREE.CylinderGeometry(e ? 0.026 : 0.009, e ? 0.03 : 0.009, h - (e ? 0 : 0.12), e ? 8 : 5), {
      m: placeAt(p.x, p.y + h / 2 + (e ? 0 : 0.06), p.z)
    });
    if (e) k.add('brass', new THREE.SphereGeometry(0.042, 12, 8), { m: placeAt(p.x, p.y + h + 0.03, p.z) });
  }
  for (let i = 0; i < n; i += 2) {
    const a = c.getPointAt(i / n),
      b = c.getPointAt(min(1, (i + 1) / n)),
      q = [];
    for (let j = 0; j <= 14; j++) {
      const t = j / 14,
        an = t * PI * 3,
        rr = 0.055 * (1 - t * 0.65),
        f = 0.5 + (cos(an) * rr) / 0.16;
      q.push([lerp(a.x, b.x, f), lerp(a.y, b.y, f) + h * 0.62 + sin(an) * rr, lerp(a.z, b.z, f)]);
    }
    k.add('iron', tube(q, 0.006, 22, 4));
  }
}

/* roofing */
/** plain 'Biberschwanz' (beaver-tail) clay tile & S-curved Dutch pantile; x across, y up-slope, z out */
const plainTilePart = () =>
  part('biber', k => {
    const w = 0.112,
      L = 0.38,
      t = 0.02,
      g = new Geo(),
      o = [
        [-w, L],
        [-w, 0.07]
      ];
    for (let i = 1; i < 6; i++) {
      const a = (PI * i) / 6;
      o.push([-cos(a) * w, 0.07 - sin(a) * 0.07]);
    }
    o.push([w, 0.07], [w, L]);
    const z = y => 0.046 - y * 0.1;
    for (let i = 1; i < o.length - 1; i++)
      g.flat(
        [o[0][0], o[0][1], z(o[0][1])],
        [o[i][0], o[i][1], z(o[i][1])],
        [o[i + 1][0], o[i + 1][1], z(o[i + 1][1])],
        [0, 0, 1]
      );
    for (let i = 0; i < o.length - 1; i++) {
      const a = o[i],
        b = o[i + 1],
        n = [-(b[1] - a[1]) * -1, (b[0] - a[0]) * -1, 0];
      g.quadFlat(
        [a[0], a[1], z(a[1])],
        [b[0], b[1], z(b[1])],
        [b[0], b[1], z(b[1]) - t],
        [a[0], a[1], z(a[1]) - t],
        [a[0] + b[0], min(a[1], b[1]) < 0.07 ? -1 : 0, 0]
      );
    }
    k.add('tile', g);
  });
const pantilePart = () =>
  part('pantile', k => {
    const w = 0.25,
      L = 0.42,
      n = 7,
      g = new Geo(),
      f = x => 0.035 * sin(x * TAU * 0.92 + 0.5) + 0.035,
      z = y => 0.04 - y * 0.1,
      P = i => {
        const x = i / n;
        return [(x - 0.5) * w * 1.1, f(x)];
      },
      N = i => {
        const x = i / n,
          d = (0.035 * TAU * 0.92 * cos(x * TAU * 0.92 + 0.5)) / (w * 1.1),
          l = hypot(d, 1);
        return [-d / l, 0.08, 1 / l];
      };
    for (let i = 0; i < n; i++) {
      const a = P(i),
        b = P(i + 1),
        na = N(i),
        nb = N(i + 1);
      g.quad(
        [a[0], 0, a[1] + z(0)],
        [b[0], 0, b[1] + z(0)],
        [b[0], L, b[1] + z(L)],
        [a[0], L, a[1] + z(L)],
        na,
        nb,
        nb,
        na
      );
      g.quadFlat(
        [a[0], 0, a[1] + z(0)],
        [b[0], 0, b[1] + z(0)],
        [b[0], 0, b[1] + z(0) - 0.024],
        [a[0], 0, a[1] + z(0) - 0.024],
        [0, -1, 0]
      );
    }
    k.add('tile', g);
  });

/** Lay a field of real tiles. A = low corner, Ud along ridge, Vd up-slope, N normal; mask(u,v)→bool */
export function tileField(k, A, Ud, L, Vd, H, N, o = {}) {
  const pan = o.kind === 'pan',
    w = pan ? 0.25 : 0.235,
    ex = pan ? 0.3 : 0.2,
    rows = ceil(H / ex),
    cols = floor(L / w),
    r = rng(o.seed || 3),
    P = pan ? pantilePart() : plainTilePart(),
    off = (L - cols * w) / 2;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols + (pan ? 0 : j & 1 ? 0 : 1); i++) {
      const u = off + (i + (pan ? 0.5 : j & 1 ? 0.5 : 0)) * w,
        v = j * ex - 0.05;
      if (u < 0.03 || u > L - 0.03 || (o.mask && !o.mask(u, v + ex * 0.6))) continue;
      const pos = A.clone()
          .addScaledVector(Ud, u + r(-0.004, 0.004))
          .addScaledVector(Vd, v + r(-0.008, 0.008))
          .addScaledVector(N, 0.012 + r(0.004)),
        q = new THREE.Matrix4().makeRotationFromEuler(
          new THREE.Euler(r(-0.02, 0.02), r(-0.025, 0.025), r(-0.018, 0.018))
        );
      const c = toLinearRgb(r.pick(o.colors)),
        b = r(0.78, 1.16);
      k.put(P, basis(Ud, Vd, N, pos).multiply(q), [c[0] * b, c[1] * b, c[2] * b]);
    }
}

/** thin board plate from a planar polygon */
function plate(k, mat, pts, th, o = {}) {
  const g = new Geo(),
    a = vec3(...pts[0]),
    n = vec3(...pts[1])
      .sub(a)
      .cross(vec3(...pts[2]).sub(a))
      .normalize();
  if (n.y < 0) n.negate();
  const N = n.toArray(),
    B = pts.map(p => [p[0] - N[0] * th, p[1] - N[1] * th, p[2] - N[2] * th]),
    c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length, s[2] + p[2] / pts.length], [0, 0, 0]);
  for (let i = 1; i < pts.length - 1; i++) {
    g.flat(pts[0], pts[i], pts[i + 1], N);
    g.flat(
      B[0],
      B[i],
      B[i + 1],
      N.map(v => -v)
    );
  }
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length;
    g.quadFlat(p, pts[j], B[j], B[i], [
      (p[0] + pts[j][0]) / 2 - c[0],
      (p[1] + pts[j][1]) / 2 - c[1],
      (p[2] + pts[j][2]) / 2 - c[2]
    ]);
  });
  k.add(mat, g, o);
}

/** frozen run-off along an eave from p0 to p1 */
export function icicles(k, p0, p1, o = {}) {
  const r = rng(o.seed || 8),
    L = hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]),
    n = round(L * (o.density || 7));
  for (let i = 0; i < n; i++) {
    const t = (i + r(0.1, 0.9)) / n,
      c = fbm3(t * L * 1.4, o.seed || 1, 2, 2);
    if (c < 0.36) continue;
    const len = (o.max || 0.55) * pow(r(), 1.6) * (c * 1.6) + 0.05,
      w = 0.018 + len * 0.075;
    k.put(
      iciclePart(i % 3),
      placeAt(
        lerp(p0[0], p1[0], t) + r(-0.02, 0.02),
        lerp(p0[1], p1[1], t) + r(0.02),
        lerp(p0[2], p1[2], t) + r(-0.02, 0.02),
        {
          ry: r(6),
          rx: r(-0.04, 0.04),
          s: [w * 2, len, w * 2]
        }
      )
    );
  }
}

/** one roof slope a→b (profile points) as quads, leaving dormer openings {z0,z1,y0,y1} free */
export function slopeQuads(a, b, za, zb, cuts) {
  const X = y => lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])),
    Q = [],
    lo = min(a[1], b[1]),
    hi = max(a[1], b[1]),
    q = (y0, y1, l0, r0, l1, r1) => {
      if (y1 - y0 > 0.01)
        Q.push([
          [X(y0), y0, l0],
          [X(y0), y0, r0],
          [X(y1), y1, r1],
          [X(y1), y1, l1]
        ]);
    };
  let L0 = za[0],
    L1 = zb[0];
  for (const c of cuts.filter(c => c.y0 < hi - 0.01 && c.y1 > lo + 0.01).sort((p, q) => p.z0 - q.z0)) {
    q(a[1], b[1], L0, c.z0, L1, c.z0);
    q(a[1], max(a[1], c.y0), c.z0, c.z1, c.z0, c.z1);
    q(min(b[1], c.y1), b[1], c.z0, c.z1, c.z0, c.z1);
    L0 = L1 = c.z1;
  }
  q(a[1], b[1], L0, za[1], L1, zb[1]);
  return Q;
}

/** Complete pitched roof along local Z from an eave→ridge→eave profile */
export function gableRoof(k, o) {
  const { profile: P, z0, z1 } = o,
    L = z1 - z0,
    n = P.length,
    ridge = P[(n - 1) / 2],
    hip = o.hip,
    top = ridge[1],
    inset = y => (hip ? hip.run * clamp((y - hip.y) / (top - hip.y)) : 0);
  for (let i = 0; i < n - 1; i++) {
    const left = i < (n - 1) / 2,
      lo = left ? P[i] : P[i + 1],
      hi = left ? P[i + 1] : P[i],
      len = hypot(hi[0] - lo[0], hi[1] - lo[1]),
      V = vec3((hi[0] - lo[0]) / len, (hi[1] - lo[1]) / len, 0),
      N = vec3(left ? -V.y : V.y, abs(V.x), 0),
      Ud = vec3(0, 0, left ? 1 : -1);
    // board decking is split at the hip line so half-hipped ends stay crisp
    const cut =
      hip && hi[1] > hip.y && lo[1] < hip.y
        ? [lo, [lerp(lo[0], hi[0], (hip.y - lo[1]) / (hi[1] - lo[1])), hip.y], hi]
        : [lo, hi];
    const cuts = (o.cuts || []).filter(c => c.s < 0 === left);
    for (let c = 0; c < cut.length - 1; c++)
      for (const q of slopeQuads(
        cut[c],
        cut[c + 1],
        [z0 + inset(cut[c][1]), z1 - inset(cut[c][1])],
        [z0 + inset(cut[c + 1][1]), z1 - inset(cut[c + 1][1])],
        cuts
      ))
        plate(k, 'board', q, o.th || 0.12, { color: '#8a7464' });
    tileField(
      k,
      vec3(lo[0], lo[1], left ? z0 : z1),
      Ud,
      L,
      V,
      len + (i === (n - 1) / 2 - 1 || i === (n - 1) / 2 ? 0.02 : 0.06),
      N,
      {
        kind: o.kind,
        colors: o.colors,
        seed: (o.seed || 1) * 7 + i,
        mask:
          hip || cuts.length
            ? (u, v) => {
                const y = lo[1] + V.y * v,
                  q = inset(y),
                  z = left ? z0 + u : z1 - u;
                return (
                  (!hip || (u > q && u < L - q)) &&
                  !cuts.some(c => z > c.z0 - 0.12 && z < c.z1 + 0.12 && y > c.y0 - 0.2 && y < c.y1 + 0.1)
                );
              }
            : null
      }
    );
  }
  if (hip)
    for (const s of [0, 1]) {
      const z = s ? z1 : z0,
        zi = s ? z1 - hip.run : z0 + hip.run,
        xa = (() => {
          for (let i = 0; i < (n - 1) / 2; i++)
            if (P[i + 1][1] >= hip.y) return lerp(P[i][0], P[i + 1][0], (hip.y - P[i][1]) / (P[i + 1][1] - P[i][1]));
        })(),
        ov = 0.22,
        dy = top - hip.y,
        sl = hypot(dy, hip.run),
        V = vec3(0, dy / sl, (zi - z) / sl),
        N = vec3(0, hip.run / sl, ((s ? 1 : -1) * dy) / sl),
        A = vec3(s ? xa : -xa, hip.y, z).addScaledVector(V, -ov),
        w = -2 * xa;
      plate(
        k,
        'board',
        [
          [xa, hip.y, z],
          [-xa, hip.y, z],
          [ridge[0], top, zi]
        ],
        0.1,
        { color: '#8a7464' }
      );
      tileField(k, A, vec3(s ? 1 : -1, 0, 0), w, V, sl + ov, N, {
        kind: o.kind,
        colors: o.colors,
        seed: 91 + s,
        mask: (u, v) => {
          const t = (clamp((v - ov) / sl) * w) / 2;
          return u > t && u < w - t;
        }
      });
      if (o.snow !== false)
        k.add(
          'snow',
          quadSnow(
            [s ? xa : -xa, hip.y - 0.08, z + (s ? 0.06 : -0.06)],
            [s ? -xa : xa, hip.y - 0.08, z + (s ? 0.06 : -0.06)],
            [ridge[0], top + 0.04, zi],
            [ridge[0], top + 0.04, zi],
            { T: (o.T || 0.24) * 0.9, seed: 31 + s, retreat: 0.12 }
          )
        );
      icicles(k, [xa, hip.y - 0.18, z + (s ? 0.14 : -0.14)], [-xa, hip.y - 0.18, z + (s ? 0.14 : -0.14)], {
        seed: 60 + s,
        max: 0.4
      });
    }
  const rt = part('ridgeTile', q => {
    const g = new Geo(),
      m = 8;
    for (let i = 0; i < m; i++) {
      const a = -PI * 0.55 + (PI * 1.1 * i) / m,
        b = -PI * 0.55 + (PI * 1.1 * (i + 1)) / m,
        r0 = 0.125,
        r1 = 0.105,
        A = (t, r, z) => [sin(t) * r, cos(t) * r, z];
      g.quad(A(a, r0, 0), A(b, r0, 0), A(b, r1, 0.36), A(a, r1, 0.36), A(a, 1, 0), A(b, 1, 0), A(b, 1, 0), A(a, 1, 0));
      g.quadFlat(A(a, r0, 0), A(b, r0, 0), A(b, r0 - 0.02, 0), A(a, r0 - 0.02, 0), [0, 0, -1]);
    }
    q.add('tile', g);
  });
  const rr = rng(o.seed || 2);
  for (let z = z0 + (hip ? hip.run : 0); z < z1 - (hip ? hip.run : 0) - 0.1; z += 0.31) {
    const c = toLinearRgb(rr.pick(o.colors)),
      b = rr(0.8, 1.1);
    k.put(
      rt,
      placeAt(ridge[0], ridge[1] - 0.02, z),
      c.map(v => v * b)
    );
  }
  if (o.verge)
    for (const s of [0, 1]) {
      const bd = P.filter(p => !hip || p[1] <= hip.y + 0.01).slice();
      const run = half =>
        k.add(
          o.vergeMat || 'timber',
          sweep(
            rectProfile(0.24, 0, 0.055, 0.012),
            half.map(p => [p[0], p[1] - 0.1])
          ),
          { m: s ? placeAt(0, 0, z1 - 0.03) : placeAt(0, 0, z0 + 0.03, { ry: PI }), color: o.vergeColor }
        );
      const cut = half => {
        if (!hip) return half;
        const out = [];
        for (let i = 0; i < half.length; i++) {
          if (half[i][1] <= hip.y) out.push(half[i]);
          else {
            const a = half[i - 1],
              b = half[i],
              t = (hip.y - a[1]) / (b[1] - a[1]);
            out.push([lerp(a[0], b[0], t), hip.y]);
            break;
          }
        }
        return out;
      };
      const m = (n - 1) / 2;
      if (hip) {
        run(cut(P.slice(0, m + 1)));
        run(
          cut(
            P.slice(m)
              .reverse()
              .map(p => [p[0], p[1]])
          ).reverse()
        );
      } else run(P);
    }
  // rafter tails under the eaves
  if (o.tails !== false) {
    const tl = part('rafterTail', q =>
      q.add(
        'timber',
        extrude(
          [
            [0, 0],
            [0, 0.14],
            [0.5, 0.14],
            [0.5, 0.05],
            [0.44, 0.0]
          ],
          [],
          0.1,
          0.01
        ),
        {
          m: placeAt(0, 0, -0.05),
          uv: 'keep',
          color: [0.95, 0.95, 0.95]
        }
      )
    );
    for (const [p, q, s] of [
      [P[0], P[1], -1],
      [P[n - 1], P[n - 2], 1]
    ]) {
      const a = atan2(q[1] - p[1], abs(q[0] - p[0]));
      for (let z = z0 + 0.25; z < z1 - 0.15; z += 0.62)
        k.put(
          tl,
          placeAt(p[0] - s * 0.44 * cos(a), p[1] + 0.44 * sin(a) - 0.24, z, { ry: s > 0 ? 0 : PI }).multiply(
            placeAt(0, 0, 0, { rz: -a })
          )
        );
    }
  }
  if (o.snow !== false) {
    k.add(
      'snow',
      gableSnow(
        P.map(p => [p[0], p[1] + 0.05]),
        z0,
        z1,
        {
          T: o.T || 0.26,
          seed: o.seed || 1,
          inset: hip ? inset : null,
          retreat: o.retreat,
          zRetreat: o.zRetreat,
          over: o.over
        }
      )
    );
    for (const [p, s] of [
      [P[0], 0],
      [P[n - 1], 1]
    ])
      icicles(k, [p[0], p[1] - 0.04, z0 + 0.1], [p[0], p[1] - 0.04, z1 - 0.1], {
        seed: (o.seed || 1) * 3 + s,
        max: o.ice || 0.6
      });
  }
}

/** Gabled dormer. Local frame: +z faces out, origin bottom-centre of its front wall; tanS = main roof slope */
export function dormer(k, o) {
  const { w = 1.5, h = 1.35, rise = 0.85, tanS } = o,
    ov = 0.16,
    zo = 0.26,
    yE = h - 0.02,
    back = y => -(y / tanS) - 0.25,
    hw = w / 2 + ov,
    yr = h + rise,
    ye = yE - (ov * rise) / (w / 2);
  const win = { x: 0, y: 0.34, w: w - 0.46, h: h - 0.42, ...o.win };
  wallWithOpenings(
    k,
    [
      [-w / 2, -0.3],
      [-w / 2, h],
      [0, yr - 0.04],
      [w / 2, h],
      [w / 2, -0.3]
    ],
    [opening(win)],
    0.16,
    o.mat || 'plaster',
    { color: o.color }
  );
  if (o.timber !== false) {
    for (const s of [-1, 1]) {
      timberBeam(
        k,
        [
          [s * (w / 2 - 0.08), -0.2],
          [s * (w / 2 - 0.08), h]
        ],
        0.16,
        0.05
      );
      timberBeam(
        k,
        [
          [s * (w / 2), h + 0.02],
          [0, yr - 0.1]
        ],
        0.13,
        0.046
      );
    }
    timberBeam(
      k,
      [
        [-w / 2, h],
        [w / 2, h]
      ],
      0.14,
      0.056
    );
    timberBeam(
      k,
      [
        [0, h + 0.06],
        [0, yr - 0.12]
      ],
      0.11,
      0.04
    );
    timberBeam(
      k,
      [
        [-w / 2, 0.22],
        [w / 2, 0.22]
      ],
      0.13,
      0.05
    );
  }
  k.at(placeAt(win.x, win.y, 0), () =>
    casement(k, { sill: 'board', color: o.frame, leaves: 2, rows: 2, ...win, z: -0.08 })
  );
  for (const s of [-1, 1]) {
    k.add(
      o.mat || 'plaster',
      new Geo().quadFlat(
        [(s * w) / 2, -0.3, 0],
        [(s * w) / 2, h + 0.06, 0],
        [(s * w) / 2, h + 0.06, back(h + 0.06)],
        [(s * w) / 2, -0.3, 0],
        [s, 0, 0]
      ),
      { color: o.color }
    );
    k.add(
      'inner',
      new Geo().flat(
        [s * (w / 2 - 0.05), -0.3, 0],
        [s * (w / 2 - 0.05), h, 0],
        [s * (w / 2 - 0.05), h, back(h)],
        [-s, 0, 0]
      )
    );
    if (o.timber !== false)
      k.at(placeAt((s * w) / 2, 0, 0, { ry: (s * PI) / 2 }), () => {
        timberBeam(
          k,
          s > 0
            ? [
                [0.08, 0],
                [0.08, h]
              ]
            : [
                [-0.08, 0],
                [-0.08, h]
              ],
          0.15,
          0.035
        );
        timberBeam(
          k,
          s > 0
            ? [
                [0, h],
                [-back(h), h]
              ]
            : [
                [0, h],
                [back(h), h]
              ],
          0.13,
          0.035
        );
      });
    const A = [s * hw, ye, zo],
      B = [s * hw, ye, back(ye)],
      C = [0, yr, back(yr)],
      D = [0, yr, zo];
    plate(k, 'board', [A, B, C, D], 0.07, { color: '#8a7464' });
    const sl = hypot(hw, yr - ye),
      V = vec3((-s * hw) / sl, (yr - ye) / sl, 0),
      N = vec3((s * (yr - ye)) / sl, hw / sl, 0),
      L0 = zo - back(yr),
      U = vec3(0, 0, s > 0 ? -1 : 1),
      st = s > 0 ? vec3(...A) : vec3(s * hw, ye, back(yr));
    tileField(k, st, U, L0, V, sl, N, {
      kind: o.kind,
      colors: o.colors,
      seed: 17 + s,
      mask: (u, v) => {
        const z = s > 0 ? zo - u : back(yr) + u;
        return z > back(ye + V.y * v) - 0.05;
      }
    });
    k.add(
      'snow',
      s > 0
        ? quadSnow([A[0], A[1] + 0.05, A[2]], [B[0], B[1] + 0.05, B[2]], [0, yr + 0.05, C[2]], [0, yr + 0.05, zo], {
            T: 0.2,
            r: 0.14,
            join: { top: [0, 1, 0], right: [s * 0.5, 1, 0] },
            seed: o.seed || 5,
            retreat: 0.1
          })
        : quadSnow([B[0], B[1] + 0.05, B[2]], [A[0], A[1] + 0.05, A[2]], [0, yr + 0.05, zo], [0, yr + 0.05, C[2]], {
            T: 0.2,
            r: 0.14,
            join: { top: [0, 1, 0], left: [s * 0.5, 1, 0] },
            seed: o.seed || 5,
            retreat: 0.1
          })
    );
    icicles(k, [A[0], A[1] - 0.06, zo - 0.05], [A[0], A[1] - 0.06, back(ye) * 0.7], {
      max: 0.28,
      seed: 12 + s,
      density: 6
    });
  }
  k.add(
    'timber',
    sweep(rectProfile(0.15, 0, 0.04, 0.01), [
      [-hw, ye - 0.04],
      [0, yr - 0.04],
      [hw, ye - 0.04]
    ]),
    {
      m: placeAt(0, 0, zo - 0.03),
      color: o.vergeColor
    }
  );
  k.add(
    'inner',
    new Geo().quadFlat(
      [-w / 2, h - 0.05, -0.15],
      [w / 2, h - 0.05, -0.15],
      [w / 2, h - 0.05, back(h) - 0.1],
      [-w / 2, h - 0.05, back(h) - 0.1],
      [0, -1, 0]
    )
  ); // flat ceiling over the window recess, seen from the attic
}

/** opening a dormer needs in the main slope. s = side of the profile, z = centre, y = its sill height */
export const dormerCut = (s, z, y, w, h) => ({
  s,
  z0: z - w / 2 + 0.06,
  z1: z + w / 2 - 0.06,
  y0: y + 0.04,
  y1: y + h - 0.06
});

/** Brick stack with corbelled head, cap slab, clay pots and snow. Returns the pot-mouth position. */
export function chimney(k, x, y, z, o = {}) {
  const { w = 0.72, d = 0.6, h = 2.2, mat = 'brick', pots = 2 } = o,
    top = y + h;
  k.at(placeAt(x, y, z), () => {
    k.add(mat, chamferBox(w, h, d, 0.008), { m: placeAt(0, h / 2, 0), dv: 0.019 });
    const c = 0.077;
    for (let i = 0; i < 3; i++)
      k.add(mat, chamferBox(w + 0.05 * (i + 1), c, d + 0.05 * (i + 1), 0.006), { m: placeAt(0, h - c * (4.5 - i), 0) });
    k.add(mat, chamferBox(w + 0.1, c * 2, d + 0.1, 0.006), { m: placeAt(0, h - c * 0.9, 0) });
    k.add(mat, chamferBox(w + 0.06, c, d + 0.06, 0.006), { m: placeAt(0, h * 0.55, 0) });
    k.add('trim', chamferBox(w + 0.22, 0.09, d + 0.22, 0.025), { m: placeAt(0, h + 0.04, 0) });
    k.add('snow', pillow(w + 0.2, d + 0.2, 0.2), { m: placeAt(0, h + 0.085, 0) });
    for (let i = 0; i < pots; i++) {
      const px = ((i - (pots - 1) / 2) * w) / max(pots, 1.6);
      k.add(
        'clayBrick',
        lathe(
          [
            [0.0, 0.0],
            [0.14, 0],
            [0.135, 0.04],
            [0.11, 0.07],
            [0.1, 0.34],
            [0.125, 0.37],
            [0.13, 0.42],
            [0.095, 0.42],
            [0.085, 0.3],
            [0.085, 0.1]
          ],
          14
        ),
        {
          m: placeAt(px, h + 0.085, 0),
          color: '#b3613f'
        }
      );
    }
    k.add('lead', frustum(4, d * 0.72, d * 0.52, 0.1), { m: placeAt(0, o.flash || 0, 0, { s: [w / d, 1, 1] }) });
  });
  return [x, top + 0.52, z];
}

/** Curved row of voussoirs over an opening; alternate stones when `stone` is set */
export function brickArch(k, w, y, rise, o = {}) {
  const h = o.h || 0.24,
    R = ((w * w) / 4 + rise * rise) / (2 * rise),
    a0 = Math.asin(min(1, w / 2 / R)),
    cy = y + rise - R,
    n = (o.n || max(9, round((2 * a0 * R) / 0.085))) | 1;
  for (let i = 0; i < n; i++) {
    const a = -a0 + (2 * a0 * (i + 0.5)) / n,
      key = i === (n - 1) / 2,
      st = o.stone && (key || i === 0 || i === n - 1 || i === round((n - 1) * 0.25) || i === round((n - 1) * 0.75)),
      hh = h + (key && o.stone ? 0.06 : 0),
      tw = (2 * a0 * R) / n;
    const g = chamferBox(tw * (st ? 1.25 : 0.9) + 0.006, hh, 0.12, 0.007),
      v = hash2(i * 3 + 1, round(w * 100));
    k.add(st ? 'trim' : 'clayBrick', g, {
      m: placeAt(sin(a) * (R + hh / 2), cy + cos(a) * (R + hh / 2), o.z === undefined ? -0.018 : o.z, { rz: -a }),
      color: st ? undefined : toLinearRgb(o.color || '#9a4a33').map(c => c * (0.75 + v * 0.5))
    });
  }
}

/** dressed sandstone blocks toothed into the brick beside an opening */
export function quoins(k, w, h, o = {}) {
  const n = o.n || 3;
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++)
      k.add('trim', chamferBox(i & 1 ? 0.24 : 0.32, 0.23, 0.08, 0.014), {
        m: placeAt(s * (w / 2 + (i & 1 ? 0.12 : 0.16)), 0.12 + (i * (h - 0.24)) / max(n - 1, 1), -0.012)
      });
}

/** horizontal stone band with a weathered top */
export const stringCourse = (k, w, y, o = {}) =>
  k.add(o.mat || 'trim', chamferBox(w, o.h || 0.16, 0.1, 0.016), {
    m: placeAt(0, y, -0.02 + (o.out || 0)),
    color: o.color
  });

/** base course of dressed blocks: n courses of irregular stones, proud of the brick */
export function plinth(k, w, h, n = 3, o = {}) {
  const r = rng(floor(w * 91) + n),
    c0 = toLinearRgb(o.color || '#c9c4b8');
  for (let j = 0; j < n; j++) {
    let x = -w / 2;
    const ch = h / n;
    while (x < w / 2 - 0.02) {
      let bw = min(r(0.5, 0.95), w / 2 - x);
      if (w / 2 - x - bw < 0.3) bw = w / 2 - x;
      const v = r(0.74, 1.08);
      k.add('trim', chamferBox(bw - 0.012, ch - 0.012, 0.14, 0.022), {
        m: placeAt(x + bw / 2, (j + 0.5) * ch, 0.0 + r(0.012)),
        color: [c0[0] * v, c0[1] * v * 0.99, c0[2] * v * 0.96],
        du: r(3),
        dv: r(3)
      });
      x += bw;
    }
  }
  k.add('trim', chamferBox(w + 0.04, 0.1, 0.2, 0.03), { m: placeAt(0, h + 0.03, 0.0), color: o.color || '#d6d0c2' });
}

/** wind-drifted snow banked against a wall */
export function drift(k, w, d = 0.8, h = 0.34, seed = 1) {
  const us = edgeSpacing(w, 0.5, 0.3),
    G = [];
  for (let j = 0; j <= 9; j++) {
    const v = j / 9;
    G.push(
      us.map(u => {
        const x = u - w / 2,
          n = fbm3(x * 0.7 + seed * 5, seed, 1, 3),
          reach = d * (0.55 + 0.9 * n) * (0.4 + 0.6 * snowLip(min(u, w - u), 0.6));
        return {
          p: [x, -0.02, v * reach - 0.05],
          d: [
            0,
            (h * (0.35 + 1.2 * n) * pow(1 - v, 1.7) + 0.05 * snowLip(1 - v, 0.2)) * snowLip(min(u, w - u) + 0.02, 0.5),
            0
          ],
          h: [0, 1, 0.2]
        };
      })
    );
  }
  k.add('snow', snowGrid(G));
}

/** Wraps the kits of one building into a Group with the shared userData interface. See MANIFEST.md for the interface. */
export function assemble(
  name,
  title,
  {
    W,
    R,
    RI,
    I,
    D,
    nav,
    pivot,
    axis,
    doorAt,
    swing = 1.5,
    smoke,
    anchors = {},
    foot,
    height,
    levels,
    names,
    cuts,
    bounds,
    entrances,
    lights
  }
) {
  const G = new THREE.Group();
  G.name = name;
  const shell = bandKit(W, cuts, 'shell'),
    rooms = I.map((k, i) => k.toGroup('rooms' + i)),
    roof = R.toGroup('roofGroup'),
    door = D.toGroup('doorLeaf');
  roof.add(...RI.toGroup('rafters').children);
  roof.position.set(...pivot);
  door.position.set(...doorAt);
  const A = {},
    anchor = (n, p, parent = G, off = [0, 0, 0]) => {
      const a = new THREE.Object3D();
      a.name = 'anchor:' + n;
      a.position.set(p[0] - off[0], p[1] - off[1], p[2] - off[2]);
      parent.add(a);
      return a;
    };
  A.smoke = smoke.map((p, i) => anchor('smoke' + i, p, roof, pivot));
  A.entrance = anchor('entrance', anchors.entrance);
  A.interior = anchor('interior', anchors.interior);
  if (anchors.hoist) A.hoist = anchor('hoist', anchors.hoist);
  const lamp = new THREE.PointLight(0xffb066, 0, 13, 1.4);
  lamp.name = 'interiorLight';
  G.add(lamp);
  const lan = new THREE.PointLight(0xffa550, 0, 16, 1.5);
  lan.position.set(doorAt[0] + 0.7, 3.1, doorAt[2] + 2.1);
  lan.name = 'lanternLight';
  G.add(lan); // optional: drop it in the town if the light budget is tight
  const st = { roof: 0, door: 0 };
  G.userData = {
    type: 'house',
    title,
    footprint: foot,
    height,
    forward: '+Z',
    anchors: A,
    interiorLight: lamp,
    lanternLight: lan,
    lightAnchors: lights,
    /** t 0 → closed, 1 → open. Lifts clear of the walls, then hinges back along the eave. */
    setRoofOpen(t) {
      st.roof = t = clamp(t);
      const lift = smooth(0, 0.35, t),
        sw = smooth(0.2, 1, t);
      roof.position.set(pivot[0], pivot[1] + lift * 0.5, pivot[2]);
      roof.rotation.set(0, 0, 0);
      roof.rotation[axis[0]] = axis[1] * sw * 1.15;
      roof.userData.open = t;
    },
    /** front door leaf: 0 closed, 1 fully open (swings inwards) */
    setDoorOpen(t) {
      st.door = t = clamp(t);
      door.rotation.y = t * swing;
    },
    /** lamp brightness follows the player: call with 1 indoors, 0 outdoors */
    setInteriorLight(v) {
      lamp.intensity = v * (lamp.userData.i || 16);
    },
    state: st
  };
  const { interiorGroup, floorGroups } = attachNav(G, {
    shell,
    rooms,
    roofGroup: roof,
    levels,
    names,
    nav,
    bounds,
    entrances
  });
  G.add(door);
  G.userData.parts = { floorGroups, roofGroup: roof, interior: interiorGroup, door };
  G.userData.setActiveFloor(-1);
  return finishUserData(G);
}
