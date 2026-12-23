import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import {
  Geo,
  Kit,
  PARTS,
  TAU,
  archPts,
  archRise,
  chamferBox,
  circlePts,
  clamp,
  extrude,
  foilPts,
  frustum,
  gableSnow,
  lathe,
  lerp,
  part,
  pillow,
  placeAt,
  quadSnow,
  rectPts,
  shift,
  sweep,
  taperedHorn,
  tube,
  vec3
} from '../core/geometry.js';
const { PI, sin, cos, tan, sqrt, min, max, round, atan2, hypot, acos } = Math;

/* ---------- Cathedral exterior ---------- */
const CARVED = 'carved';

/* ornament */
const crocketPart = () =>
  part('crocket', k => {
    k.add(
      CARVED,
      taperedHorn(
        [
          [0, -0.05, 0],
          [0.3, 0.14, 0],
          [0.47, 0.58, 0],
          [0.2, 0.76, 0]
        ],
        [0.17, 0.13, 0.16, 0.05],
        4
      )
    );
  });

/** crockets climbing from a to b (3-D points); `out` = direction they curl towards */
function crocketsAlong(k, a, b, out, step, size, inset = 0.4) {
  const A = vec3(...a),
    B = vec3(...b),
    L = A.distanceTo(B),
    T = B.clone().sub(A).normalize(),
    X = vec3(...out);
  step /= ornamentDetail;
  X.addScaledVector(T, -X.dot(T)).normalize();
  const Z = X.clone().cross(T),
    n = max(1, round((L - inset) / step));
  for (let i = 0; i < n; i++) {
    const p = A.clone().addScaledVector(T, inset + i * step);
    if (inset + i * step > L - step * 0.35) break;
    const s = size * (1 - (0.15 * i) / n);
    k.put(
      crocketPart(),
      new THREE.Matrix4()
        .makeBasis(X.clone().multiplyScalar(s), T.clone().multiplyScalar(s), Z.clone().multiplyScalar(s))
        .setPosition(p)
    );
  }
}

/** Kreuzblume: cross-flower finial, unit height */
const finialPart = () =>
  part('finial', k => {
    k.add(CARVED, frustum(6, 0.09, 0.05, 0.34));
    k.add(
      CARVED,
      lathe(
        [
          [0.05, 0.3],
          [0.12, 0.34],
          [0.045, 0.42],
          [0.09, 0.66],
          [0.07, 0.86],
          [0.0, 1]
        ],
        6
      )
    );
    for (const [y, s, n] of [
      [0.36, 0.42, 4],
      [0.64, 0.28, 4]
    ])
      for (let i = 0; i < n; i++)
        k.add(
          CARVED,
          taperedHorn(
            [
              [0, 0, 0],
              [0.35, 0.16, 0],
              [0.62, 0.55, 0],
              [0.5, 0.85, 0]
            ],
            [0.16, 0.14, 0.2, 0.06],
            3
          ),
          {
            m: placeAt(0, y, 0, { ry: (i * TAU) / n + PI / 4, s })
          }
        );
  });

/** Fiale: panelled shaft, four gablets, crocketed needle. 1 m wide, 6 m tall, origin at base */
const pinnaclePart = () =>
  part('pinnacle', k => {
    k.add(CARVED, chamferBox(1.02, 0.16, 1.02, 0.05), { m: placeAt(0, 0.08, 0) });
    k.add(CARVED, chamferBox(0.72, 2.1, 0.72, 0.04), { m: placeAt(0, 1.1, 0) });
    for (let i = 0; i < 4; i++)
      k.at(placeAt(0, 0, 0, { ry: (i * PI) / 2 }), () => {
        k.add(
          CARVED,
          sweep(
            [
              [0.09, 0],
              [0.09, 0.12],
              [0, 0.12],
              [-0.02, 0]
            ],
            archPts(0.42, 1.45, 1, 4, 0.3)
          ),
          {
            m: placeAt(0, 0, 0.36)
          }
        );
        k.add(CARVED, chamferBox(0.13, 2.1, 0.13, 0.03), { m: placeAt(0.4, 1.1, 0.4) });
        k.add(
          CARVED,
          sweep(
            [
              [0.1, -0.12],
              [0.1, 0.14],
              [0, 0.14],
              [0, -0.12]
            ],
            [
              [-0.48, 2.0],
              [0, 2.95],
              [0.48, 2.0]
            ]
          ),
          {
            m: placeAt(0, 0, 0.4)
          }
        );
        k.add(
          CARVED,
          extrude(
            [
              [-0.46, 2.0],
              [0, 2.9],
              [0.46, 2.0]
            ],
            [],
            0.1
          ),
          { m: placeAt(0, 0, 0.34) }
        );
        k.add(
          CARVED,
          taperedHorn(
            [
              [0, 2.9, 0],
              [0, 3.12, 0.05],
              [0, 3.3, 0]
            ],
            [0.05, 0.1, 0.02],
            4
          ),
          {
            m: placeAt(0, 0, 0.46)
          }
        );
        for (const s of [-1, 1])
          k.add(
            CARVED,
            taperedHorn(
              [
                [s * 0.3, 2.45, 0],
                [s * 0.44, 2.6, 0.0],
                [s * 0.36, 2.72, 0]
              ],
              [0.05, 0.07, 0.03],
              4
            ),
            {
              m: placeAt(0, 0, 0.46)
            }
          );
      });
    k.add(CARVED, frustum(4, 0.36, 0.045, 3.2, { top: false }), { m: placeAt(0, 2.15, 0) });
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + PI / 4,
        q = 0.36 * SQRT2;
      crocketsAlong(
        k,
        [sin(a) * q, 2.5, cos(a) * q],
        [sin(a) * 0.06, 5.3, cos(a) * 0.06],
        [sin(a), 0, cos(a)],
        0.44,
        0.27,
        0.5
      );
    }
    k.put(finialPart(), placeAt(0, 5.2, 0, { s: 0.85 }));
  });

/** level of detail: 1 = hero, <1 = thinner ornament for phones or distant placement */
let ornamentDetail = 1;
const SQRT2 = Math.SQRT2;

/** Wimperg: steep openwork gable that rises from the springing line and encloses the window arch.
   aw = clear arch width it straddles, w = base width, h = height, kf = arch radius factor */
const wimpergPart = (w, h, aw, kf = 1, rich = true) =>
  part(`wimperg${w.toFixed(2)}-${h.toFixed(2)}-${aw.toFixed(2)}`, k => {
    for (let g = 0; g < 30; g++) {
      let ok = true;
      for (let y = 0; y < archRise(aw, kf); y += aw * 0.04)
        if ((w / 2) * (1 - y / h) < sqrt(max(0, (kf * aw) ** 2 - y * y)) - kf * aw + aw / 2 + aw * 0.022) ok = false;
      if (ok) break;
      w *= 1.01;
      h *= 1.004;
    } // the arch must never break through the rake
    const t = w * 0.03 + 0.035,
      L = hypot(w / 2, h),
      rise = archRise(aw, kf),
      sn = w / 2 / L,
      arch = archPts(aw, 0, kf, 9),
      cy = (rise + h * sn) / (1 + sn),
      R = cy - rise,
      holes = [];
    holes.push(foilPts(0, cy, R * 0.82, rich ? 5 : 3, 0, 5, 0.5));
    let y2 = cy + R,
      r2 = (R * (1 - sn)) / (1 + sn);
    for (let q = 0; q < 3 && r2 > 0.06; q++) {
      holes.push(foilPts(0, y2 + r2, r2 * 0.7, 3, 0, 4));
      y2 += r2 * 2;
      r2 *= (1 - sn) / (1 + sn);
    }
    const ah = y => sqrt(max(0, (kf * aw) ** 2 - y * y)) - kf * aw + aw / 2;
    for (const f of [0.9, 0.64]) {
      const y = rise * f,
        x0 = ah(y),
        x1 = (w / 2) * (1 - y / h);
      let x = x0,
        r = 0;
      for (let q = 1; q < 12; q++) {
        const X = lerp(x0, x1, q / 12),
          m = min(((x1 - X) * h) / L, hypot(X + kf * aw - aw / 2, y) - kf * aw);
        if (m > r) {
          r = m;
          x = X;
        }
      }
      r = min(r * 0.78, x * 0.8);
      if (r > 0.04) for (const s of [-1, 1]) holes.push(foilPts(s * x, y, r, 3, s * 0.3, 3));
    }
    k.add(CARVED, extrude([[-w / 2, 0], [0, h], [w / 2, 0], ...arch.reverse()], holes, 0.13), {
      m: placeAt(0, 0, -0.06)
    });
    k.add(
      CARVED,
      sweep(
        [
          [t, -0.1],
          [t, 0.2],
          [t * 0.3, 0.25],
          [0, 0.12],
          [-t * 0.7, 0.12],
          [-t * 0.9, 0.0]
        ],
        [
          [-w / 2, 0],
          [0, h],
          [w / 2, 0]
        ],
        { miter: 4 }
      )
    );
    k.add(
      CARVED,
      sweep(
        [
          [0.06, 0],
          [0.06, 0.09],
          [-0.0, 0.13],
          [-0.05, 0.05],
          [-0.05, 0]
        ],
        circlePts(0, cy, R * 0.93, 20),
        {
          closed: true
        }
      ),
      { m: placeAt(0, 0, 0.05) }
    );
    const cs = clamp(w * 0.12, 0.18, 0.5),
      o = t / cos(atan2(h, w / 2));
    for (const s of [-1, 1])
      crocketsAlong(k, [s * (w / 2 + t), 0, 0.08], [0, h + o, 0.08], [s, 0.25, 0], cs * 1.7, cs, cs);
    k.put(finialPart(), placeAt(0, h + t * 0.6, 0.06, { s: clamp(w * 0.38, 0.5, 1.6) }));
  });

