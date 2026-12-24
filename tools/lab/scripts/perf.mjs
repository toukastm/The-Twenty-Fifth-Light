/* What a frame costs, measured in the laboratory. Software rendering says nothing about frame rates, so this counts work:

     node tools/lab/lab.mjs eval --port 9500 tools/lab/scripts/perf.mjs views [auto|full|low] [view…]
          draw calls, triangles, programs, textures and memory for the standard views, with the largest contributors
     … perf.mjs step      processor time of one step() by module and by function, and what it allocates
     … perf.mjs spikes    a walk round the town: the steps that took much longer than their neighbours, and what they did
     … perf.mjs load      where the time goes between the first line of code and "ready"
     … perf.mjs programs  every compiled shader program, grouped, with what tells it from its neighbours
     … perf.mjs soak [minutes]   what grows during a long evening in town

   Several can be asked for at once. step, spikes and load rebuild dist/ without minifying, to be able to name functions; `lab.mjs reload` puts the real build back.
   Numbers of record are kept in docs/PERFORMANCE.md. */
import { readFileSync, readdirSync } from 'node:fs';
import { SourceMap } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { VIEWS } from '../views.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const QUALITY = { auto: 0, low: 1, full: 2 };
const pad = (v, n) => String(v).padStart(n);
const mb = b => (b / 1048576).toFixed(1);

/* ---------- views ---------- */
/* Runs in the page: draws one view through the real pipeline and keeps the books on every draw call. The shadow map is
   redrawn only when she has walked 8 m or a door has opened; its cost is listed apart, on top of the picture. */
function account([p, l, quality]) {
  const T = window.__T,
    { renderer, scene } = T,
    draw = renderer.renderBufferDirect,
    by = new Map(),
    used = new Set(),
    pass = { shadow: { calls: 0, triangles: 0 }, picture: { calls: 0, triangles: 0 } };
  const nameOf = o => {
    let top = o;
    while (top.parent && top.parent !== scene && top.parent.type !== 'Scene') top = top.parent;
    const own = o.name.split('·')[0] || o.material?.name || o.type;
    return (top.name.split(/[-·:]/)[0] || top.type) + (top === o ? '' : ' / ' + own);
  };
  T.view(p, l, { quality });
  renderer.shadowMap.needsUpdate = true;
  renderer.info.reset();
  renderer.renderBufferDirect = function (camera, sc, g, m, o, group) {
    draw.call(this, camera, sc, g, m, o, group);
    let n = Math.min(
      g.index ? g.index.count : g.attributes.position?.count || 0,
      group ? group.count : Infinity,
      g.drawRange.count
    );
    // a batch draws only the ranges it has chosen
    if (o.isBatchedMesh) {
      n = 0;
      for (let i = 0; i < o._multiDrawCount; i++) n += o._multiDrawCounts[i];
    }
    const triangles = o.isMesh ? (n / 3) * (o.isInstancedMesh ? o.count : 1) : 0,
      k = pass[sc ? 'picture' : 'shadow'],
      key = nameOf(o) + (sc ? '' : '  (shadow)');
    if (o.isInstancedMesh && !o.count) return;
    k.calls++;
    k.triangles += triangles;
    const e = by.get(key) || { calls: 0, triangles: 0 };
    e.calls++;
    e.triangles += triangles;
    by.set(key, e);
    const program = renderer.properties.get(m).currentProgram;
    if (program) used.add(program);
  };
  T.late.storyRender();
  delete renderer.renderBufferDirect;
  renderer.renderBufferDirect = draw;
  const list = [...by].map(([name, e]) => ({ name, calls: e.calls, triangles: Math.round(e.triangles) }));
  return {
    ...pass,
    used: used.size,
    programs: renderer.info.programs.length,
    textures: renderer.info.memory.textures,
    geometries: renderer.info.memory.geometries,
    byCalls: list.toSorted((a, b) => b.calls - a.calls).slice(0, 20),
    byTriangles: list.toSorted((a, b) => b.triangles - a.triangles).slice(0, 20)
  };
}
/* Bytes held by everything reachable from the scene, as the graphics card will hold it. */
function memory() {
  const T = window.__T,
    buffers = new Map(),
    pictures = new Map();
  T.scene.traverse(o => {
    for (const a of Object.values(o.geometry?.attributes || {})) {
      const d = a.isInterleavedBufferAttribute ? a.data : a;
      buffers.set(d.array.buffer, d.array.buffer.byteLength);
    }
    if (o.geometry?.index) buffers.set(o.geometry.index.array.buffer, o.geometry.index.array.buffer.byteLength);
    if (o.instanceMatrix) buffers.set(o.instanceMatrix.array.buffer, o.instanceMatrix.array.buffer.byteLength);
    for (const m of [].concat(o.material || []))
      for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u?.value)])
        if (v?.isTexture && v.image?.width)
          pictures.set(
            v.source,
            v.image.width * v.image.height * 4 * (v.generateMipmaps || v.mipmaps?.length ? 4 / 3 : 1)
          );
  });
  const sum = m => [...m.values()].reduce((a, b) => a + b, 0);
  return { geometry: sum(buffers), texture: sum(pictures), pictures: pictures.size };
}
async function views(page, args) {
  const mode = args.find(a => a in QUALITY) || 'auto',
    names = args.filter(a => a in VIEWS),
    rows = {},
    detail = [];
  for (const name of names.length ? names : Object.keys(VIEWS)) {
    const r = await page.evaluate(account, [...VIEWS[name], QUALITY[mode]]);
    rows[name] = {
      calls: r.picture.calls,
      'M triangles': +(r.picture.triangles / 1e6).toFixed(2),
      '+ shadow calls': r.shadow.calls,
      '+ shadow M': +(r.shadow.triangles / 1e6).toFixed(2),
      'programs in view': r.used,
      'programs so far': r.programs,
      textures: r.textures,
      geometries: r.geometries
    };
    const left = r.byCalls.map(e => pad(e.calls, 5) + '  ' + e.name.padEnd(44)),
      right = r.byTriangles.map(e => pad(e.triangles.toLocaleString('en'), 10) + '  ' + e.name);
    detail.push(`\n${name}: draw calls, and triangles\n` + left.map((s, i) => s + (right[i] || '')).join('\n'));
  }
  console.log(`quality: ${mode}`);
  console.table(rows);
  const m = await page.evaluate(memory);
  console.log(`held by the scene: geometry ${mb(m.geometry)} MB, ${m.pictures} pictures ${mb(m.texture)} MB`);
  console.log(detail.join('\n'));
}

