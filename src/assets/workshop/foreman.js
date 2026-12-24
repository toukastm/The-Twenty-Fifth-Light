import { phoneScreen } from '../core/geometry.js';
import { toTexture } from '../textures/hang.js';
import { PAINTING, paint, textures, weave } from './jobs.js';
import Bench from './bench.worker.js?worker&inline';

/* ---------- handing out the painting ----------
   Painting the town's surfaces and combing its animals is a third of the loading time and needs nothing but arithmetic, so
   it is given to helpers while the page goes on building houses. Where helpers are not allowed or not to be had, the page
   does it all itself, in the same way and with the same result. */
const cores = navigator.hardwareConcurrency || 2,
  HELPERS = typeof OffscreenCanvas === 'undefined' ? 0 : Math.min(3, Math.max(1, cores - 1));
let benches = [];
const queue = [];

function hire() {
  if (benches.length || !HELPERS) return;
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
  console.warn('painting without helpers: ' + why);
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

/** every surface of the town, in `textures`. onStep(label, 0…1) as they come in */
export async function paintAll(onStep) {
  const all = PAINTING.map((job, i) => give({ job: i }).then(result => [job, i, result])),
    order = new Map();
  weave(); // the page draws from the noise as well
  let done = 0;
  for (const p of all) p.then(([job]) => onStep?.(job[0], ++done / all.length)); // a quick job may overtake a long one
  for (const [, i, result] of await Promise.all(all)) order.set(i, result);
  for (const [i, result] of order) {
    if (!result) {
      onStep?.(PAINTING[i][0], i / all.length);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    const hung = new Map();
    for (const [name, set] of result || paint(i).map(name => [name, textures[name]])) {
      textures[name] = {};
      for (const [slot, sheet] of Object.entries(set)) {
        if (!hung.has(sheet)) hung.set(sheet, toTexture(sheet));
        textures[name][slot] = hung.get(sheet);
      }
    }
  }
}
