/* What the night does by itself: gusts of wind, the drift of the clouds, moonlight on the mountains, and the northern
   lights, which belong to the story. Everything here is a number that other things read:
     A.uniforms.uWind     0 … 1, how hard it blows. Trees lean on it, the snow is carried by it, the sound follows it
     skyUniforms.flow     1, or 0 while the town's clock is stopped: then the clouds stand still and no star twinkles
     skyUniforms.aurora   0 … 1, how brightly the northern lights burn */
import { late } from '../../core/late.js';
import { live } from '../../core/live.js';
import { damp, lerp } from '../../core/kit.js';
import { TICKS } from '../../core/culling.js';
import { scene } from '../map.js';
import { A, hemi, moonL } from '../../engine/lighting.js';
import { rangeUniforms } from '../terrain/range.js';

/* ---------- the northern lights ----------
   None in the dark town, a breath of them over a lit one, and the whole sky once the star is back on the tree. A chapter
   may take them in hand with auroraTo(level, speed) and give them back with auroraTo(null). */
export const AURORA = { level: 0, asked: null, speed: 0.35, faint: 0.24, full: 0.95 };
export const auroraTo = (level, speed = 0.35) => {
  AURORA.asked = level;
  AURORA.speed = speed;
};
function auroraWanted() {
  if (AURORA.asked !== null) return AURORA.asked;
  const star = late.MOOD.star,
    S = late.STORY;
  return star * star * (S.on && S.done.star ? AURORA.full : AURORA.faint);
}

/* ---------- wind ---------- */
export const WIND = { calm: 0.46, k: 1, x: 0, z: 0 };
/* three slow waves that seldom agree: mostly a light air, now and then a gust that is over in seconds */
const gust = t => {
  const a = Math.sin(t * 0.21) * 0.5 + Math.sin(t * 0.083 + 2.1) * 0.35 + Math.sin(t * 0.47 + 0.7) * 0.28;
  return a > 0.35 ? Math.min(1, (a - 0.35) * 1.5) : 0;
};
let clock = 0;
/* pixels are lit in units of π: these are what a white wall in the town would send back */
const PER = 1 / Math.PI;
function night(dt) {
  const S = late.STORY,
    M = late.MOOD,
    flow = S.on ? S.flow : 1;
  clock += dt * flow;
  WIND.k = damp(WIND.k, flow, 1.6, dt);
  const blow = WIND.k * (WIND.calm + 0.54 * gust(clock)),
    turn = -0.5 + 0.35 * Math.sin(clock * 0.031);
  WIND.x = Math.cos(turn) * blow;
  WIND.z = Math.sin(turn) * blow;
  A.uniforms.uWind.value = live.wind = 0.05 + 0.95 * blow;
  A.skyUniforms.flow.value = WIND.k;

  AURORA.level = damp(AURORA.level, auroraWanted(), AURORA.speed, dt);
  A.skyUniforms.aurora.value = AURORA.level * (0.86 + 0.14 * Math.sin(clock * 0.13));

  /* the mountains stand in the same light as the town, a little thinner for the distance it has come */
  const R = rangeUniforms,
    e = scene.environmentIntensity;
  R.moonC.value.copy(moonL.color).multiplyScalar(moonL.intensity * PER * 1.02);
  R.skyC.value.copy(hemi.color).multiplyScalar(hemi.intensity * PER * 0.62);
  R.skyC.value.r += 0.014 * e;
  R.skyC.value.g += 0.022 * e;
  R.skyC.value.b += 0.062 * e;
  R.gndC.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity * PER * 0.6);
  R.lampC.value.setRGB(0.05, 0.027, 0.012).multiplyScalar(M.lamp);
  R.hearth.value = lerp(0, 1, M.glow);
}
TICKS.push(night);

/* an owl keeps to the big timber behind the west gate */
(live.soundSpots ||= []).push({ kind: 'owl', x: -139, y: 11, z: 27 });
