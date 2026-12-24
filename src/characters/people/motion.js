/* How people move. A step is built from the ground up: the foot that carries the weight stands still on the snow while the
   body travels over it, and everything above follows from that. The upper body is a set of wishes that are eased towards;
   the feet are not eased, or they would slide. */
import { TAU, angWrap, clamp, lerp } from '../../core/kit.js';
import { standing } from './rig.js';

const { sin, cos, abs, max, min, pow, PI, exp, atan2, floor } = Math;
const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
/* glances and blinks need not disturb the town's own sequence of random numbers */
let seed = 48271;
const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
  between = (a, b) => a + (b - a) * chance();

/* the beat that the choir and the organist move to (set by the cathedral) */
export const CHOIR_BEAT = { t: 0, on: false };

export const newMotion = () => ({
  go: 0, // how much of the walk is in the body, 0 … 1
  run: 0,
  shift: 0, // which leg the weight rests on while standing
  shiftTo: 0,
  shiftT: 1,
  turn: 0,
  yaw: null,
  headYaw: 0,
  headPitch: 0,
  eyeT: 0,
  jitterX: 0,
  jitterY: 0,
  happy: 0,
  cold: 0,
  vy: 0,
  bob: 0,
  /* four things on springs: hem, scarf, hat, hair; two angles each with their speeds */
  hang: new Float64Array(16),
  seed: between(0, 100)
});
function spring(H, i, want, stiff, damp, dt) {
  const a = i * 2;
  H[a + 1] += ((want - H[a]) * stiff - H[a + 1] * damp) * dt;
  H[a] = clamp(H[a] + H[a + 1] * dt, -1.2, 1.2);
  return H[a];
}

/* one foot of a walking or running cycle. psi 0 … 1 begins when the heel lands; duty is the share spent on the ground */
const F = { y: 0, z: 0, pitch: 0 };
const ANKLE = 0.09,
  HEEL = 0.07,
  BALL = 0.1;
function onGround(z, pitch, f) {
  const s = sin(pitch),
    c = cos(pitch);
  if (pitch < 0) {
    F.y = (ANKLE * c - HEEL * s) * f;
    F.z = z - HEEL * f + (ANKLE * s + HEEL * c) * f;
  } else {
    F.y = (ANKLE * c + BALL * s) * f;
    F.z = z + BALL * f + (ANKLE * s - BALL * c) * f;
  }
  F.pitch = pitch;
}
function footfall(psi, duty, reach, run, lift, f) {
  const strike = lerp(-0.34, 0.05, run),
    off = lerp(0.82, 1.05, run);
  if (psi < duty) {
    const u = psi / duty;
    onGround(reach * (0.5 - u), u < 0.18 ? strike * (1 - u / 0.18) : off * pow(max(0, (u - 0.52) / 0.48), 1.6), f);
    return;
  }
  const w = (psi - duty) / (1 - duty);
  onGround(-reach * 0.5, off, f);
  const y1 = F.y,
    z1 = F.z;
  onGround(reach * 0.5, strike, f);
  const e = w * w * (3 - 2 * w);
  F.z = lerp(z1, F.z, lerp(e, w, 0.25));
  F.y = lerp(y1, F.y, e) + lift * sin(PI * pow(w, 0.8)) * (1 - 0.35 * w);
  F.pitch = lerp(off, strike, smooth(0, 0.85, w)) + run * 0.35 * sin(PI * w) * (1 - w);
}

const near_ = (a, b, k) => a + (b - a) * k;

