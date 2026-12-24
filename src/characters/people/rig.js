/* From a pose (a handful of angles and foot targets) to one matrix per joint. Plain numbers, no allocation: this runs for
   everybody in sight on every frame. Matrices are 3 × 4, row by row, exactly as the shader reads them. */
import { EYE, FACE_TEXEL, JOINT as J, JOINTS, REST } from './skeleton.js';

const { sin, cos, sqrt, max, min, atan2, abs } = Math;
const W = new Float64Array(JOINTS * 12), // where each joint is, in the person's own space
  S = new Float64Array(JOINTS * 3), // how much each part is stretched to fit this body
  r = new Float64Array(9);

export const newPose = () => ({
  /* hips */
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  roll: 0,
  pitch: 0,
  /* spine and head */
  chestPitch: 0,
  chestYaw: 0,
  chestRoll: 0,
  breath: 0,
  squash: 0,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  headZ: 0,
  /* arms: swing forward (−) and back, away from the body, twist, bend of the elbow, turn of the wrist */
  alx: 0,
  alz: -0.2,
  aly: 0,
  ale: 0.25,
  alw: 0,
  arx: 0,
  arz: 0.2,
  ary: 0,
  are: 0.25,
  arw: 0,
  /* where the ankles want to be, how the feet are turned */
  lfx: -0.094,
  lfy: 0.09,
  lfz: 0,
  lfp: 0,
  lfYaw: -0.12,
  rfx: 0.094,
  rfy: 0.09,
  rfz: 0,
  rfp: 0,
  rfYaw: 0.12,
  knee: 0,
  /* cloth and hair that trail behind */
  hemF: 0,
  hemB: 0,
  hemSide: 0,
  scarfX: 0,
  scarfZ: 0,
  hatX: 0,
  hatZ: 0,
  tailX: 0,
  tailZ: 0,
  /* face */
  gazeX: 0,
  gazeY: 0,
  lidU: 0,
  lidD: 0,
  browY: 0,
  browTilt: 0,
  browL: 0,
  open: 0,
  smile: 0.3,
  wide: 1,
  round: 0
});
export const newBody = () => ({
  leg: 1,
  torso: 1,
  girth: 1,
  arm: 1,
  armGirth: 1,
  shoulder: 1,
  head: 1,
  eye: 1,
  stoop: 0,
  foot: 1
});

/* r = Ry · Rx · Rz */
function yxz(x, y, z) {
  const a = cos(x),
    b = sin(x),
    c = cos(y),
    d = sin(y),
    e = cos(z),
    f = sin(z);
  r[0] = c * e + d * b * f;
  r[1] = d * b * e - c * f;
  r[2] = d * a;
  r[3] = a * f;
  r[4] = a * e;
  r[5] = -b;
  r[6] = c * b * f - d * e;
  r[7] = d * f + c * b * e;
  r[8] = c * a;
}
/* r = Rx · Rz · Ry: lift the arm sideways first, then swing it */
function xzy(x, y, z) {
  const a = cos(x),
    b = sin(x),
    c = cos(y),
    d = sin(y),
    e = cos(z),
    f = sin(z);
  r[0] = e * c;
  r[1] = -f;
  r[2] = e * d;
  r[3] = a * f * c + b * d;
  r[4] = a * e;
  r[5] = a * f * d - b * c;
  r[6] = b * f * c - a * d;
  r[7] = b * e;
  r[8] = b * f * d + a * c;
}
/* joint j hangs from p at (x, y, z), turned by r */
function hang(j, p, x, y, z) {
  const o = j * 12,
    q = p * 12;
  for (let k = 0; k < 12; k += 4) {
    const a = W[q + k],
      b = W[q + k + 1],
      c = W[q + k + 2];
    W[o + k] = a * r[0] + b * r[3] + c * r[6];
    W[o + k + 1] = a * r[1] + b * r[4] + c * r[7];
    W[o + k + 2] = a * r[2] + b * r[5] + c * r[8];
    W[o + k + 3] = a * x + b * y + c * z + W[q + k + 3];
  }
}
function set(j, x, y, z) {
  const o = j * 12;
  for (let k = 0; k < 3; k++) {
    W[o + k * 4] = r[k * 3];
    W[o + k * 4 + 1] = r[k * 3 + 1];
    W[o + k * 4 + 2] = r[k * 3 + 2];
  }
  W[o + 3] = x;
  W[o + 7] = y;
  W[o + 11] = z;
}
function fit(j, x, y, z) {
  S[j * 3] = x;
  S[j * 3 + 1] = y;
  S[j * 3 + 2] = z;
}
/* a joint whose upward axis runs along (yx, yy, yz) and whose front leans to (fx, 0, fz) */
function aim(j, px, py, pz, yx, yy, yz, fx, fz) {
  let ax = yy * fz,
    ay = yz * fx - yx * fz,
    az = -yy * fx;
  const l = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1);
  ax *= l;
  ay *= l;
  az *= l;
  const o = j * 12;
  W[o] = ax;
  W[o + 4] = ay;
  W[o + 8] = az;
  W[o + 1] = yx;
  W[o + 5] = yy;
  W[o + 9] = yz;
  W[o + 2] = ay * yz - az * yy;
  W[o + 6] = az * yx - ax * yz;
  W[o + 10] = ax * yy - ay * yx;
  W[o + 3] = px;
  W[o + 7] = py;
  W[o + 11] = pz;
}
export const THIGH = REST[J.thighL][1] - REST[J.shinL][1],
  SHIN = REST[J.shinL][1] - REST[J.footL][1];
