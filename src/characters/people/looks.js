/* Who wears what. The people the story comes back to have a look designed for them: an age, a build, a face, clothes and
   one thing that says what they do, so that each can be told from the others across the square. Everybody else is drawn
   from the lists below by the town's own dice (the draws and their order must not change). */
import { R, pick, rand } from '../../core/kit.js';

const SKINS = [0xffe2cc, 0xf8d4b4, 0xeec29e, 0xdcab82, 0xbd875f, 0x8f5c3d];
const COATS = [
  0xb8413c, 0x3a6b50, 0x35568f, 0xc5713a, 0x73508f, 0xd2a144, 0x3f8489, 0xb2567c, 0x73803f, 0xe9dfcd, 0x56647f,
  0xa5503a, 0x6088b8
];
const HAIRS = [0x3a2a22, 0x5a3a26, 0x1f1a1c, 0xa8642f, 0xd8b56a, 0x7a3b2a, 0x2a2230];
export const SCARFS = [0xc83a3a, 0x2f7350, 0xe3b04a, 0x3c62b8, 0xefe9de, 0xd86a86, 0x83589f, 0xe4803c];
const BOOTS = [0x5a3b28, 0x2b2b33, 0x7a4a2e, 0x8a2a2a];
const PANTS = [0x2f3448, 0x3b3330, 0x4a4f5e, 0x2a2a2e, 0x5a4a3c];
const EYECOLS = [0x5a3a24, 0x6b4a2a, 0x3a6f9a, 0x4a7a52, 0x5f6670, 0x7a5230];
export const HATS = [
  'santa',
  'beanie',
  'beanie',
  'beanie',
  'earmuff',
  'elf',
  'antlers',
  'none',
  'none',
  'tophat',
  'bow'
];
const COAT_STYLES = ['pea', 'duffle', 'parka'];

