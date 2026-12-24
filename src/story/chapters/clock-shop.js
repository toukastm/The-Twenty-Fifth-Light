import * as THREE from 'three';
import { late, provide } from '../../core/late.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $, Batch, G, MAT_IN, TAU, angWrap, clamp, lerp } from '../../core/kit.js';
import { TICKS } from '../../core/culling.js';
import { scene } from '../../world/map.js';
import { Vec } from '../../engine/lighting.js';
import { dom } from '../../world/landmark.js';
import { hLocal, hWorld } from '../../world/scenery.js';
import { P, player } from '../../player/input.js';
import { sparkle } from '../../fx/particles.js';
import { cardBus, cel, ok } from '../../audio/sound.js';
import { NOTE } from '../../audio/music.js';
import { STORY, tween, until, wait } from '../clock.js';
import { shot } from '../camera.js';
import { cap, choose, fade, hold, release, say } from '../dialogue.js';
import { setGoal, spot, unspot } from '../goals.js';
import { putPlayer, stand, walkTo } from '../blocking.js';
import { save } from '../save.js';
import { chord, music, tickSound, toll } from '../score.js';
import { GL } from '../glim.js';
import { MEM, RED } from '../memory-stage.js';
import { gain } from '../keepsakes.js';
import { CAST } from '../cast.js';

/* ---------- 第三章 · 最后一分钟 ---------- */
function clockStage() {
  STORY.phase = 'clock';
  if (STORY.lock) {
    until(() => !STORY.lock).then(clockStage);
    return;
  }
  tickT = 0;
  const c = CAST.chen,
    h = c.house,
    d = h.doorPos;
  c.quiet = true;
  c.role = 'static';
  chenRoom();
  hold();
  (async () => {
    music('off');
    await wait(0.5);
    await say('glim', '……你听。', '…Listen.');
    for (let i = 0; i < 4; i++) {
      tickSound(0.2);
      await wait(0.8);
    }
    await say(
      'glim',
      '有人在上发条。很轻，很舍不得。',
      'Someone is winding a clock. Very softly, as if they can’t bear to.'
    );
    await say('glim', '是从玩具铺传来的。', 'It’s coming from the toy shop.');
    release(0);
    setGoal('去玩具铺，找那个声音', 'Find the sound in the toy shop', { x: d.x, z: d.z });
    c.sp = spot({ n: c, r: 2.6, zh: '坐到他身边', en: 'Sit down beside him', btn: ['坐下', 'Sit'], fn: chenTalk });
  })();
}
let tickT = 0,
  chairs = null;
export function tickStep(dt) {
  if (STORY.phase !== 'clock' || STORY.lock || STORY.done.night) return;
  const c = CAST.chen.c,
    d = Math.hypot(c.x - player.x, c.z - player.z);
  if ((tickT -= dt) < 0) {
    tickT = 1;
    tickSound(clamp(1.1 - d / 60, 0.02, 1) * 0.16);
  }
}
function chenRoom() {
  const c = CAST.chen,
    h = c.house,
    [a, b] = [h.spots[0], h.spots[1]],
    y = h.asset.userData.floorLevels[0],
    yaw = Math.atan2(b.x - a.x, b.z - a.z),
    d = Math.min(1.75, Math.hypot(b.x - a.x, b.z - a.z));
  c.c.x = a.x;
  c.c.z = a.z;
  c.c.yaw = c.baseYaw = yaw;
  c.pose = c.c.pose = 'sit';
  c.c.lift = y + 0.13;
  const q = { x: a.x + Math.sin(yaw) * d, z: a.z + Math.cos(yaw) * d };
  const chair = (k, s) => {
    k.add(G.box, 0, 0.42, 0, 0.62, 0.07, 0.6, 0x7a4a2e);
    for (const [x, z] of [
      [-0.26, -0.25],
      [0.26, -0.25],
      [-0.26, 0.25],
      [0.26, 0.25]
    ])
      k.add(G.box, x, 0.2, z, 0.06, 0.42, 0.06, 0x6b4028);
    k.add(G.box, 0, 0.85, -0.28, 0.62, 0.8, 0.06, 0x7a4a2e);
    k.add(G.box, 0, 0.47, 0, 0.54, 0.06, 0.5, s);
  };
  if (!chairs) {
    chairs = new THREE.Group();
    scene.add(chairs);
    for (const [p, r, s, shawl] of [
      [a, yaw, 0x3f5f8a, 0],
      [q, yaw + Math.PI, 0x9a3f55, 1]
    ]) {
      const k = new Batch();
      chair(k, s);
      if (shawl) {
        k.add(G.box, 0, 1.22, -0.28, 0.68, 0.1, 0.16, 0xe9d5c0);
        k.add(G.box, 0.12, 1, -0.23, 0.36, 0.46, 0.05, 0xe9d5c0, { rz: 0.08 });
        for (let i = 0; i < 6; i++) k.add(G.box, -0.02 + i * 0.06, 0.74, -0.22, 0.02, 0.08, 0.03, 0xc98a8a);
      }
      const m = k.mesh(MAT_IN);
      m.position.set(p.x, y, p.z);
      m.rotation.y = r;
      m.updateMatrix();
      chairs.add(m);
    }
  }
  TICKS.push(() => {
    if (chairs) chairs.visible = !!h.near;
  });
  CAST.chen.seat = { ...q, y, yaw: yaw + Math.PI };
  return CAST.chen.seat;
}
/* inside a house: a camera that looks into his face, past the other chair, with nothing hanging, standing or built in between.
   Every candidate is checked with real rays from his eyes, so garlands and chandeliers count as much as walls do */
