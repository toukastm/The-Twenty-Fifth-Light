import * as THREE from 'three';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $, R, clamp, pick, rand } from '../core/kit.js';
import { TICKS } from '../core/culling.js';
import { scene } from '../world/map.js';
import { btn } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { showBubble, toast } from '../ui/hud.js';
import { WAND, WAND_STAR_TEX, _wp, toggleWand, wand, wandSfx, wandSprite } from './wand.js';
import { TOONS, toonAnim, toonBuild } from './toons.js';

/* ---------- turning someone into a toon and back ---------- */
function toonPick() {
  if (!WAND.bag.length) {
    WAND.bag = TOONS.map((_, i) => i);
    for (let i = WAND.bag.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [WAND.bag[i], WAND.bag[j]] = [WAND.bag[j], WAND.bag[i]];
    }
  }
  return TOONS[WAND.bag.pop()];
}
function toonBubble(c, line, label) {
  let b = c._wandBub;
  if (!b) {
    b = c._wandBub = { c, label: '', lang: 'zh', bubT: 0 };
  }
  b.label = label;
  showBubble(b, line);
}
export function transform(o, defForce) {
  const c = o.c;
  if (WAND.toons.has(c)) untoon(c, true);
  const def = defForce || toonPick(),
    T = toonBuild(def);
  T.o = o;
  T.left = WAND.DUR;
  for (const l of T.legs) l.userData.y0 = l.position.y;
  T.saved = { body: c.body.visible, fl: c.footL.visible, fr: c.footR.visible };
  c.body.visible = c.footL.visible = c.footR.visible = false;
  c.root.add(T.g);
  WAND.toons.set(c, T);
  c.toonUpd = toonAnim;
  c.root.getWorldPosition(_wp);
  sparkle(_wp.x, _wp.y + 1, _wp.z, 26, [1, 0.86, 0.4]);
  sparkle(_wp.x, _wp.y + 1.2, _wp.z, 12, [1, 1, 1]);
  c.happyT = 2;
  c.waveT = 0;
  setTimeoutGame(c, 1.0, () => {
    if (WAND.toons.get(c) === T) c.waveT = 1.8;
  });
  toonBubble(c, def.say[Math.floor(rand() * def.say.length)], `${def.zh} · ${def.en}`);
  toast(
    `<span class="zh">✨ 变身！${def.zh}（10 秒）</span><span class="en">Poof! ${def.en}, for 10 seconds</span>`,
    2200
  );
  return T;
}
export function untoon(c, quiet) {
  const T = WAND.toons.get(c);
  if (!T) return;
  WAND.toons.delete(c);
  c.toonUpd = null;
  if (T.g.parent) T.g.parent.remove(T.g);
  c.body.visible = T.saved.body;
  c.footL.visible = T.saved.fl;
  c.footR.visible = T.saved.fr;
  if (quiet) return;
  c.root.getWorldPosition(_wp);
  sparkle(_wp.x, _wp.y + 1, _wp.z, 22, [1, 0.95, 0.7]);
  sparkle(_wp.x, _wp.y + 1.3, _wp.z, 14, [1, 0.6, 0.8]);
  c.happyT = 1.6;
  c.hopT = 0.45;
  wandSfx('back');
  toonBubble(
    c,
    pick([
      ['咦？我刚才是不是变身了？', 'Huh? Was I someone else just now?'],
      ['好好玩！再来一次吧！', 'That was fun! Do it again!'],
      ['我好像做了一个闪闪的梦。', 'I think I had a sparkly dream.']
    ]),
    '✨'
  );
}
/* small game-time timers (they pause with the game) */
const WTIMERS = [];
function setTimeoutGame(owner, sec, fn) {
  WTIMERS.push({ at: WAND.clock + sec, fn });
}

