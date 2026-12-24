/* From a look (what the game knows about somebody: colours, a hat, a hair style …) to a body, a palette and the parts to
   sew together: a full set for a figure close to the lens, a coarse set of the same parts for the same person far away. */
import * as THREE from 'three';
import { KIND, TONE as T, TRAIT_TEXEL } from './skeleton.js';
import { Clay, sew } from './clay.js';
import { HAIR, WHISKERS, addBrows, addEyes, addFace, addGlasses } from './head.js';
import {
  COVERS,
  HAT,
  PROP,
  addApron,
  addBelt,
  addBoots,
  addCoat,
  addFurFront,
  addHands,
  addScarf,
  addSleeves,
  addSnowman,
  addSurplice,
  addTailoring,
  addTrim,
  addTrousers
} from './outfit.js';
import { newBody } from './rig.js';

const GIRLS = new Set(['buns', 'pony', 'long', 'bob', 'braids', 'knot']);
/* the same person must always be the same person: small differences come from their own colours, never from the dice */
const hashOf = L => {
  let h = 2166136261;
  for (const v of [L.coat, L.hair, L.scarf, L.boots, L.pants, L.mitt, L.eyeCol, Math.round((L.scale || 1) * 1e4)]) {
    h ^= (v || 0) + 0x9e37;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return h >>> 0;
};
const CUTS = {
  m: { cap: ['crop', 'part', 'curls', 'crop', 'part'], tuft: ['tuft', 'curls', 'tuft'] },
  f: { long: ['long', 'braids', 'long'], bob: ['bob', 'bob', 'curls'] },
  om: { cap: ['part', 'bald', 'crop'], tuft: ['bald', 'part'] },
  of: { long: ['knot', 'bob', 'knot'], buns: ['knot'], pony: ['knot'], bob: ['bob', 'knot'] }
};
const BODIES = {
  m: { leg: 1.02, torso: 1.01, girth: 1.1, shoulder: 1.02, armGirth: 1.16, head: 1.02, foot: 1.16 },
  f: { leg: 0.97, torso: 0.97, girth: 1.07, shoulder: 0.96, armGirth: 1.08, head: 1.05, eye: 1.05, foot: 1.06 },
  c: { leg: 0.78, torso: 0.9, girth: 1.13, arm: 0.84, armGirth: 1.18, shoulder: 0.93, head: 1.22, eye: 1.1, foot: 1.1 },
  om: {
    leg: 0.92,
    torso: 0.97,
    girth: 1.12,
    shoulder: 0.99,
    armGirth: 1.12,
    head: 1.04,
    eye: 0.93,
    stoop: 0.17,
    foot: 1.12
  },
  of: {
    leg: 0.87,
    torso: 0.93,
    girth: 1.1,
    shoulder: 0.96,
    armGirth: 1.06,
    arm: 0.95,
    head: 1.06,
    eye: 0.96,
    stoop: 0.21,
    foot: 1.04
  },
  s: {
    leg: 0.94,
    torso: 1.03,
    girth: 1.12,
    shoulder: 1.06,
    armGirth: 1.36,
    arm: 1.02,
    head: 1.1,
    eye: 0.92,
    stoop: 0.03,
    foot: 1.26
  },
  snow: { leg: 1, shoulder: 1.05 }
};
/* the shape of somebody, worked out once from their look */
export function shapeOf(L) {
  const h = hashOf(L),
    snow = L.kind === 'snowman',
    g = L.g || (GIRLS.has(L.hairStyle) || L.hat === 'bow' ? 'f' : 'm'),
    child = L.age === 'child' || (L.scale || 1) < 0.8,
    old = !child && (L.age === 'old' || L.old),
    who = L.santa ? 's' : child ? 'c' : old ? 'o' + g : g,
    fig = L.robe ? 'r' : who === 's' ? 's' : child ? 'c' : old ? 'o' : g,
    list = !L.cut && CUTS[old ? 'o' + g : g]?.[L.hairStyle],
    cut = L.cut || (list ? list[h % list.length] : HAIR[L.hairStyle] ? L.hairStyle : g === 'f' ? 'bob' : 'crop'),
    body = Object.assign(newBody(), BODIES[snow ? 'snow' : who], L.body),
    vary = (k, by) => {
      const r = (Math.imul(h ^ (k * 7919), 2654435761) >>> 0) / 4294967296 - 0.5;
      return 1 + r * 2 * by;
    };
  if (!L.body && !snow && who !== 's') {
    body.girth *= vary(1, 0.045);
    body.leg *= vary(2, 0.04);
    body.torso *= vary(3, 0.025);
    body.shoulder *= vary(4, 0.03);
    body.head *= vary(5, 0.02);
  }
  return { h, snow, g, child, old, who, fig, cut, body, hat: snow ? 'tophat' : HAT[L.hat] ? L.hat : 'none' };
}

/* ---------- colours ---------- */
const _c = new THREE.Color(),
  hsl = { h: 0, s: 0, l: 0 };
/* dyed wool is quieter than paint */
const cloth = (c, k = 1) => {
  _c.set(c).getHSL(hsl);
  _c.setHSL(hsl.h, hsl.s * (hsl.l > 0.86 ? 1 : 0.86), Math.min(0.86, hsl.l * 0.93));
  return _c.multiplyScalar(k);
};
const lightOf = c => _c.set(c).g;
export function paint(L, S, out) {
  const put = (slot, c, k) => {
      if (typeof c === 'number') _c.set(c);
      else _c.copy(c);
      if (k) _c.multiplyScalar(k);
      _c.toArray(out, slot * 4);
      out[slot * 4 + 3] = 1;
    },
    wool = (slot, c, k) => {
      cloth(c, k);
      _c.toArray(out, slot * 4);
      out[slot * 4 + 3] = 1;
    },
    trim = L.trim || L.fur || 0xf4efe6;
  out.fill(0);
  _c.set(L.skin ?? 0xffe2cc);
  _c.setRGB(_c.r * 0.93, _c.g * 0.83, _c.b * 0.74); // moonlight takes the warmth out of it again
  put(T.skin, _c);
  wool(T.coat, L.coat);
  wool(T.coatDark, L.coat, 0.55);
  wool(T.coatLight, L.lapel ?? L.coat, 1.16);
  wool(T.trim, trim, 0.94);
  put(
    T.button,
    L.button ?? (S.snow ? 0xe8772a : L.coatStyle === 'duffle' ? 0xc9a273 : 0xd8ae5a),
    L.coatStyle === 'duffle' ? 0.8 : 1
  );
  wool(T.scarf, L.scarf ?? 0xd23a3a);
  wool(T.scarf2, L.scarf2 ?? 0xf4f2f0);
  wool(T.hat, L.hatCol ?? 0xd23a3a);
  wool(T.hat2, S.snow ? 0xc23b3b : (L.hatCol2 ?? 0xf4f2f0));
  if (S.snow) wool(T.hat, 0xc23b3b);
  put(T.hair, L.hair ?? 0x3a2a22, lightOf(L.hair ?? 0x3a2a22) < 0.05 ? 1.7 : 0.92);
  put(T.brow, L.brow ?? L.hair ?? 0x3a2a22, S.old || S.who === 's' ? 0.92 : 0.6);
  put(T.eye, L.eyeCol ?? 0x5a3a24, lightOf(L.eyeCol ?? 0x5a3a24) < 0.07 ? 2 : 1.25); // brown eyes must not go black at night
  put(T.boots, L.boots ?? 0x5a3b28);
  wool(T.pants, L.pants ?? 0x2f3448);
  wool(T.mitt, L.mitt ?? 0xd23a3a);
  wool(T.cuff, L.cuff ?? L.trim ?? L.scarf ?? L.coat);
  put(T.white, S.snow ? 0xe6edfa : 0xf1ece2);
  put(T.black, 0x1a1719);
  put(T.gold, 0xe0b458);
  put(T.leather, L.leather ?? 0x7a4c2c);
  put(T.wood, 0x6b4429);
  put(T.cream, 0xeee3cf);
  put(T.red, 0xc8302c);
  put(T.steel, 0xb9c2cf);
  put(T.beard, L.beardCol ?? (S.who === 's' ? 0xf6f4f2 : (L.hair ?? 0x5a3a26)), 0.94);
  put(T.accent, L.accent ?? (S.snow ? 0x2f7350 : S.who === 's' ? 0xe88f7c : (L.scarf ?? 0xc8303a)));
  put(T.thread, 0xf0e6d2);
  const t = TRAIT_TEXEL * 4;
  out[t] = L.lips ?? (S.g === 'f' ? (S.child ? 0.25 : 0.55) : 0.05);
}
/* what never changes in the face: a freckled child, the lines of age */
export const faceOf = (L, S) => ({
  blush: L.blush ?? (S.snow ? 0 : S.child ? 1.05 : S.who === 's' ? 1.25 : S.old ? 0.75 : S.g === 'f' ? 0.85 : 0.6),
  age: L.lines ?? (S.who === 's' ? 0.55 : S.old ? 1 : 0),
  freckles: L.freckles ?? (S.child && S.h % 3 === 0 ? 0.8 : S.h % 9 === 0 ? 0.5 : 0)
});

/* ---------- sewing ---------- */
const parts = new Map();
function part(key, q, fn) {
  key += q ? '' : '|far';
  let p = parts.get(key);
  if (p === undefined) {
    const c = new Clay();
    fn(c, q);
    parts.set(key, (p = c.count ? c.bake() : null));
  }
  return p;
}
/* q = 1: every button; q = 0: what can still be told from twenty metres away */
export function figureGeometry(L, S, q = 1) {
  const list = [],
    add = (key, fn) => {
      const p = part(key, q, fn);
      if (p) list.push(p);
    };
  if (S.snow) {
    add('snowman', addSnowman);
    add('hat|tophat', HAT.tophat);
    add('scarf|n', (c, q) => addScarf(c, 'n', q));
    return sew(list);
  }
  const { fig, who } = S,
    girl = S.g === 'f',
    under = COVERS.has(S.hat),
    style = L.santaCoat ? 'plain' : L.coatStyle || 'pea',
    scarf = L.scarf != null && !L.robe,
    santa = who === 's',
    bare = !!(L.robe || L.bare);
  add('face|' + who, (c, q) => addFace(c, who, q));
  add('eyes|' + girl, (c, q) => addEyes(c, girl, q));
  add('brows|' + who, (c, q) => addBrows(c, who, q));
  add('hair|' + S.cut + under, (c, q) => HAIR[S.cut](c, q, under));
  if (S.hat !== 'none') add('hat|' + S.hat, HAT[S.hat]);
  const w = L.whiskers || (L.beard && 'santa');
  if (w) add('beard|' + w, WHISKERS[w]);
  if (L.glasses) add('glasses|' + santa, (c, q) => addGlasses(c, santa, q));
  add('coat|' + fig, (c, q) => addCoat(c, fig, q));
  if (L.robe) add('surplice', addSurplice);
  else {
    const o = { scarf, fur: !!L.fur, belt: !!L.belt, apron: !!L.apron };
    add(['tailor', fig, style, ...Object.values(o)].join('|'), (c, q) => addTailoring(c, fig, style, o, q));
    if (L.trim) add('trim|' + fig, (c, q) => addTrim(c, fig, q));
    if (L.santaCoat) add('front|' + fig, (c, q) => addFurFront(c, fig, q));
    if (L.belt) add('belt|' + fig, (c, q) => addBelt(c, fig, q));
    if (L.apron) add('apron|' + fig, (c, q) => addApron(c, fig, q));
    if (scarf) add('scarf|' + fig, (c, q) => addScarf(c, fig, q));
  }
  const cuff = L.robe ? null : L.santaCoat || (L.furCuff ?? (L.trim && S.h % 2)) ? 'fur' : 'rib';
  add('sleeves|' + !!L.robe + cuff, (c, q) =>
    addSleeves(c, L.robe ? { wide: true, tone: T.white, kind: KIND.linen } : { cuff }, q)
  );
  add('hands|' + bare, (c, q) => addHands(c, bare, q));
  add('trousers', addTrousers);
  const b = { fluff: !!L.fluff, skates: !!L.props?.includes('skates'), tall: santa, plain: !!L.santaCoat };
  add(['boots', ...Object.values(b)].join('|'), (c, q) => addBoots(c, b, q));
  for (const p of L.props || []) if (PROP[p]) add('prop|' + p + '|' + fig, (c, q) => PROP[p](c, fig, q));
  return sew(list);
}
