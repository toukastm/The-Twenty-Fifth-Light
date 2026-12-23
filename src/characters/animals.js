import * as THREE from 'three';
import { late } from '../core/late.js';
import { R, clamp, damp, dampAng, lerp, pick, rand } from '../core/kit.js';
import { MAP, TCFG, resolve } from '../core/collision.js';
import { scene } from '../world/map.js';
import { Zoo } from '../engine/lighting.js';
import { pavement } from '../world/streets.js';
import { hLocal, hWorld } from '../world/scenery.js';
import { PERCHES } from '../world/houses.js';
import { CAT_BREEDS, DOG_BREEDS, NPCS, npcLabel, petGround, petMove } from './townsfolk.js';

/* ---------- dogs ---------- */
export const ANIMAL_ROOT = new THREE.Group();
ANIMAL_ROOT.name = 'animals';
scene.add(ANIMAL_ROOT);
export const DOGS = [],
  CATS = [];
const LEASH_N = 14,
  LEASH_MAT = new THREE.LineBasicMaterial({ color: 0xc8302c });
const _ha = new THREE.Vector3(),
  _la = new THREE.Vector3();
function anchorWorld(model, a, out) {
  if (!a) return out.set(model.position.x, model.position.y + 0.3, model.position.z);
  if (a.isObject3D) {
    model.updateMatrixWorld(true);
    return a.getWorldPosition(out);
  }
  return out.copy(a).applyMatrix4(model.matrixWorld);
}
function setAnimalModel(a, obj) {
  if (a.model) ANIMAL_ROOT.remove(a.model);
  a.model = obj;
  obj.position.set(a.x, a.y || 0, a.z);
  obj.rotation.y = a.yaw;
  ANIMAL_ROOT.add(obj);
  obj.traverse(o => {
    if (o.isMesh) {
      o.castShadow = false;
    }
  });
}
{
  const ids = Object.keys(DOG_BREEDS),
    walkers = NPCS.filter(n => n.dogWalker);
  walkers.forEach((w, i) => {
    const breed = ids[i % ids.length],
      sp = DOG_BREEDS[breed];
    const d = {
      kind: 'dog',
      breed,
      sp,
      walker: w,
      x: w.c.x + 0.8,
      z: w.c.z,
      y: 0,
      yaw: w.c.yaw,
      state: 'walk',
      speed: 0,
      len: 1.7 + sp.len * 0.6,
      side: i % 2 ? 1 : -1,
      wander: rand() * 10,
      sniffT: 0,
      tension: 0
    };
    setAnimalModel(d, Zoo.createDog(breed, { quality: 'high', seed: 30 + i }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(LEASH_N * 3), 3));
    d.leash = new THREE.Line(g, LEASH_MAT);
    d.leash.frustumCulled = false;
    ANIMAL_ROOT.add(d.leash);
    w.dog = d;
    w.name = [w.name[0] + '和' + sp.zh, w.name[1] + ' and the ' + sp.en.toLowerCase()];
    w.label = npcLabel(w);
    DOGS.push(d);
  });
}
function dogUpdate(d, dt) {
  const w = d.walker,
    c = w.c,
    prevPt = { x: d.x, z: d.z, y: d.y };
  if (!c.root.visible) {
    d.model.visible = d.leash.visible = false;
    return;
  }
  /* the spot the dog likes: a little ahead and to one side of the walker, drifting about */
  d.wander += dt;
  const fx = Math.sin(c.yaw),
    fz = Math.cos(c.yaw),
    off = d.side * (0.75 + Math.sin(d.wander * 0.4) * 0.25),
    ahead = 0.55 + Math.sin(d.wander * 0.27) * 0.45;
  let tx = c.x + fx * ahead + fz * off,
    tz = c.z + fz * ahead - fx * off;
  const walking = c.speed > 0.25;
  if (d.sniffT > 0) {
    d.sniffT -= dt;
    tx = d.x;
    tz = d.z;
  } else if (walking && rand() < dt * 0.05) d.sniffT = R(0.8, 1.8);
  const dx = tx - d.x,
    dz = tz - d.z,
    dist = Math.hypot(dx, dz);
  const want = dist > 0.15 ? Math.min(dist * 2.6, c.speed + 1.4) : 0;
  d.speed = damp(d.speed, want, 8, dt);
  if (dist > 0.05) {
    d.yaw = dampAng(d.yaw, Math.atan2(dx, dz), 8, dt);
    d.x += Math.sin(d.yaw) * d.speed * dt;
    d.z += Math.cos(d.yaw) * d.speed * dt;
  }
  /* never further than the leash */
  const hx = d.x - c.x,
    hz = d.z - c.z,
    hd = Math.hypot(hx, hz);
  if (hd > d.len) {
    d.x = c.x + (hx / hd) * d.len;
    d.z = c.z + (hz / hd) * d.len;
  }
  const p = { x: d.x, z: d.z };
  resolve(p, d.sp.len * 0.3);
  petGround(p, prevPt, 0.2);
  d.x = p.x;
  d.z = p.z;
  const prev = d.state;
  d.state = d.sniffT > 0 ? 'sniff' : d.speed > 0.2 ? 'walk' : w.focusT > 0 ? 'look' : 'sit';
  const m = d.model;
  m.visible = true;
  m.position.set(d.x, (d.y = pavement(d.x, d.z)), d.z);
  m.rotation.y = d.yaw;
  m.userData.state = d.state;
  petMove(m, dt, d.speed);
  /* the leash: a hanging curve from the walker's mitten to the collar */
  c.root.updateMatrixWorld(true);
  c.handAnchor.getWorldPosition(_ha);
  anchorWorld(m, m.userData.leashAnchor, _la);
  const span = _ha.distanceTo(_la),
    slack = Math.max(0, d.len + 0.25 - span);
  d.tension = clamp(span / (d.len + 0.25), 0, 1);
  const sag = Math.min(0.55, slack * 0.55 + 0.04),
    pos = d.leash.geometry.attributes.position;
  for (let i = 0; i < LEASH_N; i++) {
    const t = i / (LEASH_N - 1);
    pos.setXYZ(
      i,
      lerp(_ha.x, _la.x, t),
      Math.max(d.y + 0.042, lerp(_ha.y, _la.y, t) - Math.sin(t * Math.PI) * sag),
      lerp(_ha.z, _la.z, t)
    );
  }
  pos.needsUpdate = true;
  d.leash.visible = true;
  const hk = window.TownAssets.hooks.onDogLeash;
  if (hk)
    try {
      hk(d, w, d.tension);
    } catch (e) {
      console.error(e);
    }
}

