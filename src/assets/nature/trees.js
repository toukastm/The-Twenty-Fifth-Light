import * as THREE from 'three';
import { Geo, Kit, TAU, clamp, hash2, lerp, part, placeAt, rng, vec3 } from '../core/geometry.js';
import { cardGeo, cardMatrix, growConifer, snowLoafPart, taperedTube } from '../parts/greenery.js';
import { finishUserData } from '../parts/facade.js';
const { PI, sin, cos, min, max, floor, round, pow } = Math;

/* ---------- Trees ---------- */
const SPRUCE = {
  // habit of each spruce
  old: { H: 17, R: 3.7, cb: 1.3, droop: 0.82, hang: 0.3, fan: 0.33, pow: 0.92, per: 6, seed: 21 },
  spire: { H: 14.5, R: 2.1, cb: 0.9, droop: 1.0, hang: 0.34, fan: 0.42, pow: 0.72, per: 5, seed: 22, rise: 0 },
  broad: { H: 10.5, R: 2.9, cb: 0.6, droop: 0.66, hang: 0.24, fan: 0.34, pow: 0.95, per: 6, seed: 23 },
  young: { H: 5.6, R: 1.75, cb: 0.2, droop: 0.4, hang: 0.15, fan: 0.34, pow: 0.95, per: 6, seed: 24, rise: 0.2 },
  sapling: { H: 2.7, R: 0.95, cb: 0.08, droop: 0.22, hang: 0.08, fan: 0.36, pow: 1, per: 6, seed: 25, rise: 0.28 }
};

/** snow-laden Norway spruce. lod 0 = sprays, 1 = boughs, 2 = distant */
const spruceTree = (kind, lod = 0) =>
  part(`spruce-${kind}-${lod}`, k => {
    const S = SPRUCE[kind],
      z = pow(S.H / 10, 0.45),
      g = growConifer({
        ...S,
        seed: S.seed + lod * 3,
        spray: 1.02 * z,
        sec: 0.37 * z,
        tip: 0.85 * z,
        whorl: (lod ? (lod === 1 ? 0.56 : 0.82) : 0.62) * z,
        per: lod === 2 ? 5 : S.per,
        card: lod > 0
      });
    const tr = [],
      rd = [],
      n = lod ? 5 : 12;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      tr.push([((0.05 * S.H) / 10) * sin(t * 3 + S.seed), t * S.H * 0.97, ((0.04 * S.H) / 10) * sin(t * 4 + 1)]);
      rd.push(lerp(0.017 * S.H + 0.02, 0.012, pow(t, 0.85)) + 0.012 * S.H * Math.exp(-t * S.H * 1.8));
    }
    k.add('barkSpruce', taperedTube(tr, rd, lod ? 5 : 12, 0.8));
    if (!lod)
      for (const b of g.B)
        if (b.L > 0.8)
          k.add(
            'barkSpruce',
            taperedTube(
              b.pts.filter((_, i) => i % 2 === 0),
              [1, 0.7, 0.42, 0.2, 0.08].map(q => q * (0.01 + b.L * 0.012)),
              4,
              0.5
            )
          );
    if (!lod)
      for (const b of g.B)
        for (const t of [0.3, 0.55, 0.8])
          if (b.L > 0.55 && keepsSnow(t, b)) {
            const s = lerp(0.7, 2.3, clamp(b.L / 3.6));
            k.put(
              snowLoafPart(((b.y * 7) | 0) % 3),
              cardMatrix(b.at(t).add(vec3(0, 0.03 * s, 0)), b.tan(t), 0, s * (1 - t * 0.25))
            );
          }
    const geo = v =>
      lod === 2
        ? crossedSheets(cardGeo([v, 1], { rows: 2, cross: 0, arch: 0.55 }), 0.9)
        : lod === 1
          ? cardGeo([v, 1], { rows: 3, arch: 0.5, cross: 0.8, crossA: 1.0 })
          : cardGeo([v, 0], { rows: 2, arch: 0.4, cross: 0.72 });
    k.baked = { key: 'foliage', F: g.F, G: [geo(0), geo(1)] };
  });
