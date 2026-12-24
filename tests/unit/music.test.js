/* node --test tests/unit — the written music, checked as arithmetic: nothing outside its loop, its instrument or its key */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOTE, mel, midi, voice } from '../../src/audio/arrange.js';
import { CAROLS } from '../../src/audio/carols.js';
import { STORY_TUNES, TUNE } from '../../src/audio/story-tunes.js';

const RANGE = {
  cel: [48, 102],
  box: [44, 96],
  glass: [60, 108],
  bell: [56, 100],
  harp: [33, 95],
  timp: [36, 50],
  str: [33, 94],
  slow: [33, 91],
  horn: [40, 82],
  ah: [38, 90],
  oo: [38, 90]
};
const toMidi = f => 69 + 12 * Math.log2(f / 440);

for (const [id, p] of Object.entries({ ...CAROLS, ...STORY_TUNES })) {
  test(`${id}: every note lies inside the loop, in order, and inside its instrument`, () => {
    /* a piece that begins with an upbeat shares its last beat with it */
    let last = -1;
    for (const e of p.ev) {
      assert.ok(e.t >= last && e.t < p.len + (p.bar === 3 ? 1 : 0), `${e.k} at ${e.t} of ${p.len}`);
      assert.ok(e.v > 0 && e.v < 0.7, `${e.k} at ${e.t}: strength ${e.v}`);
      last = e.t;
      if (e.k === 'jing') continue;
      const [lo, hi] = RANGE[e.k],
        m = toMidi(e.f);
      assert.ok(m > lo - 0.1 && m < hi + 0.1, `${e.k} at ${e.t}: note ${m.toFixed(1)}`);
      assert.ok(Math.abs(m - Math.round(m)) < 0.001, `${e.k} at ${e.t} is off the keyboard: ${m}`);
    }
  });
}
test('the story tune is sixteen bars of three, and opens with the notes the player winds and rings', () => {
  const { ev, len } = mel(TUNE);
  assert.equal(len, 48);
  assert.deepEqual(
    ev.slice(0, 9).map(e => Math.round(toMidi(e.f))),
    ['E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'D5'].map(midi)
  );
});
test('the tune is whole in every telling but the first', () => {
  const steps = mel(TUNE)
    .ev.map((e, i, a) => (i ? Math.round(toMidi(e.f) - toMidi(a[i - 1].f)) : 0))
    .join();
  for (const [id, k] of [
    ['memory', 'box'],
    ['hope', 'cel'],
    ['grand', 'cel'],
    ['desk', 'box']
  ]) {
    const own = STORY_TUNES[id].ev.filter(e => e.k === k).map(e => e.f),
      line = mel(TUNE).ev.map(e => e.f);
    let i = 0;
    for (const f of own) if (i < line.length && Math.abs(f - line[i]) < 0.01) i++;
    assert.equal(i, line.length, `${id}: only ${i} notes of the tune`);
  }
  assert.ok(steps.length > 0);
  assert.ok(STORY_TUNES.still.ev.filter(e => e.k === 'cel').length < mel(TUNE).ev.length / 2);
});
test('chords move by the smallest steps and stay where they were told', () => {
  const v = voice(['C', 'Am', 'F', 'G7', 'C'], 55, 72);
  for (const [i, c] of v.entries()) {
    assert.ok(c.every(m => m >= 55 && m <= 72));
    if (i) assert.ok(c.reduce((s, m, k) => s + Math.abs(m - v[i - 1][k]), 0) <= 8, `bar ${i} leaps`);
  }
  assert.equal(Math.round(NOTE('A4')), 440);
});
