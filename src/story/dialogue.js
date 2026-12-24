import { late } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, lerp } from '../core/kit.js';
import { P, joy, joyEl, keys, player } from '../player/input.js';
import { chime } from '../audio/sound.js';
import { toggleBgm } from '../audio/music.js';
import { ACTIVE } from '../ui/hud.js';
import { closeLayers } from '../ui/layers.js';
import { calm } from '../ui/prefs.js';
import { toggleView } from '../player/navigation.js';
import { STORY, tween, wait } from './clock.js';
import { camFree } from './camera.js';

/* ---------- dialogue ---------- */
export const WHO = {
  glim: ['小光', 'Glim', '#ffe39b'],
  you: ['你', 'You', '#ffd9d0'],
  zhou: ['守门人老周', 'Old Zhou', '#b9e3c6'],
  bei: ['邮差小北', 'Bei the postman', '#b7d2ff'],
  ella: ['艾拉老师', 'Ella', '#dcc2ff'],
  kid: ['堆雪人的孩子', 'A child', '#ffd0a8'],
  lady: ['凉亭里的太太', 'The lady in the gazebo', '#ffc9d8'],
  man: ['凉亭里的先生', 'Her husband', '#d3dcf2'],
  chen: ['陈爷爷', 'Grandpa Chen', '#f3dfb4'],
  snowman: ['雪人先生', 'Mr. Snowman', '#e9f3ff'],
  baker: ['面包师傅老林', 'Baker Lin', '#ffe0c0'],
  skater: ['溜冰的姑娘', 'The skater', '#bfeaf2'],
  town: ['镇上的人', 'Townsfolk', '#ffe7c4'],
  lamp: ['', '', '#ffe39b'],
  all: ['大家', 'Everyone', '#ffe7c4']
};
export const dlg = $('#dlg'),
  dWho = $('#dWho'),
  dZh = $('#dZh'),
  dEn = $('#dEn'),
  dNat = $('#dNat'),
  dPick = $('#dPick'),
  capEl = $('#cap'),
  barsEl = $('#bars'),
  fadeEl = $('#fade'),
  ffEl = $('#ff');