/** solid gablet with a sunk trefoil, for buttress set-offs */
const gabletPart = (w, h) =>
  part(`gablet${w.toFixed(2)}`, k => {
    const t = w * 0.05 + 0.03,
      r = (w * h) / (w + 2 * hypot(w / 2, h));
    k.add(
      CARVED,
      extrude(
        [
          [-w / 2, 0],
          [0, h],
          [w / 2, 0]
        ],
        [foilPts(0, r * 1.05, r * 0.78, 3, 0, 4)],
        0.12
      ),
      {
        m: placeAt(0, 0, 0.02)
      }
    );
    k.add('carvedDry', new Geo().flat([-w / 2, 0, 0.03], [0, h, 0.03], [w / 2, 0, 0.03], [0, 0, 1]), {
      color: '#6d6d70'
    });
    k.add(
      CARVED,
      sweep(
        [
          [t, -0.3],
          [t, 0.2],
          [0, 0.2],
          [-t * 0.5, 0.1]
        ],
        [
          [-w / 2, 0],
          [0, h],
          [w / 2, 0]
        ],
        { miter: 4 }
      )
    );
    for (const s of [-1, 1])
      crocketsAlong(k, [s * (w / 2 + t), 0, 0.08], [0, h + t * 2, 0.08], [s, 0.25, 0], 0.36, 0.2, 0.3);
    k.put(finialPart(), placeAt(0, h + t, 0.06, { s: w * 0.6 }));
  });

/** set a Wimperg over a gothicWindow described by {w,h,kf} whose sill is at y */
const gabletOver = (k, x, y, win, o = {}) => {
  const j = clamp(win.w * 0.09, 0.12, 0.3),
    aw = win.w + j * 2,
    kf = win.kf || 1,
    w = o.w || aw * 1.16;
  k.put(wimpergPart(w, (o.f || 1.72) * aw, aw, kf), placeAt(x, y + win.h - archRise(win.w, kf), o.z || 0.16));
};

/** blind-tracery panel of n lancets, projecting .07 from a wall */
export const blindArcadePart = (w, h, n) =>
  part(`blind${w.toFixed(2)}-${h.toFixed(2)}-${n}`, k => {
    const c = w / n,
      holes = [];
    for (let i = 0; i < n; i++)
      holes.push(shift(archPts(c * 0.68, h - c * 0.95, 1, 4, c * 0.18), -w / 2 + (i + 0.5) * c, 0));
    k.add(CARVED, extrude(rectPts(0, 0, w, h), holes, 0.08));
    for (let i = 0; i < n; i++)
      k.add(
        CARVED,
        sweep(
          [
            [0.03, 0],
            [0.03, 0.045],
            [-0.02, 0.045],
            [-0.02, 0]
          ],
          archPts(c * 0.72, h - c * 0.95, 1, 4, c * 0.18)
        ),
        { m: placeAt(-w / 2 + (i + 0.5) * c, 0, 0.075) }
      );
  });

/** pierced quatrefoil parapet, one bay ≈ .9 m, .85 m high */
export const parapetPart = () =>
  part('parapet', k => {
    const w = 0.9,
      q = [];
    for (const x of [-0.225, 0.225]) q.push(foilPts(x, 0.42, 0.19, 4, 0, 3));
    k.add(CARVED, extrude(rectPts(0, 0.1, w, 0.62), q, 0.12), { m: placeAt(0, 0, -0.06) });
    k.add(CARVED, new THREE.BoxGeometry(w, 0.12, 0.26), { m: placeAt(0, 0.06, 0) });
    k.add(CARVED, chamferBox(w, 0.12, 0.28, 0.04), { m: placeAt(0, 0.77, 0) });
    k.add(CARVED, chamferBox(0.1, 0.9, 0.2, 0.03), { m: placeAt(-w / 2, 0.45, 0) });
  });

export function parapetRun(k, a, b, y) {
  const A = vec3(a[0], y, a[1]),
    B = vec3(b[0], y, b[1]),
    L = A.distanceTo(B),
    n = max(1, round(L / 0.9)),
    s = L / n / 0.9,
    ry = atan2(-(b[1] - a[1]), b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const p = A.clone().lerp(B, (i + 0.5) / n);
    k.put(parapetPart(), placeAt(p.x, p.y, p.z, { ry, s: [s, 1, 1] }));
  }
}

/** string course / cornice with weathered top, along x at z=0 */
export const corniceCourse = (k, w, y, s = 1, o = {}) =>
  k.add(
    CARVED,
    sweep(
      [
        [0.14 * s, -0.1],
        [0.14 * s, 0.05 * s],
        [0.06 * s, 0.2 * s],
        [-0.02 * s, 0.22 * s],
        [-0.06 * s, 0.12 * s],
        [-0.14 * s, 0.06 * s],
        [-0.14 * s, -0.1]
      ],
      [
        [-w / 2, y],
        [w / 2, y]
      ],
      {
        caps: o.caps
      }
    )
  );

/** robed saint beneath a canopy, 1 m to the crown; drapery folds are modelled, not textured */
const statuePart = (dry = true) =>
  part('statue' + dry, k => {
    const mt = dry ? 'carvedDry' : CARVED,
      g = new Geo(),
      prof = [
        [0.0, 0.08],
        [0.15, 0.09],
        [0.165, 0.14],
        [0.135, 0.34],
        [0.125, 0.5],
        [0.15, 0.62],
        [0.155, 0.68],
        [0.1, 0.755],
        [0.05, 0.785]
      ],
      A = 12,
      at = (i, a) => {
        const [r, y] = prof[i],
          an = (a * TAU) / A,
          f = 1 + (i > 0 && i < 6 ? 0.17 * (1 - i / 8) * cos(an * 4 + y * 4) : 0);
        return [sin(an) * r * f * (i > 4 ? 1.12 : 1), y, cos(an) * r * f * 0.82];
      };
    for (let i = 0; i < prof.length - 1; i++)
      for (let a = 0; a < A; a++)
        g.quadFlat(at(i, a), at(i, a + 1), at(i + 1, a + 1), at(i + 1, a), [
          sin(((a + 0.5) * TAU) / A),
          0.05,
          cos(((a + 0.5) * TAU) / A)
        ]);
    k.add(mt, g);
    k.add(mt, frustum(6, 0.17, 0.2, 0.09));
    k.add(mt, new THREE.SphereGeometry(0.058, 9, 7), { m: placeAt(0, 0.845, 0.012, { s: [0.92, 1.2, 1] }) });
    k.add(mt, frustum(7, 0.05, 0.058, 0.05), { m: placeAt(0, 0.885, 0.0) });
    k.add(
      mt,
      lathe(
        [
          [0.0, 0.62],
          [0.07, 0.78],
          [0.075, 0.86],
          [0.06, 0.9],
          [0.05, 0.86]
        ],
        8
      ),
      { m: placeAt(0, 0, -0.025) }
    );
    for (const s of [-1, 1])
      k.add(
        mt,
        taperedHorn(
          [
            [s * 0.15, 0.7, 0],
            [s * 0.185, 0.58, 0.04],
            [s * 0.09, 0.5, 0.13],
            [s * 0.01, 0.54, 0.15]
          ],
          [0.045, 0.05, 0.038, 0.026],
          5
        )
      );
    k.add(
      mt,
      taperedHorn(
        [
          [0.05, 0.4, 0.15],
          [0.05, 0.62, 0.15],
          [0.05, 0.86, 0.13]
        ],
        [0.012, 0.012, 0.02],
        4
      )
    );
    k.at(placeAt(0, 1.02, 0.02), () => {
      k.add(CARVED, frustum(6, 0.15, 0.2, 0.1, { bottom: true }));
      k.add(CARVED, frustum(6, 0.12, 0.015, 0.44), { m: placeAt(0, 0.1, 0) });
      for (let i = 0; i < 6; i++)
        k.add(
          CARVED,
          extrude(
            [
              [-0.1, 0],
              [0, 0.24],
              [0.1, 0]
            ],
            [foilPts(0, 0.075, 0.045, 3, 0, 3)],
            0.03
          ),
          {
            m: placeAt(sin((i * TAU) / 6) * 0.17, 0.04, cos((i * TAU) / 6) * 0.17, { ry: (i * TAU) / 6 })
          }
        );
    });
  });

/** small seated figure for archivolts & tympana */
const figurinePart = () =>
  part('figurine', k => {
    k.add(
      'carvedDry',
      lathe(
        [
          [0, 0],
          [0.17, 0],
          [0.15, 0.2],
          [0.19, 0.42],
          [0.12, 0.6],
          [0.15, 0.72],
          [0.05, 0.82]
        ],
        7
      )
    );
    k.add('carvedDry', new THREE.SphereGeometry(0.085, 6, 5), { m: placeAt(0, 0.9, 0.02) });
    k.add(CARVED, frustum(5, 0.2, 0.02, 0.3, { bottom: true }), { m: placeAt(0, 1.04, 0.03) });
  });

/* the traceried window */
/** Tracery sheet for an arch of width w (springing hs, radius factor kf): nested lights, foiled head */
export function traceryHoles(w, hs, kf, n, y0, b) {
  const H = [],
    rise = archRise(w, kf);
  if (n === 1) {
    H.push(archPts(w - b * 2, hs, kf, 8, y0 + b));
    return H;
  }
  if (n === 4) {
    const c = (w - b * 0.6) / 2;
    for (const s of [-1, 1])
      for (const h of traceryHoles(c - b * 0.2, hs - c * 0.3, 1, 2, y0, b * 0.8)) H.push(shift(h, (s * c) / 2, 0));
    const r = w * 0.232,
      cy = hs + rise - r * 1.62;
    H.push(foilPts(0, cy, r, 6, 0, 5, 0.56));
    return H;
  }
  const c = (w - b * (n + 1)) / n,
    sp = hs - c * 0.08;
  for (let i = 0; i < n; i++) H.push(shift(archPts(c, sp, 1, 5, y0 + b), -w / 2 + b + c / 2 + i * (c + b), 0));
  if (n === 2) {
    const r = w * 0.2,
      cy = hs + rise * 0.64;
    H.push(foilPts(0, cy, r, 4, 0, 4));
  }
  if (n === 3) {
    const r = w * 0.15;
    for (const x of [-1, 1]) H.push(foilPts(x * w * 0.165, hs + rise * 0.33, r, 4, 0, 4));
    H.push(foilPts(0, hs + rise * 0.68, r * 0.92, 3, 0, 4));
  }
  return H;
}