/* ---------- programs ---------- */
async function programs(page) {
  const list = await page.evaluate(() =>
    window.__T.renderer.info.programs.map(p => ({ name: p.name, key: p.cacheKey.slice(0, 5000), used: p.usedTimes }))
  );
  const groups = new Map();
  for (const p of list) {
    // three's key: shader ids or sources, defines, [parameters…, colour space, custom key]
    const custom =
      p.key.match(/(?:weather|indoor|glow|win|paving|foliage|onBefore|function|\w+)[^,]*(?:\|interiorLens)?$/)?.[0] ||
      '';
    const k = p.name + '  ' + custom.replace(/\s+/g, ' ').slice(0, 70);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  console.log(list.length + ' programs');
  for (const [k, l] of [...groups].sort((a, b) => b[1].length - a[1].length)) console.log(pad(l.length, 4) + '  ' + k);
}

/* ---------- processor time ---------- */
/* dist/ with readable names, and a way from its lines back to the source files */
async function readable(page, reload = true) {
  await build({
    root: ROOT,
    configFile: path.join(ROOT, 'vite.config.js'),
    logLevel: 'error',
    build: { minify: false, sourcemap: true }
  });
  const maps = new Map();
  const dir = path.join(ROOT, 'dist/assets');
  for (const f of readdirSync(dir).filter(f => f.endsWith('.map')))
    maps.set(f.slice(0, -4), new SourceMap(JSON.parse(readFileSync(path.join(dir, f), 'utf8'))));
  if (reload) {
    await page.reload({ waitUntil: 'commit' });
    await ready(page);
  }
  return frame => {
    const map = maps.get(frame.url.split('/').pop());
    const at = map?.findEntry(frame.lineNumber, frame.columnNumber);
    if (!at?.originalSource)
      return frame.url ? '(page)' : '(' + (frame.functionName || 'engine').replace(/[()]/g, '') + ')';
    const s = at.originalSource.replace(/^.*?(src\/|node_modules\/three)/, '$1').replace('node_modules/', '');
    return s.startsWith('three') ? 'three.js' : s;
  };
}
async function ready(page) {
  while (!(await page.evaluate(() => window.TownAssets?.ready).catch(() => false)))
    await new Promise(r => setTimeout(r, 200));
  await page.evaluate(() => {
    document.getElementById('intro').hidden = true;
    window.__T.live.started = true;
  });
}
function tally(profile, fileOf) {
  const nodes = new Map(profile.nodes.map(n => [n.id, n])),
    self = new Map();
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + profile.timeDeltas[i] / 1000));
  const files = new Map(),
    functions = new Map();
  const total = n => {
    if (n.total !== undefined) return n.total;
    return (n.total = (self.get(n.id) || 0) + (n.children || []).reduce((t, c) => t + total(nodes.get(c)), 0));
  };
  const visit = (n, open) => {
    const file = fileOf(n.callFrame),
      key = (n.callFrame.functionName || '(anonymous)') + '  ' + file;
    files.set(file, (files.get(file) || 0) + (self.get(n.id) || 0));
    const f = functions.get(key) || { self: 0, total: 0 };
    f.self += self.get(n.id) || 0;
    const first = !open.has(key);
    if (first) f.total += total(n);
    functions.set(key, f);
    if (first) open.add(key);
    for (const c of n.children || []) visit(nodes.get(c), open);
    if (first) open.delete(key);
  };
  visit(profile.nodes[0], new Set());
  return { files, functions };
}
const idle = f => /^\((idle|program|root)\)?/.test(f);
function report({ files, functions }, per, unit, limit = 26) {
  const f = [...files].filter(([k]) => !idle(k)).sort((a, b) => b[1] - a[1]),
    all = f.reduce((s, [, v]) => s + v, 0);
  console.log(`\nby module: ${(all / per).toFixed(3)} ms ${unit} in all`);
  for (const [k, v] of f.slice(0, limit)) console.log(pad((v / per).toFixed(3), 9) + '  ' + k);
  console.log('\nby function: total, own');
  for (const [k, v] of [...functions]
    .filter(([k]) => !/\((idle|program|root)\)/.test(k))
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 46))
    console.log(pad((v.total / per).toFixed(3), 9) + pad((v.self / per).toFixed(3), 9) + '  ' + k);
}
async function step(page) {
  const fileOf = await readable(page),
    cdp = await page.context().newCDPSession(page),
    N = 900;
  // a busy place, walking: the square, then up the avenue
  const walk = n =>
    page.evaluate(n => {
      const T = window.__T;
      T.graphicsMode(0, false);
      T.travel([0, 30, 0, 0.2]);
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
      const t = performance.now();
      for (let i = 0; i < n; i++) T.step(1 / 60);
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
      return (performance.now() - t) / n;
    }, n);
  await walk(300); // let the compiler warm up
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  const mean = await walk(N);
  const { profile } = await cdp.send('Profiler.stop');
  console.log(`one step: ${mean.toFixed(3)} ms on average over ${N}`);
  report(tally(profile, fileOf), N, 'a step');

  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', {
    samplingInterval: 2048,
    includeObjectsCollectedByMajorGC: true,
    includeObjectsCollectedByMinorGC: true
  });
  await walk(N);
  const heap = (await cdp.send('HeapProfiler.stopSampling')).profile;
  const places = new Map();
  let all = 0;
  // what the engine's own functions allocate is on the account of whoever called them
  (function visit(n, caller) {
    const own = n.callFrame.functionName || '(anonymous)',
      k = n.callFrame.url || !caller ? own + '  ' + fileOf(n.callFrame) : caller + '  ' + own + '()';
    places.set(k, (places.get(k) || 0) + n.selfSize);
    all += n.selfSize;
    n.children.forEach(c => visit(c, n.callFrame.url ? k : caller));
  })(heap.head, '');
  console.log(`\nallocated: ${(all / N / 1024).toFixed(1)} kB a step`);
  for (const [k, v] of [...places].sort((a, b) => b[1] - a[1]).slice(0, 44))
    console.log(pad((v / N).toFixed(0), 9) + ' B  ' + k);
}
async function spikes(page) {
  const fileOf = await readable(page),
    cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
  await cdp.send('Profiler.start');
  const { marker, times } = await page.evaluate(() => {
    const T = window.__T;
    T.graphicsMode(0, false);
    // a busy loop with a name, to lay the profiler's clock over the page's
    const t0 = performance.now();
    (function markTheClock() {
      while (performance.now() < t0 + 40);
    })();
    const times = [];
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
    for (let i = 0; i < 9000; i++) {
      if (i % 900 === 0) {
        const r = T.routes[(i / 900) % T.routes.length][2];
        T.travel(r);
      }
      const at = performance.now();
      T.step(1 / 60);
      T.scene.updateMatrixWorld();
      times.push([at, performance.now() - at, i]);
    }
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }));
    return { marker: t0, times };
  });
  const { profile } = await cdp.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map(n => [n.id, n])),
    up = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) up.set(c, n.id);
  const at = [];
  let clock = profile.startTime;
  profile.samples.forEach((id, i) => at.push([(clock += profile.timeDeltas[i]) / 1000, id]));
  const first = at.find(([, id]) => {
    for (let n = id; n; n = up.get(n)) if (nodes.get(n).callFrame.functionName === 'markTheClock') return true;
  });
  const shift = first[0] - marker;
  const sorted = times.map(t => t[1]).sort((a, b) => a - b),
    q = k => sorted[Math.floor((sorted.length - 1) * k)].toFixed(2);
  console.log(`steps: median ${q(0.5)} ms, 95 % ${q(0.95)}, 99 % ${q(0.99)}, 99.9 % ${q(0.999)}, longest ${q(1)}`);
  for (const [start, long, i] of times
    .filter(t => t[2] % 900 > 2) // not the jump to the next place
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)) {
    const total = new Map();
    let last = 0;
    for (const [t, id] of at) {
      const here = t - shift;
      if (here >= start && here <= start + long) {
        const own = new Set();
        for (let n = id; n; n = up.get(n)) {
          const f = nodes.get(n).callFrame;
          if (f.functionName) own.add(f.functionName + '  ' + fileOf(f));
        }
        for (const k of own) total.set(k, (total.get(k) || 0) + (here - Math.max(last, start)));
      }
      last = here;
    }
    const top = [...total]
      .filter(([k]) => !/engine\)|evaluate|^\(|^step |^dressScene|^act/.test(k) || /garbage/.test(k))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    console.log(`\nstep ${i}: ${long.toFixed(1)} ms`);
    for (const [k, v] of top) console.log(pad(v.toFixed(1), 8) + '  ' + k);
  }
}
async function loading(page) {
  const fileOf = await readable(page, false),
    cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  const began = Date.now();
  await page.reload({ waitUntil: 'commit' });
  await ready(page);
  const seconds = (Date.now() - began) / 1000;
  const { profile } = await cdp.send('Profiler.stop');
  console.log(`ready after ${seconds.toFixed(1)} s`);
  const r = tally(profile, fileOf);
  console.log(
    'waiting: ' +
      [...r.files]
        .filter(([k]) => idle(k))
        .map(([k, v]) => k + ' ' + (v / 1000).toFixed(1) + ' s')
        .join(', ')
  );
  report(r, 1, 'to load', 40);
}

