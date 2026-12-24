/* Loads one module of the game in Node, with its heavy neighbours replaced by stand-ins.
   Vite bundles the entry in memory, so every call gives a fresh copy with its own module state.

     const save = await load('src/story/save.js', { stubs: { 'src/ui/hud.js': 'export const toast = () => {}' } })

   The page the core modules expect (window, document, localStorage…) is put on globalThis by installPage(). */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export class MemoryStorage {
  map = new Map();
  broken = false;
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    if (this.broken) throw new Error('QuotaExceededError');
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}

export function installPage() {
  const nothing = () => {};
  const storage = new MemoryStorage();
  const values = {
    window: globalThis,
    document: { querySelector: () => null, body: { classList: { add: nothing, toggle: nothing } } },
    localStorage: storage,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: nothing,
    TownAssets: { config: {} }
  };
  for (const [k, value] of Object.entries(values))
    Object.defineProperty(globalThis, k, { value, writable: true, configurable: true });
  return storage;
}

const built = new Map();
async function bundle(entry, stubs) {
  const table = new Map(Object.entries(stubs).map(([file, code]) => [path.join(ROOT, file), code]));
  const out = await build({
    configFile: false,
    root: ROOT,
    logLevel: 'silent',
    plugins: [
      {
        name: 'stand-ins',
        enforce: 'pre',
        resolveId: id => (table.has(id) ? id : null),
        load: id => table.get(id)
      }
    ],
    build: {
      write: false,
      minify: false,
      target: 'es2022',
      lib: { entry: path.join(ROOT, entry), formats: ['es'] }
    }
  });
  return (Array.isArray(out) ? out[0] : out).output[0].code;
}
let copy = 0;
export async function load(entry, { stubs = {} } = {}) {
  const key = entry + JSON.stringify(stubs);
  if (!built.has(key)) built.set(key, bundle(entry, stubs));
  const code = (await built.get(key)) + '\n// copy ' + ++copy;
  delete globalThis.__THREE__; // three warns about its second copy; here a second copy is the point
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
}
