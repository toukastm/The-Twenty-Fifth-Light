/* What is in the player's hands right now. A laptop with a touch screen, a phone with a pad: the last thing used decides,
   and every prompt names its keys. */
import { provide } from '../core/late.js';

export const DEVICE = { kind: matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys', family: 'xbox' };
const watchers = [];
export const onDevice = f => watchers.push(f);
export function useDevice(kind, family = DEVICE.family) {
  if (DEVICE.kind === kind && DEVICE.family === family) return;
  DEVICE.kind = kind;
  DEVICE.family = family;
  document.body.classList.toggle('touch', kind === 'touch');
  for (const f of watchers) f(kind);
}
document.body.classList.toggle('touch', DEVICE.kind === 'touch');

const PAD = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', menu: '☰', view: '⧉' },
  ps: { a: '✕', b: '○', x: '□', y: '△', menu: '☰', view: '▭' },
  nintendo: { a: 'B', b: 'A', x: 'Y', y: 'X', menu: '+', view: '−' }
};
/* one action, as it is called on each device: [keyboard, pad]. Fingers need no name for it */
const ACTS = {
  act: ['E', 'a'],
  go: ['Space', 'a'],
  jump: ['Space', 'a'],
  wave: ['Q', 'x'],
  book: ['J', 'y'],
  help: ['H', 'y'],
  back: ['Esc', 'b'],
  menu: ['Esc', 'menu'],
  places: ['G', 'view']
};
/* <kbd>E</kbd>, or the button on the pad, or nothing for a thumb */
export function glyph(act) {
  const [key, pad] = ACTS[act];
  if (DEVICE.kind === 'touch') return '';
  return DEVICE.kind === 'pad'
    ? '<kbd class="pad">' + PAD[DEVICE.family][pad] + '</kbd>'
    : '<kbd>' + key + '</kbd>';
}
/* pick the wording for the device in use: byDevice({ keys, touch, pad }); a pad falls back to the keyboard's words */
export const byDevice = o => o[DEVICE.kind] ?? o.keys;

addEventListener('pointerdown', e => useDevice(e.pointerType === 'mouse' ? 'keys' : 'touch'), true);
addEventListener(
  'pointermove',
  e => {
    if (e.pointerType === 'mouse' && DEVICE.kind === 'pad' && Math.abs(e.movementX) + Math.abs(e.movementY) > 3)
      useDevice('keys');
  },
  true
);
addEventListener('keydown', e => e.isTrusted && useDevice('keys'), true); // a pad speaks through made-up key presses

/* reached from modules that load before this one */
provide({
  glyph,
  byDevice
});
