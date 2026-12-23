import * as THREE from 'three';
import { Kit, chamferBox, lathe, lerp, placeAt } from './core/geometry.js';
import { registerFactories } from './core/runtime.js';
import { taperedTube } from './parts/greenery.js';
const { PI, sin, abs, min } = Math;

/** A townsman in wool coat, scarf and bobble hat, 1.82 m to the bobble. Stands at y = 0 and faces +Z.
   userData.step(speed, dt) swings arms and legs for the given walking speed in m/s; call it every frame, 0 = standing */
function createTownsman() {
  const G = new THREE.Group(),
    K = new Kit();
  G.name = 'townsman';
  G.userData = { type: 'character', title: 'Townsman', forward: '+Z' };
  K.indoor = true;
  const coat = '#2c4a5e',
    skin = [1, 0.72, 0.55];
  K.add(
    'fabric',
    lathe(
      [
        [0.0, 0.42],
        [0.215, 0.42],
        [0.2, 0.5],
        [0.17, 0.8],
        [0.165, 1.0],
        [0.185, 1.2],
        [0.17, 1.32],
        [0.08, 1.42],
        [0, 1.43]
      ],
      22
    ),
    {
      m: placeAt(0, 0, 0, { s: [1, 1, 0.74] }),
      color: coat
    }
  );
  K.add('fabric', new THREE.TorusGeometry(0.085, 0.038, 10, 22), {
    m: placeAt(0, 1.425, 0.005, { rx: PI / 2 + 0.1 }),
    color: '#a3231f'
  });
  K.add('fabric', chamferBox(0.085, 0.4, 0.022, 0.008), {
    m: placeAt(0.06, 1.22, 0.14, { rx: -0.06, rz: 0.1 }),
    color: '#a3231f'
  });
  K.add('ceramic', new THREE.SphereGeometry(0.105, 22, 16), {
    m: placeAt(0, 1.57, 0, { s: [0.92, 1.1, 1] }),
    color: skin
  });
  K.add('ceramic', new THREE.SphereGeometry(0.02, 8, 6), { m: placeAt(0, 1.555, 0.108), color: skin });
  K.add(
    'fabric',
    lathe(
      [
        [0.11, 0],
        [0.122, 0.02],
        [0.12, 0.07],
        [0.1, 0.13],
        [0.05, 0.17],
        [0, 0.18]
      ],
      20
    ),
    {
      m: placeAt(0, 1.585, -0.008, { rx: -0.12 }),
      color: '#a3231f'
    }
  );
  K.add('fabric', new THREE.TorusGeometry(0.112, 0.022, 8, 22), {
    m: placeAt(0, 1.6, -0.008, { rx: PI / 2 - 0.12 }),
    color: [1.5, 1.4, 1.25]
  });
  K.add('fabric', new THREE.SphereGeometry(0.036, 12, 8), { m: placeAt(0, 1.78, -0.03), color: [1.5, 1.4, 1.25] });
  for (let i = 0; i < 4; i++)
    K.add('brass', new THREE.SphereGeometry(0.012, 8, 6), { m: placeAt(0, 0.72 + i * 0.16, 0.128 + 0.004 * i) });
  G.add(K.toGroup('body'));
  const limbs = [];
  for (const s of [-1, 1]) {
    const L = new Kit();
    L.indoor = true;
    L.add(
      'fabric',
      taperedTube(
        [
          [0, 0, 0],
          [0, -0.2, 0],
          [0, -0.4, 0]
        ],
        [0.075, 0.065, 0.058],
        10,
        0.3
      ),
      { color: '#3a3430' }
    );
    L.add('paint', chamferBox(0.1, 0.075, 0.24, 0.028), { m: placeAt(0, -0.425, 0.045), color: '#2a1c14' });
    const g = L.toGroup('leg');
    g.position.set(s * 0.085, 0.465, 0);
    G.add(g);
    const A = new Kit();
    A.indoor = true;
    A.add(
      'fabric',
      taperedTube(
        [
          [0, 0, 0],
          [s * 0.03, -0.24, 0],
          [s * 0.03, -0.46, 0.05]
        ],
        [0.062, 0.055, 0.045],
        10,
        0.3
      ),
      {
        color: coat
      }
    );
    A.add('fabric', new THREE.SphereGeometry(0.05, 12, 8), { m: placeAt(s * 0.03, -0.5, 0.06), color: '#a3231f' });
    const a = A.toGroup('arm');
    a.position.set(s * 0.185, 1.3, 0);
    G.add(a);
    limbs.push([g, s], [a, -s]);
  }
  let ph = 0;
  G.userData.step = (v, dt) => {
    ph += v * dt * 4.4;
    const k = min(1, v / 1.6) * 0.62;
    for (const [o, s] of limbs) o.rotation.x = lerp(o.rotation.x, sin(ph) * s * k * (o.name === 'arm' ? 0.7 : 1), 0.5);
    G.children[0].position.y = abs(sin(ph)) * 0.025 * k;
  };
  return G;
}

/* ---------- Public API ---------- */
registerFactories({ createTownsman });