/* ---------- each frame: the spell's flight, the star puff and the 10 second timers ---------- */
const _wb = new THREE.Vector3();
TICKS.push((dt, t) => {
  WAND.clock += dt;
  if (WAND.on) {
    const h = wand.userData.halo;
    h.material.opacity = 0.65 + 0.35 * Math.sin(t * 5);
    h.scale.setScalar(0.5 + 0.08 * Math.sin(t * 5));
    if (live.frameN % 9 === 0) {
      wand.userData.tip.getWorldPosition(WAND.tipW);
      sparkle(WAND.tipW.x, WAND.tipW.y, WAND.tipW.z, 1, [1, 0.9, 0.55]);
    }
  }
  for (let i = WTIMERS.length - 1; i >= 0; i--)
    if (WAND.clock >= WTIMERS[i].at) {
      const f = WTIMERS[i].fn;
      WTIMERS.splice(i, 1);
      f();
    }
  for (let i = WAND.casts.length - 1; i >= 0; i--) {
    const k = WAND.casts[i];
    k.t += dt;
    if (!k.fired && k.t >= 0.22) {
      k.fired = true;
      wand.userData.tip.getWorldPosition(k.p0);
      k.t0 = k.t;
      k.o.c.root.getWorldPosition(_wb);
      const d = k.p0.distanceTo(_wb);
      k.dur = clamp(d / 24, 0.32, 0.95);
      k.p1.set((k.p0.x + _wb.x) / 2, Math.max(k.p0.y, _wb.y) + 1.4 + d * 0.12, (k.p0.z + _wb.z) / 2);
      k.head = wandSprite(WAND_STAR_TEX, 0xffffff, 0.7);
      scene.add(k.head);
    }
    if (!k.fired) continue;
    const u = clamp((k.t - k.t0) / k.dur, 0, 1);
    k.o.c.root.getWorldPosition(_wb);
    _wb.y += 0.95 * (k.o.c.scale || 1);
    const a = (1 - u) * (1 - u),
      b = 2 * u * (1 - u),
      cc = u * u;
    k.head.position.set(
      a * k.p0.x + b * k.p1.x + cc * _wb.x,
      a * k.p0.y + b * k.p1.y + cc * _wb.y,
      a * k.p0.z + b * k.p1.z + cc * _wb.z
    );
    k.head.material.rotation += dt * 8;
    k.head.scale.setScalar(0.55 + 0.25 * Math.sin(k.t * 30));
    sparkle(k.head.position.x, k.head.position.y, k.head.position.z, 2, rand() < 0.5 ? [1, 0.85, 0.4] : [1, 1, 1]);
    if (u >= 1) {
      scene.remove(k.head);
      k.head.material.dispose();
      WAND.casts.splice(i, 1);
      /* the golden star puff */
      const puff = wandSprite(WAND_STAR_TEX, 0xffe08a, 0.4);
      puff.position.copy(_wb);
      scene.add(puff);
      WAND.puffs.push({ s: puff, t: 0 });
      sparkle(_wb.x, _wb.y, _wb.z, 40, [1, 0.84, 0.35]);
      sparkle(_wb.x, _wb.y, _wb.z, 14, [1, 1, 0.9]);
      wandSfx('puff');
      transform(k.o);
    }
  }
  for (let i = WAND.puffs.length - 1; i >= 0; i--) {
    const p = WAND.puffs[i];
    p.t += dt;
    const u = p.t / 0.6;
    if (u >= 1) {
      scene.remove(p.s);
      p.s.material.dispose();
      WAND.puffs.splice(i, 1);
      continue;
    }
    p.s.scale.setScalar(0.4 + u * 3.4);
    p.s.material.opacity = 1 - u * u;
    p.s.material.rotation = u * 1.2;
  }
  for (const [c, T] of WAND.toons) {
    T.left -= dt;
    if (c.lod === 2 && rand() < dt * 5) {
      c.root.getWorldPosition(_wb);
      sparkle(_wb.x + R(-0.4, 0.4), _wb.y + R(0.3, T.h), _wb.z + R(-0.4, 0.4), 1, [1, 0.9, 0.6]);
    }
    if (T.left <= 0) untoon(c);
  }
});
WAND.puffs = [];

/* ---------- the button and key 1 ---------- */
{
  const b = $('#bWand');
  if (b)
    btn('#bWand', () => {
      if (live.started) toggleWand();
    });
}
addEventListener('keydown', e => {
  if (!live.started || e.repeat) return;
  if (e.code === 'Digit1' || e.code === 'Numpad1') toggleWand();
});
