/* A paper town for tools/lab/listen.mjs: just enough of the modules that foley.js and ambience.js look at to walk about in
   the dark, so their sound can be rendered without loading the real thing. Positions are the real ones where it matters. */
import { late } from '../../src/core/late.js';
import { live } from '../../src/core/live.js';

export const camera = { matrixWorld: { elements: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) } },
  perf = { tier: 0 },
  A = { uniforms: { uWind: { value: 0.6 } } };
export const pavement = (x, z) => {
  if (Math.hypot(x, z) < 23.9) return 0.03;
  if (Math.abs(x) < 7.2 && z > 0 && z < 124) return Math.abs(x) > 5 ? 0.185 : 0.09;
  return Math.hypot(x - 32, z - 31) < 7.2 ? 0.071 : 0;
};
export const STALLS = [0, 1, 2, 3].map(k => ({
    x: 14 * Math.cos(Math.PI / 4 + (k * Math.PI) / 2),
    z: 14 * Math.sin(Math.PI / 4 + (k * Math.PI) / 2)
  })),
  POND = { x: 32, z: 31, r: 7.2 },
  GAZEBO = { x: -32, z: 93 };
const house = (type, x, z) => ({
  type,
  special: true,
  x,
  z,
  ry: 0,
  doorK: 0,
  doorPos: { x, y: 0.3, z: z + 5 },
  asset: {
    userData: {
      floorLevels: [0.8],
      wallColliders: [{ tag: 'hearth', floor: 0, box: { min: { x: -3, y: 0.8, z: -3 }, max: { x: -2, y: 2, z: -2 } } }]
    }
  }
});
export const HOUSES = [house('toys', -26, 30), house('bakery', 11, 40)],
  cathedral = { isDom: true, x: 0, z: -99.5, doorK: 0 },
  ALL_BUILDINGS = [...HOUSES, cathedral];
export const NPCS = [];
export const BUS = { x: -64, z: 0, speed: 0 };
export const player = { x: 0, y: 0, z: 60, speed: 0, phase: 0 },
  P = { active: null, house: null, dom: false, onIce: false, base: 0, baseShow: 0, floor: -1, region: null };
Object.assign(late, {
  STORY: { on: false, free: true, flow: 1, lock: 0, phase: 'free', done: {}, org: 0 },
  MOOD: { bulb: 1, lamp: 1 },
  TOUR: { phase: 'idle', pos: { x: 0, y: 0, z: 0 }, cam: false },
  ALT: null,
  musicTick() {},
  soundUI() {}
});
Object.assign(live, { started: true, FP: false });
for (const id of ['dlg', 'cap', 'letter', 'note', 'journal', 'guest', 'bag'])
  if (!document.getElementById(id)) {
    const e = document.createElement('div');
    e.id = id;
    e.hidden = true;
    document.body.append(e);
  }