/** Opening + jambs + tracery + glass/louvres. Frame: wall face z=0, origin bottom-centre of the sill. */
function gothicWindow(k, { w, h, kf = 1, n = 2, deep = 0.45, louvre = false, open = false, cell = 0, jamb = 1 }) {
  const hs = h - archRise(w, kf),
    b = clamp(w * 0.052, 0.07, 0.14),
    j = jamb * clamp(w * 0.09, 0.12, 0.3);
  k.add(
    CARVED,
    sweep(
      [
        [j, -0.04],
        [j, 0.1],
        [j * 0.72, 0.17],
        [j * 0.45, 0.08],
        [j * 0.2, 0.08],
        [0, 0.02],
        [-0.0, -0.1],
        [-j * 0.35, -0.12],
        [-j * 0.35, -deep - 0.04]
      ],
      archPts(w, hs, kf, 9)
    )
  ); // moulded jamb & hood
  k.add(CARVED, extrude(archPts(w - 0.02, hs, kf, 9), traceryHoles(w, hs, kf, n, 0, b), 0.16, 0.025), {
    m: placeAt(0, 0, -deep + 0.02)
  });
  if (n === 4)
    k.add(
      CARVED,
      sweep(
        [
          [b * 0.55, 0],
          [b * 0.55, 0.08],
          [-b * 0.55, 0.08],
          [-b * 0.55, 0]
        ],
        circlePts(0, hs + archRise(w, kf) - w * 0.235 * 1.62, w * 0.255, 22),
        { closed: true }
      ),
      { m: placeAt(0, 0, -deep + 0.17) }
    );
  for (let i = 1; i < n; i++)
    k.add(CARVED, new THREE.CylinderGeometry(b * 0.42, b * 0.42, hs * 0.96, 6), {
      m: placeAt(-w / 2 + (i * w) / n, hs * 0.48, -deep + 0.2)
    }); // shafts on the mullions
  if (louvre) {
    for (let y = 0.25, i = 0; y < h * 0.9; y += 0.42, i++)
      k.add('carvedDry', chamferBox(w - 0.08, 0.06, 0.52, 0.012), {
        m: placeAt(0, y, -deep - 0.22, { rx: 0.62 }),
        color: [0.62, 0.62, 0.64]
      });
    k.add('iron', new Geo().quadFlat([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], [0, 0, 1]), {
      m: placeAt(0, 0, -deep - 0.5)
    });
  } else if (!open) {
    const g = new Geo(),
      z = -deep,
      N = [0, 0, 1],
      c = w / n,
      v0 = (cell % 5) * 0.2002;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + i * c,
        u0 = ((cell + i) % 4) / 4,
        top = h,
        vs = clamp(top / c / 9.2, 0.25, 1);
      g.quad(
        [x0, 0, z],
        [x0 + c, 0, z],
        [x0 + c, top, z],
        [x0, top, z],
        N,
        N,
        N,
        N,
        [u0 + 0.004, v0],
        [u0 + 0.246, v0],
        [u0 + 0.246, v0 + vs],
        [u0 + 0.004, v0 + vs]
      );
    }
    k.add('stained', g);
    k.add('lining', extrude(archPts(w + 0.04, hs, kf, 9), traceryHoles(w, hs, kf, n, 0, b), 0.14), {
      m: placeAt(0, 0, -deep - 0.16)
    });
  }
  k.add(
    CARVED,
    sweep(
      [
        [0.0, -deep],
        [0, -deep * 0.4],
        [-0.22, 0.2],
        [-0.32, 0.2],
        [-0.32, -0.05]
      ],
      [
        [-w / 2 - j * 0.4, 0.02],
        [w / 2 + j * 0.4, 0.02]
      ]
    )
  ); // sloping sill
}

/** ashlar wall; the room-side face is given the clean interior stone */
export function linedWall(k, outline, holes, t) {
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
  k.add('ashlar', A);
  k.add('lining', B);
}

/** smooth wall with pointed openings */
export function gothicWall(k, outline, wins, t = 0.6, extra = []) {
  linedWall(
    k,
    outline,
    [...wins.map(w => shift(archPts(w.w, w.h - archRise(w.w, w.kf || 1), w.kf || 1, 9), w.x || 0, w.y)), ...extra],
    t
  );
  for (const w of wins) k.at(placeAt(w.x || 0, w.y, 0), () => gothicWindow(k, w));
}

/** Set-back buttress facing +z. stages: [[top y, width, depth]…]; each ledge carries a gablet, the head a pinnacle */
function buttress(k, stages, o = {}) {
  let y0 = o.y0 || 0;
  stages.forEach(([y1, w, d], i) => {
    const h = y1 - y0;
    k.add('ashlar', chamferBox(w, h, d + 0.5, 0.035), { m: placeAt(0, y0 + h / 2, (d - 0.5) / 2) });
    const ph = min(h - 0.9, 5.2);
    if (ph > 1.2 && w > 0.5) k.put(blindArcadePart(w * 0.82, ph, w > 0.85 ? 2 : 1), placeAt(0, y1 - ph - 0.35, d));
    buttressCourse(k, w + 0.16, y1, d + 0.08);
    if (o.gab !== false) k.put(gabletPart(w * 1.02, w * 1.5), placeAt(0, y1 + 0.05, d - 0.02));
    y0 = y1;
  });
  const [y, w, d] = stages[stages.length - 1];
  if (o.pin !== false) k.put(pinnaclePart(), placeAt(0, y + 0.12, d * 0.5 - 0.02, { s: (o.pin || 1) * w * 0.92 }));
}
const buttressCourse = (k, w, y, d) =>
  k.add(CARVED, chamferBox(w, 0.2, d + 0.5, 0.07), { m: placeAt(0, y, (d - 0.5) / 2) });

/** clear doorway of a walk-through portal: [width, height] */
const portalDoor = (w, h, n) => [w * (1 - 0.084 * n), h - archRise(w, 1.02) - 0.6];

/** Deeply recessed portal: six receding archivolts, jamb shafts & figures, tympanum, twin doors, openwork Wimperg */
function portal(k, w, h, o = {}) {
  const PT = 'carvedDry',
    n = o.orders || 5,
    kf = 1.02,
    dz = 0.3,
    dw = w * (o.walk ? 0.042 : 0.058),
    hs = h - archRise(w, kf),
    z1 = n * dz;
  for (let i = 0; i < n; i++) {
    const ww = w - i * dw * 2,
      zz = z1 - i * dz,
      sp = hs - i * 0.02;
    k.add(
      PT,
      sweep(
        [
          [dw * 1.02, -dz],
          [dw * 1.02, 0],
          [dw * 0.72, 0.07],
          [dw * 0.48, -0.02],
          [dw * 0.3, -0.06],
          [0, -0.06],
          [0, -dz]
        ],
        archPts(ww - dw, sp, kf, 10)
      ),
      { m: placeAt(0, 0, zz) }
    );
    for (const s of [-1, 1]) {
      const x = s * (ww / 2 - dw * 0.38);
      k.add(PT, new THREE.CylinderGeometry(dw * 0.24, dw * 0.24, hs - 0.9, 7), {
        m: placeAt(x, 0.85 + (hs - 0.9) / 2, zz + 0.04)
      });
      k.add(
        PT,
        lathe(
          [
            [dw * 0.25, 0],
            [dw * 0.5, 0.12],
            [dw * 0.55, 0.2],
            [dw * 0.3, 0.22]
          ],
          8
        ),
        {
          m: placeAt(x, hs - 0.12, zz + 0.04)
        }
      );
      if (i < n - 1 && o.figures !== false)
        k.put(statuePart(), placeAt(x - s * dw * 0.55, 1.05, zz + 0.02, { s: hs * 0.34, ry: -s * 0.5 }));
    }
    if (i % 2 === 0 && o.figures !== false) {
      const R = kf * (ww - dw),
        cx = -(ww - dw) / 2 + R,
        a1 = acos((R - (ww - dw) / 2) / R);
      for (let q = 1; q < 6; q++)
        for (const s of [-1, 1]) {
          const a = (a1 * q) / 6;
          k.put(
            figurinePart(),
            placeAt(s * -(cx - cos(a) * R) * 1, sp + sin(a) * R - 0.12, zz + 0.03, { s: dw * 2.2, rz: s * -a * 0.55 })
          );
        }
    }
  }
  const iw = w - n * dw * 2;
  if (o.walk)
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++)
        k.add('ashlar', chamferBox(dw * (i + 1), 0.85, dz * 0.99, 0.02), {
          m: placeAt(s * (w / 2 - dw * (n - i) + (dw * (i + 1)) / 2 + dw * (n - i - 1)), 0.425, z1 - (i + 0.5) * dz)
        });
  else k.add('ashlar', chamferBox(w * 1.0, 0.85, z1 * 0.98, 0.03), { m: placeAt(0, 0.425, z1 * 0.49 - 0.0) }); // socle
  const ih = hs - 0.1,
    rr = archRise(iw, kf);
  k.add(PT, extrude(archPts(iw + 0.1, hs, kf, 10, ih - 0.5), [], 0.16), { m: placeAt(0, 0, 0.02) }); // tympanum
  for (let r = 0; r < 3; r++) {
    const y = ih - 0.05 + r * rr * 0.29,
      ww = iw * [0.94, 0.74, 0.42][r];
    k.add(PT, chamferBox(ww, 0.07, 0.12, 0.015), { m: placeAt(0, y, 0.2) });
    const c = [9, 6, 3][r];
    for (let i = 0; i < c; i++)
      k.put(figurinePart(), placeAt(((i - (c - 1) / 2) * ww) / c, y + 0.03, 0.22, { s: rr * 0.2 }));
  }
  if (!o.walk || o.trumeau) {
    k.add(PT, chamferBox(0.24, ih, 0.34, 0.05), { m: placeAt(0, ih / 2, 0.16) });
    k.put(statuePart(), placeAt(0, ih * 0.34, 0.36, { s: ih * 0.4 }));
  } // trumeau
  if (!o.walk)
    for (const s of [-1, 1]) {
      const dwid = iw / 2 - 0.12,
        cx = s * (iw / 4 + 0.06);
      k.add('board', chamferBox(dwid, ih - 0.5, 0.12, 0.01), { m: placeAt(cx, (ih - 0.5) / 2, 0.1), color: '#7a5638' });
      k.add(PT, chamferBox(dwid, 0.12, 0.2, 0.02), { m: placeAt(cx, ih - 0.46, 0.12) });
      for (let c = 0; c < 2; c++)
        for (let r = 0; r < 4; r++)
          k.add(
            'brass',
            sweep(
              [
                [0.02, 0],
                [0.0, 0.03],
                [-0.03, 0]
              ],
              rectPts(cx + (c - 0.5) * dwid * 0.46, 0.16 + (r * (ih - 0.7)) / 4, dwid * 0.38, (ih - 0.7) / 4 - 0.12),
              { closed: true }
            ),
            { m: placeAt(0, 0, 0.16), color: '#8a6a3c' }
          );
      for (const y of [0.35, 0.7])
        k.add('iron', chamferBox(dwid * 0.8, 0.06, 0.02, 0.006), { m: placeAt(cx, ih * y, 0.17) });
      k.add('brass', new THREE.TorusGeometry(0.085, 0.018, 6, 14), { m: placeAt(s * 0.22, ih * 0.42, 0.2) });
    }
  if (o.gable) k.put(wimpergPart(o.gw || w * 1.17, o.gable, w, kf), placeAt(0, hs, z1 + 0.02));
}

