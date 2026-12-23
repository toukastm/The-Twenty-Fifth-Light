import * as THREE from 'three';
import { CM, S, TAU, clamp, hash1, lerp, noise, spline, wrapPi } from './maths.js';
import { TAIL_N } from './anatomy.js';
const { PI, sin, cos, sqrt, abs, min, max, floor, atan2, acos, exp, pow } = Math;

/* ======================================================================== *
 * 6. Motion: planted walking gait, inverse kinematics, resting poses
 * ======================================================================== */

// a pose is 3 Euler angles per bone, then root offset xyz, then fore-aft glide of the four limb roots
export const TRAIL = 7,
  GLIDE = { fL: 3, fR: 4, hL: 5, hR: 6 };
export const REST_STATES = { loaf: 1, sleep: 1, groom: 1, sit: 1 };

/** constants the solvers need, measured once per breed from the finished skeleton */
export function legData(A) {
  const out = {};
  for (const [pre, g, par] of [
    ['f', A.front, 'chest'],
    ['h', A.hind, 'pelvis']
  ])
    for (const sd of ['L', 'R']) {
      const u = [g.E[1] - g.S[1], g.E[2] - g.S[2]],
        l = [g.W[1] - g.E[1], g.W[2] - g.E[2]];
      const toeY = g.paw[1] * 0.8,
        toeZ = g.P[2] - g.paw[2] * 0.1;
      const m = [g.W[1] - toeY, g.W[2] - toeZ]; // toe joint -> wrist/hock
      const d = [u[0] + l[0], u[1] + l[1]];
      const bend = Math.sign(wrapPi(atan2(u[1], u[0]) - atan2(d[1], d[0]))) || (pre === 'f' ? 1 : -1);
      out[pre + sd] = {
        id: pre + sd,
        hind: pre === 'h',
        par,
        parI: A.index[par],
        i: [1, 2, 3, 4].map(n => A.index[pre + sd + n]),
        S: [g.S[1], g.S[2]],
        u,
        l,
        m,
        toe: [toeY, toeZ],
        lu: Math.hypot(u[0], u[1]),
        ll: Math.hypot(l[0], l[1]),
        au: atan2(u[1], u[0]),
        al: atan2(l[1], l[0]),
        bend,
        x: g.P[0]
      };
    }
  return out;
}

const rot2 = (v, a) => {
  const c = cos(a),
    s = sin(a);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
};

/** sagittal forward kinematics of the trunk: [y, z, pitch] of a bone's pivot in animal space */
function trunkFK(build, P, name) {
  const A = build.A,
    chain = build.chains[name];
  const n = P.length - TRAIL;
  let y = A.bones[0].p[1] + P[n + 1],
    z = A.bones[0].p[2] + P[n + 2],
    a = P[0];
  for (let k = 1; k < chain.length; k++) {
    const b = A.bones[chain[k]],
      p = A.bones[b.parent].p;
    const o = rot2([b.p[1] - p[1], b.p[2] - p[2]], a);
    y += o[0];
    z += o[1];
    a += P[chain[k] * 3];
  }
  return [y, z, a];
}

/** place one paw: toe = [y, z] of the toe joint, meta = absolute pitch of the pastern, pawPitch = absolute pitch of the paw */
function solveLeg(build, P, leg, toe, meta, pawPitch) {
  const A = build.A,
    fk = trunkFK(build, P, leg.par);
  const pb = A.bones[leg.parI].p;
  const hip = rot2([leg.S[0] - pb[1], leg.S[1] - pb[2] + P[P.length - TRAIL + GLIDE[leg.id]]], fk[2]);
  const m = rot2(leg.m, meta);
  const dy = toe[0] + m[0] - fk[0] - hip[0],
    dz = toe[1] + m[1] - fk[1] - hip[1];
  const d = clamp(Math.hypot(dy, dz), abs(leg.lu - leg.ll) + 1e-4, (leg.lu + leg.ll) * 0.9995);
  const ad = atan2(dz, dy);
  const ca = clamp((leg.lu * leg.lu + d * d - leg.ll * leg.ll) / (2 * leg.lu * d), -1, 1);
  const cb = clamp((leg.ll * leg.ll + d * d - leg.lu * leg.lu) / (2 * leg.ll * d), -1, 1);
  const u = wrapPi(ad + leg.bend * acos(ca) - leg.au - fk[2]);
  const l = wrapPi(ad - leg.bend * acos(cb) - leg.al - fk[2] - u);
  P[leg.i[0] * 3] = u;
  P[leg.i[1] * 3] = l;
  P[leg.i[2] * 3] = wrapPi(meta - fk[2] - u - l);
  P[leg.i[3] * 3] = wrapPi(pawPitch - meta);
}

