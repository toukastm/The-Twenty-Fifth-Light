#!/usr/bin/env node
/* Opens the finished single-file card from the disk, the way it will be opened by the person who receives it, and takes
   the first steps: it loads, asks nothing of the network, says no error, draws frames in its real loop and starts the
   story when the button is pressed. Needs `npm run build:card` first; the build under test is not rebuilt. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, isMain, main } from './harness.mjs';

const CARD = path.join(ROOT, 'dist-card/index.html');

export default async function ({ page }) {
  if (!existsSync(CARD)) throw new Error('dist-card/index.html is missing: npm run build:card');
  const home = page.url(),
    url = pathToFileURL(CARD).href,
    errors = [],
    asked = [];
  page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('request', r => r.url() !== url && !/^(data|blob):/.test(r.url()) && asked.push(r.url()));
  const until = async (what, test, seconds) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise(r => setTimeout(r, 250)))
      if (await page.evaluate(test)) return;
    throw new Error(`${what} did not happen within ${seconds} s\n${errors.join('\n')}`);
  };
  try {
    await page.goto(url, { waitUntil: 'commit' });
    await until('loading', () => window.TownAssets?.ready === true, 150);
    const before = await page.evaluate(() => {
      window.__frames = 0;
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = f => (window.__frames++, raf.call(window, f));
      window.__resume(); // the laboratory parks the loop when the town is ready
      return document.title;
    });
    await until('drawing', () => window.__frames > 3, 60);
    await page.click('#go');
    await until('the story', () => window.__T.STORY.on && !window.__T.STORY.free, 5);
    await until('the lights going out', () => window.__T.MOOD.glow < 0.9, 60);
    await new Promise(r => setTimeout(r, 1500));
    if (asked.length) errors.push('the card asked for: ' + asked.join(', '));
    if (errors.length) throw new Error('the card is not clean:\n' + errors.join('\n'));
    return 'the card opens from disk: ' + before;
  } finally {
    await page.goto(home, { waitUntil: 'commit' }).catch(() => {});
  }
}

if (isMain(import.meta.url)) await main(import.meta.url);