const keepsSnow = (t, b) => hash2((b.y * 97) | 0, (t * 31 + b.a * 7) | 0) < 0.6;

/** two copies of a sheet rolled ±a — reads from every side with few triangles */
const crossedSheets = (g, a) => {
  const o = new Geo();
  for (const s of [-1, 1]) {
    const c = cos(a * s),
      q = sin(a * s);
    for (let i = 0; i < g.count; i++) {
      const x = g.p[i * 3],
        y = g.p[i * 3 + 1],
        n = g.n[i * 3],
        m = g.n[i * 3 + 1];
      o.p.push(x * c - y * q, x * q + y * c, g.p[i * 3 + 2]);
      o.n.push(n * c - m * q, n * q + m * c, g.n[i * 3 + 2]);
    }
    o.t.push(...g.t);
  }
  return o;
};

/** recursive broadleaf skeleton: da Vinci tapers, tropism, frost-fringed twig cards at the ends */
function growBroadleaf(k, p, lod) {
  const r = rng(p.seed + lod),
    F = [],
    mat = p.bark,
    out = [];
  const tone = () => {
    const c = r(0.8, 1.15);
    return [c, c, c];
  };
  const grow = (p0, d0, len, rad, lvl) => {
    const C = p.lv[lvl],
      last = lvl === p.lv.length - 1,
      n = [9, 6, 4, 3][lvl],
      pts = [p0.clone()],
      rr = [rad],
      dirs = [d0.clone()];
    let d = d0.clone(),
      q = p0.clone();
    const ends = C.end ?? 0.28;
    for (let i = 1; i <= n; i++) {
      d.add(vec3(r(-1, 1), r(-1, 1), r(-1, 1)).multiplyScalar(C.wob));
      d.y += C.grav;
      d.normalize();
      q = q.clone().addScaledVector(d, len / n);
      pts.push(q);
      dirs.push(d.clone());
      rr.push(rad * lerp(1, ends, pow(i / n, 0.8)));
    }
    if (lvl === 0) {
      rr[0] *= 1.5;
      rr[1] *= 1.08;
    }
    if (!(lod && lvl > 1) && !(lod === 2 && lvl > 0)) {
      const st = lod && lvl ? 2 : 1,
        f = pts.filter((_, i) => i % st === 0 || i === n),
        fr = rr.filter((_, i) => i % st === 0 || i === n);
      k.add(
        mat,
        taperedTube(
          f.map(v => v.toArray()),
          fr,
          [lod ? 6 : 14, lod ? 4 : 7, 5, 3][lvl],
          p.tile || 0.8,
          lvl ? null : (a, t) => 1 + 0.14 * Math.exp(-t * 22) * cos(a * 4)
        )
      );
    }
    const at = t => {
      const f = t * n,
        i = min(n - 1, floor(f));
      return [pts[i].clone().lerp(pts[i + 1], f - i), dirs[min(n, i + 1)], lerp(rr[i], rr[i + 1], f - i)];
    };
    if (!last) {
      let az = r(TAU);
      const m = max(1, round(C.n * (lod === 2 ? 0.5 : lod ? 0.75 : 1)));
      for (let i = 0; i < m; i++) {
        const t = lerp(C.from, 1, (i + r(0.1, 0.9)) / m),
          [pp, dd, ra] = at(t);
        az += 2.39996;
        const ax = vec3(sin(az), 0, cos(az));
        ax.addScaledVector(dd, -ax.dot(dd)).normalize();
        const an = lerp(C.ang[0], C.ang[1], r()) * (1 - t * 0.25),
          nd = dd.clone().multiplyScalar(cos(an)).addScaledVector(ax, sin(an)).normalize();
        grow(
          pp,
          nd,
          len * C.kid * (C.taper ? pow(1.06 - t, C.taper) : lerp(1, 0.62, t)) * r(0.78, 1.16),
          min(ra * 0.74, rad * C.krad),
          lvl + 1
        );
      }
    }
    const tw = p.twig,
      card = (pp, dd, s) => {
        const dir = dd.clone();
        if (p.weep) {
          dir.multiplyScalar(0.34);
          dir.y -= 1;
          dir.normalize();
        }
        F.push({ m: cardMatrix(pp, dir, r(-PI, PI), s), p: pp, c: tone(), k: 0 });
      };
    if (last || (lod && lvl === p.lv.length - 2)) {
      const e = last && !lod ? 1 : lod === 2 ? 2.5 : 1.75,
        m = last ? p.cards : 2;
      for (let i = 0; i < m; i++) {
        const [pp, dd] = at(lerp(0.25, 1, (i + 1) / m));
        card(
          pp,
          dd
            .clone()
            .add(vec3(r(-0.4, 0.4), r(-0.25, 0.4), r(-0.4, 0.4)))
            .normalize(),
          tw * e * r(0.8, 1.2)
        );
      }
    }
    out.push(len);
  };
  for (let i = 0; i < (p.stems || 1); i++) {
    const a = i * 2.1 + p.seed,
      q = (p.stems || 1) > 1 ? 0.16 : 0.04;
    grow(
      vec3(sin(a) * (p.stems > 1 ? 0.18 : 0), -0.05, cos(a) * (p.stems > 1 ? 0.18 : 0)),
      vec3(sin(a) * q, 1, cos(a) * q).normalize(),
      p.H * p.trunk * (1 - i * 0.14),
      p.r0 * (1 - i * 0.2),
      0
    );
  }
  k.baked = {
    key: 'twigs',
    F,
    G: [
      cardGeo([p.weep ? 1 : 0, 0], {
        C: 2,
        Rw: 1,
        rows: lod ? 1 : 2,
        droop: p.weep ? 0 : 0.08,
        arch: 0.06,
        cross: lod === 2 ? 0.9 : 0.8,
        crossA: 1.4
      })
    ]
  };
}
const BROADLEAF = {
  birch: {
    H: 12.5,
    trunk: 0.98,
    r0: 0.125,
    bark: 'barkBirch',
    tile: 0.7,
    weep: true,
    twig: 1.25,
    cards: 4,
    seed: 31,
    lv: [
      { n: 26, from: 0.24, ang: [0.62, 0.95], kid: 0.27, taper: 0.62, krad: 0.42, wob: 0.045, grav: 0.05, end: 0.07 },
      { n: 5, from: 0.3, ang: [0.5, 0.9], kid: 0.5, krad: 0.5, wob: 0.1, grav: 0.02 },
      { wob: 0.12, grav: -0.1 }
    ]
  },
  birchClump: {
    H: 10,
    trunk: 0.98,
    r0: 0.1,
    stems: 3,
    bark: 'barkBirch',
    tile: 0.7,
    weep: true,
    twig: 1.1,
    cards: 3,
    seed: 37,
    lv: [
      { n: 17, from: 0.28, ang: [0.6, 0.95], kid: 0.26, taper: 0.62, krad: 0.42, wob: 0.05, grav: 0.03, end: 0.07 },
      { n: 4, from: 0.3, ang: [0.5, 0.9], kid: 0.5, krad: 0.5, wob: 0.1, grav: 0.02 },
      { wob: 0.12, grav: -0.1 }
    ]
  },
  oak: {
    H: 11,
    trunk: 0.5,
    r0: 0.3,
    bark: 'barkOak',
    tile: 0.9,
    twig: 0.95,
    cards: 3,
    seed: 41,
    lv: [
      { n: 9, from: 0.36, ang: [0.65, 1.15], kid: 0.95, krad: 0.62, wob: 0.09, grav: 0.03, end: 0.5 },
      { n: 7, from: 0.28, ang: [0.55, 1.05], kid: 0.52, krad: 0.6, wob: 0.2, grav: 0.05 },
      { n: 4, from: 0.25, ang: [0.5, 1], kid: 0.55, krad: 0.6, wob: 0.24, grav: 0.04 },
      { wob: 0.25, grav: 0.03 }
    ]
  },
  linden: {
    H: 8.5,
    trunk: 0.62,
    r0: 0.19,
    bark: 'barkOak',
    tile: 0.8,
    twig: 0.8,
    cards: 3,
    seed: 47,
    lv: [
      { n: 12, from: 0.34, ang: [0.5, 0.85], kid: 0.6, krad: 0.55, wob: 0.05, grav: 0.04, end: 0.34 },
      { n: 7, from: 0.25, ang: [0.5, 0.9], kid: 0.52, krad: 0.6, wob: 0.15, grav: 0.07 },
      { n: 4, from: 0.25, ang: [0.45, 0.9], kid: 0.55, krad: 0.6, wob: 0.2, grav: 0.05 },
      { wob: 0.22, grav: 0.04 }
    ]
  }
};
const broadleafTree = (kind, lod = 0) =>
  part(`leafless-${kind}-${lod}`, k => {
    const p = BROADLEAF[kind];
    growBroadleaf(
      k,
      lod === 2 && p.lv.length > 3
        ? { ...p, lv: p.lv.slice(0, 3), cards: 1 }
        : lod && p.lv.length > 3
          ? { ...p, lv: p.lv.slice(0, 3), cards: 2 }
          : lod === 2
            ? { ...p, cards: 2 }
            : p,
      lod
    );
  });
