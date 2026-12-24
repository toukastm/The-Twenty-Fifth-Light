import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { $, lerp } from '../core/kit.js';
import { BND, blocked } from '../core/collision.js';
import { applyProj, camera } from '../engine/renderer.js';
import { sky } from '../engine/lighting.js';
import { dom } from '../world/landmark.js';
import { pavement } from '../world/streets.js';
import { hWorld } from '../world/scenery.js';
import { GIFTS } from '../world/gifts.js';
import { HOUSES, blockAt } from '../world/houses.js';
import { CATS, DOGS } from '../characters/animals.js';
import { CAM, P, player } from '../player/input.js';
import { BUS } from '../world/bus.js';
import { toggleBgm } from '../audio/music.js';
import { layer } from './layers.js';
import { ACTIVE, toast } from './hud.js';
import { drawMap } from './minimap.js';
import { beginGuide, panelUpdate, refreshNear, setPlace, toggleView, updateDoors } from '../player/navigation.js';
import { SHC, updateCamera } from '../player/controller.js';
import { TOUR } from '../spectacle/spectacle.js';

export const treeLoc = [4.9, 14.7, 0.26, -0.108],
  churchLoc = [0.72, dom.position.z + 33, 0, -0.11];
export const firstOf = v => HOUSES.find(h => h.v === v);
const atDoor = h => {
  const e = h.asset.userData.entrances[0].outside,
    p = hWorld(h, e.x, 0, e.z + 0.38);
  return [p.x, p.z, h.ry, 0.085];
};
export const routes = [
  ['圣诞树', 'Market Square', treeLoc],
  ['科隆大教堂', 'Cathedral', [0.72, -31.5, 0, -0.214]],
  ['教堂西门', 'West doors', churchLoc],
  ['五层运河屋', 'Canal house', atDoor(firstOf(4))],
  ['木桁架屋', 'Fachwerk', atDoor(firstOf(0))],
  ['钟形山墙屋', 'Bell gable', atDoor(firstOf(2))],
  ['阶梯山墙屋', 'Step gable', atDoor(firstOf(1))],
  ['转角商人宅', 'Merchant house', atDoor(firstOf(3))],
  ['溜冰池', 'Skating pond', [32, 40.8, 0, 0.19]],
  ['礼物林', 'Gift Grove', [34.2, 99.3, 0, 0.16]],
  ['雪中凉亭', 'Gazebo', [-32, 100.5, 0, 0.2]],
  ['南门', 'South gate', [0, 117, 0, 0.12]]
];
export const navMenu = $('#navMenu');
export function travel(v) {
  if (TOUR.lock) return;
  live.guide = null;
  live.jumpReq = live.talkReq = live.waveReq = false;
  setPlace(null, -1);
  const [x, z, yaw, pitch] = v;
  P.region = null;
  player.place(x, z, yaw + Math.PI);
  P.heading = player.yaw;
  P.vx = P.vz = P.vy = player.y = 0;
  P.base = P.baseShow = pavement(x, z);
  CAM.yaw = yaw;
  CAM.pitch = pitch;
  CAM.pitchCur = Math.max(0.04, pitch);
  CAM.tiltCur = Math.max(0, 0.04 - pitch);
  CAM.fpPitch = pitch;
  CAM.zoom = 1;
  CAM.distCur = 7.6;
  CAM.look.set(x, 1.2 + P.base, z);
  CAM.lastDrag = performance.now();
  live.nearT = 0;
  SHC.x = 1e9;
  live.lightTick = 0;
  for (const n of ACTIVE) n.bubT = 0;
  navMenu.hidden = true;
  updateDoors(0.02);
  refreshNear();
  panelUpdate();
  updateCamera(0.016);
  drawMap();
}
for (const [zh, en, point] of routes) {
  const b = document.createElement('button');
  b.innerHTML = '<strong>' + zh + '</strong><small>' + en + '</small>';
  b.addEventListener('click', () => travel(point));
  $('#places').appendChild(b);
}
const watchButtons = $('#friends'),
  petTab = $('#petTab'),
  mapTab = $('#mapTab');
