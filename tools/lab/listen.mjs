#!/usr/bin/env node
/* The listening room: renders the game's sound faster than real time in a bare page (no town, about 200 MB), writes WAV
   files to .lab/audio/ and measures them, because nobody at a keyboard here has ears.

     node tools/lab/listen.mjs tracks [id…]     every piece of music, one full loop and a bar more
     node tools/lab/listen.mjs notes            one note of each instrument, low to high
     node tools/lab/listen.mjs cues             the effects, in a row
     node tools/lab/listen.mjs hymn             three verses in the minster, from the west door to the choir steps
     node tools/lab/listen.mjs leak [minutes]   everything at once for that long: do finished sounds leave the graph?
     node tools/lab/listen.mjs world [scene…]   footsteps, weather, fires… in a town made of paper (listen-stubs.mjs)
     node tools/lab/listen.mjs run <file.mjs>   default export runs in the page: async ({ S, render }) => …

   The table shows integrated loudness (LUFS), loudness range, true peak (dBTP), and the stereo correlation. Pictures:
   ffmpeg -i x.wav -lavfi showspectrumpic=s=1200x500:legend=1 x.png. For the sound of the whole game in play, with the
   town loaded, see tools/lab/hear-town.mjs. */
/* global S, render */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  OUT = path.join(ROOT, '.lab/audio'),
  TMP = path.join(ROOT, '.lab/listen-build');

