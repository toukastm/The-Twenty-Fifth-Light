import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import { FINALE_AT } from '../config/card.js';
import { $, clamp } from '../core/kit.js';
import { camera, canvas } from '../engine/renderer.js';
import { STAR } from '../world/christmas-tree.js';
import { LANGS } from '../characters/lines.js';
import { NPCS } from '../characters/townsfolk.js';
import { layer, topLayer } from './layers.js';
import { wishSound } from '../audio/sound.js';
import { toggleBgm } from '../audio/music.js';

/* ---------- UI: bubbles, toasts, map, letter ---------- */
export const bubLayer = $('#bubbles'),
  ACTIVE = new Set();
export function showBubble(n, l) {
  if (!n.bub) {
    const el = document.createElement('div'),
      mk = (t, p) => {
        const e = document.createElement(t);
        p.appendChild(e);
        return e;
      };
    el.className = 'bub';
    const b = mk('b', el);
    n.bubEl = { name: mk('span', b), tag: mk('i', b), main: mk('p', el), sub: mk('p', el), sub2: mk('p', el) };
    n.bubEl.sub2.className = 'zhs';
    bubLayer.appendChild(el);
    n.bub = el;
  }
  const el = n.bub,
    E = n.bubEl,
    lang = n.lang || 'zh',
    subZh = lang === 'en';
  E.name.textContent = n.label || '';
  E.tag.textContent = (LANGS[lang] || LANGS.zh).tag;
  E.main.className = lang === 'zh' ? 'zh' : 'lat';
  E.main.textContent = l[0];
  E.sub.className = subZh ? 'zhs' : 'en';
  E.sub.textContent = l[1];
  E.sub2.textContent = l[2] || ''; // the story's French, German and Danish lines carry a Chinese subtitle as well
  E.sub2.hidden = !l[2];
  n.bubT = Math.max(5.2, 2.2 + (lang === 'zh' ? l[0].length * 0.16 : l[0].length * 0.06));
  n.bubW = 0;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  ACTIVE.add(n);
  if (ACTIVE.size > 3) {
    let o = null;
    for (const a of ACTIVE) if (a !== n && (!o || a.bubT < o.bubT)) o = a;
    if (o) {
      o.bubT = 0;
    }
  }
}
const _bp = new THREE.Vector3();
let toastBox = null;
const taken = []; // where this frame's bubbles stand: x, bottom, half width, height, four numbers each
/* the counters, the goal and the map step aside for nobody, so the bubbles keep clear of them: the ones in the corners are
   passed on the inside, the goal in the middle is one more thing that takes up room */
const goalEl = $('#goal'),
  corners = { left: 0, leftEnd: 0, right: 0, rightEnd: 0 };
let goalBox = null,
  fixedT = 0,
  measuredCine = false;
function measureFixed(cine) {
  const l = $('#hudL').getBoundingClientRect(),
    r = $('#mini').getBoundingClientRect();
  corners.left = l.right + 6;
  corners.leftEnd = cine || !l.width ? 0 : l.bottom + 6;
  corners.right = r.left - 6;
  corners.rightEnd = cine || !r.width ? 0 : r.bottom + 6;
  goalBox = cine ? null : goalEl.getBoundingClientRect();
}
/* the next free place for a bubble h high whose tail is at y, looking upwards (-1) or downwards (1); NaN if there is none */
function settle(x, y, hw, h, top, low, way) {
  for (let turn = 0; turn < 8; turn++) {
    let i = 0;
    while (
      i < taken.length &&
      !(Math.abs(x - taken[i]) < hw + taken[i + 2] && y > taken[i + 1] - taken[i + 3] && y - h < taken[i + 1])
    )
      i += 4;
    if (i >= taken.length) return y;
    y = way < 0 ? taken[i + 1] - taken[i + 3] - 6 : taken[i + 1] + h + 6;
    if (y - h < top || y > low) return NaN;
  }
  return NaN;
}
export function updateBubbles(dt) {
  const W = innerWidth,
    H = innerHeight;
  taken.length = 0;
  if (live.toastT > 0) {
    if (!toastBox) toastBox = $('#toast').getBoundingClientRect();
    taken.push(W / 2, toastBox.bottom, toastBox.width / 2, toastBox.height);
  } else toastBox = null;
  if (!ACTIVE.size) {
    fixedT = 0;
    return;
  }
  const cine = document.body.classList.contains('cine'),
    top = cine ? H * 0.085 + 8 : 10; // below the black bar of a scene
  if ((fixedT -= dt) <= 0 || cine !== measuredCine) {
    fixedT = 0.4;
    measuredCine = cine;
    measureFixed(cine);
  }
  if (goalBox?.width) taken.push(goalBox.x + goalBox.width / 2, goalBox.bottom, goalBox.width / 2, goalBox.height);
  for (const n of ACTIVE) {
    n.bubT -= dt;
    const el = n.bub;
    if (n.bubT <= 0 || !n.c.root.visible) {
      el.classList.remove('on');
      ACTIVE.delete(n);
      continue;
    }
    _bp.set(n.c.x, n.c.y + (n.c.lift || 0) + 2.25 * n.c.scale + 0.25, n.c.z).project(camera);
    if (_bp.z > 1) {
      el.style.opacity = 0;
      continue;
    }
    if (!n.bubW) {
      n.bubW = el.offsetWidth || 200;
      n.bubH = el.offsetHeight || 80;
    }
    const hw = n.bubW / 2 + 8;
    let over = clamp((-_bp.y * 0.5 + 0.5) * H, n.bubH + top, H - 10),
      from = over - n.bubH < corners.leftEnd ? corners.left + hw : hw,
      to = over - n.bubH < corners.rightEnd ? corners.right - hw : W - hw;
    if (from > to) {
      // a telephone held upright: no way between the corners, so below them
      over = Math.max(over, corners.leftEnd + n.bubH, corners.rightEnd + n.bubH);
      from = hw;
      to = W - hw;
    }
    const x = clamp((_bp.x * 0.5 + 0.5) * W, from, to);
    /* two people close together: the one who spoke later stands above the first, or a little below where the screen ends.
       Where there is no room the words wait their turn, though not for ever, so that they never cover the people */
    let y = settle(x, over, hw, n.bubH, top, H - 10, -1);
    if (Number.isNaN(y)) y = settle(x, over, hw, n.bubH, top, Math.min(H - 10, over + 90), 1);
    if (Number.isNaN(y)) {
      el.style.opacity = 0;
      n.bubT += dt * 0.6;
      continue;
    }
    el.style.opacity = '';
    taken.push(x, y, hw, n.bubH);
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
  }
}
live.toastT = 0;
export function toast(html, ms) {
  const t = $('#toast');
  t.innerHTML = html;
  t.classList.add('on');
  toastBox = null;
  live.toastT = (ms || 2600) / 1000;
}
const wEl = $('#wcount'),
  wTot = $('#wtotal');
