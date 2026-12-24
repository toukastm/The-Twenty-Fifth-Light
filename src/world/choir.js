import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import '../characters/townsfolk.js'; // evaluation order: the loader awaits that module first
import { Batch, G, MAT_CH, R, clamp, damp, pick, rand } from '../core/kit.js';
import { TICKS } from '../core/culling.js';
import { scene } from './map.js';
import { camera } from '../engine/renderer.js';
import { A, Vec } from '../engine/lighting.js';
import { DU, dom } from './landmark.js';
import { CHARS, CHOIR_BEAT, Char, randomLook } from '../characters/character.js';
import { P, player } from '../player/input.js';
import { sparkle } from '../fx/particles.js';
import { HYMN, hymnLevel, hymnTo, orgInit } from '../audio/organ.js';
import { ok } from '../audio/sound.js';
import { toast } from '../ui/hud.js';

/* the bells of chapter two play the choir's first phrase themselves */
export { ORGW, choirVoice, orgInit, orgNote } from '../audio/organ.js';

/* ---- p6c_cathedral.js ---- */
/* ===== Christmas Town · inside the cathedral: the door, the inside view, the choir, the organist,
   floating carol lines and the organ (Web Audio), with a crossfade from the town's music at the door =====
   The choir stands on two levels beside the nave. */
export const CATH = {
  L: null,
  s: 1,
  px: 0,
  pz: 0,
  holder: null,
  int: null,
  ext: null,
  furn: null,
  choir: [],
  organist: null,
  verse: null,
  inside: false,
  inZone: null,
  camIn: false,
  inK: 0,
  orgK: 0,
  near: false,
  dDoor: 1e9,
  snowCut: false,
  light: 0,
  songT: 0,
  idle: 99,
  lineKey: '',
  verseA: 0,
  lightOn: false,
  entered: false
};
/* the choir has its tune again once Ella's bells have been rung (and always, when there is no story) */
const canSing = () => !late.STORY.on || late.STORY.free || !!late.STORY.done.voice;
/* how much of it is heard from here: all of it inside; near the west door a little, through the wood */
function heard() {
  if (P.dom) return canSing() ? 1 : 0;
  if (!canSing()) return late.STORY.org; // the bells' last phrase, when the choir first joins in
  const k = clamp(1 - (CATH.dDoor - 3) / 55, 0, 1);
  return 0.42 * k * k;
}
/* the crossfade: the town's music and the gift carols duck inside; the organ swells */
let quiet = true;
function cathAudio() {
  if (!ok()) return;
  const off = CATH.orgK < 0.002 && CATH.inK < 0.002;
  if (off && quiet) return;
  quiet = off;
  orgInit(CATH.px, CATH.pz);
  hymnLevel(off ? 0 : CATH.orgK, off ? 0 : CATH.inK, !!late.STORY.org && !canSing());
  hymnTo(CATH.songT, CATH.orgK > 0.002 && canSing());
}

/* ---------- the floating carol line: Chinese above, English below, in soft gold ---------- */
function verseSprite() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 288;
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false, opacity: 0 });
  const sp = new THREE.Sprite(m);
  sp.scale.set(6.3, 1.772, 1);
  sp.renderOrder = 5;
  sp.userData.draw = (zh, en) => {
    const x = c.getContext('2d', { willReadFrequently: true });
    if (!x) return;
    x.clearRect(0, 0, 1024, 288);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const bg = x.createRadialGradient(512, 149, 42, 512, 149, 475);
    bg.addColorStop(0, '#101527c9');
    bg.addColorStop(0.7, '#10152785');
    bg.addColorStop(1, '#10152700');
    x.fillStyle = bg;
    x.beginPath();
    x.roundRect(10, 23, 1004, 240, 120);
    x.fill();
    x.shadowColor = 'rgba(62,32,2,0.96)';
    x.shadowBlur = 9;
    x.fillStyle = '#ffe9a8';
    x.font = '600 76px "KaiTi","STKaiti","Kaiti SC","Songti SC","Noto Serif SC",serif';
    x.fillText(zh, 512, 104);
    x.shadowBlur = 18;
    x.fillStyle = '#fff4d6';
    x.font = 'italic 500 44px Georgia,"Times New Roman",serif';
    x.fillText(en, 512, 206);
    x.shadowBlur = 0;
    x.fillStyle = 'rgba(255,220,140,0.85)';
    x.font = '34px serif';
    x.fillText('♪', 120, 104);
    x.fillText('♫', 904, 104);
    tx.needsUpdate = true;
  };
  return sp;
}

