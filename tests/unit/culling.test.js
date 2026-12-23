import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { installPage, load } from './helpers/load.js';

describe('distance culling', () => {
  let K;
  beforeEach(async () => {
    installPage();
    K = await load('tests/unit/culling-entry.js', {
      stubs: {
        'tests/unit/culling-entry.js':
          "export * from '/src/core/culling.js'; export { Batch, G } from '/src/core/kit.js'; export { Group } from 'three';"
      }
    });
  });
  const thing = () => ({ visible: true });

  test('an object is hidden once its edge is farther than its limit, and comes back', () => {
    const o = thing();
    K.CULL.add(o, 0, 0, 5, 50);
    K.CULL.update(40, 0, 1);
    assert.equal(o.visible, true);
    K.CULL.update(80, 0, 1);
    assert.equal(o.visible, false);
    K.CULL.update(30, 0, 1);
    assert.equal(o.visible, true);
  });

  test('a camera trembling on the limit does not make things blink', () => {
    const o = thing();
    K.CULL.add(o, 0, 0, 5, 50);
    let changes = 0,
      was = o.visible;
    for (let i = 0; i < 60; i++) {
      K.CULL.update(55 + (i % 2 ? 0.6 : -0.6), 0, 1);
      if (o.visible !== was) changes++;
      was = o.visible;
    }
    assert.ok(changes <= 1, changes + ' changes');
  });

  test('a held object stays hidden however close, a removed one is left alone', () => {
    const held = thing(),
      gone = thing();
    K.CULL.add(held, 0, 0, 1, 50).hold = true;
    const it = K.CULL.add(gone, 0, 0, 1, 50);
    K.CULL.remove(it);
    K.CULL.remove(it);
    K.CULL.update(0, 0, 1, true);
    assert.equal(held.visible, false);
    K.CULL.update(500, 0, 1, true);
    assert.equal(gone.visible, true);
  });

  test('small steps are looked at a few times a second, a jump at once', () => {
    const o = thing();
    K.CULL.add(o, 0, 0, 1, 50);
    K.CULL.update(0, 0, 1);
    K.CULL.update(300, 0, 0.001);
    assert.equal(o.visible, false, 'a jump may not leave the old picture standing');
    K.CULL.update(302, 0, 0.001);
    K.CULL.items[0].x = 300;
    K.CULL.update(303, 0, 0.001);
    assert.equal(o.visible, false, 'nothing is recomputed yet');
    K.CULL.update(303, 0, 0.3);
    assert.equal(o.visible, true);
  });

  test('cutting a batch into chunks loses and invents nothing', () => {
    const b = new K.Batch();
    for (let i = 0; i < 40; i++) b.add(K.G.box, (i * 13) % 97, 0, (i * 29) % 83, 1, 1, 1, 0xffffff);
    const parent = new K.Group(),
      parts = K.chunkedMesh(b, undefined, 25, 0, parent);
    assert.ok(parts.length > 4);
    assert.equal(parent.children.length, parts.length);
    const total = parts.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
    assert.equal(total, b.p.length / 3);
    for (const m of parts) assert.ok(m.geometry.boundingSphere.radius < 25, 'a chunk is no bigger than its square');
  });
});
