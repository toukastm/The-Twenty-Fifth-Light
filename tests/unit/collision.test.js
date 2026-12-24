import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { installPage, load } from './helpers/load.js';

describe('collision', () => {
  let C;
  before(async () => {
    installPage();
    C = await load('src/core/collision.js');
    C.colCircle(0, 0, 2, 'tree');
    C.colBox(20, -3, 10, 3, 'wall');
  });
  const pushed = (x, z, r = 0.36) => {
    const p = { x, z };
    C.resolve(p, r);
    return p;
  };

  test('a walker is pushed to the rim of a circle, along the line from its centre', () => {
    const p = pushed(1, 0);
    assert.ok(Math.abs(p.x - 2.36) < 1e-9 && p.z === 0, JSON.stringify(p));
  });
  test('open ground leaves the walker alone', () => assert.deepEqual(pushed(5, 5), { x: 5, z: 5 }));
  test('a walker beside a box is held one radius away', () => {
    assert.ok(Math.abs(pushed(9.8, 0).x - 9.64) < 1e-9);
    assert.ok(Math.abs(pushed(15, 3.1).z - 3.36) < 1e-9);
  });
  test('a walker caught inside a box leaves through the nearest side', () => {
    assert.ok(Math.abs(pushed(15, 2.8).z - 3.36) < 1e-9);
    assert.ok(Math.abs(pushed(10.2, 0).x - 9.64) < 1e-9);
  });
  test('a box given corner-first in any order is the same box', () => {
    assert.equal(C.blocked(19.9, 0, 0.1), true);
    assert.equal(C.blocked(20.5, 0, 0.1), false);
  });
  test('nobody walks off the map', () => {
    const p = pushed(1e4, -1e4),
      b = C.BND;
    assert.deepEqual(p, { x: b.x1, z: b.z0 });
  });
  test('a crowd of steps never ends inside anything', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4000; i++) {
      const p = pushed(rnd() * 30 - 5, rnd() * 12 - 6);
      assert.equal(C.blocked(p.x, p.z, 0.355), false, 'stuck at ' + JSON.stringify(p));
    }
  });
  test('a removed collider is gone from every cell it covered', () => {
    const c = C.colBox(40, 40, 60, 60, 'crate');
    assert.equal(C.blocked(41, 41, 0.2), true);
    assert.equal(C.blocked(59, 59, 0.2), true);
    C.removeCol(c);
    for (const [x, z] of [
      [41, 41],
      [50, 50],
      [59, 59]
    ])
      assert.equal(C.blocked(x, z, 0.2), false);
    C.removeCol(null);
  });
});
