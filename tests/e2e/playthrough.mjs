#!/usr/bin/env node
/* The whole story, played by a bot (bot.js) in chapters (chapters.js) that each start from a real save point.

     node tests/e2e/playthrough.mjs                 every run, one after another
     node tests/e2e/playthrough.mjs flight clock    only these (`list` names them all)
     LAB_PORT=9517 … --no-build                     in a laboratory that is already open, with what it has loaded

   A run fails on a console error, a goal that cannot be reached, a missing prompt, a story that stands still, a save that
   does not hold, and whatever the chapter itself checks. Pictures and the timeline land in .lab/e2e/<run>/.
   The page is left in the middle of the game: `lab.mjs reload` before using that laboratory for anything else. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, isMain, main } from './harness.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OWN = '愿你今晚也有一盏灯 <b>&</b> 🕯️'; // markup and an emoji: a line of one's own is shown as typed

const yes = (...keys) => Object.fromEntries(keys.map(k => [k, true]));
const arrived = yes('woke', 'gate', 'square'),
  posted = { ...arrived, ...yes('letters') },
  hears = { ...posted, ...yes('L_skater', 'L_baker', 'L_snowman', 'hear') },
  three = { ...hears, ...yes('fawnSeen', 'ellaMet', 'gazMet', 'brave', 'voice', 'warm') },
  night = { ...three, ...yes('night') },
  coat = { ...night, ...yes('star', 'santa') },
  bless = ['home', 'sleep', 'brave'],
  fly = {
    throws: 20,
    hits: 17,
    misses: 1,
    extra: 2,
    helped: 3,
    you: 90,
    glim: 30,
    total: 0,
    land: 9,
    first: { wish: 'home', by: 'you', at: 1 }
  };
const packed = { done: coat, bless, own: OWN };

export const RUNS = {
  prologue: { chapter: 'prologue' },
  letters: { chapter: 'letters', save: { done: arrived }, options: { wrongLetters: 4, answer: 1 } },
  wishes: { chapter: 'wishes', save: { done: hears } },
  'wishes-2': {
    chapter: 'wishes',
    save: { done: hears },
    options: { order: ['warm', 'brave', 'voice'], answer: 1, scare: 2, wrongBells: 2, fumble: 12, seed: 2 }
  },
  'wishes-3': {
    chapter: 'wishes',
    save: { done: hears },
    options: { order: ['voice', 'warm', 'brave'], answer: 2, seed: 3 }
  },
  clock: { chapter: 'clock', save: { done: three } },
  tree: { chapter: 'tree', save: { done: night }, options: { own: OWN } },
  flight: { chapter: 'flight', save: { ...packed, cp: 'voyage' } },
  'flight-glim': { chapter: 'flight', save: { ...packed, own: '', cp: 'voyage' }, options: { glim: true, answer: 1 } },
  epilogue: { chapter: 'epilogue', save: { ...packed, done: { ...coat, world: true }, cp: 'home', free: true, fly } },
  afterwards: {
    chapter: 'afterwards',
    save: {
      ...packed,
      done: { ...coat, world: true, book: true },
      cp: 'home',
      free: true,
      fly,
      stars: Array.from({ length: 23 }, (_, i) => i),
      met: [1, 2, 3]
    }
  },
  fast: { chapter: 'whole', options: { fast: true, order: ['voice', 'brave', 'warm'], seed: 4 } },
  whole: { chapter: 'whole', options: { own: OWN, seed: 5 } },
  'resume-early': {
    chapter: 'resume',
    points: {
      'just awake': { save: { done: yes('woke') }, expect: { goal: '走进镇子的南门' } },
      'past the gate': { save: { done: yes('woke', 'gate') }, expect: { goal: '沿着大道' } },
      'one letter left': { save: { done: { ...posted, ...yes('L_skater', 'L_baker') } }, expect: { goal: '2/3' } },
      'all delivered': { save: { done: { ...hears, hear: false } }, expect: { goal: '回去告诉小北' } },
      'every wish half done': {
        save: { done: { ...hears, ...yes('fawnSeen', 'ellaMet', 'gazMet') } },
        expect: { goal: '三个愿望' }
      },
      'two wishes heard': { save: { done: { ...three, voice: false } }, expect: { goal: '2/3' } },
      'the clock has struck': { save: { done: night }, expect: { goal: '去广场的大树下' } }
    }
  },
  'resume-late': {
    chapter: 'resume',
    points: {
      'an empty sack': { save: { done: coat, cp: 'packing' }, expect: { sees: 'sack' } },
      'half a sack': { save: { done: coat, cp: 'packed', bless: ['meet'], own: OWN }, expect: { sees: 'sack' } },
      packed: { save: { ...packed, cp: 'packed' }, expect: { sees: 'flight' } },
      'all lit': { save: { ...packed, cp: 'lit', fly }, expect: { sees: 'reveal' } },
      'the desk': { save: { ...packed, cp: 'desk', fly }, expect: { sees: 'envelope' } },
      'the envelope': { save: { ...packed, cp: 'envelope', fly }, expect: { sees: 'envelope' } },
      'the letter': {
        save: { ...packed, done: { ...coat, world: true }, cp: 'reading', fly },
        expect: { sees: 'letter' }
      }
    }
  }
};

async function load(page, save) {
  await page.evaluate(save => {
    const { RECIPIENT } = window.__T,
      key = 'christmastown.story.2:twenty-fifth-light:' + encodeURIComponent(RECIPIENT.normalize('NFC').trim());
    localStorage.clear();
    if (save) localStorage.setItem(key, JSON.stringify({ v: 2, card: 'twenty-fifth-light', who: RECIPIENT, ...save }));
  }, save);
  await page.reload({ waitUntil: 'commit' });
  for (let i = 0; ; i++) {
    if (await page.evaluate(() => window.TownAssets?.ready).catch(() => false)) break;
    if (i > 600) throw new Error('the town did not load');
    await new Promise(r => setTimeout(r, 250));
  }
  for (const file of ['bot.js', 'chapters.js']) await page.addScriptTag({ path: path.join(HERE, file) });
}

export default async function ({ page, args }) {
  const [name] = args,
    run = RUNS[name];
  if (!run) throw new Error('no such run: ' + name + '. There are ' + Object.keys(RUNS).join(', '));
  const out = path.join(ROOT, '.lab/e2e', name),
    began = Date.now(),
    errors = [],
    timeline = [];
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));

  let picture = 0;
  const parts = run.points ? Object.entries(run.points) : [['', run]];
  try {
    for (const [point, part] of parts) {
      await load(page, part.save);
      let r = await page.evaluate(
        ([chapter, o]) => window.BOT.start(chapter, o),
        [run.chapter, { ...run.options, ...part.options, point, expect: part.expect }]
      );
      for (; r.beat; r = await page.evaluate(() => window.BOT.next())) {
        await page.evaluate(() => {
          // style transitions run on the wall clock, which the bot has left far behind: put them where they were going
          for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime < Infinity) a.finish();
          window.__T.late.storyRender();
        });
        const file = String(++picture).padStart(2, '0') + ' ' + r.beat.replace(/[^\w ,'-]/g, '') + '.jpg';
        await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 82 });
        timeline.push({ t: r.t, beat: r.beat, x: r.x, z: r.z, goal: r.goal });
      }
      const story = await page.evaluate(() => window.BOT.log);
      writeFileSync(
        path.join(out, (point || 'timeline') + '.json'),
        story.map(e => JSON.stringify(e)).join('\n') + '\n'
      );
      if (r.failed || errors.length) {
        const said = story.slice(-14).map(e => `    ${String(e.t).padStart(6)} s  ${e.kind}: ${e.text}`);
        throw new Error(
          [
            `${name}${point && ' / ' + point}: ${r.failed || 'errors in the console'}`,
            `  at ${r.t} s, x ${r.x}, z ${r.z}, goal “${r.goal}”, prompt “${r.prompt || ''}”`,
            ...(r.stack ? [r.stack] : []),
            ...errors.map(e => '  ' + e.slice(0, 700)),
            '  before that:',
            ...said
          ].join('\n')
        );
      }
      timeline.push({ t: r.t, beat: '(end)', x: r.x, z: r.z, goal: r.goal });
    }
  } finally {
    console.table(timeline);
    console.log(
      `${name}: ${picture} pictures in ${path.relative(ROOT, out)}, ${((Date.now() - began) / 1000).toFixed(0)} s`
    );
  }
  return name + ' passed';
}

if (isMain(import.meta.url)) {
  const asked = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (asked[0] === 'list') console.log(Object.keys(RUNS).join('\n'));
  else
    await main(
      import.meta.url,
      (asked.length ? asked : Object.keys(RUNS)).map(n => [n]),
      420
    );
}