/** Rose window, radius R: 12 petals, 24 outer foils, central oculus, carved in two planes of depth */
function roseWindow(k, R) {
  const at2 = (a, r) => [sin(a) * r, cos(a) * r],
    holes = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      w0 = R * 0.062,
      w1 = R * 0.142,
      r0 = R * 0.29,
      r1 = R * 0.585,
      p = [];
    const loc = (u, r) => {
      const q = at2(a, r);
      return [q[0] + cos(a) * u, q[1] - sin(a) * u];
    };
    p.push(loc(-w0, r0), loc(-w1, r1));
    for (let j = 1; j < 8; j++) {
      const t = (PI * j) / 8;
      p.push(loc(-cos(t) * w1, r1 + sin(t) * w1 * 1.1));
    }
    p.push(loc(w1, r1), loc(w0, r0));
    holes.push(p);
  }
  for (let i = 0; i < 24; i++) {
    const [x, y] = at2(((i + 0.5) * TAU) / 24, R * 0.868);
    holes.push(foilPts(x, y, R * 0.096, 4, ((i + 0.5) * TAU) / 24, 4));
  }
  for (let i = 0; i < 12; i++) {
    const [x, y] = at2(((i + 0.5) * TAU) / 12, R * 0.735);
    holes.push(circlePts(x, y, R * 0.024, 6));
  }
  holes.push(foilPts(0, 0, R * 0.205, 6, 0, 5, 0.55));
  k.add(CARVED, extrude(circlePts(0, 0, R, 72), holes, 0.2, 0.03), { m: placeAt(0, 0, -0.3) });
  const ring = (r, wd, z0, z1) =>
    k.add(
      CARVED,
      sweep(
        [
          [wd, z0],
          [wd, z1 - 0.05],
          [wd * 0.4, z1],
          [-wd * 0.4, z1],
          [-wd, z1 - 0.05],
          [-wd, z0]
        ],
        circlePts(0, 0, r, 56),
        {
          closed: true,
          crease: 40
        }
      )
    );
  ring(R * 1.03, 0.17, -0.3, 0.16);
  ring(R * 1.13, 0.09, -0.2, 0.24);
  ring(R * 0.775, 0.055, -0.12, 0.02);
  ring(R * 0.25, 0.06, -0.12, 0.08);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * TAU) / 12;
    k.add(
      CARVED,
      taperedHorn(
        [
          [...at2(a, R * 0.27), 0],
          [...at2(a, R * 0.5), 0.02],
          [...at2(a, R * 0.74), 0]
        ],
        [0.06, 0.045, 0.05],
        5
      ),
      { m: placeAt(0, 0, -0.07) }
    );
    k.add(CARVED, new THREE.SphereGeometry(R * 0.036, 7, 5), { m: placeAt(...at2(a, R * 0.775), 0) });
    for (const s of [-1, 1]) {
      const b = (i * TAU) / 12 + s * 0.0;
      void b;
    }
  }
  for (let i = 0; i < 24; i++)
    k.put(
      crocketPart(),
      new THREE.Matrix4()
        .makeRotationZ((-i * TAU) / 24 + PI / 2)
        .setPosition(...at2((i * TAU) / 24, R * 1.14), 0.12)
        .scale(vec3(0.2, 0.2, 0.2))
    );
  const g = new Geo(),
    N = [0, 0, 1],
    q = circlePts(0, 0, R * 0.99, 48),
    uv = p => [0.5 + (p[0] / R) * 0.485, 0.5 + (p[1] / R) * 0.485];
  for (let i = 0; i < 48; i++) {
    const a = q[i],
      b = q[(i + 1) % 48];
    g.flat([0, 0, -0.28], [a[0], a[1], -0.28], [b[0], b[1], -0.28], N, [0.5, 0.5], uv(a), uv(b));
  }
  k.add('rose', g);
}

/* towers */
export const TOWER_HALF = 4.2;
const TOWER_LEVELS = [0.9, 9.6, 19.8, 30.2];

/** newel stair in the south tower: nave floor → gallery → bell chamber → viewing platform */
export const TOWER_STAIR = { x: 8.35, z: 22.3, R: 1.0 };

/** one face of one storey of a tower; frame: face plane z=0, origin at tower axis, y=0 ground */
const towerFacePart = s =>
  part('towerFace' + s, k => {
    const y0 = TOWER_LEVELS[s],
      y1 = TOWER_LEVELS[s + 1],
      H = y1 - y0,
      W = TOWER_HALF * 2,
      ww = [2.15, 2.3, 2.35][s],
      sill = [1.5, 1.2, 1.1][s],
      wh = [H - 2.9, H - 2.5, H - 2.0][s],
      wins = [-1, 1].map(q => ({
        x: q * 1.88,
        y: sill,
        w: ww,
        h: wh,
        kf: 1.15,
        n: 2,
        deep: 0.5,
        louvre: s === 2,
        cell: q + 1 + s
      }));
    k.at(placeAt(0, y0, 0), () => {
      gothicWall(k, rectPts(0, 0, W, H), wins, 0.7);
      for (const q of [-1, 1]) {
        gabletOver(k, q * 1.88, sill, wins[0], { f: [1.75, 1.75, 1.7][s] });
        k.put(blindArcadePart(ww * 1.1, sill - 0.25, 4), placeAt(q * 1.88, 0.1, 0));
      }
      for (const x of [-3.22, -0.56, 0.56, 3.22])
        k.add(CARVED, new THREE.CylinderGeometry(0.075, 0.075, H - 0.5, 6), { m: placeAt(x, H / 2, 0.06) });
      corniceCourse(k, W + 0.3, H - 0.05, 1.5, { caps: false });
    });
    k.at(placeAt(0, y0, 0), () =>
      buttress(
        k,
        [
          [H * 0.52, 0.74, [0.95, 0.8, 0.62][s]],
          [H * 0.98, 0.6, [0.72, 0.58, 0.42][s]]
        ],
        {
          pin: s === 2 ? 1.5 : 1.25
        }
      )
    );
  });
const BUTTRESS_WIDTHS = [1.15, 1.05, 0.9];
const BUTTRESS_DEPTHS = [1.5, 1.2, 0.9];

/** angle buttresses: one per face-end, storey by storey */
const cornerButtressPart = s =>
  part('cornerB' + s, k => {
    const H = TOWER_LEVELS[s + 1] - TOWER_LEVELS[s];
    buttress(
      k,
      [
        [H * 0.46, BUTTRESS_WIDTHS[s], BUTTRESS_DEPTHS[s]],
        [H * 0.96, BUTTRESS_WIDTHS[s] * 0.86, BUTTRESS_DEPTHS[s] * 0.78]
      ],
      {
        pin: [1.15, 1.15, 1.5][s]
      }
    );
    k.put(statuePart(), placeAt(0, H * 0.5 + 0.25, BUTTRESS_DEPTHS[s] * 0.86, { s: 1.35 }));
  });
const spireFacePart = () =>
  part('spireFace', k => {
    // one tapering, pierced panel of the octagonal helm
    const a0 = 3.2,
      a1 = 0.3,
      Y = 19.2,
      sl = hypot(Y, a0 - a1),
      W = y => 2 * tan(PI / 8) * lerp(a0, a1, y / sl),
      holes = [];
    let y = 0.55;
    const tiers = [2.9, 2.6, 2.35, 2.1, 1.9, 1.7, 1.5, 1.3, 1.1];
    tiers.forEach((h, i) => {
      const w = W(y + h * 0.85) - 0.3;
      if (w < 0.2) return;
      if (i < 5) {
        const c = w / 2 - 0.05,
          lh = h * 0.62,
          r = min(w * 0.27, h * 0.17);
        for (const s of [-1, 1]) holes.push(shift(archPts(c, lh - c * 0.9, 1, 4, 0), s * (c / 2 + 0.05), y));
        holes.push(foilPts(0, y + lh + r + 0.03, r, 4, 0, 4));
        if (w > 0.8) for (const s of [-1, 1]) holes.push(foilPts(s * w * 0.385, y + lh + r * 0.9, w * 0.085, 3, 0, 3));
      } else {
        holes.push(archPts(w * 0.9, y + h * 0.34, 1, 4, y));
        holes.push(foilPts(0, y + h * 0.34 + w * 1.08, w * 0.25, 4, 0, 3));
      }
      y += h;
    });
    k.at(placeAt(0, 0, a0, { rx: -atan2(a0 - a1, Y) }), () => {
      k.add(
        CARVED,
        extrude(
          [
            [-W(0) / 2, 0],
            [-W(sl) / 2, sl],
            [W(sl) / 2, sl],
            [W(0) / 2, 0]
          ],
          holes,
          0.16,
          0.02
        ),
        {
          m: placeAt(0, 0, -0.16)
        }
      );
      let q = 0.4;
      tiers.forEach((h, i) => {
        const w = W(q);
        if (i) k.add(CARVED, chamferBox(w, 0.13, 0.3, 0.05), { m: placeAt(0, q, 0.0) });
        q += h;
      });
    });
    const r0 = a0 / cos(PI / 8),
      r1 = a1 / cos(PI / 8),
      c = PI / 8,
      A = [sin(c) * r0, 0, cos(c) * r0],
      B = [sin(c) * r1, Y, cos(c) * r1];
    k.add(CARVED, taperedHorn([A, [lerp(A[0], B[0], 0.5), Y / 2, lerp(A[2], B[2], 0.5)], B], [0.2, 0.155, 0.1], 4));
    crocketsAlong(k, A, B, [sin(c), 0.1, cos(c)], 0.78, 0.5, 0.5);
  });
