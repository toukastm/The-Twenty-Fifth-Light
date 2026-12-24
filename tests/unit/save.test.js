import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { installPage, load } from './helpers/load.js';

const WISHES = ['peace', 'warmth', 'courage', 'home'].map(id => ({ id }));
const stubs = {
  'src/engine/lod.js': '',
  'src/characters/townsfolk.js': 'export const NPCS = Array.from({ length: 200 }, () => ({}));',
  'src/ui/hud.js': 'export const toast = (...a) => (globalThis.toasts ||= []).push(a);',
  // the module under test, with the recipient and the pieces a test has to set
  'tests/unit/save-entry.js': `
    export * from '/src/story/save.js';
    export { STORY } from '/src/story/clock.js';
    export { live } from '/src/core/live.js';
    export { RECIPIENT } from '/src/config/card.js';
    import { provide } from '/src/core/late.js';
    provide({ WISHES: ${JSON.stringify(WISHES)}, NOTES: Array(24).fill(0) });`
};
const OLD = 'christmastown.story.1';

describe('the save', () => {
  let storage, S, KEY;
  const reload = async () => (S = await load('tests/unit/save-entry.js', { stubs }));
  const stored = () => JSON.parse(storage.getItem(KEY));
  const put = o => storage.setItem(KEY, JSON.stringify({ v: 2, card: 'twenty-fifth-light', who: S.RECIPIENT, ...o }));

  beforeEach(async () => {
    storage = installPage();
    await reload();
    S.STORY.on = true;
    S.STORY.done.woke = true;
    S.save();
    KEY = [...storage.map.keys()].find(k => k.startsWith('christmastown.story.2:'));
    S.dropSave();
  });

  test('a first visit has nothing to continue', () => assert.equal(S.loadSave(), null));

  test('what is saved is what comes back', () => {
    Object.assign(S.STORY, { stars: [3, 1], bless: ['home', 'peace'], own: '雪落下来 ❄️', met: [0, 199], beard: true });
    S.STORY.laughed.add(12);
    assert.equal(S.save('packing'), true);
    const s = S.loadSave();
    assert.deepEqual(
      [s.cp, s.stars, s.bless, s.own, s.met, s.beard, s.laughed, s.done],
      ['packing', [3, 1], ['home', 'peace'], '雪落下来 ❄️', [0, 199], true, [12], { woke: true }]
    );
  });

  test('nothing is written before the story has begun', () => {
    S.STORY.on = false;
    assert.equal(S.save('packing'), false);
    assert.equal(storage.getItem(KEY), null);
  });

  test('damaged fields are repaired one by one, not thrown away together', () => {
    put({
      cp: 'nowhere',
      done: { woke: true },
      stars: [0, 0, 23, 24, -1, 1.5, '2', null],
      bless: ['home', 'home', 'riches', 'peace', 'warmth', 'courage'],
      own: 'a'.repeat(500),
      coat: 'invisible',
      fly: 'high',
      letter: 7,
      met: 'everyone',
      laughed: [199, 200]
    });
    const s = S.loadSave();
    assert.equal(s.cp, '');
    assert.deepEqual(s.stars, [0, 23]);
    assert.deepEqual(s.bless, ['home', 'peace', 'warmth']);
    assert.equal(s.own.length, 60);
    assert.equal(s.coat, '');
    assert.equal(s.fly, null);
    assert.equal(s.letter, null);
    assert.deepEqual(s.met, []);
    assert.deepEqual(s.laughed, [199]);
  });

  test('a line of one’s own is cut between characters, never through one', () => {
    const family = '👨‍👩‍👧‍👦';
    put({ done: { woke: true }, own: family.repeat(80) });
    assert.equal(S.loadSave().own, family.repeat(60));
  });

  test('broken JSON, an empty journey or another recipient’s save all mean a fresh start', () => {
    storage.setItem(KEY, '{"v":2,');
    assert.equal(S.loadSave(), null);
    put({ done: {} });
    assert.equal(S.loadSave(), null);
    put({ done: { woke: true }, who: 'somebody else' });
    assert.equal(S.loadSave(), null);
    put({ done: { woke: true }, card: 'another card' });
    assert.equal(S.loadSave(), null);
  });

  const first = o => storage.setItem(OLD, JSON.stringify({ v: 1, who: S.RECIPIENT, ...o }));
  for (const [name, old, cp] of [
    ['before the tree', { done: { hear: true, star: true } }, ''],
    ['in the red coat with an empty sack', { done: { star: true, santa: true }, bless: ['home'] }, 'packing'],
    ['with the sack packed', { done: { santa: true }, bless: ['home', 'peace', 'warmth'] }, 'packed'],
    ['with the letter unread', { done: { santa: true, world: true } }, 'reading'],
    ['after the end', { done: { santa: true, world: true }, free: true }, 'home']
  ])
    test('a first-edition save is carried over: ' + name, () => {
      first(old);
      const s = S.loadSave();
      assert.equal(s.cp, cp);
      if (!old.done.santa) assert.equal('star' in s.done, false, 'a star without a coat is played again');
      assert.equal(storage.getItem(OLD), null, 'moved, not copied');
      assert.equal(stored().v, 2);
      assert.deepEqual(S.loadSave(), s, 'reading it again gives the same');
    });

  test('a first-edition save of someone else is left where it is', () => {
    first({ who: 'somebody else', done: { hear: true } });
    assert.equal(S.loadSave(), null);
    assert.notEqual(storage.getItem(OLD), null);
    S.dropSave();
    assert.notEqual(storage.getItem(OLD), null);
  });

  test('starting over removes both editions of one’s own save', () => {
    S.save();
    first({ done: { hear: true } });
    S.dropSave();
    assert.equal(S.loadSave(), null);
  });

  test('when nothing can be stored the player is told once, and only once playing', () => {
    globalThis.toasts = [];
    storage.broken = true;
    assert.equal(S.save(), false);
    assert.equal(globalThis.toasts.length, 0);
    S.live.started = true;
    S.save();
    S.save();
    assert.equal(globalThis.toasts.length, 1);
    assert.equal(S.SAVES.ok, false);
  });
});
