/* One tune, told five times. The story owns it, and it grows with the story:

     still   eleven fifty-nine. Four scraps of the tune, none of which finds its way home
     box     a memory: the whole tune for the first time, one comb of steel, and the spring runs down before the end
     hope    walking with Glim. The harp takes the tune's hand; each memory won back brings one more part in
     grand   the lights come on. Everybody, then the horns with the violins flying over them, then a tone higher with the
             choir, and a bass that walks down eight steps under all of it
     desk    the last gift. The music box again, alone, but wound up and steady; then what was learnt on the way joins it,
             quietly; and it ends, which it has not done before

   Bars are 3/4. The first sixteen notes are the ones the player winds, rings and flies through. */
import { NOTE, bass, figure, later, lift, mel, pad, piece, sleighbells, transpose } from './arrange.js';

export const TUNE = `E5:1 G5:1 A5:1 G5:2 E5:1 D5:1 E5:1 G5:1 D5:3 C5:1 E5:1 G5:1 A5:2 G5:1 E5:1 D5:1 C5:1 D5:3
  E5:1 G5:1 C6:1 B5:2 A5:1 G5:1 A5:1 E5:1 G5:3 F5:1 A5:1 C6:1 G5:2 E5:1 D5:1 E5:.5 D5:.5 B4:1 C5:3`;
const PLAIN = 'C Em G G Am F C G C Em Am C F C G7 C'.split(' '),
  /* the same harmony over a bass that walks: C B G G A F E G, then C B A G F E down to the last cadence */
  WALK = 'C Em/B G G Am F C/E G C Em/B Am C/G F C/E G7 C'.split(' '),
  /* the horn's own tune: long where the melody moves, moving where it rests */
  HORN = `C4:3 B3:2 G3:1 B3:3 B3:1 C4:1 D4:1 E4:3 C4:2 A3:1 G3:3 G3:1 A3:1 B3:1
  C4:3 E4:3 C4:3 E4:1 D4:1 C4:1 A3:3 C4:2 G3:1 F4:3 E4:3`,
  /* violins, above everything */
  FLY = `G5:3 B5:3 B5:2 A5:1 B5:1 C6:1 D6:1 E6:3 C6:2 D6:1 C6:3 B5:2 D6:1
  E6:3 G6:2 D6:1 C6:2 E6:1 E6:3 F6:3 E6:3 D6:3 C6:3`;
const L = 48; // beats in one telling

/* ---------- still ---------- */
const STILL = piece(
  [
    [
      [0, 'E5'],
      [2.2, 'G5'],
      [3.3, 'A5'],
      [4.4, 'G5'],
      [9, 'D5'],
      [11.2, 'E5'],
      [12.3, 'G5'],
      [13.4, 'D5'],
      [18.5, 'C5'],
      [20.7, 'E5'],
      [21.8, 'G5'],
      [22.9, 'A5'],
      [27.5, 'E5'],
      [28.6, 'D5'],
      [29.7, 'C5'],
      [30.8, 'D5']
    ].flatMap(([t, n], i) => [
      { t, k: 'cel', f: NOTE(n), v: 0.36 - (i % 4) * 0.03 },
      { t: t + 0.04, k: 'glass', f: NOTE(n) * 2, v: 0.09 }
    ]),
    [
      [0, 'A2', ['A3', 'E4', 'B4']],
      [9, 'G2', ['G3', 'D4', 'A4']],
      [18.5, 'F2', ['F3', 'C4', 'G4']],
      [27.5, 'G2', ['G3', 'C4', 'D4']]
    ].flatMap(([t, b, up]) => [
      { t, k: 'harp', f: NOTE(b), v: 0.36 },
      ...up.map((n, i) => ({ t: t + i * 0.5, k: 'slow', f: NOTE(n), d: 7.6 - i * 0.6, v: 0.085 }))
    ])
  ],
  { spb: 1, bar: 1.1, len: 38, trim: 2 }
);

