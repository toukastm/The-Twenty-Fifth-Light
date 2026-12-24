/* The source as data: files, syntax trees and who imports whom. */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseSync } from 'vite';
import { ROOT } from './load.js';

export const SRC = path.join(ROOT, 'src');
export const short = file => path.relative(ROOT, file);
export const read = file => readFileSync(file, 'utf8');

export const sources = readdirSync(SRC, { recursive: true })
  .filter(f => f.endsWith('.js'))
  .map(f => path.join(SRC, f))
  .sort();

const trees = new Map();
export function tree(file) {
  if (!trees.has(file)) {
    const { program, errors } = parseSync(file, read(file));
    if (errors.length) throw new Error(short(file) + ': ' + errors[0].message);
    trees.set(file, program);
  }
  return trees.get(file);
}

/* visit(node, deferred, parent): `deferred` is true inside a function that does not run on the spot */
export function walk(node, visit, deferred = false, parent = null) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, deferred, parent);
  const isFunction = /Function/.test(node.type);
  const runsNow = isFunction && parent?.type === 'CallExpression' && parent.callee === node;
  const inside = deferred || (isFunction && !runsNow);
  for (const key in node) {
    const v = node[key];
    if (Array.isArray(v))
      for (const n of v) walk(n, visit, inside, node.type === 'ParenthesizedExpression' ? parent : node);
    else if (v && typeof v === 'object')
      walk(v, visit, inside, node.type === 'ParenthesizedExpression' ? parent : node);
  }
}

/* files a module loads before it runs itself, in order */
export function imports(file) {
  return tree(file)
    .body.filter(n => n.source && /^(Import|Export)/.test(n.type))
    .map(n => n.source.value.replace(/\?worker.*/, '')) // a helper's own program is bundled into the page
    .filter(s => s.startsWith('.') && s.endsWith('.js'))
    .map(s => path.resolve(path.dirname(file), s));
}

export const lineOf = (file, node) => short(file) + ':' + read(file).slice(0, node.start).split('\n').length;

/* everything git knows or would add, as text */
export function projectFiles() {
  return execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(
      f =>
        f &&
        statSync(path.join(ROOT, f), { throwIfNoEntry: false })?.isFile() &&
        !/\.(png|jpe?g|webp|gif|ico|woff2?|ogg|mp3)$/.test(f)
    );
}
