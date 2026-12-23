import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, Batch, G, MAT, NI, damp } from '../../core/kit.js';
import { colBox } from '../../core/collision.js';
import { Vec } from '../../engine/lighting.js';
import { dom } from '../../world/landmark.js';
import { warmGlow } from '../../world/christmas-tree.js';
import { player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { AC, bell, cardBus, ok } from '../../audio/sound.js';
import { NOTE } from '../../audio/music.js';
import { byDevice, glyph } from '../../ui/device.js';
import { ORGW, choirVoice, orgInit, orgNote } from '../../world/choir.js';
import { STORY, tween, until, wait } from '../clock.js';
import { MOODT, moodTo } from '../mood.js';
import { shot } from '../camera.js';
import { hold, release, say } from '../dialogue.js';
import { spot, unspot } from '../goals.js';
import { closer, converse, stand } from '../blocking.js';
import { save } from '../save.js';
import { at, hohoho } from '../score.js';
import { WAKE } from '../lamplight.js';
import { gain } from '../keepsakes.js';
import { CAST, PROPS } from '../cast.js';
import { memory } from './memories.js';
import { openGoal } from './fawn.js';

/* ----- b · 钟 ----- */
const BELLS = [
  ['E4', 'mi', '#7fb6ff', 0x5b8fe0],
  ['G4', 'sol', '#79d9a4', 0x46b277],
  ['A4', 'la', '#ffd667', 0xe0b040],
  ['B4', 'ti', '#ffa46a', 0xe88346],
  ['C5', 'do', '#ff8a98', 0xe2576a],
  ['D5', 're', '#d0a2ff', 0x9a6be0]
];
export const RIG = { x: 12, z: -51, g: null, b: [], on: false };
const PHRASE = [
    [1, 2, 1, 0],
    [5, 5, 3],
    [4, 4, 1]
  ],
  PH_T = [
    [0, 0.75, 1, 1.5],
    [0, 1, 1.5],
    [0, 1, 1.5]
  ];
export function rigMake() {
  if (RIG.g) return;
  const g = new THREE.Group();
  g.position.set(RIG.x, 0.06, RIG.z);
  PROPS.add(g);
  RIG.g = g;
  const f = new Batch();
  for (const x of [-3.4, 3.4]) {
    f.add(G.box, x, 1.35, 0, 0.2, 2.7, 0.2, 0x7a4a2e);
    f.add(G.box, x, 0.08, 0, 0.5, 0.16, 1.1, 0x6b4028);
    f.add(G.sphL, x, 2.78, 0, 0.2, 0.1, 0.2, 0xf4f7ff);
    f.add(G.box, x * 0.93, 2.42, 0, 0.1, 0.7, 0.1, 0x7a4a2e, { rz: x > 0 ? 0.8 : -0.8 });
  }
  f.add(G.box, 0, 2.66, 0, 7.3, 0.2, 0.2, 0x8a5634);
  f.add(G.box, 0, 2.8, 0, 7.2, 0.09, 0.26, 0xf4f7ff);
  const fm = f.mesh(MAT);
  g.add(fm);
  const prof = [
      [0, 0.5],
      [0.1, 0.5],
      [0.17, 0.44],
      [0.2, 0.3],
      [0.235, 0.14],
      [0.31, 0.02],
      [0.33, 0],
      [0.29, 0],
      [0.2, 0.12],
      [0.16, 0.3],
      [0, 0.42]
    ].map(p => new THREE.Vector2(p[0], p[1])),
    lathe = NI(new THREE.LatheGeometry(prof, 20));
  BELLS.forEach(([n, num, css, col], i) => {
    const h = new THREE.Group(),
      s = 1.42 - i * 0.11;
    h.position.set(-2.6 + i * 1.04, 2.56, 0);
    const b = new Batch();
    b.add(G.cylL, 0, -0.1, 0, 0.018, 0.2, 0.018, 0x4b3a30);
    b.add(lathe, 0, -0.2 - 0.5 * s, 0, s, s, s, 0xd9a441, { glow: 0.06 });
    b.add(G.sphL, 0, -0.24 - 0.5 * s, 0, 0.06, 0.07, 0.06, 0x8a5a24);
    for (const q of [-1, 1]) b.add(G.sphL, q * 0.13, -0.12, 0.05, 0.13, 0.085, 0.05, col, { rz: q * 0.4, glow: 0.12 });
    b.add(G.sphXL, 0, -0.12, 0.08, 0.05, 0.05, 0.05, col);
    const m = b.mesh(MAT);
    m.matrixAutoUpdate = true;
    h.add(m);
    const gl = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlow,
        color: new THREE.Color(css),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0
      })
    );
    gl.position.set(0, -0.2 - 0.3 * s, 0.1);
    gl.scale.setScalar(1.9);
    h.add(gl);
    g.add(h);
    RIG.b.push({ h, gl, sw: 0, k: 0, f: NOTE(n) });
  });
  colBox(RIG.x - 3.6, RIG.z - 0.45, RIG.x + 3.6, RIG.z + 0.45, 'bells');
}
function ring(i, v = 0.16) {
  const b = RIG.b[i];
  b.sw = 1;
  b.k = 1;
  if (ok()) {
    bell(b.f, at(), v, cardBus);
    bell(b.f * 2, at(), v * 0.28, cardBus);
  }
  bellUI[i] && (bellUI[i].classList.add('hit'), setTimeout(() => bellUI[i].classList.remove('hit'), 220));
}
export function rigStep(dt, t) {
  if (!RIG.g) return;
  for (const b of RIG.b) {
    b.sw = damp(b.sw, 0, 1.3, dt);
    b.k = damp(b.k, RIG.glow || 0, 3, dt);
    b.h.rotation.x = Math.sin(t * 9) * 0.34 * b.sw;
    b.gl.material.opacity = b.k * 0.9;
  }
}
const bellsEl = $('#bellpad'),
  bellUI = [];