const treePart = (kind, lod) => (SPRUCE[kind] ? spruceTree(kind, lod) : broadleafTree(kind, lod));

/** single tree as a Group. kind: old spire broad young sapling · birch birchClump oak linden */
export function createTree(kind, { lod = 0 } = {}) {
  const k = new Kit();
  k.put(treePart(kind, lod), placeAt());
  const G = k.toGroup('tree-' + kind);
  G.userData = { type: 'tree', title: kind, forward: '+Z', anchors: {} };
  return finishUserData(G);
}

/** several trees as one group. list = [[kind, x, z, scale = 1, rotationY = 0], …], kinds as in createTree() */
export function createTreeRow(list) {
  const k = new Kit();
  for (const [kind, x, z, s = 1, ry = 0] of list) k.put(treePart(kind, 0), placeAt(x, 0, z, { s, ry }));
  const G = k.toGroup('trees');
  G.userData = { type: 'trees', forward: '+Z', anchors: {} };
  return finishUserData(G);
}

/** One tree as few meshes as it has materials, each a plain geometry that can be instanced by the hundred:
    [{ name, geometry, material, depth }]. skip = material names to leave out, for trees seen from too far to miss them */
export function mergeTree(kind, { lod = 0, skip = [] } = {}) {
  const found = new Map(),
    m = new THREE.Matrix4(),
    n3 = new THREE.Matrix3(),
    v = vec3();
  createTree(kind, { lod }).traverse(o => {
    const name = o.name.split('·')[0];
    if (!o.isMesh || skip.includes(name)) return;
    if (!found.has(name)) found.set(name, []);
    found.get(name).push(o);
  });
  return [...found].map(([name, list]) => {
    const first = list[0],
      geometry = new THREE.BufferGeometry();
    if (list.length === 1 && first.count === 1)
      for (const [k, a] of Object.entries(first.geometry.attributes)) geometry.setAttribute(k, a);
    else {
      const size = list.reduce((s, o) => s + (o.count || 1) * o.geometry.attributes.position.count, 0);
      for (const [k, a] of Object.entries(first.geometry.attributes)) {
        const out = new Float32Array(size * a.itemSize);
        let at = 0;
        for (const o of list)
          for (let i = 0; i < (o.count || 1); i++) {
            if (o.isInstancedMesh) o.getMatrixAt(i, m);
            else m.identity();
            n3.getNormalMatrix(m);
            const src = o.geometry.attributes[k];
            for (let j = 0; j < src.count; j++, at += a.itemSize) {
              if (a.itemSize !== 3 || k === 'color') {
                for (let q = 0; q < a.itemSize; q++) out[at + q] = src.array[j * a.itemSize + q];
                continue;
              }
              v.fromBufferAttribute(src, j);
              if (k === 'position') v.applyMatrix4(m);
              else if (k === 'aSnow') v.applyMatrix4(m).sub(vec3().setFromMatrixPosition(m));
              else v.applyMatrix3(n3).normalize();
              v.toArray(out, at);
            }
          }
        geometry.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize));
      }
    }
    if (first.geometry.index && geometry.attributes.position === first.geometry.attributes.position)
      geometry.setIndex(first.geometry.index);
    return { name, geometry, material: first.material, depth: first.customDepthMaterial };
  });
}

