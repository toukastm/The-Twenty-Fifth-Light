#!/usr/bin/env node
/* The fingerprint of the seeded town. One generator hands out the numbers for every lot, lamp, house and person in
   sequence, so a single extra call anywhere moves everybody behind it, usually without looking wrong. This test
   compares the finished town with tests/fixtures/world.json.

     node tests/e2e/world.mjs            compare
     node tests/e2e/world.mjs --update   accept the town as it is now (say why in the commit) */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, isMain, main } from './harness.mjs';

const FIXTURE = path.join(ROOT, 'tests/fixtures/world.json');

/* Runs in the page. Only what was decided while the town was built; nothing that walks, and nothing about how it is
   drawn (triangles, meshes and materials may change freely). */
function survey() {
  const T = window.__T,
    r = v => Math.round(v * 1000) / 1000,
    at = p => [r(p.x), r(p.z)],
    house = h => (h ? (h.isDom ? 'dom' : h.idx) : null);
  const hash = list => {
    let h = 2166136261;
    for (const v of list.flat()) h = Math.imul(h ^ Math.round(v * 200), 16777619);
    return (h >>> 0).toString(16);
  };
  return {
    lots: T.MAP.lots.map(l => [l.road, l.v, ...at(l), r(l.ry), r(l.setback)]),
    lamps: T.MAP.lampAnchors.map(a => [...at(a), r(a.ry)]),
    houses: T.HOUSES.map(h => [h.idx, h.type, h.zhName, h.enName, ...at(h), r(h.ry), r(h.H), ...h.spots.map(at)]),
    people: T.NPCS.map((n, i) => [
      i,
      ...(Array.isArray(n.name) ? n.name : [n.name]),
      n.lang,
      n.g || '',
      n.age || '',
      n.home?.role || n.role,
      house(n.home ? n.home.house : n.house),
      ...(n.spd ? [r(n.spd)] : []),
      ...(n.lane !== undefined ? [r(n.lane)] : [])
    ]),
    pets: [...T.DOGS, ...T.CATS].map(a => [a.breed || a.id || a.model?.name || '', house(a.house || a.perch?.house)]),
    gifts: T.GIFTS.map(at),
    parks: T.MAP.parks.map(p => [p.name, ...at(p)]),
    paperStars: T.PAPER.list.map(at),
    routes: [...T.traces].map(([name, t]) => [name, t.out.length, r(t.worst), ...t.stops, hash(t.out)])
  };
}

const lines = o =>
  '{\n' +
  Object.entries(o)
    .map(([k, list]) => ` ${JSON.stringify(k)}: [\n` + list.map(v => '  ' + JSON.stringify(v)).join(',\n') + '\n ]')
    .join(',\n') +
  '\n}\n';

export default async function ({ page, args }) {
  const now = await page.evaluate(survey);
  if (args.includes('update')) {
    writeFileSync(FIXTURE, lines(now));
    return 'written: ' + path.relative(ROOT, FIXTURE);
  }
  const then = JSON.parse(readFileSync(FIXTURE, 'utf8')),
    report = [];
  for (const k of new Set([...Object.keys(then), ...Object.keys(now)])) {
    const a = (then[k] || []).map(v => JSON.stringify(v)),
      b = (now[k] || []).map(v => JSON.stringify(v)),
      moved = b.map((v, i) => i).filter(i => a[i] !== b[i]);
    if (a.length !== b.length) report.push(`${k}: ${a.length} before, ${b.length} now`);
    if (moved.length)
      report.push(
        `${k}: ${moved.length} of ${b.length} changed, the first is number ${moved[0]}\n    was ${a[moved[0]]}\n    is  ${b[moved[0]]}`
      );
  }
  if (report.length)
    throw new Error(
      'the seeded town has moved.\n  ' +
        report.join('\n  ') +
        '\n  Something new draws from `rand` in core/kit.js; give it a generator of its own (mulberry32).'
    );
  return (
    'the town is where it was: ' +
    Object.entries(now)
      .map(([k, v]) => v.length + ' ' + k)
      .join(', ')
  );
}

if (isMain(import.meta.url)) await main(import.meta.url);
