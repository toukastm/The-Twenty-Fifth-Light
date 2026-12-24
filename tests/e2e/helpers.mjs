#!/usr/bin/env node
/* The town is painted by helpers beside the page (src/assets/workshop). Not every place allows them: a strict host refuses
   them at the door, or lets them in and fails them later. The town then has to be painted by the page alone, and look the
   same. Loads the built town twice, once each way, and compares a few surfaces with those the helpers made. */
import { isMain, main } from './harness.mjs';

const REFUSED = {
  'refused at the door': () => {
    window.Worker = class {
      constructor() {
        throw new DOMException('no helpers here', 'SecurityError');
      }
    };
  },
  'failing after they were given work': () => {
    window.Worker = class extends EventTarget {
      constructor() {
        super();
        setTimeout(() => this.onerror?.(new ErrorEvent('error', { message: 'blocked', cancelable: true })), 150);
      }
      postMessage() {}
      terminate() {}
    };
  }
};
/* what is on the walls, taken before the first frame: later the graphics card has it and the page has let go of it */
const lookAtTheWalls = () =>
  addEventListener('townready', () => {
    window.__walls = Object.fromEntries(
      ['needles', 'fabric', 'rug', 'stained', 'setts', 'brickRed'].map(k => {
        const i = window.__T.textures[k].map.image,
          { data } = i.data ? i : i.getContext('2d').getImageData(0, 0, i.width, i.height);
        let h = 0;
        for (let n = 0; n < data.length; n += 97) h = (Math.imul(h, 31) + data[n]) | 0;
        return [k, h];
      })
    );
  });

export default async function ({ page }) {
  const url = page.url(),
    seen = {};
  const load = async (name, sabotage) => {
    const p = await page.context().newPage(),
      errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await p.addInitScript(() => (window.__TEST = 'lab'));
    await p.addInitScript(lookAtTheWalls);
    if (sabotage) await p.addInitScript(sabotage);
    await p.goto(url);
    for (const end = Date.now() + 150000; !(await p.evaluate(() => window.TownAssets?.ready).catch(() => false));) {
      if (Date.now() > end || errors.length) throw new Error(`${name}: the town did not open\n${errors.join('\n')}`);
      await new Promise(r => setTimeout(r, 300));
    }
    seen[name] = await p.evaluate(() => window.__walls);
    if (errors.length) throw new Error(`${name}: ${errors.join('\n')}`);
    await p.close();
    console.log(name + ': ' + Object.values(seen[name]).join(' '));
  };
  await load('with helpers');
  for (const [name, how] of Object.entries(REFUSED)) {
    await load(name, how);
    if (JSON.stringify(seen[name]) !== JSON.stringify(seen['with helpers']))
      throw new Error(name + ': the page paints differently from its helpers');
  }
}

if (isMain(import.meta.url)) await main(import.meta.url);
