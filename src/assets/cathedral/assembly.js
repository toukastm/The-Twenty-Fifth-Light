import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import {
  Geo,
  Kit,
  archPts,
  archRise,
  bandKit,
  chamferBox,
  circlePts,
  clamp,
  extrude,
  foilPts,
  frustum,
  lathe,
  lerp,
  part,
  pillow,
  placeAt,
  quadSnow,
  rectPts,
  shift,
  sweep,
  vec3
} from '../core/geometry.js';
import { Nav, attachNav, box3, point3 } from '../core/navigation.js';
import { registerFactories } from '../core/runtime.js';
import { bowPart, starTopper, taperedTube } from '../parts/greenery.js';
import { finishUserData, lanternPart, wreath } from '../parts/facade.js';
import { addBox, adventWreathPart, candlePart, candlestickPart, firRope, roomTreePart } from '../parts/interior.js';
import { DARK_OAK, addRug, chandelierPart, framedPainting, placeFurniture } from '../parts/furniture.js';
import { archGarland, helixPath, sconcePart } from '../parts/rooms.js';
import {
  aislePierPart,
  arcMould,
  arcade,
  arcadePart,
  bellPart,
  candelabrumPart,
  choirStallPart,
  flaggedFloor,
  galleryCeiling,
  galleryCeilingPart,
  galleryPart,
  galleryRoom,
  galleryShaftPart,
  galleryWall,
  greatWreathPart,
  highAltarPart,
  nativityPart,
  navePierPart,
  ogiveProfile,
  organPart,
  pewPart,
  pierGarlandPart,
  ribVault,
  shrinePart,
  stoneLanding,
  stoneSpiral,
  vaultShaftPart,
  wreathOn
} from './interior.js';
import {
  BAY_PITCH,
  EAVE_HEIGHT,
  NAVE_HALF,
  TOWER_HALF,
  TOWER_STAIR,
  blindArcadePart,
  corniceCourse,
  createCologneCathedral,
  gothicWall,
  linedWall,
  parapetPart,
  parapetRun,
  traceryHoles
} from './exterior.js';
const { PI, sin, cos, tan, abs, min, max } = Math;

/* ---------- Cathedral assembly ---------- */

