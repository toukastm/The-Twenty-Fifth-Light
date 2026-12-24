import { live } from '../../core/live.js';
import './market.js'; // evaluation order: the loader awaits that module first
import { colBox } from '../../core/collision.js';
import { A } from '../../engine/lighting.js';
import { HOUSES } from '../houses.js';
import { FIELD, place } from './field.js';
import { ANY, DOOR, ROAD, SITE, STORY, TAKEN, WALK, WALL, free, mark, onLot } from './ground.js';
import { chamferBox } from '../../assets/core/geometry.js';
import { putFace } from '../../assets/props/signs.js';

/* ---------- Street life ----------
   Every address has somebody living in it, and what stands by the door says who. A trade is drawn for each house from a
   generator of our own; things gather at the steps, under the windows and at the corners, and the wall between stays
   quiet. Nothing is placed that the plan of the ground does not have room for. */
const { rng, placeAt } = A.utils;
const TURN = Math.PI / 2;

/** stand something in the frame of a house if there is room. w, d: half its footprint in its own frame */
function put(l, id, x, z, turn, w, d, o = {}) {
  const [px, pz] = onLot(l, x, z),
    ry = l.ry + turn;
  if (!free(px, pz, w, d, ry, o.mask ?? ANY & ~(o.may || 0))) return false;
  place(id, px, pz, ry, o);
  mark(TAKEN, px, pz, w, d, ry);
  return true;
}

/* hanging signs of the eight shops: an iron arm by the door, the emblem on both faces of a board */
for (const h of HOUSES)
  if (h.special)
    FIELD.define(
      'sign-' + h.type,
      k => {
        const { tube, lathe } = A.utils;
        k.add('iron', chamferBox(0.07, 0.62, 0.03, 0.008), { m: placeAt(0, 0.1, 0.015) });
        k.add(
          'iron',
          tube(
            [
              [0, 0.34, 0.02],
              [0, 0.4, 0.4],
              [0, 0.36, 0.82],
              [0, 0.42, 0.95]
            ],
            0.016,
            20,
            5
          )
        );
        k.add(
          'iron',
          tube(
            [
              [0, -0.12, 0.02],
              [0, 0.04, 0.24],
              [0, 0.26, 0.44],
              [0, 0.38, 0.62]
            ],
            0.012,
            16,
            5
          )
        );
        k.add(
          'brass',
          lathe(
            [
              [0, 0.05],
              [0.03, 0.02],
              [0.035, 0],
              [0.02, -0.03],
              [0, -0.04]
            ],
            8
          ),
          { m: placeAt(0, 0.45, 0.97) }
        );
        for (const z of [0.36, 0.72]) k.add('iron', chamferBox(0.008, 0.16, 0.012, 0.002), { m: placeAt(0, 0.3, z) });
        k.at(placeAt(0, -0.12, 0.54, { ry: TURN }), () => {
          k.add(
            'paint',
            lathe(
              [
                [0.37, -0.02],
                [0.385, 0],
                [0.37, 0.02]
              ],
              26
            ),
            { m: placeAt(0, 0, 0, { rx: TURN }), color: '#c9973f' }
          );
          putFace(k, 'shop-' + h.type, 0.68, 0.68, placeAt(0, 0, 0.022));
          putFace(k, 'shop-' + h.type, 0.68, 0.68, placeAt(0, 0, -0.022, { ry: Math.PI }));
        });
        k.add('snow', A.utils.pillow(0.05, 0.86, 0.05, { step: 0.2 }), { m: placeAt(0, 0.41, 0.46) });
      },
      { near: 34, far: 60, still: true, foot: [] }
    );

