import * as THREE from 'three';
import { MAP } from '../core/collision.js';
import { TICKS } from '../core/culling.js';
import { scene } from './map.js';
import { camera, perf } from '../engine/renderer.js';
import { A, stage } from '../engine/lighting.js';
import { dom } from './landmark.js';
import { snowHeight } from './terrain/relief.js';
import { WALK, outside, rolling, woods } from './terrain/heights.js';

await stage(47, '覆雪云杉与白桦 · Forest');

/* ---------- the wood round the town ----------
   Three storeys: young spruce, birch and open snow along the fence; tall timber behind it, climbing with the ground; and
   from there a dark mass that runs into the woods painted on the mountains. Every tree picks its own likeness by its
   distance from the lens, so the few beside you are whole and the thousands behind them cost next to nothing. */
const KINDS = ['old', 'spire', 'broad', 'young', 'sapling', 'birch', 'birchClump'],
  /* height and breadth, to dress the distant spruce to the same measure */
  BUILD = {
    old: [17, 7.8],
    spire: [14.5, 4.8],
    broad: [10.5, 6.4],
    young: [5.7, 3.8],
    sapling: [2.8, 2.2],
    birch: [12.8, 5.6],
    birchClump: [10.4, 6]
  },
  CELL = 26;
const cells = new Map();
{
  const r = A.utils.rng(1224),
    at = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    s = new THREE.Vector3(),
    v = new THREE.Vector3();
  const plant = (kind, x, z, scale) => {
    const y = snowHeight(x, z) - 0.1;
    q.setFromEuler(e.set(r(-0.025, 0.025), r(Math.PI * 2), r(-0.025, 0.025)));
    at.compose(v.set(x, y, z), q, s.setScalar(scale));
    const [tall, wide] = BUILD[kind],
      far = at.clone().scale(new THREE.Vector3(wide, tall, wide));
    const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push({
      x,
      y,
      z,
      kind,
      bare: kind.startsWith('birch'),
      look: kind === 'spire' ? 0 : r.int(1, 2),
      at: at.toArray(),
      far: far.toArray(),
      grown: Math.min(1.5, Math.max(0.75, (tall * scale) / 14)),
      tone: r(0.72, 1.18),
      lod: 3
    });
  };
  /* a loose grid whose mesh widens with distance: nobody sees past the first dozen rows */
  const reach = 262;
  let row = 0;
  for (let q0 = 5.2, step = 4.6; q0 < reach; q0 += step * 0.86, row++) {
    step = 4.6 + q0 * 0.04;
    /* walk round the town at distance q0 from the fence */
    const w = WALK.x1 - WALK.x0,
      h = WALK.z1 - WALK.z0,
      arc = (Math.PI / 2) * q0,
      total = 2 * (w + h) + 4 * arc,
      sides = [w, arc, h, arc, w, arc, h, arc];
    for (let d = (row % 2) * step * 0.5; d < total; d += step) {
      let t = d + r(-0.32, 0.32) * step,
        i = 0;
      const o = q0 + r(-0.34, 0.34) * step;
      t = (t + total) % total;
      while (t > sides[i]) t -= sides[i++];
      const a = (t / arc) * (Math.PI / 2),
        [x, z] = [
          () => [WALK.x0 + t, WALK.z0 - o],
          () => [WALK.x1 + Math.sin(a) * o, WALK.z0 - Math.cos(a) * o],
          () => [WALK.x1 + o, WALK.z0 + t],
          () => [WALK.x1 + Math.cos(a) * o, WALK.z1 + Math.sin(a) * o],
          () => [WALK.x1 - t, WALK.z1 + o],
          () => [WALK.x0 - Math.sin(a) * o, WALK.z1 + Math.cos(a) * o],
          () => [WALK.x0 - o, WALK.z1 - t],
          () => [WALK.x0 - Math.cos(a) * o, WALK.z0 - Math.sin(a) * o]
        ][i]();
      const p = woods(x, z),
        out = outside(x, z),
        edge = 1 - Math.min(1, Math.max(0, (out - 6) / 22)),
        luck = r();
      if (luck > p * (0.94 - 0.42 * edge)) continue;
      const birch = edge > 0 && rolling(x * 0.03 + 40, z * 0.03, 2) > 0.12 && r() < 0.62;
      const kind = birch
        ? r.pick(['birch', 'birch', 'birchClump'])
        : r.pick(
            edge > 0.55
              ? ['young', 'sapling', 'young', 'broad', 'sapling', 'spire']
              : edge > 0.05
                ? ['broad', 'spire', 'old', 'young', 'broad', 'spire']
                : ['old', 'old', 'spire', 'broad', 'spire', 'old']
          );
      /* farther up they stand wider apart and grow taller, so the wood still closes */
      plant(kind, x, z, r(0.78, 1.2) * (1 + Math.min(0.28, out * 0.002)));
    }
  }
}

