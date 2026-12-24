import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import { VOICE_GREETINGS } from '../config/card.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { LANGS } from '../characters/lines.js';
import { player } from '../player/input.js';
import { AC, musBus } from './sound.js';

/* ---- p6v_voice.js ---- */
/* ===== Christmas Town · spoken greetings =====
   Every greeting is read aloud with the browser's own speech voices (Web Speech API), so nothing is downloaded.
   A voice is picked by the speaker's language and gender; children get a higher, quicker voice, old folk a slower one.
   Which voices exist depends on the device: if no voice of the right gender is installed, the pitch is moved instead. */
export const SPEECH = (() => {
  const ss = window.speechSynthesis,
    Utt = window.SpeechSynthesisUtterance;
  const S = {
    ok: !!(ss && Utt),
    voices: [],
    byLang: {},
    current: null,
    pending: null,
    primed: false,
    stats: { spoken: 0 }
  };
  S.prime = S.stop = S.say = () => {};
  S.pick = () => ({ v: null, match: false, g: '?' });
  if (!S.ok) return S; // no speech on this browser: greetings stay as text
  /* voice names that tell their gender (Apple, Microsoft, Google, Android and common online voices) */
  const FEM =
    /female|woman|frau|femme|kvinde|女|samantha|victoria|karen|moira|tessa|fiona|veena|allison|\bava\b|susan|zira|aria|jenny|libby|sonia|natasha|michelle|emma|\bana\b|maisie|amelie|amélie|audrey|aurelie|aurélie|marie|julie|denise|celine|céline|hortense|eloise|eloïse|brigitte|vivienne|coralie|jacqueline|\banna\b|petra|helena|hedda|katja|amala|seraphina|marlene|vicki|elke|louisa|ingrid|tanja|\bsara\b|christel|helle|tingting|ting-ting|meijia|mei-jia|sinji|yaoyao|huihui|xiaoxiao|xiaoyi|xiaohan|xiaomo|xiaoxuan|xiaorui|xiaoshuang|xiaomeng|xiaochen|xiaoyan|xiaobei|xiaoni|hsiaochen|hsiaoyu|hiugaai|hiumaan|lili|yu-shu|nicky|serena|kate|zoe|joelle|noelle|kathy|princess|nora|clara|catherine|hazel|heera|ivy|kimberly|salli|joanna|kendra|olivia|amy|ruth|lea|léa|mathilde|ines|vicki|marlene|naja|nanna/i;
  const MAL =
    /\bmale\b|\bman\b|mann\b|homme|mand\b|男|daniel|\balex\b|fred|\btom\b|aaron|arthur|oliver|\bguy\b|ryan|thomas|george|david|\bmark\b|james|eric|christopher|brian|roger|steffan|andrew|davis|tony|jason|evan|nathan|rishi|lee|gordon|reed|ralph|albert|bruce|junior|thierry|nicolas|henri|paul|claude|remy|rémy|jacques|yannick|markus|stefan|conrad|killian|florian|kasper|hans|klaus|jens|jeppe|magnus|christian|kangkang|yunxi|yunjian|yunyang|yunfeng|yunhao|yunze|yunye|yunxia|liang|zhiwei|li-mu|limu|yunjhe|wanlung|matthew|justin|joey|brian|russell|geraint|jacob|mathieu|antoine|bernd|viktor|ben\b|carsten/i;
  const genderOf = v => {
    const n = v.name;
    if (MAL.test(n) && !/female/i.test(n)) return 'm';
    if (FEM.test(n)) return 'f';
    return '?';
  };
  const PREF = {
    en: ['en-GB', 'en-US', 'en-AU', 'en-IE', 'en-CA', 'en'],
    zh: ['zh-CN', 'zh-Hans', 'cmn', 'zh-TW', 'zh-Hant', 'zh-HK', 'yue', 'zh'],
    fr: ['fr-FR', 'fr-BE', 'fr-CH', 'fr-CA', 'fr'],
    de: ['de-DE', 'de-AT', 'de-CH', 'de'],
    da: ['da-DK', 'da']
  };
  const norm = s => (s || '').replace('_', '-').toLowerCase();
  function load() {
    const vs = (ss.getVoices() || []).filter(v => v.localService !== false);
    if (!vs.length) return;
    S.voices = vs;
    S.byLang = {};
    for (const k in PREF) {
      const list = [];
      PREF[k].forEach((p, rank) => {
        const pl = p.toLowerCase();
        for (const v of vs) {
          const l = norm(v.lang);
          if (
            (l === pl || l.startsWith(pl + '-') || (pl.length <= 3 && l.split('-')[0] === pl)) &&
            !list.some(x => x.v === v)
          )
            list.push({
              v,
              g: genderOf(v),
              rank:
                rank +
                (v.localService === false ? 0.2 : 0) +
                (/novelty|whisper|bells|bad news|good news|bubbles|cellos|organ|zarvox|trinoids|boing|deranged|hysterical|jester|superstar|wobble|albert|bahh|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/i.test(
                  v.name
                )
                  ? 5
                  : 0)
            });
        }
      });
      list.sort((a, b) => a.rank - b.rank);
      S.byLang[k] = list;
    }
  }
  load();
  if (ss.addEventListener) ss.addEventListener('voiceschanged', load);
  else ss.onvoiceschanged = load;
  /* stable small hash so each person keeps the same voice */
  const hash = s => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  S.pick = function (lang, g, key) {
    if (!S.voices.length) load();
    const list = S.byLang[lang] || [];
    if (!list.length) return { v: null, match: false, g: '?' };
    const best = list[0].rank;
    const near = list.filter(x => x.rank < best + 1.5); // same accent family as the best one
    const same = near.filter(x => x.g === g),
      any = list.filter(x => x.g === g);
    const pool = same.length ? same : any.length ? any : near;
    const c = pool[hash(key) % pool.length];
    return { v: c.v, match: c.g === g, g: c.g };
  };
  /* pitch and pace for the speaker */
  S.params = function (n, choice) {
    let pitch = 1,
      rate = 1;
    const k = (hash(n.label || '') % 1000) / 1000;
    if (n.voice === 'santa') {
      pitch = 0.55;
      rate = 0.86;
    } else if (n.voice === 'snowman') {
      pitch = 0.82;
      rate = 0.95;
    } else {
      if (!choice.match) {
        if (n.g === 'f') pitch = choice.g === 'm' ? 1.55 : 1.22;
        else pitch = choice.g === 'f' ? 0.62 : 0.8;
      } // no voice of that gender here: shift it
      else pitch = n.g === 'f' ? 1.04 : 0.94;
      if (n.age === 'child') {
        pitch = Math.min(2, pitch + 0.45);
        rate = 1.08;
      }
      if (n.age === 'old') {
        pitch = Math.max(0.1, pitch - 0.12);
        rate = 0.88;
      }
      pitch += (k - 0.5) * 0.14;
      rate += (k - 0.5) * 0.1;
    }
    if (n.lang === 'zh') rate *= 0.95;
    return { pitch: Math.max(0.1, Math.min(2, pitch)), rate: Math.max(0.5, Math.min(1.6, rate)) };
  };
  /* what gets read: no music notes or source notes in brackets */
  S.clean = t =>
    t
      .replace(/♪/g, '')
      .replace(/\(([^)]*)\)\s*$/, '')
      .replace(/[“”"「」]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  S.prime = function () {
    if (S.primed) return;
    S.primed = true;
    try {
      if (!S.voices.length) return;
      const u = new Utt(' ');
      u.voice = S.voices[0];
      u.volume = 0;
      ss.speak(u);
    } catch (e) {}
  };
  S.stop = function () {
    S.pending = null;
    try {
      ss.cancel();
    } catch (e) {}
    S.current = null;
    S.onIdle && S.onIdle();
  };
  function start(job) {
    const { n, text } = job;
    const choice = S.pick(n.lang, n.g, n.label || text);
    if (!choice.v) return;
    const pr = S.params(n, choice);
    const u = new Utt(S.clean(text));
    u.lang = LANGS[n.lang].bcp;
    if (choice.v) {
      u.voice = choice.v;
      u.lang = choice.v.lang;
    }
    u.pitch = pr.pitch;
    u.rate = pr.rate;
    u.volume = 1;
    S.current = { n, u, t0: performance.now() };
    S.stats.spoken++;
    S.stats.log = S.stats.log || [];
    S.stats.log.push(
      (S.stats.last = {
        who: n.label,
        age: n.age,
        lang: n.lang,
        g: n.g,
        voice: choice.v ? choice.v.name : null,
        match: choice.match,
        pitch: pr.pitch,
        rate: pr.rate
      })
    );
    if (S.stats.log.length > 400) S.stats.log.shift();
    const done = () => {
      if (S.current && S.current.u === u) {
        S.current = null;
        n.c.talkT = Math.min(n.c.talkT, 0.3);
        const p = S.pending;
        S.pending = null;
        if (p && p.ok()) start(p);
        else S.onIdle && S.onIdle();
      }
    };
    u.onend = done;
    u.onerror = done;
    n.c.talkT = Math.max(n.c.talkT, 1 + text.length * 0.07);
    S.onSpeak && S.onSpeak(n);
    try {
      if (ss.paused) ss.resume();
      ss.speak(u);
    } catch (e) {
      done();
    }
    /* some engines never fire onend: give up after a generous time */
    setTimeout(
      () => {
        if (S.current && S.current.u === u) {
          try {
            ss.cancel();
          } catch (e) {}
          done();
        }
      },
      4000 + text.length * (n.lang === 'zh' ? 380 : 130)
    );
  }
  /* say a line for n now; if someone is still talking, wait for them (only the newest one waits) */
  S.say = function (n, text, stillNear) {
    if (!S.ok) return;
    const job = { n, text, ok: stillNear || (() => true) };
    if (S.current && S.current.n !== n && performance.now() - S.current.t0 < 9000) {
      S.pending = job;
      return;
    }
    if (S.current) {
      try {
        ss.cancel();
      } catch (e) {}
      S.current = null;
    }
    start(job);
  };
  return S;
})();
/* music dips while someone is talking */
SPEECH.onSpeak = () => {
  if (musBus && AC) musBus.gain.setTargetAtTime(0.28, AC.currentTime, 0.15);
};
SPEECH.onIdle = () => {
  if (musBus && AC) musBus.gain.setTargetAtTime(0.7, AC.currentTime, 0.4);
};
export function speakNPC(n, l) {
  if (!VOICE_GREETINGS || live.muted || !SPEECH.ok || !live.started) return;
  SPEECH.say(n, l[0], () => n.c.root.visible && Math.hypot(n.c.x - player.x, n.c.z - player.z) < 9);
}

/* reached from modules that load before this one */
provide({
  SPEECH,
  speakNPC
});