const cornerTurretPart = () =>
  part('cornerTurret', k => {
    // freestanding Fiale-tower at each corner of the octagon stage
    k.add('ashlar', chamferBox(1.5, 1.2, 1.5, 0.05), { m: placeAt(0, 0.6, 0) });
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ]) {
      k.add(CARVED, chamferBox(0.3, 5.4, 0.3, 0.05), { m: placeAt(x * 0.58, 3.4, z * 0.58) });
      k.put(pinnaclePart(), placeAt(x * 0.62, 6.0, z * 0.62, { s: 0.34 }));
    }
    k.add(CARVED, chamferBox(0.5, 5.2, 0.5, 0.1), { m: placeAt(0, 3.4, 0) });
    for (let i = 0; i < 4; i++)
      k.at(placeAt(0, 0, 0, { ry: (i * PI) / 2 }), () => {
        k.add(
          CARVED,
          extrude(
            rectPts(0, 1.2, 1.1, 4.8),
            [archPts(0.36, 4.1, 1, 4, 1.5), ...[]]
              .map(h => shift(h, -0.23, 0))
              .concat([shift(archPts(0.36, 4.1, 1, 4, 1.5), 0.23, 0), foilPts(0, 5.15, 0.28, 4, 0, 4)]),
            0.12
          ),
          { m: placeAt(0, 0, 0.58) }
        );
        k.put(wimpergPart(1.5, 2.2, 1.26, 1), placeAt(0, 4.7, 0.74));
        corniceCourse(k, 1.6, 1.25, 0.7);
        k.put(blindArcadePart(1.2, 0.9, 3), placeAt(0, 0.15, 0.75));
      });
    k.add(CARVED, frustum(8, 0.62, 0.06, 5.6, { top: false }), { m: placeAt(0, 6, 0) });
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8,
        q = 0.62 / cos(PI / 8);
      crocketsAlong(
        k,
        [sin(a) * q, 6.4, cos(a) * q],
        [sin(a) * 0.07, 11.4, cos(a) * 0.07],
        [sin(a), 0, cos(a)],
        0.62,
        0.3,
        0.5
      );
    }
    k.put(finialPart(), placeAt(0, 11.4, 0, { s: 1.5 }));
  });
const octagonFacePart = () =>
  part('octFace', k => {
    const ap = 3.45,
      w = 2 * ap * tan(PI / 8),
      H = 11;
    k.at(placeAt(0, 0, ap), () => {
      const win = { x: 0, y: 1.3, w: 1.9, h: 7.6, kf: 1.15, n: 2, deep: 0.34, open: true, jamb: 0.8 };
      gothicWall(k, rectPts(0, 0, w, H), [win], 0.5);
      gabletOver(k, 0, 1.3, win, { f: 1.75, w: 2.55 });
      corniceCourse(k, w + 0.2, H - 0.1, 1.2, { caps: false });
      corniceCourse(k, w + 0.1, 1.0, 0.9, { caps: false });
    });
    const r = ap / cos(PI / 8),
      c = PI / 8;
    k.at(placeAt(sin(c) * r, 0, cos(c) * r, { ry: c }), () => {
      k.add(CARVED, chamferBox(0.42, H, 0.5, 0.08), { m: placeAt(0, H / 2, 0.05) });
      k.add(CARVED, chamferBox(0.28, H * 0.72, 0.34, 0.06), { m: placeAt(0, H * 0.36, 0.34) });
      k.put(gabletPart(0.5, 0.8), placeAt(0, H * 0.72, 0.4));
      k.put(pinnaclePart(), placeAt(0, H, 0.1, { s: 0.5 }));
    });
  });

/** side = ±1 for the tower's position; the two lower storeys stay clear where the nave front joins */
const towerPart = side =>
  part('tower' + side, k => {
    const inner = side < 0 ? 1 : 3,
      front = side < 0 ? -1 : 1;
    for (let s = 0; s < 3; s++)
      for (let f = 0; f < 4; f++) {
        if ((s === 0 && (f === 0 || f === 2)) || (s < 2 && f === inner)) continue;
        k.at(placeAt(0, 0, 0, { ry: (f * PI) / 2 }), () => k.put(towerFacePart(s), placeAt(0, 0, TOWER_HALF)));
      }
    for (let s = 0; s < 3; s++)
      for (let f = 0; f < 4; f++)
        for (const q of [-1, 1])
          if (f !== inner || (s === 2 && q !== front))
            k.at(placeAt(0, 0, 0, { ry: (f * PI) / 2 }), () =>
              k.put(cornerButtressPart(s), placeAt(q * (TOWER_HALF - 0.42), TOWER_LEVELS[s], TOWER_HALF))
            );
    for (let s = 1; s <= 3; s++)
      for (let f = 0; f < 4; f++)
        k.at(placeAt(0, 0, 0, { ry: (f * PI) / 2 }), () =>
          parapetRun(
            k,
            [-TOWER_HALF + 0.1, TOWER_HALF + 0.2],
            [TOWER_HALF - 0.1, TOWER_HALF + 0.2],
            TOWER_LEVELS[s] + 0.12
          )
        );
    k.add(
      'ashlar',
      extrude(
        rectPts(0, -TOWER_HALF + 0.05, TOWER_HALF * 2 - 0.1, TOWER_HALF * 2 - 0.1),
        side > 0 ? [circlePts(TOWER_STAIR.x - 7.5, -(TOWER_STAIR.z - 22.3), TOWER_STAIR.R + 0.06, 28)] : [],
        0.4
      ),
      { m: placeAt(0, TOWER_LEVELS[3] - 0.3, 0, { rx: -PI / 2 }) }
    );
    for (let i = 0; i < 4; i++)
      k.add('snow', pillow(i & 1 ? 6.6 : 8.2, 0.72, 0.26, { round: 0.12, step: 0.5 }), {
        m: placeAt(0, TOWER_LEVELS[3] + 0.1, 0, { ry: (i * PI) / 2 }).multiply(placeAt(0, 0, 3.82))
      });
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ])
      k.put(cornerTurretPart(), placeAt(x * 3.5, TOWER_LEVELS[3], z * 3.5, { s: 1.02 }));
    for (let i = 0; i < 8; i++) {
      const m = placeAt(0, TOWER_LEVELS[3], 0, { ry: (i * TAU) / 8 });
      k.put(octagonFacePart(), m);
      k.put(spireFacePart(), placeAt(0, 41.2, 0, { ry: (i * TAU) / 8 }));
      const ap = 3.62,
        w = ap * tan(PI / 8),
        a = (i * TAU) / 8,
        c = cos(a),
        n = sin(a);
      parapetRun(k, [c * -w + n * ap, n * w + c * ap], [c * w + n * ap, -n * w + c * ap], 41.15);
    }
    // Kreuzblume: the great two-tiered cross-flower
    k.at(placeAt(0, 60.2, 0), () => {
      k.add(CARVED, frustum(8, 0.34, 0.26, 1.0));
      k.add(
        CARVED,
        lathe(
          [
            [0.2, 0.9],
            [0.42, 1.02],
            [0.2, 1.18],
            [0.17, 2.0],
            [0.32, 2.1],
            [0.15, 2.24],
            [0.13, 2.9],
            [0.26, 3.05],
            [0.22, 3.3],
            [0.1, 3.5],
            [0.0, 3.7]
          ],
          12
        )
      );
      for (const [y, s, n] of [
        [1.0, 1.15, 8],
        [2.05, 0.8, 8]
      ])
        for (let i = 0; i < n; i++)
          k.add(
            CARVED,
            taperedHorn(
              [
                [0.12, 0, 0],
                [0.5, 0.1, 0],
                [0.86, 0.42, 0],
                [0.8, 0.78, 0],
                [0.55, 0.76, 0]
              ],
              [0.16, 0.14, 0.2, 0.17, 0.05],
              5
            ),
            { m: placeAt(0, y, 0, { ry: (i * TAU) / n, s }) }
          );
    });
  });

/* nave, transept & choir bays */
export const BAY_PITCH = 3.6;
export const NAVE_HALF = 3.3;
export const EAVE_HEIGHT = 18.2;
const RIDGE_HEIGHT = 25.2;

/** raking flyer from the pier (x1,y1) up to the wall (x0,y0): coping, pierced spandrel, curved soffit */
function flyer(k, x0, y0, x1, y1, drop) {
  const n = 9,
    under = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    under.push([lerp(x1, x0, t), lerp(y1, y0, t) - 0.42 - drop * (1 - sin((t * PI) / 2) * 0.92)]);
  }
  const pts = [[x1, y1], ...under, [x0, y0]],
    L = x1 - x0,
    holes = [],
    m = max(2, round(L / 0.62));
  for (let i = 0; i < m; i++) {
    const t = (i + 0.6) / m,
      x = lerp(x1, x0, t),
      top = lerp(y1, y0, t),
      bot = top - 0.42 - drop * (1 - sin((t * PI) / 2) * 0.92),
      r = min(0.23, (top - bot - 0.34) / 2);
    if (r > 0.09) holes.push(foilPts(x, (top + bot) / 2 - 0.02, r, 4, 0, 4));
  }
  k.add(CARVED, extrude(pts, holes, 0.38, 0.03), { m: placeAt(0, 0, -0.19) });
  k.add(
    CARVED,
    sweep(
      [
        [0.14, -0.3],
        [0.14, 0.3],
        [0.04, 0.34],
        [-0.04, 0.3],
        [-0.04, -0.3],
        [0.04, -0.34],
        [0.14, -0.3]
      ],
      [
        [x0, y0],
        [x1, y1]
      ]
    ),
    {}
  );
  crocketsAlong(k, [x1, y1 + 0.12, 0], [x0, y0 + 0.12, 0], [0.4, 1, 0], 0.62, 0.26, 0.3);
}