/* ---------- cats: roam the streets, climb up to the eaves for a nap ---------- */
function catSet(cat, state, mode) {
  const from = cat.state;
  if (mode) cat.mode = mode;
  if (from === state) return;
  cat.state = state;
  cat.stateT = 0;
  const hk = window.TownAssets.hooks.onCatState;
  if (hk)
    try {
      hk(cat, from, state);
    } catch (e) {
      console.error(e);
    }
}
const restPoses = ['loaf', 'sleep', 'groom', 'sit'];
function streetSpot(c, rad) {
  let r = c.street;
  if (!r) r = c.street = pick(MAP.roads);
  const vert = r.ax === 'z',
    p = vert ? c.z : c.x;
  let a = clamp(p + pick([-1, 1]) * R(4, rad), r.a0 + 2, r.a1 - 2);
  if (r.c === 0 && Math.abs(a) < 10) a = (p < 0 ? -1 : 1) * R(12, 19);
  const tr = r.c + c.side * (r.w / 2 - R(0.72, 1.7));
  return vert ? { x: tr, z: a } : { x: a, z: tr };
}
function freePerch(c) {
  let best = null,
    bd = 14;
  for (const p of PERCHES) {
    if (p.taken || p.house === late.P.house || p.house.lot.road !== c.street.name) continue;
    const q = hLocal(p.house, c.x, c.z);
    if (q.z < 3 || Math.abs(q.x) > 7) continue;
    const d = Math.hypot(p.p.x - c.x, p.p.z - c.z);
    if (d < bd) {
      best = p;
      bd = d;
    }
  }
  return best;
}
function perchFoot(pr) {
  const h = pr.house,
    l = hLocal(h, pr.p.x, pr.p.z);
  return hWorld(h, l.x, 0, l.z + 1.25);
}
const resting = PERCHES.slice(0, 12).sort(() => rand() - 0.5);
for (let i = 0; i < 7; i++) {
  const breed = CAT_BREEDS[i],
    pr = i < 4 ? resting[i] : null;
  const start = [
    [3.4, 16],
    [-14, -3.25],
    [17, 3.35]
  ][i - 4];
  const c = {
    kind: 'cat',
    breed,
    x: pr ? pr.p.x : start[0],
    y: pr ? pr.p.y : 0,
    z: pr ? pr.p.z : start[1],
    yaw: pr ? pr.yaw : Math.PI * 0.5,
    mode: pr ? 'eave' : 'street',
    state: pr ? restPoses[i] : 'walk',
    stateT: 0,
    speed: 0,
    perch: pr,
    target: null,
    jump: null,
    timer: pr ? R(46, 108) : 0,
    street: pr ? MAP.roads.find(q => q.name === pr.house.lot.road) : MAP.roads[i === 4 ? 0 : 1],
    side: 1
  };
  if (pr) pr.taken = c;
  c.side = Math.sign((c.street.ax === 'z' ? c.x : c.z) - c.street.c) || 1;
  setAnimalModel(c, Zoo.createCat(breed, { state: c.state, quality: 'high', seed: 44 + i }));
  CATS.push(c);
}

