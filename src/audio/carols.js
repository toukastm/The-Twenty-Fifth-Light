/* The town's own music: four old carols (all in the public domain), a medley of them on a music box, and the bells of a
   snowy night. The tunes and their roles are the first edition's; the orchestra is new. */
import { NOTE, bass, figure, later, mel, pad, piece, sleighbells } from './arrange.js';

/* ---------- Jingle Bells: once on the celesta, once with everybody ---------- */
const JB = `E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
  E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1 F5:1 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4`,
  JB_CH = 'C C C C F C D7 G7 C C C C F C G7 C'.split(' '),
  /* the horns answer where the tune rests */
  JB_HORN = `R:2 G4:1 E4:1 R:2 G4:1 E4:1 C4:4 G3:2 C4:2 A3:4 G3:2 C4:2 F#4:4 F4:2 D4:2
  C4:2 G4:1 E4:1 R:2 G4:1 E4:1 C4:4 E4:2 Bb3:2 A3:4 C4:4 B3:2 D4:2 E4:4`;
const JINGLE = piece(
  [
    mel(JB, { k: 'cel', v: 0.42, bpb: 4 }).ev,
    bass(JB_CH, 4, { v: 0.4 }),
    figure('march', JB_CH, 4, { v: 0.12 }),
    sleighbells(32, 4, { v: 0.15 }),
    pad(JB_CH, 4, { v: 0.07, lo: 55, hi: 72, t0: 0 }),
    later(
      [
        mel(JB, { k: 'cel', v: 0.36, up: 12, bpb: 4 }).ev,
        mel(JB, { k: 'str', v: 0.2, bpb: 4, legato: 0.86 }).ev,
        mel(JB_HORN, { k: 'horn', v: 0.13, bpb: 4 }).ev,
        bass(JB_CH, 4, { v: 0.4 }),
        bass(JB_CH, 4, { k: 'str', v: 0.16, lo: 36, d: 1.8 }),
        figure('march', JB_CH, 4, { v: 0.12 }),
        pad(JB_CH, 4, { v: 0.09 }),
        [
          { t: 0, k: 'timp', f: NOTE('C3'), v: 0.3 },
          { t: 60, k: 'timp', f: NOTE('G2'), v: 0.26 },
          { t: 62, k: 'timp', f: NOTE('C3'), v: 0.3 }
        ]
      ].flat(),
      64
    )
  ],
  { spb: 0.36, len: 128, trim: 0.4 }
);

/* ---------- We Wish You a Merry Christmas: wish, good tidings, wish ---------- */
const WW = `C5:1 F5:1 F5:.5 G5:.5 F5:.5 E5:.5 D5:1 D5:1 D5:1 G5:1 G5:.5 A5:.5 G5:.5 F5:.5 E5:1 C5:1 C5:1 A5:1 A5:.5 Bb5:.5 A5:.5 G5:.5 F5:1 D5:1 C5:.5 C5:.5 D5:1 G5:1 E5:1 F5:2`,
  WW_CH = 'F Bb G7 C7 A7 Dm C7 F'.split(' '),
  GT = `C5:1 F5:1 F5:1 F5:1 E5:2 E5:1 F5:1 E5:1 D5:1 C5:2 G5:1 A5:1 G5:1 F5:1 C6:1 C5:1 C5:.5 C5:.5 D5:1 G5:1 E5:1 F5:2`,
  GT_CH = 'F C G7 C F F C7 F'.split(' ');
const wish = (t0, full) =>
  later(
    [
      mel(WW, { k: 'cel', v: 0.42, bpb: 3, pick: 1 }).ev,
      full ? mel(WW, { k: 'str', v: 0.17, bpb: 3, pick: 1, legato: 0.85 }).ev : [],
      bass(WW_CH, 3, { v: 0.4, t0: 1 }),
      figure('waltz', WW_CH, 3, { v: 0.11, t0: 1 }),
      pad(WW_CH, 3, { v: full ? 0.1 : 0.06, t0: 1, lo: 53, hi: 70 }),
      full ? pad(WW_CH, 3, { k: 'horn', n: 1, lo: 57, hi: 67, v: 0.12, t0: 1 }) : [],
      sleighbells(8, 3, { v: 0.13, t0: 1, off: false })
    ].flat(),
    t0
  );