const legLift = new Float64Array(2); // how far each thigh is raised to the front, for the coat to follow
function leg(side, b, fx, fy, fz, pitch, yaw, bow) {
  const t = side < 0 ? J.thighL : J.thighR,
    q = J.hips * 12,
    ox = side * 0.094 * b.girth,
    oy = (REST[t][1] - REST[0][1]) * b.torso,
    hx = W[q] * ox + W[q + 1] * oy + W[q + 3],
    hy = W[q + 4] * ox + W[q + 5] * oy + W[q + 7],
    hz = W[q + 8] * ox + W[q + 9] * oy + W[q + 11],
    a = THIGH * b.leg,
    c = SHIN * b.leg;
  let dx = fx - hx,
    dy = fy - hy,
    dz = fz - hz,
    d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
  dx /= d;
  dy /= d;
  dz /= d;
  d = max(min(d, (a + c) * 0.9995), 0.08);
  /* the knee points where the foot points, turned out a little */
  const s = sin(yaw + side * bow),
    e = cos(yaw + side * bow),
    dot = s * dx + e * dz,
    kx = s - dx * dot,
    ky = -dy * dot,
    kz = e - dz * dot,
    kl = 1 / (sqrt(kx * kx + ky * ky + kz * kz) || 1),
    ca = max(-1, min(1, (a * a + d * d - c * c) / (2 * a * d))),
    sa = sqrt(1 - ca * ca) * a * kl,
    px = hx + dx * a * ca + kx * sa,
    py = hy + dy * a * ca + ky * sa,
    pz = hz + dz * a * ca + kz * sa,
    ex = hx + dx * d,
    ey = hy + dy * d,
    ez = hz + dz * d;
  aim(t, hx, hy, hz, (hx - px) / a, (hy - py) / a, (hz - pz) / a, s, e);
  aim(t + 1, px, py, pz, (px - ex) / c, (py - ey) / c, (pz - ez) / c, s, e);
  yxz(pitch, yaw, 0);
  set(t + 2, ex, ey, ez);
  legLift[side < 0 ? 0 : 1] = atan2(pz - hz, max(0.02, hy - py));
}
function arm(side, b, x, y, z, bend, wrist) {
  const a = side < 0 ? J.armL : J.armR;
  xzy(x, y, z);
  hang(a, J.chest, side * REST[J.armR][0] * b.shoulder * b.girth, (REST[a][1] - REST[J.chest][1]) * b.torso, 0.004);
  yxz(-bend, 0, 0);
  hang(a + 1, a, 0, (REST[a + 1][1] - REST[a][1]) * b.arm, 0);
  yxz(-wrist, 0, 0);
  hang(a + 2, a + 1, 0, (REST[a + 2][1] - REST[a + 1][1]) * b.arm, 0);
}
/* turn "where the joint is" into "where the clay modelled round it goes" */
function skin(j, out) {
  const o = j * 12,
    R = REST[j],
    a = S[j * 3],
    b = S[j * 3 + 1],
    c = S[j * 3 + 2];
  for (let k = 0; k < 12; k += 4) {
    const x = W[o + k] * a,
      y = W[o + k + 1] * b,
      z = W[o + k + 2] * c;
    out[o + k] = x;
    out[o + k + 1] = y;
    out[o + k + 2] = z;
    out[o + k + 3] = W[o + k + 3] - (x * R[0] + y * R[1] + z * R[2]);
  }
}
/* eyes and lids turn inside a slightly squashed ball that is set at an angle in the face:
   toe · squash · turn · unsquash · −toe */