/** seeded, smooth random signal */
const drift = (t, seed) => noise(t, seed * 17.3, seed * 5.1);
/** rare short events: returns 0..1 pulses of `dur` seconds about every `every` seconds */
function pulse(t, every, dur, seed) {
  const n = floor(t / every),
    start = hash1(n + seed * 31.7) * (every - dur),
    x = (t - n * every - start) / dur;
  return x > 0 && x < 1 ? sin(PI * x) : 0;
}

/** standing and walking for dogs and cats; also the idle stance when moveSpeed is 0 */
export function poseWalk(rig, P, dt, speed) {
  const build = rig.build,
    A = build.A,
    I = A.index,
    ud = rig.data,
    t = rig.time,
    seed = rig.seed;
  const n = P.length - TRAIL;
  P.fill(0);
  rig.speed += (max(speed, 0) / rig.scale - rig.speed) * (dt > 0 ? 1 - exp(-dt * 7) : 1);
  const v = rig.speed,
    leg = A.front.S[1];
  const fr = v / sqrt(9.81 * leg);
  const w = S(0.02, 0.16, v);
  const trot = S(0.5, 0.95, fr) * (A.isCat ? 0.8 : 1);
  const duty = lerp(0.66, 0.5, S(0.2, 1.1, fr));
  const amp = leg * (A.isCat ? 0.62 + 0.8 * min(fr, 1) : 0.56 + 0.72 * min(fr, 1.1));
  const freq = (v * duty) / amp; // stance foot speed == body speed
  ud.phase = (((ud.phase + freq * TAU * dt) % TAU) + TAU) % TAU;
  const cyc = ud.phase / TAU,
    w2 = cyc * 2 * TAU;
  const bob = leg * (0.012 + 0.016 * trot) * w;
  P[n + 1] = -leg * (0.05 + 0.035 * min(fr, 1)) * w - leg * 0.008 + bob * sin(w2 + 0.6);
  const sway = w * (A.isCat ? 1.3 : 1);
  const ph = ud.phase;
  P[0] = -0.012 * w * sin(w2);
  P[1] = 0.045 * sway * sin(ph);
  P[2] = 0.03 * sway * cos(ph);
  P[I.spine1 * 3 + 1] = -0.05 * sway * sin(ph);
  P[I.spine1 * 3 + 2] = -0.018 * sway * cos(ph);
  P[I.spine2 * 3 + 1] = -0.03 * sway * sin(ph);
  P[I.spine2 * 3 + 2] = -0.018 * sway * cos(ph);
  P[I.chest * 3 + 1] = 0.03 * sway * sin(ph);
  P[I.chest * 3] = 0.01 * w * sin(w2 + 1);
  const off = { hL: 0, fL: lerp(0.25, 0.5, trot), hR: 0.5, fR: lerp(0.75, 1, trot) };
  const lift = leg * (A.isCat ? 0.17 : 0.2) * (0.75 + 0.35 * min(fr, 1));
  for (const id in build.legs) {
    const L = build.legs[id];
    const p = (cyc + off[id]) % 1;
    let x,
      y = 0,
      meta,
      paw = 0;
    if (p < duty) {
      const k = p / duty;
      x = 0.5 - k;
      meta = lerp(-0.12, L.hind ? 0.62 : 0.72, S(0.45, 1, k)) - 0.1 * S(0.35, 0, k);
    } else {
      const k = (p - duty) / (1 - duty);
      // hermite swing: leaves and lands at ground speed, so there is no skid
      const m = (1 - duty) / duty,
        h = k * k * (3 - 2 * k);
      x = -0.5 + h - m * (k * (1 - k) * (1 - k) - k * k * (1 - k));
      y = lift * pow(sin(PI * pow(k, 0.85)), 1.2);
      meta = L.hind
        ? lerp(0.62, -0.22, S(0.1, 1, k)) + 0.45 * sin(PI * min(k * 1.2, 1))
        : lerp(0.72, -0.22, S(0.15, 1, k)) + 0.75 * sin(PI * min(k * 1.15, 1));
      paw = 0.75 * sin(PI * min(k * 1.2, 1)) * (L.hind ? 0.7 : 1);
    }
    const back = L.hind ? 0.02 * leg : -0.015 * leg;
    // toes roll over: as the pastern tips forward the toe joint rises a touch
    const sx = (id[1] === 'L' ? 1 : -1) * L.x;
    let roll = P[2],
      yaw = P[1];
    if (!L.hind) {
      roll += P[I.spine1 * 3 + 2] + P[I.spine2 * 3 + 2];
      yaw += P[I.spine1 * 3 + 1] + P[I.spine2 * 3 + 1] + P[I.chest * 3 + 1];
    }
    P[n + GLIDE[id]] = x * amp * (L.hind ? 0.1 : 0.26) * w; // shoulder blade slides with the stride
    solveLeg(
      build,
      P,
      L,
      [L.toe[0] + y * w - sx * roll + 0.0006 * w, L.toe[1] + (x * amp + back) * w + sx * yaw],
      meta * w,
      paw * w
    );
    P[L.i[3] * 3 + 2] = -roll;
    P[L.i[3] * 3 + 1] = -yaw; // soles stay flat and straight
  }
  const look = 1 - 0.55 * w;
  const nod = (A.isCat ? 0.02 : 0.045) * w * sin(w2 + 1.2);
  P[I.neck1 * 3] = nod + (A.isCat ? 0.16 : 0.1) * w + 0.05 * drift(t * 0.3, seed + 2);
  P[I.neck2 * 3] = 0.02 * look * drift(t * 0.4, seed + 3);
  P[I.head * 3] =
    -nod * 0.8 - (A.isCat ? 0.12 : 0.04) * w + (A.isCat ? 0.06 : 0.1) + 0.1 * look * drift(t * 0.35, seed + 4);
  P[I.neck2 * 3 + 1] = 0.3 * look * drift(t * 0.22, seed + 5) - 0.02 * sway * sin(ph);
  P[I.head * 3 + 1] = 0.35 * look * drift(t * 0.27, seed + 6);
  P[I.head * 3 + 2] = 0.12 * look * drift(t * 0.2, seed + 7);
  poseTail(rig, P, w);
  poseEars(rig, P, w, w2);
  if (A.sheet.pant) {
    const pant = A.sheet.pant;
    P[I.jaw * 3] = pant * (0.85 + 0.15 * sin(t * 11));
    P[I.tongue * 3] = 0.05 * sin(t * 11 + 1) - pant * 0.25;
  } else if (!A.isCat) P[I.jaw * 3] = 0.02;
  poseEyes(rig, P, 0);
  return 1 + (A.isCat ? 0.012 : 0.02) * sin(t * (A.sheet.pant ? 9 : 3.4));
}

