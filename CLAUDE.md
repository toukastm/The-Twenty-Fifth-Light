# 第二十五盏灯 · The Twenty-Fifth Light: working notes

A playable Christmas story in the browser. Everything (geometry, textures, music, sound) is procedural: no asset files, no
network. The final card is one HTML file that opens from disk. The original it was rebuilt from is
`legacy/christmas-town-2.1.original.html`; never edit it.

## Commands
- `npm run dev` · `npm run build` (dist/) · `npm run build:card` (dist-card/index.html, single file) · `npm run lint`
- `node tools/lab/lab.mjs` prints the laboratory's usage: a parked headless town you can photograph and script.
  Always look at your work in it. Software rendering: judge draw calls, triangles and programs, never its frame rate.
- `npm test` for unit tests, `npm run test:e2e` for browser tests.

## Architecture
- `src/main.js` → `src/town.js` lists every module **in evaluation order**. The order is part of the program: one seeded
  generator (`rand` in core/kit.js) hands out numbers in sequence. A new consumer must use its own seeded generator, or
  every later house, lamp and person moves.
- Import only from modules listed above yours. To reach a later one use `late.name` (core/late.js) and `provide({…})` in
  the module that defines it; only inside functions, never while loading. State written by several modules is on `live`
  (core/live.js).
- `src/assets/**` is the asset library (no game knowledge). `src/world` the map and its contents, `src/engine` renderer,
  light, detail levels and loop, `src/story` the director and `chapters/`, `src/ui`, `src/audio`, `src/spectacle` (the
  sleigh show), `src/magic` (the wand), `src/player`, `src/characters`.
- A per-frame callback: push `(dt, t) => …` onto `TICKS`. Distance culling: `CULL.add(obj, x, z, r, far)`. Collision:
  `colBox` / `colCircle`. Ground height: `pavement(x, z)`. Static roots must be registered with `staticSet(root)`.
- 1 unit = 1 m, +z is south, the great tree is at the origin, the south gate at z = 122, the minster at z = -99.5.

## Rules
- The story text is finished writing. Do not rewrite lines that work. New or changed lines are bilingual (中文 first,
  English second), plain and quiet in tone.
- `src/config/card.js` holds the names of real people. Do not copy them anywhere else (tests, docs, commits).
- Performance budget on "auto": ≤ 700 draw calls and ≤ 2.5 M triangles in any street view; no per-frame allocation in
  hot loops; every effect has a cheaper tier and an off switch through `perf.tier` (0 full, 1 medium, 2 low).
- Comments say why, not what. No dead code, no TODO left behind.