function roomView(h, who, seat, y) {
  const u = h.asset.userData,
    n = innerWidth < innerHeight,
    m = { x: (who.x + seat.x) / 2, z: (who.z + seat.z) / 2 },
    list = [],
    solid = [];
  h.asset.traverseVisible(o => {
    if (o.isMesh && !o.material.transparent) solid.push(o);
  });
  if (chairs) for (const c of chairs.children) solid.push(c);
  who.root.updateWorldMatrix(true, true);
  const hb = new THREE.Box3().setFromObject(who.headMesh),
    hc = hb.getCenter(new Vec()),
    f = new Vec(Math.sin(who.yaw), 0, Math.cos(who.yaw)),
    r = new Vec(f.z, 0, -f.x),
    e = hc.y - 0.04,
    eyes = [
      new Vec(hc.x, e, hc.z).addScaledVector(f, 0.52).addScaledVector(r, 0.2),
      new Vec(hc.x, e, hc.z).addScaledVector(f, 0.52).addScaledVector(r, -0.2),
      new Vec(hc.x, e - 0.24, hc.z).addScaledVector(f, 0.55)
    ],
    other = new Vec(seat.x, y + 1.25, seat.z).addScaledVector(f, 0.0);
  for (const R of n ? [3.1, 3.5, 3.9, 4.3, 2.7] : [2.6, 3, 3.4, 3.8, 2.2])
    for (const H of [1.35, 1.6, 1.9, 2.25, 2.7, 3.2])
      for (let k = 0; k < 48; k++) {
        const a = (k * TAU) / 48,
          w = { x: m.x + Math.sin(a) * R, z: m.z + Math.cos(a) * R },
          l = hLocal(h, w.x, w.z);
        if (Math.abs(l.x) > h.W / 2 - 0.42 || l.z > h.D / 2 - 0.42 || l.z < -h.D / 2 + 0.42) continue;
        const th = Math.abs(angWrap(Math.atan2(w.x - who.x, w.z - who.z) - who.yaw)),
          sep = Math.abs(angWrap(Math.atan2(who.x - w.x, who.z - w.z) - Math.atan2(seat.x - w.x, seat.z - w.z)));
        if (th > 1.35 || sep < (n ? 0.26 : 0.3) || sep > (n ? 0.62 : 0.95)) continue;
        list.push({
          w,
          H,
          s:
            -Math.abs(th - 0.7) * 2 -
            Math.abs(H - 1.6) * 0.6 -
            Math.abs(R - (n ? 3.5 : 2.9)) * 0.35 -
            (n ? Math.max(0, sep - 0.36) * 7 : 0)
        });
      }
  list.sort((p, q) => q.s - p.s);
  const ray = new THREE.Raycaster(),
    d = new Vec(),
    cam_ = new Vec();
  let tries = 0;
  for (const c of list) {
    if (tries++ > 150) break;
    cam_.set(c.w.x, y + c.H, c.w.z);
    let ok_ = true;
    for (const p of [...eyes, other]) {
      d.copy(cam_).sub(p);
      const L = d.length();
      ray.set(p, d.multiplyScalar(1 / L));
      ray.near = p === other ? 0.75 : 0.04;
      ray.far = L + 0.25;
      if (ray.intersectObjects(solid, false).length) {
        ok_ = false;
        break;
      }
    }
    if (ok_) {
      roomView.tries = tries;
      return cam_;
    }
  }
  roomView.tries = -1;
  const t = hLocal(h, m.x, m.z);
  return hWorld(h, t.x + 0.4, y + 5.2, t.z + 1);
}
async function chenTalk() {
  const c = CAST.chen,
    h = c.house,
    s = c.seat;
  unspot(c.sp);
  hold();
  GL.at = new Vec((c.c.x + s.x) / 2, s.y + 1.9, (c.c.z + s.z) / 2);
  await walkTo(s.x, s.z, 1.6, s.yaw);
  player.pose = 'sit';
  player.y = 0.16;
  const mx = (c.c.x + s.x) / 2,
    mz = (c.c.z + s.z) / 2,
    rv = roomView(h, c.c, s, s.y);
  shot(
    rv,
    new Vec(
      lerp(mx, c.c.x, innerWidth < innerHeight ? 0.06 : 0.25),
      s.y + (innerWidth < innerHeight ? 0.72 : 0.86),
      lerp(mz, c.c.z, innerWidth < innerHeight ? 0.06 : 0.25)
    ),
    1.6,
    { sway: 0.012 }
  );
  const keep = until(() => {
    if (!P.house) return true;
    player.y = 0.16;
    P.vy = 0;
    return false;
  });
  await wait(1.5);
  await say('chen', '门没锁。我猜，你今晚会来。', 'The door wasn’t locked. I thought you might come tonight.');
  await say('chen', '坐吧。那把椅子是她的。她不会介意。', 'Sit. That chair is hers. She won’t mind.');
  tickSound();
  await say('chen', '十一点五十九分。', '11:59.');
  await say(
    'chen',
    '去年的平安夜，她病得很重。医生说，也许等不到天亮。',
    'Last Christmas Eve she was very ill. The doctor said perhaps not until morning.'
  );
  await say(
    'chen',
    '我坐在这儿求，不管是谁在听：别让这一夜过去。',
    'I sat right here and begged whoever was listening: please don’t let this night end.'
  );
  await say('chen', '然后，有人敲门。', 'And then someone knocked.');
  await fade(1, 0.7, '#0b0a14');
  const M = MEM;
  M.open();
  music('s-box');
  M.prop(b => {
    b.add(G.box, 0, 2.4, -2.3, 16, 4.8, 0.2, 0x6e4634);
    b.add(G.box, -4.2, 2.4, 0, 0.2, 4.8, 9, 0x5f3b2c);
    b.add(G.box, 0, 0.5, -2.17, 16, 1, 0.06, 0x5a3526);
    b.add(G.box, 0, 1.03, -2.14, 16, 0.07, 0.1, 0x8a5a3c);
    b.add(G.box, -1.9, 1.75, -2.18, 1, 1.2, 0.05, 0x20315a, { glow: 0.5 });
    b.add(G.box, -1.9, 1.75, -2.15, 1.1, 0.06, 0.08, 0xe8d8b8);
    b.add(G.box, -1.9, 1.75, -2.15, 0.06, 1.3, 0.08, 0xe8d8b8);
    b.add(G.box, 1.9, 1, -2.1, 1.5, 2, 0.5, 0x8d8078);
    b.add(G.box, 1.9, 0.7, -1.84, 0.9, 1, 0.05, 0x1c0f0c);
    for (let i = 0; i < 5; i++)
      b.add(G.sphL, 1.62 + i * 0.14, 0.42 + (i % 2) * 0.14, -1.8, 0.1, 0.16, 0.05, 0xff9a3a, { glow: 1.4 });
    b.add(G.box, 0, 0.02, 1.4, 16, 0.06, 9, 0x7d5138);
    for (let i = -8; i < 9; i++) b.add(G.box, i * 0.95, 0.054, 1.4, 0.03, 0.01, 9, 0x5d3a28);
    b.add(G.box, 0, 0.06, 0.2, 3, 0.03, 2.1, 0x8e2f3c);
  });
  M.prop(
    k => {
      k.add(G.box, 0, 0.42, 0, 0.62, 0.07, 0.6, 0x7a4a2e);
      k.add(G.box, 0, 0.85, -0.28, 0.62, 0.8, 0.06, 0x7a4a2e);
      for (const x of [-0.26, 0.26]) k.add(G.box, x, 0.2, 0, 0.06, 0.42, 0.5, 0x6b4028);
    },
    -0.75,
    -0.3,
    0.7
  );
  M.fire(1.7, 0.9, -1.1, 14);
  const cc = M.actor(CAST.chen.c.look, -0.75, -0.3, 0.7);
  cc.pose = 'sit';
  cc.lift = 0.13;
  const r = M.actor(RED(), 0.55, 0.75, -2.2);
  M.cam([2.3, 1.35, 3.3], [-0.1, 1.05, 0], [1.35, 1.35, 2.8], [-0.05, 1.1, 0.1], 17);
  M.step(0.2);
  await fade(0, 1);
  await cap(
    '一个穿红衣服的人。没有说“节哀”，也没有说“会好的”。',
    'Someone in red. They didn’t say “be strong.” They didn’t say “it will be all right.”',
    4.6
  );
  await cap(
    '只是把一块表放进他手里：“这是我的夜。本来够我走遍全世界。你拿去用。”',
    'They put a watch in his hand. “This is my night. It’s long enough to get around the whole world. You have it.”',
    5.4
  );
  await cap('那个人转过身来。', 'Then that someone turned around.', 1.6);
  const y0 = r.yaw;
  await tween(1.6, u => {
    r.yaw = y0 + angWrap(0.42 - y0) * u;
  });
  M.cam([1.35, 1.35, 2.8], [-0.05, 1.1, 0.1], [1.6, 1.5, 3.75], [0.42, 1.3, 0.7], 3);
  chord(['E5', 'G5', 'C6'], 0.05, 0.16);
  await wait(1.9);
  cap('是你。', 'It was you.', 3.2, 'low big');
  await wait(1.5);
  r.happyT = 3;
  await wait(2.3);
  await fade(1, 0.9, '#0b0a14');
  M.close();
  music('off');
  await wait(0.2);
  await fade(0, 1);
  let wound = false;
  const q = await choose([
    ['这块表……是我的。', 'That watch… it’s mine.'],
    ['她都讲了些什么？', 'What did she talk about?'],
    ['再坐一会儿吧。', 'Let’s sit a little longer.']
  ]);
  if (q === 0) {
    await say('chen', '我知道。……再等一下，好不好。', 'I know. …Just a little longer. Would that be all right?');
  }
  if (q < 2) {
    await say(
      'chen',
      '我们有了很长、很长的一夜。她把年轻时候的事，从头讲了一遍。',
      'We had a long, long night. She told me everything, right from when we were young.'
    );
    await say(
      'chen',
      '她说我做的第一个玩具，是一只不会走路的鸭子。她为这个笑了我四十年。',
      'She said the first toy I ever made was a duck that couldn’t walk. She laughed at me for forty years about that duck.'
    );
  } else await say('chen', '……好。那就再坐一会儿。', '…Yes. Let’s sit a little longer.');
  await windBox();
  await say(
    'chen',
    '后来，她睡着了。我就再也没敢让它走下去。',
    'Then she fell asleep. And I have never dared let it run again.'
  );
  await say(
    'chen',
    '她最后一句话是：“天亮了，记得出去看雪。”',
    'The last thing she said was: “When it gets light, remember to go out and see the snow.”'
  );
  await wait(0.9);
  await say(
    'chen',
    '……你看我。我把她的雪停在半空里，一停就是一年。',
    '…And look at me. I’ve kept her snow hanging in the air for a whole year.'
  );
  await wait(0.6);
  await say(
    'glim',
    '今年的钟走到十一点五十九分，正好走进了去年那一分钟。那场雪，还在里面等着。',
    'This year’s clock reached the minute where last year’s snow was still waiting.'
  );
  await say(
    'chen',
    '拿回去吧。谢谢你，借给我这么长的一夜。',
    'Take it back. Thank you for lending me so long a night.'
  );
  player.pose = null;
  player.y = 0;
  sparkle(mx, s.y + 1.3, mz, 30, [1, 0.86, 0.5]);
  tickSound(0.3);
  await wait(1);
  tickSound(0.3);
  await wait(1);
  await fade(1, 1, '#05070f');
  snowOut();
}
/* winding the little music box together: eight turns, the whole first line */
async function windBox() {
  const hEl = $('#wind');
  hEl.hidden = false;
  const N = ['E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'D5'];
  let n = 0,
    req = false;
  const go = () => {
    req = true;
  };
  hEl.onpointerdown = e => {
    e.preventDefault();
    e.stopPropagation();
    go();
  };
  const mode = {
    key: e => {
      if (['Space', 'Enter', 'KeyE'].includes(e.code)) {
        if (!e.repeat) go();
        return true;
      }
    }
  };
  STORY.mode = mode;
  hEl.querySelector('p').innerHTML = '他递给你一只八音盒。<small>He hands you a music box.</small>';
  while (n < N.length) {
    let T = 0;
    await until(dt => {
      T += dt;
      return req || (STORY.fast && T > 0.15) || T > 25;
    });
    req = false;
    if (ok()) cel(NOTE(N[n]), 0.02, 0.1, 2.6, cardBus);
    tickSound(0.05);
    n++;
    hEl.style.setProperty('--w', n / N.length);
    player.castT = 0.3;
    await wait(0.16);
  }
  STORY.mode = null;
  hEl.hidden = true;
  music('s-box');
  CAST.chen.c.happyT = 2;
  await cap('你们没有说话。坐了一会儿。', 'Neither of you spoke. You just sat for a while.', 5);
}
async function snowOut() {
  const c = CAST.chen,
    h = c.house,
    e = h.asset.userData.entrances[0].outside;
  c.pose = c.c.pose = null;
  const a = hWorld(h, e.x - 0.75, 0, e.z + 1),
    b = hWorld(h, e.x + 0.75, 0, e.z + 1);
  putPlayer(b.x, b.z, h.ry);
  stand(c, a.x, a.z, h.ry);
  GL.at = null;
  GL.p.set(b.x, 2, b.z);
  const f = hWorld(h, e.x + 0.3, 1.5, e.z + 6.2),
    l = hWorld(h, e.x, 1.3, e.z + 1);
  shot(f, l, 0, { sway: 0.02 });
  await wait(0.5);
  await fade(0, 1.6);
  await wait(1.2);
  chord(['C5', 'E5', 'G5', 'B5', 'E6'], 0.05, 0.28);
  tween(
    7,
    u => {
      STORY.flow = u;
    },
    x => x * x
  );
  shot(hWorld(h, e.x + 1.1, 1.15, e.z + 4.1), hWorld(h, e.x, 2.5, e.z + 0.6), 8);
  await wait(3.4);
  c.c.gaze = 0.5;
  player.gaze = 0.42;
  await say('chen', '……下雪了。', '…It’s snowing.');
  c.c.happyT = 3;
  await wait(1.4);
  await say('chen', '你看见了吗？下雪了。', 'Do you see it? It’s snowing.');
  await wait(1);
  c.c.gaze = player.gaze = 0;
  await gain('night');
  toll(0.34);
  shot(hWorld(h, e.x + 3, 1.5, e.z + 6), new Vec(0, 44, dom.position.z + 22), 3);
  await wait(3);
  toll(0.34);
  await say('glim', '十二点的第一声。', 'The first stroke of twelve.');
  await say(
    'glim',
    '我们去树下。我好像知道，那上面缺的是什么了。',
    'Let’s go to the tree. I think I know what’s missing up there.'
  );
  release();
  save();
  late.treeStage();
}

/* reached from modules that load before this one */
provide({
  clockStage
});