export const LOOKS = {
  zhou: {
    g: 'm',
    old: true,
    age: 'old',
    hat: 'tophat',
    hatCol: 0xc23a36,
    coat: 0x2f6b4c,
    scarf: 0xc23a36,
    scarf2: 0xf4ead2,
    trim: 0xf4f2f0,
    cut: 'part',
    hair: 0xd6d0c6,
    whiskers: 'walrus',
    beardCol: 0xe9e4da,
    glasses: false,
    skin: 0xeec29e,
    eyeCol: 0x5a3a24,
    coatStyle: 'pea',
    button: 0xe0b458,
    mitt: 0x5a4632,
    boots: 0x2b2b33,
    accent: 0x2d6b46,
    fluff: true,
    props: ['keys'],
    scale: 1.03
  },
  santa: {
    cut: 'frost',
    coat: 0xd23a3a,
    skin: 0xffdcc6,
    hair: 0xf4f4f6,
    hairStyle: 'cap',
    hat: 'santa',
    hatCol: 0xd23a3a,
    beard: true,
    belt: true,
    trim: 0xf8f8fa,
    boots: 0x1e1c24,
    mitt: 0xf8f8fa,
    scale: 1.2,
    fluff: true,
    santa: true,
    santaCoat: true,
    whiskers: 'santa',
    glasses: true,
    button: 0xe0b458,
    pants: 0xb02a30,
    eyeCol: 0x3a6f9a,
    scarf: null,
    smile: 0.8
  },
  snowman: { kind: 'snowman', skin: 0xf6f9ff, coat: 0xf6f9ff, scarf: 0xd23a3a, scarf2: 0x2d7a4e, scale: 1.15 },
  bakery: {
    hat: 'toque',
    apron: true,
    coat: 0x86a2ba,
    hairStyle: 'cap',
    cut: 'crop',
    hair: 0x2a2230,
    skin: 0xf8d4b4,
    eyeCol: 0x4a3222,
    coatStyle: 'pea',
    button: 0x8a5a36,
    scarf: null,
    trim: null,
    whiskers: 'dapper',
    props: ['towel'],
    accent: 0xb8413c,
    pants: 0x5a4a3c,
    cuff: 0x6d8aa4,
    mitt: 0xc8302c,
    blush: 1.05,
    lines: 0.22,
    smile: 0.6,
    /* a baker who tastes everything */
    body: { leg: 0.93, torso: 1, girth: 1.3, shoulder: 0.94, armGirth: 1.3, head: 1.08, foot: 1.14 }
  },
  music: {
    hat: 'bow',
    hatCol: 0xc8303a,
    coat: 0x7d55a6,
    hairStyle: 'long',
    cut: 'long',
    hair: 0xa8602f,
    skin: 0xffe2cc,
    eyeCol: 0x4a7a52,
    coatStyle: 'pea',
    lapel: 0x5f3f86,
    scarf: null,
    trim: null,
    fluff: true,
    boots: 0x6a3a2a,
    mitt: 0xefe4d0,
    cuff: 0xefe4d0,
    pants: 0x3b3346,
    props: ['music', 'brooch'],
    accent: 0xc8303a,
    lips: 0.8,
    scale: 1
  },
  toys: {
    hat: 'none',
    glasses: true,
    hair: 0xe8e2d8,
    hairStyle: 'cap',
    cut: 'bald',
    whiskers: 'goatee',
    beardCol: 0xf0ece4,
    apron: true,
    coat: 0x3d5f96,
    skin: 0xf0cba8,
    eyeCol: 0x4a3222,
    coatStyle: 'pea',
    scarf: 0xc9963a,
    scarf2: 0x8a5a2c,
    trim: null,
    cuff: 0xc9963a,
    mitt: 0x8a5a36,
    boots: 0x4a3226,
    props: ['watch', 'tools'],
    scale: 0.97
  },
  post: {
    hat: 'cap',
    hatCol: 0x2c4f92,
    coat: 0x34599b,
    scarf: 0xe8b445,
    scarf2: 0xf4ead2,
    hairStyle: 'cap',
    cut: 'crop',
    hair: 0x1f1a1c,
    skin: 0xf8d4b4,
    eyeCol: 0x5a3a24,
    coatStyle: 'pea',
    button: 0xe0b458,
    trim: null,
    cuff: 0x24427c,
    mitt: 0xe8b445,
    boots: 0x2b2b33,
    pants: 0x2a3350,
    fluff: false,
    props: ['satchel'],
    freckles: 0,
    smile: 0.5,
    scale: 1.02,
    body: { leg: 1.07, torso: 1.01, girth: 1.03, shoulder: 1.03, armGirth: 1.08, head: 1.02, foot: 1.16 }
  },
  kid: {
    hat: 'beanie',
    hatCol: 0xe07a3c,
    hatCol2: 0xf4ead2,
    coat: 0xdca03a,
    coatStyle: 'duffle',
    cut: 'braids',
    hair: 0xa8602f,
    skin: 0xffe2cc,
    eyeCol: 0x3a6f9a,
    scarf: 0x3f8489,
    scarf2: 0xf4ead2,
    mitt: 0xc8302c,
    cuff: 0x3f8489,
    trim: null,
    boots: 0x8a2f2f,
    pants: 0x3b4a6a,
    fluff: true,
    accent: 0xc8302c,
    freckles: 1,
    smile: 0.75
  },
  lady: {
    hat: 'beret',
    hatCol: 0x8e2c48,
    coat: 0xb0607c,
    coatStyle: 'pea',
    fur: 0xf0e4d2,
    trim: 0xf0e4d2,
    hairStyle: 'bob',
    cut: 'bob',
    hair: 0x74503a,
    skin: 0xffe2cc,
    eyeCol: 0x4a7a52,
    scarf: null,
    mitt: 0x8e2c48,
    boots: 0x5a2a30,
    pants: 0x3b3346,
    fluff: true,
    accent: 0x8e2c48,
    props: ['brooch'],
    lips: 1,
    lines: 0.22,
    scale: 0.98
  },
  man: {
    hat: 'flatcap',
    hatCol: 0x5d6478,
    coat: 0x46577c,
    coatStyle: 'pea',
    hairStyle: 'cap',
    cut: 'part',
    hair: 0x4a3830,
    skin: 0xf8d4b4,
    eyeCol: 0x5f6670,
    scarf: 0xb0607c,
    scarf2: 0xf0e4d2,
    mitt: 0x2f3448,
    trim: null,
    cuff: 0x34415f,
    boots: 0x4a3226,
    pants: 0x3b3330,
    whiskers: 'dapper',
    lines: 0.3,
    scale: 1.04
  },
  skater: {
    props: ['skates'],
    hat: 'earmuff',
    hatCol: 0xf4efe6,
    hatCol2: 0xf4efe6,
    coat: 0x58a9b8,
    coatStyle: 'pea',
    trim: 0xf4efe6,
    hairStyle: 'pony',
    cut: 'braids',
    hair: 0xd8b56a,
    skin: 0xffe2cc,
    eyeCol: 0x3a6f9a,
    scarf: 0xefe9de,
    scarf2: 0x58a9b8,
    mitt: 0xefe9de,
    boots: 0xe6e0d6,
    pants: 0xd9d2c6,
    fluff: true,
    accent: 0x2f7f92,
    smile: 0.7,
    scale: 0.99
  }
};

/* ---------- the one the story is about ---------- */
export const FACE = {
  g: 'f',
  skin: 0xffe2cc,
  hair: 0x2e211c,
  hairStyle: 'buns',
  cut: 'buns',
  eyeCol: 0x5a3a24,
  freckles: 0,
  furCuff: true,
  body: {}, // no chance differences: the same person in every coat
  scale: 1
};
/* at home, before and after: a cream coat and a red scarf, to be found in any snowfall */
export const HOME = {
  ...FACE,
  coat: 0xf6eee0,
  hat: 'beanie',
  hatCol: 0xfaf8f4,
  hatCol2: 0xc8302f,
  scarf: 0xc8302f,
  scarf2: 0xf4f2f0,
  boots: 0x7a4a2e,
  mitt: 0xc8302f,
  fluff: true,
  button: 0xb03030,
  trim: 0xf6e4e0,
  pants: 0x3a3046,
  coatStyle: 'duffle'
};
/* what is left of somebody who has given everything away: the colour has gone out of face, hair and cloth. It comes back
   a little with every memory (vital, 0 … 1, also opens the eyes and straightens the back) */
