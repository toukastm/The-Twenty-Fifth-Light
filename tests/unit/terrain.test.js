/* The valley is one function of (x, z). These are the promises the rest of the town builds on. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { GROUND_Y, RANGE, WALK, alps, landHeight, outside, way, woods } from '../../src/world/terrain/heights.js';

const ring = (R, n = 360) =>
  Array.from({ length: n }, (_, i) => [
    Math.sin((i / n) * Math.PI * 2) * R,
    -Math.cos((i / n) * Math.PI * 2) * R,
    (i / n) * 360
  ]);

describe('the valley', () => {
  test('is level wherever people can walk', () => {
    for (let x = WALK.x0; x <= WALK.x1; x += 16)
      for (let z = WALK.z0; z <= WALK.z1; z += 16) assert.equal(landHeight(x, z), GROUND_Y);
  });
  test('rises from the fence without a step', () => {
    for (const [x, z] of ring(260)) {
      const q = outside(x, z);
      if (q > 0) assert.ok(landHeight(x, z) < 60, `a cliff at ${x.toFixed()}, ${z.toFixed()}`);
    }
    for (let z = WALK.z0; z < WALK.z1; z += 3) {
      const step = Math.abs(landHeight(WALK.x1 + 1, z) - GROUND_Y);
      assert.ok(step < 0.05, `a step of ${step.toFixed(2)} m at the fence, z = ${z}`);
    }
  });
  test('has mountains all the way round, and a gap behind the minster for its spires', () => {
    const skyline = ring(1, 72).map(([x, z, az]) => {
      let up = 0;
      for (let R = RANGE.inner; R < RANGE.outer; R += 12) up = Math.max(up, alps(x * R, z * R) / R);
      return { az, up };
    });
    for (const { az, up } of skyline) assert.ok(up > 0.05, `no mountain towards ${az}°`);
    const towards = a => Math.max(...skyline.filter(s => Math.abs(s.az - a) <= 5).map(s => s.up));
    assert.ok(towards(20) > 1.5 * towards(0), 'the great peak should stand well above the saddle');
  });
  test('keeps the forest off the walkways and out of the two ways that lead away', () => {
    for (let x = WALK.x0; x <= WALK.x1; x += 8)
      for (let z = WALK.z0; z <= WALK.z1; z += 8) assert.equal(woods(x, z), 0);
    for (let q = 4; q < 40; q += 4) {
      assert.equal(way(9 * Math.sin(q * 0.024), WALK.z1 + q, 6, 9), 1);
      assert.equal(woods(9 * Math.sin(q * 0.024), WALK.z1 + q), 0);
    }
  });
});