/* what each trade keeps outside, most telling first: [prop, half width, half depth, turn when it backs onto a wall] */
const T = {
  bench: ['bench-wood', 0.75, 0.35, 0],
  wood: ['woodstack', 0.85, 0.3, 0],
  shelter: ['woodshelter', 1.3, 0.45, 0],
  block: ['chopping-block', 0.55, 0.5, 0],
  barrels: ['barrels', 0.5, 0.55, 0],
  barrel: ['barrel', 0.3, 0.3, 0],
  rain: ['rain-barrel', 0.35, 0.35, 0],
  crates: ['crates', 0.6, 0.35, 0],
  sacks: ['sacks', 0.45, 0.45, 0],
  churns: ['milk-churns', 0.35, 0.25, 0],
  stand: ['milk-stand', 0.7, 0.35, 0],
  bike: ['bicycle', 0.25, 0.85, TURN],
  cart: ['handcart', 0.55, 1.05, TURN],
  barrow: ['wheelbarrow', 0.35, 0.85, TURN],
  sledge: ['sledge', 0.3, 0.6, 0.5],
  sledgeUp: ['sledge-leaning', 0.3, 0.32, 0],
  skis: ['skis', 0.35, 0.3, 0],
  planter: ['planter', 0.5, 0.22, 0],
  apples: ['basket-apples', 0.25, 0.25, 0],
  fir: ['basket-fir', 0.3, 0.3, 0],
  bucket: ['bucket', 0.2, 0.2, 0],
  ladder: ['ladder', 0.3, 0.4, 0],
  horse: ['rocking-horse', 0.3, 0.6, 0.6],
  kennel: ['kennel', 0.5, 0.6, 0],
  fruit: ['fruit-crates', 0.65, 0.3, 0],
  leaf: ['leaf-barrel', 0.3, 0.3, 0],
  tables: ['barrel-table', 0.45, 0.45, 0],
  trees: ['tree-seller', 1.5, 0.6, 0]
};
const TRADES = {
  woodcutter: ['wood', 'block', 'ladder', 'sledgeUp', 'bucket'],
  dairy: ['stand', 'churns', 'cart', 'bucket', 'kennel'],
  children: ['sledgeUp', 'skis', 'sledge', 'horse', 'crates'],
  cyclist: ['bike', 'planter', 'leaf', 'skis'],
  grocer: ['crates', 'sacks', 'apples', 'barrel', 'fruit'],
  oldpair: ['bench', 'planter', 'fir', 'rain'],
  cooper: ['barrels', 'barrel', 'cart', 'wood'],
  gardener: ['barrow', 'planter', 'rain', 'fir', 'fruit'],
  bakery: ['sacks', 'bench', 'cart', 'apples', 'crates'],
  books: ['bike', 'bench', 'crates', 'planter'],
  tea: ['bench', 'planter', 'wood', 'rain'],
  music: ['bench', 'skis', 'fir', 'planter'],
  toys: ['horse', 'sledgeUp', 'sledge', 'crates'],
  post: ['cart', 'bike', 'crates', 'sacks'],
  flowers: ['fir', 'trees', 'planter', 'bucket', 'barrow'],
  cocoa: ['tables', 'churns', 'bench', 'apples']
};
const HOMES = ['woodcutter', 'dairy', 'children', 'cyclist', 'grocer', 'oldpair', 'cooper', 'gardener'];
const FENCES = ['white', 'green', 'blue', 'red'];