export const TALK = { open: false, res: null, full: '', n: 0, t: 0, c: null, pick: null, sel: 0 };
export const castOf = {}; // speaker key -> Char, so the right mouth moves
export function say(who, zh, en, o = {}) {
  const w = WHO[who] || [who, who, '#ffe7c4'];
  return new Promise(r => {
    TALK.open = true;
    TALK.res = r;
    TALK.full = zh;
    TALK.n = 0;
    TALK.t = 0;
    TALK.hold = o.hold || 0;
    dlg.hidden = false;
    dlg.dataset.who = who;
    dlg.style.setProperty('--who', w[2]);
    dWho.innerHTML = w[0] ? w[0] + '<small>' + w[1] + '</small>' : '';
    dZh.hidden = dEn.hidden = false;
    dZh.textContent = '';
    dEn.textContent = en;
    dNat.textContent = o.nat || '';
    dNat.hidden = !o.nat;
    dPick.hidden = true;
    dlg.classList.remove('full');
    TALK.c = castOf[who] || (who === 'you' ? player : null);
    if (who === 'glim') late.glimSound();
    else if (who !== 'lamp') late.sayTick(who);
    if (STORY.fast) {
      TALK.n = zh.length;
      dZh.textContent = zh;
    }
  });
}
export function sayNext() {
  if (!TALK.open || TALK.pick) return;
  if (TALK.n < TALK.full.length) {
    TALK.n = TALK.full.length;
    dZh.textContent = TALK.full;
    dlg.classList.add('full');
    return;
  }
  const r = TALK.res;
  TALK.open = false;
  TALK.res = null;
  TALK.c = null;
  r && r();
  setTimeout(() => {
    if (!TALK.open && !TALK.pick) dlg.hidden = true;
  }, 60);
}
/* choose([[zh,en],…]) resolves with the index */
export function choose(list, o = {}) {
  return new Promise(r => {
    TALK.open = true;
    TALK.pick = r;
    TALK.sel = 0;
    TALK.len = list.length;
    dlg.hidden = false;
    dlg.dataset.who = 'you';
    dlg.style.setProperty('--who', WHO.you[2]);
    dWho.innerHTML = o.title ? o.title[0] + '<small>' + o.title[1] + '</small>' : '你<small>You</small>';
    dZh.textContent = o.zh || '';
    dEn.textContent = o.en || '';
    dZh.hidden = !o.zh;
    dEn.hidden = !o.en;
    dNat.hidden = true;
    dPick.hidden = false;
    dPick.innerHTML = '';
    dPick.classList.toggle('two', list.length > 3 && innerWidth > 700);
    dlg.classList.add('full');
    list.forEach(([zh, en], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span>' + zh + '</span><small>' + en + '</small>';
      b.onclick = e => {
        e.stopPropagation();
        pickNow(i);
      };
      b.onpointerenter = () => pickMark(i);
      dPick.append(b);
    });
    pickMark(0);
  });
}
export function pickMark(i) {
  TALK.sel = i;
  [...dPick.children].forEach((b, k) => b.classList.toggle('sel', k === i));
}
export function pickNow(i) {
  const r = TALK.pick;
  if (!r) return;
  TALK.pick = null;
  TALK.open = false;
  dPick.hidden = true;
  chime();
  r(i);
  setTimeout(() => {
    if (!TALK.open) dlg.hidden = true;
  }, 60);
}
/* narration without a speaker: cap(zh, en, seconds) */
let capN = 0;
export function cap(zh, en, T = 3.6, cls = '') {
  const me = ++capN;
  capEl.className = cls;
  capEl.innerHTML = '<span>' + zh + '</span><small>' + en + '</small>';
  void capEl.offsetWidth;
  capEl.classList.add('on');
  return wait(T).then(() => {
    if (capN === me) capEl.classList.remove('on');
    return wait(0.55);
  });
}
/* for eyes that ask for calm, light comes up slowly and never all the way to white */
export const fade = (v, T = 0.8, col) => {
  if (col) fadeEl.style.background = col;
  fadeEl.style.filter = calm() ? 'brightness(0.55)' : '';
  if (calm()) T = Math.max(T, 0.9);
  const a = +(fadeEl.dataset.v || 0);
  return tween(
    T,
    u => {
      const k = lerp(a, v, u);
      fadeEl.dataset.v = k;
      fadeEl.style.opacity = k;
      fadeEl.hidden = k <= 0.002;
    },
    x => x
  );
};
export const bars = v => {
  barsEl.classList.toggle('on', !!v);
  document.body.classList.toggle('cine', !!v);
};
/* hold(): hand control to the story; free(): give it back */
export function hold(cine = true) {
  STORY.lock++;
  live.guide = null;
  P.vx = P.vz = 0;
  player.speed = 0;
  for (const k in keys) keys[k] = false;
  joy.x = joy.y = 0;
  if (joy.id !== null) {
    joy.id = null;
    joyEl.classList.remove('on');
  }
  closeLayers();
  toggleBgm(false);
  if (live.FP) toggleView(false);
  if (cine) bars(true);
  ffEl.hidden = false;
  for (const n of ACTIVE) n.bubT = 0;
  if (cine && live.toastT > 0) live.toastT = 0.001; // no hints across a scene
}
export function release(T) {
  STORY.lock = Math.max(0, STORY.lock - 1);
  if (STORY.lock) return;
  skipUI(false);
  bars(false);
  if (T !== 0) camFree(T);
  live.jumpReq = live.talkReq = live.waveReq = false;
  player.pose = null;
}
/* the button that hurries a scene along; it lets go by itself when the scene ends */
export function skipUI(show) {
  STORY.fast = false;
  ffEl.classList.remove('on');
  ffEl.setAttribute('aria-pressed', false);
  ffEl.hidden = !show;
}
ffEl.onclick = e => {
  e.stopPropagation();
  STORY.fast = !STORY.fast;
  ffEl.classList.toggle('on', STORY.fast);
  ffEl.setAttribute('aria-pressed', STORY.fast);
  if (STORY.fast && TALK.open && !TALK.pick) sayNext();
};
