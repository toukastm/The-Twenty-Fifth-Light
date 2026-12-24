# Performance

What the town costs, what was done about it, and how to measure it again. Numbers are from the laboratory (`tools/lab`),
960 × 540, on 24 December 2026.

**No real graphics card was available.** Everything was drawn by SwiftShader on four shared processor cores. Counts (draw
calls, triangles, programs, bytes, allocations) hold everywhere. Processor times hold as proportions. Nothing here is a frame
rate, and the time a real driver needs to link a shader or to receive a buffer has never been seen. The code that only a real
card runs (the drawing half of the rehearsal, the HDR path in the page's own loop) was run on the software renderer with the
check for one switched off; see "The rehearsal".

## Budget and result

Per picture on "auto" at tier 0, and at tier 2 ("smooth", or what "auto" falls back to). Budget: 600 calls, 2.0 M triangles;
tier 2: 1.2 M. "+ shadow" is added only on the one frame in which the moon's map is redrawn (every 8 m walked, or a door).

| view    | calls     | M triangles     | + shadow calls | + shadow M      | tier 2, M | programs in view |
| ------- | --------- | --------------- | -------------- | --------------- | --------- | ---------------- |
| avenue  | 415 → 391 | 2.52 → **1.74** | 171 → 41       | 1.21 → **0.49** | 1.18      | 100 → 84         |
| square  | 384 → 379 | 2.62 → **1.58** | 217 → 69       | 1.73 → **0.64** | 1.07      | 103 → 87         |
| street  | 435 → 417 | 2.56 → **1.97** | 300 → 39       | 1.53 → **0.50** | 1.07      | 86 → 73          |
| minster | 223 → 224 | 1.32 → **1.30** | 196 → 66       | 0.93 → **0.68** | 0.78      | 77 → 68          |
| pond    | 389 → 384 | 2.42 → **1.80** | 179 → 41       | 1.01 → **0.46** | 1.15      | 100 → 84         |
| people  | 361 → 362 | 2.59 → **2.00** | 157 → 73       | 1.58 → **0.71** | 0.98      | 101 → 85         |
| gate    | 388 → 387 | 2.16 → **1.60** | 83 → 41        | 0.50 → **0.28** | 1.13      | 97 → 82          |
| woods   | 269 → 269 | 1.05 → **1.04** | 323 → 45       | 1.09 → **0.30** | 0.69      | 78 → 66          |
| lane    | 336 → 305 | 1.90 → **1.44** | 456 → 55       | 1.91 → **0.55** | 1.04      | 80 → 66          |

"Full detail" keeps close-up models 1.8 times farther out and lies at 2.0–2.8 M including the shadow (2.6–3.4 M before).

| other costs                                              | before               | after                      |
| -------------------------------------------------------- | -------------------- | -------------------------- |
| one step of the game, processor, mean                    | 1.72 ms              | 1.58 ms                    |
| … median / 99 % / 99.9 % / longest on a walk round town  | 1.4 / 4.3 / 13 / 174 | 0.9 / 2.7 / 4.4 / 13 ms    |
| garbage per step                                         | 185 kB               | 89 kB                      |
| loading, until the cover is ready                        | 26 s                 | 13–16 s                    |
| … of which work on the page's own thread                 | 22 s                 | 10–13 s                    |
| page process with a loaded town                          | 1.6–1.8 GB           | 0.55 GB                    |
| … JavaScript heap and array buffers                      | 793 MB               | 290 MB                     |
| vertices of the scene kept by the page                   | 433 MB               | 97 MB                      |
| pictures on the graphics card                            | 684 MB               | 518 MB (phones: about a third, estimated) |
| programs, whole town / with memory stage, desk and flight | 132 / not prepared   | about 113 / 206, all ready |

A ten-minute stroll (houses, streets, gifts, spells) after the rehearsal: heap 119.1 → 119.6 MB, geometries 2528 → 2522,
textures 282, programs 206, audio nodes 144, objects and listeners unchanged. DOM nodes grow by about 12 a minute, one speech
bubble for each person met for the first time.

The same walk at 30, 60 and 144 Hz ends within a few centimetres and the camera within 6 cm: every spring in the camera and
in walking is `damp(a, b, k, dt)`. A jump is 1.04, 1.09 and 1.12 m high.

## What was done

**Likenesses** (`engine/lod.js`). Three forms of the cathedral, the great tree and the paving; roof tiles without their edges
beyond 12 m; dogs and cats at a tenth beyond 8 m; plain house fronts for tier 2. Street lamps and hedges keep their greenery
in the far form (they used to lose it on the spot, which was the one visible pop). Every switch has hysteresis.

**Shadows** (`engine/moonlight.js`). While the moon's map is drawn, houses, lamps and the cathedral are replaced by one merged
shell for each kind, instanced. It also no longer matters where the camera looks: houses behind her throw their shadow.

**One copy of everything** (`engine/thrift.js`). Directions and colours take four bytes instead of twelve. When the graphics
card has a vertex list or a picture, the page lets go of its own. Consequences:

- Nobody may read `geometry.attributes.*.array` of the standing town after loading. In the laboratory such a read is an error
  in the log ("vertices read after they were let go"). The houses keep their positions, because dialogue cameras cast rays.
- A canvas that is redrawn later needs `texture.userData.redrawn = true`.
- After a lost WebGL context the page reloads and the story goes on from the last save.
- Every standard material is drawn instanced and tinted, single meshes too, so one surface is one program.

**The rehearsal** (`engine/warm.js`). The loader prepares only what the first picture shows. The rest (rooms, far likenesses,
shadow surfaces, memory stage, desk, flight, echoes, patterns of clothes) is compiled, sent and drawn once into a 4 × 4 buffer,
11 ms in a frame of the cover, 2.5 ms in a frame of the game. It pauses while a scene of its own is on. `perf.mjs rehearsal`
checks it from cold, at once and between frames with memory stage and desk opening in the middle: nothing is left changed, and
the picture is the one of the same evening without a rehearsal. The longest step that is ours alone is building the world
under the sleigh, 160–300 ms here; during play it therefore waits until the screen is black. Single draws took up to 220 ms
in software.

**Helpers** (`assets/workshop`). Three workers paint all textures and comb the animals while the page builds the town out of
promised, still empty textures. The worker is inlined, so the single-file card has it as well, also from `file://`. If workers
are refused or fail, the page paints by itself, pixel for pixel the same (`tests/e2e/helpers.mjs`), and the
ten seconds or so of work come back to its own thread (an estimate from their processor time).

**A crash found on the way.** The batch for distant townsfolk had room for 250,000 vertices, the town needs 333,000. Having
walked past two thirds of the people, the loop threw an exception on every frame.

## Where the rest goes

- `street` and `people` sit on the limit. The next candidates are the great tree within 25 m (0.45 M) and the streets.
- About 90 of the 390 draw calls are streets: setts, fans, snow and granite of each span. One `BatchedMesh` for each surface
  would make them five. It needs the paving shader to read a batch's matrices (`twin()` in `assets/props/field.js` shows how).
- Every surface is lit by 2 directional, 4 point and 2 spot lights. The two spots only reach the cathedral's front; without
  them every pixel of the town would be cheaper. Worth measuring first on a real card.
- Loading is now mostly `assets/core/geometry.js` (3 s) and garbage collection. It is one thread; houses could go to helpers
  like the textures did.

## Measuring

    node tools/lab/lab.mjs up --port 9500
    node tools/lab/lab.mjs eval --port 9500 --timeout 900 tools/lab/scripts/perf.mjs views auto views low
    … perf.mjs step spikes | rehearsal | load | programs | soak 10

`lab.mjs reload` afterwards puts the minified build back. Compare pictures at the switch distances, not only the numbers.
