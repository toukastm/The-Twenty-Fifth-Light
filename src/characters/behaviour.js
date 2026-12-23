import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import { $ } from '../core/kit.js';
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

export let nearest = null;
export function updateNPCs(dt) {
  nearest = null;
  let nd = 4.3;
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
    if (d < nd) {
      nd = d;
      nearest = n;
    }
  }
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
