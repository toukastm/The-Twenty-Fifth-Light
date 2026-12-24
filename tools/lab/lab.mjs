#!/usr/bin/env node
/* The laboratory: one long-lived headless browser per port, holding a loaded town whose animation loop is parked, so a
   look at a change costs a second or two instead of a full load.

     node tools/lab/lab.mjs up     --port 9500 [--size 960x540]   build, open the town, wait until it is ready
     node tools/lab/lab.mjs reload --port 9500                    rebuild and reload
     node tools/lab/lab.mjs tour   --port 9500 <tag>              the standard views → .lab/shots/<tag>.jpg (contact sheet)
     node tools/lab/lab.mjs shot   --port 9500 <name> x,y,z lx,ly,lz [--show] [--at x,z] [--mood lit|dark]
     node tools/lab/lab.mjs eval   --port 9500 <file.mjs> […args] default export: async ({ page, args, save }) => …
     node tools/lab/lab.mjs log    --port 9500                    console errors since the last load
     node tools/lab/lab.mjs down   --port 9500

   shot, tour and eval draw through the full pipeline (src/engine/post) at tier 0, although a software renderer would
   normally get the direct path: window.__TEST = 'lab' overrides that check. To see what others see, add
     --tier 0|1|2   the pipeline as a medium or weak graphics card runs it
     --direct       no pipeline: what a machine without half-float buffers, or with software rendering, gets
   Switching to --direct and back recompiles every visible material, so the first picture after it is slow.

   Rendering is software-only here and uses every core, so all commands take turns through one machine-wide lock. A loaded
   town also takes about 2.7 GB, so at most four stay open across all checkouts: opening a fifth closes the one that has
   been idle longest, and a command sent to a closed lab reopens it first (page state from earlier evals is then gone).
   A command that outlives --timeout seconds (default 240), or whose browser dies, exits and frees the lock. */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const LAB = path.join(ROOT, '.lab');
const LOCK = '/tmp/twenty-fifth-light.lab.lock';
const REGISTRY = '/tmp/twenty-fifth-light.labs'; // <port> holds the daemon's pid; its mtime is the last use
const MOST_OPEN = 4;
const { chromium } = createRequire(import.meta.url)('playwright');

const argv = process.argv.slice(2);
const command = argv.shift();
const flags = {};
const args = [];
while (argv.length) {
  const a = argv.shift();
  if (a.startsWith('--')) flags[a.slice(2)] = argv.length && !argv[0].startsWith('--') ? argv.shift() : true;
  else args.push(a);
}
const port = Number(flags.port || 9500);
const pidFile = path.join(LAB, port + '.pid');
const logFile = path.join(LAB, port + '.log');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const alive = pid => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
async function lock() {
  const said = Date.now();
  let told = false;
  for (;;) {
    try {
      mkdirSync(LOCK);
      writeFileSync(path.join(LOCK, 'pid'), String(process.pid));
      break;
    } catch {
      let owner = 0;
      try {
        owner = Number(readFileSync(path.join(LOCK, 'pid'), 'utf8'));
      } catch {}
      if (owner ? !alive(owner) : Date.now() - said > 4000) {
        rmSync(LOCK, { recursive: true, force: true });
        continue;
      }
      if (!told && Date.now() - said > 3000) {
        console.log('waiting for the renderer (another lab command is drawing)…');
        told = true;
      }
      await sleep(150 + Math.random() * 200);
    }
  }
  process.on('exit', () => rmSync(LOCK, { recursive: true, force: true }));
  // counted from the moment the renderer is ours, so time spent queueing is free
  const limit = Number(flags.timeout || 240);
  setTimeout(() => fail(`gave up after ${limit}s; the lab may need a reload`), limit * 1000).unref();
}
function fail(message) {
  console.error(message);
  process.exit(1);
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/* ---------- the daemon ---------- */
async function serve() {
  const dist = path.join(ROOT, 'dist');
  const server = createServer((q, r) => {
    const file = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) return void r.writeHead(404).end();
    r.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    r.end(readFileSync(file));
  });
  await new Promise(r => server.listen(port + 10000, '127.0.0.1', r));
  const [width, height] = String(flags.size || '960x540')
    .split('x')
    .map(Number);
  const browser = await chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--remote-debugging-port=' + port
    ]
  });
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  page.on('pageerror', e => console.log('PAGEERROR', e.message, (e.stack || '').slice(0, 700)));
  page.on('console', m => {
    if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text()))
      console.log(m.type(), m.text().slice(0, 600));
  });
  await page.addInitScript(() => {
    window.__TEST = 'lab';
    const raf = window.requestAnimationFrame.bind(window);
    window.__run = false;
    window.requestAnimationFrame = f =>
      document.body?.classList.contains('ready') && !window.__run ? ((window.__parked = f), 0) : raf(f);
    window.__resume = () => ((window.__run = true), raf(window.__parked));
  });
  page.on('crash', () => {
    console.log('PAGEERROR the page crashed');
    process.exit(1);
  });
  await page.goto(`http://127.0.0.1:${port + 10000}/`);
  process.on('SIGTERM', async () => {
    await browser.close().catch(() => {});
    process.exit(0);
  });
}