function browseMode(pets) {
  $('#places').hidden = pets;
  watchButtons.hidden = !pets;
  petTab.setAttribute('aria-pressed', String(pets));
  mapTab.setAttribute('aria-pressed', String(!pets));
  $('#navFoot').innerHTML = pets
    ? '会走到它跟前，用你的眼睛看。<small>You will meet them at eye level.</small>'
    : '每一扇门都开着。在门口可以让人领着上楼。<small>Every door is open. At a doorway you can be shown up the stairs.</small>';
}
petTab.onclick = () => browseMode(true);
mapTab.onclick = () => browseMode(false);
browseMode(false);
const catNames = ['橘斑猫', '奶牛猫', '布偶猫', '英国短毛猫', '暹罗猫', '三花猫', '黑猫'];
function meetPet(p, name) {
  const high = !!p.perch && p.mode === 'eave';
  const base = high ? p.perch.house.ry : p.yaw + 0.56;
  let loc;
  for (const d of high ? [5.45, 4.65, 5.95] : [3.55, 4.45, 2.7]) {
    for (const a of [0, -0.52, 0.52, -1, 1, -1.55, 1.55, 2.25, -2.25, Math.PI]) {
      const yaw = base + a,
        x = p.x + d * Math.sin(yaw),
        z = p.z + d * Math.cos(yaw);
      if (
        blockAt(x, z) ||
        blocked(x, z, 0.43) ||
        x < BND.x0 + 0.2 ||
        z < BND.z0 + 0.2 ||
        x > BND.x1 - 0.2 ||
        z > BND.z1 - 0.2 ||
        Math.hypot(x - BUS.x, z - BUS.z) < 3.5 ||
        GIFTS.some(g => Math.hypot(g.x - x, g.z - z) < 1.65)
      )
        continue;
      let ok = true;
      for (let f = 0.18; f < 0.94; f += 0.14)
        if (blocked(lerp(x, p.x, f), lerp(z, p.z, f), 0.19)) {
          ok = false;
          break;
        }
      if (ok) {
        loc = [x, z, yaw, Math.atan2(pavement(x, z) + 1.5 - p.y - (p.kind === 'dog' ? 0.41 : 0.245), d)];
        break;
      }
    }
    if (loc) break;
  }
  if (!loc) {
    toast(
      '<span class="zh">它正在拐弯，请稍后再找它</span><span class="en">Try again when it comes into view.</span>',
      2400
    );
    return;
  }
  toggleView(true);
  CAM.fpK = 1;
  applyProj(1);
  travel(loc);
  CAM.fpPitch = loc[3];
  toast('<span class="zh">' + name + '</span><span class="en">' + p.breed.replaceAll('_', ' ') + '</span>', 1750);
}
for (let i = 0; i < 7; i++)
  for (const pet of [DOGS[i], CATS[i]]) {
    const b = document.createElement('button'),
      name = pet.sp?.zh || catNames[i];
    b.innerHTML = '<strong>' + name + '</strong><small>' + pet.breed.replaceAll('_', ' ') + '</small>';
    b.onclick = () => meetPet(pet, name);
    watchButtons.append(b);
  }

/* before the gatekeeper has let you in and you have seen the square for yourself, there is nowhere to jump to yet */
export const navAllowed = () => !late.STORY.on || late.STORY.free || !!late.STORY.done.square;
export function navToggle() {
  if (live.started && !late.STORY.lock && !TOUR.lock && $('#letter').hidden && navAllowed()) {
    navMenu.hidden = !navMenu.hidden;
    toggleBgm(false);
    $('#help').hidden = true;
  }
}
$('#browse').onclick = navToggle;
$('#navClose').onclick = navToggle;
navMenu.addEventListener('pointerdown', e => {
  if (e.target === navMenu) navToggle();
});
layer(navMenu, { z: 24, key: 'KeyG', close: navToggle });
$('#hintShow').onclick = () => late.toggleHelp(true);
addEventListener('keydown', e => {
  if (!live.started || e.repeat) return;
  if (e.code === 'KeyG') navToggle();
  if (e.code === 'KeyB') beginGuide(1);
  if (e.code === 'KeyN') beginGuide(-1);
});
export function cover() {
  const narrow = innerWidth / innerHeight < 1.08;
  if (narrow) camera.position.set(10.85, 4.1, 28);
  else camera.position.set(9.95, 5.7, 24);
  if (narrow) camera.lookAt(1.4, 4.5, 0);
  else camera.lookAt(-8.6, 10.7, 0);
  camera.updateMatrixWorld();
  sky.position.copy(camera.position);
}

/* reached from modules that load before this one */
provide({
  navMenu
});
