/* The rules of CLAUDE.md that a machine can check. The order of modules is part of the program: one seeded generator
   hands out the town's numbers in sequence, and several modules pause for the loader while others wait. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, test } from 'node:test';
import { SRC, imports, lineOf, short, sources, tree, walk } from './helpers/source.js';

const none = (list, why) => assert.deepEqual(list, [], why + '\n  ' + list.join('\n  '));
const town = imports(path.join(SRC, 'town.js'));
const place = new Map(town.map((f, i) => [f, i]));
const isLate = n => n.type === 'MemberExpression' && !n.computed && n.object.name === 'late';

describe('module order', () => {
  test('src/town.js lists every module once', () => {
    none(town.filter((f, i) => town.indexOf(f) !== i).map(short), 'listed twice');
    none(town.filter(f => !sources.includes(f)).map(short), 'listed but missing');
  });

  test('a module imports only from the ones above it', () => {
    const bad = [];
    for (const f of town)
      for (const g of imports(f))
        if (place.has(g) && place.get(g) >= place.get(f))
          bad.push(short(f) + ' imports ' + short(g) + ', which runs later');
    none(bad, 'reach a later module through core/late.js');
  });

  test('a library module knows nothing of the town', () => {
    const bad = [];
    for (const f of sources)
      if (!place.has(f) && !['main.js', 'town.js'].includes(path.relative(SRC, f)))
        for (const g of imports(f)) if (place.has(g)) bad.push(short(f) + ' imports ' + short(g));
    none(bad, 'a file that src/town.js does not list may import only other unlisted files');
  });

  test('every source file is used', () => {
    const used = new Set([path.join(SRC, 'main.js'), path.join(SRC, 'town.js')]);
    for (const f of sources) for (const g of imports(f)) used.add(g);
    none(sources.filter(f => !used.has(f)).map(short), 'never imported');
  });
});

describe('late services', () => {
  const provided = new Map();
  for (const f of sources)
    walk(tree(f), n => {
      if (n.type !== 'CallExpression' || n.callee.name !== 'provide' || !n.arguments[0]) return;
      for (const p of n.arguments[0].properties) {
        const name = p.key.name ?? p.key.value;
        if (!provided.has(name)) provided.set(name, new Set());
        provided.get(name).add(f);
      }
    });
  // a provider may read its own service back; anybody else has to wait until everything is there
  test('nothing asks for a later service while modules are loading', () => {
    const bad = [];
    for (const f of town)
      walk(tree(f), (n, deferred) => {
        if (isLate(n) && !deferred) {
          const from = [...(provided.get(n.property.name) || [])];
          if (!from.length || from.some(g => place.get(g) >= place.get(f)))
            bad.push(lineOf(f, n) + ' reads late.' + n.property.name);
        }
      });
    none(bad, 'late.* may be read only inside functions');
  });

  test('every service that is asked for is provided, by one module', () => {
    const asked = new Map();
    for (const f of sources)
      walk(tree(f), n => {
        if (isLate(n)) asked.set(n.property.name, lineOf(f, n));
      });
    none(
      [...asked].filter(([k]) => !provided.has(k)).map(([k, at]) => at + ' late.' + k),
      'nobody provides'
    );
    none(
      [...provided].filter(([, by]) => by.size > 1).map(([k, by]) => k + ': ' + [...by].map(short)),
      'provided twice'
    );
    none(
      [...provided.keys()].filter(k => !asked.has(k)),
      'provided but never asked for'
    );
  });

  test('every shared value on `live` is set by somebody', () => {
    const set = new Set(),
      read = new Map();
    for (const f of sources)
      walk(tree(f), (n, _, parent) => {
        if (n.type !== 'MemberExpression' || n.computed || n.object.name !== 'live') return;
        if (parent?.type === 'AssignmentExpression' && parent.left === n) set.add(n.property.name);
        if (!read.has(n.property.name)) read.set(n.property.name, lineOf(f, n));
      });
    none(
      [...read].filter(([k]) => !set.has(k)).map(([k, at]) => at + ' live.' + k),
      'never assigned'
    );
  });
});

describe('shared catalogues', () => {
  /* a shape that is asked for but was tidied away is `undefined` until the one scene that uses it plays */
  test('every shape taken from G is in it', () => {
    const made = new Set(),
      asked = new Map();
    for (const f of sources)
      walk(tree(f), (n, _, parent) => {
        if (n.type === 'VariableDeclarator' && n.id.name === 'G' && n.init?.type === 'ObjectExpression')
          for (const p of n.init.properties) made.add(p.key.name);
        if (n.type !== 'MemberExpression' || n.computed || n.object.name !== 'G') return;
        if (!imports(f).some(g => short(g) === 'src/core/kit.js') && short(f) !== 'src/core/kit.js') return;
        if (parent?.type === 'AssignmentExpression' && parent.left === n) made.add(n.property.name);
        else if (!asked.has(n.property.name)) asked.set(n.property.name, lineOf(f, n));
      });
    none(
      [...asked].filter(([k]) => !made.has(k)).map(([k, at]) => at + ' G.' + k),
      'missing from core/kit.js'
    );
  });
});
