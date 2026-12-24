import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { graphicsMode, perf } from '../engine/renderer.js';
import { toggleMute } from '../audio/music.js';

/* ---------- picture quality and sound, in Help: reachable by touch in the story and out of it ---------- */
function qualityUI() {
  for (const b of document.querySelectorAll('#qSet [data-q]')) {
    const on = +b.dataset.q === perf.mode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
}
for (const b of document.querySelectorAll('#qSet [data-q]'))
  b.onclick = e => {
    e.stopPropagation();
    graphicsMode(+b.dataset.q);
  };
function soundUI() {
  const b = $('#hMute'),
    f = $('#fMute');
  b.classList.toggle('on', live.muted);
  b.setAttribute('aria-pressed', live.muted);
  b.innerHTML = (live.muted ? '已静音' : '声音开着') + '<small>' + (live.muted ? 'Muted' : 'Sound on') + '</small>';
  f.classList.toggle('off', live.muted);
  f.setAttribute('aria-pressed', live.muted);
}
$('#hMute').onclick = e => {
  e.stopPropagation();
  toggleMute();
};
qualityUI();
soundUI();

/* reached from modules that load before this one */
provide({
  qualityUI,
  soundUI
});