/** One structural bay. Local frame: +x outward from the vessel's axis, z along it. */
const bayPart = (aisle, pier) =>
  part(`bay${aisle}-${pier}`, k => {
    const out = placeAt(0, 0, 0, { ry: PI / 2 }),
      P2 = BAY_PITCH / 2,
      dbl = aisle > 7;
    // clerestory
    k.at(placeAt(NAVE_HALF, 0, 0, { ry: PI / 2 }), () => {
      gothicWall(
        k,
        rectPts(0, 9.35, BAY_PITCH, EAVE_HEIGHT - 9.35),
        [{ y: 10.5, w: 2.7, h: 6.9, kf: 1.0, n: 4, deep: 0.42, cell: 0 }],
        0.6
      );
      k.put(blindArcadePart(BAY_PITCH - 0.5, 1.25, 6), placeAt(0, 9.36, 0, { s: [1, 0.75, 1] }));
      gabletOver(k, 0, 10.5, { w: 2.7, h: 6.9, kf: 1 }, { f: 1.5, w: 3.44 });
      corniceCourse(k, BAY_PITCH, EAVE_HEIGHT - 0.05, 1.4, { caps: false });
      corniceCourse(k, BAY_PITCH, 10.35, 0.8, { caps: false });
    });
    parapetRun(k, [NAVE_HALF + 0.22, P2], [NAVE_HALF + 0.22, -P2], EAVE_HEIGHT + 0.1);
    void out;
    if (aisle) {
      // aisle wall, roof, piers & flyers
      k.at(placeAt(aisle, 0, 0, { ry: PI / 2 }), () => {
        gothicWall(
          k,
          rectPts(0, 0, BAY_PITCH, 8.1),
          [{ y: 1.9, w: 2.5, h: 5.5, kf: 1.0, n: 4, deep: 0.42, cell: 2 }],
          0.6
        );
        corniceCourse(k, BAY_PITCH, 1.5, 1, { caps: false });
        corniceCourse(k, BAY_PITCH, 7.95, 1.3, { caps: false });
        k.put(blindArcadePart(BAY_PITCH - 0.9, 1.1, 5), placeAt(0, 0.25, 0));
        k.add('ashlar', chamferBox(BAY_PITCH, 0.5, 0.5, 0.05), { m: placeAt(0, 0.2, 0.1) });
      });
      parapetRun(k, [aisle + 0.2, P2], [aisle + 0.2, -P2], 8.1);
      const rA = [aisle - 0.1, 8.3],
        rB = [NAVE_HALF, 9.55];
      k.add(
        'lead',
        new Geo().quadFlat([rA[0], rA[1], P2], [rA[0], rA[1], -P2], [rB[0], rB[1], -P2], [rB[0], rB[1], P2], [0, 1, 0])
      );
      k.add(
        'snow',
        quadSnow([rA[0], rA[1], P2], [rA[0], rA[1], -P2], [rB[0], rB[1], -P2], [rB[0], rB[1], P2], {
          T: 0.34,
          join: { left: [0, 1, 0], right: [0, 1, 0] },
          step: 0.55,
          seed: aisle
        })
      );
      k.at(placeAt(aisle, 0, P2, { ry: PI / 2 }), () =>
        buttress(
          k,
          [
            [4.6, 1.0, pier],
            [9.2, 0.9, pier * 0.86],
            [13.4, 0.78, pier * 0.7]
          ],
          { pin: 1.12 }
        )
      );
      const px = aisle + pier * 0.35;
      k.at(placeAt(0, 0, P2), () => {
        if (dbl) {
          k.add('ashlar', chamferBox(0.85, 6.9, 0.72, 0.04), { m: placeAt(6.1, 11.75, 0) });
          for (const s of [0, PI])
            k.put(blindArcadePart(0.66, 3.6, 2), placeAt(6.1, 11.0, s ? -0.36 : 0.36, { ry: s }));
          k.add(CARVED, chamferBox(1.0, 0.22, 0.88, 0.06), { m: placeAt(6.1, 15.2, 0) });
          k.put(pinnaclePart(), placeAt(6.1, 15.3, 0, { s: 0.74 }));
          flyer(k, NAVE_HALF, 13.0, 5.7, 11.3, 0.95);
          flyer(k, NAVE_HALF, 16.6, 5.7, 14.8, 0.95);
          flyer(k, 6.5, 11.2, px, 9.6, 0.9);
          flyer(k, 6.5, 14.3, px, 12.6, 0.9);
        } else {
          flyer(k, NAVE_HALF, 13.0, px, 10.6, 1.1);
          flyer(k, NAVE_HALF, 16.6, px, 13.0, 1.1);
        }
      });
    }
    // wall-pier with pinnacle between clerestory windows
    k.at(placeAt(NAVE_HALF, 0, P2, { ry: PI / 2 }), () => {
      k.add('ashlar', chamferBox(0.62, EAVE_HEIGHT - 9.4, 0.5, 0.04), { m: placeAt(0, (EAVE_HEIGHT + 9.4) / 2, 0.2) });
      k.put(pinnaclePart(), placeAt(0, EAVE_HEIGHT + 0.1, 0.18, { s: 0.6 }));
      for (const x of [-0.22, 0, 0.22])
        k.add(CARVED, new THREE.CylinderGeometry(0.06, 0.06, 8.5, 5), { m: placeAt(x, 13.6, 0.47) });
    });
  });

/** high gabled lead roof over a vessel along local z, with crest and wind-sculpted snow */
function vesselRoof(k, z0, z1, o = {}) {
  const P = [
      [-NAVE_HALF - 0.12, EAVE_HEIGHT + 0.25],
      [0, RIDGE_HEIGHT],
      [NAVE_HALF + 0.12, EAVE_HEIGHT + 0.25]
    ],
    L = z1 - z0;
  for (const s of [-1, 1])
    k.add(
      'lead',
      new Geo().quadFlat(
        [s * (NAVE_HALF + 0.12), EAVE_HEIGHT + 0.25, z0],
        [s * (NAVE_HALF + 0.12), EAVE_HEIGHT + 0.25, z1],
        [0, RIDGE_HEIGHT, z1],
        [0, RIDGE_HEIGHT, z0],
        [s, 0.5, 0]
      )
    );
  k.add(
    'snow',
    gableSnow(P, z0, z1, { T: 0.42, seed: o.seed || 3, retreat: 1.9, over: -0.12, r: 0.35, step: 0.5, zRetreat: 0.2 })
  );
  const cr = part('crest', q => {
    q.add(
      'iron',
      tube(
        [
          [-0.3, 0, 0],
          [-0.3, 0.3, 0],
          [0, 0.55, 0],
          [0.3, 0.3, 0],
          [0.3, 0, 0]
        ],
        0.035,
        14,
        5
      )
    );
    q.add(
      'brass',
      taperedHorn(
        [
          [0, 0.5, 0],
          [0, 0.75, 0],
          [0, 0.95, 0]
        ],
        [0.03, 0.09, 0.01],
        4
      )
    );
    for (const s of [-1, 1])
      q.add(
        'brass',
        taperedHorn(
          [
            [0, 0.6, 0],
            [s * 0.12, 0.72, 0],
            [s * 0.18, 0.66, 0]
          ],
          [0.03, 0.045, 0.02],
          4
        )
      );
  });
  for (let z = z0 + 0.4; z < z1 - 0.2; z += 0.64) k.put(cr, placeAt(0, RIDGE_HEIGHT + 0.28, z, { ry: PI / 2 }));
}

/** Transept front: portal, great traceried window, pierced gable between pinnacled buttresses */
const transeptFrontPart = () =>
  part('transeptFront', k => {
    // frame: facade plane z=0, y=0 ground
    const pk = RIDGE_HEIGHT + 0.9;
    gothicWall(
      k,
      [
        [-NAVE_HALF, 0],
        [-NAVE_HALF, EAVE_HEIGHT + 0.2],
        [0, pk],
        [NAVE_HALF, EAVE_HEIGHT + 0.2],
        [NAVE_HALF, 0]
      ],
      [{ y: 8.7, w: 4.9, h: 8.9, kf: 1.0, n: 4, deep: 0.5, cell: 1 }],
      0.7
    );
    gabletOver(k, 0, 8.7, { w: 4.9, h: 8.9, kf: 1 }, { f: 1.42, w: 6.45, z: 0.3 });
    portal(k, 4.0, 5.4, { gable: 5.2, orders: 4 });
    corniceCourse(k, NAVE_HALF * 2, 8.3, 1.3);
    corniceCourse(k, NAVE_HALF * 2, EAVE_HEIGHT + 0.1, 1.4);
    parapetRun(k, [-NAVE_HALF, 0.25], [NAVE_HALF, 0.25], EAVE_HEIGHT + 0.2);
    k.add(
      CARVED,
      sweep(
        [
          [0.3, -0.75],
          [0.3, 0.2],
          [0.1, 0.28],
          [-0.1, 0.16],
          [-0.2, 0.05],
          [-0.2, 0]
        ],
        [
          [-NAVE_HALF - 0.2, EAVE_HEIGHT + 0.2],
          [0, pk + 0.2],
          [NAVE_HALF + 0.2, EAVE_HEIGHT + 0.2]
        ]
      ),
      {}
    );
    for (const s of [-1, 1])
      crocketsAlong(k, [s * (NAVE_HALF + 0.4), EAVE_HEIGHT + 0.3, 0], [0, pk + 0.5, 0], [s, 0.3, 0], 0.72, 0.5, 0.5);
    k.put(finialPart(), placeAt(0, pk + 0.3, 0, { s: 2.2 }));
    k.at(placeAt(0, 23.1, 0.05), () => {
      k.add(CARVED, extrude(circlePts(0, 0, 0.72, 24), [foilPts(0, 0, 0.58, 5, 0, 5, 0.52)], 0.16));
    });
    k.put(blindArcadePart(1.1, 2.6, 3), placeAt(-1.95, EAVE_HEIGHT + 0.5, 0, { s: [0.8, 0.6, 1] }));
    k.put(blindArcadePart(1.1, 2.6, 3), placeAt(1.95, EAVE_HEIGHT + 0.5, 0, { s: [0.8, 0.6, 1] }));
    for (const s of [-1, 1]) {
      k.at(placeAt(s * (NAVE_HALF + 0.35), 0, 0), () =>
        buttress(
          k,
          [
            [5.6, 1.35, 1.9],
            [11.2, 1.2, 1.5],
            [17.4, 1.05, 1.1],
            [20.6, 0.95, 0.8]
          ],
          { pin: 1.35 }
        )
      );
      k.at(placeAt(s * 5.0, 0, -0.3), () => {
        gothicWall(k, rectPts(0, 0, 3.0, 8.1), [{ y: 2.0, w: 1.75, h: 5.3, kf: 1.1, n: 2, deep: 0.42, cell: 2 }], 0.6);
        corniceCourse(k, 3, 7.95, 1.3);
        k.put(blindArcadePart(2.2, 1.3, 4), placeAt(0, 0.3, 0));
        parapetRun(k, [-1.5, 0.2], [1.5, 0.2], 8.1);
        gabletOver(k, 0, 2.0, { w: 1.75, h: 5.3, kf: 1.1 }, { f: 1.7 });
      });
      k.at(placeAt(s * 6.4, 0, -0.3), () =>
        buttress(
          k,
          [
            [4.6, 1.1, 1.5],
            [9.2, 1.0, 1.2],
            [12.4, 0.85, 0.9]
          ],
          { pin: 1.2 }
        )
      );
    }
  });

