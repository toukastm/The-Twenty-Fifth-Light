/* Everything that opens over the town: letters, the journal, places, help, the quiet pause. While one of them is open the
   keyboard (and a pad) belongs to the topmost: Esc closes it, Tab and the arrows stay inside it, and the game hears nothing.
   When none is open, Esc opens the pause. */
import { late } from '../core/late.js';
import { live } from '../core/live.js';
import { canvas } from '../engine/renderer.js';
import { DEVICE } from './device.js';

const all = [];
/* layer(element, { z, close, key, read }): `close` is missing where an answer is needed first; `key` also closes it;
   `read` leaves the arrows to scrolling */
export function layer(el, o) {
  const l = { el, ...o };
  all.push(l);
  new MutationObserver(() => (el.hidden ? left() : entered(l))).observe(el, { attributeFilter: ['hidden'] });
}
export function topLayer() {
  let top = null;
  for (const l of all) if (!l.el.hidden && (!top || l.z > top.z)) top = l;
  return top;
}
/* the story is about to take the floor: put away whatever can be put away */
export function closeLayers() {
  for (const l of all) if (!l.el.hidden && l.close && !l.keep) l.el.hidden = true;
}

/* ---------- focus ---------- */
const FOCUSABLE = 'button:not(:disabled), input, [tabindex="0"]';
const inside = l => [...l.el.querySelectorAll(FOCUSABLE)].filter(e => e.offsetParent);
function entered(l) {
  if (DEVICE.kind === 'touch' || topLayer() !== l) return;
  const first = l.el.querySelector('[data-first]') || (l.read && l.el.querySelector('.paper')) || inside(l)[0];
  first?.focus({ preventScroll: true });
}
function left() {
  const l = topLayer();
  if (l) entered(l);
  else if (live.started) canvas.focus({ preventScroll: true });
}
export function moveFocus(l, dx, dy) {
  const list = inside(l),
    now = document.activeElement;
  if (!list.length) return;
  if (!list.includes(now)) return list[0].focus();
  const a = now.getBoundingClientRect(),
    ax = a.left + a.width / 2,
    ay = a.top + a.height / 2;
  let best = null,
    bd = 1e9;
  for (const e of list) {
    if (e === now) continue;
    const b = e.getBoundingClientRect(),
      x = b.left + b.width / 2 - ax,
      y = b.top + b.height / 2 - ay,
      along = x * dx + y * dy,
      across = Math.abs(x * dy) + Math.abs(y * dx);
    if (along < 4) continue;
    const d = along + across * 2.4;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  best?.focus();
}
const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export const back = () => {
  const l = topLayer();
  if (l) l.close ? l.close() : late.pause(true);
  else if (!late.bgmEl.hidden) late.toggleBgm(false);
  else if (live.started) late.pause(true);
};
addEventListener(
  'keydown',
  e => {
    const l = topLayer(),
      stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
    if (e.code === 'Escape') {
      if (!l && !live.started) return;
      stop();
      if (e.target?.tagName === 'INPUT') e.target.blur();
      else if (!e.repeat) back();
      return;
    }
    if (!l) return;
    if (e.code === l.key && !e.repeat) {
      stop();
      return l.close();
    }
    if (e.code === 'Tab') {
      const list = inside(l),
        i = list.indexOf(document.activeElement);
      stop();
      return list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus();
    }
    if (e.target?.tagName === 'INPUT') return; // the field has its own ideas about keys
    if (ARROW[e.code] && !l.read) {
      stop();
      return moveFocus(l, ...ARROW[e.code]);
    }
    if (e.code === 'KeyM' || e.code === 'KeyP') return;
    /* Space and Enter press the button that has the focus by themselves, if a real hand pressed them */
    if (!e.repeat && (e.code === 'KeyE' || (!e.isTrusted && ['Space', 'Enter'].includes(e.code)))) {
      const at = document.activeElement;
      (l.el.contains(at) && at.tagName === 'BUTTON' ? at : inside(l).find(q => q.tagName === 'BUTTON'))?.click();
    }
    e.stopImmediatePropagation();
  },
  true
);