/* ---------- a long evening ---------- */
async function soak(page, args) {
  const minutes = Number(args.find(a => +a > 0) || 10),
    cdp = await page.context().newCDPSession(page),
    rows = {};
  await cdp.send('HeapProfiler.enable');
  const look = async at => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage'),
      dom = await cdp.send('Memory.getDOMCounters');
    rows[at] = await page.evaluate(
      ([heap, nodes, listeners]) => {
        const T = window.__T,
          i = T.renderer.info;
        let objects = 0;
        T.scene.traverse(() => objects++);
        return {
          'heap MB': +(heap / 1048576).toFixed(1),
          geometries: i.memory.geometries,
          textures: i.memory.textures,
          programs: i.programs.length,
          objects,
          'DOM nodes': nodes,
          listeners,
          'light sources': T.sources.length,
          callbacks: T.TICKS.length
        };
      },
      [usedSize, dom.nodes, dom.jsEventListeners]
    );
  };
  // round the town on foot, into a house and out again, a gift now and then, drawing every ten seconds
  const stroll = s =>
    page.evaluate(s => {
      const T = window.__T;
      for (let k = 0; k < s; k += 10) {
        const h = T.HOUSES[(k * 7) % T.HOUSES.length],
          r = T.routes[(k / 10) % T.routes.length][2];
        T.travel(k % 20 ? [h.doorPos.x, h.doorPos.z, h.ry, 0.1] : r);
        if (k % 60 === 0) T.live.waveReq = true;
        for (let i = 0; i < 300; i++) T.step(1 / 30);
        T.late.storyRender();
      }
    }, s);
  await stroll(120); // everything that is made on first sight
  await look('start');
  for (let m = 1; m <= minutes; m++) {
    await stroll(60);
    if (m === minutes || m % Math.ceil(minutes / 5) === 0) await look(m + ' min');
  }
  console.table(rows);
}

const REPORTS = { views, programs, step, spikes, load: loading, soak };
export default async function ({ page, args }) {
  // several reports in one go: `views full programs step` is views(full), programs(), step()
  const jobs = [];
  for (const a of args) REPORTS[a] ? jobs.push([a]) : jobs.length ? jobs.at(-1).push(a) : jobs.push(['views', a]);
  for (const [name, ...rest] of jobs.length ? jobs : [['views']]) {
    console.log(`\n===== ${name} ${rest.join(' ')}`);
    await REPORTS[name](page, rest);
  }
}