/* 16-bit stereo, from the Float32 channels the page hands over */
export function wav(file, rate, l, r) {
  const n = l.length,
    b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4);
  }
  writeFileSync(file, b);
}
export function measure(file, from, len) {
  const cut = len ? ['-ss', String(from), '-t', String(len)] : [],
    q = spawnSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-nostats',
        ...cut,
        '-i',
        file,
        '-af',
        'ebur128=peak=true,aphasemeter=video=0,ametadata=print:key=lavfi.aphasemeter.phase:file=-',
        '-f',
        'null',
        '-'
      ],
      { encoding: 'utf8', maxBuffer: 1 << 28 }
    ),
    tail = q.stderr.slice(q.stderr.lastIndexOf('Summary')),
    num = re => +(tail.match(re)?.[1] ?? NaN),
    ph = [...q.stdout.matchAll(/phase=(-?[\d.]+)/g)].map(m => +m[1]);
  return {
    LUFS: num(/I:\s+(-?[\d.]+|-inf) LUFS/),
    LRA: num(/LRA:\s+(-?[\d.]+)/),
    dBTP: num(/Peak:\s+(-?[\d.]+)/),
    corr: +(ph.reduce((a, b) => a + b, 0) / Math.max(1, ph.length)).toFixed(2)
  };
}
/* scenes for `world`. t: seconds; k.once(at, fn) runs fn once; k.walk(speed, dt) moves her and her feet */
const PAPER = {
  steps: [
    24,
    (S, t, k) => {
      k.once(0, () => {
        S.VOL.world = 0;
        S.setVolumes();
      });
      const legs = [
        [0, 60, 40, 4.4],
        [4, 6, 40, 4.4],
        [8, 0, 40, 4.4],
        [12, 0, 40, 8.6],
        [16, 32, 31, 5],
        [20, 0, 20, 4.4]
      ];
      legs.forEach(([at, x, z, v], i) =>
        k.once(at, () => {
          S.player.x = x;
          S.player.z = z;
          k.v = v;
          S.P.onIce = i === 4;
          S.EAR.set = false;
        })
      );
      k.walk(k.v || 0);
      k.once(22, () => {
        k.v = 0;
        S.leap();
        S.player.y = 1.1;
      });
      k.once(22.6, () => (S.player.y = 0));
      k.once(23.9, () => {
        S.VOL.world = 0.75;
        S.P.onIce = false;
        S.setVolumes();
      });
    }
  ],
  night: [
    30,
    (S, t, k) =>
      k.once(0, () => {
        S.player.x = 60;
        S.player.z = 90;
      })
  ],
  market: [
    24,
    (S, t, k) =>
      k.once(0, () => {
        S.player.x = 9;
        S.player.z = 13;
      })
  ],
  still: [
    20,
    (S, t, k) => {
      k.once(0, () => {
        Object.assign(S.late.STORY, { on: true, free: false, flow: 0 });
        S.late.MOOD.bulb = S.late.MOOD.lamp = 0;
      });
      k.walk(t > 10 && t < 16 ? 4.4 : 0);
    }
  ],
  returns: [
    30,
    (S, t, k) => {
      k.once(0, () => {
        Object.assign(S.late.STORY, { on: true, free: false, flow: 0 });
        S.late.MOOD.bulb = S.late.MOOD.lamp = 0;
        S.player.x = 14;
        S.player.z = 40;
      });
      if (t > 5 && t < 12.2) S.late.STORY.flow = Math.min(1, ((t - 5) / 7) ** 2);
    }
  ],
  shop: [
    24,
    (S, t, k) => {
      k.once(0, () => {
        const h = S.HOUSES[0];
        Object.assign(S.P, { active: h, house: h, region: h, floor: 0, base: 0.8, baseShow: 0.8 });
        S.player.x = h.x;
        S.player.z = h.z;
        S.EAR.set = false;
      });
      k.walk(t > 12 && t < 16 ? 2 : 0);
    }
  ],
  pond: [
    40,
    (S, t, k) =>
      k.once(0, () => {
        S.player.x = 32;
        S.player.z = 41;
      })
  ],
  owl: [
    60,
    (S, t, k) =>
      k.once(0, () => {
        S.player.x = -118;
        S.player.z = 58;
      })
  ],
  tram: [
    16,
    (S, t, k) => {
      k.once(0, () => {
        S.player.x = 0;
        S.player.z = 62;
        S.VOL.world = 0.75;
      });
      S.BUS.x = -52 + t * 6.2;
      S.BUS.z = 58;
      S.BUS.speed = 6.2;
      k.once(7, () => S.late.busBell());
    }
  ],
  sleigh: [
    18,
    (S, t, k) => {
      k.once(0, () => {
        S.player.x = 0;
        S.player.z = 40;
        S.late.TOUR.phase = 'arrive';
      });
      const u = t / 18;
      Object.assign(S.late.TOUR.pos, { x: -130 + 260 * u, y: 3 + 60 * (2 * u - 1) ** 2, z: 34 });
    }
  ],
  tower: [
    16,
    (S, t, k) => {
      k.high = t * 6;
    }
  ],
  fireworks: [
    20,
    (S, t, k) => {
      for (let i = 0; i < 44; i++) {
        const at = 1 + i * 0.32,
          d = 25 + ((i * 37) % 110),
          a = i * 2.4;
        k.once(at, () => S.whoosh({ x: Math.cos(a) * d, z: Math.sin(a) * d }), i);
        k.once(at + 1.3, () => S.boom({ x: Math.cos(a) * d, y: 60, z: Math.sin(a) * d }), i + 100);
      }
    }
  ],
  doors: [
    10,
    (S, t, k) => {
      const h = S.HOUSES[1],
        c = S.cathedral;
      k.once(0, () => {
        S.player.x = 11;
        S.player.z = 47;
      });
      h.doorK = t < 1 ? 0 : t < 3 ? 1 : 0;
      c.doorK = t < 5 ? 0 : t < 7.5 ? 1 : 0;
      k.once(5, () => {
        S.player.x = 0;
        S.player.z = -70;
        S.EAR.set = false;
      });
      k.once(8.5, () => {
        document.getElementById('letter').hidden = false;
      });
      k.once(9.4, () => {
        document.getElementById('letter').hidden = true;
      });
    }
  ]
};
const f32 = s => {
  const b = Buffer.from(s, 'base64');
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};

/* in the page: render(seconds, tick, rate) builds the real graph in an OfflineAudioContext and calls tick(t) ten times
   a simulated second, so schedulers run exactly as they do in the game */
