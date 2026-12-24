import { phoneScreen } from '../core/geometry.js';
import { framed, toTexture } from '../textures/hang.js';
import { PAINTING, PROMISED, kindOf, paint, textures, weave } from './jobs.js';
import Bench from './bench.worker.js?worker&inline';

/* ---------- handing out the painting ----------
   Painting the town's surfaces and combing its animals is a third of the loading time and needs nothing but arithmetic, so
   it is given to helpers while the page goes on building houses. Where helpers are not allowed or not to be had, the page
   does it all itself, in the same way and with the same result. */
const cores = navigator.hardwareConcurrency || 2,
  HELPERS = typeof OffscreenCanvas === 'undefined' ? 0 : Math.min(3, Math.max(1, cores - 1));
let benches = [],
  refused = false;
const queue = [];

function hire() {
  if (benches.length || refused || !HELPERS) return;
  try {
    for (let i = 0; i < HELPERS; i++) {
      const worker = new Bench(),
        bench = { worker, job: null };
      worker.postMessage({ phone: phoneScreen.matches });
      worker.onmessage = ({ data }) => {
        const { done } = bench.job;
        bench.job = null;
        next(bench);
        done(data);
      };
      worker.onerror = e => {
        e.preventDefault();
        strike(e.message);
      };
      benches.push(bench);
    }
  } catch (e) {
    strike(e.message);
  }
}
/* a page that may not have helpers finds out at the first one: whatever was given away comes back */
function strike(why) {
  if (refused) return;
  refused = true;
  console.info('painting without helpers: ' + why);
  const open = [...benches.map(b => b.job).filter(Boolean), ...queue.splice(0)];
  for (const b of benches) b.worker.terminate();
  benches = [];
  for (const job of open) job.done(null);
}
function next(bench) {
  const job = queue.shift();
  if (!job) return;
  bench.job = job;
  bench.worker.postMessage(job.message);
}
/** resolves to the helper's result, or to null when the page has to do it itself */
export function give(message) {
  hire();
  if (!benches.length) return Promise.resolve(null);
  return new Promise(done => {
    queue.push({ message, done });
    const free = benches.find(b => !b.job);
    if (free) next(free);
  });
}
export function dismissHelpers() {
  for (const b of benches) b.worker.terminate();
  benches = [];
}

/** every surface of the town, in `textures`: the frames at once, the pictures as they come in. Await what it returns before
    the first frame is drawn */
export async function paintAll() {
  for (const [name, slots] of Object.entries(PROMISED)) {
    textures[name] = {};
    for (const [slot, kind] of Object.entries(slots)) textures[name][slot] = toTexture(kind);
  }
  textures.rug.normalMap = textures.fabric.normalMap;
  textures.rug.orm = textures.fabric.orm;
  const frames = { ...textures };
  const jobs = PAINTING.map((_, i) => give({ job: i }).then(result => [i, result]));
  weave(); // the page draws from the noise as well
  const fill = result => {
    for (const [name, set] of result)
      for (const [slot, sheet] of Object.entries(set)) {
        if (PROMISED[name]?.[slot] !== kindOf(sheet)) console.error('not what was ordered: ' + name + '.' + slot);
        const t = frames[name][slot];
        t.image = framed(sheet.image);
        t.needsUpdate = true;
      }
  };
  for (const job of jobs) {
    const [i, result] = await job;
    if (result) fill(result);
    else {
      await new Promise(resolve => setTimeout(resolve, 0));
      const names = paint(i);
      fill(names.map(name => [name, textures[name]]));
      for (const name of names) textures[name] = frames[name];
    }
  }
}