/* ---------- the choir, the organist, their hymnbooks ---------- */
function hymnbook(col) {
  const b = new Batch();
  b.add(G.box, -0.11, 0, 0, 0.22, 0.03, 0.3, col, { rz: 0.18 });
  b.add(G.box, 0.11, 0, 0, 0.22, 0.03, 0.3, col, { rz: -0.18 });
  b.add(G.box, -0.1, 0.022, 0, 0.2, 0.02, 0.28, 0xfbf7ea, { rz: 0.18 });
  b.add(G.box, 0.1, 0.022, 0, 0.2, 0.02, 0.28, 0xfbf7ea, { rz: -0.18 });
  b.add(G.box, 0, 0.01, 0, 0.03, 0.04, 0.3, 0xe6b64e, { glow: 0.2 });
  const m = b.mesh(MAT_CH);
  m.matrixAutoUpdate = true;
  return m;
}
function cathFurnish() {
  const furn = new THREE.Group();
  furn.name = 'cathedralFurnishings';
  const A = CATH.L.anchors || {},
    ch = A.choir || { x: 0, z: -23.6 },
    og = A.organ;
  const robes = [0x8e1f2b, 0x8e1f2b, 0x1f4f7a];
  const rows = [
    { z: 1.75, lift: 1.055, xs: [-2.78, -1.98, -1.18, 1.18, 1.98, 2.78] },
    { z: 0.82, lift: 1.29, xs: [-2.78, -1.98, -1.18, 1.18, 1.98, 2.78] }
  ];
  let i = 0;
  for (const r of rows)
    for (const x of r.xs) {
      const g = rand() < 0.5 ? 'f' : 'm';
      const look = randomLook({
        g,
        hat: 'none',
        robe: true,
        coat: robes[i % 3 === 2 ? 2 : 0],
        scarf: null,
        scale: R(0.93, 1.03),
        fluff: false
      });
      const c = new Char(look);
      CHARS.splice(CHARS.indexOf(c), 1);
      scene.remove(c.root);
      furn.add(c.root);
      c.x = ch.x * CATH.s + x * 1.0;
      c.z = (ch.z + r.z) * CATH.s;
      c.lift = r.lift;
      c.yaw = (ch.ry || 0) + R(-0.08, 0.08);
      c.pose = 'choir';
      c.wt = i * 0.9;
      const bk = hymnbook(i % 2 ? 0x7a1e28 : 0x1e4a3a);
      bk.position.set(0, 1.03, 0.37);
      bk.scale.setScalar(0.86);
      bk.rotation.x = -0.75;
      c.body.add(bk);
      CATH.choir.push(c);
      i++;
    }
  if (og) {
    const c = new Char(
      randomLook({
        g: 'm',
        hat: 'none',
        coat: 0x2b2b3a,
        coatStyle: 'pea',
        glasses: true,
        scarf: 0xd23a3a,
        old: true,
        scale: 1
      })
    );
    CHARS.splice(CHARS.indexOf(c), 1);
    scene.remove(c.root);
    furn.add(c.root);
    c.x = og.x * CATH.s;
    c.z = og.z * CATH.s;
    c.yaw = og.ry || 0;
    c.pose = 'play';
    c.lift = 6.7;
    CATH.organist = c;
  }
  const v = A.verse || { x: 0, y: 8.4, z: -23.2 };
  CATH.verse = verseSprite();
  CATH.verse.position.set(v.x * CATH.s, v.y, v.z * CATH.s);
  furn.add(CATH.verse);
  furn.visible = false;
  return furn;
}
function cathBind() {
  Object.assign(CATH, {
    holder: dom,
    px: 0,
    pz: dom.position.z,
    int: DU.interiorGroup,
    L: {
      anchors: {
        choir: { x: 0, z: 0 },
        organ: { x: 0, z: 22.69, ry: 0 },
        verse: { x: 0, y: 4.75, z: 2.85 }
      }
    }
  });
  const k = new A.utils.Kit(),
    { chamferBox: bevel, placeAt: at } = A.utils;
  for (const s of [-1, 1])
    for (let row = 0; row < 2; row++) {
      const y = row ? 0.37 : 0.135,
        z = row ? 0.82 : 1.75;
      k.add('oak', bevel(2.46, y, 0.92, 0.018), { m: at(s * 2.01, 0.9 + y * 0.5, z) });
      k.add('fabric', bevel(2.44, 0.018, 0.89, 0.006), { m: at(s * 2.01, 0.91 + y, z), color: '#752539' });
      k.add('brass', bevel(2.47, 0.028, 0.03, 0.007), { m: at(s * 2.01, 0.88 + y, z + 0.46) });
    }
  CATH.furn = cathFurnish();
  CATH.furn.add(k.toGroup('Choir risers'));
  dom.add(CATH.furn);
}
function cathZoneAt(x, z, m = 0) {
  return DU.floorBounds
    .flat()
    .find(
      b => x > b.min.x + m && x < b.max.x - m && z - dom.position.z > b.min.z + m && z - dom.position.z < b.max.z - m
    );
}
function cathSnowIn(x, y, z) {
  return y < 35 && !!cathZoneAt(x, z, -0.6);
}
TICKS.push((dt, t) => {
  const lc = camera.position,
    zone = P.dom ? { passage: false } : null;
  CATH.inside = P.dom;
  CATH.camIn = P.dom;
  CATH.inZone = zone;
  CATH.dDoor = Math.hypot(player.x, player.z - dom.position.z - 26);
  const showInt = DU.interiorGroup.visible;
  CATH.near = showInt;
  CATH.snowCut = showInt;
  CATH.furn.visible = showInt;
  CATH.inK = damp(CATH.inK, P.dom ? 1 : 0, 2.68, dt);
  CATH.orgK = damp(CATH.orgK, heard(), 2.68, dt);

  /* the hymn's clock: it starts again from the first bar after she has been away a while */
  if (showInt || CATH.orgK > 0.004) {
    if (CATH.idle > 12) {
      CATH.songT = 0;
    }
    CATH.idle = 0;
    CATH.songT += dt;
  } else CATH.idle += dt;
  const L = HYMN.loop,
    u = CATH.songT % L,
    bar = Math.floor(u / HYMN.bar);
  CHOIR_BEAT.t = CATH.songT / HYMN.beat;
  CHOIR_BEAT.on = bar < HYMN.bars;
  if (showInt) {
    const cd = c => Math.hypot(CATH.px + c.x - lc.x, CATH.pz + c.z - lc.z);
    for (const c of CATH.choir) c.update(dt, cd(c));
    if (CATH.organist) CATH.organist.update(dt, cd(CATH.organist));
    /* the line that is being sung floats over the choir */
    if (CATH.verse) {
      const li = bar < HYMN.bars ? Math.floor(bar / 4) : -1,
        vi = Math.floor(CATH.songT / L) % HYMN.verses.length,
        key = li < 0 ? '' : vi + '|' + li;
      const want = key && key === CATH.lineKey ? 1 : 0;
      CATH.verseA = damp(CATH.verseA, want, want ? 3 : 7, dt);
      if (key !== CATH.lineKey && CATH.verseA < 0.03) {
        CATH.lineKey = key;
        if (key) {
          const ln = HYMN.verses[vi][li];
          CATH.verse.userData.draw(ln[0], ln[1]);
        }
      }
      const vdist = CATH.verse.getWorldPosition(new Vec()).distanceTo(camera.position),
        vw = clamp(vdist * Math.min(0.84, camera.aspect * 0.77), 2.7, 7.2);
      CATH.verse.scale.set(vw, vw * 0.28125, 1);
      CATH.verse.material.opacity = CATH.verseA * (0.92 + Math.sin(t * 1.7) * 0.06);
      CATH.verse.position.y =
        (CATH.L.anchors && CATH.L.anchors.verse ? CATH.L.anchors.verse.y : 8.4) + Math.sin(t * 0.8) * 0.12;
    }
    if (CHOIR_BEAT.on && rand() < dt * 1.6 && CATH.choir.length) {
      const c = pick(CATH.choir);
      sparkle(CATH.px + c.x, (c.lift || 0) + 2.3, CATH.pz + c.z, 3, [1, 0.85, 0.45]);
    }
  }
  /* a hello the first time she steps in */
  if (CATH.inside && !zone.passage && !CATH.entered) {
    CATH.entered = true;
    toast(
      `<span class="zh">大教堂 · 管风琴和唱诗班在唱《平安夜》</span><span class="en">The cathedral: the organ and the choir are singing Silent Night</span>`,
      3600
    );
  }
  if (!CATH.inside && CATH.dDoor > 40) CATH.entered = false;
  CATH.light = Math.max(CATH.inK, CATH.camIn ? 0.8 : 0);
  cathAudio();
});
cathBind();

/* reached from modules that load before this one */
provide({
  CATH,
  cathSnowIn
});