/* ---------- box: seconds, not beats, because the spring is running down ---------- */
const BOX = (() => {
  const q = 0.66,
    ev = [
      ...mel(TUNE, { k: 'box', v: 0.44, bpb: 3 }).ev,
      ...figure('box', PLAIN, 3, { k: 'box', v: 0.085, lo: 57, hi: 69 })
    ],
    /* steady for eleven bars, then slower and slower: the last bar takes nearly twice as long as the first */
    when = b => (b < 33 ? b * q : 33 * q + (b - 33) * q * (1 + 0.026 * (b - 33)));
  return piece([ev.map(e => ({ ...e, t: when(e.t), v: e.v * (e.t < 33 ? 1 : 1 - (e.t - 33) * 0.014), d: 1 }))], {
    spb: 1,
    bar: q * 3,
    len: when(L) + 3,
    trim: 2
  });
})();

/* ---------- hope: parts marked lv wait until that many memories are back ---------- */
const HOPE = piece(
  [
    mel(TUNE, { k: 'cel', v: 0.36, bpb: 3 }).ev,
    bass(PLAIN, 3, { v: 0.34 }),
    figure('lull', PLAIN, 3, { v: 0.13 }),
    pad(PLAIN, 3, { k: 'slow', v: 0.085, lo: 52, hi: 69, lv: 2 }),
    later(
      [
        mel(TUNE, { k: 'cel', v: 0.33, bpb: 3 }).ev,
        mel(TUNE, { k: 'str', v: 0.17, up: -12, bpb: 3, lv: 2 }).ev,
        mel(HORN, { k: 'horn', v: 0.13, bpb: 3, lv: 3 }).ev,
        bass(WALK, 3, { v: 0.34 }),
        bass(WALK, 3, { k: 'str', v: 0.1, lv: 3 }),
        figure('roll', PLAIN, 3, { v: 0.12 }),
        pad(PLAIN, 3, { k: 'oo', v: 0.13, lo: 57, hi: 72, lv: 4 }),
        mel(FLY, { k: 'glass', v: 0.07, bpb: 3, lv: 5 }).ev
      ].flat(),
      L
    )
  ],
  { spb: 0.62, bar: 3, len: L * 2, trim: 1.4 }
);

/* ---------- grand ---------- */
const roll = (t0, beats, f, a, b) =>
  Array.from({ length: beats * 4 }, (_, i) => ({
    t: t0 + i / 4,
    k: 'timp',
    f: NOTE(f),
    v: a + ((b - a) * i) / (beats * 4)
  }));
const sweep = (t0, notes, step, v) =>
  notes.split(' ').map((n, i) => ({ t: t0 + i * step, k: 'harp', f: NOTE(n), v: v * (0.7 + i * 0.025) }));