const _e = new Float64Array(12);
function socket(j, b, toe, pitch, yaw, out) {
  const h = b.head,
    e = h * b.eye,
    R = REST[j],
    H = J.head * 12,
    sx = EYE.rx,
    sy = EYE.ry,
    sz = EYE.rz,
    c = cos(toe),
    s = sin(toe);
  yxz(pitch, yaw, 0);
  const m1 = (r[1] * sx) / sy,
    m2 = (r[2] * sx) / sz,
    m3 = (r[3] * sy) / sx,
    m5 = (r[5] * sy) / sz,
    m6 = (r[6] * sz) / sx,
    m7 = (r[7] * sz) / sy,
    a0 = r[0] * c + m2 * s,
    a2 = m2 * c - r[0] * s,
    a3 = m3 * c + m5 * s,
    a5 = m5 * c - m3 * s,
    a6 = m6 * c + r[8] * s,
    a8 = r[8] * c - m6 * s;
  _e[0] = (c * a0 + s * a6) * e;
  _e[1] = (c * m1 + s * m7) * e;
  _e[2] = (c * a2 + s * a8) * e;
  _e[4] = a3 * e;
  _e[5] = r[4] * e;
  _e[6] = a5 * e;
  _e[8] = (c * a6 - s * a0) * e;
  _e[9] = (c * m7 - s * m1) * e;
  _e[10] = (c * a8 - s * a2) * e;
  const lx = R[0] * h,
    ly = (R[1] - REST[J.head][1]) * h,
    lz = (R[2] - REST[J.head][2]) * h,
    o = j * 12;
  for (let k = 0; k < 12; k += 4) {
    const A = W[H + k],
      B = W[H + k + 1],
      C = W[H + k + 2],
      x = A * _e[0] + B * _e[4] + C * _e[8],
      y = A * _e[1] + B * _e[5] + C * _e[9],
      z = A * _e[2] + B * _e[6] + C * _e[10];
    out[o + k] = x;
    out[o + k + 1] = y;
    out[o + k + 2] = z;
    out[o + k + 3] = A * lx + B * ly + C * lz + W[H + k + 3] - (x * R[0] + y * R[1] + z * R[2]);
  }
}
function drape(j, parent, b, scale, x, z) {
  yxz(x, 0, z);
  const p = REST[parent],
    q = REST[j];
  hang(j, parent, (q[0] - p[0]) * scale, (q[1] - p[1]) * (parent === J.head ? scale : b.torso), (q[2] - p[2]) * scale);
  fit(j, scale, parent === J.head ? scale : 1, scale);
}

/* the hips' height when both legs are straight */
export const standing = b =>
  REST[J.footL][1] * b.foot + (THIGH + SHIN) * b.leg + (REST[0][1] - REST[J.thighL][1]) * b.torso;

