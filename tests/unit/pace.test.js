import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Pace } from '../../src/engine/pace.js';

/* A computer that needs `cost[level]` seconds of work for a picture and shows it on the next tick of its screen. */
function play(pace, cost, seconds, { hz = 60, jitter = 0, hiccup = 0 } = {}) {
  const tick = 1 / hz,
    seen = [];
  let seed = 9,
    changes = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0, i = 0; t < seconds; i++) {
    let work = cost[pace.level] * (1 + (rnd() - 0.5) * jitter);
    if (hiccup && i % hiccup === 0) work += 0.05;
    const frame = Math.max(1, Math.ceil(work / tick - 0.001)) * tick;
    t += frame;
    if (pace.frame(frame)) changes++;
    seen.push({ t, level: pace.level });
  }
  return { changes, level: pace.level, seen };
}

describe('adaptive quality', () => {
  test('a fast computer is left at the finest picture', () => {
    const r = play(new Pace(), [0.006, 0.005, 0.004, 0.003, 0.002], 300);
    assert.deepEqual([r.level, r.changes], [0, 0]);
  });

  test('a slow one reaches a fluent level within seconds', () => {
    const pace = new Pace(),
      cost = [0.045, 0.035, 0.026, 0.014, 0.011];
    const early = play(pace, cost, 6);
    assert.equal(early.level, 3);
  });

  test('when even the cheapest picture is slow, it stays there', () => {
    const r = play(new Pace(), [0.09, 0.08, 0.07, 0.06, 0.055], 120);
    assert.equal(r.level, 4);
    assert.ok(r.changes <= 4);
  });

  test('a computer between two levels does not swing between them', () => {
    // level 1 is fluent, level 0 just misses every second frame
    const r = play(new Pace(), [0.019, 0.013, 0.01, 0.008, 0.006], 1200);
    assert.ok(r.changes <= 9, r.changes + ' changes in twenty minutes');
    const rough = r.seen.filter(s => s.level === 0).length / r.seen.length;
    assert.ok(rough < 0.03, 'rough for ' + (rough * 100).toFixed(1) + ' % of the time');
  });

  test('a passing burden is forgotten: the fine picture returns', () => {
    const pace = new Pace();
    play(pace, [0.03, 0.022, 0.014, 0.01, 0.008], 30);
    assert.ok(pace.level > 0);
    assert.equal(play(pace, [0.008, 0.007, 0.006, 0.005, 0.004], 120).level, 0);
  });

  test('single late frames and an absent player change nothing', () => {
    const pace = new Pace();
    const r = play(pace, [0.012, 0.01, 0.009, 0.008, 0.007], 120, { hiccup: 70, jitter: 0.2 });
    assert.equal(r.changes, 0);
    for (let i = 0; i < 9; i++) assert.equal(pace.frame(3), false);
  });

  test('a 30 Hz or 144 Hz screen is judged by its own rhythm', () => {
    assert.equal(play(new Pace(), [0.012, 0.01, 0.009, 0.008, 0.007], 200, { hz: 144 }).level, 0);
    const slow = play(new Pace(), [0.012, 0.01, 0.009, 0.008, 0.007], 400, { hz: 30 });
    assert.ok(slow.changes <= 5, slow.changes + ' changes');
  });
});