HOUSES.forEach((h, i) => {
  const l = h.lot,
    q = SITE[l.v],
    r = rng(i * 13 + 5),
    trade = h.special ? h.type : HOMES[(i * 5 + (i >> 3)) % HOMES.length],
    list = TRADES[trade].map(k => T[k]),
    kerb = l.setback - 2.15, // where the pavement begins
    step = (x, z, o) => {
      const [px, pz] = onLot(l, x, z);
      return [px, pz, l.ry, { y: q.sill + 0.01, shade: false, solid: false, ...o }];
    };

  /* ---- on the top step ---- */
  const top = q.f + (l.v === 3 ? 0.28 : 0.42),
    out = q.door < 0.5 ? 1 : -1; // the side with more wall
  place('doormat', ...step(q.door, top));
  if (r() < 0.45)
    place(
      r() < 0.4 ? 'boots-family' : 'boots-pair',
      ...step(q.door - out * (q.dw - 0.34) - (out > 0 ? 0 : 0.5), q.f + 0.2, { s: 0.95 })
    );
  if (l.v !== 0 && l.v !== 3 && r() < 0.6) {
    place('lantern-small', ...step(q.door + out * (q.dw - 0.22), q.f + 0.9));
  }

  /* ---- at the foot of the steps: scraper, lanterns, a pair of little firs, the shovel that cleared them ---- */
  const foot = Math.min(q.stoop + 0.12, kerb - 0.1);
  put(l, 'boot-scraper', q.door - q.dw - 0.36, foot - 0.4, 0, 0.12, 0.08, { mask: WALL | TAKEN });
  const flank = r(),
    z0 = Math.min(q.stoop - 0.35, kerb - 0.45);
  for (const s of [-1, 1]) {
    const x = q.door + s * (q.dw + 0.42);
    if (flank < 0.42)
      put(l, 'door-tree', x, z0, r(6), 0.2, 0.2, { mask: WALL | WALK | ROAD | TAKEN | STORY, s: 0.86 + 0.2 * r() });
    else if (flank < 0.8) put(l, 'lantern-floor', x, z0, r(-0.3, 0.3), 0.1, 0.1, { mask: WALL | ROAD | TAKEN | STORY });
  }
  const wallX = q.door + out * (q.dw + 0.38);
  if (r() < 0.55) put(l, 'shovel', wallX, q.f + 0.16, 0, 0.1, 0.05, { mask: TAKEN | ROAD });
  else if (r() < 0.6) put(l, 'broom', wallX, q.f + 0.16, 0, 0.1, 0.05, { mask: TAKEN | ROAD });

  /* ---- candle arches on the ledges, a garland under one of them ---- */
  q.ledges.forEach(([x, y], j) => {
    if (r() < 0.8) {
      const [px, pz] = onLot(l, x, q.f - 0.07);
      place('candle-arch', px, pz, l.ry, { y, shade: false });
    }
    if (j === i % 2) {
      const [px, pz] = onLot(l, x, q.f + 0.06);
      place('window-garland', px, pz, l.ry, { y: y - 0.1, shade: false, s: 0.86 });
    }
  });

  /* ---- hanging sign ---- */
  if (h.special) {
    const x = q.door + out * (q.dw + (l.v === 0 ? 0.5 : 0.42)),
      y = l.v === 0 || l.v === 3 ? 2.62 : 3.5,
      [px, pz] = onLot(l, x, q.f + 0.02);
    place('sign-' + h.type, px, pz, l.ry, { y, shade: false });
    (live.soundSpots ||= []).push({ kind: 'sign', x: px, y, z: pz });
  }

  /* ---- a front garden where the house stands back: pickets along the pavement, with the gap at the steps ---- */
  const deep = kerb - q.f > 2.4,
    left = [-q.hw - 0.2, q.door - q.dw - 0.2],
    right = [q.door + q.dw + 0.2, q.hw + 0.2],
    beds = [left, right].filter(([a, b]) => b - a > 1.5);
  if (deep) {
    const color = FENCES[(i * 3 + 1) % 4],
      line = kerb - 0.22;
    for (const [a, b] of beds) {
      const n = Math.max(1, Math.round((b - a) / 1.6)),
        w = (b - a) / n;
      for (let j = 0; j < n; j++) {
        const [px, pz] = onLot(l, a + (j + 0.5) * w, line);
        if (free(px, pz, w / 2 - 0.3, 0.02, l.ry, ROAD | STORY | TAKEN))
          place('picket-' + color, px, pz, l.ry, { shade: false, s: [w / 1.6, 1, 1] });
      }
      /* down the outer side to the wall of the house */
      const side = Math.abs(a) > Math.abs(b) || a < -q.hw ? a : b,
        m = Math.max(1, Math.round((line - q.f) / 1.6)),
        d = (line - q.f) / m;
      if (Math.abs(side) > q.hw)
        for (let j = 0; j < m; j++) {
          const [px, pz] = onLot(l, side, q.f + (j + 0.5) * d);
          place('picket-' + color, px, pz, l.ry + (side < 0 ? -TURN : TURN), { shade: false, s: [d / 1.6, 1, 1] });
        }
      fence(l, a, b, q.f, line);
      const mid = (a + b) / 2,
        z = (q.f + line) / 2;
      /* planting: one tall thing off the middle, low things round it, snow left lying */
      const lot = { mask: WALL | DOOR | ROAD | STORY | TAKEN };
      put(l, r() < 0.5 ? 'shrub-2' : 'shrub-1', side + (side < 0 ? 0.75 : -0.75), line - 0.75, r(6), 0.4, 0.4, lot);
      const pick = (i + (i >> 2)) % 5;
      if (pick === 0) put(l, 'birdhouse', mid, z + 0.2, r(6), 0.2, 0.2, lot);
      if (pick === 1) put(l, 'half-snowman', mid - 0.2, z + 0.1, r(-0.6, 0.6), 0.6, 0.5, lot);
      if (pick === 2) put(l, 'raised-bed', mid, z + 0.35, 0, 1.0, 0.5, lot);
      if (pick === 3) put(l, 'garden-fir', mid + 0.2, z + 0.1, r(6), 0.6, 0.6, lot);
      if (pick === 4) put(l, 'bean-poles', mid + 0.3, z + 0.1, r(6), 0.4, 0.4, lot);
      put(l, 'shrub-1', mid + (side < 0 ? 0.9 : -0.9), line - 0.6, r(6), 0.35, 0.35, lot);
    }
  }

  /* ---- against the front wall: two or three things of the trade, close to the steps, the rest left bare ---- */
  const spans = [left, right]
      .map(([a, b]) => [Math.max(a, -q.hw + 0.1), Math.min(b, q.hw - 0.1)])
      .filter(([a, b]) => b - a > 0.6)
      .sort((a, b) => b[1] - b[0] - (a[1] - a[0])),
    many = h.special || r() < 0.5 ? 3 : 2,
    spare = [];
  let n = 0;
  for (const thing of list) {
    if (n >= many || !against(thing)) spare.push(thing);
    else n++;
  }
  /* the first free stretch of wall, looking outwards from the steps */
  function against([id, w, d, turn]) {
    const side = Math.abs(turn - TURN) < 0.1,
      hx = side ? d : w,
      hz = side ? w : d;
    for (const [a, b] of spans) {
      const right = a > q.door;
      for (let t = 0.15; t + hx * 2 <= b - a + 0.1; t += 0.3) {
        const x = right ? a + t + hx : b - t - hx;
        if (
          put(l, id, x, q.f + 0.12 + hz, turn * (right ? 1 : -1), w - 0.1, d - 0.1, {
            mask: WALK | ROAD | STORY | DOOR | TAKEN
          })
        )
          return true;
      }
    }
    return false;
  }

  /* ---- round the corner: a long woodpile or shed against the flank, and the yard behind ---- */
  for (const s of [-1, 1]) {
    const x = s * (q.hw + 0.62),
      yard = { mask: ANY & ~WALL };
    if (r() < 0.62)
      put(
        l,
        trade === 'woodcutter' || r() < 0.5 ? 'woodshelter' : 'woodstack',
        x,
        r(-1.6, 0.4),
        s * TURN,
        1.25,
        0.3,
        yard
      );
    if (spare.length && r() < 0.5) {
      const [id, w, d] = spare.shift();
      put(l, id, s * (q.hw + 0.35 + d), q.f - 1.1, s * TURN, w - 0.1, d - 0.1, yard);
    }
    if (r() < 0.4) put(l, 'rain-barrel', s * (q.hw + 0.45), q.b + 0.5, r(6), 0.25, 0.25, yard);
  }
  if (trade === 'woodcutter') put(l, 'chopping-block', -q.hw - 2, -1.2, 0.4, 0.4, 0.4);
  const yard = r();
  for (const s of r() < 0.5 ? [-1, 1] : [1, -1]) {
    const z = q.b - 2.4;
    if (yard < 0.3 && put(l, 'laundry', s * 0.8, z, 0, 2.3, 0.4)) break;
    if (
      yard >= 0.3 &&
      yard < 0.62 &&
      put(
        l,
        r() < 0.5 ? 'shed-a' : 'shed-b',
        s * (q.hw - 1.2),
        z - 0.5,
        s * TURN * (r() < 0.5 ? 1 : 0) + Math.PI,
        1.3,
        1.2
      )
    )
      break;
    if (yard >= 0.62 && yard < 0.8 && put(l, 'henhouse', s * (q.hw - 1), z, Math.PI + s * 0.4, 0.9, 1.2)) break;
    if (yard >= 0.8 && put(l, 'kennel', s * (q.hw - 0.8), q.b - 0.9, Math.PI, 0.45, 0.5)) break;
  }
  if (r() < 0.6) put(l, 'compost', -q.hw + 0.8, q.b - 3.8, 0, 0.5, 0.5);
  if (r() < 0.5) put(l, 'raised-bed', q.hw - 1.4, q.b - 4.4, 0, 1.1, 0.55);

  /* ---- where the shovelled snow went: the corner of the plot, clear of pavement and gate ---- */
  const side = r() < 0.5 ? -1 : 1,
    big = r() < 0.45,
    hx = side * (q.hw + 1.5),
    hz = kerb - 0.75;
  if (
    put(l, big ? 'heap-2' : 'heap-1', hx, hz, r(-0.3, 0.3), big ? 1.2 : 0.7, 0.45, {
      mask: ROAD | WALL | DOOR | STORY | TAKEN | WALK
    }) &&
    r() < 0.5
  )
    put(l, 'shovel-stuck', hx + 0.3, hz + 0.05, r(-0.5, 0.5), 0.05, 0.05, { mask: ROAD, y: 0.32, shade: false });
});

/** the inner ground of a front garden is taken as far as strollers are concerned: colliders along its pickets */
function fence(l, a, b, z0, z1) {
  const wall = (x, z, w, d) => {
    const [px, pz] = onLot(l, x, z),
      along = Math.abs(Math.cos(l.ry)) > 0.5;
    if (along) colBox(px - w, pz - d, px + w, pz + d, 'fence');
    else colBox(px - d, pz - w, px + d, pz + w, 'fence');
  };
  wall((a + b) / 2, z1, (b - a) / 2, 0.08);
  const side = Math.abs(a) > Math.abs(b) ? a : b;
  wall(side, (z0 + z1) / 2, 0.08, (z1 - z0) / 2);
}