/* the whole body: b = its proportions, p = its pose, out = 96 texels */
export function solve(b, p, out) {
  const g = b.girth * (1 - p.squash * 0.5),
    t = b.torso * (1 + p.squash),
    h = b.head;
  yxz(p.pitch, p.yaw, p.roll);
  set(J.hips, p.x, standing(b) + p.y, p.z);
  fit(J.hips, g, t, g);
  yxz(p.chestPitch + b.stoop, p.chestYaw, p.chestRoll);
  hang(J.chest, J.hips, 0, (REST[J.chest][1] - REST[0][1]) * t, 0);
  fit(J.chest, g * (1 + p.breath * 0.006), t, g * (1 + p.breath * 0.018));
  yxz(p.headPitch - b.stoop * 0.8, p.headYaw, p.headRoll);
  hang(J.head, J.chest, 0, (REST[J.head][1] - REST[J.chest][1]) * t, REST[J.head][2] + b.stoop * 0.12 + p.headZ);
  fit(J.head, h, h, h);
  arm(-1, b, p.alx, p.aly, p.alz, p.ale, p.alw);
  arm(1, b, p.arx, p.ary, p.arz, p.are, p.arw);
  for (let j = J.armL; j <= J.handR; j++)
    fit(j, b.armGirth, j === J.handL || j === J.handR ? b.armGirth : b.arm, b.armGirth);
  leg(-1, b, p.lfx, p.lfy, p.lfz, p.lfp, p.lfYaw, p.knee);
  leg(1, b, p.rfx, p.rfy, p.rfz, p.rfp, p.rfYaw, p.knee);
  for (let j = J.thighL; j <= J.footR; j++) {
    const foot = j === J.footL || j === J.footR;
    fit(j, foot ? b.foot : b.armGirth, foot ? b.foot : b.leg, foot ? b.foot : b.armGirth);
  }
  /* the skirt of the coat gives way to whichever leg pushes it; sitting, its back spreads out on the seat */
  for (let k = 0; k < 4; k++) {
    const j = J.hemFL + k,
      side = k & 1,
      front = k < 2,
      a = legLift[side],
      o = legLift[1 - side],
      push = front
        ? max(0, a * 0.86 + 0.02) + max(0, o) * 0.2
        : min(0, a * 0.8) + min(0, o) * 0.2 - max(0, min(a, o) - 0.75) * 1.55;
    yxz(-push + (front ? -p.hemF : p.hemB), 0, p.hemSide + (side ? 1 : -1) * abs(p.hemF + p.hemB) * 0.15);
    hang(j, J.hips, REST[j][0] * g, (REST[j][1] - REST[0][1]) * t, REST[j][2] * g);
    /* cloth pushed up or sat on lies closer to the leg than cloth that hangs */
    fit(j, g, t, g * (1 - 0.66 * min(1, max(0, abs(push) - 0.4) / 0.85)));
  }
  drape(J.scarf, J.chest, b, g, p.scarfX, p.scarfZ);
  drape(J.hat, J.head, b, h, p.hatX, p.hatZ);
  drape(J.tail, J.head, b, h, p.tailX, p.tailZ);
  drape(J.beard, J.head, b, h, p.open * 0.1, 0);
  for (let j = 0; j < J.eyeL; j++) skin(j, out);
  skin(J.beard, out);
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1,
      toe = side * EYE.toe,
      j = J.browL + s;
    socket(J.eyeL + s, b, toe, -p.gazeY * 0.55, p.gazeX * 0.62 - toe * 0.35, out);
    socket(J.lidUL + s, b, toe, p.lidU, 0, out);
    socket(J.lidDL + s, b, toe, -p.lidD, 0, out);
    yxz(0, 0, -side * p.browTilt);
    hang(
      j,
      J.head,
      REST[j][0] * h,
      (REST[j][1] - REST[J.head][1] + p.browY + (s ? 0 : p.browL)) * h,
      (REST[j][2] - REST[J.head][2]) * h
    );
    fit(j, h, h, h);
    skin(j, out);
  }
  const f = FACE_TEXEL * 4;
  out[f] = p.open;
  out[f + 1] = p.smile;
  out[f + 2] = p.wide;
  out[f + 3] = p.round;
}
/* A joint of the person solved last, as a THREE.Matrix4. With rest set the matrix is the joint's movement away from the
   resting pose, so a thing hung on it (a hymn book, a wand across the back) is placed in standing coordinates. */
export function frame(j, m, rest, ox = 0, oy = 0, oz = 0) {
  const e = m.elements,
    o = j * 12;
  if (rest) {
    ox = -REST[j][0];
    oy = -REST[j][1];
    oz = -REST[j][2];
  }
  for (let k = 0; k < 3; k++) {
    const q = o + k * 4;
    e[k] = W[q];
    e[4 + k] = W[q + 1];
    e[8 + k] = W[q + 2];
    e[12 + k] = W[q] * ox + W[q + 1] * oy + W[q + 2] * oz + W[q + 3];
  }
}