function poseTail(rig, P, w) {
  const A = rig.build.A,
    t = rig.time,
    tl = A.sheet.tail;
  const axes = rig.build.tailAxes;
  for (let i = 0; i < TAIL_N; i++) {
    const b = A.index['tail' + (i + 1)] * 3,
      ax = axes[i];
    let a;
    if (A.isCat) {
      a =
        (0.07 + 0.03 * i) *
        sin(t * (1.5 + 0.9 * w) - i * 0.42 + rig.seed) *
        (0.75 + 0.25 * drift(t * 0.3, rig.seed + 9));
      P[b] += 0.035 * sin(t * 1.1 - i * 0.34 + rig.seed * 2);
    } else {
      const [a0, a1, f] = tl.wag,
        keen = 0.72 + 0.28 * drift(t * 0.35, rig.seed + 9);
      a = (i ? (a1 * 6) / TAIL_N : a0) * keen * sin(t * f - i * 0.37 + rig.seed);
      if (i === 0) P[1] += 0.04 * keen * sin(t * f + rig.seed - 0.3) * (A.sheet.id === 'corgi' ? 1.6 : 0.6);
    }
    P[b + 1] += a * ax[1];
    P[b + 2] += a * ax[2];
  }
}

function poseEars(rig, P, w, w2) {
  const A = rig.build.A,
    I = A.index,
    t = rig.time,
    s = rig.seed;
  const floppy = A.sheet.ear.path[A.sheet.ear.path.length - 1][1] < 0;
  for (const [n, sd, k] of [
    ['earL', 1, 0],
    ['earR', -1, 7]
  ]) {
    const a = I[n + '1'] * 3,
      b = I[n + '2'] * 3;
    if (floppy) {
      const flap = w * (0.09 * sin(w2 - 0.7) + 0.05) + 0.03 * drift(t * 0.8, s + k);
      P[a + 2] += sd * max(flap, -0.02);
      P[b + 2] += sd * w * 0.16 * max(sin(w2 - 1.7), -0.1);
      P[a] += 0.06 * w * sin(w2 - 1.2);
    } else {
      const tw = pulse(t, 3.6, 0.22, s + k) + 0.8 * pulse(t, 9.1, 0.16, s + k + 3);
      P[a + 1] += sd * (0.3 * tw + 0.12 * drift(t * 0.4, s + k));
      P[a + 2] += -sd * 0.14 * tw;
      P[a] += -0.1 * tw + 0.03 * w * sin(w2 - 0.8);
      P[b] += 0.05 * w * sin(w2 - 1.6) + 0.06 * tw;
    }
  }
}