export const PAGE = `
window.b64 = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 24576) s += String.fromCharCode(...u.subarray(i, i + 24576)); return btoa(s); };
window.render = async (S, sec, tick, rate = 44100, dt = 0.1) => {
  const c = new OfflineAudioContext(2, Math.ceil(sec * rate), rate);
  S.dropPlayer(); S.attach(c);
  await tick(0);
  for (let t = dt; t < sec - 0.01; t += dt) c.suspend(t).then(async () => { await tick(c.currentTime); c.resume(); });
  const b = await c.startRendering();
  return { rate, l: b64(b.getChannelData(0)), r: b64(b.getChannelData(1)) };
};`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what = 'tracks', ...rest] = process.argv.slice(2);
  mkdirSync(OUT, { recursive: true });
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  const src = path.join(ROOT, 'src/audio');
  writeFileSync(
    path.join(TMP, 'all.js'),
    [
      ...[
        'engine',
        'synth',
        'arrange',
        'player',
        'carols',
        'story-tunes',
        'sound',
        'organ',
        'cues',
        'foley',
        'ambience'
      ].map(f => path.join(src, f + '.js')),
      path.join(ROOT, 'tools/lab/listen-stubs.mjs')
    ]
      .map(f => `export * from ${JSON.stringify(f)};`)
      .join('\n') +
      `\nexport { late } from ${JSON.stringify(path.join(ROOT, 'src/core/late.js'))};\nexport { TICKS } from ${JSON.stringify(path.join(ROOT, 'src/core/culling.js'))};`
  );
  /* anything under world/, engine/, characters/ and player/ is paper here */
  const paper = {
    name: 'paper-town',
    enforce: 'pre',
    resolveId: (id, from) =>
      /\/(world|engine|characters|player)\/[\w-]+\.js$/.test(id) && from?.includes('/src/')
        ? path.join(ROOT, 'tools/lab/listen-stubs.mjs')
        : null
  };
  await build({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    plugins: [paper],
    build: {
      outDir: TMP,
      emptyOutDir: false,
      minify: false,
      lib: { entry: path.join(TMP, 'all.js'), formats: ['iife'], name: 'S', fileName: () => 'bundle.js' }
    }
  });
  const server = createServer(
    (q, r) => (r.writeHead(200, { 'content-type': 'text/html' }), r.end('<!doctype html><title>listen</title>'))
  );
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await createRequire(import.meta.url)('playwright').chromium.launch(),
    page = await browser.newPage();
  page.on('console', m => console.log('page:', m.text().slice(0, 400)));
  page.on('pageerror', e => console.log('page error:', e.message, e.stack?.slice(0, 500)));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.evaluate(() => (window.TownAssets = { config: {}, hooks: {} }));
    await page.addScriptTag({ content: readFileSync(path.join(TMP, 'bundle.js'), 'utf8') });
    await page.addScriptTag({ content: PAGE });
    const t0 = Date.now();
    await page.evaluate(() => S.brew(true));
    const cost = await page.evaluate(() => Object.entries(S.COST).map(([k, v]) => [k, +v.toFixed(1)]));
    console.log(
      'samples made in',
      Date.now() - t0,
      'ms; main thread',
      cost.reduce((a, c) => a + c[1], 0).toFixed(0),
      'ms, longest',
      cost
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .join('  ')
    );
    const rows = {},
      keep = (name, a, from, len) => {
        const f = path.join(OUT, name + '.wav');
        wav(f, a.rate, f32(a.l), f32(a.r));
        return (rows[name] = measure(f, from, len));
      };
    if (what === 'tracks') {
      const ids = await page.evaluate(() => Object.keys({ ...S.CAROLS, ...S.STORY_TUNES }));
      for (const id of rest.length ? rest : ids)
        keep(
          't-' + id,
          await page.evaluate(id => {
            const p = { ...S.CAROLS, ...S.STORY_TUNES }[id];
            let on = false;
            window.peakVoices = 0;
            return render(S, p.len * p.spb + 3, () => {
              if (!on) S.playPiece(p);
              on = true;
              S.tickPlayer();
              window.peakVoices = Math.max(window.peakVoices, S.VOICES.size);
            });
          }, id)
        ).voices = await page.evaluate(() => window.peakVoices);
    } else if (what === 'notes') {
      const names = await page.evaluate(() => Object.keys(S.BANK));
      for (const n of rest.length ? rest : names)
        keep(
          'n-' + n,
          await page.evaluate(n => {
            const list = S.BANK[n].filter((_, i) => i % 2 === 0),
              held = S.BANK[n][0].loop;
            return render(S, list.length * 2 + 2, t => {
              if (t === 0)
                list.forEach((q, i) =>
                  held ? S.sustain(n, q.hz, i * 2, 1.7, 0.4, S.musBus) : S.strike(n, q.hz, i * 2, 0.4, S.musBus)
                );
            });
          }, n)
        );
    } else if (what === 'hymn')
      keep(
        'hymn',
        await page.evaluate(() =>
          render(S, S.HYMN.loop * 3 + 6, t => {
            S.orgInit(0, -99.5);
            if (t === 0) for (let i = 0; i < 40; i++) S.setSpace(0, 0, 0, 1, 1, 0.1);
            S.listen(0, 2.6, -74 - Math.min(20, t / 6), 0, 0, -1, 0, 1, 0, 0.1);
            S.hymnLevel(Math.min(1, t), Math.min(1, t), false);
            S.hymnTo(t, t < S.HYMN.loop * 3);
          })
        )
      );
    else if (what === 'leak') {
      const minutes = +rest[0] || 6;
      const log = await page.evaluate(async minutes => {
        const alive = new Set(),
          con = AudioNode.prototype.connect,
          dis = AudioNode.prototype.disconnect,
          log = [],
          { P, player, late } = S,
          tunes = Object.values({ ...S.CAROLS, ...S.STORY_TUNES }),
          end = minutes * 60;
        AudioNode.prototype.connect = function (...a) {
          alive.add(this);
          return con.apply(this, a);
        };
        AudioNode.prototype.disconnect = function (...a) {
          if (!a.length) alive.delete(this);
          return dis.apply(this, a);
        };
        let n = 0,
          peak = 0,
          cost = 0;
        await render(
          S,
          end + 40,
          t => {
            const a = performance.now(),
              q = Math.floor(t / 20) % 6,
              busy = t < end;
            if (n % 400 === 0) S.playPiece(busy ? tunes[(n / 400) % tunes.length] : null);
            S.tickPlayer();
            if (busy) {
              const h = q === 2 ? S.HOUSES[0] : q === 4 ? S.cathedral : null;
              Object.assign(P, {
                active: h,
                house: h && !h.isDom ? h : null,
                dom: !!h?.isDom,
                region: h,
                floor: h ? 0 : -1
              });
              player.x = h ? h.x : 40 * Math.sin(t / 17);
              player.z = h ? h.z : 40 + 40 * Math.cos(t / 23);
              player.speed = 5;
              player.phase += 0.7;
              if (n % 9 === 0) S.stepSound();
              if (n % 37 === 0) S.leap();
              S.HOUSES[1].doorK = n % 90 < 40 ? 1 : 0;
              if (q === 5 && n % 4 === 0) S.boom({ x: 30, y: 60, z: n % 90 });
              late.TOUR.phase = q === 3 ? 'fly' : 'idle';
              late.TOUR.pos.x = (n % 200) - 100;
              Object.assign(late.STORY, { on: q === 1, flow: q === 1 ? (t % 20) / 20 : 1 });
              S.BUS.x = (n % 300) - 150;
              if (n % 50 === 0) S.chime();
            } else Object.assign(late.TOUR, { phase: 'idle' });
            if (busy && P.dom) {
              S.orgInit();
              S.hymnLevel(1, 1, false);
              S.hymnTo(t, true);
            }
            for (const f of S.TICKS) f(0.1, t);
            S.reap();
            cost += performance.now() - a;
            peak = Math.max(peak, S.VOICES.size);
            if (n++ % 200 === 0)
              log.push({
                t: Math.round(t),
                voices: S.VOICES.size,
                nodes: alive.size,
                ...S.audioState(),
                rooms: S.audioState().rooms.join(' ')
              });
          },
          16000
        );
        AudioNode.prototype.connect = con;
        AudioNode.prototype.disconnect = dis;
        log.push({ t: 'end', voices: S.VOICES.size, nodes: alive.size });
        return { log, peak, perFrame: cost / n };
      }, minutes);
      console.table(log.log);
      console.log('most voices at once', log.peak, '· script time per call', log.perFrame.toFixed(3), 'ms');
    } else if (what === 'world')
      for (const id of rest.length ? rest : Object.keys(PAPER)) {
        const [sec, go] = PAPER[id];
        keep(
          'p-' + id,
          await page.evaluate(
            async ([sec, src]) => {
              const go = eval('(' + src + ')'),
                done = new Set(),
                { P, player, late } = S,
                k = {
                  v: 0,
                  high: 0,
                  once(at, fn, id = '') {
                    const key = at + fn.toString() + id;
                    if (k.t < at || done.has(key)) return;
                    done.add(key);
                    fn();
                  },
                  /* the same gait as characters/character.js: a step each time the phase changes sign */
                  walk(v) {
                    player.speed = v;
                    const was = Math.sign(Math.sin(player.phase));
                    if (v > 0.4) player.phase += 0.05 * (5 + v * 1.9);
                    if (v > 0.4 && Math.sign(Math.sin(player.phase)) !== was) S.stepSound();
                  }
                };
              Object.assign(late.STORY, { on: false, free: true, flow: 1 });
              Object.assign(late.MOOD, { bulb: 1, lamp: 1 });
              Object.assign(P, {
                active: null,
                house: null,
                region: null,
                floor: -1,
                base: 0,
                baseShow: 0,
                onIce: false
              });
              Object.assign(late.TOUR, { phase: 'idle' });
              Object.assign(S.BUS, { x: -64, z: 0, speed: 0 });
              S.EAR.set = false;
              window.peakVoices = 0;
              return render(
                S,
                sec,
                t => {
                  k.t = t;
                  go(S, t, k);
                  const e = S.camera.matrixWorld.elements;
                  e[12] = player.x;
                  e[13] = (P.house ? 5 : 4) + k.high;
                  e[14] = player.z + (P.house ? 4 : 8);
                  for (const f of S.TICKS) f(0.05, t);
                  window.peakVoices = Math.max(window.peakVoices, S.VOICES.size);
                },
                44100,
                0.05
              );
            },
            [sec, go.toString()]
          )
        ).voices = await page.evaluate(() => window.peakVoices);
      }
    else if (what === 'cues')
      keep(
        'cues',
        await page.evaluate(() => {
          const T = 2.4,
            t0 = [
              ...['chime', 'wishSound', 'giftChime', 'glimSound', 'tickSound', 'dieSound', 'hohoho', 'kindle'].map(
                n => () => S[n]()
              ),
              ...['chen', 'ella', 'you', 'kid'].map(n => () => S.sayTick(n)),
              () => S.toll(0.34),
              () => S.chord(['C4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.08, 0.045),
              () => S.cel(1046.5, 0, 0.1, 2.6, S.cardBus),
              () => S.bell(784, S.AC.currentTime, 0.16, S.cardBus),
              () => S.jingle(0.12, 0, S.cardBus)
            ];
          let i = 0;
          return render(S, T * t0.length + 2, t => {
            if (i < t0.length && t >= i * T) t0[i++]();
          });
        })
      );
    else if (what === 'run') {
      const out = await (
        await import(pathToFileURL(path.resolve(rest[0])).href)
      ).default({ page, keep, args: rest.slice(1) });
      if (out !== undefined) console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
    }
    if (Object.keys(rows).length) console.table(rows);
  } finally {
    await browser.close();
    server.close();
  }
}