/* ---------- likenesses ---------- */
export const forest = new THREE.Group();
forest.name = 'forest';
scene.add(forest);
/* one instanced mesh per material of a likeness, all reading the same list of places */
function likeness(parts, limit, cast) {
  const shared = new THREE.InstancedBufferAttribute(new Float32Array(limit * 16), 16).setUsage(THREE.DynamicDrawUsage),
    tone = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3).setUsage(THREE.DynamicDrawUsage),
    meshes = parts.map(({ name, geometry, material, depth }) => {
      const m = new THREE.InstancedMesh(geometry, material, 0);
      m.instanceMatrix = shared;
      m.instanceColor = tone;
      m.name = name;
      m.customDepthMaterial = depth;
      m.castShadow = cast;
      m.receiveShadow = cast;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      forest.add(m);
      return m;
    });
  let n = 0;
  return {
    limit,
    add(matrix, c) {
      if (n >= limit) return;
      shared.array.set(matrix, n * 16);
      tone.array.fill(c, n * 3, n * 3 + 3);
      n++;
    },
    /* many at once, from a list made beforehand */
    addAll(matrices, tones) {
      const count = Math.min(tones.length / 3, limit - n);
      if (count * 3 < tones.length) {
        matrices = matrices.subarray(0, count * 16);
        tones = tones.subarray(0, count * 3);
      }
      shared.array.set(matrices, n * 16);
      tone.array.set(tones, n * 3);
      n += count;
    },
    commit() {
      for (const m of meshes) {
        m.count = n;
        m.visible = n > 0;
      }
      if (n) {
        shared.clearUpdateRanges();
        shared.addUpdateRange(0, n * 16);
        tone.clearUpdateRanges();
        tone.addUpdateRange(0, n * 3);
        shared.needsUpdate = tone.needsUpdate = true;
      }
      n = 0;
    }
  };
}
const LOOKS = {};
for (const kind of KINDS) {
  const leafless = kind.startsWith('birch'),
    small = kind === 'young' || kind === 'sapling';
  /* the big timber never stands within arm's reach, and its finest likeness is worth sixty thousand triangles */
  const near = leafless || small ? likeness(A.mergeTree(kind, { lod: 0 }), 24, true) : null,
    mid = likeness(A.mergeTree(kind, { lod: 1 }), 120, true);
  LOOKS[kind] = [near || mid, mid, likeness(A.mergeTree(kind, { lod: 2, skip: ['barkSpruce'] }), 420, false)];
  await stage(47 + KINDS.indexOf(kind) * 0.05, '覆雪云杉与白桦 · Forest');
}
const felt = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
/* a bough seen from below is still a bough in the open: do not turn its light round with its face */
felt.onBeforeCompile = sh => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <normal_fragment_begin>',
    THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')
  );
};
const stand = (geometry, limit) => likeness([{ name: 'distant', geometry, material: felt }], limit, false),
  /* slim, full and broad; each once with drawn boughs and once as hardly more than a silhouette */
  DISTANT = [0.72, 0.9, 1.05].map((waist, seed) => [
    stand(A.createDistantSpruce({ seed, waist, tiers: 6, points: 6 }), 700),
    stand(A.createDistantSpruce({ seed: seed + 5, waist, tiers: 4, points: 4 }), 1500)
  ]),
  BARE = stand(A.createDistantBirch(), 400),
  EVERY = [...new Set(Object.values(LOOKS).flat()), ...DISTANT.flat(), BARE];
const plots = [...cells.values()].map(list => {
  const x = list.reduce((s, t) => s + t.x, 0) / list.length,
    z = list.reduce((s, t) => s + t.z, 0) / list.length;
  /* what the plot looks like from far away never changes: one list for each distant form */
  const bySort = [[], [], [], []];
  for (const t of list) bySort[t.bare ? 3 : t.look].push(t);
  return {
    list,
    x,
    z,
    r: Math.max(...list.map(t => Math.hypot(t.x - x, t.z - z))) + 5,
    grown: Math.max(...list.map(t => t.grown)),
    away: false,
    stands: bySort.map(s =>
      s.length
        ? [new Float32Array(s.flatMap(t => t.far)), new Float32Array(s.flatMap(t => [t.tone, t.tone, t.tone]))]
        : null
    )
  };
});

/* ---------- choosing ---------- */
const frustum = new THREE.Frustum(),
  matrix = new THREE.Matrix4(),
  ball = new THREE.Sphere(),
  ahead = new THREE.Vector3(),
  last = { p: new THREE.Vector3(1e9, 0, 0), d: new THREE.Vector3(), tier: -1, fov: 0 };
