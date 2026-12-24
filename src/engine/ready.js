import { RECIPIENT } from '../config/card.js';
import './lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { TA } from '../core/collision.js';
import { scene } from '../world/map.js';
import { camera, commitSize } from './renderer.js';
import { drawFrame } from './post/pipeline.js';
import { dressRehearsal } from './warm.js';
import { stage } from './lighting.js';
import { AC } from '../audio/sound.js';
import { clock } from '../characters/behaviour.js';
import { frame } from './loop.js';

await stage(90, '点亮彩窗 · Stained glass');
const lab = window.__TEST === 'lab'; // the laboratory compiles only what it looks at
if (!lab) await dressRehearsal();
await stage(96, '第一场雪 · First snowfall');
commitSize();
if (!lab) drawFrame(scene, camera);
await stage(99, '写上你的名字 · For ' + RECIPIENT);
$('#loading').hidden = true;
$('#job').hidden = true;
$('#go').hidden = false;
document.body.classList.add('ready');
TA.ready = true;
window.dispatchEvent(new Event('townready'));
document.addEventListener('visibilitychange', () => {
  clock.last = performance.now();
  if (AC) {
    if (document.hidden) AC.suspend().catch(() => {});
    else AC.resume().catch(() => {});
  }
});
clock.last = performance.now();
requestAnimationFrame(frame);
