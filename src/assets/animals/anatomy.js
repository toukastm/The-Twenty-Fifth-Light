import {
  CM,
  S,
  TAU,
  bell,
  cellular,
  clamp,
  lerp,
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
import { Chart, Sculpt, castChart } from './sculpt.js';
const { PI, sin, cos, sqrt, abs, min, max, floor, pow } = Math;

/* ======================================================================== *
 * 3. Anatomy: breed sheet (cm) -> sculpt, charts, skeleton, skin weights
 * ======================================================================== */

/** atlas rectangles on a 1024 grid: x, y, w, h (u runs along x, hair direction along y) */
const ATLAS = {
  torso: [0, 0, 448, 576],
  head: [448, 0, 576, 448],
  jaw: [448, 448, 160, 128],
  earL: [608, 448, 208, 128],
  earR: [816, 448, 208, 128],
  legFL: [0, 576, 192, 448],
  legFR: [192, 576, 192, 448],
  legHL: [384, 576, 192, 448],
  legHR: [576, 576, 192, 448],
  tail: [768, 576, 256, 448]
};
/** cells of the small "wet parts" atlas: eye, nose leather, mouth, claw, whisker */
export const WET = {
  eye: [0, 0, 128, 128],
  nose: [128, 0, 128, 128],
  mouth: [0, 128, 128, 128],
  claw: [128, 128, 64, 64],
  white: [192, 128, 64, 64],
  pad: [128, 192, 64, 64]
};

export const DETAIL = {
  high: {
    torso: [44, 46],
    head: [52, 50],
    jaw: [20, 14],
    leg: [26, 26],
    tail: [16, 28],
    ear: [22, 16],
    tufts: 1,
    atlas: 1024,
    eye: [18, 12]
  },
  medium: {
    torso: [32, 34],
    head: [40, 38],
    jaw: [16, 10],
    leg: [20, 22],
    tail: [12, 20],
    ear: [16, 12],
    tufts: 0.55,
    atlas: 512,
    eye: [14, 9]
  },
  low: {
    torso: [22, 24],
    head: [28, 28],
    jaw: [12, 8],
    leg: [14, 17],
    tail: [9, 14],
    ear: [12, 7],
    tufts: 0.2,
    atlas: 512,
    eye: [10, 7]
  }
};

const round = Math.round;
export const TAIL_N = 9; // tail joints

/** scale every number in a nested sheet */
const RATIO = { ky: 1, ay: 1, nsx: 1 }; // entries that are proportions, not lengths
function scaled(v, s, key) {
  if (typeof v === 'number') return RATIO[key] ? v : v * s;
  if (Array.isArray(v)) return v.map(x => scaled(x, s));
  if (v && typeof v === 'object') {
    const o = {};
    for (const k in v) o[k] = scaled(v[k], s, k);
    return o;
  }
  return v;
}

export function buildAnatomy(sheet, detail) {
  const isCat = sheet.type === 'cat';
  let D = DETAIL[detail];
  if (sheet.curl) {
    // wool needs a finer grid to carry its lumps
    const f = (a, k) => a.map(x => round(x * k));
    D = Object.assign({}, D, {
      torso: f(D.torso, 1.5),
      head: f(D.head, 1.25),
      leg: f(D.leg, 1.25),
      tail: f(D.tail, 1.3)
    });
  }
  const b = {},
    raw = sheet.body;
  for (const k in raw) b[k] = scaled(raw[k], CM, k);
  const h = {};
  const HS = sheet.head.s || 1; // overall head size, ears and eyes included
  for (const k in sheet.head)
    if (k !== 's') h[k] = k === 'eye' ? sheet.head[k] : scaled(sheet.head[k], k === 'at' ? CM : CM * HS);
  const L = b.L,
    wy = b.wy,
    ry = b.ry;
  const hc = [0, h.at[0], h.at[1]]; // skull centre
  const sk = h.skull;

  /* ---- trunk and neck -------------------------------------------------- */
  const k = b.k || 0.05 * L + 0.012;
  const trunk = new Sculpt();
  const mid = wy - b.cd * 0.5;
  trunk.ell([0, mid, 0.17 * L], [b.cw, b.cd * 0.5, 0.35 * L], { k });
  trunk.ell([0, lerp(wy, ry, 0.55) - b.ld * 0.5 - (b.dip || 0), -0.11 * L], [b.lw, b.ld * 0.5, 0.33 * L], { k });
  trunk.ell([0, ry - b.pd * 0.5, -0.31 * L], [b.pw, b.pd * 0.5, 0.2 * L], { k });
  if (b.rump)
    trunk.ell([b.pw * 0.42, ry - b.pd * 0.52, -0.39 * L], [b.rump, b.rump * 1.15, b.rump], { k: k * 0.6, sym: 1 });
  trunk.ell([0, wy - b.cd * 0.56, (isCat ? 0.325 : 0.37) * L], [b.cw * 0.74, b.cd * (isCat ? 0.33 : 0.36), 0.135 * L], {
    k
  });
  trunk.cone([0, ry - b.pd * 0.28, -0.3 * L], [0, wy - b.cd * 0.26, 0.22 * L], b.pd * 0.25, b.cd * 0.25, {
    k,
    sx: 1.25
  });
  if (b.belly) trunk.ell([0, wy - b.cd * 0.78, 0], [b.lw * 0.9, b.belly, 0.26 * L], { k });
  const neckBase = [0, wy - b.cd * 0.36, 0.27 * L];
  const neckTop = [0, hc[1] + min(-0.12 * sk[1], 0.8 * sk[1] - b.n1), hc[2] - sk[2] * 0.4]; // stays inside the skull
  trunk.cone(neckBase, neckTop, b.n0, b.n1, { k: k * 0.95, sx: b.nsx || 0.92 });
  if (b.ruff)
    trunk.ell(
      [0, lerp(neckBase[1], neckTop[1], 0.42) - b.ruff * 0.35, lerp(neckBase[2], neckTop[2], 0.5) + b.ruff * 0.25],
      [b.ruff * 0.95, b.ruff, b.ruff * 0.78],
      { k: k * 0.8, pitch: 0.5 }
    );

  /* ---- legs ------------------------------------------------------------ */
  const f = b.f || {},
    hd = b.h || {};
  const sy = wy - 0.6 * b.cd,
    hy = ry - 0.6 * b.pd;
  const fx = f.x || b.cw * 0.72,
    hx = hd.x || b.pw * 0.78;
  const front = {
    S: [fx, sy, 0.285 * L],
    E: [fx * 1.04, f.ey || wy - 1.05 * b.cd, 0.285 * L - 0.12 * sy],
    W: [fx * 0.97, f.wy || 0.265 * sy, 0.285 * L - 0.065 * sy],
    P: [fx * 0.97, 0, 0.285 * L - 0.02 * sy],
    r: f.r,
    sh: f.sh,
    paw: f.paw
  };
  const hind = {
    S: [hx * 0.9, hy, -0.31 * L],
    E: [hx * 1.08, hy * (hd.ky || 0.655), -0.31 * L + 0.12 * hy],
    W: [hx, hy * (hd.ay || 0.335), -0.31 * L - 0.245 * hy],
    P: [hx, 0, -0.31 * L - 0.185 * hy],
    r: hd.r,
    sh: hd.th,
    paw: hd.paw || f.paw,
    hind: true
  };
  // flank fold: the skin that ties the belly to the front of the thigh
  trunk.cone(
    [b.pw * 0.5, ry - b.pd * 0.66, -0.17 * L],
    [hx * 0.98, lerp(hind.E[1], hind.S[1], 0.42), hind.E[2] - hind.sh[2] * 0.3],
    b.pd * 0.25,
    hind.r[1] * 0.75,
    { k: k * 0.9, sx: 0.75, sym: 1 }
  );
  const legSculpt = g => {
    const s = new Sculpt(),
      kk = g.r[1] * 0.9;
    const [pw, ph, pl] = g.paw;
    const c = vmix(g.S, g.E, g.hind ? 0.24 : 0.45);
    const back = g.hind ? -g.sh[2] * 0.28 : -g.sh[2] * 0.1;
    s.ell([c[0], c[1], c[2] + back], g.sh, { k: kk, pitch: g.hind ? -0.35 : 0.3 });
    s.cone(vmix(g.S, g.E, g.hind ? 0.45 : 0.6), g.E, g.r[0] * (g.hind ? 1.15 : 1), g.r[1] * (g.hind ? 1.0 : 1.08), {
      k: kk * 1.8,
      sx: 0.82
    });
    s.cone(g.E, g.W, g.r[1], g.r[2], { k: kk * 1.4, sx: 0.86 });
    if (g.hind)
      s.cone(
        [g.E[0], g.E[1] * 0.96, g.E[2] - g.r[1] * 0.7],
        [g.W[0], g.W[1] * 1.05, g.W[2] - g.r[2] * 0.25],
        g.r[1] * 0.9,
        g.r[2] * 0.62,
        { k: kk, sx: 0.7 }
      );
    const toe = [g.P[0], ph * 0.75, g.P[2] - pl * 0.05];
    s.cone(g.W, toe, g.r[2] * (g.hind ? 0.94 : 1.04), g.r[3], { k: g.r[2] * 0.7 });
    s.ell([g.P[0], ph * 0.52, g.P[2] + pl * 0.1], [pw * 0.94, ph * 0.94, pl * 0.82], { k: ph * 0.7 });
    const tx = [-0.66, -0.23, 0.23, 0.66],
      tz = [0.42, 0.64, 0.64, 0.42];
    for (let i = 0; i < 4; i++)
      s.ell([g.P[0] + tx[i] * pw, ph * 0.44, g.P[2] + tz[i] * pl], [pw * 0.31, ph * 0.64, pl * 0.4], { k: ph * 0.16 });
    return s;
  };
  const frontSculpt = legSculpt(front),
    hindSculpt = legSculpt(hind);

  /* ---- head ------------------------------------------------------------ */
  const mz = h.muzzle; // [length beyond skull, w0, w1, h0, h1, y0, y1]
  const tipZ = hc[2] + sk[2] + mz[0];
  const my = z => hc[1] + lerp(mz[5], mz[6], sat((z - hc[2] - sk[2] * 0.4) / (tipZ - hc[2] - sk[2] * 0.4)));
  const hk = h.k || sk[1] * 0.28;
  const skullS = new Sculpt();
  skullS.ell(hc, sk, { k: hk });
  if (h.brow)
    skullS.ell([h.brow[0], hc[1] + h.brow[1], hc[2] + h.brow[2]], [h.brow[3], h.brow[4], h.brow[5]], {
      k: hk * 0.7,
      sym: 1
    });
  if (h.cheek)
    skullS.ell([h.cheek[0], hc[1] + h.cheek[1], hc[2] + h.cheek[2]], [h.cheek[3], h.cheek[4], h.cheek[5]], {
      k: hk,
      sym: 1
    });
  skullS.cone([0, my(hc[2] + sk[2] * 0.4), hc[2] + sk[2] * 0.4], [0, my(tipZ), tipZ - mz[4]], mz[3], mz[4], {
    k: h.mk || hk * 0.9,
    sx: mz[1] / mz[3]
  });
  skullS.ell([0, my(tipZ) - mz[4] * 0.1, tipZ - mz[4] * 1.1], [mz[2], mz[4] * 0.95, mz[4] * 1.15], { k: hk * 0.5 });
  if (h.flews)
    skullS.ell([h.flews[0], my(tipZ) + h.flews[1], tipZ - h.flews[2]], [h.flews[3], h.flews[4], h.flews[5]], {
      k: hk * 0.35,
      sym: 1
    });
  if (h.crown) skullS.ell([0, hc[1] + h.crown[0], hc[2] + h.crown[1]], [h.crown[2], h.crown[3], h.crown[4]], { k: hk });

  const jw = h.jaw; // [back z offset, front z offset from tip, y drop, w, r0, r1]
  const jawS = new Sculpt();
  const jawA = [0, my(hc[2]) - jw[2] * 0.8, hc[2] + jw[0]],
    jawB = [0, my(tipZ) - jw[2], tipZ - jw[1]];
  jawS.cone(jawA, jawB, jw[4], jw[5], { k: 0.004, sx: jw[3] / jw[5] });

  /* ---- skeleton -------------------------------------------------------- */
  const bones = [];
  const index = {};
  const bone = (name, parent, p, q) => {
    index[name] = bones.length;
    bones.push({ name, parent: parent === null ? -1 : index[parent], p, q: q || null });
  };
  const axisPts = [
    [hc[1] - sk[1] * 0.1, hc[2] - sk[2] * 0.15],
    [lerp(neckTop[1], neckBase[1], 0.42), lerp(neckTop[2], neckBase[2], 0.3)],
    [neckBase[1] - b.cd * 0.05, neckBase[2] - 0.01 * L],
    [wy - b.cd * 0.5, 0.11 * L],
    [lerp(wy, ry, 0.5) - b.ld * 0.5 - (b.dip || 0), -0.11 * L],
    [ry - b.pd * 0.5, -0.29 * L]
  ];
  const axis = [];
  for (let i = 0; i <= 200; i++) axis.push(spline(axisPts, i / 200));
  const arc = [0];
  for (let i = 1; i <= 200; i++)
    arc.push(arc[i - 1] + Math.hypot(axis[i][0] - axis[i - 1][0], axis[i][1] - axis[i - 1][1]));
  const total = arc[200];
  const atZ = z => {
    let best = 0,
      d = 9;
    for (let i = 0; i <= 200; i++) {
      const e = abs(axis[i][1] - z);
      if (e < d) {
        d = e;
        best = i;
      }
    }
    return best;
  };
  const iSp1 = atZ(-0.15 * L),
    iSp2 = atZ(-0.01 * L),
    iCh = atZ(0.13 * L),
    iN1 = atZ(0.27 * L);
  const iHd = atZ(hc[2] - sk[2] * 0.55);
  const iN2 = round((iN1 + iHd) / 2);
  const ap = i => [0, axis[i][0], axis[i][1]];
  bone('pelvis', null, ap(200));
  bone('spine1', 'pelvis', ap(iSp1));
  bone('spine2', 'spine1', ap(iSp2));
  bone('breath', 'spine2', [0, mid, 0.1 * L]);
  bone('chest', 'spine2', ap(iCh));
  bone('neck1', 'chest', ap(iN1));
  bone('neck2', 'neck1', ap(iN2));
  bone('head', 'neck2', [0, hc[1] - sk[1] * 0.3, hc[2] - sk[2] * 0.5]);
  bone('jaw', 'head', [0, jawA[1] + jw[4] * 0.6, jawA[2] + jw[4] * 0.2]);
  bone('tongue', 'jaw', [0, jawB[1] + jw[5] * 0.75, lerp(jawA[2], jawB[2], isCat ? 0.45 : 0.4)]);
  for (const [pre, g, par] of [
    ['f', front, 'chest'],
    ['h', hind, 'pelvis']
  ])
    for (const sd of [1, -1]) {
      const n = pre + (sd > 0 ? 'L' : 'R'),
        m = p => [p[0] * sd, p[1], p[2]];
      bone(n + '1', par, m(g.S));
      bone(n + '2', n + '1', m(g.E));
      bone(n + '3', n + '2', m(g.W));
      bone(n + '4', n + '3', m([g.P[0], g.paw[1] * 0.8, g.P[2] - g.paw[2] * 0.1]));
    }

  /* ---- charts ---------------------------------------------------------- */
  const charts = [];
  const W = (...a) => a.filter(x => x[1] > 0.004).map(x => [index[x[0]], x[1]]);

  // trunk: from inside the skull, down the neck, along the back, closed over the rump
  {
    const [nu, ns] = D.torso;
    const st = [];
    const cap = max(5, round(ns * 0.2)),
      dome = 3,
      tube = ns + 1 - cap - dome;
    const i9 = 9,
      T0 = vnorm([0, axis[i9][0] - axis[0][0], axis[i9][1] - axis[0][1]]);
    for (let j = 0; j < dome; j++)
      st.push({ o: [0, axis[0][0], axis[0][1]], t: T0, tilt: PI - (PI / 2) * (j / dome) - 0.01, a: 0 });
    for (let j = 0; j < tube; j++) {
      const a = pow(j / (tube - 1), 0.94) * total;
      let i = 0;
      while (i < 199 && arc[i + 1] < a) i++;
      const t = clamp((a - arc[i]) / (arc[i + 1] - arc[i] || 1), 0, 1);
      const i0 = max(i - 9, 0),
        i1 = min(i + 9, 200);
      const T = vnorm([0, axis[i1][0] - axis[i0][0], axis[i1][1] - axis[i0][1]]);
      st.push({
        o: [0, lerp(axis[i][0], axis[i + 1][0], t), lerp(axis[i][1], axis[i + 1][1], t)],
        t: T,
        tilt: PI / 2,
        a
      });
    }
    const last = st[st.length - 1];
    for (let j = 1; j <= cap; j++)
      st.push({
        o: last.o,
        t: vnorm(vmix(last.t, [0, 0, -1], j / cap)),
        tilt: (PI / 2) * (1 - pow(j / cap, 0.9) * 0.985),
        a: total + 0.02 * j
      });
    const chart = new Chart('torso', nu, ns, ATLAS.torso);
    const shade = new Sculpt().join(trunk);
    const mirrorJoin = s => {
      const m = new Sculpt();
      for (let i = 0; i < s.data.length; i += 14) {
        const r = s.data.slice(i, i + 14);
        r[3] = -r[3];
        if (r[0] === 1) r[6] = -r[6];
        m.data.push(...r);
      }
      m.n = s.n;
      return m;
    };
    const legs = new Sculpt()
      .join(frontSculpt)
      .join(mirrorJoin(frontSculpt))
      .join(hindSculpt)
      .join(mirrorJoin(hindSculpt));
    for (let i = 0; i < legs.data.length; i += 14) legs.data[i + 1] = max(legs.data[i + 1], 0.35 * k);
    shade.join(legs);
    const swell = sheet.curl ? curlSwell(sheet.curl * CM, 0.85) : null;
    castChart(chart, trunk, st, { shade, swell, eps: 0.006, aoReach: 0.05 });
    const cuts = [
      ['spine1', arc[iSp1]],
      ['spine2', arc[iSp2]],
      ['chest', arc[iCh]],
      ['neck1', arc[iN1]],
      ['neck2', arc[iN2]],
      ['head', arc[iHd]]
    ];
    const soft = [0.075, 0.07, 0.06, 0.05, 0.035, 0.03].map(x => x * total);
    chart.skin = (i, j) => {
      const a = st[j].a;
      const c = cuts.map((q, n) => 1 - S(q[1] - soft[n], q[1] + soft[n], a));
      for (let n = 1; n < c.length; n++) c[n] = min(c[n], c[n - 1]);
      const p = chart.get(i, j);
      const br = 0.75 * bell(p[2], 0.09 * L, 0.17 * L);
      const w2 = c[1] - c[2],
        w3 = c[2] - c[3];
      return W(
        ['pelvis', 1 - c[0]],
        ['spine1', c[0] - c[1]],
        ['spine2', w2 * (1 - br)],
        ['breath', (w2 + w3) * br],
        ['chest', w3 * (1 - br)],
        ['neck1', c[3] - c[4]],
        ['neck2', c[4] - c[5]],
        ['head', c[5]]
      );
    };
    chart.neck = st.map(s => clamp((arc[iN1] - s.a) / (arc[iN1] - arc[iHd]), -1, 1.2)); // 0 withers .. 1 skull
    chart.stations = st;
    charts.push(chart);
    chart.shade = shade;
  }
  const torso = charts[0];

  // legs: horizontal slices, so steep hocks never fold the skin
  const legChart = (g, id, rect) => {
    const [nu, ns] = D.leg;
    const s = g.hind ? hindSculpt : frontSculpt;
    const ph = g.paw[1];
    const xAt = y =>
      y > g.E[1]
        ? lerp(g.E[0], g.S[0], sat((y - g.E[1]) / (g.S[1] - g.E[1])))
        : y > g.W[1]
          ? lerp(g.W[0], g.E[0], (y - g.W[1]) / (g.E[1] - g.W[1]))
          : g.W[0];
    const zGuess = y =>
      y > g.E[1]
        ? lerp(g.E[2], g.S[2], sat((y - g.E[1]) / (g.S[1] - g.E[1])))
        : y > g.W[1]
          ? lerp(g.W[2], g.E[2], (y - g.W[1]) / (g.E[1] - g.W[1]))
          : lerp(g.P[2], g.W[2], y / g.W[1]);
    const centre = y => {
      const x = xAt(y),
        z0 = zGuess(y);
      let best = [z0, 0],
        open = null;
      for (let z = z0 - 0.16; z <= z0 + 0.16; z += 0.0015) {
        const inside = s.at(x, y, z) < 0;
        if (inside && open === null) open = z;
        if ((!inside || z + 0.0015 > z0 + 0.16) && open !== null) {
          if (z - open > best[1]) best = [(z + open) / 2, z - open];
          open = null;
        }
      }
      return [x, y, best[0]];
    };
    const top = lerp(g.S[1], g.E[1], 0.28),
      low = ph * 0.8;
    const nTop = max(3, round(ns * 0.16)),
      nBot = max(4, round(ns * 0.22)),
      nMid = ns + 1 - nTop - nBot;
    const st = [];
    const oTop = centre(top),
      oBot = centre(low);
    for (let j = 0; j < nTop; j++)
      st.push({ o: oTop, t: [0, -1, 0], tilt: PI - (PI / 2) * (j / nTop) * 0.98 - 0.02, y: top + 0.02 });
    for (let j = 0; j < nMid; j++) {
      const y = lerp(top, low, pow(j / (nMid - 1), 0.92));
      st.push({ o: centre(y), t: [0, -1, 0], tilt: PI / 2, y });
    }
    for (let j = 1; j <= nBot; j++)
      st.push({ o: oBot, t: [0, -1, 0], tilt: (PI / 2) * (1 - pow(j / nBot, 0.85)) + 0.001, y: low * (1 - j / nBot) });
    const chart = new Chart(id, nu, ns, rect, { part: g.hind ? 'legH' : 'legF', side: 1 });
    const shade = new Sculpt().join(s); // blend shading into the trunk so no crease shows
    const t2 = new Sculpt().join(trunk);
    for (let i = 0; i < t2.data.length; i += 14) t2.data[i + 1] = max(t2.data[i + 1], 0.03);
    shade.join(t2);
    const swell = sheet.curl ? curlSwell(sheet.curl * CM * 0.9, 0.8, ph * 1.1) : null;
    castChart(chart, s, st, { shade, swell, turn: PI, floor: true, far: 0.2, eps: 0.003, aoReach: 0.03 });
    const pre = g.hind ? 'h' : 'f';
    const wE = (g.S[1] - g.E[1]) * 0.3,
      wW = (g.E[1] - g.W[1]) * 0.2,
      wP = ph * 0.55;
    chart.skinY = (y, sd) => {
      const c1 = 1 - S(g.E[1] - wE, g.E[1] + wE, y),
        c2 = min(c1, 1 - S(g.W[1] - wW, g.W[1] + wW, y)),
        c3 = min(c2, 1 - S(ph * 1.15 - wP, ph * 1.15 + wP, y));
      const n = pre + (sd > 0 ? 'L' : 'R');
      return W([n + '1', 1 - c1], [n + '2', c1 - c2], [n + '3', c2 - c3], [n + '4', c3]);
    };
    chart.skin = (i, j) => chart.skinY(chart.pos[chart.idx(i, j) * 3 + 1], 1);
    chart.top = g.S[1];
    return chart;
  };
  for (const [g, id] of [
    [front, 'legF'],
    [hind, 'legH']
  ]) {
    const l = legChart(g, id + 'L', ATLAS[id + 'L']);
    const r = l.mirrored(id + 'R', ATLAS[id + 'R']);
    r.top = l.top;
    r.skin = (i, j) => l.skinY(r.pos[r.idx(i, j) * 3 + 1], -1);
    charts.push(l, r);
  }

  // head: one skin from the nose tip over the skull
  const headShade = new Sculpt().join(skullS);
  headShade.cone(neckBase, vmix(neckBase, neckTop, 0.8), b.n0 * 0.9, b.n1 * 0.85, { k: 0.02 });
  {
    const [nu, ns] = D.head;
    const short = mz[0] < sk[2] * 0.75;
    const zF = short ? hc[2] + sk[2] * 0.25 : tipZ - mz[4] * 1.15,
      zB = hc[2] - sk[2] * 0.12;
    const yF = short ? lerp(hc[1], my(zF), 0.75) : my(zF);
    const nF = round(ns * (short ? 0.5 : 0.28)),
      nB = round(ns * 0.2),
      nM = ns + 1 - nF - nB;
    const st = [];
    for (let j = 0; j < nF; j++)
      st.push({ o: [0, yF, zF], t: [0, 0, -1], tilt: PI - (PI / 2) * pow(j / nF, short ? 0.9 : 0.8) - 0.004 });
    for (let j = 0; j < nM; j++) {
      const t = j / (nM - 1),
        z = lerp(zF, zB, t);
      st.push({ o: [0, lerp(yF, hc[1], S(0, 1, t)), z], t: [0, 0, -1], tilt: PI / 2 });
    }
    for (let j = 1; j <= nB; j++) st.push({ o: [0, hc[1], zB], t: [0, 0, -1], tilt: (PI / 2) * (1 - j / nB) + 0.001 });
    const chart = new Chart('head', nu, ns, ATLAS.head);
    const eyeZ = hc[2];
    const swell = sheet.curl
      ? (() => {
          const c = curlSwell(sheet.curl * CM * 0.85, 0.75);
          return p => c(p) * S(tipZ - 0.2 * mz[0], eyeZ + sk[2] * 0.2, p[2]);
        })()
      : null;
    castChart(chart, skullS, st, { shade: headShade, swell, eps: 0.0022, aoReach: 0.016 });
    chart.skin = () => W(['head', 1]);
    charts.push(chart);
  }
  const head = charts[charts.length - 1];
  {
    const [nu, ns] = D.jaw;
    const st = [],
      o1 = [0, jawB[1], jawB[2]],
      n1 = round(ns * 0.4);
    for (let j = 0; j < n1; j++) st.push({ o: o1, t: [0, 0, -1], tilt: PI - (PI / 2) * (j / n1) - 0.004 });
    for (let j = 0; j <= ns - n1; j++) st.push({ o: vmix(jawB, jawA, j / (ns - n1)), t: [0, 0, -1], tilt: PI / 2 });
    const chart = new Chart('jaw', nu, ns, ATLAS.jaw);
    castChart(chart, jawS, st, { eps: 0.002, aoReach: 0.01 });
    chart.ao.fill(0.88);
    chart.skin = () => W(['jaw', 1]);
    charts.push(chart);
  }

  // tail: lofted along its own curve
  {
    const t = sheet.tail,
      [nu, ns] = D.tail;
    const base = [0, (t.y || 0) * CM + ry - b.pd * 0.2, (t.z || 0) * CM - 0.425 * L];
    const pts = t.path.map(p => [(p[2] || 0) * CM, p[0] * CM, p[1] * CM]);
    const at = s => {
      const p = spline(pts, s);
      return vadd(base, p, 1);
    };
    const nB = TAIL_N;
    let tailLen = 0;
    for (let i = 0; i < 40; i++) tailLen += vlen(vsub(at((i + 1) / 40), at(i / 40)));
    for (let i = 0; i < nB; i++) bone('tail' + (i + 1), i ? 'tail' + i : 'pelvis', at(i / nB));
    const chart = new Chart('tail', nu, ns, ATLAS.tail);
    let up = null;
    for (let j = 0; j <= ns; j++) {
      const s = j / ns,
        c = at(min(s, 0.999));
      const T = vnorm(vsub(at(min(s + 0.02, 1)), at(max(s - 0.02, 0))));
      if (!up) up = vnorm(vcross(T, [1, 0, 0]));
      up = vnorm(vadd(up, T, -vdot(up, T)));
      const X = vcross(up, T);
      let prof = spline(
        t.r.map(r => [r * CM]),
        s
      )[0];
      const rest = (1 - s) * tailLen,
        cap = t.r[t.r.length - 1] * CM; // rounded tip
      if (rest < cap) prof = sqrt(max(prof * prof * (1 - pow(1 - rest / cap, 2)), 1e-8));
      for (let i = 0; i <= nu; i++) {
        const a = (TAU * i) / nu,
          dx = sin(a),
          dy = -cos(a);
        let r = prof;
        if (sheet.curl)
          r +=
            curlSwell(
              sheet.curl * CM,
              0.9
            )([
              c[0] + (X[0] * dx + up[0] * dy) * r,
              c[1] + (X[1] * dx + up[1] * dy) * r,
              c[2] + (X[2] * dx + up[2] * dy) * r
            ]) *
            S(0.3, 0.5, s) *
            S(0, cap * 0.8, rest);
        chart.set(i, j, [
          c[0] + (X[0] * dx + up[0] * dy) * r,
          c[1] + (X[1] * dx + up[1] * dy) * r,
          c[2] + (X[2] * dx + up[2] * dy) * r
        ]);
      }
    }
    chart.gridNormals().measure();
    chart.tailAt = at;
    chart.skin = (i, j) => {
      const x = clamp((j / ns) * nB - 0.5, 0, nB - 1),
        n = min(floor(x), nB - 2),
        w = x - n;
      const w0 = (j / ns) * nB < 0.6 ? 0.45 * (1 - ((j / ns) * nB) / 0.6) : 0;
      return W(['pelvis', w0], ['tail' + (n + 1), (1 - w) * (1 - w0)], ['tail' + (n + 2), w * (1 - w0)]);
    };
    charts.push(chart);
  }

  // ears: closed, cupped leaves with a true inner face
  {
    const e = sheet.ear,
      [nu, ns] = D.ear;
    const EC = CM * HS,
      base = [e.base[0] * EC, hc[1] + e.base[1] * EC, hc[2] + e.base[2] * EC];
    const pts = e.path.map(p => scaled(p, EC));
    const at = s => vadd(base, spline(pts, s), 1);
    for (const sd of [1, -1]) {
      const n = sd > 0 ? 'earL' : 'earR';
      const m = p => [p[0] * sd, p[1], p[2]];
      bone(n + '1', 'head', m(at(0.04)));
      bone(n + '2', n + '1', m(at(e.hinge || 0.42)));
    }
    const chart = new Chart('earL', nu, ns, ATLAS.earL, { part: 'ear', side: 1 });
    let F = vnorm(e.face);
    const rd = e.round || 0.9; // where the rounded ear tip begins
    for (let j = 0; j <= ns; j++) {
      const s = j / ns;
      const T = vnorm(vsub(at(min(s + 0.03, 1)), at(max(s - 0.03, 0))));
      const c = vadd(at(s), T, -1.1 * EC * S(0.2, 0, s)); // root sits well inside the skull
      F = vnorm(vadd(F, T, -vdot(F, T)));
      const X = vcross(T, F);
      const w =
        max(
          spline(
            e.w.map(x => [x * EC]),
            s
          )[0],
          0.0004
        ) * (s > rd ? sqrt(max(1 - pow((s - rd) / (1 - rd), 2), 0.004)) : 1);
      const th = e.th * EC * lerp(1, 0.45, s) * (j === ns ? 0.3 : 1),
        cup = lerp(e.cup[0], e.cup[1], s);
      for (let i = 0; i <= nu; i++) {
        const a = (TAU * i) / nu,
          x = cos(a),
          y = sin(a) * th + cup * w * (x * x - 0.35);
        chart.set(i, j, [
          c[0] + X[0] * x * w + F[0] * y,
          c[1] + X[1] * x * w + F[1] * y,
          c[2] + X[2] * x * w + F[2] * y
        ]);
      }
    }
    chart.gridNormals();
    {
      const q = chart.idx(round(nu * 0.75), round(ns * 0.5)) * 3;
      if (chart.nrm[q] * F[0] + chart.nrm[q + 1] * F[1] + chart.nrm[q + 2] * F[2] > 0) {
        chart.flip = true;
        chart.gridNormals();
      }
    }
    for (let j = 0; j <= ns; j++)
      for (let i = 0; i <= nu; i++) {
        const inner = S(0.1, 0.6, sin((TAU * i) / nu));
        chart.ao[chart.idx(i, j)] = lerp(1, lerp(0.62, 1, S(0, 0.6, j / ns)), inner);
      }
    chart.measure();
    const hinge = e.hinge || 0.42;
    const skin = n => (i, j) => {
      const c = S(hinge - 0.28, hinge + 0.28, j / ns);
      return W([n + '1', 1 - c], [n + '2', c]);
    };
    chart.skin = skin('earL');
    const r = chart.mirrored('earR', ATLAS.earR);
    r.skin = skin('earR');
    charts.push(chart, r);
  }

  /* ---- eyes: position them on the finished skull ----------------------- */
  const ey = sheet.head.eye; // { dir, r, look, slant, open:[up,low] }
  const er = ey.r * CM * HS;
  const dir = vnorm([ey.dir[0] * sk[0], ey.dir[1] * sk[1], ey.dir[2] * sk[2]]);
  const hit = skullS.march(hc, dir, 0.3);
  const surf = vadd(hc, dir, hit);
  const look = vnorm(
    vmix(
      skullS.normal(surf[0], surf[1], surf[2], 0.004),
      vnorm(ey.look || [0.3, 0.05, 1]),
      ey.front === undefined ? 0.45 : ey.front
    )
  );
  const eyeC = vadd(surf, look, -er * (ey.sink === undefined ? 0.5 : ey.sink));
  const eyes = [1, -1].map(sd => {
    const z = [look[0] * sd, look[1], look[2]];
    let x = vnorm(vcross([0, 1, 0], z)),
      y = vcross(z, x);
    const a = (ey.slant || 0) * sd; // outer corner up
    const x2 = vnorm(vadd([x[0] * cos(a), x[1] * cos(a), x[2] * cos(a)], y, sin(a)));
    const y2 = vcross(z, x2);
    const c = [eyeC[0] * sd, eyeC[1], eyeC[2]];
    const n = sd > 0 ? 'L' : 'R';
    bone('eye' + n, 'head', c, [x2, y2, z]);
    bone('lid' + n, 'eye' + n, c);
    return { c, x: x2, y: y2, z, sd, n };
  });

  /* nose sits on the muzzle tip */
  const noseY = my(tipZ) + (h.nose[3] || 0);
  const nz = skullS.march([0, noseY, tipZ - mz[4] * 1.2], [0, 0, 1], 0.2) + tipZ - mz[4] * 1.2;

  return {
    sheet,
    isCat,
    D,
    L,
    wy,
    ry,
    b,
    h,
    hc,
    sk,
    mz,
    tipZ,
    my,
    charts,
    torso,
    head,
    bones,
    index,
    front,
    hind,
    eyes,
    er,
    eyeSheet: ey,
    nose: [0, noseY, nz - h.nose[2] * (isCat ? 0.25 : 0.42)],
    jawA,
    jawB,
    jw,
    skullS,
    axis,
    arc,
    iN1,
    iN2,
    iHd,
    total
  };
}

/** worley-lump displacement used by curly coats */
function curlSwell(size, amount, fadeY) {
  const f = 1 / size;
  return p => {
    const d = cellular(p[0] * f, p[1] * f, p[2] * f);
    const lump = (0.62 - d) * size * 0.85 * amount;
    return fadeY ? lump * S(fadeY * 0.6, fadeY * 1.5, p[1]) : lump;
  };
}