export function animate(c, dt, face) {
  const p = c.rigPose,
    m = c.motion,
    b = c.shape.body,
    t = c.t,
    who = c.shape.who,
    child = c.shape.child,
    old = c.shape.old,
    v = c.speed / (c.scale * b.leg),
    moving = c.speed > 0.15,
    air = c.y > 0.01,
    vital = c.vital;
  /* ---------- the walk ---------- */
  m.go = near_(m.go, moving ? 1 : 0, 1 - exp(-(moving ? 12 : 9) * dt));
  m.run = near_(m.run, smooth(2.3, 3.8, v), 1 - exp(-8 * dt));
  const run = m.run,
    duty = v < 2 ? 0.64 - 0.06 * v : 0.52 * pow(2 / v, 0.8),
    want = (0.43 + 0.17 * smooth(0.6, 1.7, v)) * (old ? 0.86 : 1),
    period = clamp(want / max(0.05, v * duty), 0.36, 1.12),
    reach = min(want, v * duty * period) * b.leg;
  if (m.yaw === null) m.yaw = c.yaw;
  const spun = angWrap(c.yaw - m.yaw) / max(dt, 1e-3);
  m.yaw = c.yaw;
  m.turn = near_(m.turn, moving || c.pose || air ? 0 : clamp((abs(spun) - 0.5) * 0.6, 0, 1), 1 - exp(-10 * dt));
  if (moving) c.phase += (dt / period) * TAU;
  else if (m.turn > 0.03) c.phase += dt * 1.9 * TAU;
  const ph = (((c.phase / TAU) % 1) + 1) % 1,
    go = m.go,
    sway = who === 's' ? 1.9 : child ? 1.15 : old ? 0.9 : c.shape.g === 'f' ? 1.25 : 0.9,
    mid = cos(TAU * (ph - duty / 2)),
    step = cos(TAU * ph),
    bobA = lerp(0.013, 0.05, run) * (child ? 1.35 : 1),
    bob =
      -cos(2 * TAU * (ph - (duty / 2) * run)) * bobA + run * 0.03 - lerp(0.03, 0.05, run) - (who === 's' ? 0.01 : 0);
  /* ---------- standing: breath, weight from one leg to the other, a look around ---------- */
  m.shiftT -= dt;
  if (m.shiftT < 0) {
    m.shiftT = between(3.5, 8);
    m.shiftTo = chance() < 0.3 ? 0 : chance() < 0.5 ? -1 : 1;
  }
  m.shift = near_(m.shift, m.shiftTo, 1 - exp(-1.8 * dt));
  c.lookT -= dt;
  if (c.lookT < 0) {
    c.lookT = between(2.2, 6);
    c.lookW = chance() < 0.35 ? 0 : between(-0.6, 0.6);
    m.jitterY = between(-0.12, 0.1);
  }
  const breath = sin(t * (vital < 0.5 ? 1.5 : 1.9) + m.seed),
    still = 1 - go,
    sh = m.shift * still;
  let x = sh * 0.02 - mid * 0.017 * sway * go * (1 - run * 0.6),
    y = bob * go - abs(sh) * 0.006 + breath * 0.0015 * still,
    z = 0,
    yaw = step * lerp(0.1, 0.16, run) * go,
    roll = -mid * 0.045 * sway * go * (1 - run * 0.4) - sh * 0.035,
    pitch = go * lerp(0.02, 0.1, run),
    cPitch = go * lerp(0.02, 0.12, run) + breath * 0.006 + (1 - vital) * 0.09,
    cYaw = -step * lerp(0.19, 0.34, run) * go,
    cRoll = mid * 0.05 * sway * go + sh * 0.045,
    hPitch = -go * lerp(0.02, 0.15, run) + (1 - vital) * 0.2 + sin(t * 1.1 + m.seed) * 0.02 * still,
    hYaw = 0,
    hRoll = -(roll + cRoll) * 0.7 + sin(t * 0.55 + m.seed) * 0.035 * still,
    k = 1 - exp(-15 * dt),
    kh = 1 - exp(-6.5 * dt),
    squash = 0;
  const armA = lerp(0.42, 0.85, run) * (old ? 0.7 : child ? 1.15 : 1) * go,
    lag = cos(TAU * (ph - 0.045)),
    puff = (who === 's' ? 0.2 : 0) + (c.shape.fig === 'f' ? 0.02 : 0);
  let alx = lag * armA + 0.03,
    arx = -lag * armA + 0.03,
    alz = -0.17 - puff - go * 0.03 - run * 0.12 - breath * 0.012 * still,
    arz = 0.17 + puff + go * 0.03 + run * 0.12 + breath * 0.012 * still,
    aly = 0.15 + run * 0.5,
    ary = -0.15 - run * 0.5,
    ale = 0.2 + go * 0.12 + run * 1.0 + max(0, -alx) * 0.75,
    are = 0.2 + go * 0.12 + run * 1.0 + max(0, -arx) * 0.75,
    alw = 0.06,
    arw = 0.06;
  /* the feet */
  const f = b.foot,
    wide = (who === 's' ? 0.13 : 0.1) * b.girth,
    narrow = lerp(0.078, 0.058, run) * b.girth * (who === 's' ? 1.5 : 1),
    lift = lerp(0.045, 0.13, run) * (child ? 1.2 : 1),
    toe = who === 's' ? 0.32 : old ? 0.22 : 0.14;
  let lx = lerp(-wide, -narrow, go),
    rx = lerp(wide, narrow, go),
    ly = ANKLE * f,
    ry = ly,
    lz = -0.012 + max(0, sh) * 0.045,
    rz = 0.006 + max(0, -sh) * 0.045,
    lp = 0,
    rp = 0,
    lt = -lerp(toe + max(0, sh) * 0.1, 0.05, go),
    rt = lerp(toe + max(0, -sh) * 0.1, 0.05, go),
    bow = 0.05,
    quick = false; // the feet jump to their place instead of easing
  if (go > 0.01) {
    footfall(ph, duty, reach, run, lift, f);
    lz = lerp(lz, F.z, go);
    ly = lerp(ly, F.y, go);
    lp = F.pitch * go;
    footfall((ph + 0.5) % 1, duty, reach, run, lift, f);
    rz = lerp(rz, F.z, go);
    ry = lerp(ry, F.y, go);
    rp = F.pitch * go;
    quick = true;
  } else if (m.turn > 0.03) {
    const s = sin(TAU * ph) * m.turn;
    ly += max(0, s) * 0.045;
    ry += max(0, -s) * 0.045;
    x += s * 0.012;
  }
  let hemF = 0,
    hemB = run * 0.18 + go * 0.03,
    smile = lerp(-0.3, c.look.smile ?? 0.55, vital),
    open = 0,
    wideM = c.look.mouth ?? 1,
    round = 0,
    lidU = (1 - vital) * 0.26 + (old ? 0.1 : 0),
    lidD = 0,
    browY = 0,
    browTilt = (1 - vital) * 0.3 + (c.look.browTilt ?? 0),
    cold = c.cold;
  const bt = CHOIR_BEAT.t;
  /* ---------- what somebody is doing ---------- */
  if (cold > 0 && !c.pose && !air && !c.holding) {
    /* arms wrapped round, shoulders up, a shiver that comes and goes */
    const hug = cold * still,
      fit = smooth(0.2, 0.8, sin(t * 0.9 + m.seed * 3)) * hug,
      shake = sin(t * 47 + m.seed) * 0.013 * fit;
    alx = lerp(alx, -0.62, hug);
    arx = lerp(arx, -0.68, hug);
    alz = lerp(alz, 0.02, hug);
    arz = lerp(arz, -0.02, hug);
    aly = lerp(aly, 1.0, hug);
    ary = lerp(ary, -1.0, hug);
    ale = lerp(ale, 1.75, hug);
    are = lerp(are, 1.6, hug);
    cPitch += hug * 0.09;
    hPitch += hug * 0.02;
    cRoll += shake;
    x += shake * 0.4;
    hRoll += shake * 1.4;
    y -= hug * 0.012;
    browTilt += cold * 0.22;
    smile -= cold * 0.35;
    wideM *= 1 - cold * 0.12;
  }
  switch (c.pose) {
    case 'skate': {
      const s = sin(c.phase * 0.5),
        s1 = cos(c.phase * 0.5);
      x = s * 0.05;
      y = -0.075 + abs(s1) * 0.012;
      yaw = s * 0.12;
      roll = -s * 0.07;
      pitch = 0.16;
      cPitch = 0.16;
      cYaw = -s * 0.22;
      cRoll = s * 0.04;
      hPitch = -0.2;
      hRoll = s * 0.03;
      /* one long glide on each leg while the other pushes out behind */
      const L = smooth(-0.1, 1, s),
        Rr = smooth(-0.1, 1, -s);
      lx = -0.07 - L * 0.13;
      rx = 0.07 + Rr * 0.13;
      lz = 0.06 - L * 0.32;
      rz = 0.06 - Rr * 0.32;
      ly = 0.135 * f + L * 0.05;
      ry = 0.135 * f + Rr * 0.05;
      y += 0.045 * f;
      lp = L * 0.5;
      rp = Rr * 0.5;
      lt = -0.1 - L * 0.5;
      rt = 0.1 + Rr * 0.5;
      alz = -0.95 - s * 0.2;
      arz = 0.95 - s * 0.2;
      alx = s1 * 0.5;
      arx = -s1 * 0.5;
      ale = are = 0.35;
      hemB = 0.2;
      quick = true;
      break;
    }
    case 'sing':
    case 'choir': {
      const sing = c.pose === 'sing',
        s = sing ? sin(t * 2.6 + m.seed * 0.02) : sin((bt * TAU) / 3 + c.wt * 0.3);
      x = s * 0.022;
      y = -0.004 + abs(s) * 0.004;
      roll = -s * 0.03;
      cRoll = s * 0.075;
      cYaw = s * 0.05;
      hRoll = s * 0.05;
      hPitch = sing ? -0.1 + 0.05 * abs(s) : 0.1 + sin(bt * 2.1) * 0.05;
      hYaw = sing ? s * 0.06 : 0;
      alx = arx = sing ? -0.55 : -0.5;
      alz = sing ? -0.16 : -0.1;
      arz = -alz;
      aly = 0.5;
      ary = -0.5;
      ale = are = 1.35;
      alw = arw = 0.3;
      if (sing || CHOIR_BEAT.on) {
        /* long vowels: the mouth opens and rounds with the tune */
        const n = (sing ? t * 1.3 : bt * 0.5) + (sing ? m.seed : 0),
          i = floor(n),
          e = n - i,
          q = abs(sin(i * 12.9898) * 43758.5453) % 1;
        open = (0.45 + q * 0.5) * smooth(0, 0.18, e) * (1 - 0.75 * smooth(0.82, 1, e));
        round = q > 0.45 ? 0.75 : 0.25;
        browY += 0.012;
        smile = 0.45;
      }
      break;
    }
    case 'play': {
      const s = sin((bt * TAU) / 3);
      c.seated = true;
      cRoll = s * 0.06;
      cPitch = 0.12 + 0.03 * sin(bt * PI);
      hPitch = 0.12 + abs(sin(bt * PI)) * 0.08;
      hRoll = s * 0.05;
      alx = -0.72 + sin(t * 6.1 + 1.7) * 0.05;
      arx = -0.72 + sin(t * 7.3) * 0.05;
      alz = -0.12 + sin(t * 3.1) * 0.1;
      arz = 0.12 + sin(t * 2.7 + 1) * 0.1;
      aly = 0.1;
      ary = -0.1;
      ale = 0.75 + sin(t * 6.1) * 0.06;
      are = 0.75 + sin(t * 7.3 + 1) * 0.06;
      alw = -0.35 + sin(t * 12.2) * 0.12;
      arw = -0.35 + sin(t * 14.6) * 0.12;
      break;
    }
    case 'hop': {
      const h = (t * 1.35) % 1,
        up = h < 0.62 ? sin((h / 0.62) * PI) : 0,
        land = h > 0.62 ? sin(((h - 0.62) / 0.38) * PI) : 0;
      y = up * 0.3;
      squash = up * 0.07 - land * 0.13;
      alz = -0.75 - up * 0.75 + land * 0.2;
      arz = -alz;
      ale = are = 0.25 + up * 0.3;
      cPitch = -up * 0.05 + land * 0.06;
      hPitch = up * 0.08 - land * 0.1;
      hRoll = sin(t * 0.9) * 0.08;
      break;
    }
    case 'sit':
    case 'drive':
      c.seated = true;
      cPitch = -0.02 + breath * 0.008;
      alx = -0.42;
      arx = -0.46;
      alz = -0.1;
      arz = 0.1;
      aly = 0.55;
      ary = -0.55;
      ale = 0.95;
      are = 0.9;
      alw = arw = 0.2;
      if (c.pose === 'drive') {
        /* both hands on the wheel */
        alx = -1.12 + 0.05 * sin(t * 1.3);
        arx = -1.12 - 0.05 * sin(t * 1.3);
        alz = -0.02;
        arz = 0.02;
        aly = ary = 0;
        ale = are = 0.55;
      }
      break;
    case 'ground':
      /* down in the snow, knees drawn up, arms round them */
      y = 0.13 - standing(b);
      pitch = -0.12;
      cPitch = 0.24;
      hPitch = -0.1;
      lx = -0.1;
      rx = 0.1;
      lz = 0.3 * b.leg;
      rz = 0.34 * b.leg;
      alx = arx = -0.72;
      alz = 0.02;
      arz = -0.02;
      aly = 0.5;
      ary = -0.5;
      ale = are = 0.7;
      break;
    case 'kneel':
    case 'crouch': {
      /* down to the height of a child or a fawn: one knee in the snow */
      const down = c.pose === 'kneel';
      y = down ? -0.262 * b.leg : -0.22 * b.leg;
      pitch = 0.1;
      cPitch = 0.16;
      hPitch = -0.12;
      lx = -0.1;
      lz = down ? -0.3 * b.leg : -0.06;
      ly = down ? 0.112 : 0.12;
      lp = down ? 1.25 : 0.4;
      rx = 0.12;
      rz = 0.17 * b.leg;
      arx = -0.8;
      are = 0.55;
      arz = 0.08;
      ary = -0.3;
      alx = -0.5;
      ale = 1.1;
      alz = -0.05;
      aly = 0.6;
      hemF = 0.1;
      break;
    }
    case 'work':
      arx = -0.62 + sin(t * 5) * 0.2;
      alx = -0.52 + sin(t * 5 + 1.5) * 0.16;
      alz = -0.14;
      arz = 0.14;
      aly = 0.45;
      ary = -0.45;
      ale = 1.0 + sin(t * 5 + 1.9) * 0.16;
      are = 1.0 + sin(t * 5 + 0.4) * 0.2;
      cYaw = sin(t * 1.2) * 0.12;
      cPitch = 0.09 + sin(t * 5) * 0.012;
      hPitch = 0.14;
      hYaw = -cYaw * 0.4;
      break;
    default:
      c.seated = false;
  }
  if (c.pose !== 'sit' && c.pose !== 'play' && c.pose !== 'drive') c.seated = false;
  if (c.seated) {
    /* hips on the seat, knees over its edge, the feet hang or rest */
    const idle = child ? sin(t * 2.6 + m.seed) * 0.09 : 0;
    x = 0;
    y = c.sitY - standing(b);
    yaw = roll = 0;
    pitch = -0.02;
    lx = -0.1 * b.girth;
    rx = 0.1 * b.girth;
    lz = 0.27 * b.leg + idle;
    rz = 0.29 * b.leg - idle;
    ly = c.sitY - 0.345 * b.leg + abs(idle) * 0.3;
    ry = ly;
    lp = rp = 0.05;
    lt = -0.12;
    rt = 0.12;
    bow = 0.1;
    hemF = 0.02;
    hemB = 0;
  }
  if (c.holding && !c.seated) {
    arx = -0.36 - lag * armA * 0.18;
    arz = 0.16;
    ary = -0.12;
    are = 0.95;
    arw = -0.1;
  }
  if (air && !c.seated) {
    const up = c.vy > 0 || c.vy === undefined;
    quick = false;
    y = 0;
    lz = 0.13;
    ly = 0.24;
    lp = 0.35;
    rz = -0.12;
    ry = 0.17;
    rp = 0.65;
    alz = -1.35 - (up ? 0 : 0.35);
    arz = c.holding ? 0.7 : 1.35 + (up ? 0 : 0.35);
    alx = arx = -0.25;
    ale = are = 0.4;
    cPitch = -0.05;
    hPitch = -0.12;
    hemF = up ? -0.05 : 0.3;
    hemB = up ? 0 : 0.35;
    open = max(open, 0.35);
  }
  if (c.hopT > 0) {
    c.hopT -= dt;
    const u = clamp(1 - c.hopT / 0.45, 0, 1),
      h = sin(u * PI);
    if (!c.seated) {
      y += h * 0.22;
      ly += h * 0.24;
      ry += h * 0.24;
      lp += h * 0.6;
      rp += h * 0.6;
      squash += h * 0.04 - 0.05 * bump01(u);
      alz -= h * 0.5;
      arz += h * 0.5;
      quick = true;
    } else y += h * 0.05;
  }
  if (c.castT > 0) {
    c.castT -= dt;
    const u = clamp(1 - c.castT / 0.55, 0, 1); /* up and back, then a flick towards the target */
    arx = u < 0.4 ? lerp(-0.5, -2.5, u / 0.4) : lerp(-2.5, -1.25, min(1, (u - 0.4) / 0.25));
    are = u < 0.4 ? lerp(0.6, 0.75, u / 0.4) : lerp(0.75, 0.1, min(1, (u - 0.4) / 0.2));
    arz = 0.34;
    ary = 0;
    cYaw += u < 0.4 ? -0.18 : 0.14;
    hPitch += u < 0.4 ? -0.12 : 0.05;
    k = 1 - exp(-24 * dt);
  }
  if (c.waveT > 0) {
    c.waveT -= dt;
    const s = sin(t * 11.5);
    arz = 2.2;
    arx = -0.14;
    ary = 1.4;
    are = 0.62 + s * 0.42;
    arw = s * 0.18;
    cRoll -= 0.06;
    hRoll += 0.09;
  }
  /* ---------- where they look: the eyes go first, the head follows, the shoulders last ---------- */
  let gy = 0,
    gp = m.jitterY * still;
  if (c.lookK > 0.02) {
    const dx = c.lookX - c.x,
      dz = c.lookZ - c.z,
      a = angWrap(atan2(dx, dz) - c.yaw),
      d = max(0.4, Math.hypot(dx, dz)),
      e = atan2(c.lookY - ((c.lift || 0) + c.y + 1.54 * c.scale * (c.seated ? 0.8 : 1)), d);
    gy = clamp(a, -1.35, 1.35) * c.lookK * (abs(a) > 2.2 ? 0 : 1);
    gp = clamp(-e, -0.7, 0.6) * c.lookK;
  } else gy = c.lookW * still * (c.pose === 'choir' || c.pose === 'play' ? 0 : 1);
  if (c.gaze) gp -= c.gaze * 1.15;
  hPitch += gp * 0.72;
  hYaw += gy * 0.68 - (yaw + cYaw) * 0.85;
  cYaw += gy * 0.16 * still;
  /* ---------- feelings ---------- */
  if (c.happyT > 0) c.happyT -= dt;
  m.happy = near_(m.happy, c.happyT > 0 ? 1 : 0, 1 - exp(-(c.happyT > 0 ? 14 : 6) * dt));
  if (face) {
    const h = m.happy;
    c.blinkT -= dt;
    let shut = 0;
    if (c.blinkT < 0) {
      shut = sin(clamp(-c.blinkT / 0.17, 0, 1) * PI);
      if (c.blinkT < -0.17) c.blinkT = chance() < 0.15 ? 0.12 : between(1.8, 5.2);
    }
    /* a laugh closes the eyes from below; it comes in waves so that the eyes are seen again */
    const laugh = h * smooth(-0.62, -0.5, sin(t * 1.7 + m.seed));
    lidU = lerp(lidU, 0.33, laugh) + shut * 1.42 * (1 - laugh * 0.85);
    lidD = lerp(h * 0.34, 1.0, laugh) + shut * 0.05;
    if (c.surprise > 0) {
      c.surprise -= dt;
      const s = smooth(0, 0.3, c.surprise);
      lidU -= 0.16 * s;
      browY += 0.02 * s;
      open = max(open, 0.7 * s);
      round = max(round, s);
    }
    smile = lerp(smile, 1, h);
    browY += h * 0.013;
    browTilt *= 1 - h;
    if (c.talkT > 0 && c.pose !== 'choir' && c.pose !== 'sing') {
      /* syllables: each has its own size and shape, some are swallowed */
      const n = t * (old ? 4.6 : 5.6) + m.seed,
        i = floor(n),
        e = n - i,
        q = abs(sin(i * 12.9898) * 43758.5453) % 1,
        q2 = abs(sin(i * 78.233) * 12543.123) % 1;
      open = max(open, q < 0.16 ? 0 : (0.22 + q * 0.5) * sin(e * PI));
      round = q2 > 0.68 ? 0.7 : 0.05;
      wideM *= 0.88 + 0.2 * q2;
      browY += (q > 0.75 ? 0.012 : 0.003) * sin(e * PI);
      hPitch += 0.035 * sin(t * 4.1 + m.seed) + 0.02 * sin(n * PI);
      hRoll += 0.025 * sin(t * 2.3);
      if (!c.pose && !c.holding && c.waveT <= 0 && still > 0.8 && cold < 0.3) {
        /* the hands talk too */
        const g = smooth(-0.2, 0.7, sin(t * 1.7 + m.seed));
        arx = lerp(arx, -0.55 + 0.1 * sin(t * 5.1), g * 0.8);
        are = lerp(are, 1.1 + 0.18 * sin(t * 5.1 + 1), g * 0.8);
        ary = lerp(ary, 0.25, g * 0.8);
      }
    } else if (h > 0.3) open = max(open, 0.42 * h * (0.75 + 0.25 * sin(t * 9)));
    if (c.talkT > 0) c.talkT -= dt;
    const kf = 1 - exp(-26 * dt),
      ke = 1 - exp(-30 * dt);
    p.open = near_(p.open, open, kf);
    p.round = near_(p.round, round, kf);
    p.wide = near_(p.wide, wideM, kf);
    p.smile = near_(p.smile, smile, 1 - exp(-9 * dt));
    p.lidU = near_(p.lidU, lidU, shut > 0 ? 1 : 1 - exp(-26 * dt));
    p.lidD = near_(p.lidD, lidD, 1 - exp(-26 * dt));
    p.browY = near_(p.browY, browY, 1 - exp(-10 * dt));
    p.browTilt = near_(p.browTilt, browTilt, 1 - exp(-8 * dt));
    m.eyeT -= dt;
    if (m.eyeT < 0) {
      m.eyeT = between(0.4, 1.7);
      m.jitterX = between(-0.07, 0.07);
    }
    p.gazeX = near_(p.gazeX, clamp((gy - p.headYaw - p.chestYaw - p.yaw) * 1.5 + m.jitterX, -0.85, 0.85), ke);
    p.gazeY = near_(p.gazeY, clamp((p.headPitch - gp) * 1.2 - (1 - vital) * 0.25, -0.6, 0.65), ke);
    p.lidU += max(0, -p.gazeY) * 0.12 * kf;
  } else {
    if (c.talkT > 0) c.talkT -= dt;
  }
  /* ---------- settle into it ---------- */
  p.x = near_(p.x, x, k);
  p.y = near_(p.y, y, quick ? min(1, k * 1.7) : k);
  p.z = near_(p.z, z, k);
  p.yaw = near_(p.yaw, yaw, k);
  p.roll = near_(p.roll, roll, k);
  p.pitch = near_(p.pitch, pitch, k);
  p.squash = near_(p.squash, squash, min(1, k * 1.6));
  p.breath = breath * (1 - go * 0.6);
  p.chestPitch = near_(p.chestPitch, cPitch, k);
  p.chestYaw = near_(p.chestYaw, cYaw, k);
  p.chestRoll = near_(p.chestRoll, cRoll, k);
  p.headPitch = near_(p.headPitch, hPitch, kh);
  p.headYaw = near_(p.headYaw, hYaw, go > 0.3 ? k : kh);
  p.headRoll = near_(p.headRoll, hRoll, kh);
  p.alx = near_(p.alx, alx, k);
  p.arx = near_(p.arx, arx, k);
  p.alz = near_(p.alz, alz, k);
  p.arz = near_(p.arz, arz, k);
  p.aly = near_(p.aly, aly, k);
  p.ary = near_(p.ary, ary, k);
  /* the forearm arrives a moment after the upper arm */
  const ka = c.waveT > 0 || c.castT > 0 ? min(1, k * 1.5) : k * 0.75;
  p.ale = near_(p.ale, ale, ka);
  p.are = near_(p.are, are, ka);
  p.alw = near_(p.alw, alw, ka * 0.8);
  p.arw = near_(p.arw, arw, ka * 0.8);
  const kq = quick ? 1 : 1 - exp(-14 * dt);
  p.lfx = near_(p.lfx, lx, 1 - exp(-14 * dt));
  p.rfx = near_(p.rfx, rx, 1 - exp(-14 * dt));
  p.lfy = near_(p.lfy, ly, kq);
  p.rfy = near_(p.rfy, ry, kq);
  p.lfz = near_(p.lfz, lz, kq);
  p.rfz = near_(p.rfz, rz, kq);
  p.lfp = near_(p.lfp, lp, kq);
  p.rfp = near_(p.rfp, rp, kq);
  p.lfYaw = near_(p.lfYaw, lt, k);
  p.rfYaw = near_(p.rfYaw, rt, k);
  p.knee = near_(p.knee, bow, k);
  p.hemF = near_(p.hemF, hemF, k);
  p.hemB = near_(p.hemB, hemB, k);
  /* ---------- cloth and hair arrive last ---------- */
  if (face) {
    const vy = clamp((p.y - m.bob) / max(dt, 1e-3), -2, 2),
      jolt = clamp((vy - m.vy) * 0.22, -0.5, 0.5),
      wind = sin(t * 1.35 + m.seed) * 0.02,
      H = m.hang,
      h = min(dt, 0.034),
      side = (p.roll + p.chestRoll) * -1.4 - clamp(spun, -5, 5) * 0.05;
    m.bob = p.y;
    m.vy = vy;
    p.scarfX = min(0.03, spring(H, 0, -abs(jolt) * 1.3 - run * 0.12 + wind, 90, 9, h) - p.chestPitch * 0.75);
    p.scarfZ = spring(H, 1, side * 0.8 + wind, 70, 7, h);
    p.hatX = spring(H, 2, go * 0.05 + run * 0.2 - jolt * 0.9, 80, 6, h);
    p.hatZ = spring(H, 3, side * 1.2 + wind + jolt * 0.5, 60, 5, h);
    p.tailX = max(-0.12, spring(H, 4, go * 0.07 + run * 0.42 + jolt * 0.8 - p.headPitch * 0.7, 70, 7, h));
    p.tailZ = spring(H, 5, side * 1.3 + wind, 60, 6, h);
    p.hemSide = spring(H, 6, side * 0.35, 80, 9, h);
  }
}
const bump01 = u => (u < 0.12 ? 1 - u / 0.12 : u > 0.88 ? (u - 0.88) / 0.12 : 0);