const WEWISH = piece(
  [
    wish(0, false),
    later(
      [
        mel(GT, { k: 'horn', v: 0.29, up: -12, bpb: 3, pick: 1 }).ev,
        mel(GT, { k: 'glass', v: 0.16, up: 12, bpb: 3, pick: 1 }).ev,
        bass(GT_CH, 3, { v: 0.36, t0: 1 }),
        figure('roll', GT_CH, 3, { v: 0.13, t0: 1 }),
        pad(GT_CH, 3, { v: 0.12, t0: 1, lo: 57, hi: 74 })
      ].flat(),
      24
    ),
    wish(48, true)
  ],
  { spb: 0.39, bar: 3, len: 72 }
);

/* ---------- Deck the Halls ---------- */
const DH = `C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 G5:.5 A5:.5 Bb5:.5 G5:.5 A5:1.5 G5:.5 F5:1 E5:1 F5:2
  C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 G5:.5 A5:.5 Bb5:.5 G5:.5 A5:1.5 G5:.5 F5:1 E5:1 F5:2
  G5:1.5 A5:.5 Bb5:1 G5:1 A5:1.5 Bb5:.5 C6:1 G5:1 A5:.5 B5:.5 C6:1 D6:.5 E6:.5 F6:1 E6:1 D6:1 C6:2
  C6:1.5 Bb5:.5 A5:1 G5:1 F5:1 G5:1 A5:1 F5:1 D6:.5 D6:.5 D6:.5 D6:.5 C6:1.5 Bb5:.5 A5:1 G5:1 F5:2`,
  DH_CH = 'F F C7 F F F C7 F C F G7 C F F Bb F'.split(' ');
const DECKED = piece(
  [
    mel(DH, { k: 'cel', v: 0.4, bpb: 4 }).ev,
    bass(DH_CH, 4, { v: 0.4 }),
    figure('march', DH_CH, 4, { v: 0.12, lo: 53, hi: 70 }),
    pad(DH_CH, 4, { v: 0.07, lo: 53, hi: 70 }),
    sleighbells(16, 4, { v: 0.14 }),
    later(
      [
        mel(DH, { k: 'horn', v: 0.29, up: -12, bpb: 4, legato: 0.9 }).ev,
        mel(DH, { k: 'cel', v: 0.24, up: 12, bpb: 4 }).ev,
        bass(DH_CH, 4, { v: 0.4 }),
        bass(DH_CH, 4, { k: 'str', v: 0.15, lo: 36, d: 1.7 }),
        figure('march', DH_CH, 4, { v: 0.12, lo: 53, hi: 70 }),
        pad(DH_CH, 4, { v: 0.12, lo: 60, hi: 77 }),
        sleighbells(16, 4, { v: 0.14 }),
        [
          { t: 0, k: 'timp', f: NOTE('F2'), v: 0.28 },
          { t: 46, k: 'timp', f: NOTE('C3'), v: 0.24 },
          { t: 62, k: 'timp', f: NOTE('F2'), v: 0.3 }
        ]
      ].flat(),
      64
    )
  ],
  { spb: 0.42, len: 128, trim: 0.6 }
);

/* ---------- Silent Night: a lullaby, then the same lullaby sung ---------- */
const SN = `G5:1.5 A5:.5 G5:1 E5:3 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 B5:3 C6:2 C6:1 G5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3
  A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 F6:1.5 D6:.5 B5:1 C6:3 E6:3 C6:1.5 G5:.5 E5:1 G5:1.5 F5:.5 D5:1 C5:6`,
  SN_CH = 'C C C C G7 G7 C C F F C C F F C C G7 G7 C C C G7 C C'.split(' ');
