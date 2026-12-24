import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { canvas } from '../engine/renderer.js';
import { P, player } from '../player/input.js';
import { chime } from '../audio/sound.js';
import { nearest } from '../characters/behaviour.js';
import { glyph } from '../ui/device.js';
import { TOUR } from '../spectacle/spectacle.js';
import { STORY } from './clock.js';
import { TALK, dZh, dlg, pickMark, pickNow, sayNext } from './dialogue.js';

/* ---------- goals, prompts, and the hook the talk key goes through ---------- */
const goalEl = $('#goal');
export function setGoal(zh, en, at = null, o = {}) {
  STORY.goal = zh ? { zh, en, at, o } : null;
  goalEl.hidden = !zh;
  if (!zh) return;
  goalEl.innerHTML =
    '<i></i><div><b>' +
    zh +
    '</b><small>' +
    en +
    '</small></div>' +
    (o.btn ? '<button type="button" aria-label="' + o.label + '">' + o.btn + '</button>' : '');
  if (o.btn)
    goalEl.querySelector('button').onclick = e => {
      e.stopPropagation();
      o.fn();
    };
  goalEl.classList.remove('new');
  void goalEl.offsetWidth;
  goalEl.classList.add('new');
  late.PATHS.t = 0;
}
export const goalPoints = () => {
  const g = STORY.goal;
  if (!g || !g.at) return [];
  const a = typeof g.at === 'function' ? g.at() : g.at;
  return a ? (Array.isArray(a) ? a : [a]).map(q => (q.c ? { x: q.c.x, z: q.c.z } : q)) : [];
};
/* spot: something the player can walk up to and press E on. {x,z | n (npc), r, zh, en, btn:[zh,en], fn, if} */
export function spot(o) {
  o.r = o.r || 2.4;
  STORY.spots.push(o);
  return o;
}
export const unspot = o => {
  const i = STORY.spots.indexOf(o);
  if (i >= 0) STORY.spots.splice(i, 1);
};
export function findSpot() {
  if (STORY.lock || TOUR.lock || !STORY.on) return null;
  let b = null,
    bd = 1e9;
  for (const s of STORY.spots) {
    if (s.if && !s.if()) continue;
    const x = s.n ? s.n.c.x : s.x,
      z = s.n ? s.n.c.z : s.z;
    if (s.n ? (s.n.house || null) !== P.house : (s.house || null) !== P.house) continue;
    if (s.n && s.n.house && P.floor !== 0) continue;
    const d = Math.hypot(x - player.x, z - player.z);
    if (d < s.r && d < bd) {
      bd = d;
      b = s;
    }
  }
  return b;
}
function storyPrompt() {
  const s = STORY.near;
  if (s) return glyph('act') + s.zh + '<small>' + s.en + '</small>';
  if (late.canGive(nearest))
    return glyph('act') + '跟' + nearest.name[0] + '说话<small>Talk to ' + nearest.name[1] + '</small>';
  return STORY.on && !STORY.free ? '' : null;
}
function storyBtn() {
  const s = STORY.near;
  return s ? (s.btn ? s.btn[0] + '<span>' + s.btn[1] + '</span>' : '看看<span>Look</span>') : null;
}
function storyAct() {
  const s = STORY.near;
  if (!s || STORY.lock) return false;
  chime();
  s.fn(s);
  return true;
}

/* ---------- keys while a conversation or a mini-game has the floor ---------- */
addEventListener(
  'keydown',
  e => {
    if (STORY.typing) return;
    const stop = () => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    if (TALK.open) {
      if (TALK.pick) {
        const d = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
        if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ArrowRight') pickMark((TALK.sel + 1) % TALK.len);
        else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowLeft')
          pickMark((TALK.sel + TALK.len - 1) % TALK.len);
        else if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') && !e.repeat) pickNow(TALK.sel);
        else if (d && +d[1] <= TALK.len) pickNow(+d[1] - 1);
        return stop();
      }
      if (['Space', 'KeyE', 'Enter'].includes(e.code) && !e.repeat) sayNext();
      if (e.code !== 'KeyM' && e.code !== 'KeyP') return stop();
    }
    if (STORY.mode && STORY.mode.key && STORY.mode.key(e)) return stop();
    if (STORY.lock && live.started && !['KeyM', 'KeyP'].includes(e.code)) {
      if (STORY.mode && STORY.mode.pass) return;
      return stop();
    }
    if (STORY.on && live.started && e.code === 'KeyJ' && !e.repeat) {
      late.toggleJournal(true);
      return stop();
    }
  },
  true
);
dlg.addEventListener('pointerdown', e => {
  e.stopPropagation();
  if (!TALK.pick) sayNext();
});
canvas.addEventListener(
  'pointerdown',
  e => {
    if (TALK.open && !TALK.pick) {
      e.stopImmediatePropagation();
      sayNext();
    }
  },
  true
);

export function uiStep(dt) {
  if (TALK.open && !TALK.pick) {
    if (TALK.n < TALK.full.length) {
      TALK.t += dt;
      const n = Math.min(TALK.full.length, Math.floor(TALK.t * 24));
      if (n !== TALK.n) {
        TALK.n = n;
        dZh.textContent = TALK.full.slice(0, n);
      }
      if (TALK.c) TALK.c.talkT = Math.max(TALK.c.talkT, 0.14);
      if (n >= TALK.full.length) dlg.classList.add('full');
    } else {
      TALK.hold += dt;
      if (STORY.fast && TALK.hold > 0.12) sayNext();
    }
  }
}

/* reached from modules that load before this one */
provide({
  goalPoints,
  storyPrompt,
  storyBtn,
  storyAct,
  uiStep
});