function catJump(cat, to, toY, dur, thenMode, thenState) {
  cat.jump = { x0: cat.x, y0: cat.y, z0: cat.z, x1: to.x, y1: toY, z1: to.z, t: 0, dur, thenMode, thenState };
  cat.yaw = Math.atan2(to.x - cat.x, to.z - cat.z);
  catSet(cat, 'jump', 'jump');
}
function catUpdate(cat, dt) {
  const oldCat = { x: cat.x, y: cat.y, z: cat.z };
  cat.stateT += dt;
  cat.timer -= dt;
  if (cat.mode === 'jump') {
    const j = cat.jump;
    j.t += dt / j.dur;
    const t = Math.min(1, j.t);
    cat.x = lerp(j.x0, j.x1, t);
    cat.z = lerp(j.z0, j.z1, t);
    cat.y = lerp(j.y0, j.y1, t) + Math.sin(t * Math.PI) * Math.max(0.8, Math.abs(j.y1 - j.y0) * 0.25);
    if (t >= 1) {
      cat.y = j.y1;
      catSet(cat, j.thenState, j.thenMode);
      cat.jump = null;
    }
  } else if (cat.mode === 'eave') {
    const pr = cat.perch;
    /* the roof opened (player inside) or the house was swapped: hop down */
    if (!pr || !pr.house.roofM.visible || (cat.timer < 0 && CATS.filter(p => p.mode === 'eave').length > 2)) {
      const foot = pr ? perchFoot(pr) : { x: cat.x, z: cat.z + 1 };
      if (pr) pr.taken = null;
      cat.perch = null;
      catJump(cat, foot, 0, 1.1, 'street', 'sit');
      cat.timer = R(3, 8);
    } else {
      cat.x = pr.p.x;
      cat.y = pr.p.y;
      cat.z = pr.p.z;
      cat.yaw = dampAng(cat.yaw, pr.yaw, 3, dt);
      if (cat.stateT > R(8, 16) && cat.state === 'sit') catSet(cat, 'sleep');
      else if (cat.state === 'sleep' && cat.stateT > 25) catSet(cat, 'groom');
      else if (cat.state === 'groom' && cat.stateT > 4) catSet(cat, 'sit');
    }
  } else {
    /* street */
    if (cat.target) {
      const dx = cat.target.x - cat.x,
        dz = cat.target.z - cat.z,
        d = Math.hypot(dx, dz);
      if (d < 0.25) {
        const tp = cat.target;
        cat.target = null;
        cat.speed = 0;
        if (tp.perch && !tp.perch.taken && tp.perch.house.roofM.visible) {
          const pr = tp.perch;
          pr.taken = cat;
          cat.perch = pr;
          catJump(cat, pr.p, pr.p.y, 1.3, 'eave', 'sit');
          cat.timer = R(25, 70);
        } else {
          catSet(cat, rand() < 0.5 ? 'groom' : 'sit');
          cat.timer = R(3, 9);
        }
      } else {
        cat.speed = damp(cat.speed, 1.1, 5, dt);
        cat.yaw = dampAng(cat.yaw, Math.atan2(dx, dz), 7, dt);
        cat.x += Math.sin(cat.yaw) * cat.speed * dt;
        cat.z += Math.cos(cat.yaw) * cat.speed * dt;
        const p = { x: cat.x, z: cat.z };
        resolve(p, 0.2);
        petGround(p, oldCat, 0.2);
        if (cat.stateT > 1 && Math.hypot(p.x - oldCat.x, p.z - oldCat.z) < 0.001) cat.target = null;
        cat.x = p.x;
        cat.z = p.z;
        catSet(cat, 'walk');
        if (cat.stateT > 40) cat.target = null;
      }
    } else if (cat.timer < 0) {
      if (rand() < 0.45 && CATS.filter(p => p.perch).length < 5) {
        const pr = freePerch(cat);
        if (pr) {
          const f = perchFoot(pr);
          cat.target = { x: f.x, z: f.z, perch: pr };
        }
      }
      if (!cat.target) {
        cat.target = streetSpot(cat, 22);
      }
    }
    cat.y = pavement(cat.x, cat.z);
  }
  const m = cat.model;
  m.position.set(cat.x, cat.y, cat.z);
  m.rotation.y = cat.yaw;
  /* lying along the roof slope */
  m.rotation.x = cat.mode === 'eave' && cat.perch ? -cat.perch.slope * 0.5 : 0;
  m.userData.state = cat.state === 'jump' ? 'walk' : cat.state;
  petMove(m, dt, cat.state === 'walk' ? cat.speed : 0);
}
/* far animals are hidden and updated a few times a second */
function animalsUpdate(dt, cx, cz) {
  const far = TCFG.cull.animal;
  for (const d of DOGS) {
    const dd = Math.hypot(d.x - cx, d.z - cz);
    d.acc = (d.acc || 0) + dt;
    if (dd > far) {
      d.model.visible = d.leash.visible = false;
      if (d.acc < 0.25) continue;
      /* keep up with the walker without drawing */
      const c = d.walker.c;
      d.x = c.x + Math.sin(c.yaw + d.side) * 0.9;
      d.z = c.z + Math.cos(c.yaw + d.side) * 0.9;
      d.acc = 0;
      continue;
    }
    if (dd > 25 && d.acc < 0.1) {
      if (d.leash.visible) {
        d.walker.c.handAnchor.getWorldPosition(_ha);
        const l = d.leash.geometry.attributes.position;
        l.setXYZ(0, _ha.x, _ha.y, _ha.z);
        l.needsUpdate = true;
      }
      continue;
    }
    dogUpdate(d, d.acc);
    d.acc = 0;
  }
  for (const c of CATS) {
    const dd = Math.hypot(c.x - cx, c.z - cz);
    c.acc = (c.acc || 0) + dt;
    const vis = dd < far * (c.mode === 'eave' ? 2 : 1);
    c.model.visible = vis;
    if ((!vis && c.acc < 0.3) || (dd > 26 && c.acc < 0.1)) continue;
    catUpdate(c, Math.min(c.acc, 0.3));
    c.acc = 0;
  }
}
export const ANIMALS = { DOGS, CATS, DOG_BREEDS, CAT_BREEDS, setModel: setAnimalModel, update: animalsUpdate };