const SILENT = piece(
  [
    mel(SN, { k: 'cel', v: 0.36, bpb: 3 }).ev,
    bass(SN_CH, 3, { v: 0.34 }),
    figure('lull', SN_CH, 3, { v: 0.12 }),
    pad(SN_CH, 3, { k: 'slow', v: 0.06, lo: 48, hi: 67 }),
    later(
      [
        mel(SN, { k: 'ah', v: 0.26, up: -12, bpb: 3 }).ev,
        mel(SN, { k: 'cel', v: 0.17, up: 12, bpb: 3 }).ev,
        bass(SN_CH, 3, { v: 0.3 }),
        figure('roll', SN_CH, 3, { v: 0.1 }),
        pad(SN_CH, 3, { k: 'oo', v: 0.12, lo: 48, hi: 64 }),
        pad(SN_CH, 3, { k: 'str', v: 0.08, lo: 60, hi: 76 })
      ].flat(),
      75
    )
  ],
  { spb: 0.5, bar: 3, len: 150, trim: 1.8 }
);

/* ---------- Snow-night bells: hardly a tune at all ---------- */
const CALM = piece(
  [
    [
      [0, 'A5', 0.4, 3],
      [1.5, 'C6', 0.27],
      [4, 'G5', 0.36],
      [5.5, 'D6', 0.22],
      [8, 'F5', 0.4, 3],
      [9.5, 'A5', 0.27],
      [12, 'C6', 0.32],
      [12, 'F6', 0.11, 3],
      [14, 'G5', 0.27],
      [16, 'A5', 0.4, 3],
      [17.5, 'G5', 0.27],
      [20, 'C6', 0.36],
      [21.5, 'A5', 0.22],
      [24, 'D5', 0.32, 3],
      [24, 'A5', 0.18, 3],
      [25.5, 'F5', 0.27],
      [28, 'G5', 0.32],
      [30, 'F5', 0.36, 3.5]
    ].map(([t, n, v]) => ({ t, k: 'cel', f: NOTE(n), v: v * 0.9 })),
    [3, 7, 11, 15, 19, 23, 27, 31].map((t, i) => ({ t, k: 'jing', v: 0.09 - (i % 2) * 0.03 })),
    [
      [0, 'F2'],
      [8, 'C3'],
      [16, 'F2'],
      [24, 'D3']
    ].map(([t, n]) => ({ t, k: 'harp', f: NOTE(n), v: 0.34 })),
    [2, 10, 18, 26].flatMap((t, i) =>
      [
        ['C5', 'F5'],
        ['E5', 'G5'],
        ['A4', 'F5'],
        ['F5', 'A5']
      ][i].map((n, j) => ({ t: t + j * 1.5, k: 'glass', f: NOTE(n) * 2, v: 0.1 }))
    ),
    pad(['F', 'C', 'F', 'Dm'], 8, { k: 'slow', v: 0.085, lo: 53, hi: 69 })
  ],
  { spb: 1, bar: 4, len: 32, trim: 3.5 }
);

/* ---------- the town's music box: a medley of the four on one comb, tune above, broken chords below ---------- */
const BOX = (() => {
  const parts = [
      [0.33, JB, 0, JB_CH, 4, 0, 64],
      [0.42, SN, -12, SN_CH, 3, 0, 72],
      [0.37, WW, 0, WW_CH, 3, 1, 25],
      [0.38, DH.split('\n').slice(0, 2).join(' '), 0, DH_CH.slice(0, 8), 4, 0, 32]
    ],
    ev = [];
  let t = 0;
  for (const [spb, tune, up, ch, bpb, pick, beats] of parts) {
    const own = [
      ...mel(tune, { k: 'box', v: 0.42, up, bpb, pick }).ev,
      ...figure('box', ch, bpb, { k: 'box', v: up ? 0.1 : 0.13, lo: up ? 52 : 57, hi: up ? 64 : 71, t0: pick })
    ];
    for (const e of own) ev.push({ ...e, t: t + e.t * spb, d: 1 });
    t += beats * spb + 1.9;
  }
  return piece([ev], { spb: 1, bar: 1.2, len: t, trim: 2.7 });
})();

export const CAROLS = { box: BOX, calm: CALM, jingle: JINGLE, wish: WEWISH, deck: DECKED, silent: SILENT };