/** shut: 0 open .. 1 closed, blinks are added on top */
function poseEyes(rig, P, shut) {
  const A = rig.build.A,
    t = rig.time,
    s = rig.seed;
  const n = floor(t / 4.2),
    st = hash1(n + s * 13.1) * 3.6,
    x = (t - n * 4.2 - st) / 0.17;
  const blink = x > 0 && x < 1 ? sin(PI * x) : 0;
  const full = A.eyeSheet.open[0] + A.eyeSheet.open[1] + 0.03;
  const c = max(shut, blink) * full;
  P[A.index.lidL * 3] = c;
  P[A.index.lidR * 3] = c;
  const gx = 0.16 * (hash1(floor(t / 1.7) + s) - 0.5),
    gy = 0.1 * (hash1(floor(t / 2.3) + s + 5) - 0.5);
  for (const e of ['eyeL', 'eyeR']) {
    P[A.index[e] * 3 + 1] = gx;
    P[A.index[e] * 3] = gy;
  }
}

/* ---- resting cats ------------------------------------------------------- */

/** static part of a resting pose; root height and `lean` are found afterwards by settleRest() */
function restPose(build, P, state, lean, fore) {
  const A = build.A,
    I = A.index,
    leg = A.front.S[1],
    hip = A.hind.S[1];
  const set = (b, x, y, z) => {
    const i = I[b] * 3;
    P[i] = x;
    P[i + 1] = y || 0;
    P[i + 2] = z || 0;
  };
  const root = (bone, S) => {
    const f = trunkFK(build, P, bone),
      p = A.bones[I[bone]].p,
      r = rot2([S[0] - p[1], S[1] - p[2]], f[2]);
    return [f[0] + r[0], f[1] + r[1]];
  };
  if (state === 'sit') {
    // haunches down, spine rounded forward, forelegs straight under the shoulders
    set('pelvis', -1.02 * lean);
    set('spine1', 0.2 * lean);
    set('spine2', 0.26 * lean);
    set('chest', 0.1);
    const chest = -0.56 * lean + 0.1;
    set('neck1', 0.06);
    set('neck2', 0.16);
    set('head', 0.08 - chest - 0.22);
    const h = root('pelvis', build.legs.hL.S),
      c = root('chest', build.legs.fL.S);
    for (const sd of ['L', 'R']) {
      const H = build.legs['h' + sd],
        F = build.legs['f' + sd],
        k = sd === 'L' ? 1 : -1;
      solveLeg(build, P, H, [H.toe[0], h[1] + hip * 0.56], -1.4, 0);
      P[H.i[0] * 3 + 1] = k * 0.2;
      solveLeg(build, P, F, [F.toe[0], c[1] + leg * 0.05], 0.05, 0);
    }
  } else if (state === 'loaf') {
    set('pelvis', -0.17);
    set('spine1', 0.06);
    set('spine2', 0.04);
    set('chest', -0.06);
    set('neck1', 0.12);
    set('neck2', 0.14);
    set('head', 0);
    const h = root('pelvis', build.legs.hL.S),
      c = root('chest', build.legs.fL.S);
    for (const sd of ['L', 'R']) {
      const H = build.legs['h' + sd],
        F = build.legs['f' + sd],
        k = sd === 'L' ? 1 : -1;
      solveLeg(build, P, H, [H.toe[0] * 0.95, h[1] + hip * 0.25], -1.44, 0);
      P[H.i[0] * 3 + 1] = k * 0.16;
      if (A.sheet.mass < 1.12) {
        // lighter cats rest with the paws laid out in front
        const flat = -1.42,
          f = rot2(F.m, flat);
        solveLeg(build, P, F, [A.front.r[2] * 1.05 - f[0], c[1] + leg * (0.02 + 0.4 * fore) - f[1]], flat, 0);
        P[F.i[0] * 3 + 1] = -k * 0.14;
        continue;
      }
      // forearms lie along the ground, paws folded back under the chest
      const meta = 1.62,
        m = rot2(F.m, meta);
      solveLeg(
        build,
        P,
        F,
        [A.front.r[2] * 1.15 + leg * 0.03 - m[0], c[1] + leg * (0.16 + 0.4 * fore) - m[1]],
        meta,
        meta + 0.1
      );
      P[F.i[0] * 3 + 1] = -k * 0.24;
    }
  } else {
    // sleep: legs gathered against the belly; the spine itself is curled by curlSpine()
    for (const sd of ['L', 'R']) {
      const k = sd === 'L' ? 1 : -1;
      set('f' + sd + '1', 0.55, 0.42 - k * 0.1);
      set('f' + sd + '2', -1.9);
      set('f' + sd + '3', 0.7);
      set('f' + sd + '4', 0.2);
      set('h' + sd + '1', -1.12, k * 0.04);
      set('h' + sd + '2', 1.5);
      set('h' + sd + '3', -1.7);
      set('h' + sd + '4', -0.1);
    }
  }
}

