/* The main loop with every neighbour replaced by a counter: how often is what called for one picture? */
import assert from 'node:assert/strict';
import path from 'node:path';
import { beforeEach, describe, test } from 'node:test';
import { ROOT, installPage, load } from './helpers/load.js';
import { short, tree } from './helpers/source.js';

const LOOP = path.join(ROOT, 'src/engine/loop.js');
const vector = () => {
  const v = { set() {}, setScalar() {}, transformDirection() {}, distanceTo: () => 10, copy: () => v, clone: () => v };
  return v;
};

/* each import of loop.js becomes a module whose exports are the fakes below, or functions that count their calls */
const stubs = {};
for (const n of tree(LOOP).body) {
  if (n.type !== 'ImportDeclaration') continue;
  const file = short(path.resolve(path.dirname(LOOP), n.source.value));
  stubs[file] = n.specifiers
    .map(s => `export const ${s.imported.name} = globalThis.fake('${s.imported.name}');`)
    .join('\n');
}
let calls, fakes, rafs;

describe('the main loop', () => {
  let L;
  beforeEach(async () => {
    installPage();
    calls = {};
    rafs = 0;
    const element = { hidden: true, classList: { remove() {} } };
    fakes = {
      $: () => element,
      navMenu: element,
      damp: (a, b) => b,
      TCFG: { cull: { npc: 88 } },
      GLOW_MAT: { uniforms: { uT: {} } },
      KEYU: { uKeyD: { value: vector() } },
      STAR: { userData: {} },
      TREE_FX: { starGlow: { scale: vector(), material: {} } },
      A: { update() {}, uniforms: { uTree: {} } },
      Vec: function () {
        return vector();
      },
      warmL: { color: { setHex() {} }, position: vector() },
      GIFTS: [],
      ANIMALS: { update() {} },
      TICKS: [],
      CULL: { update() {} },
      P: {},
      player: { root: { position: vector(), quaternion: vector() }, update: (...a) => count('player.update', a) },
      BUS: { g: { position: vector() }, driver: { root: {}, update() {} } },
      MUS: { gift: -1 },
      TOUR: { lock: false },
      camera: { position: vector(), updateMatrixWorld() {} },
      clock: { t: 0, last: 0 },
      screenDirty: false,
      live: { started: true, frameN: 0, nearT: 0, giftFlash: 0 },
      spxShadow: () => [],
      late: {
        STORY: {},
        MOOD: { star: 1, tree: 1 },
        ALT: null,
        bookEl: element,
        bagEl: element,
        storyStep: dt => count('storyStep', [dt]),
        storyFrame: dt => !!fakes.late.ALT && (count('storyFrame', [dt]), true),
        storyCam: () => true,
        warmStep() {},
        storyRender: () => count('storyRender', [])
      }
    };
    const count = (name, args) => (calls[name] ||= []).push(args);
    globalThis.fake = name => fakes[name] ?? ((...a) => void count(name, a));
    globalThis.requestAnimationFrame = () => ++rafs;
    L = await load('src/engine/loop.js', { stubs });
  });
  const times = name => (calls[name] || []).length;
  const total = name => (calls[name] || []).reduce((s, [dt]) => s + dt, 0);

  test('an ordinary frame is one step and one picture', () => {
    L.frame(16.7);
    for (const f of ['storyStep', 'updateNPCs', 'cullTown', 'cutout', 'lightStep', 'storyRender'])
      assert.equal(times(f), 1, f);
    assert.ok(Math.abs(total('storyStep') - 0.0167) < 1e-9);
  });

  test('a late frame takes several short steps, but is lit, culled and drawn once', () => {
    L.frame(180);
    assert.equal(times('storyStep'), 4);
    assert.ok(calls.storyStep.every(([dt]) => dt <= 0.05));
    assert.ok(Math.abs(total('storyStep') - 0.18) < 1e-9);
    for (const f of ['cullTown', 'cutout', 'lightStep', 'updateSnow', 'updateShadows', 'storyRender'])
      assert.equal(times(f), 1, f);
    assert.ok(Math.abs(total('updateSnow') - 0.18) < 1e-9, 'the snow keeps up with the clock');
  });

  test('after a long hiccup the game loses time instead of leaping', () => {
    L.frame(5000);
    assert.ok(total('storyStep') <= 0.24 + 1e-9);
  });

  test('a hidden page neither plays nor draws, and does not catch up afterwards', () => {
    document.hidden = true;
    L.frame(60000);
    assert.equal(times('storyStep') + times('storyRender'), 0);
    document.hidden = false;
    L.frame(60016);
    assert.ok(Math.abs(total('storyStep') - 0.016) < 1e-9);
    assert.equal(rafs, 2, 'every frame asks for exactly one more');
  });

  test('while a scene of its own is on, the town stands still and is not dressed', () => {
    fakes.late.ALT = {};
    L.frame(100);
    assert.equal(times('updateNPCs') + times('cullTown'), 0);
    assert.equal(times('storyFrame'), 2);
    assert.equal(times('storyRender'), 1);
  });

  test('a scene that opens in the middle of a step takes over at once', () => {
    fakes.late.storyStep = () => (fakes.late.ALT = {});
    L.frame(16);
    assert.equal(times('updateNPCs') + times('cullTown'), 0);
    assert.equal(times('storyRender'), 1);
  });
});
