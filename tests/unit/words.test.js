/* Every line of the story is written twice, 中文 first and English second. These checks read the script out of the
   source, so a line that loses its translation, or gets the two the wrong way round, is caught where it was typed. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { lineOf, sources, tree, walk } from './helpers/source.js';

const HAN = /\p{Script=Han}/u;
const SAYS_NOTHING = /^[\s…—.?!？！。，、（）()“”"]*$/;
/* which arguments hold the two languages */
const PAIRS = { say: 1, cap: 0, setGoal: 0, tip: 0, holdUI: 0 };

const text = n => {
  if (!n) return null;
  if (n.type === 'Literal' && typeof n.value === 'string') return n.value;
  if (n.type === 'TemplateLiteral' && !n.expressions.length) return n.quasis[0].value.cooked;
  if (n.type === 'BinaryExpression' && n.operator === '+') {
    const parts = [text(n.left), text(n.right)].filter(s => s !== null);
    return parts.length ? parts.join(' ') : null;
  }
  return null;
};
/* a ? b : c offers several texts for one place; they have to match up in number */
const texts = n => (n?.type === 'ConditionalExpression' ? [...texts(n.consequent), ...texts(n.alternate)] : [text(n)]);
const plain = s => s.replace(/<[^>]*>/g, ' ');

function* pairs() {
  for (const f of sources) {
    const found = [];
    walk(tree(f), n => {
      if (n.type === 'CallExpression' && n.callee.name in PAIRS) {
        const i = PAIRS[n.callee.name],
          zh = texts(n.arguments[i]),
          en = texts(n.arguments[i + 1]);
        zh.forEach((z, k) => found.push([lineOf(f, n), n.callee.name, z, zh.length === en.length ? en[k] : null]));
      }
      if (n.type === 'ObjectExpression') {
        const at = k => n.properties.find(p => p.key?.name === k)?.value;
        if (at('zh') && at('en')) found.push([lineOf(f, n), '{zh, en}', text(at('zh')), text(at('en'))]);
      }
      if (n.type === 'CallExpression' && n.callee.name === 'choose' && n.arguments[0]?.type === 'ArrayExpression')
        for (const c of n.arguments[0].elements)
          if (c?.type === 'ArrayExpression') found.push([lineOf(f, c), 'choice', ...c.elements.map(text)]);
    });
    yield* found;
  }
}

describe('the words', () => {
  const all = [...pairs()].filter(([, , zh, en]) => zh && en && !SAYS_NOTHING.test(zh));

  test('the script is found where it is expected', () => assert.ok(all.length > 250, all.length + ' lines read'));

  test('Chinese comes first and English second, and neither is missing', () => {
    const bad = all.filter(([, , zh, en]) => !HAN.test(plain(zh)) || HAN.test(plain(en)) || SAYS_NOTHING.test(en));
    assert.deepEqual(
      bad.map(([at, kind, zh, en]) => `${at} ${kind}: ${zh} | ${en}`),
      []
    );
  });

  test('no line is an unfinished note to the author', () => {
    const bad = all.filter(([, , zh, en]) => /TODO|FIXME|XXX|待定|占位|lorem/i.test(zh + en));
    assert.deepEqual(bad, []);
  });
});