/* chosen again when the lens has moved a step or turned a little; the frustum is held that much wider in between */
const STEP = 1.2,
  TURN = Math.cos(0.05),
  MARGIN = 9;
const REACH = [13, 36, 78],
  SILHOUETTE = 150;
export function chooseTrees(force) {
  const eye = camera.position,
    tier = perf.tier;
  camera.getWorldDirection(ahead);
  if (
    !force &&
    tier === last.tier &&
    Math.abs(camera.fov - last.fov) < 1 &&
    eye.distanceToSquared(last.p) < STEP * STEP &&
    ahead.dot(last.d) > TURN
  )
    return;
  last.p.copy(eye);
  last.d.copy(ahead);
  last.tier = tier;
  last.fov = camera.fov;
  const k = perf.mode === 2 ? 1.25 : tier === 2 ? 0.55 : tier ? 0.75 : 1;
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const plot of plots) {
    const gap = Math.sqrt((plot.x - eye.x) ** 2 + (plot.z - eye.z) ** 2) - plot.r;
    /* trees close behind your back still throw their shadow into the picture */
    if (gap > 34) {
      ball.center.set(plot.x, plot.list[0].y + 7, plot.z);
      ball.radius = plot.r + MARGIN + gap * 0.05;
      if (!frustum.intersectsSphere(ball)) continue;
      /* nearly all of the wood: nobody in this plot is close enough to be more than a dark shape */
      if (gap / (k * plot.grown) > REACH[2] + 2) {
        if (!plot.away) for (const t of plot.list) t.lod = 3;
        plot.away = true;
        const form = (gap + plot.r) / k > SILHOUETTE ? 1 : 0;
        for (let i = 0; i < 4; i++) {
          const s = plot.stands[i];
          if (s) (i === 3 ? BARE : DISTANT[i][form]).addAll(s[0], s[1]);
        }
        continue;
      }
    }
    plot.away = false;
    for (const t of plot.list) {
      /* what counts is how large it stands in the picture, so a tall tree is drawn well from farther away */
      const d = Math.sqrt((t.x - eye.x) ** 2 + (t.y + 3 - eye.y) ** 2 + (t.z - eye.z) ** 2) / (k * t.grown);
      let lod = d < REACH[0] ? 0 : d < REACH[1] ? 1 : d < REACH[2] ? 2 : 3;
      /* a tree on the border keeps the likeness it has */
      if (Math.abs(lod - t.lod) === 1 && Math.abs(d - REACH[Math.min(lod, t.lod)]) < 1.6) lod = t.lod;
      t.lod = lod;
      if (lod < 3) LOOKS[t.kind][lod].add(t.at, t.tone);
      else (t.bare ? BARE : DISTANT[t.look][d > SILHOUETTE ? 1 : 0]).add(t.far, t.tone);
    }
  }
  for (const l of EVERY) l.commit();
}
TICKS.push(() => chooseTrees());

// Keep the supplied geometry and per-instance attributes. Each sector is culled
// against the eye and shadow frusta independently, including during the flight.
export function sectors(group) {
  const jobs = [];
  group.traverse(o => {
    if (o.isInstancedMesh && o.count > 0) jobs.push(o);
  });
  const m = new THREE.Matrix4(),
    col = new THREE.Color();
  for (const src of jobs) {
    const buckets = new Map();
    for (let i = 0; i < src.count; i++) {
      src.getMatrixAt(i, m);
      const e = m.elements;
      const k = Math.floor(e[12] / 68) + ',' + Math.floor(e[14] / 68);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(i);
    }
    const parent = src.parent;
    for (const a of buckets.values()) {
      const dest = new THREE.InstancedMesh(src.geometry, src.material, a.length);
      dest.position.copy(src.position);
      dest.quaternion.copy(src.quaternion);
      dest.scale.copy(src.scale);
      a.forEach((i, j) => {
        src.getMatrixAt(i, m);
        dest.setMatrixAt(j, m);
        if (src.instanceColor) {
          src.getColorAt(i, col);
          dest.setColorAt(j, col);
        }
      });
      dest.name = src.name;
      dest.receiveShadow = src.receiveShadow;
      dest.castShadow = src.castShadow;
      dest.renderOrder = src.renderOrder;
      dest.frustumCulled = true;
      dest.computeBoundingSphere();
      parent.add(dest);
    }
    parent.remove(src);
  }
}
export function freezeBranch(g) {
  g.updateMatrixWorld(true);
  g.traverse(o => {
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
  });
}

MAP.landmarks.push(
  { key: 'market', zh: '集市广场', en: 'Market Square', x: 0, z: 0 },
  { key: 'cathedral', zh: '科隆大教堂', en: 'Cologne Cathedral', x: 0, z: dom.position.z + 18 }
);
