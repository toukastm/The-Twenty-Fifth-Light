import { late, provide } from '../../core/late.js';
import { live } from '../../core/live.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, lerp } from '../../core/kit.js';
import { Vec } from '../../engine/lighting.js';
import { CHARS } from '../../characters/character.js';
import { P, player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { chime, jingle, sfxBus } from '../../audio/sound.js';
import { SLEIGH } from '../../spectacle/sleigh.js';
import {
  TOUR,
  _sq,
  emitDust,
  gallop,
  hopSound,
  reinsUpdate,
  seatWorld,
  sleighPose,
  summonSound
} from '../../spectacle/spectacle.js';
import { OWN_MAX, STORY, clip, tween, wait } from '../clock.js';
import { LIT, WAVE, moodSet } from '../mood.js';
import { SC, shot } from '../camera.js';
import { fade, fadeEl, hold, say } from '../dialogue.js';
import { closer, converse, putPlayer, walkTo } from '../blocking.js';
import { CAST } from '../cast.js';
import { save } from '../save.js';
import { WISHES } from '../script-lines.js';
import { layer } from '../../ui/layers.js';
import { music, rnd } from '../score.js';
import { dress } from '../wardrobe.js';
import { GL } from '../glim.js';
import { bookMake, giftTag, placeSleigh } from './prologue.js';
import { FAWN } from './fawn.js';
import { RIG, rigMake } from './bells.js';
import { RINGL, ringMake } from './gazebo.js';
import { comeForward, crowd, gather, scatter } from './star.js';

/* ---------- what goes in the sack ----------
   The form opens with whatever was chosen before, in the same order, and every change is kept as a draft. */
const pickEl = $('#wishpick');
layer(pickEl, { z: 24 }); // three things have to go in before it can be put away
function wishPick() {
  return new Promise(r => {
    const sel = STORY.bless
      .map(id => WISHES.findIndex(w => w.id === id))
      .filter(i => i >= 0)
      .slice(0, 3);
    pickEl.innerHTML =
      '<div class="sheet night"><h3>往袋子里装什么？<small>What goes into the sack?</small></h3><p class="tip">选三样，带给全世界<small>Choose three things to bring to the whole world</small></p><div class="chips">' +
      WISHES.map(
        (w, i) => '<button type="button" data-i="' + i + '"><b>' + w.zh + '</b><small>' + w.en + '</small></button>'
      ).join('') +
      '</div>' +
      '<p class="line">&nbsp;</p><label>也可以自己写一句（不写也没关系）<small>Or add a line of your own (optional)</small><input type="text" autocomplete="off" enterkeyhint="done"></label><button type="button" class="ok plate" disabled>装好了 · Pack the sack</button></div>';
    pickEl.hidden = false;
    const okb = pickEl.querySelector('.ok'),
      inp = pickEl.querySelector('input'),
      ln = pickEl.querySelector('.line'),
      chips = [...pickEl.querySelectorAll('.chips button')];
    let comp = false,
      dt_ = 0;
    inp.value = STORY.own;
    const keep = () => {
      STORY.bless = sel.map(i => WISHES[i].id);
      STORY.own = clip(inp.value.trim(), OWN_MAX);
      save();
    };
    const show = () => {
      chips.forEach((b, i) => {
        const k = sel.indexOf(i);
        b.classList.toggle('on', k >= 0);
        k >= 0 ? (b.dataset.n = k + 1) : delete b.dataset.n;
        b.setAttribute('aria-pressed', k >= 0);
      });
      const w = WISHES[sel[sel.length - 1]];
      ln.innerHTML = w ? w.line[0] + '<br><small>' + w.line[1] + '</small>' : '&nbsp;';
      okb.disabled = sel.length < 3;
    };
    show();
    inp.onfocus = () => {
      STORY.typing = true;
    };
    inp.onblur = () => {
      STORY.typing = false;
      keep();
    };
    inp.onkeydown = inp.onkeyup = e => {
      e.stopPropagation();
      if (e.type === 'keydown' && e.key === 'Enter' && !e.isComposing) inp.blur();
    };
    const trim = () => {
      const v = clip(inp.value, OWN_MAX);
      if (v !== inp.value) inp.value = v;
    };
    inp.addEventListener('compositionstart', () => {
      comp = true;
    });
    inp.addEventListener('compositionend', () => {
      comp = false;
      trim();
    });
    inp.oninput = () => {
      if (!comp) trim();
      clearTimeout(dt_);
      dt_ = setTimeout(keep, 350);
    };
    for (const b of chips)
      b.onclick = e => {
        e.stopPropagation();
        const i = +b.dataset.i,
          k = sel.indexOf(i);
        if (k >= 0) sel.splice(k, 1);
        else {
          if (sel.length > 2) return;
          sel.push(i);
        }
        chime();
        show();
        keep();
      };
    okb.onclick = e => {
      e.stopPropagation();
      if (sel.length < 3) return;
      clearTimeout(dt_);
      STORY.typing = false;
      keep();
      pickEl.hidden = true;
      r();
    };
  });
}
/* the town as it stands once the star is back: used when the story is picked up again after the tree */
export function litTown() {
  STORY.gear = 5;
  Object.assign(STORY.can, { hear: true, hop: true, laugh: true, kindle: true });
  late.quietSanta();
  late.starMesh(true);
  GL.on = false;
  GL.k = 0;
  GL.g.visible = false;
  WAVE.r = 999;
  moodSet({ ...LIT, moon: 0.74, amb: 0.78, env: 0.84, exp: 1 });
  STORY.flow = 1;
  if (FAWN.m) FAWN.m.g.visible = false;
  FAWN.st = 'off';
  rigMake();
  RIG.glow = 0.25;
  ringMake();
  RINGL.s = [1, 1, 1, 1, 1];
  placeSleigh();
  bookMake();
  gather();
  comeForward();
  for (const n of crowd) n.c.gaze = 0;
  putPlayer(0, 7.7, 0);
  dress('santa');
}
/* the sleigh shakes off its snow; with `now` it is simply ready */
function readySleigh() {
  SLEIGH.root.visible = true;
  SLEIGH.snow.visible = false;
  SLEIGH.seat.position.set(0, 0.6, 0.42);
  SLEIGH.reins.visible = SLEIGH.load.visible = true;
  for (const l of SLEIGH.lamps) l.visible = true;
  SLEIGH.team.forEach((d, i) => {
    d.g.visible = true;
    d.g.scale.setScalar(i === 4 ? 0.62 : 0.95);
  });
  FAWN.st = 'off';
  if (FAWN.m) FAWN.m.g.visible = false;
  reinsUpdate();
}
async function packing(from = 'packing') {
  STORY.phase = 'lit';
  if (from === 'packing') {
    save('packing');
    converse(CAST.bei, 1.4);
    await wait(0.5);
    await say(
      'bei',
      '信都在这儿了。不过我看了一路，全世界的人想要的，其实差不多就是那么几样。',
      'Here are all the letters. But I’ve been reading along the way, and it turns out people all over the world want much the same few things.'
    );
    await wishPick();
    save('packed');
    const w = STORY.bless.map(i => WISHES.find(q => q.id === i).zh).join('、');
    await say(
      'bei',
      '「' + w + '」。……好。收件人：全世界。',
      STORY.bless.map(i => WISHES.find(q => q.id === i).en).join(', ') + '. …Right. Addressed to: the whole world.'
    );
    await say('bei', '寄件人那一栏呢？', 'And the sender?');
    /* the tag comes out of the pocket by itself, and it can be read */
    const tag = giftTag(false),
      f = player.yaw,
      sx = Math.sin(f),
      sz = Math.cos(f),
      p0 = new Vec(player.x + sx * 0.36, P.baseShow + 0.7, player.z + sz * 0.36),
      p1 = new Vec(player.x + sx * 0.62, P.baseShow + 1.12, player.z + sz * 0.62);
    tag.rotation.y = f;
    tag.scale.setScalar(0.01);
    sparkle(p0.x, p0.y + 0.2, p0.z, 14, [1, 0.86, 0.5]);
    shot(new Vec(player.x + sx * 2.3 + sz * 0.5, P.baseShow + 1.4, player.z + sz * 2.3 - sx * 0.5), p1, 1.2, {
      sway: 0.012
    });
    tween(1.3, k => {
      tag.position.lerpVectors(p0, p1, k);
      tag.scale.setScalar(Math.max(0.01, k));
    });
    await wait(2.2);
    await say(
      'zhou',
      '你口袋里那张小卡片。字回来了：“来自：圣诞老人。”',
      'That little tag in your pocket. The writing has come back. “From: Santa Claus.”'
    );
    tag.away();
    converse(CAST.zhou, 1.4);
    await say('zhou', '全世界？只有一个晚上，来得及吗？', 'The whole world, though? In a single night? Is there time?');
    closer(CAST.chen, player, 1.6);
    await wait(0.6);
    await say('chen', '来得及。这一夜，已经还回来了。', 'There’s time. The night has been given back.');
  }
  const x = -9.2,
    z = 13.6;
  shot(new Vec(-4.4, 2.4, 20.6), new Vec(x + 1, 1.3, z), from === 'packing' ? 1.8 : 0);
  await wait(1);
  await say('glim', '还记得那架旧雪橇吗？', 'Remember that old sleigh?');
  summonSound();
  for (let k = 0; k < 5; k++) sparkle(x + rnd(-1, 1), 1 + rnd(0, 1), z + rnd(-1.6, 1.6), 16, [0.95, 0.97, 1]);
  SLEIGH.snow.visible = false;
  SLEIGH.seat.position.set(0, 0.6, 0.42);
  SLEIGH.reins.visible = SLEIGH.load.visible = true;
  for (const l of SLEIGH.lamps) l.visible = true;
  for (const [i, d] of SLEIGH.team.entries()) {
    d.g.visible = true;
    d.g.scale.setScalar(i === 4 ? 0.62 : 0.95);
    const p = d.g.getWorldPosition(new Vec());
    sparkle(p.x, 1, p.z, 12, [1, 0.86, 0.5]);
    if (i === 4) {
      FAWN.st = 'off';
      FAWN.m && (FAWN.m.g.visible = false);
    }
    await wait(0.22);
  }
  reinsUpdate();
  jingle(0.14, 0, sfxBus);
  await say(
    'glim',
    '小鹿说，前面太黑的话，它来带路。',
    'The fawn says: if it’s too dark up ahead, it will lead the way.'
  );
  await say('you', '你呢？', 'And you?');
  await say(
    'glim',
    '星星得站在这里。不过，我分了一点点自己，放在你口袋里了。',
    'A star has to stay where it is. But I’ve put a little piece of myself in your pocket.'
  );
  await say('glim', '跟你学的。', 'I learned that from you.');
  /* board and go */
  const i = CHARS.indexOf(player);
  await walkTo(-6.9, 13.9, 3.4);
  const from_ = new Vec(player.x, P.baseShow, player.z);
  if (i >= 0) CHARS.splice(CHARS.indexOf(player), 1);
  const s = seatWorld().clone(),
    sq = _sq.clone();
  player.pose = 'sit';
  await tween(0.6, k => {
    player.root.position.set(
      lerp(from_.x, s.x, k),
      lerp(from_.y, s.y, k) + Math.sin(k * Math.PI) * 1.2,
      lerp(from_.z, s.z, k)
    );
    player.root.quaternion.slerp(sq, k);
  });
  STORY.riding = true;
  late.WORLD.build();
  hopSound();
  for (const n of crowd) {
    n.c.waveT = 6;
    n.c.happyT = 6;
  }
  music('s-grand');
  shot(new Vec(-13, 2, 22), new Vec(x, 1.6, z), 1);
  await wait(0.8);
  const yaw = 2.35;
  shot(new Vec(-13, 2.2, 22.5), new Vec(x, 2, z), 0, {
    sway: 0.02,
    follow: (p, l) => {
      l.copy(TOUR.pos).y += 1;
    }
  });
  await tween(
    5.2,
    k => {
      const e = k * k,
        d = e * 62;
      sleighPose(
        x + Math.sin(yaw) * d,
        Math.pow(k, 2.2) * 44,
        z + Math.cos(yaw) * d,
        yaw,
        0.5 * Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.6),
        0,
        1
      );
      gallop(0.016, 11);
      reinsUpdate();
      if (Math.random() < 0.8) emitDust(0.016, 1.2);
      const q = seatWorld();
      player.root.position.copy(q);
      player.root.quaternion.copy(_sq);
    },
    v => v
  );
  await fade(1, 0.9, '#071126');
  SC.on = false;
  crowdOff();
  late.WORLD.run();
}
/* picked up again in the air, or just after landing the last light */
export function flightResume(cp) {
  litTown();
  hold();
  readySleigh();
  const i = CHARS.indexOf(player);
  if (i >= 0) CHARS.splice(i, 1);
  player.pose = 'sit';
  STORY.riding = true;
  crowdOff();
  fadeEl.style.background = '#071126';
  fadeEl.dataset.v = 1;
  fadeEl.style.opacity = 1;
  fadeEl.hidden = false;
  late.WORLD.build();
  music('s-grand');
  late.WORLD.run(cp);
}
export function squareResume(cp) {
  litTown();
  hold();
  const n = innerWidth < innerHeight;
  shot(new Vec(2.1 * (n ? 1.3 : 1), 1.7, 7.7 + 3.9 * (n ? 1.3 : 1)), new Vec(0.5, 1.1, 7.7), 0);
  live.fwT = 10;
  live.fwNext = 0.5;
  music('s-grand');
  packing(cp);
}
export function crowdOff() {
  scatter();
}

/* reached from modules that load before this one */
provide({
  packing
});