const touch = () => {
  mkdirSync(REGISTRY, { recursive: true });
  writeFileSync(path.join(REGISTRY, String(port)), readFileSync(pidFile, 'utf8'));
};
const running = () => existsSync(pidFile) && alive(Number(readFileSync(pidFile, 'utf8')));

/* start this checkout's daemon, making room first */
async function open() {
  mkdirSync(REGISTRY, { recursive: true });
  const others = readdirSync(REGISTRY)
    .filter(name => name !== String(port))
    .map(name => ({
      name,
      pid: Number(readFileSync(path.join(REGISTRY, name), 'utf8')),
      used: statSync(path.join(REGISTRY, name)).mtimeMs
    }))
    .filter(o => alive(o.pid) || void rmSync(path.join(REGISTRY, o.name), { force: true }))
    .sort((a, b) => a.used - b.used);
  for (const o of others.slice(0, Math.max(0, others.length - MOST_OPEN + 1))) {
    process.kill(o.pid);
    rmSync(path.join(REGISTRY, o.name), { force: true });
    console.log('closed the lab on port ' + o.name + ' (idle longest) to make room');
  }
  if (running()) process.kill(Number(readFileSync(pidFile, 'utf8')));
  await sleep(600);
  writeFileSync(logFile, '');
  const out = openSync(logFile, 'a');
  const child = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), 'daemon', '--port', String(port), '--size', String(flags.size || '960x540')],
    { detached: true, stdio: ['ignore', out, out], cwd: ROOT }
  );
  child.unref();
  writeFileSync(pidFile, String(child.pid));
  touch();
}
async function connect() {
  if (!running()) {
    console.log('this lab was closed; reopening it from dist/');
    await open();
    const page = await attach();
    await ready(page);
    return page;
  }
  touch();
  return attach();
}
async function attach() {
  for (let i = 0; i < 40; i++) {
    try {
      const b = await chromium.connectOverCDP('http://127.0.0.1:' + port);
      const page = b
        .contexts()
        .flatMap(c => c.pages())
        .find(p => p.url().startsWith('http'));
      if (page) {
        page.on('crash', () => fail('the page crashed (out of memory?): run `up` again'));
        b.on('disconnected', () => fail('the browser went away: run `up` again'));
        return page;
      }
    } catch {}
    await sleep(250);
  }
  throw new Error('no lab on port ' + port + '; run: node tools/lab/lab.mjs up --port ' + port);
}
async function ready(page) {
  const t = Date.now();
  for (;;) {
    const s = await page
      .evaluate(() => ({
        ok: window.TownAssets?.ready,
        bad:
          document.getElementById('err').textContent.length > 170 &&
          getComputedStyle(document.getElementById('err')).display !== 'none' &&
          document.getElementById('err').textContent,
        job: document.getElementById('job')?.textContent
      }))
      .catch(() => ({}));
    if (s.bad)
      throw new Error(
        'the town failed to load: ' + s.bad.slice(-300) + '\n' + readFileSync(logFile, 'utf8').slice(-1500)
      );
    if (s.ok) break;
    if (Date.now() - t > 150000) throw new Error('timed out at: ' + s.job);
    await sleep(300);
  }
  await page.addStyleTag({ content: 'body.lab-bare>:not(#c){display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('intro').hidden = true;
    window.__T.live.started = true;
  });
  console.log('ready in', ((Date.now() - t) / 1000).toFixed(1) + 's');
}
/* each look at the town says how it wants it drawn; the choice does not outlive the command */
const drawAs = page => page.evaluate(direct => window.__T.postPath(!direct), !!flags.direct);
async function save(page, name) {
  mkdirSync(path.join(LAB, 'shots'), { recursive: true });
  const url = await page.evaluate(
    tier => {
      if (tier !== null) window.__T.perf.tier = tier;
      window.__T.late.storyRender();
      return document.getElementById('c').toDataURL('image/jpeg', 0.92);
    },
    flags.tier === undefined ? null : Number(flags.tier)
  );
  const file = path.join(LAB, 'shots', name + '.jpg');
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  return file;
}
const view = (page, p, l, o) => page.evaluate(([p, l, o]) => window.__T.view(p, l, o), [p, l, o]);

