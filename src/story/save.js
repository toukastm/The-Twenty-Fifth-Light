import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import { RECIPIENT } from '../config/card.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { NPCS } from '../characters/townsfolk.js';
import { toast } from '../ui/hud.js';
import { OWN_MAX, STORY, clip } from './clock.js';

/* ---------- the save ----------
   One save per card and per recipient. `cp` is the last safe place to pick the story up again:
   '' (anywhere before the red coat: worked out from `done`), packing, packed, voyage, lit, desk, envelope, reading, home */
const CARD_ID = 'twenty-fifth-light',
  OLD_KEY = 'christmastown.story.1',
  SAVE_KEY = 'christmastown.story.2:' + CARD_ID + ':' + encodeURIComponent(RECIPIENT.normalize('NFC').trim());
export const SAVES = { ok: true, told: false };
(() => {
  try {
    const k = SAVE_KEY + ':probe';
    localStorage.setItem(k, '1');
    SAVES.ok = localStorage.getItem(k) === '1';
    localStorage.removeItem(k);
  } catch (e) {
    SAVES.ok = false;
  }
})();
export function saveFail() {
  SAVES.ok = false;
  if (SAVES.told || !live.started) return;
  SAVES.told = true;
  toast(
    '<span class="zh">这里存不了进度。故事照样能玩，先别关掉这一页。</span><span class="en">Progress can’t be saved here. You can still play; just keep this page open.</span>',
    6500
  );
}
const packSave = () => ({
  v: 2,
  card: CARD_ID,
  who: RECIPIENT,
  cp: STORY.cp,
  done: STORY.done,
  stars: STORY.stars,
  bless: STORY.bless,
  own: STORY.own,
  beard: STORY.beard,
  coat: STORY.coat || '',
  free: STORY.free,
  fly: STORY.fly,
  letter: STORY.letter,
  met: STORY.met,
  fin: !!live.finaleDone,
  laughed: [...STORY.laughed]
});
export function save(cp) {
  if (!STORY.on) return false;
  if (cp !== undefined) STORY.cp = cp;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(packSave()));
    SAVES.ok = true;
    return true;
  } catch (e) {
    saveFail();
    return false;
  }
}
const ints = (a, n) => (Array.isArray(a) ? [...new Set(a.filter(i => Number.isInteger(i) && i >= 0 && i < n))] : []);
const CPS = ['packing', 'packed', 'voyage', 'lit', 'desk', 'envelope', 'reading', 'home'];
function cleanSave(s) {
  if (!s || typeof s !== 'object' || !s.done || typeof s.done !== 'object' || !Object.keys(s.done).length) return null;
  const bless = Array.isArray(s.bless)
    ? [...new Set(s.bless.filter(i => late.WISHES.some(w => w.id === i)))].slice(0, 3)
    : [];
  return {
    cp: CPS.includes(s.cp) ? s.cp : '',
    done: { ...s.done },
    stars: ints(s.stars, late.NOTES.length),
    bless,
    own: typeof s.own === 'string' ? clip(s.own, OWN_MAX) : '',
    beard: !!s.beard,
    coat: s.coat === 'santa' ? 'santa' : '',
    free: !!s.free,
    fly: s.fly && typeof s.fly === 'object' ? s.fly : null,
    letter: s.letter && typeof s.letter === 'object' ? s.letter : null,
    met: ints(s.met, NPCS.length),
    fin: !!s.fin,
    laughed: ints(s.laughed, NPCS.length)
  };
}
const readKey = k => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch (e) {
    return null;
  }
};
/* the first edition kept one save for everybody. It is carried over only if it belongs to this recipient, and left alone if it does not */
function migrate() {
  const o = readKey(OLD_KEY);
  if (!o || o.v !== 1 || o.who !== RECIPIENT) return null;
  const s = cleanSave(o);
  if (!s) return null;
  const d = s.done;
  if (d.world) s.cp = s.free ? 'home' : 'reading';
  else if (d.santa) s.cp = s.bless.length === 3 ? 'packed' : 'packing';
  else if (d.star) delete d.star;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, card: CARD_ID, who: RECIPIENT, ...s }));
    localStorage.removeItem(OLD_KEY);
  } catch (e) {
    SAVES.ok = false;
  }
  return s;
}
export function loadSave() {
  const s = readKey(SAVE_KEY);
  if (s && s.v === 2 && s.card === CARD_ID && s.who === RECIPIENT) return cleanSave(s);
  return migrate();
}
export function dropSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
    const o = readKey(OLD_KEY);
    if (o && o.who === RECIPIENT) localStorage.removeItem(OLD_KEY);
  } catch (e) {}
}

/* where in the evening a save (or the running story) stands, as a chapter: for the cover and for the pause */
const CHAPTERS = {
  prologue: ['序章', 'Prologue'],
  letters: ['第一章 · 没有地址的信', 'Chapter one: letters with no address'],
  open: ['第二章 · 三个愿望', 'Chapter two: three wishes'],
  clock: ['第三章 · 最后一分钟', 'Chapter three: the last minute'],
  tree: ['第四章 · 第二十五盏灯', 'Chapter four: the twenty-fifth light'],
  world: ['第五章 · 全世界', 'Chapter five: the whole world'],
  last: ['第六章 · 最后一份礼物', 'Chapter six: the last gift'],
  home: ['小镇的晚上', 'An evening in town']
};
export function chapterOf({ cp, done: d, free }) {
  const k =
    free || cp === 'home'
      ? 'home'
      : ['lit', 'desk', 'envelope', 'reading'].includes(cp)
        ? 'last'
        : ['packing', 'packed', 'voyage'].includes(cp)
          ? 'world'
          : d.night
            ? 'tree'
            : d.brave && d.voice && d.warm
              ? 'clock'
              : d.hear
                ? 'open'
                : d.square
                  ? 'letters'
                  : 'prologue';
  return CHAPTERS[k];
}

/* reached from modules that load before this one */
provide({
  save
});