/** options: detail 1 (hero) … .5 (lighter ornament) */
export function createCologneCathedral({ detail = 1 } = {}) {
  if (detail !== ornamentDetail) {
    PARTS.forEach((_, key) => {
      if (
        /^(crocket|finial|pinnacle|wimperg|gablet|blind|tower|cornerB|spireFace|cornerTurret|octFace|bay|transeptFront)/.test(
          key
        )
      )
        PARTS.delete(key);
    });
    ornamentDetail = detail;
  }
  const K = new Kit(),
    N = new Kit(),
    TX = 7.5,
    TZ = 22.3,
    ZF = TZ + TOWER_HALF; // towers stand at x = ±7.5; west front faces +Z
  const main = portalDoor(5.4, 7.9, 6),
    aisleDoor = portalDoor(2.95, 5.5, 5),
    SILL = 0.88;
  for (const s of [-1, 1]) {
    K.put(towerPart(s), placeAt(s * TX, 0, TZ));
    K.at(placeAt(s * 3.3, 0, TZ, { ry: (s * PI) / 2 }), () =>
      linedWall(K, rectPts(0, 0, TOWER_HALF * 2, 19.8), [shift(archPts(1.3, 1.75, 1, 7), s * -0.9, 6.6)], 0.3)
    ); // tower flank beside the organ loft, with its gallery door
    K.at(placeAt(s * 3.6, 0, TZ, { ry: (s * PI) / 2 }), () =>
      K.add(
        'lining',
        extrude(rectPts(0, 0, TOWER_HALF * 2, 19.8), [shift(archPts(1.3, 1.75, 1, 7), s * -0.9, 6.6)], 0.02)
      )
    );
    K.at(placeAt(s * TX, 0, TZ - TOWER_HALF, { ry: PI }), () =>
      linedWall(
        K,
        rectPts(0, 0.0, TOWER_HALF * 2, 9.6),
        [shift(archPts(2.0, 3.0, 1, 8), s * 2.85, 0.9), shift(archPts(1.2, 1.75, 1, 7), s * 2.85, 6.6)],
        0.7
      )
    );
  } // back wall of the porch tower: arch to the aisle, door to the gallery
  /* west front: ground storey of each tower = side portal + window bay (portals sit in the inner bays, as at Cologne) */
  for (const s of [-1, 1])
    K.at(placeAt(s * TX, 0, ZF), () => {
      const y0 = TOWER_LEVELS[0],
        H = TOWER_LEVELS[1] - y0;
      K.at(placeAt(0, y0, 0), () => {
        gothicWall(
          K,
          rectPts(0, -0.9, TOWER_HALF * 2, H + 0.9),
          [{ x: s * 1.88, y: 1.5, w: 2.15, h: H - 2.9, kf: 1.15, n: 2, deep: 0.5, cell: 1 }],
          0.7,
          [rectPts(-s * 1.82, -0.02, aisleDoor[0], aisleDoor[1] + 0.04)]
        );
        gabletOver(K, s * 1.88, 1.5, { w: 2.15, h: H - 2.9, kf: 1.15 }, { f: 1.75 });
        K.put(blindArcadePart(2.3, 1.2, 4), placeAt(s * 1.88, 0.1, 0));
        corniceCourse(K, TOWER_HALF * 2 + 0.3, H - 0.05, 1.5, { caps: false });
        K.at(placeAt(-s * 1.82, SILL - y0, 0), () =>
          portal(K, 2.95, 5.5, { gable: 5.0, orders: 5, gw: 3.46, walk: true })
        );
        buttress(
          K,
          [
            [H * 0.52, 0.74, 1.15],
            [H * 0.98, 0.6, 0.8]
          ],
          { pin: 1.25 }
        );
      });
    });
  /* central bay: main portal, rose beneath a pointed arch, nave gable */
  K.at(placeAt(0, 0, ZF - 0.25), () => {
    const W = 6.7,
      rs = 2.6,
      ry = 14.95;
    K.at(placeAt(0, SILL, 0.1), () =>
      portal(K, 5.4, 7.9, { gable: 6.5, orders: 6, gw: 6.5, walk: true, trumeau: true })
    );
    const aw = 5.86,
      ab = 10.4,
      ak = 0.96,
      ah = 9.15,
      ahs = ah - archRise(aw, ak);
    gothicWall(K, rectPts(0, 0, W, 20.1), [], 0.8, [
      rectPts(0, SILL, main[0], main[1]),
      shift(archPts(aw - 0.5, ahs - 0.1, ak, 12), 0, ab + 0.2)
    ]);
    const face = extrude(rectPts(0, 9.9, W, 10.1), [shift(archPts(aw, ahs, ak, 12), 0, ab)], 0.5);
    K.add('ashlar', face);
    K.at(placeAt(0, ab, 0.5), () =>
      K.add(
        CARVED,
        sweep(
          [
            [0.34, -0.04],
            [0.34, 0.12],
            [0.24, 0.22],
            [0.15, 0.1],
            [0.06, 0.1],
            [0, 0],
            [-0.04, -0.14],
            [-0.12, -0.16],
            [-0.12, -0.48]
          ],
          archPts(aw, ahs, ak, 12)
        )
      )
    );
    K.at(placeAt(0, ry, 0.42), () => roseWindow(K, rs));
    K.at(placeAt(0, ry, -0.2, { ry: PI }), () => roseWindow(K, 2.3)); // tracery field around the rose
    const fld = [],
      hole = circlePts(0, ry - ab, rs * 1.0, 40),
      lw = 0.62;
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.75,
        top = ry - ab - sqrt(max(0, (rs + 0.22) ** 2 - x * x)),
        hh = min(top, 2.2);
      if (hh > 0.7) fld.push(shift(archPts(lw, hh - 0.62, 1, 4, 0.16), x, 0));
    }
    for (const s of [-1, 1]) fld.push(foilPts(s * 2.2, ry - ab + 2.28, 0.22, 3, 0, 4));
    fld.push(foilPts(0, ry - ab + rs + 0.84, 0.34, 3, 0, 5));
    K.at(placeAt(0, ab, 0.06), () => {
      K.add(CARVED, extrude(archPts(aw - 0.02, ahs, ak, 12), [hole, ...fld], 0.22, 0.02));
      const g = new Geo(),
        n = [0, 0, 1];
      for (let i = 0; i < 7; i++) {
        const x = (i - 3.5) * 0.75;
        g.quad(
          [x, 0, 0.04],
          [x + 0.75, 0, 0.04],
          [x + 0.75, 8.3, 0.04],
          [x, 8.3, 0.04],
          n,
          n,
          n,
          n,
          [(i % 4) / 4, 0.1],
          [((i % 4) + 1) / 4, 0.1],
          [((i % 4) + 1) / 4, 0.9],
          [(i % 4) / 4, 0.9]
        );
      }
      K.add('stained', g);
    });
    corniceCourse(K, W, 10.15, 1.5, { caps: false });
    parapetRun(K, [-W / 2, 0.75], [W / 2, 0.75], 9.55);
    corniceCourse(K, W, 20.0, 1.6, { caps: false });
    parapetRun(K, [-W / 2, 0.6], [W / 2, 0.6], 20.15);
    for (const s of [-1, 1]) {
      const R = ak * (aw + 0.7),
        cx = R - (aw + 0.7) / 2,
        a1 = acos(cx / R);
      for (let i = 1; i < 9; i++) {
        const a = (a1 * i) / 9;
        K.put(
          crocketPart(),
          new THREE.Matrix4()
            .makeRotationY(s > 0 ? 0 : PI)
            .multiply(new THREE.Matrix4().makeRotationZ(a))
            .scale(vec3(0.4, 0.4, 0.4))
            .setPosition(s * (cos(a) * R - cx), ab + ahs + sin(a) * R, 0.62)
        );
      }
    }
    K.put(finialPart(), placeAt(0, ab + ahs + archRise(aw + 0.7, ak) - 0.05, 0.6, { s: 1.5 }));
    const gy = 20.1,
      gh = 7.2;
    K.at(placeAt(0, gy, -0.3), () => {
      gothicWall(
        K,
        [
          [-W / 2, 0],
          [0, gh],
          [W / 2, 0]
        ],
        [],
        0.5
      );
      K.add(
        CARVED,
        sweep(
          [
            [0.3, -0.5],
            [0.3, 0.2],
            [0.1, 0.28],
            [-0.1, 0.16],
            [-0.2, 0.05],
            [-0.2, 0]
          ],
          [
            [-W / 2, 0],
            [0, gh + 0.15],
            [W / 2, 0]
          ]
        )
      );
      for (const s of [-1, 1]) crocketsAlong(K, [(s * W) / 2, 0.3, 0], [0, gh + 0.5, 0], [s, 0.3, 0], 0.72, 0.5, 0.4);
      K.put(finialPart(), placeAt(0, gh + 0.2, 0, { s: 2.4 }));
      K.add(CARVED, extrude(circlePts(0, 2.1, 1.3, 30), [foilPts(0, 2.1, 1.05, 5, 0, 5, 0.55)], 0.18));
      K.add(CARVED, extrude(circlePts(0, 4.35, 0.6, 20), [foilPts(0, 4.35, 0.46, 3, 0, 5)], 0.16));
      for (const s of [-1, 1]) K.put(blindArcadePart(1.2, 1.5, 3), placeAt(s * 2.1, 0.2, 0, { s: [0.8, 0.9, 1] }));
    });
  });
  /* nave: four double-aisled bays; choir: three; transept arms: two single-aisled bays beyond the aisles */
  const nave = TZ - TOWER_HALF,
    cz = nave - 4 * BAY_PITCH - 6.4 + 0.2,
    chz = cz - 6.2;
  for (let i = 0; i < 4; i++)
    for (const r of [0, PI]) K.put(bayPart(8.8, 1.5), placeAt(0, 0, nave - (i + 0.5) * BAY_PITCH, { ry: r }));
  for (let i = 0; i < 3; i++)
    for (const r of [0, PI]) K.put(bayPart(8.8, 1.5), placeAt(0, 0, chz - (i + 0.5) * BAY_PITCH, { ry: r }));
  const chEnd = chz - 3 * BAY_PITCH,
    arm = 17.7;
  for (const s of [1, -1]) {
    K.at(placeAt(0, 0, cz, { ry: (s * PI) / 2 }), () => {
      for (let i = 0; i < 4; i++)
        for (const r of [0, PI])
          K.put(bayPart(i < 2 ? 0 : 6.4, 1.2), placeAt(0, 0, NAVE_HALF + (i + 0.5) * BAY_PITCH, { ry: r }));
      K.put(transeptFrontPart(), placeAt(0, 0, arm));
    });
  }
  // unbroken lead roofs & crossing
  vesselRoof(K, chEnd - 0.2, nave + 0.2, { seed: 5 });
  K.at(placeAt(0, 0, cz, { ry: PI / 2 }), () => vesselRoof(K, -arm + 0.4, arm - 0.4, { seed: 8 }));
  /* crossing flèche */
  K.at(placeAt(0, RIDGE_HEIGHT - 0.8, cz), () => {
    K.add('lead', frustum(8, 1.75, 1.45, 1.9));
    K.add(CARVED, frustum(8, 1.62, 1.62, 0.25), { m: placeAt(0, 1.85, 0) });
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        b = a + PI / 8;
      K.at(placeAt(0, 2.1, 0, { ry: a }), () => {
        K.add('lead', extrude(rectPts(0, 0, 1.06, 4.6), [archPts(0.62, 3.2, 1, 5, 0.3)], 0.16), {
          m: placeAt(0, 0, 1.16)
        });
        K.put(wimpergPart(1.1, 1.75, 0.9, 1), placeAt(0, 3.4, 1.3));
      });
      K.put(pinnaclePart(), placeAt(sin(b) * 1.52, 2.0, cos(b) * 1.52, { ry: b, s: 0.62 }));
      K.at(placeAt(0, 6.6, 0, { ry: a }), () => {
        const A = [sin(PI / 8) * 1.32, 0, cos(PI / 8) * 1.32],
          B = [0.02, 11.6, 0.05];
        crocketsAlong(K, A, B, [sin(PI / 8), 0, cos(PI / 8)], 0.68, 0.32, 0.5);
      });
    }
    K.add('lead', frustum(8, 1.22, 0.07, 11.6), { m: placeAt(0, 6.6, 0) });
    K.add(
      'brass',
      lathe(
        [
          [0, 0],
          [0.16, 0.1],
          [0.2, 0.26],
          [0.12, 0.42],
          [0.05, 0.5],
          [0.04, 1.1],
          [0, 1.15]
        ],
        12
      ),
      {
        m: placeAt(0, 18.1, 0)
      }
    );
    for (let i = 0; i < 8; i++)
      K.add(
        'brass',
        taperedHorn(
          [
            [0, 0, 0],
            [0.22, 0, 0],
            [0.52, 0, 0]
          ],
          [0.07, 0.05, 0.01],
          4
        ),
        {
          m: placeAt(0, 19.5, 0, { rz: (i * TAU) / 8 })
        }
      );
  });
  /* apse: five-sided high choir ringed by polygonal chapels, flyers radiating from every corner */
  K.at(placeAt(0, 0, chEnd), () => {
    const n = 5,
      da = PI / n,
      fw = 2 * NAVE_HALF * tan(da / 2),
      R2 = 8.6,
      cw = 2 * R2 * tan(da / 2);
    for (let i = 0; i < n; i++) {
      const a = PI / 2 + (i + 0.5) * da;
      K.at(placeAt(0, 0, 0, { ry: a }), () => {
        K.at(placeAt(0, 0, NAVE_HALF), () => {
          gothicWall(
            K,
            rectPts(0, 9.35, fw, EAVE_HEIGHT - 9.35),
            [{ y: 10.5, w: 1.5, h: 6.6, kf: 1.15, n: 2, deep: 0.42, cell: i }],
            0.6
          );
          gabletOver(K, 0, 10.5, { w: 1.5, h: 6.6, kf: 1.15 }, { f: 1.75 });
          corniceCourse(K, fw + 0.1, EAVE_HEIGHT - 0.05, 1.4, { caps: false });
          K.put(blindArcadePart(fw - 0.4, 1.25, 4), placeAt(0, 9.36, 0, { s: [1, 0.75, 1] }));
          parapetRun(K, [-fw / 2, 0.22], [fw / 2, 0.22], EAVE_HEIGHT + 0.1);
        });
        const top = [0, RIDGE_HEIGHT, 0],
          A = [-fw / 2 - 0.05, EAVE_HEIGHT + 0.25, NAVE_HALF + 0.12],
          B = [fw / 2 + 0.05, EAVE_HEIGHT + 0.25, NAVE_HALF + 0.12];
        K.add('lead', new Geo().flat(A, B, top, [0, 1, 1]));
        K.add(
          'snow',
          quadSnow([A[0], A[1] + 0.3, A[2] - 0.1], [B[0], B[1] + 0.3, B[2] - 0.1], top, top, {
            T: 0.4,
            r: 0.25,
            step: 0.5,
            seed: 30,
            retreat: 0.12,
            join: {
              left: [-sin(da / 2) * 0.9, 0.43, cos(da / 2) * 0.9],
              right: [sin(da / 2) * 0.9, 0.43, cos(da / 2) * 0.9]
            }
          })
        );
        // chapel: three-sided bow with its own windows, roof and parapet
        const cR = (cw / 2) * 0.98;
        K.at(placeAt(0, 0, R2 - 0.4), () => {
          for (const q of [-1, 0, 1]) {
            const b = (q * PI) / 3.2,
              fa = 2 * cR * 0.9 * tan(PI / 6.4);
            K.at(placeAt(sin(b) * cR * 0.9, 0, cos(b) * cR * 0.9 - 0.5, { ry: b }), () => {
              gothicWall(
                K,
                rectPts(0, 0, fa, 8.1),
                [{ y: 1.9, w: 1.55, h: 5.4, kf: 1.15, n: 2, deep: 0.4, cell: i + q + 1 }],
                0.5
              );
              corniceCourse(K, fa, 7.95, 1.2, { caps: false });
              corniceCourse(K, fa, 1.5, 1, { caps: false });
              K.put(blindArcadePart(fa - 0.4, 1.1, 3), placeAt(0, 0.25, 0));
              parapetRun(K, [-fa / 2, 0.18], [fa / 2, 0.18], 8.1);
            });
          }
          for (const q of [-1, 1]) {
            const b = (q * PI) / 6.4,
              rr = (cR * 0.9) / cos(PI / 6.4);
            K.at(placeAt(sin(b) * rr, 0, cos(b) * rr - 0.5, { ry: b }), () =>
              buttress(
                K,
                [
                  [4.4, 0.62, 0.8],
                  [8.3, 0.54, 0.62]
                ],
                { pin: 1.35, gab: true }
              )
            );
          }
          const P = q => [sin(q) * cR * 1.0, 8.3, cos(q) * cR * 1.0 - 0.5],
            ap = [0, 10.3, -1.6];
          for (const q of [-1, 0, 1]) {
            const p = P(((q - 0.5) * PI) / 3.2),
              r = P(((q + 0.5) * PI) / 3.2);
            K.add('lead', new Geo().flat(p, r, ap, [0, 1, 0]));
            K.add(
              'snow',
              quadSnow(p, r, ap, ap, {
                T: 0.3,
                r: 0.2,
                step: 0.5,
                seed: 33,
                join: {
                  [q < 1 ? 'right' : 'left']: [
                    sin(((q + (q < 1 ? 0.5 : -0.5)) * PI) / 3.2) * 0.5,
                    0.87,
                    cos(((q + (q < 1 ? 0.5 : -0.5)) * PI) / 3.2) * 0.5
                  ],
                  ...(q === 0 ? { left: [sin((-0.5 * PI) / 3.2) * 0.5, 0.87, cos((0.5 * PI) / 3.2) * 0.5] } : {})
                }
              })
            );
          }
        });
        const rI = [0, 9.7, NAVE_HALF],
          W2 = cw / 2;
        K.add(
          'lead',
          new Geo().quadFlat(
            [-W2, 8.3, R2],
            [W2, 8.3, R2],
            [fw / 2, rI[1], NAVE_HALF],
            [-fw / 2, rI[1], NAVE_HALF],
            [0, 1, 0]
          )
        );
        K.add(
          'snow',
          quadSnow([-W2, 8.3, R2], [W2, 8.3, R2], [fw / 2, rI[1], NAVE_HALF], [-fw / 2, rI[1], NAVE_HALF], {
            T: 0.32,
            r: 0.2,
            step: 0.5,
            seed: 50 + i
          })
        );
        K.add('ashlar', chamferBox(cw, 8.2, 0.5, 0.03), { m: placeAt(0, 4.1, R2 - 0.9) });
      });
    }
    for (let i = 0; i <= n; i++) {
      const a = PI / 2 + i * da;
      K.at(placeAt(0, 0, 0, { ry: a }), () => {
        const r = NAVE_HALF / cos(da / 2);
        K.at(placeAt(0, 0, r - 0.1), () => {
          K.add('ashlar', chamferBox(0.55, EAVE_HEIGHT - 9.4, 0.5, 0.04), {
            m: placeAt(0, (EAVE_HEIGHT + 9.4) / 2, 0.2)
          });
          K.put(pinnaclePart(), placeAt(0, EAVE_HEIGHT + 0.1, 0.18, { s: 0.58 }));
        });
        if (i && i < n) {
          K.at(placeAt(0, 0, 9.5), () =>
            buttress(
              K,
              [
                [4.6, 1.0, 1.4],
                [9.2, 0.9, 1.2],
                [13.4, 0.78, 1.0]
              ],
              { pin: 1.12 }
            )
          );
          K.at(placeAt(0, 0, 0, { ry: -PI / 2 }), () => {
            K.add('ashlar', chamferBox(0.8, 6.6, 0.66, 0.04), { m: placeAt(6.3, 11.6, 0) });
            K.put(pinnaclePart(), placeAt(6.3, 14.9, 0, { s: 0.7 }));
            flyer(K, r, 13.0, 5.9, 11.3, 0.95);
            flyer(K, r, 16.6, 5.9, 14.8, 0.95);
            flyer(K, 6.7, 11.2, 10, 9.6, 0.9);
            flyer(K, 6.7, 14.3, 10, 12.6, 0.9);
          });
        }
      });
    }
  });
  return late.fitOutCathedral({ K, N, TX, TZ, ZF, cz, chz, chEnd, nave, arm, main, aisleDoor, SILL });
}

/* reached from modules that load before this one */
provide({
  blindArcadePart,
  parapetPart,
  figurinePart
});