// sleeping curl, per bone: compass heading towards the cat's left, pitch (nose down), roll onto its side
const CURL = [
  ['pelvis', -0.55, 0, 0.62],
  ['spine1', 0.05, 0.03, 0.62],
  ['spine2', 0.72, 0.05, 0.56],
  ['chest', 1.38, 0.12, 0.46],
  ['neck1', 1.95, 0.72, 0.3],
  ['neck2', 2.45, 0.85, 0.18],
  ['head', 2.95, 0.12, -0.1]
];
const TAIL_PATHS = {
  // compass headings along the tail: 0 points behind, + curls to the cat's left
  sit: [1.0, 1.65, 2.3, 2.75, 3.05, 3.3],
  loaf: [0.85, 1.5, 2.2, 2.7, 3.0, 3.2],
  sleep: [0.3, 0.9, 1.5, 2.05, 2.55, 3.0]
};

/** settle each resting pose so the cat's real skin touches y = 0, then drape its tail along the ground */
export function settleRest(build) {
  const A = build.A,
    I = A.index,
    list = makeSkeleton(A).list;
  const N = A.bones.length * 3 + TRAIL,
    n = N - TRAIL;
  const M = A.bones.map(() => new THREE.Matrix4());
  const inv = A.bones.map(b =>
    (b.q ? new THREE.Matrix4().makeBasis(vec(b.q[0]), vec(b.q[1]), vec(b.q[2])) : new THREE.Matrix4()).setPosition(
      vec(b.p)
    )
  );
  inv.forEach(m => {
    const c = m.clone();
    if (m.invert) m.copy(c).invert();
    else m.getInverse(c);
  });
  const v = new THREE.Vector3(),
    acc = new THREE.Vector3(),
    o = new THREE.Vector3(),
    a = new THREE.Vector3(),
    d = new THREE.Vector3();
  const e = new THREE.Euler(),
    q = new THREE.Quaternion(),
    qp = new THREE.Quaternion(),
    q2 = new THREE.Quaternion();
  const flip = x => (x.invert ? x.invert() : x.inverse());
  const pose = P => {
    applyPose(A, list, P, 1);
    list[0].updateMatrixWorld(true);
    list.forEach((b, i) => M[i].multiplyMatrices(b.matrixWorld, inv[i]));
  };
  const local = (P, name) => {
    e.setFromQuaternion(q);
    const k = I[name] * 3;
    P[k] = e.x;
    P[k + 1] = e.y;
    P[k + 2] = e.z;
  };
  const bounds = pick => {
    const b = { y: 9, x0: 9, x1: -9, z0: 9, z1: -9 };
    for (const c of A.charts)
      if (pick(c))
        for (let j = 0; j <= c.ns; j++)
          for (let i = 0; i < c.nu; i += 2) {
            const p = c.get(i, j);
            let W = 0;
            acc.set(0, 0, 0);
            v.set(p[0], p[1], p[2]);
            for (const [k, w] of c.skin(i, j)) {
              o.copy(v).applyMatrix4(M[k]);
              acc.addScaledVector(o, w);
              W += w;
            }
            acc.multiplyScalar(1 / W);
            if (acc.y < b.y) b.y = acc.y;
            if (acc.x < b.x0) b.x0 = acc.x;
            if (acc.x > b.x1) b.x1 = acc.x;
            if (acc.z < b.z0) b.z0 = acc.z;
            if (acc.z > b.z1) b.z1 = acc.z;
          }
    return b;
  };
  const isTorso = c => c.id === 'torso',
    isHead = c => c.id === 'head' || c.id === 'jaw';
  const curl = new THREE.Euler(0, 0, 0, 'YXZ');
  const curlSpine = (P, dip) => {
    // world orientation per bone, converted to local rotations
    for (const [name, yaw, pitch, roll] of CURL) {
      const i = I[name],
        par = A.bones[i].parent;
      curl.set(pitch + (name === 'neck1' || name === 'neck2' ? dip : 0), yaw, roll, 'YXZ');
      q.setFromEuler(curl);
      if (par >= 0) {
        list[par].getWorldQuaternion(qp);
        q.premultiply(flip(qp));
      }
      local(P, name);
      pose(P);
    }
  };
  const reach = A.front.S[1] * 0.985;
  build.rest = {};
  build.swish = {};
  for (const state of ['sit', 'loaf', 'sleep']) {
    const P = new Float32Array(N);
    let lean = 1;
    P[n + 1] = -A.hind.S[1] * 0.6;
    if (state === 'sleep') {
      restPose(build, P, state, 1);
      pose(P);
      curlSpine(P, 0);
      for (let it = 0; it < 2; it++) {
        P[n + 1] -= bounds(c => isTorso(c) || c.part === 'legF' || c.part === 'legH').y - 0.001;
        pose(P);
        let lo = -0.7,
          hi = 0.7; // lower the chin until it rests
        for (let k = 0; k < 9; k++) {
          const m = (lo + hi) / 2;
          curlSpine(P, m);
          if (bounds(isHead).y < 0.004) hi = m;
          else lo = m;
        }
      }
    } else
      for (let it = 0; it < 14; it++) {
        restPose(build, P, state, lean, 0);
        pose(P);
        P[n + 1] -= bounds(isTorso).y + (state === 'sit' ? 0.004 : 0.003);
        if (state === 'sit') {
          const f = trunkFK(build, P, 'chest'),
            p = A.bones[I.chest].p,
            S = build.legs.fL.S;
          lean = clamp(lean + (reach - f[0] - rot2([S[0] - p[1], S[1] - p[2]], f[2])[0]) * 2.2, 0.5, 1.35);
        }
      }
    if (state === 'loaf')
      for (let k = 0; k <= 8; k++) {
        // slide the forearms forward until the elbows clear the ground
        restPose(build, P, state, lean, k / 8);
        pose(P);
        if (bounds(c => c.part === 'legF').y > -0.001) break;
      }
    else if (state === 'sit') restPose(build, P, state, lean);
    pose(P);
    const low = bounds(c => c.part !== 'tail' && c.part !== 'ear').y;
    if (low < 0 || state === 'sleep') P[n + 1] -= low;
    // drape the tail
    const swish = [];
    for (let i = 0; i < TAIL_N; i++) swish.push([0, 0, 0]);
    const radii = A.sheet.tail.r.map(r => [r * CM]),
      tc = A.charts.find(c => c.id === 'tail');
    for (let i = 0; i < TAIL_N; i++) {
      pose(P);
      const name = 'tail' + (i + 1),
        b = list[I[name]];
      const p0 = A.bones[I[name]].p,
        p1 = i < TAIL_N - 1 ? A.bones[I['tail' + (i + 2)]].p : tc.tailAt(0.999);
      a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      const len = a.length();
      a.normalize();
      o.setFromMatrixPosition(b.matrixWorld);
      const up = clamp((spline(radii, (i + 1) / TAIL_N)[0] * 1.03 + 0.0015 - o.y) / len, i > 1 ? -0.75 : -0.6, 0.6),
        h = spline(
          TAIL_PATHS[state].map(x => [x]),
          i / (TAIL_N - 1)
        )[0],
        flat = sqrt(1 - up * up);
      d.set(sin(h) * flat, up, -cos(h) * flat);
      b.parent.getWorldQuaternion(qp);
      d.applyQuaternion(flip(qp));
      q.setFromUnitVectors(a, d);
      const k = I[name] * 3,
        g = swish[i];
      e.setFromQuaternion(q);
      const ex = e.x,
        ey = e.y,
        ez = e.z; // how to swing this joint level with the ground
      d.set(0, 1, 0).applyQuaternion(qp);
      q2.setFromAxisAngle(d, 0.02).multiply(q);
      e.setFromQuaternion(q2);
      g[0] = wrapPi(e.x - ex) / 0.02;
      g[1] = wrapPi(e.y - ey) / 0.02;
      g[2] = wrapPi(e.z - ez) / 0.02;
      P[k] = ex;
      P[k + 1] = ey;
      P[k + 2] = ez;
    }
    pose(P); // centre the footprint on the group's origin
    const b = bounds(c => c.id !== 'tail' && c.part !== 'ear');
    P[n] -= (b.x0 + b.x1) / 2;
    P[n + 2] -= (b.z0 + b.z1) / 2;
    build.rest[state] = P;
    build.swish[state] = swish;
  }
  build.rest.groom = build.rest.sit;
  build.swish.groom = build.swish.sit;
}

