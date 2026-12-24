/* Snow inside the town. It keeps out of the streets, lies flush with the outer edge of every pavement so that no kerb ends
   in a step, and heaves a hand's breadth between the houses. pavement() reads the same function, so feet stand on it. */
import { MAP } from '../../core/collision.js';
import { GROUND_Y, RANGE, WALK, landHeight, outside, rolling, woods } from './heights.js';

const { abs, hypot, max, min } = Math;
const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const WALKWAY = 2.15,
  MARKET = 23.95,
  roads = MAP.roads.map(r => ({
    vertical: r.ax === 'z',
    c: r.c,
    a0: r.a0,
    a1: r.a1,
    half: r.w / 2 + WALKWAY + 0.13,
    drive: r.w / 2,
    out0: r.a0 <= -124, // this end leaves town
    out1: r.a1 >= 124
  })),
  square = MAP.plots.cathedralPlaza;

/* metres to the edge of the nearest paving, negative on it, and how high that edge stands */
const edge = { d: 0, h: 0 };
function toPaving(x, z) {
  edge.d = hypot(x, z) - MARKET;
  edge.h = 0.045;
  let d = max(square.x0 - x, x - square.x1, square.z0 - z, z - square.z1);
  if (d < edge.d) {
    edge.d = d;
    edge.h = 0.055;
  }
  for (const r of roads) {
    const s = r.vertical ? z : x,
      q = abs((r.vertical ? x : z) - r.c) - r.half,
      e = max(r.a0 - s, s - r.a1);
    d = q > 0 && e > 0 ? hypot(q, e) : max(q, e);
    if (d < edge.d) {
      edge.d = d;
      edge.h = 0.165;
    }
  }
  return edge;
}
/** snow surface in metres, anywhere */
export function snowHeight(x, z) {
  const q = outside(x, z),
    { d, h } = toPaving(x, z),
    fine = 0.5 + 0.5 * rolling(x * 0.23, z * 0.23, 2);
  let y = GROUND_Y - 0.045;
  if (d > 0) {
    const broad = 0.5 + 0.5 * rolling(x * 0.062 + 4, z * 0.062, 2),
      calm = MAP.parks.some(p => x > p.rect.x0 && x < p.rect.x1 && z > p.rect.z0 && z < p.rect.z1) ? 0.35 : 1;
    y =
      GROUND_Y +
      h * (0.86 + 0.3 * fine) * (1 - smooth(0.3 + 0.5 * fine, 1.9 + 1.5 * fine, d)) +
      smooth(0.4, 3.4, d) * (0.015 + 0.12 * broad + 0.04 * fine) * calm;
  }
  /* nobody clears the last two metres of a street that leads into the forest */
  for (const r of roads) {
    const s = r.vertical ? z : x;
    if (abs(s) < 121 || !(s < 0 ? r.out0 : r.out1) || abs((r.vertical ? x : z) - r.c) > r.half + 0.6) continue;
    const drift = smooth(121.7 + 1.5 * fine, 124.2 + fine, abs(s));
    y = max(y, GROUND_Y - 0.06 + drift * (0.27 + 0.05 * fine));
  }
  return q > 0 ? y * (1 - smooth(4, 18, q)) + landHeight(x, z) : y;
}
/** what was shovelled off the ice lies round it, q metres from its middle */
export function pondBank(q, x, z) {
  const fine = 0.5 + 0.5 * rolling(x * 0.42, z * 0.42, 2);
  return (
    0.071 * (1 - smooth(7.2, 8.4, q)) +
    smooth(6.75 + 0.4 * fine, 7.55, q) * (0.14 + 0.13 * fine) * (1 - smooth(7.7, 9.2, q)) +
    smooth(8, 9.2, q) * (snowHeight(x, z) - 0.015) -
    0.025 * (1 - smooth(6.6, 7, q))
  );
}
/** [how much sky the snow sees, how much of it is street] */
export function snowCover(x, z) {
  const q = outside(x, z);
  if (q > 3) return [1 - 0.62 * woods(x, z), 0];
  let street = 0;
  if (hypot(x, z) < MARKET - 1) street = 0.8;
  else if (x > square.x0 && x < square.x1 && z > square.z0 && z < square.z1) street = 0.7;
  else
    for (const r of roads) {
      const s = r.vertical ? z : x,
        a = abs((r.vertical ? x : z) - r.c);
      if (s >= r.a0 && s <= r.a1 && a <= r.half) street = max(street, a < r.drive + 0.1 ? 1 : 0.66);
    }
  return [1, street];
}

/** the lines of the grid: close where a pavement ends, wide in the woods */
export function gridLines(axis) {
  const across = roads.filter(r => r.vertical === (axis === 'x')),
    lines = [],
    lo = axis === 'x' ? WALK.x0 : WALK.z0,
    hi = axis === 'x' ? WALK.x1 : WALK.z1;
  for (const r of across)
    for (const s of [-1, 1])
      for (const e of [r.drive - r.half, -0.12, 0.12, 0.7, 1.4, 2.3, 3.4]) lines.push(r.c + s * (r.half + e));
  /* the drift across the end of a street wanders, so it needs a few lines of its own */
  for (const r of across) if (r.out0 || r.out1) lines.push(r.c - r.drive * 0.55, r.c, r.c + r.drive * 0.55);
  for (const e of [121.4, 122.6, 123.6, 124.4, 125.4]) lines.push(-e, e);
  for (let v = lo; v < hi; v += 4) lines.push(v);
  for (let v = 0, step = 3.4; v < RANGE.inner + 40; v += step, step = min(15, step * 1.11)) lines.push(lo - v, hi + v);
  lines.sort((a, b) => a - b);
  /* two lines closer than a hand are one */
  return lines.filter((v, i) => i === 0 || v - lines[i - 1] > 0.1);
}
export const inField = (x, z) => hypot(x, z) < RANGE.inner + 14;