/** A snow-laden spruce for the middle distance and beyond: skirts of drooping boughs, each with its cushion of snow and a
    dark hem, in under 140 triangles. Vertex colours only. Built one metre tall and one metre across */
export function createDistantSpruce({ seed = 1, tiers = 6, points = 7, waist = 0.86 } = {}) {
  const r = rng(900 + seed),
    p = [],
    c = [],
    n = [],
    v = (a, q, y, tone) => {
      p.push(sin(a) * q, y, cos(a) * q);
      const k = vec3(sin(a), 0.75, cos(a)).normalize();
      n.push(k.x, k.y, k.z);
      c.push(...tone);
    },
    snow = () => {
      const k = r(0.2, 0.42);
      return [k * 0.86, k * 0.96, k * 1.04];
    },
    dark = () => {
      const k = r(0.7, 1.25);
      return [0.013 * k, 0.04 * k, 0.029 * k];
    };
  for (let t = 0; t < tiers; t++) {
    const s = t / tiers,
      R = 0.5 * pow(1 - s, waist) + 0.018,
      low = 0.055 + 0.86 * pow(s, 0.93),
      high = min(1, low + (0.3 - 0.1 * s)),
      ring = [];
    const turn = r(TAU);
    for (let i = 0; i < points; i++) {
      const a = turn + ((i + r(-0.22, 0.22)) * TAU) / points,
        q = R * r(0.78, 1.12);
      ring.push({
        a,
        q,
        low: low - R * r(0.1, 0.3),
        mid: low + (high - low) * r(0.2, 0.34),
        snow: snow(),
        dark: dark()
      });
    }
    for (let i = 0; i < points; i++) {
      const A = ring[i],
        B = ring[(i + 1) % points],
        notch = {
          a: (A.a + B.a + (i === points - 1 ? TAU : 0)) / 2,
          q: min(A.q, B.q) * 0.62,
          y: (A.mid + B.mid) / 2 + 0.012
        };
      /* cushion, then the hem hanging out from under it */
      v(A.a, 0.02, high, A.dark);
      v(A.a, A.q * 0.8, A.mid, A.snow);
      v(notch.a, notch.q, notch.y, A.dark);
      v(A.a, 0.02, high, B.dark);
      v(notch.a, notch.q, notch.y, B.dark);
      v(B.a, B.q * 0.8, B.mid, B.snow);
      v(A.a, A.q * 0.8, A.mid, A.snow);
      v(A.a, A.q, A.low, A.dark);
      v(notch.a, notch.q, notch.y, A.dark);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

/** A bare birch for the same distance: a pale stem and a haze of hanging twigs. One metre tall and one metre across */
export function createDistantBirch() {
  const r = rng(931),
    p = [],
    c = [],
    n = [],
    tri = (pts, tone) => {
      for (const q of pts) {
        p.push(...q);
        n.push(0, 1, 0);
        c.push(...tone);
      }
    };
  for (const a of [0.3, 0.3 + PI / 2])
    tri(
      [
        [-0.014 * cos(a), 0, 0.014 * sin(a)],
        [0.014 * cos(a), 0, -0.014 * sin(a)],
        [0, 0.97, 0]
      ],
      [0.3, 0.3, 0.33]
    );
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4 + r(-0.3, 0.3),
      y = lerp(0.36, 0.99, pow(i / 39, 0.85)),
      q = 0.5 * pow(1.06 - (y - 0.3) / 0.72, 0.6) * r(0.45, 1),
      k = r(0.1, 0.24),
      w = r(0.025, 0.05);
    /* a branch lifts away from the stem and lets its twigs fall */
    tri(
      [
        [sin(a) * q * 0.25, y - 0.08, cos(a) * q * 0.25],
        [sin(a - w) * q, y - r(0, 0.04), cos(a - w) * q],
        [sin(a + w) * q, y - r(0.1, 0.24), cos(a + w) * q]
      ],
      [k * 0.95, k * 0.95, k * 1.12]
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
