/* The whole game's sound, rendered faster than real time: the town runs its normal step while its real audio graph is
   attached to an OfflineAudioContext. A script for the laboratory:

     node tools/lab/lab.mjs eval --port 9500 tools/lab/hear-town.mjs [scene…]

   writes .lab/audio/w-<scene>.wav and prints loudness, peaks, voices and node counts. Scenes are listed below. */
/* global render */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PAGE, measure, wav } from './listen.mjs';

/* sec: length; go(T, t, k): what happens. It is called ten times a second; k holds state, k.once(at, fn) runs fn once */
const SCENES = {
  /* free play: from the south gate up the avenue to the market */
  avenue: [
    26,
    (T, t, k) => {
      k.once(0, () => (k.free(), T.playTrack('off'), k.at(0, 60, Math.PI)));
      k.once(3, () => (T.keys.KeyW = true));
      k.once(14, () => (T.keys.ShiftLeft = true));
      k.once(18, () => (T.live.jumpReq = true));
      k.once(20, () => (T.keys.ShiftLeft = T.keys.KeyW = false));
    }
  ],
  market: [20, (T, t, k) => k.once(0, () => (k.free(), T.playTrack('box'), k.at(6, 12, 2.4)))],
  /* footsteps: snow, pavement, road, ice, wood */
  steps: [
    30,
    (T, t, k) => {
      const go = (at, x, z, h) => k.once(at, () => (k.at(x, z, h), (T.keys.KeyW = true)));
      k.once(0, () => (k.free(), T.playTrack('off'), (T.VOL.world = 0), T.setVolumes()));
      go(0.2, 24, 78, Math.PI);
      go(5, 6.2, 70, Math.PI);
      go(10, 0, 70, Math.PI);
      go(15, 32, 36, Math.PI);
      go(20, 30, 90, 0.5);
      k.once(25, () => (T.keys.KeyW = false));
      k.once(29.8, () => ((T.VOL.world = 0.75), T.setVolumes()));
    }
  ],
  pond: [40, (T, t, k) => k.once(0, () => (k.free(), T.playTrack('off'), k.at(32, 40.5, Math.PI)))],
  woods: [70, (T, t, k) => k.once(0, () => (k.free(), T.playTrack('off'), k.at(-116, 58, -1.5)))],
  tower: [
    16,
    (T, t, k) => {
      k.once(0, () => (k.free(), T.playTrack('off')));
      T.shot(new T.Vec(10, 6 + t * 5, 20), new T.Vec(0, 20 + t * 4, -60), 0, { sway: 0 });
      k.once(15.8, () => (T.SC.on = false));
    }
  ],
  minster: [
    58,
    (T, t, k) => {
      k.once(0, () => (k.free(), T.playTrack('box'), k.at(0, -66, Math.PI)));
      k.once(6, () => k.nave());
    }
  ],
  shop: [
    24,
    (T, t, k) => {
      k.once(0, () => (k.free(), T.playTrack('box')));
      k.once(0.2, () => k.house('toys'));
    }
  ],
  /* eleven fifty-nine, and the end of it */
  still: [
    40,
    (T, t, k) => {
      k.once(0, () => (k.story(0), T.playTrack('s-still'), k.at(0, 80, Math.PI)));
      k.once(20, () => (T.keys.KeyW = true));
      k.once(30, () => (T.keys.KeyW = false));
    }
  ],
  returns: [
    30,
    (T, t, k) => {
      k.once(0, () => (k.story(0), T.playTrack('off'), k.at(-3, 40, Math.PI)));
      if (t > 6 && t < 13.2) T.STORY.flow = Math.min(1, ((t - 6) / 7) ** 2);
    }
  ],
  /* a gift: sleigh, flight, fireworks */
  show: [52, (T, t, k) => k.once(0, () => (k.free(), k.at(3, 10, -0.8), T.openGift(0, true)))],
  dialogue: [
    18,
    (T, t, k) => {
      k.once(0, () => (k.free(), T.playTrack('jingle'), k.at(6, 12, 2.4)));
      k.once(6, () => {
        T.say('ella', '想起来了。', 'I remember.');
      });
      k.once(12, () => {
        T.sayNext();
        T.sayNext();
      });
    }
  ],
  cues: [
    54,
    (T, t, k) => {
      k.once(0, () => (k.free(), T.playTrack('off'), k.at(24, 78, Math.PI), (T.VOL.world = 0), T.setVolumes()));
      const list = [
        'chime',
        'wishSound',
        'giftChime',
        'glimSound',
        'tickSound',
        'dieSound',
        'hohoho',
        'summonSound',
        'hopSound'
      ];
      list.forEach((n, i) => k.once(0.5 + i * 2.5, () => T[n]()));
      ['up', 'cast', 'puff', 'back', 'down'].forEach((n, i) => k.once(23 + i * 2.5, () => T.wandSfx(n)));
      for (let i = 0; i < 8; i++) k.once(36 + i * 0.4, () => T.kindle(i, 0.09));
      ['chen', 'ella', 'you', 'kid'].forEach((n, i) => k.once(40.5 + i, () => T.late.sayTick(n)));
      k.once(45, () => T.chord(['C4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.08, 0.045));
      k.once(45, () => T.toll(0.4));
      k.once(53.8, () => ((T.VOL.world = 0.75), T.setVolumes()));
    }
  ],
  /* the leak test: five minutes of walking about, talking to nobody */
  long: [
    300,
    (T, t, k) => {
      k.once(0, () => (k.free(), T.playTrack('box'), k.at(0, 20, Math.PI)));
      if (k.n++ % 40 === 0) {
        T.CAM.yaw += 0.9;
        T.keys.KeyW = k.n % 120 !== 1;
        T.keys.ShiftLeft = k.n % 80 === 1;
        T.live.jumpReq = true;
      }
      k.once(100, () => T.openGift(1, true));
      k.once(170, () => T.playTrack('jingle'));
      k.once(200, () => k.nave());
      k.once(250, () => k.at(32, 40, Math.PI));
    }
  ]
};

export default async ({ page, args }) => {
  const OUT = path.resolve('.lab/audio');
  mkdirSync(OUT, { recursive: true });
  await page.addScriptTag({ content: PAGE });
  const rows = {};
  for (const name of args.length ? args : Object.keys(SCENES).filter(n => n !== 'long')) {
    const [sec, go] = SCENES[name],
      a = await page.evaluate(
        async ([sec, src, light]) => {
          const T = window.__T,
            go = eval('(' + src + ')'),
            done = new Set(),
            /* every node ever connected, minus those disconnected: what a leak would show up in */
            alive = new Set(),
            con = AudioNode.prototype.connect,
            dis = AudioNode.prototype.disconnect;
          AudioNode.prototype.connect = function (...a) {
            alive.add(this);
            return con.apply(this, a);
          };
          AudioNode.prototype.disconnect = function (...a) {
            if (!a.length) alive.delete(this);
            return dis.apply(this, a);
          };
          await T.brew(true);
          T.live.started = true;
          for (const k in T.keys) T.keys[k] = false;
          const k = {
            n: 0,
            once(at, fn) {
              if (k.t >= at && !done.has(at + fn.toString())) {
                done.add(at + fn.toString());
                fn();
              }
            },
            at(x, z, h) {
              T.setPlace(null, -1);
              T.player.x = x;
              T.player.z = z;
              T.P.base = T.P.baseShow = T.pavement(x, z);
              T.P.heading = T.player.yaw = h;
              T.CAM.yaw = h - Math.PI;
              T.P.region = null;
              T.EAR.set = false;
            },
            free() {
              T.STORY.on = false;
              T.STORY.free = true;
              T.STORY.flow = 1;
              T.STORY.lock = 0;
              T.moodSet({ ...T.LIT });
              T.moodStep(0.016);
            },
            story(flow) {
              T.STORY.on = true;
              T.STORY.free = false;
              T.STORY.flow = flow;
              T.STORY.lock = 0;
              T.STORY.phase = 'clock';
              T.STORY.done.night = true;
              T.moodSet({ ...T.DARK });
              T.moodStep(0.016);
            },
            nave() {
              const d = T.cathedral;
              T.player.x = 0;
              T.player.z = d.z + 14;
              T.P.base = T.P.baseShow = 0.9;
              T.setPlace(d, 0);
              T.P.region = d;
              T.EAR.set = false;
            },
            house(type) {
              const h = T.HOUSES.find(h => h.type === type),
                s = h.spots[1];
              T.player.x = s.x;
              T.player.z = s.z;
              T.P.base = T.P.baseShow = h.asset.userData.floorLevels[0];
              T.setPlace(h, 0);
              T.P.region = h;
              T.EAR.set = false;
            }
          };
          const log = [];
          let peakV = 0,
            n = 0,
            ms = 0;
          const r = await render(
            T,
            sec,
            t => {
              k.t = t;
              go(T, t, k);
              const a = performance.now();
              if (t > 0) T.advance(0.1, 0.05);
              ms += performance.now() - a; // the game’s own work per simulated second
              T.late.musicTick();
              T.late.soundIdle();
              T.reap();
              peakV = Math.max(peakV, T.VOICES.size);
              if (n++ % 100 === 0)
                log.push([
                  Math.round(t),
                  T.VOICES.size,
                  alive.size,
                  T.audioState().slots,
                  T.audioState().hrtf,
                  T.audioState().rooms.join('+')
                ]);
            },
            light ? 22050 : 44100
          );
          AudioNode.prototype.connect = con;
          AudioNode.prototype.disconnect = dis;
          for (const q in T.keys) T.keys[q] = false;
          T.live.audioLog = log;
          return light ? { log, peakV } : { ...r, log, peakV };
        },
        [sec, go.toString(), name === 'long']
      );
    if (a.l) {
      const f32 = s => {
          const b = Buffer.from(s, 'base64');
          return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
        },
        f = path.join(OUT, 'w-' + name + '.wav');
      wav(f, a.rate, f32(a.l), f32(a.r));
      rows[name] = { ...measure(f), voices: a.peakV, nodes: a.log.map(q => q[2]).join(' ') };
    }
    if (name === 'long' || process.env.LOG)
      console.table(a.log.map(([t, voices, nodes, slots, hrtf, rooms]) => ({ t, voices, nodes, slots, hrtf, rooms })));
  }
  if (Object.keys(rows).length) console.table(rows);
};
