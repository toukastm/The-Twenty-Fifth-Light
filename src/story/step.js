import { provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { updateDust } from '../spectacle/trails.js';
import { WAND, wand } from '../magic/wand.js';
import { CO, STORY, coStep } from './clock.js';
import { moodStep } from './mood.js';
import { ALT } from './stage.js';
import { SC } from './camera.js';
import { findSpot, uiStep } from './goals.js';
import { SAVES, chapterOf, loadSave } from './save.js';
import { glimStep } from './glim.js';
import { threadStep } from './thread.js';
import { noteEl, paperStep } from './paper-stars.js';
import { nearStep, shineStep, wakeStep } from './lamplight.js';
import { fawnStep } from './chapters/fawn.js';
import { rigStep } from './chapters/bells.js';
import { ringStep } from './chapters/gazebo.js';
import { tickStep } from './chapters/clock-shop.js';
import { wishStep } from './chapters/letter.js';
import { skyStep } from './chapters/sky-finale.js';
import { startNew, startSaved, startWander } from './cover.js';

/* ---------- everything the story does each frame while the town is on screen ---------- */
function storyStep(dt, t) {
  coStep(dt);
  if (!ALT) shineStep();
  if (!STORY.on && !CO.length && !SC.on) return;
  if (ALT) return;
  wand.visible = WAND.on || STORY.free || !STORY.on;
  STORY.near = findSpot();
  moodStep(dt);
  glimStep(dt, t);
  threadStep(dt, t);
  paperStep(dt, t);
  skyStep(dt, t);
  wakeStep(dt);
  fawnStep(dt, t);
  rigStep(dt, t);
  ringStep(dt, t);
  tickStep(dt);
  wishStep();
  nearStep(dt, t);
  uiStep(dt);
  if (live.noteT > 0 && (live.noteT -= dt) <= 0) {
    noteEl.classList.remove('on');
    setTimeout(() => {
      if (live.noteT <= 0) noteEl.hidden = true;
    }, 500);
  }
  STORY.smokeT += dt * STORY.flow;
  updateDust(dt);
}
{
  const s = loadSave(),
    g = $('#go');
  if (s) {
    const [zh, en] = chapterOf(s);
    $('#goT').textContent = '继续旅程';
    $('#goE').textContent = 'Continue';
    $('#again').hidden = false;
    $('#saveNote').innerHTML =
      '上次停在 ' + zh + '<small>You were at ' + en[0].toLowerCase() + en.slice(1) + '</small>';
  }
  g.addEventListener('click', () => {
    if (live.started || g.disabled) return;
    g.disabled = true;
    s ? startSaved(s) : startNew();
  });
  {
    const a = $('#again');
    a.onclick = () => {
      if (live.started || g.disabled) return;
      if (!a.dataset.sure) {
        a.dataset.sure = 1;
        a.textContent = '再按一次，从头开始 · Press again to start over';
        return;
      }
      g.disabled = true;
      startNew();
    };
  }
  if (!SAVES.ok) {
    const e = $('#saveNote');
    e.classList.add('nosave');
    e.innerHTML =
      '一个可以玩的圣诞故事，大约半小时。这里存不了进度，请一次玩完<small>A story you can play, about half an hour. Progress can’t be saved here, so keep this page open.</small>';
  }
  $('#wander').onclick = () => {
    if (live.started || g.disabled) return;
    g.disabled = true;
    startWander();
  };
}

/* reached from modules that load before this one */
provide({
  storyStep
});
