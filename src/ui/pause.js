/* The quiet pause. The clock of the game stops, the music with it, and nothing is drawn (see frame() in engine/loop.js),
   so a card left open on a table costs nothing. */
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { btn } from '../player/input.js';
import { AC } from '../audio/sound.js';
import { toggleBgm } from '../audio/music.js';
import { TOUR } from '../spectacle/spectacle.js';
import { STORY } from '../story/clock.js';
import { chapterOf } from '../story/save.js';
import { toggleHelp } from './hud.js';
import { navAllowed, navToggle } from './places.js';
import { toggleJournal } from './journal.js';
import { layer } from './layers.js';

const el = $('#pause');
live.paused = false;
/* the town's own clock while the story runs; after that, the one on your wall */
function time() {
  if (STORY.on && !STORY.free) return STORY.done.night ? '12:00' : '11:59';
  const d = new Date();
  return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
}
function draw() {
  const busy = STORY.lock || TOUR.lock,
    [zh, en] = STORY.on ? chapterOf(STORY) : ['圣诞小镇', 'Christmas Town'],
    items = [
      ['go', '继续', 'Go on'],
      !busy && STORY.on && ['book', '手账', 'Journal'],
      !busy && navAllowed() && ['nav', '地标', 'Places'],
      !busy && ['music', '音乐', 'Music'],
      ['help', '操作与设置', 'Controls and settings'],
      ['cover', '回到封面', 'Back to the cover']
    ].filter(Boolean);
  el.innerHTML =
    '<div class="sheet night"><div class="time">' +
    time() +
    '</div><p class="now"><b>' +
    zh +
    '</b>' +
    en +
    (STORY.on ? '<small>走到哪里，都替你记着。 · Your place is always kept.</small>' : '') +
    '</p><div class="menu">' +
    items
      .map(
        ([id, a, b]) =>
          '<button type="button" data-a="' +
          id +
          '"' +
          (id === 'go' ? ' class="main" data-first' : '') +
          '>' +
          a +
          '<small>' +
          b +
          '</small></button>'
      )
      .join('') +
    '</div></div>';
  for (const b of el.querySelectorAll('button')) b.onclick = () => choose(b.dataset.a);
}
function choose(a) {
  if (a === 'help') return toggleHelp(true); // over the pause, which waits underneath
  if (a === 'cover') return location.reload();
  pause(false);
  if (a === 'book') toggleJournal(true);
  if (a === 'nav') navToggle();
  if (a === 'music') toggleBgm(true);
}
export function pause(on = !live.paused) {
  if (on === live.paused || !live.started) return;
  live.paused = on;
  if (on) {
    toggleBgm(false);
    draw();
  }
  el.hidden = !on;
  hush();
}
function hush() {
  if (AC && !document.hidden) (live.paused ? AC.suspend() : AC.resume()).catch(() => {});
}
document.addEventListener('visibilitychange', () => live.paused && hush());
el.addEventListener('pointerdown', e => {
  if (e.target === el) pause(false);
});
layer(el, { z: 33, close: () => pause(false), keep: true });
btn('#bMenu', () => pause(true));
$('#fMenu').onclick = e => {
  e.stopPropagation();
  pause(true);
};

/* reached from modules that load before this one */
provide({
  pause
});