export function updateHUD() {
  wEl.textContent = live.wishes;
  wTot.textContent = live.finaleDone ? NPCS.length : FINALE_AT;
}
export function onWish(n) {
  live.wishes++;
  updateHUD();
  const pill = $('#wish');
  pill.classList.remove('bump');
  void pill.offsetWidth;
  pill.classList.add('bump');
  wishSound();
  const nm = n.label ? n.label.split(' · ') : ['', ''];
  if (live.wishes < FINALE_AT)
    toast(
      `<span class="zh">收到一份祝福 ${live.wishes}/${FINALE_AT}</span><span class="en">A wish from ${nm[1] || 'a friend'}</span>`,
      2400
    );
  else if (live.wishes === FINALE_AT) setTimeout(finale, 1200);
  else if (live.wishes === NPCS.length)
    toast(`<span class="zh">全镇的祝福都收到了！</span><span class="en">You've met everyone in town!</span>`, 4200);
  else
    toast(
      `<span class="zh">又一份祝福 ${live.wishes}/${NPCS.length}</span><span class="en">One more wish</span>`,
      1800
    );
}
function finale() {
  if (late.TOUR.lock || late.STORY.lock || late.ALT || document.hidden) {
    setTimeout(finale, 350);
    return;
  }
  live.finaleDone = true;
  late.save();
  updateHUD();
  live.fwT = 38;
  live.fwNext = 0.2;
  live.cinT = 14;
  STAR.userData.flare = 6;
  setTimeout(() => {
    $('#letterRest').textContent = NPCS.length - live.wishes;
    $('#letter').hidden = false;
    requestAnimationFrame(() => $('#letter').classList.add('on'));
  }, 8000);
  $('#bFire').hidden = false;
}
const letterEl = $('#letter');
$('#letterClose').addEventListener('click', () => {
  letterEl.classList.remove('on');
  setTimeout(() => (letterEl.hidden = true), 500);
});
$('#bFire').addEventListener('click', () => {
  live.fwT = Math.max(live.fwT, 20);
  live.fwNext = 0;
  live.cinT = 14;
});
const helpEl = $('#help');
export function toggleHelp(v = helpEl.hidden) {
  late.navMenu.hidden = true;
  toggleBgm(false);
  helpEl.hidden = !v;
  if (v) late.helpUI();
}
$('#helpClose').onclick = () => toggleHelp(false);
helpEl.addEventListener('pointerdown', e => {
  if (e.target === helpEl) toggleHelp(false);
});
layer(letterEl, { z: 26, read: true, close: () => $('#letterClose').click() });
layer(helpEl, { z: 34, key: 'KeyH', close: () => toggleHelp(false) });
/* a clicked tool must not keep the focus, or the next jump would press it again */
$('#hud').addEventListener('click', e => e.detail && !topLayer() && canvas.focus());
$('#bMute').addEventListener('click', e => {
  e.stopPropagation();
  toggleBgm();
});

/* minimap: centred on the player, 70 m around her (tap it for the whole town); landmarks stay pinned to the rim when off the map */

/* reached from modules that load before this one */
provide({
  toast,
  toggleHelp
});
