import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import { $, clamp, damp } from '../core/kit.js';
import { byDevice, glyph } from '../ui/device.js';
import { TCFG } from '../core/collision.js';
import { camera } from '../engine/renderer.js';
import { pavement } from '../world/streets.js';
import { GIFTS } from '../world/gifts.js';
import { NPCS, npcUpdate } from './townsfolk.js';
import { P, player, talkBtn } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { MUS, openGift } from '../audio/music.js';
import { greet } from '../player/controller.js';

/* ---------- where people look, how cold they are, the snow on their shoulders ---------- */
const dialogue = $('#dlg');
function lookTo(c, x, y, z, k, dt) {
  if (c.lookK < 0.05) {
    c.lookX = x;
    c.lookY = y;
    c.lookZ = z;
  } else {
    c.lookX = damp(c.lookX, x, 16, dt);
    c.lookY = damp(c.lookY, y, 16, dt);
    c.lookZ = damp(c.lookZ, z, 16, dt);
  }
  c.lookK = damp(c.lookK, k, 5, dt);
}
const eyesOf = c => (c.lift || 0) + c.y + (c.seated ? 1.2 : 1.5) * c.scale;
/* the town is dark and frozen at first: people standing outdoors hold themselves and shiver; lamplight ends that */
const chill = () => clamp((0.42 - late.MOOD.lamp) / 0.26, 0, 1);
function attend(n, d, frost, dt) {
  const c = n.c,
    out = !n.house,
    idle = c.speed < 0.1,
    k = d < 3.2 ? 1 : d < 6.5 ? (6.5 - d) / 3.3 : 0;
  if (k > 0) lookTo(c, player.x, eyesOf(player), player.z, n.focusT > 0 ? 1 : k * (idle ? 1 : 0.7), dt);
  else c.lookK = damp(c.lookK, 0, 3, dt);
  c.indoors = !out;
  c.cold = damp(c.cold, out && idle && c.happyT <= 0 ? frost * (c.talkT > 0 || n.focusT > 0 ? 0.3 : 1) : 0, 2.5, dt);
  c.snowOn = damp(c.snowOn, out ? (n.role === 'static' ? 0.85 : 0.5) : 0, 0.4, dt);
}
/* the player looks at whoever is speaking, or at whoever is close by and in front */
function attendPlayer(speaker, near, frost, dt) {
  const glim = late.GL,
    c = speaker || (near && near.c);
  if (glim?.on && !dialogue.hidden && dialogue.dataset.who === 'glim')
    lookTo(player, glim.p.x, glim.p.y, glim.p.z, 0.9, dt);
  else if (c && player.speed < 1) lookTo(player, c.x, eyesOf(c), c.z, 1, dt);
  else player.lookK = damp(player.lookK, 0, 4, dt);
  const out = !P.house && !P.dom,
    lying = Math.abs(player.root.rotation.x) > 0.2;
  player.indoors = !out;
  player.cold = damp(
    player.cold,
    out && !lying && player.speed < 0.1 && player.vital < 0.5 && player.happyT <= 0 ? frost * 0.85 : 0,
    2,
    dt
  );
  player.snowOn = lying ? 1 : damp(player.snowOn, out ? 0.4 : 0, player.speed > 1 ? 0.5 : 0.12, dt);
}

