import './styles/town.css';
import { RECIPIENT } from './config/card.js';

if (window.matchMedia && matchMedia('(pointer:coarse)').matches) document.body.classList.add('touchdev');
document.querySelectorAll('.rname').forEach(e => (e.textContent = RECIPIENT));
window.TownAssets = {
  version: 3,
  config: {
    shadows: true,
    shadowRange: 30,
    fogDensity: 0.0054,
    camFar: 1550,
    cull: { house: 112, scenery: 170, npc: 88, animal: 58, lamp: 110, forest: 500 }
  },
  hooks: {},
  ready: false
};

function showFailure(e) {
  console.error(e);
  const el = document.getElementById('err');
  el.style.display = 'flex';
  const small = document.createElement('small');
  small.textContent = String(e);
  el.firstChild.append(document.createElement('br'), small);
}

// Give the cover one painted frame before the heavy work starts.
requestAnimationFrame(() => setTimeout(() => import('./town.js').catch(showFailure), 25));