export function poseRest(rig, P, dt, state) {
  const build = rig.build,
    A = build.A,
    I = A.index,
    t = rig.time,
    s = rig.seed,
    ud = rig.data;
  P.set(build.rest[state]);
  rig.speed = 0;
  const rate = state === 'sleep' ? 1.7 : 2.3; // breaths, radians per second
  ud.phase = (ud.phase + rate * dt) % TAU;
  const br = sin(ud.phase),
    n = P.length - TRAIL;
  const add = (b, k, v) => {
    P[I[b] * 3 + k] += v;
  };
  add('chest', 0, -0.01 * br);
  add('neck1', 0, 0.008 * br);
  // tail tip curls and flicks
  const flick = pulse(t, 5.3, 1.4, s + 1),
    lazy = state === 'sleep' ? 0.35 : 1;
  for (let i = TAIL_N - 5; i < TAIL_N; i++) {
    const g = build.swish[state][i],
      k = i - TAIL_N + 6,
      b = I['tail' + (i + 1)] * 3;
    const a = lazy * (k * 0.045 * sin(t * 1.15 - i * 0.4 + s) + flick * 0.14 * sin(t * 6 - i * 0.5));
    P[b] += a * g[0];
    P[b + 1] += a * g[1];
    P[b + 2] += a * g[2];
  }
  poseEars(rig, P, 0, 0);
  let shut = 0,
    breath = 1 + 0.028 * br;
  if (state === 'sleep') {
    shut = 1;
    add('head', 0, 0.008 * br);
  } else if (state === 'loaf') {
    shut = 0.3 + 0.7 * S(0.1, 0.5, drift(t * 0.16, s + 21)); // drowsy
    add('neck2', 1, 0.28 * drift(t * 0.13, s + 22));
    add('head', 1, 0.35 * drift(t * 0.15, s + 23));
    add('head', 0, 0.1 * drift(t * 0.12, s + 24) + 0.12 * S(0.1, 0.5, drift(t * 0.16, s + 21)));
    add('head', 2, 0.1 * drift(t * 0.1, s + 25));
  } else if (state === 'sit') {
    add('neck1', 1, 0.2 * drift(t * 0.17, s + 22));
    add('neck2', 1, 0.3 * drift(t * 0.17, s + 22));
    add('head', 1, 0.5 * drift(t * 0.2, s + 23));
    add('head', 0, 0.14 * drift(t * 0.23, s + 24));
    add('head', 2, 0.14 * drift(t * 0.18, s + 25));
    shut = 0.12 * S(0, 0.5, drift(t * 0.2, s + 26));
  } else {
    shut = 0.62 + groom(rig, P, t);
  }
  poseEyes(rig, P, min(shut, 1));
  P[n + 1] += 0.0006 * br;
  return breath;
}