const GRAND = (() => {
  const D = transpose(WALK, 2),
    a = 6,
    b = a + L,
    c = b + L + 3;
  return piece(
    [
      /* two bars that lead in, and lead round again */
      pad(['G7', 'G7'], 3, { v: 0.1, lo: 55, hi: 72 }),
      roll(1, 5, 'G2', 0.05, 0.2),
      sweep(3, 'G3 B3 D4 F4 G4 B4 D5 F5 G5 B5 D6 F6', 0.24, 0.24),

      later(
        [
          mel(TUNE, { k: 'cel', v: 0.34, bpb: 3 }).ev,
          mel(TUNE, { k: 'str', v: 0.16, bpb: 3, legato: 1.03 }).ev,
          bass(PLAIN, 3, { v: 0.4 }),
          bass(PLAIN, 3, { k: 'str', v: 0.13, d: 2 }),
          figure('waltz', PLAIN, 3, { v: 0.13 }),
          pad(PLAIN, 3, { v: 0.08, lo: 52, hi: 69 }),
          pad(PLAIN, 3, { k: 'horn', n: 2, v: 0.055, lo: 52, hi: 65 }),
          sleighbells(16, 3, { v: 0.11, off: false }),
          { t: 0, k: 'timp', f: NOTE('C3'), v: 0.3 }
        ].flat(),
        a
      ),
      later(
        [
          mel(TUNE, { k: 'horn', v: 0.31, up: -12, bpb: 3, legato: 1.02 }).ev,
          mel(FLY, { k: 'str', v: 0.17, bpb: 3, legato: 1.05 }).ev,
          mel(TUNE, { k: 'glass', v: 0.16, up: 12, bpb: 3 }).ev,
          bass(WALK, 3, { v: 0.4 }),
          bass(WALK, 3, { k: 'str', v: 0.14 }),
          figure('roll', PLAIN, 3, { v: 0.14 }),
          pad(PLAIN, 3, { k: 'oo', v: 0.12, lo: 55, hi: 72 }),
          sleighbells(16, 3, { v: 0.09, off: false }),
          /* the door to the higher key */
          { t: 48, k: 'timp', f: NOTE('A2'), v: 0.22 },
          pad(['A7'], 3, { v: 0.14, lo: 57, hi: 74, t0: 48 }),
          sweep(48.5, 'A3 C#4 E4 G4 A4 C#5 E5 G5 A5 C#6', 0.24, 0.24)
        ].flat(),
        b
      ),
      later(
        [
          lift(mel(TUNE, { k: 'cel', v: 0.4, up: 12, bpb: 3 }).ev, 2),
          lift(mel(TUNE, { k: 'str', v: 0.27, bpb: 3, legato: 1.03 }).ev, 2),
          lift(mel(TUNE, { k: 'ah', v: 0.21, bpb: 3, legato: 1.03 }).ev, 2),
          lift(mel(HORN, { k: 'horn', v: 0.24, bpb: 3, legato: 1.02 }).ev, 2),
          lift(mel(FLY, { k: 'str', v: 0.11, bpb: 3, legato: 1.05 }).ev, 2),
          bass(D, 3, { v: 0.42 }),
          bass(D, 3, { k: 'str', v: 0.17 }),
          figure('roll', D, 3, { v: 0.15 }),
          pad(D, 3, { k: 'ah', v: 0.11, lo: 50, hi: 67, n: 4 }),
          sleighbells(16, 3, { v: 0.12, off: false }),
          [0, 12, 24, 36].map(t => ({ t, k: 'timp', f: NOTE(t === 12 ? 'A2' : 'D3'), v: 0.32 })),
          roll(42, 3, 'A2', 0.08, 0.2),
          { t: 45, k: 'timp', f: NOTE('D3'), v: 0.36 },
          { t: 45, k: 'bell', f: NOTE('D6'), v: 0.16 }
        ].flat(),
        c
      )
    ],
    { spb: 0.4, bar: 3, len: c + L, trim: 0.6 }
  );
})();

/* ---------- desk ---------- */
const DESK = piece(
  [
    mel(TUNE, { k: 'box', v: 0.42, bpb: 3 }).ev,
    figure('box', PLAIN, 3, { k: 'box', v: 0.09, lo: 57, hi: 69 }),
    later(
      [
        mel(TUNE, { k: 'box', v: 0.38, bpb: 3 }).ev,
        bass(WALK, 3, { v: 0.28 }),
        bass(WALK, 3, { k: 'slow', v: 0.09 }),
        figure('lull', PLAIN, 3, { v: 0.09 }),
        pad(PLAIN, 3, { k: 'slow', v: 0.1, lo: 53, hi: 69 })
      ].flat(),
      L
    ),
    later(
      [
        mel(TUNE, { k: 'str', v: 0.24, up: -12, bpb: 3, legato: 1.04 }).ev,
        mel(TUNE, { k: 'box', v: 0.27, up: 12, bpb: 3 }).ev,
        mel(HORN, { k: 'horn', v: 0.14, bpb: 3, legato: 1.02 }).ev,
        bass(WALK, 3, { v: 0.32 }),
        bass(WALK, 3, { k: 'str', v: 0.13 }),
        figure('roll', PLAIN, 3, { v: 0.12 }),
        pad(PLAIN, 3, { k: 'oo', v: 0.17, lo: 57, hi: 72 })
      ].flat(),
      L * 2
    ),
    /* home: F over C, then C, and the box says the first four notes once more, unhurried */
    later(
      [
        bass(['C', 'C'], 6, { v: 0.26 }),
        pad(['F', 'C'], 6, { k: 'slow', v: 0.1, lo: 53, hi: 69 }),
        pad(['F', 'C'], 6, { k: 'oo', v: 0.11, lo: 57, hi: 72 }),
        mel('R:1 C6:1 A5:1 F5:3 R:1 E5:1.2 G5:1.4 A5:1.7 G5:4', { k: 'box', v: 0.32 }).ev
      ].flat(),
      L * 3
    )
  ],
  { spb: 0.66, bar: 3, len: L * 3 + 24, trim: 1.4 }
);

export const STORY_TUNES = { still: STILL, memory: BOX, hope: HOPE, grand: GRAND, desk: DESK };