function fitOutCathedral({ K, N, TX, TZ, ZF, cz, chz, chEnd, nave, arm, main, aisleDoor, SILL }) {
  const F = [0.9, 6.6, 19.9, 30.7],
    cuts = [6.4, 8.22, 30.0, 41.1],
    I = [0, 1, 2, 3].map(() => {
      const k = new Kit();
      k.indoor = true;
      return k;
    }),
    [k0, k1, k2, k3] = I,
    nav = new Nav(),
    L = [],
    P2 = BAY_PITCH / 2,
    zs = [nave, nave - 3.6, nave - 7.2, nave - 10.8, nave - 14.4],
    zc = [chz, chz - 3.6, chz - 7.2, chEnd],
    xN = cz + NAVE_HALF,
    xS = cz - NAVE_HALF,
    C = { ...TOWER_STAIR, R: TOWER_STAIR.R + 0.06 };
  const floorPt = y => ({ x: TOWER_STAIR.x, z: TOWER_STAIR.z, R: TOWER_STAIR.R, y, face: -PI / 2 });

  /* shell repairs: high walls and roofs between the nave bays and the crossing, closed aisle ends */
  for (const [a, b] of [
    [xN, zs[4]],
    [chz, xS]
  ])
    for (const s of [-1, 1]) {
      const len = b - a,
        m = (a + b) / 2;
      K.at(placeAt(s * NAVE_HALF, 0, m, { ry: (s * PI) / 2 }), () => {
        gothicWall(
          K,
          rectPts(0, 9.35, len, EAVE_HEIGHT - 9.35),
          [{ y: 10.5, w: 1.9, h: 6.6, kf: 1.1, n: 2, deep: 0.42, cell: 1 }],
          0.6
        );
        corniceCourse(K, len, EAVE_HEIGHT - 0.05, 1.4, { caps: false });
      });
      parapetRun(K, [s * (NAVE_HALF + 0.22), a], [s * (NAVE_HALF + 0.22), b], EAVE_HEIGHT + 0.1);
      const zo = a > cz ? cz + 6.4 : cz - 6.4,
        zi = a > cz ? xN : xS,
        o = a > cz ? 1 : -1;
      K.at(placeAt(s * 9.65, 0, zo, { ry: o > 0 ? 0 : PI }), () => linedWall(K, rectPts(0, 0, 1.8, 8.1), [], 0.6));
      K.add(
        'lead',
        new Geo().quadFlat(
          [s * 3.3, 8.3, zo],
          [s * 10.6, 8.3, zo],
          [s * 10.6, 9.55, zi],
          [s * 3.3, 9.55, zi],
          [0, 1, 0]
        )
      );
      K.add(
        'snow',
        s * o > 0
          ? quadSnow([s * 8.6, 8.3, zo], [s * 10.6, 8.3, zo], [s * 10.6, 9.55, zi], [s * 8.6, 9.55, zi], {
              T: 0.3,
              step: 0.5,
              seed: 61
            })
          : quadSnow([s * 10.6, 8.3, zo], [s * 8.6, 8.3, zo], [s * 8.6, 9.55, zi], [s * 10.6, 9.55, zi], {
              T: 0.3,
              step: 0.5,
              seed: 62
            })
      );
      parapetRun(K, [s * 8.8, zo + o * 0.2], [s * 10.5, zo + o * 0.2], 8.1);
    }

  /* arcades, gallery and vaults */
  const unit = (m, len, dbl) => {
    k0.put(arcadePart(len), m);
    k1.put(galleryPart(len), m);
    k2.put(galleryCeilingPart(len), m);
    if (dbl) {
      k1.put(ribVault(1.4, len / 2, 2.45), m.clone().multiply(placeAt(4.7, 3.92, 0)));
      k1.put(ribVault(1.05, len / 2, 2.45), m.clone().multiply(placeAt(7.15, 3.92, 0)));
    }
  };
  const high = (z, len, sp = 13) => k2.put(ribVault(2.7, len / 2, 17.95 - sp, { rib: 0.1 }), placeAt(0, sp, z));
  for (const r of [0, PI]) {
    for (let i = 0; i < 4; i++) unit(placeAt(0, 0, nave - (i + 0.5) * BAY_PITCH, { ry: r }), BAY_PITCH, true);
    for (let i = 0; i < 3; i++) unit(placeAt(0, 0, chz - (i + 0.5) * BAY_PITCH, { ry: r }), BAY_PITCH, true);
    for (const z of [(zs[4] + xN) / 2, (chz + xS) / 2]) unit(placeAt(0, 0, z, { ry: r }), 2.9, true);
  }
  for (let i = 0; i < 4; i++) high(nave - (i + 0.5) * BAY_PITCH, BAY_PITCH);
  for (let i = 0; i < 3; i++) high(chz - (i + 0.5) * BAY_PITCH, BAY_PITCH);
  for (const z of [(zs[4] + xN) / 2, (chz + xS) / 2]) high(z, 2.9);
  for (const z of [19.94, 23.62]) high(z, 3.67, 14.2);
  k2.put(ribVault(3.0, 3.0, 4.95, { rib: 0.13, key: 'X' }), placeAt(0, 13, cz, { s: [1.1, 1, 1.1] }));
  for (const s of [1, -1])
    (k0.stack.length,
      [k0, k1, k2].forEach(k =>
        k.at(placeAt(0, 0, cz, { ry: (s * PI) / 2 }), () => {
          for (let i = 0; i < 4; i++)
            for (const r of [0, PI]) {
              const m = placeAt(0, 0, NAVE_HALF + (i + 0.5) * BAY_PITCH, { ry: r });
              if (k === k0) k.put(arcadePart(BAY_PITCH), m);
              if (k === k1) {
                k.put(galleryPart(BAY_PITCH, i > 0, 2.9), m);
                if (i > 1) k.put(ribVault(1.35, BAY_PITCH / 2, 2.45), m.clone().multiply(placeAt(4.65, 3.92, 0)));
              }
              if (k === k2 && i) k.put(galleryCeilingPart(BAY_PITCH), m);
              if (k === k2 && !r)
                k.put(ribVault(2.7, BAY_PITCH / 2, 4.95, { rib: 0.1 }), m.clone().multiply(placeAt(0, 13, 0)));
            }
        })
      ));
  for (const s of [-1, 1])
    for (const z of [(zs[4] + xN) / 2, (chz + xS) / 2]) k1.put(ribVault(0.95, 1.45, 2.45), placeAt(s * 9.45, 3.92, z));
  // piers
  const PN = [...zs.slice(1), ...zc.slice(0, 3)],
    put = (x, z, ry, r = 0.46) => {
      k0.put(navePierPart(r, true), placeAt(x, 0, z, { ry }));
      k1.put(galleryShaftPart(), placeAt(x, 0, z, { ry }));
      k2.put(vaultShaftPart(), placeAt(x, 0, z, { ry }));
      nav.wall(0, x - r, x + r, 0.9, 6, z - r, z + r, 'pier');
    };
  for (const s of [-1, 1]) {
    const ry = s > 0 ? 0 : PI;
    for (const z of PN) put(s * 3.02, z, ry);
    for (const z of [zs[0] - 0.1, chEnd]) put(s * 3.02, z, ry);
    for (const [z, q] of [
      [xN - 0.28, 1],
      [xS + 0.28, -1]
    ]) {
      put(s * 3.02, z, ry, 0.6);
      for (let i = 1; i < 5; i++) {
        const x = s * (NAVE_HALF + i * BAY_PITCH - (i === 4 ? 0.35 : 0));
        put(x, z, q > 0 ? -PI / 2 : PI / 2);
      }
    }
    for (const z of [...zs.slice(0, 5), ...zc]) {
      k0.put(aislePierPart(), placeAt(s * 6.1, 0, z));
      nav.wall(0, s * 6.1 - 0.28, s * 6.1 + 0.28, 0.9, 6, z - 0.28, z + 0.28, 'pier');
    }
    for (const z of [...zs.slice(1), ...zc]) k0.put(aislePierPart(), placeAt(s * 8.28, 0, z));
  }
  // apse: five radial webs, arcade on stilted arches, ambulatory with its own stained lancets
  const n = 5,
    da = PI / n,
    hw = NAVE_HALF * tan(da / 2);
  for (let i = 0; i < n; i++) {
    const a = PI / 2 + (i + 0.5) * da,
      m = placeAt(0, 0, chEnd, { ry: a });
    k0.at(m.clone().multiply(placeAt(0, 0, NAVE_HALF)), () => arcade(k0, hw * 2, 3.5));
    k1.at(m.clone().multiply(placeAt(0, 0, NAVE_HALF)), () => {
      galleryWall(k1, hw * 2, true);
      galleryRoom(k1, hw * 2, 1.4, 4.2);
    });
    k2.at(m.clone().multiply(placeAt(0, 0, NAVE_HALF)), () => galleryCeiling(k2, hw * 2, 1.4));
    k2.at(m, () => {
      const g = new Geo(),
        q = (u, v) => [hw * u * v, 13 + 4.95 * ogiveProfile(1 - abs(u * v)), 2.75 * u];
      for (let x = 0; x < 7; x++)
        for (let y = 0; y < 14; y++) {
          const A = [
            q(x / 7, y / 7 - 1),
            q((x + 1) / 7, y / 7 - 1),
            q((x + 1) / 7, (y + 1) / 7 - 1),
            q(x / 7, (y + 1) / 7 - 1)
          ];
          g.quadFlat(...A, [0, -1, 0]);
        }
      k2.add('vault', g);
      k2.add(
        'rib',
        taperedTube(
          Array.from({ length: 12 }, (_, j) => {
            const t = j / 11;
            return [hw * t * 0.84, 13 + 4.95 * ogiveProfile(1 - t) - 0.06, 2.75 * t];
          }),
          Array(12).fill(0.1),
          6,
          0.6
        )
      );
    });
    k1.at(m, () => {
      const g = new Geo(),
        q = (u, v) => {
          const r = lerp(3.4, 7.5, u);
          return [r * tan(da / 2) * v, 3.92 + 2.45 * ogiveProfile(1 - abs(2 * u - 1)), r];
        };
      for (let x = 0; x < 10; x++)
        for (const v of [-1, 0])
          g.quadFlat(q(x / 10, v), q((x + 1) / 10, v), q((x + 1) / 10, v + 1), q(x / 10, v + 1), [0, -1, 0]);
      k1.add('vault', g);
      k1.add(
        'rib',
        taperedTube(
          Array.from({ length: 13 }, (_, j) => {
            const p = q(j / 12, 1);
            return [p[0], p[1] - 0.06, p[2]];
          }),
          Array(13).fill(0.09),
          6,
          0.6
        )
      );
    });
    k0.at(m.clone().multiply(placeAt(0, 0, 7.42, { ry: PI })), () => {
      const w = 2 * 7.42 * tan(da / 2);
      k0.add('lining', extrude(rectPts(0, 0.9, w, 5.6), [], 0.02));
      for (const x of [-1.2, 1.2])
        k0.at(placeAt(x, 2.0, 0.46), () => {
          const hs = 3.6 - archRise(1.35, 1.1);
          const g = new Geo(),
            N = [0, 0, 1];
          g.quad(
            [-0.675, 0, -0.42],
            [0.675, 0, -0.42],
            [0.675, 3.6, -0.42],
            [-0.675, 3.6, -0.42],
            N,
            N,
            N,
            N,
            [(i % 4) / 4 + 0.004, 0.2],
            [(i % 4) / 4 + 0.246, 0.2],
            [(i % 4) / 4 + 0.246, 0.6],
            [(i % 4) / 4 + 0.004, 0.6]
          );
          k0.add('stained', g);
          k0.add('lining', extrude(rectPts(0, -0.06, 1.7, 3.8), [archPts(1.3, hs, 1.1, 8)], 0.05), {
            m: placeAt(0, 0, -0.43)
          });
          k0.add('rib', extrude(archPts(1.32, hs, 1.1, 8), traceryHoles(1.32, hs, 1.1, 2, 0, 0.08), 0.07), {
            m: placeAt(0, 0, -0.41)
          });
          k0.add(
            'rib',
            sweep(
              [
                [0.14, 0],
                [0.14, 0.06],
                [0.05, 0.1],
                [0, 0.02]
              ],
              archPts(1.3, hs, 1.1, 8)
            ),
            {
              m: placeAt(0, 0, -0.38)
            }
          );
        });
    });
  }
  for (let i = 1; i < n; i++) {
    const a = PI / 2 + i * da,
      r = 3.2;
    k0.put(navePierPart(0.32, false), placeAt(sin(a) * r, 0, chEnd + cos(a) * r, { ry: a - PI / 2 + PI }));
    k0.put(aislePierPart(), placeAt(sin(a) * 7.5, 0, chEnd + cos(a) * 7.5));
    nav.wall(0, sin(a) * r - 0.3, sin(a) * r + 0.3, 0.9, 6, chEnd + cos(a) * r - 0.3, chEnd + cos(a) * r + 0.3, 'pier');
  }
  k2.put(
    part('apseBoss', k =>
      k.add(
        'goldSatin',
        lathe(
          [
            [0, -0.3],
            [0.2, -0.24],
            [0.3, -0.1],
            [0.2, 0]
          ],
          14
        )
      )
    ),
    placeAt(0, 17.9, chEnd)
  );

  /* ground floor */
  for (const [r, t] of [
    [[-8.22, 8.22, xN + 3.0, 18.45], 'nave'],
    [[-17.02, 17.02, xS - 2.5, xN + 3.0], 'transept'],
    [[-8.22, 8.22, chEnd, xS - 2.5], 'choir'],
    [[-7.6, 7.6, chEnd - 7.5, chEnd], 'ambulatory'],
    [[-3.02, 3.02, 18.45, 25.6], 'west bay'],
    [[-11.02, -3.98, 18.45, 25.9], 'porch north'],
    [[3.98, 11.02, 18.45, 25.9], 'porch south']
  ])
    flaggedFloor(k0, nav, 0, r, F[0], { tag: t });
  nav.floor(0, [-1.34, 1.34, 25.4, 28.2], F[0], 'threshold');
  for (const s of [-1, 1]) nav.floor(0, [s * 5.68 - 0.86, s * 5.68 + 0.86, 25.7, 28.1], F[0], 'threshold');
  addBox(k0, 'marble', 2.68, 0.12, 1.0, 0, 0.84, 25.95);
  for (const s of [-1, 1]) addBox(k0, 'marble', 1.72, 0.12, 0.9, s * 5.68, 0.84, 26.2);
  for (const s of [-1, 1]) {
    k0.at(placeAt(s * TX, 0, TZ - TOWER_HALF - 0.03, { ry: PI }), () =>
      k0.add(
        'lining',
        extrude(rectPts(s * 1.7, 0.9, 4.95, 5.5), [shift(archPts(2.0, 3.0, 1, 8), s * 2.85, 0.902)], 0.02)
      )
    );
    k1.at(placeAt(s * TX, 0, TZ - TOWER_HALF - 0.03, { ry: PI }), () =>
      k1.add(
        'lining',
        extrude(rectPts(s * 2.85, 6.4, 2.65, 3.1), [shift(archPts(1.2, 1.75, 1, 7), s * 2.85, 6.602)], 0.02)
      )
    );
    k0.at(placeAt(s * 4.65, 0.9, 18.05, { ry: PI }), () => arcMould(k0, 2.0, 3.0, 0, 0, 1));
    archGarland(k0, placeAt(s * 4.65, 0.9, 18.02, { ry: PI }), 2.0, 4.5);
  }
  // crossing dais with the people's altar, choir, golden high altar
  flaggedFloor(k0, nav, 0, [-2.35, 2.35, cz - 2.2, cz + 1.0], 1.05, { tag: 'dais', th: 0.16 });
  flaggedFloor(k0, nav, 0, [-2.0, 2.0, cz - 2.2, cz + 0.65], 1.2, { tag: 'dais', th: 0.16 });
  addBox(k0, 'lining', 1.9, 0.95, 0.8, 0, 1.67, cz - 0.6, undefined, 0.03);
  addBox(k0, 'marble', 2.2, 0.1, 1.05, 0, 2.19, cz - 0.6, undefined, 0.02);
  addBox(k0, 'fabric', 2.22, 0.006, 0.62, 0, 2.245, cz - 0.6, [1.6, 1.55, 1.45], 0.002);
  for (const s of [-1, 1]) {
    addBox(k0, 'fabric', 0.008, 0.5, 0.62, s * 1.11, 1.99, cz - 0.6, [1.6, 1.55, 1.45], 0.002);
    for (const x of [0.5, 0.8]) k0.put(candlestickPart(), placeAt(s * x, 2.25, cz - 0.6, { s: 1.6 }));
    k0.put(candelabrumPart(), placeAt(s * 1.7, 1.2, cz + 0.2));
    k0.put(candelabrumPart(), placeAt(s * 1.7, 1.2, cz - 1.8));
    nav.wall(0, s * 1.5, s * 1.9, 0.9, 3, cz, cz + 0.4, 'furniture');
    nav.wall(0, s * 1.5, s * 1.9, 0.9, 3, cz - 2, cz - 1.6, 'furniture');
    k0.put(blindArcadePart(0.55, 0.7, 1), placeAt(s * 0.55, 1.3, cz - 0.19));
  }
  k0.put(blindArcadePart(0.55, 0.7, 1), placeAt(0, 1.3, cz - 0.19));
  k0.put(adventWreathPart(), placeAt(0, 2.25, cz - 0.5, { s: 1.2 }));
  nav.wall(0, -1.1, 1.1, 0.9, 2.3, cz - 1.1, cz - 0.1, 'altar');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      k0.put(choirStallPart(), placeAt(s * 2.15, 0.9, chz - 1.0 - i * 0.72, { ry: (-s * PI) / 2 }));
    nav.wall(0, s * 1.85, s * 2.55, 0.9, 3.2, chz - 1.4 - 8 * 0.72, chz - 0.6, 'furniture');
    addBox(k0, 'oak', 0.08, 0.95, 6.5, s * 1.35, 1.38, chz - 1.0 - 4 * 0.72, DARK_OAK);
    addBox(k0, 'oak', 0.3, 0.05, 6.6, s * 1.4, 1.88, chz - 1.0 - 4 * 0.72, DARK_OAK);
    nav.wall(0, s * 1.28, s * 1.5, 0.9, 2, chz - 1.0 - 8 * 0.72 - 0.4, chz - 0.6, 'furniture');
    for (const z of [chz - 0.3, chEnd + 1.2]) {
      k0.put(candelabrumPart(), placeAt(s * 1.55, 0.9, z));
      nav.wall(0, s * 1.55 - 0.2, s * 1.55 + 0.2, 0.9, 2.8, z - 0.2, z + 0.2, 'furniture');
    }
  }
  flaggedFloor(k0, nav, 0, [-2.2, 2.2, chEnd - 1.6, chEnd + 0.9], 1.1, { tag: 'sanctuary', th: 0.2 });
  k0.put(highAltarPart(), placeAt(0, 1.1, chEnd - 0.7, { s: 0.95 }));
  nav.wall(0, -2.1, 2.1, 0.9, 5, chEnd - 1.0, chEnd + 0.1, 'altar');
  k0.put(shrinePart(), placeAt(0, 0.9, chEnd - 2.1, { s: 0.8 }));
  nav.wall(0, -1.0, 1.0, 0.9, 3, chEnd - 2.6, chEnd - 1.6, 'shrine');
  // pews, Nativity, tree, wreath, garlands
  for (let i = 0; i < 12; i++)
    for (const s of [-1, 1]) k0.put(pewPart(), placeAt(s * 1.6, 0.9, 4.6 + i * 1.04, { ry: PI }));
  for (const s of [-1, 1]) nav.wall(0, s * 0.74, s * 2.44, 0.9, 1.95, 4.15, 16.55, 'pews');
  for (let i = 0; i < 6; i++) addRug(k0, 0, 0.9, 4.9 + i * 2.2, 2.2, 1.1, 0, PI / 2);
  for (let i = 0; i < 3; i++) addRug(k0, 0, 0.9, chz - 1.4 - i * 2.4, 2.4, 1.3, 1, PI / 2);
  k0.put(nativityPart(), placeAt(-5.35, 0.9, cz + 0.1, { ry: PI / 2 - 0.12 }));
  nav.wall(0, -6.6, -4.1, 0.9, 3.6, cz - 2.1, cz + 2.3, 'nativity');
  k0.put(roomTreePart(2), placeAt(5.4, 0.9, cz));
  nav.wall(0, 4.3, 6.5, 0.9, 4, cz - 1.1, cz + 1.1, 'tree');
  k0.put(greatWreathPart(), placeAt(0, 4.7, 1.9));
  for (const [k, a, b] of [
    [k0, 6.35, 6.4],
    [k1, 6.4, 9.42],
    [k2, 9.42, 17.6]
  ])
    k.add('brass', new THREE.CylinderGeometry(0.012, 0.012, b - a, 5), { m: placeAt(0, (a + b) / 2, 1.9) });
  for (const s of [-1, 1]) {
    const ry = s > 0 ? 0 : PI;
    for (const z of PN) k0.put(pierGarlandPart(), placeAt(s * 3.02, 0, z, { ry }));
    for (const z of [xN - 0.28, xS + 0.28])
      k0.put(pierGarlandPart(), placeAt(s * 3.02, 0, z, { ry, s: [1.28, 1, 1.28] }));
    for (const z of zs.slice(1, 4)) {
      k0.put(candelabrumPart(), placeAt(s * 2.35, 0.9, z + 0.0, { s: 0.9 }));
    }
    for (const z of [zs[1], zs[2], zs[3], zs[4]]) wreathOn(k0, s * 8.18, 2.6, z - 1.8 + 1.8, (-s * PI) / 2, 0.34);
  }
  for (let i = 0; i < 4; i++) {
    const z = nave - (i + 0.5) * BAY_PITCH;
    for (const s of [-1, 1]) {
      k0.put(chandelierPart(), placeAt(s * 4.7, 3.6, z, { s: 1.25 }));
      k1.add('iron', new THREE.CylinderGeometry(0.007, 0.007, 2.1, 5), { m: placeAt(s * 4.7, 5.2, z) });
      firRope(
        k1,
        [-0.5, -0.25, 0, 0.25, 0.5].map(t => vec3(s * 2.82, 7.32, z + t * 2.9)),
        { tie: 1.45, drape: 0.22, size: 0.75, spacing: 0.2 }
      );
      k1.put(bowPart(true), placeAt(s * 2.78, 7.36, z, { ry: (-s * PI) / 2, s: 0.5 }));
      k1.put(sconcePart(), placeAt(s * 5.9, 8.0, z, { ry: (-s * PI) / 2, s: 1.2 }));
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [11.5, 14.6]) {
      for (const z of [cz + 5.9, cz - 5.9]) {
        k0.put(candelabrumPart(), placeAt(s * x, 0.9, z * 0.985));
        nav.wall(0, s * x - 0.2, s * x + 0.2, 0.9, 2.8, z * 0.985 - 0.2, z * 0.985 + 0.2, 'furniture');
      }
    }
    framedPainting(k0, s > 0 ? 2 : 0, 2.2, 1.7, placeAt(s * 16.96, 4.6, cz, { ry: (-s * PI) / 2 }));
    k0.at(placeAt(s * 16.95, 0.9, cz, { ry: (-s * PI) / 2 }), () => {
      for (const x of [-1.9, 1.9]) k0.put(blindArcadePart(1.5, 2.6, 2), placeAt(x, 0.1, 0));
      addBox(k0, 'oak', 2.2, 1.0, 0.5, 0, 0.5, 0.3, DARK_OAK);
      for (let i = 0; i < 14; i++)
        k0.put(candlePart(0.1 + (i % 3) * 0.06), placeAt((i - 6.5) * 0.14, 1.0, 0.25 + (i & 1) * 0.14, { s: 1.2 }));
    });
    nav.wall(0, s * 16.3, s * 17.0, 0.9, 2.4, cz - 1.2, cz + 1.2, 'furniture');
  }
  // colliders, ground
  const ext = (f, ax, c, a, b, t, g) =>
    nav.line(f, ax, c, a, b, F[f], F[f] + [5.2, 3, 8, 8][f], t, g || [], 'exterior');
  for (const s of [-1, 1]) {
    const g = (a, b) => [min(s * a, s * b), max(s * a, s * b)];
    ext(0, 'z', s * 8.5, cz + 6.1, 18.5, 0.6);
    ext(0, 'z', s * 8.5, chEnd, cz - 6.1, 0.6);
    for (const z of [cz + 6.1, cz - 6.1]) ext(0, 'x', z, s * 8.2, s * 17.7, 0.6);
    ext(0, 'z', s * 17.35, cz - 6.4, cz + 6.4, 0.7);
    ext(0, 'x', 18.45, s * 3.0, s * 11.7, 0.7, [g(3.7, 5.6)]);
    ext(0, 'x', 26.15, s * 3.0, s * 11.7, 0.7, [g(5.68 - aisleDoor[0] / 2, 5.68 + aisleDoor[0] / 2)]);
    ext(0, 'z', s * 11.35, 18.1, 26.5, 0.7);
    ext(0, 'z', s * 3.3, 18.1, 26.2, 0.62);
    for (let i = 0; i < 3; i++) {
      for (const q of [-1, 1])
        nav.wall(
          0,
          s * 5.68 + q * (aisleDoor[0] / 2 + i * 0.2),
          s * 5.68 + q * 1.6,
          0.5,
          4,
          26.5 + i * 0.5,
          27 + i * 0.5,
          'portal'
        );
      nav.wall(0, s * (main[0] / 2 + i * 0.42), s * 3.3, 0.5, 5, 26.2 + i * 0.62, 26.82 + i * 0.62, 'portal');
    }
    for (const z of [...zs.slice(1), ...zc.slice(0, 3)])
      nav.wall(0, s * 8.8, s * 10.5, 0, 6, z - 0.55, z + 0.55, 'buttress');
    for (const x of [3.6, 11.5]) nav.wall(0, s * x - 0.6, s * x + 0.6, 0, 6, 26.5, 28.1, 'buttress');
    nav.wall(0, s * 11.7, s * 13.2, 0, 6, 25.2, 26.4, 'buttress');
  }
  ext(0, 'x', 25.85, -3.3, 3.3, 0.8, [[-main[0] / 2, main[0] / 2]]);
  nav.wall(0, -0.13, 0.13, 0.5, 4, 26.2, 26.75, 'trumeau');
  for (let i = 0; i < n; i++) {
    const a = PI / 2 + (i + 0.5) * da,
      w = 7.6 * tan(da / 2);
    for (let t = -5; t <= 5; t++) {
      const q = (t / 5) * w,
        x = sin(a) * 7.65 + cos(a) * q,
        z = chEnd + cos(a) * 7.65 - sin(a) * q;
      nav.wall(0, x - 0.25, x + 0.25, 0.9, 6, z - 0.25, z + 0.25, 'exterior');
    }
  }

  /* gallery, organ loft, tower rooms */
  for (const s of [-1, 1]) {
    nav.floor(1, [min(s * 3.25, s * 5.95), max(s * 3.25, s * 5.95), xN + 0.1, 18.2], F[1], 'gallery');
    nav.floor(1, [s * 4.65 - 0.6, s * 4.65 + 0.6, 18.0, 18.95], F[1], 'threshold');
    nav.floor(1, [min(s * 2.9, s * 4.1), max(s * 2.9, s * 4.1), 22.55, 23.85], F[1], 'threshold');
    flaggedFloor(k1, nav, 1, s > 0 ? [3.98, 11.02, 18.78, 25.82] : [-11.02, -3.98, 18.78, 25.82], F[1], {
      round: s > 0 ? C : null,
      tag: 'tower room',
      th: 0.2
    });
    const g = (a, b) => [min(s * a, s * b), max(s * a, s * b)];
    nav.wall(1, s * 2.7, s * 3.32, F[1], F[1] + 1, xN, 18.1, 'parapet');
    for (const z of zs) nav.wall(1, s * 2.7, s * 3.4, F[1], F[1] + 2.4, z - 0.3, z + 0.3, 'pier');
    nav.wall(1, s * 5.93, s * 6.2, F[1], F[1] + 2.4, xN, 18.2);
    nav.wall(1, s * 3.2, s * 6, F[1], F[1] + 1, xN - 0.1, xN + 0.12, 'parapet');
    ext(1, 'x', 18.45, s * 3.0, s * 11.7, 0.7, [g(4.05, 5.25)]);
    ext(1, 'x', 26.15, s * 3.0, s * 11.7, 0.7);
    ext(1, 'z', s * 11.35, 18.1, 26.5, 0.7);
    ext(1, 'z', s * 3.45, 18.1, 26.2, 0.7, [[22.55, 23.85]]);
    k1.at(placeAt(0, 0, xN + 0.05), () => {
      for (let i = 0; i < 3; i++) k1.put(parapetPart(), placeAt(s * (3.78 + i * 0.9), 6.6, 0));
      k2.add('timber', chamferBox(2.7, 0.2, 0.2, 0.02), { m: placeAt(s * 4.62, 8.95, 0), uv: 'box' });
    });
    archGarland(k1, placeAt(s * 4.65, 6.6, 18.02, { ry: PI }), 1.2, 2.7);
    archGarland(k1, placeAt(s * 2.98, 6.6, 23.2, { ry: (-s * PI) / 2 }), 1.3, 2.8);
    placeFurniture(k1, nav, 1, 'chest', s * 7.2, F[1], 25.2, PI);
    for (const x of [10.2]) placeFurniture(k1, nav, 1, 'shelf', s * x, F[1], 18.98 + 0.1);
    k1.put(chandelierPart(), placeAt(s * 6.2, 9.1, 22.3, { s: 1.4 }));
    k1.add('iron', new THREE.CylinderGeometry(0.01, 0.01, 3.1, 5), { m: placeAt(s * 6.2, 11.1, 22.3) });
    addRug(k1, s * 5.6, F[1], 21.6, 1.8, 1.2, 1);
    k1.add('lining', extrude(rectPts(0, 0, 7.04, 0.35), [], 0.02), { m: placeAt(s * TX, 6.06, 18.79) });
  }
  placeFurniture(k1, nav, 1, 'bench', 4.35, F[1], 20.4, PI / 2);
  placeFurniture(k1, nav, 1, 'table', -8.2, F[1], 22.3);
  for (const x of [-8.6, -7.8]) {
    placeFurniture(k1, nav, 1, 'chair', x, F[1], 21.55);
    placeFurniture(k1, nav, 1, 'chair', x, F[1], 23.05, PI);
  }
  flaggedFloor(k1, nav, 1, [-3.05, 3.05, 20.35, 25.5], F[1], { tag: 'organ loft', th: 0.22 });
  addBox(k1, 'rib', 6.05, 0.5, 0.3, 0, 6.2, 20.5);
  for (const s of [-1, 1])
    k1.add(
      'rib',
      extrude(
        [
          [0, 0],
          [0, 1.5],
          [1.4, 1.5],
          [0.9, 1.15],
          [0.4, 0.6]
        ],
        [foilPts(0.42, 1.08, 0.24, 4, 0, 4)],
        0.28,
        0.02
      ),
      { m: placeAt(s * 3.0, 4.46, s > 0 ? 20.64 : 20.36, { ry: s > 0 ? PI : 0 }) }
    );
  for (let i = 0; i < 7; i++) k1.put(parapetPart(), placeAt((i - 3) * 0.86, 6.6, 20.45, { s: [0.956, 1, 1] }));
  nav.wall(1, -3.1, 3.1, F[1], F[1] + 1, 20.3, 20.6, 'parapet');
  ext(1, 'x', 25.85, -3.3, 3.3, 0.8);
  k1.put(organPart(), placeAt(0, 6.6, 24.75, { ry: PI }));
  nav.wall(1, -3.0, 3.0, F[1], F[1] + 6, 24.1, 25.4, 'organ');
  nav.wall(1, -0.85, 0.85, F[1], F[1] + 1.3, 23.1, 24.1, 'organ');
  firRope(
    k1,
    [-3, -2, -1, 0, 1, 2, 3].map(x => vec3(x * 0.98, 7.34, 20.3)),
    { tie: 1.45, drape: 0.24, size: 0.8, spacing: 0.2 }
  );
  for (const x of [-1.5, 0, 1.5]) k1.put(bowPart(true), placeAt(x * 0.97, 7.36, 20.24, { ry: PI, s: 0.5 }));
  // bell chamber
  flaggedFloor(k2, nav, 2, [3.98, 11.02, 18.78, 25.82], F[2], { round: C, tag: 'bell chamber', th: 0.2 });
  flaggedFloor(k2, null, 2, [-11.02, -3.98, 18.78, 25.82], F[2], { th: 0.2 });
  for (const s of [-1, 1]) {
    k2.at(placeAt(s * TX, F[2], TZ), () => {
      const bx = s > 0 ? -2.0 : 0;
      for (const z of [-2.2, 2.2])
        for (const x of [-1.25, 1.25]) {
          if (s > 0) addBox(k2, 'timber', 0.26, 3.4, 0.26, bx + x, 1.7, z);
          else addBox(k2, 'timber', 0.3, 4.2, 0.3, x * 1.8, 2.1, z);
        }
      for (const x of [-1.25, 1.25])
        addBox(k2, 'timber', 0.24, 0.26, 4.9, s > 0 ? bx + x : x * 1.8, s > 0 ? 3.5 : 4.3, 0);
      addBox(k2, 'timber', s > 0 ? 2.8 : 5.0, 0.3, 0.3, bx, s > 0 ? 3.75 : 4.55, 0);
      for (const z of [-2.2, 2.2]) addBox(k2, 'timber', s > 0 ? 2.8 : 5, 0.22, 0.22, bx, s > 0 ? 3.3 : 4.1, z);
      k2.put(bellPart(), placeAt(bx, s > 0 ? 1.85 : 1.5, 0, { s: s > 0 ? 0.95 : 1.75 }));
    });
  }
  nav.wall(2, 4.6, 6.5, F[2], F[2] + 3.4, 21.3, 23.3, 'bell');
  for (const z of [20.1, 24.5])
    for (const x of [4.25, 6.75]) nav.wall(2, x - 0.15, x + 0.15, F[2], F[2] + 3.4, z - 0.15, z + 0.15, 'frame');
  ext(2, 'x', 18.45, 3.3, 11.7, 0.7);
  ext(2, 'x', 26.15, 3.3, 11.7, 0.7);
  ext(2, 'z', 3.65, 18.1, 26.5, 0.7);
  ext(2, 'z', 11.35, 18.1, 26.5, 0.7);
  k2.put(lanternPart(), placeAt(9.6, 22.2, 18.8, { s: 0.9 }));
  firRope(
    k2,
    [4.2, 5, 5.8, 6.6].map(x => vec3(x + 0.1, 23.3, 24.66)),
    { tie: 1.2, drape: 0.2, size: 0.7 }
  );
  // viewing platform inside the open octagon
  {
    const q = Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) * PI) / 4,
        r = 2.98 / cos(PI / 8);
      return [sin(a) * r, cos(a) * r];
    });
    k3.add('marble', extrude(q, [circlePts(C.x - TX, TZ - C.z, C.R, 28)], 0.42), {
      m: placeAt(TX, F[3] - 0.42, TZ, { rx: -PI / 2 })
    });
    flaggedFloor(null, nav, 3, [TX - 2.75, TX + 2.75, TZ - 2.75, TZ + 2.75], F[3], {
      round: C,
      hidden: true,
      tag: 'viewing platform'
    });
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      for (const t of [-1.1, -0.55, 0, 0.55, 1.1]) {
        const x = TX + sin(a) * 3.15 + cos(a) * t,
          z = TZ + cos(a) * 3.15 - sin(a) * t;
        nav.wall(3, x - 0.28, x + 0.28, F[3], F[3] + 6, z - 0.28, z + 0.28, 'exterior');
      }
      k3.at(placeAt(TX, F[3], TZ, { ry: a }), () => {
        k3.add(
          'brass',
          taperedTube(
            [
              [-1.15, 1.05, 2.92],
              [1.15, 1.05, 2.92]
            ],
            [0.03, 0.03],
            8,
            0.6
          )
        );
        firRope(
          k3,
          [-1.1, -0.55, 0, 0.55, 1.1].map(x => vec3(x, 1.02, 2.88)),
          { tie: 1.1, drape: 0.14, size: 0.6 }
        );
      });
    }
    k3.put(starTopper(), placeAt(TX, F[3] + 4.6, TZ, { s: 0.55 }));
    k3.add('iron', new THREE.CylinderGeometry(0.01, 0.01, 5.2, 5), { m: placeAt(TX, F[3] + 7.7, TZ) });
    k3.put(lanternPart(), placeAt(TX - 1.1, F[3] + 2.2, TZ - 2.85, { s: 0.9 }));
    placeFurniture(k3, nav, 3, 'bench', TX - 2.2, F[3], TZ + 0.6, PI / 2, undefined);
  }
  // the stair: nave → gallery → bells → platform
  stoneSpiral(k0, nav, {
    ...floorPt(F[0]),
    n: 30,
    rise: 5.7 / 30,
    turns: 3,
    from: 0,
    to: 1,
    garland: true,
    id: 'tower-gallery'
  });
  stoneSpiral(k1, nav, { ...floorPt(F[1]), n: 70, rise: 13.3 / 70, turns: 6, from: 1, to: 2, id: 'tower-bells' });
  stoneSpiral(k2, nav, { ...floorPt(F[2]), n: 57, rise: 10.8 / 57, turns: 5, from: 2, to: 3, id: 'tower-platform' });
  stoneLanding(k1, nav, 1, floorPt(F[1]));
  stoneLanding(k2, nav, 2, floorPt(F[2]));
  stoneLanding(k3, nav, 3, floorPt(F[3]));

  /* platform & west steps */
  const step = (w, d, y, h, z, x = 0) => {
    N.add('ashlar', chamferBox(w, h, d, 0.05), { m: placeAt(x, y, z) });
  };
  step(29, ZF - chEnd + 2, 0.1, 0.5, (ZF + chEnd) / 2 + 0.5);
  step(41.4, 17, 0.09, 0.5, cz);
  N.add('ashlar', frustum(10, 13.2, 13.1, 0.34), { m: placeAt(0, 0, chEnd) });
  for (let i = 0; i < 4; i++) {
    N.add('trim', chamferBox(22 + (3 - i) * 0.9, 0.22, 0.5 + 0.42 * (4 - i), 0.045), {
      m: placeAt(0, 0.11 + i * 0.2, ZF + 2.3 + 0.21 * (4 - i)),
      color: '#b5ad9f'
    });
    for (const s of [-1, 1])
      N.add('snow', pillow(5 - i * 0.5, 0.5, 0.13), {
        m: placeAt(s * (8.6 - i * 0.3), 0.22 + i * 0.2, ZF + 2.55 + 0.42 * (3.4 - i))
      });
  }
  step(22, 3.0, 0.42, 0.84, ZF + 1.1);
  nav.floor(0, [-11, 11, 26.4, 29.5], 0.84, 'steps');
  nav.ramp(-1, 0, [0, 0, 31.15], [0, 0.84, 29.45], 21, { type: 'steps', id: 'west steps' });

  /* assembly */
  const G = new THREE.Group();
  G.name = 'cathedral';
  const bands = bandKit(K, cuts, 'shell'),
    roof = new THREE.Group();
  roof.name = 'roofGroup';
  roof.add(bands.pop());
  bands[0].add(...N.toGroup('platform').children);
  const anchor = (n, p) => {
    const o = new THREE.Object3D();
    o.name = 'anchor:' + n;
    o.position.set(...p);
    G.add(o);
    return o;
  };
  const leaves = [],
    leaf = (x, z, w, h, s, y = SILL + 0.02) => {
      const d = new Kit();
      d.at(placeAt((s * w) / 2, 0, 0), () => {
        d.add('board', chamferBox(w, h, 0.1, 0.01), { m: placeAt(0, h / 2, 0), color: '#7a5638', grain: 1 });
        for (const q of [1, -1])
          d.at(placeAt(0, 0, 0, { ry: q > 0 ? 0 : PI }), () => {
            for (let c = 0; c < 2; c++)
              for (let r = 0; r < 4; r++)
                d.add(
                  'brass',
                  sweep(
                    [
                      [0.02, 0],
                      [0.0, 0.03],
                      [-0.03, 0]
                    ],
                    rectPts((c - 0.5) * w * 0.46, 0.14 + (r * (h - 0.2)) / 4, w * 0.38, (h - 0.2) / 4 - 0.12),
                    { closed: true }
                  ),
                  { m: placeAt(0, 0, 0.05), color: '#8a6a3c' }
                );
            for (const yy of [0.35, 0.72])
              d.add('iron', chamferBox(w * 0.84, 0.06, 0.02, 0.006), { m: placeAt(0, h * yy, 0.06) });
            d.add('brass', new THREE.TorusGeometry(0.085, 0.018, 6, 14), {
              m: placeAt(s * q * w * 0.34, h * 0.46, 0.09)
            });
          });
        d.at(placeAt(0, h * 0.68, 0.07), () => wreath(d, 0.24));
      });
      const g = d.toGroup('doorLeaf');
      g.position.set(x, y, z);
      g.userData.dir = s;
      G.add(g);
      leaves.push(g);
    };
  for (const s of [-1, 1]) {
    leaf((-s * main[0]) / 2, 26.02, main[0] / 2 - 0.03, main[1] - 0.04, s);
    for (const t of [-1, 1])
      leaf(t * 5.68 - (s * aisleDoor[0]) / 2, 26.1, aisleDoor[0] / 2 - 0.015, aisleDoor[1] - 0.04, s);
  }
  const lamp = new THREE.PointLight(0xffc48c, 0, 34, 1.25);
  lamp.name = 'interiorLight';
  G.add(lamp);
  const choir = new THREE.PointLight(0xffb468, 0, 26, 1.3);
  choir.name = 'choirLight';
  choir.position.set(0, 5.4, chEnd + 3.2);
  choir.userData.i = 30;
  G.add(choir);
  const at = (f, x, y, z, i, c = '#ffc48c') =>
    L.push({ floor: f, kind: 'lamp', position: point3(x, y, z), color: c, intensity: i });
  at(0, 0, 6.2, 6.5, 40);
  at(1, 0, 9.5, 14, 46);
  at(2, 7.5, 25.5, 22.3, 26);
  at(3, 7.5, 34.0, 22.3, 24, '#ffcf8a');
  const st = { door: 0 };
  for (const x of [0, -5.68, 5.68])
    nav.trigger(0, 'entrance', x - (x ? 1.1 : 1.7), x + (x ? 1.1 : 1.7), 0.3, 4, 23.6, 29.6, {
      door: x ? (x > 0 ? 'south' : 'north') : 'main'
    });
  G.userData = {
    type: 'cathedral',
    title: 'Cologne Cathedral',
    forward: '+Z',
    anchors: {
      entrance: anchor('entrance', [0, 0, 33]),
      belfryNorth: anchor('belfryNorth', [-TX, 25, TZ]),
      belfrySouth: anchor('belfrySouth', [TX, 25, TZ]),
      plaza: anchor('plaza', [0, 0, 44]),
      altar: anchor('altar', [0, 1.2, cz + 0.4]),
      nativity: anchor('nativity', [-4.2, 0.9, cz]),
      organ: anchor('organ', [0, 6.6, 22.4]),
      lookout: anchor('lookout', [TX, F[3], TZ + 2.2])
    },
    interiorLight: lamp,
    extraLights: [choir],
    lightAnchors: L,
    /** all west doors: 0 closed, 1 open (they swing into the church) */
    setDoorOpen(t) {
      st.door = t = clamp(t);
      for (const g of leaves) g.rotation.y = g.userData.dir * t * 1.5;
    },
    setInteriorLight(v) {
      lamp.intensity = v * (lamp.userData.i || 40);
    },
    state: st
  };
  // route: west door → altar → Nativity → tower stair → gallery → organ loft → bells → viewing platform
  nav.tour = [
    [0, 0, 36],
    [0.72, 0.84, 28.6],
    [0.72, 0.9, 25],
    [0, 0.9, 18.6],
    [0, 0.9, -0.8],
    [-3.3, 0.9, -0.85],
    [0, 0.9, -0.8],
    [0, 0.9, 17.2],
    [4.65, 0.9, 17.2],
    [4.65, 0.9, 19.4],
    [6.4, 0.9, 22.3],
    [7.75, 0.9, 22.3],
    ...helixPath(TOWER_STAIR, F[0], F[1], 3, -PI / 2),
    [6.6, 6.6, 22.3],
    [4.65, 6.6, 21.6],
    [4.65, 6.6, 17.4],
    [4.65, 6.6, 4],
    [4.65, 6.6, 17.4],
    [4.65, 6.6, 23.2],
    [0, 6.6, 22.4],
    [4.65, 6.6, 23.2],
    [6.6, 6.6, 22.3],
    [7.75, 6.6, 22.3],
    ...helixPath(TOWER_STAIR, F[1], F[2], 6, -PI / 2),
    [7.05, 19.9, 22.3],
    [7.1, 19.9, 20.0],
    [10.3, 19.9, 19.8],
    [7.1, 19.9, 20.0],
    [7.05, 19.9, 22.3],
    [7.75, 19.9, 22.3],
    ...helixPath(TOWER_STAIR, F[2], F[3], 5, -PI / 2),
    [6.95, 30.7, 22.3],
    [6.95, 30.7, 24.3],
    [7.6, 30.7, 24.45]
  ];
  const { interiorGroup, floorGroups } = attachNav(G, {
    shell: bands,
    rooms: I.map((k, i) => k.toGroup('rooms' + i)),
    roofGroup: roof,
    levels: F,
    names: ['Nave & choir', 'Gallery & organ loft', 'Bell chamber', 'Viewing platform'],
    nav,
    entrances: [0, -5.68, 5.68].map(x => ({
      position: point3(x, 0.9, 26),
      width: x ? aisleDoor[0] : main[0],
      height: x ? aisleDoor[1] : main[1],
      outside: point3(x, 0.84, 29),
      inside: point3(x || 0.72, 0.9, 24.2)
    })),
    bounds: [
      [
        box3(-8.8, 8.8, 0, 6, chEnd, 18.5),
        box3(-17.7, 17.7, 0, 6, cz - 6.4, cz + 6.4),
        box3(-8, 8, 0, 6, chEnd - 8, chEnd),
        box3(-11.7, 11.7, 0, 6, 18.1, 26.4)
      ],
      [box3(-6, 6, 6, 19, xN, 18.5), box3(-11.7, 11.7, 6, 19, 18.1, 26.5)],
      box3(3.3, 11.7, 19, 30, 18.1, 26.5),
      box3(3.3, 11.7, 30, 41, 18.1, 26.5)
    ]
  });
  G.userData.parts = { floorGroups, roofGroup: roof, interior: interiorGroup, doors: leaves };
  G.userData.setActiveFloor(-1);
  return finishUserData(G);
}

/* ---------- Public API ---------- */
registerFactories({ createCologneCathedral });

/* reached from modules that load before this one */
provide({
  fitOutCathedral
});