/** sit up, raise the left forepaw, lick it, then wipe it over the cheek and ear */
function groom(rig, P, t) {
  const build = rig.build,
    A = build.A,
    I = A.index,
    L = build.legs.fL;
  const T = 9,
    c = ((t + rig.seed * 3.1) % T) / T;
  const wipe = S(0.6, 0.67, c) * S(0.97, 0.9, c);
  const lickW = 1 - wipe;
  const lick = sin(t * 12.5);
  const sweep = 0.5 - 0.5 * cos(((c - 0.64) / 0.3) * 3 * TAU);
  const add = (b, k, v) => {
    P[I[b] * 3 + k] += v;
  };
  // head comes down to meet the paw and turns a little towards it
  add('neck1', 0, 0.16);
  add('neck2', 0, 0.16 + 0.03 * lick * lickW);
  add('head', 0, lerp(0.16 + 0.1 * lick, 0.34 + 0.14 * sweep, wipe));
  add('neck2', 1, lerp(0.12, 0.05, wipe));
  add('head', 1, lerp(0.18, 0.1, wipe));
  add('head', 2, lerp(0.1, -0.3, wipe));
  // find the mouth, then bring the paw to it
  const hd = trunkFK(build, P, 'head'),
    hp = A.bones[I.head].p;
  const local = (y, z) => {
    const r = rot2([y - hp[1], z - hp[2]], hd[2]);
    return [hd[0] + r[0], hd[1] + r[1]];
  };
  const mouth = local(A.my(A.tipZ) - A.mz[4] * 0.95, A.tipZ + 0.004);
  const brow = local(A.hc[1] + A.sk[1] * lerp(0.1, 0.95, sweep), A.hc[2] + A.sk[2] * lerp(1.1, 0.75, sweep));
  const goal = [lerp(mouth[0], brow[0], wipe), lerp(mouth[1], brow[1], wipe)];
  const metaA = lerp(-2.05, -2.7, wipe);
  solveLeg(build, P, L, [goal[0] - 0.004, goal[1] + 0.004], metaA, metaA + lerp(0.5, 0.35, wipe));
  P[L.i[0] * 3 + 1] = lerp(-0.15, -0.1, wipe);
  P[L.i[0] * 3 + 2] = lerp(-0.05, 0.06, wipe);
  // tongue flicks out on every downward nod
  const out = S(-0.2, 0.8, lick) * lickW;
  P[I.jaw * 3] = 0.26 * out + 0.04;
  P[I.tongue * 3] = 0.05 - 0.25 * out;
  rig.tongue = out;
  return 0.25 * wipe;
}

