/* The card is for a real person, from a real person. Their names live in src/config/card.js and nowhere else, so that a
   change there changes everything, and so that no test, document or commit gives them away. This file does not contain
   them either: it reads them when it runs, and a failure reports the place, never the text. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ROOT } from './helpers/load.js';
import { projectFiles, read } from './helpers/source.js';

const CARD = 'src/config/card.js';
const card = await import(path.join(ROOT, CARD));

test('the names on the card appear only in ' + CARD, () => {
  const names = [card.RECIPIENT, card.SENDER].map(s => s.trim()).filter(Boolean);
  const memories = [card.MEMORY_ZH, card.MEMORY_EN].map(s => s.trim()).filter(s => s.length > 5);
  // a first name on its own gives a person away as well; one- and two-letter fragments would match everything
  const words = [...names, ...names.map(n => n.split(/\s+/)[0]), ...memories].filter(
    w => /\P{ASCII}/u.test(w) || w.length > 2
  );
  const escaped = [...new Set(words)].map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp('(?<![\\p{L}\\p{N}])(?:' + escaped.join('|') + ')(?![\\p{Script=Latin}\\p{N}])', 'iu');
  const found = [];
  if (escaped.length)
    for (const file of projectFiles()) {
      if (file === CARD || file.startsWith('legacy/')) continue;
      read(path.join(ROOT, file))
        .split('\n')
        .forEach((line, i) => pattern.test(line) && found.push(file + ':' + (i + 1)));
    }
  assert.deepEqual(found, [], 'import RECIPIENT or SENDER from ' + CARD + ' instead:\n  ' + found.join('\n  '));
});