BELLS.forEach(([n, num, css], i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.setProperty('--c', css);
  b.setAttribute('aria-label', num + ', key ' + (i + 1));
  b.innerHTML = '<b>' + num + '</b><kbd>' + (i + 1) + '</kbd>';
  b.onpointerdown = e => {
    e.preventDefault();
    e.stopPropagation();
    RIG.press && RIG.press(i);
  };
  bellsEl.append(b);
  bellUI.push(b);
});
function bellStage() {
  rigMake();
  const e = CAST.ella;
  stand(e, RIG.x - 4.6, RIG.z + 1.1, 0.5);
  e.quiet = true;
  e.sp = spot({ n: e, r: 3.1, zh: '跟艾拉老师说话', en: 'Talk to Ella', btn: ['说话', 'Talk'], fn: ellaTalk });
}
async function ellaTalk() {
  const e = CAST.ella;
  unspot(e.sp);
  hold();
  converse(e);
  await wait(0.7);
  if (!STORY.done.ellaMet) {
    await say(
      'ella',
      '教堂里的唱诗班正在唱歌。你听见了吗？',
      'The choir is singing in the cathedral right now. Can you hear it?'
    );
    await say(
      'ella',
      '听不见，对吧。灯一灭，调子就丢了。他们只剩下张嘴。',
      'No. Nobody can. When the lights went, the tune went with them. They’re only moving their mouths.'
    );
    closer(e);
    await say(
      'ella',
      '这一排钟记得。可是我教了一辈子的歌，今晚连第一个音都想不起来。',
      'These bells remember. But I’ve taught songs all my life, and tonight I can’t find the first note.'
    );
    await say('glim', '钟在发抖。它们想唱给你听。', 'The bells are trembling. They want to sing it to you.');
    STORY.done.ellaMet = true;
    save();
  }
  shot(
    new Vec(RIG.x, 1.75, RIG.z + (innerWidth < innerHeight ? 12.5 : 8.2)),
    new Vec(RIG.x, innerWidth < innerHeight ? 1.5 : 2.35, RIG.z),
    1.8,
    { sway: 0.02 }
  );
  await wait(1.5);
  await bellGame();
  await wait(0.4);
  closer(e, player, 1.6);
  await say('ella', '……想起来了。是这首。每年都是这首。', '…I remember. It’s this one. It’s always been this one.');
  await memory('voice', () => converse(e, 0));
  await gain('voice');
  if (ok()) hohoho();
  player.happyT = 3;
  lampBlink();
  await say('you', '呵。……呵呵呵？', 'Ho. …Ho ho ho?');
  await say(
    'glim',
    '再来一次！你笑的时候，旁边的灯亮了一下。',
    'Do that again! When you laughed, the lamp beside you flickered on.'
  );
  bellsHome();
  release();
  save();
  openGoal();
}
/* the street lamp closest to you answers, once */
function lampBlink() {
  let s = null,
    bd = 1e9;
  for (const q of WAKE.src) {
    const d = Math.hypot(q.p.x - player.x, q.p.z - player.z);
    if (d < bd) {
      bd = d;
      s = q;
    }
  }
  sparkle(s.p.x, s.p.y + 0.4, s.p.z, 14, [1, 0.8, 0.4]);
  tween(2.2, u => {
    s.on = Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u);
  });
}
function bellsHome() {
  CAST.ella.quiet = false;
  RIG.glow = 0.25;
}
async function bellGame() {
  RIG.on = true;
  bellsEl.hidden = false;
  const tip = $('#bellTip');
  let miss = 0;
  const play = async (r, slow = 1) => {
    bellsEl.classList.add('listen');
    tip.innerHTML = '听 · <em>Listen</em>';
    await wait(0.5);
    let t = 0;
    for (let k = 0; k < PHRASE[r].length; k++) {
      await wait((PH_T[r][k] - t) * 0.86 * slow);
      t = PH_T[r][k];
      ring(PHRASE[r][k]);
    }
    await wait(0.75);
    bellsEl.classList.remove('listen');
  };
  let queue = [];
  RIG.press = i => {
    if (!bellsEl.classList.contains('listen')) queue.push(i);
  };
  const mode = {
    key: e => {
      const d = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (d && !e.repeat) {
        RIG.press(+d[1] - 1);
        return true;
      }
      return false;
    }
  };
  STORY.mode = mode;
  for (let r = 0; r < PHRASE.length; r++) {
    for (let win = false; !win;) {
      await play(r, miss > 2 ? 1.25 : 1);
      tip.innerHTML =
        '轮到你了 · <em>Your turn</em> <span>' +
        (r + 1) +
        ' / 3</span>' +
        byDevice({
          keys: '<small>从左到右，按数字键 1–6 · Keys 1–6, left to right</small>',
          touch: '',
          pad: '<small>左右选钟，' + glyph('act') + ' 敲响 · Choose left or right, then ring</small>'
        });
      queue = [];
      let k = 0,
        bad = false;
      while (k < PHRASE[r].length && !bad) {
        if (miss > 1) bellUI[PHRASE[r][k]].classList.add('hint');
        await until(() => queue.length || STORY.fast);
        const i = STORY.fast ? PHRASE[r][k] : queue.shift();
        bellUI.forEach(b => b.classList.remove('hint'));
        ring(i);
        if (i === PHRASE[r][k]) k++;
        else bad = true;
      }
      if (bad) {
        miss++;
        await wait(0.5);
        tip.innerHTML = '没关系，再听一遍 · <em>That’s all right. Listen again</em>';
        await wait(1);
      } else {
        win = true;
        sparkle(RIG.x, 2.4, RIG.z + 0.4, 24, [1, 0.85, 0.45]);
        await wait(0.7);
      }
    }
  }
  STORY.mode = null;
  RIG.press = null;
  bellsEl.hidden = true;
  RIG.on = false;
  /* all the phrases together, and the choir finds its voice */
  orgInit();
  STORY.org = 0.55;
  const all = [
    [1, 0],
    [2, 0.75],
    [1, 1],
    [0, 1.5],
    [1, 3],
    [2, 3.75],
    [1, 4],
    [0, 4.5],
    [5, 6],
    [5, 7],
    [3, 7.5],
    [4, 9],
    [4, 10],
    [1, 10.5]
  ];
  RIG.glow = 0.4;
  if (AC) {
    const b = 0.66,
      t0 = at() + 0.15;
    if (ok())
      for (const [i, q] of all) {
        const f = RIG.b[i].f;
        orgNote(f, t0 + q * b, b * 1.3, 0.07, ORGW.flute);
        choirVoice(f, t0 + q * b, b * 1.4, 0.05);
        choirVoice(f / 2, t0 + q * b, b * 1.4, 0.03);
      }
  }
  shot(new Vec(RIG.x - 9, 1.4, RIG.z + 13), new Vec(0, 19, dom.position.z + 26), 7.5);
  let t = 0;
  for (const [i, q] of all) {
    await wait((q - t) * 0.66);
    t = q;
    ring(i, 0.09);
  }
  moodTo({ glow: Math.max(MOODT.glow, 0.3) });
  await wait(1.6);
}

/* reached from modules that load before this one */
provide({
  bellStage
});