/* ---- applying poses ----------------------------------------------------- */

export function applyPose(A, list, P, breath, tongue) {
  const n = P.length - TRAIL;
  for (let i = 0; i < A.bones.length; i++) {
    const b = list[i],
      k = i * 3;
    if (A.bones[i].q) {
      b.quaternion.setFromEuler(b.userData.e.set(P[k], P[k + 1], P[k + 2])).premultiply(b.userData.rest);
    } else b.rotation.set(P[k], P[k + 1], P[k + 2]);
  }
  const r = A.bones[0].p;
  list[0].position.set(r[0] + P[n], r[1] + P[n + 1], r[2] + P[n + 2]);
  for (const id in GLIDE) {
    const i = A.index[id + '1'],
      b = A.bones[i];
    list[i].position.z = b.p[2] - A.bones[b.parent].p[2] + P[n + GLIDE[id]];
  }
  list[A.index.breath].scale.set(breath * 1.0, 1 + (breath - 1) * 0.55, 1);
  if (A.isCat) {
    const tb = list[A.index.tongue],
      p = A.bones[A.index.tongue].p,
      q = A.bones[A.index.jaw].p,
      o = tongue || 0;
    tb.position.set(p[0] - q[0], p[1] - q[1] + 0.001 * o, p[2] - q[2] + (0.011 * o - 0.004));
  }
}

const vec = p => new THREE.Vector3(p[0], p[1], p[2]);

/** fresh bone hierarchy for one animal */
export function makeSkeleton(A) {
  const list = A.bones.map(b => {
    const x = new THREE.Bone();
    x.name = b.name;
    return x;
  });
  A.bones.forEach((b, i) => {
    const x = list[i],
      par = b.parent >= 0 ? A.bones[b.parent] : null;
    x.position.set(b.p[0] - (par ? par.p[0] : 0), b.p[1] - (par ? par.p[1] : 0), b.p[2] - (par ? par.p[2] : 0));
    if (b.q) {
      // eyes carry their own rest frame
      x.userData.rest = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(vec(b.q[0]), vec(b.q[1]), vec(b.q[2]))
      );
      x.userData.e = new THREE.Euler();
      x.quaternion.copy(x.userData.rest);
    }
    if (par && par.q) x.position.set(0, 0, 0);
    if (par) list[b.parent].add(x);
  });
  return { list };
}