/* The standard views: keep them stable, before/after comparisons depend on it. */
export const VIEWS = {
  avenue: [
    [2.5, 2.6, 60],
    [0, 8, 0]
  ],
  square: [
    [-15, 3.2, 21],
    [3, 6, -4]
  ],
  street: [
    [-60, 2.2, 38],
    [-66, 3, -6]
  ],
  minster: [
    [7, 1.9, -36],
    [0, 26, -80]
  ],
  pond: [
    [46, 4.2, 44],
    [30, 0.5, 28]
  ],
  aerial: [
    [78, 66, 112],
    [0, 4, -24]
  ],
  people: [
    [5.5, 1.75, 15.5],
    [-3, 1.1, 6]
  ],
  gate: [
    [2.4, 2.1, 133],
    [0, 3.4, 110]
  ],
  woods: [
    [-119, 3, 60],
    [-140, 6, 20]
  ],
  lane: [
    [70, 1.8, -20],
    [60, 3, -60]
  ]
};

if (command === 'daemon') await serve();
else {
  mkdirSync(LAB, { recursive: true });
  const started = Date.now();
  if (command === 'up' || command === 'reload') {
    await build({ root: ROOT, configFile: path.join(ROOT, 'vite.config.js'), logLevel: 'warn' });
    await lock();
    if (command === 'up' || !running()) {
      await open();
      await ready(await attach());
    } else {
      writeFileSync(logFile, '');
      const page = await connect();
      await page.reload({ waitUntil: 'commit' });
      await ready(page);
    }
  } else if (command === 'down') {
    if (existsSync(pidFile)) {
      const pid = Number(readFileSync(pidFile, 'utf8'));
      if (alive(pid)) process.kill(pid);
      rmSync(pidFile);
      rmSync(path.join(REGISTRY, String(port)), { force: true });
    }
  } else if (command === 'log') console.log(readFileSync(logFile, 'utf8') || 'no errors or warnings');
  else if (command === 'tour') {
    const tag = args[0] || 'tour';
    await lock();
    const page = await connect();
    await drawAs(page);
    const files = [];
    const stats = {};
    for (const [name, [p, l]] of Object.entries(VIEWS)) {
      stats[name] = await view(page, p, l, {});
      files.push(await save(page, tag + '-' + name));
    }
    console.table(stats);
    const sheet = path.join(LAB, 'shots', tag + '.jpg');
    const m = spawn('montage', [...files, '-tile', '2x', '-geometry', '+4+4', '-quality', '88', sheet], {
      stdio: 'inherit'
    });
    await new Promise(r => m.on('close', r));
    console.log(sheet);
  } else if (command === 'shot') {
    await lock();
    const page = await connect();
    await drawAs(page);
    const v = s => s.split(',').map(Number);
    if (flags.mood)
      await page.evaluate(m => {
        const T = window.__T;
        T.moodSet(m === 'dark' ? { ...T.DARK } : { ...T.LIT });
        T.moodStep(0.016);
      }, flags.mood);
    const stats = await view(page, v(args[1]), v(args[2]), {
      show: !!flags.show,
      at: flags.at ? v(flags.at) : undefined
    });
    console.log(await save(page, args[0]), JSON.stringify(stats));
  } else if (command === 'eval') {
    const file = pathToFileURL(path.resolve(args[0])).href;
    await lock();
    const page = await connect();
    await drawAs(page);
    const out = await (
      await import(file)
    ).default({ page, args: args.slice(1), save: n => save(page, n), view: (p, l, o) => view(page, p, l, o) });
    if (out !== undefined) console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
  } else {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
    process.exit(1);
  }
  if (command !== 'log') console.log(command, 'took', ((Date.now() - started) / 1000).toFixed(1) + 's');
  process.exit(0);
}