export let nearest = null;
export function updateNPCs(dt) {
  nearest = null;
  let nd = 4.3,
    speaker = null;
  const frost = chill();
  const px = player.x,
    pz = player.z;
  const farN = TCFG.cull.npc,
    cxm = camera.position.x,
    czm = camera.position.z;
  for (const n of NPCS) {
    const c = n.c;
    let vis = n.away ? false : n.house ? n.house.near : true;
    /* far townsfolk outdoors are hidden and only stepped four times a second */
    if (vis && !n.house && Math.hypot(c.x - cxm, c.z - czm) > farN) {
      c.root.visible = false;
      n.acc = (n.acc || 0) + dt;
      if (n.acc > 0.25) {
        npcUpdate(n, n.acc, player);
        n.acc = 0;
      }
      continue;
    }
    c.root.visible = vis;
    if (!vis) continue;
    if (n.acc) {
      npcUpdate(n, n.acc, player);
      n.acc = 0;
    }
    npcUpdate(n, dt, player);
    if (n.pose !== 'sit') c.lift = n.house ? n.house.asset.userData.floorLevels[0] : pavement(c.x, c.z);
    const dc = Math.hypot(c.x - camera.position.x, c.z - camera.position.z);
    attend(n, n.house === P.house ? Math.hypot(c.x - px, c.z - pz) : 99, frost, dt);
    if (c.talkT > 0 && dc < 9 && (!speaker || c.talkT > speaker.talkT)) speaker = c;
    c.update(dt, dc);
    if (
      n.house !== P.house ||
      late.TOUR.lock ||
      P.dom ||
      (P.house && P.floor !== 0) ||
      !live.started ||
      !late.navMenu.hidden ||
      !$('#help').hidden ||
      !$('#letter').hidden
    )
      continue;
    const d = Math.hypot(c.x - px, c.z - pz);
    if (d > n.greetR + 2) n.ready = true;
    if (d < n.greetR && n.ready && n.cool <= 0) greet(n);
    /* somebody the story knows by name is easier to address than somebody who happens to pass between */
    const reach = d - (n.who && d < 3 ? 1.1 : 0);
    if (reach < nd) {
      nd = reach;
      nearest = n;
    }
  }
  attendPlayer(speaker, nearest, frost, dt);
  giftNear = -1;
  if (late.TOUR.lock) {
    if (live.talkReq && late.TOUR.phase === 'wait') late.tourBoard();
    live.talkReq = live.waveReq = false;
  }
  if (!P.house && !P.dom && !late.TOUR.lock) {
    let gd = 2.5;
    for (const g of GIFTS) {
      const d = Math.hypot(g.x - px, g.z - pz) - 0.6;
      if (d < gd && (!nearest || d < nd)) {
        gd = d;
        giftNear = g.i;
      }
    }
  }
  if (live.talkReq) {
    const taken = late.storyAct() || late.storyTalk(nearest); // the story gets first refusal
    if (taken);
    else if (giftNear >= 0) openGift(giftNear);
    else if (nearest) {
      greet(nearest);
      nearest.cool = 0;
    }
  }
  live.talkReq = false;
  if (live.waveReq) {
    late.storyLaugh();
    player.waveT = 1.6;
    player.happyT = 1.6;
    sparkle(player.x, P.base + 2.2, player.z, 6, [1, 0.7, 0.8]);
    for (const n of NPCS) {
      if (n.house !== P.house || !n.c.root.visible || P.dom || (P.house && P.floor !== 0)) continue;
      if (Math.hypot(n.c.x - px, n.c.z - pz) < 8) {
        if (!n.met || n.cool <= 0) greet(n);
        else {
          n.c.waveT = 1.4;
          n.c.happyT = 1.4;
          n.focusT = 2;
        }
      }
    }
  }
  live.waveReq = false;
  talkBtn.classList.toggle('on', !!nearest || giftNear >= 0 || !!late.STORY.near);
  const tl =
    late.storyBtn() ||
    (giftNear < 0
      ? '说话<span>Talk</span>'
      : MUS.gift === giftNear
        ? '停止<span>Stop</span>'
        : '打开<span>Open</span>');
  if (tl !== talkLbl) {
    talkLbl = tl;
    talkBtn.innerHTML = tl;
  }
  const gh =
    late.storyPrompt() ??
    (giftNear < 0
      ? ''
      : MUS.gift === giftNear
        ? byDevice({ keys: glyph('act') + '合上礼物', touch: '点礼物或按「停止」', pad: glyph('act') + '合上礼物' }) +
          '，音乐会停<small>Close the gift and its music stops</small>'
        : byDevice({ keys: glyph('act') + '打开礼物', touch: '点礼物或按「打开」', pad: glyph('act') + '打开礼物' }) +
          '<small>Open the gift</small>');
  if (gh !== ghTxt) {
    ghTxt = gh;
    ghEl.innerHTML = gh;
    ghEl.hidden = !gh;
  }
}
export let giftNear = -1,
  talkLbl = '',
  ghTxt = '';
const ghEl = $('#gh');

/* ---------- main loop ---------- */
export const clock = { last: performance.now(), t: 0 };
live.frameN = 0;
live.lowQ = false;

/* reached from modules that load before this one */
provide({
  clock
});
