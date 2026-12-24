/* Is every way in the town still open? Run it after moving, adding or resizing anything solid:

     node tools/lab/lab.mjs eval --port 9500 tools/lab/scripts/ways.mjs

   It walks from the south gate to every paper star and every place on the travel menu, along the pavements the townsfolk
   use, and up to every front door, and looks for colliders. An empty `blocked` list is the answer to hope for; `shifted`
   lists the paper stars that had to step aside. It ends with what the field of props holds. */
export default async ({ page }) =>
  page.evaluate(() => {
    const T = window.__T,
      hit = (x, z, r) => T.blocked(x, z, r),
      blocked = new Set(),
      shifted = [];
    T.NOTES.forEach(([x, z], i) => {
      const s = T.late.PAPER.list[i];
      if (s.x !== x || s.z !== z)
        shifted.push([i + 1, +s.x.toFixed(1), +s.z.toFixed(1), hit(x, z, 0.5) ? 'prop' : 'house']);
    });
    const walk = (name, x, z) => {
      const p = T.townPath(0, 116, x, z);
      let n = 0;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          b = p[i],
          L = Math.hypot(b.x - a.x, b.z - a.z);
        for (let s = 0; s < L; s += 0.4) if (hit(a.x + ((b.x - a.x) * s) / L, a.z + ((b.z - a.z) * s) / L, 0.2)) n++;
      }
      if (p.length < 2 || n > 3) blocked.add(`the way to ${name}`);
    };
    T.late.PAPER.list.forEach(s => walk('star ' + (s.i + 1), s.x, s.z));
    for (const [, name, [x, z]] of T.routes) {
      if (hit(x, z, 0.36)) blocked.add('travel to ' + name);
      walk(name, x, z);
    }
    /* the pavement lanes of the walkers, as in laneTarget() */
    for (const a of T.GRAPH)
      a.n.forEach((j, e) => {
        const b = T.GRAPH[j],
          dx = b.x - a.x,
          dz = b.z - a.z,
          L = Math.hypot(dx, dz),
          w = a.w[e],
          base = w === 'ring' ? 1.3 : w >= 14 ? 3.2 : w / 2 - 1;
        for (const lane of [base - 0.25, base + 0.25])
          for (let s = 1; s < L - 1; s += 0.5) {
            const x = a.x + (dx * s - dz * lane) / L,
              z = a.z + (dz * s + dx * lane) / L;
            if (!hit(x, z, 0.3)) continue;
            blocked.add(`a walkers' lane at ${x.toFixed(1)}, ${z.toFixed(1)}`);
            break;
          }
      });
    for (const h of T.HOUSES) {
      const out = h.asset.userData.entrances[0].outside;
      for (let z = out.z; z <= h.setback - 1; z += 0.3)
        for (const o of [-0.35, 0, 0.35]) {
          const p = T.hWorld(h, out.x + o, 0, z);
          if (hit(p.x, p.z, 0.3)) blocked.add(`the door of house ${h.idx}`);
        }
    }
    const kinds = [...T.FIELD.kinds.values()];
    return {
      blocked: [...blocked],
      shifted,
      props: T.FIELD.items.length,
      unused: kinds.filter(k => !k.uses).map(k => k.id),
      kinds: Object.fromEntries(
        kinds
          .filter(k => k.uses)
          .sort((a, b) => b.uses - a.uses)
          .map(k => [k.id, [k.uses, ...k.triangles.map(Math.round)].join(' · ')])
      )
    };
  });