const LIFE = [
  { vital: 0, skin: 0xe3d6d2, hair: 0x3d3838, eyeCol: 0x4d443f, coat: 0x8b8a8b },
  { vital: 0.32, skin: 0xead9d1, hair: 0x393231, eyeCol: 0x51433a, coat: 0x908e8e },
  { vital: 0.55, skin: 0xf1dcd0, hair: 0x352c2a, eyeCol: 0x544032, coat: 0x959190 },
  { vital: 0.76, skin: 0xf8dfce, hair: 0x312623, eyeCol: 0x573d2b, coat: 0x9b9592 },
  { vital: 0.92, skin: 0xfde1cd, hair: 0x2e221e, eyeCol: 0x5a3b26, coat: 0xa59b95 }
];
/* the player's clothes at each step of the story: 0 … 5 memories, or Santa's coat (with a beard of snow, if you like) */
export function outfit(stage, beard) {
  if (stage === 'santa')
    return {
      ...FACE,
      coat: 0xc22b30,
      hat: 'santa',
      hatCol: 0xc22b30,
      santaCoat: true,
      belt: true,
      trim: 0xf8f8fa,
      cuff: 0xf8f8fa,
      boots: 0x1e1c24,
      mitt: 0xf8f8fa,
      fluff: true,
      button: 0xe0b458,
      pants: 0xa8282e,
      coatStyle: 'duffle',
      scarf: null,
      beard
    };
  return {
    ...FACE,
    ...LIFE[Math.min(4, stage)],
    hat: 'none',
    scarf: stage >= 1 ? 0xc8302f : null,
    scarf2: 0xf4f2f0,
    boots: stage >= 2 ? 0x5e3524 : 0x67646b,
    fluff: stage >= 2,
    mitt: stage >= 3 ? 0xf1ede4 : 0x9ba0ad,
    cuff: stage >= 3 ? 0xf1ede4 : 0x767d8b,
    trim: stage >= 3 ? 0xf8f8fa : null,
    belt: stage >= 4,
    button: stage >= 4 ? 0xe0b458 : 0x6f778a,
    accent: stage >= 1 ? 0xc8302f : 0x767d8b,
    furCuff: stage >= 3,
    pants: 0x474a56,
    coatStyle: 'duffle'
  };
}

export function randomLook(opts) {
  opts = opts || {};
  const hat = opts.hat || pick(HATS);
  const coat = opts.coat || pick(COATS);
  let hatCol = pick([0xc83a3a, 0x2f7350, 0x3c62b8, 0xe3b04a, 0xd86a86, 0xefe9de, 0x83589f]);
  if (hat === 'santa') hatCol = 0xd23a3a;
  if (hat === 'elf') hatCol = 0x2d8a4e;
  /* g: 'f' or 'm' picks hair to match the voice; old: grey hair, often glasses */
  const g = opts.g,
    hairStyle =
      g === 'f'
        ? pick(['buns', 'pony', 'long', 'long', 'bob'])
        : g === 'm'
          ? pick(['cap', 'cap', 'tuft'])
          : pick(['cap', 'cap', 'buns', 'pony', 'long', 'tuft', 'bob']);
  let hat2 = hat;
  if (g === 'm' && hat2 === 'bow') hat2 = 'beanie';
  const extra = opts.old ? { hair: pick([0xe8e2d8, 0xcfcac2, 0xb9b4ad]), glasses: rand() < 0.55 } : {};
  if (opts.old && g === 'm' && rand() < 0.3) extra.hairStyle = 'bald';
  const look = Object.assign(
    {
      coat,
      skin: pick(SKINS),
      hair: pick(HAIRS),
      hairStyle,
      hat: hat2,
      hatCol,
      hatCol2: pick([0xf4f2f0, 0xf4f2f0, 0xd23a3a, 0xf2c14e]),
      scarf: rand() < 0.85 ? pick(SCARFS) : null,
      scarf2: pick([0xf4f2f0, 0xf4f2f0, 0xf2c14e, 0x2d7a4e]),
      boots: pick(BOOTS),
      mitt: pick(SCARFS),
      scale: R(0.95, 1.07),
      fluff: rand() < 0.4,
      trim: rand() < 0.25 ? 0xf4f2f0 : null,
      coatStyle: pick(COAT_STYLES),
      eyeCol: pick(EYECOLS),
      pants: pick(PANTS)
    },
    extra,
    opts,
    { hat: opts.hat && !(g === 'm' && opts.hat === 'bow') ? opts.hat : hat2 }
  );
  /* somebody chose these clothes: the mittens go with the scarf or the hat, the second colours stay quiet */
  if (opts.mitt === undefined) look.mitt = [look.scarf ?? look.hatCol, look.hatCol, look.mitt][look.boots % 3];
  if (opts.hatCol === undefined && look.scarf != null && look.pants % 5 < 2 && !['santa', 'elf'].includes(look.hat))
    look.hatCol = look.scarf;
  if (opts.hatCol2 === undefined && look.hat !== 'elf') look.hatCol2 = 0xf1e8d8;
  return look;
}
