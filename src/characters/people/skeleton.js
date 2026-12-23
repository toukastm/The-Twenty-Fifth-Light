/* The puppet's skeleton: joint numbers, where each joint sits in the pose the parts are modelled in, and the palette.
   Everything is measured on a grown-up of scale 1, standing at y = 0 and facing +z. "L" is the side of negative x. */
export const JOINT = {
  hips: 0,
  chest: 1,
  head: 2,
  armL: 3,
  foreL: 4,
  handL: 5,
  armR: 6,
  foreR: 7,
  handR: 8,
  thighL: 9,
  shinL: 10,
  footL: 11,
  thighR: 12,
  shinR: 13,
  footR: 14,
  hemFL: 15,
  hemFR: 16,
  hemBL: 17,
  hemBR: 18,
  scarf: 19,
  hat: 20,
  tail: 21,
  eyeL: 22,
  eyeR: 23,
  lidUL: 24,
  lidUR: 25,
  lidDL: 26,
  lidDR: 27,
  browL: 28,
  browR: 29,
  beard: 30
};
export const JOINTS = 31,
  /* texels per person: three for each joint (a 3 × 4 matrix), three more for what the face is doing */
  RIG_TEXELS = 96,
  FACE_TEXEL = 93;

/* the skull's centre, measured from the head joint; faces, hair and hats are all shaped round it */
export const SKULL = { y: 0.286, z: 0.012, rx: 0.27, ry: 0.28, rz: 0.252 };
export const EYE = { x: 0.103, y: 0.262, z: 0.199, rx: 0.056, ry: 0.064, rz: 0.05, toe: 0.2 };

/* prettier-ignore */
export const REST = [
  [0, 0.64, 0], [0, 0.84, 0], [0, 1.275, -0.008],
  [-0.196, 1.135, 0], [-0.196, 0.93, 0], [-0.196, 0.752, 0],
  [0.196, 1.135, 0], [0.196, 0.93, 0], [0.196, 0.752, 0],
  [-0.094, 0.6, 0], [-0.094, 0.345, 0], [-0.094, 0.09, 0],
  [0.094, 0.6, 0], [0.094, 0.345, 0], [0.094, 0.09, 0],
  [-0.1, 0.74, 0.02], [0.1, 0.74, 0.02], [-0.1, 0.74, -0.02], [0.1, 0.74, -0.02],
  [0.075, 1.205, 0.16],
  [0, 1.275 + SKULL.y + 0.27, -0.03],
  [0, 1.275 + SKULL.y - 0.02, -0.24],
  [-EYE.x, 1.275 + EYE.y, -0.008 + EYE.z], [EYE.x, 1.275 + EYE.y, -0.008 + EYE.z],
  [-EYE.x, 1.275 + EYE.y, -0.008 + EYE.z], [EYE.x, 1.275 + EYE.y, -0.008 + EYE.z],
  [-EYE.x, 1.275 + EYE.y, -0.008 + EYE.z], [EYE.x, 1.275 + EYE.y, -0.008 + EYE.z],
  [-EYE.x, 1.275 + EYE.y + 0.098, 0.215], [EYE.x, 1.275 + EYE.y + 0.098, 0.215],
  [0, 1.275 + 0.1, 0.17]
];

/* what a surface is made of; the material has a row of numbers for each */
export const KIND = {
  skin: 0,
  face: 1,
  wool: 2,
  knit: 3,
  rib: 4,
  hair: 5,
  felt: 6,
  fur: 7,
  leather: 8,
  metal: 9,
  eye: 10,
  gloss: 11,
  snow: 12,
  glow: 13,
  linen: 14,
  stitch: 15
};

/* one colour per slot, so the same parts can be cut from any cloth */
export const TONE = {
  skin: 0,
  coat: 1,
  coatDark: 2,
  coatLight: 3,
  trim: 4,
  button: 5,
  scarf: 6,
  scarf2: 7,
  hat: 8,
  hat2: 9,
  hair: 10,
  brow: 11,
  eye: 12,
  boots: 13,
  pants: 14,
  mitt: 15,
  cuff: 16,
  white: 17,
  black: 18,
  gold: 19,
  leather: 20,
  wood: 21,
  cream: 22,
  red: 23,
  steel: 24,
  beard: 25,
  accent: 26,
  thread: 27
};
export const TONE_TEXELS = 32,
  TRAIT_TEXEL = 29;
