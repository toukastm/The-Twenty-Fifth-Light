import { late, provide } from '../../core/late.js';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { G, torusG } from '../../core/kit.js';
import { bench } from '../../world/scenery.js';
import { tween } from '../clock.js';
import { cap, fade } from '../dialogue.js';
import { music } from '../score.js';
import { FACE } from '../wardrobe.js';
import { MEM, RED } from '../memory-stage.js';
import { CAST } from '../cast.js';

/* ---------- memories ----------
   `meanwhile` runs while the light is up, so whoever comes back from the memory finds the scene as it should be */
export async function memory(id, meanwhile) {
  const M = MEM;
  await fade(1, 0.7, '#fff4dc');
  meanwhile?.();
  M.open();
  music('s-box');
  if (id === 'hear') {
    M.prop(
      b => {
        b.add(G.box, 0, 0.62, 0, 1.7, 0.08, 0.9, 0x8a5a36);
        for (const x of [-0.75, 0.75])
          for (const z of [-0.36, 0.36]) b.add(G.box, x, 0.3, z, 0.08, 0.6, 0.08, 0x6b4528);
        for (let i = 0; i < 34; i++)
          b.add(
            G.box,
            -0.6 + (i % 7) * 0.17,
            0.68 + Math.floor(i / 7) * 0.02,
            -0.2 + ((i * 37) % 10) * 0.04,
            0.22,
            0.016,
            0.15,
            i % 5 ? 0xf6efe0 : 0xe3cfa6,
            { ry: i * 1.3 }
          );
        b.add(G.cylL, 0.66, 0.76, -0.24, 0.045, 0.18, 0.045, 0xfff6df);
        b.add(G.sphL, 0.66, 0.9, -0.24, 0.035, 0.06, 0.035, 0xffc04a, { glow: 1.4 });
        b.add(G.cyl, 0, 0.26, -0.75, 0.29, 0.52, 0.29, 0x5d3c25);
      },
      0,
      0.1
    );
    M.fire(0.66, 1.15, -0.1, 9);
    const b = M.actor(CAST.bei.c.look, 0, -0.75, 0);
    b.pose = 'sit';
    b.lift = 0.1;
    /* The one in red is always nearest the lens, off to one side with their back to it, and sits when the others sit: never
       between us and the person the memory belongs to */
    M.prop(b => b.add(G.cyl, 0, 0.26, 0, 0.3, 0.52, 0.3, 0x6b4528), 1.72, 1.1);
    const r = M.actor(RED(), 1.72, 1.1, -2.5);
    r.pose = 'sit';
    r.lift = 0.1;
    M.cam([1.9, 1.75, 5.4], [0.72, 0.95, 0], [1.5, 1.55, 4.9], [0.62, 0.98, 0], 13);
    M.step(0.2);
    await fade(0, 1);
    await cap(
      '那一年，小北想辞掉邮差的工作。他说，没有人在乎一封信。',
      'That year, Bei wanted to quit. He said nobody cares about a letter any more.',
      4.4
    );
    b.look_ = 1;
    r.talkT = 2;
    await cap(
      '有人坐下来，把“听见”送给了他。从此他能听出信封里的声音。',
      'Someone sat down beside him and gave him the gift of listening, so he could hear the voice inside every envelope.',
      4.8
    );
    await cap(
      '而那个人自己，再也听不见别人的愿望了。',
      'And that someone could no longer hear what anyone was wishing for.',
      4
    );
  }
  if (id === 'brave') {
    M.prop(b => {
      for (const [x, z, s] of [
        [-3.2, -2.6, 1.5],
        [-1.6, -3.6, 1.9],
        [1.2, -3.9, 2.1],
        [3.1, -2.9, 1.6],
        [-4.6, -0.8, 1.3],
        [4.6, -1.2, 1.4]
      ]) {
        b.add(G.cylL, x, 0.4 * s, z, 0.11 * s, 0.8 * s, 0.11 * s, 0x4b3326);
        for (let k = 0; k < 4; k++) {
          b.add(G.coneL, x, (1 + k * 0.55) * s, z, (0.95 - k * 0.19) * s, 0.85 * s, (0.95 - k * 0.19) * s, 0x24503f);
          b.add(G.coneL, x, (1.16 + k * 0.55) * s, z, (0.8 - k * 0.17) * s, 0.6 * s, (0.8 - k * 0.17) * s, 0xeaf1ff);
        }
      }
    });
    const f = late.fawnModel();
    M.scene.add(f.g);
    f.g.position.set(-0.9, 0, 0.1);
    f.g.rotation.y = 1.2;
    M.fire(-0.4, 0.9, 0.6, 5);
    f.M = M;
    /* down in the snow, no taller than the fawn */
    const r = M.actor(RED(), 0.95, 1.25, -2.2, 'kneel');
    M.cam([2.3, 1.5, 5.2], [-0.1, 0.75, 0.2], [1.5, 1.2, 4.6], [-0.1, 0.75, 0.2], 13);
    M.step(0.2);
    await fade(0, 1);
    await cap(
      '那一年，有只小鹿躲在树林里。它的鼻子会发光，别人一看它，它就跑。',
      'That year, a fawn hid in the woods. Its nose glowed, and whenever anyone looked, it ran.',
      4.6
    );
    r.waveT = 1.2;
    await cap(
      '有人蹲了很久，把自己的勇气分给了它：“先借你。等你用不着了，再还给我。”',
      'Someone knelt there for a long time and shared their courage: “Borrow mine. Give it back when you no longer need it.”',
      5
    );
    await cap(
      '它后来忘了还。从那以后，那个人走夜路，总要多点一盏灯。',
      'It never gave it back. Ever since, that someone has needed one more lamp to walk in the dark.',
      4.4
    );
    M.scene.remove(f.g);
  }
  if (id === 'voice') {
    const GAP = -1.3; // the empty place in the front row, and the middle of the picture
    M.prop(b => {
      b.add(G.box, 0, 0.14, -0.4, 5.4, 0.28, 1.1, 0x7b4b32);
      b.add(G.box, 0, 0.4, -1, 5.4, 0.28, 1, 0x6a3f2b);
      for (const x of [-2.9, 2.9]) {
        b.add(G.cyl, x, 2.4, -1.5, 0.24, 4.8, 0.24, 0xb9ad9d);
        b.add(G.cylL, x, 1.2, -0.6, 0.05, 1.5, 0.05, 0xe0b45c);
        b.add(G.sphL, x, 2.08, -0.6, 0.06, 0.1, 0.06, 0xffc95a, { glow: 1.4 });
      }
      b.add(torusG(0.05, Math.PI, 6, 24), 0, 4.6, -1.6, 2.9, 1.6, 0.4, 0xb9ad9d);
    }, GAP);
    M.fire(GAP, 2.6, 0.8, 8);
    const rb = i => ({
      ...FACE,
      hair: [0x5a3a26, 0xa8642f, 0x1f1a1c, 0xd8b56a][i],
      hairStyle: ['bob', 'cap', 'long', 'pony'][i],
      robe: true,
      coat: 0x8e1f2b,
      scarf: null,
      hat: 'none'
    });
    [-1.9, -1.05, 1.05, 1.9].forEach((x, i) => {
      const c = M.actor(rb(i), GAP + x * 0.84, -0.4, 0);
      c.lift = 0.28;
      c.wt = i;
    });
    const e = M.actor(CAST.ella.c.look, 1.2, 0.85, -2.05),
      r = M.actor(RED(), 2.3, 1.95, -2.3);
    M.cam([1.9, 1.8, 6], [-0.1, 1.15, -0.4], [1.6, 1.6, 5.5], [0.1, 1.15, -0.4], 13);
    M.step(0.2);
    await fade(0, 1);
    await cap(
      '那一年，唱诗班第一排空了一个位子。艾拉站在前面，怎么也唱不出声。',
      'That year there was an empty place in the front row of the choir. Ella stood before it and could not make a sound.',
      4.8
    );
    r.talkT = 2;
    tween(1.4, u => {
      e.yaw = -2.05 + 2.75 * u; // she turns from the empty place to whoever is laughing
    });
    e.happyT = 6;
    await cap(
      '有人把自己的笑声给了她。笑声进了歌里，歌就响起来了。',
      'Someone gave her their own laugh. It went into the song, and the song began.',
      4.4
    );
    await cap(
      '从那以后，那个人笑的时候，就没有声音了。',
      'After that, whenever that someone laughed, it made no sound.',
      4
    );
  }
  if (id === 'warm') {
    M.prop(b => {
      bench(b, 0, -0.5, 0);
      for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) {
        b.add(G.cylL, x, 1.3, -1.7, 0.05, 2.6, 0.05, 0xf4f2f0);
        b.add(G.sphL, x, 2.5, -1.7, 0.16, 0.2, 0.16, 0xffb95a, { glow: 1.1 });
      }
      b.add(G.box, 0, 2.7, -1.7, 5.4, 0.08, 0.08, 0xf4f2f0);
    });
    M.fire(0, 1.5, 0.9, 6);
    const l = M.actor({ ...CAST.lady.c.look, hat: 'earmuff' }, -0.45, -0.48, 0.5),
      g = M.actor({ ...CAST.man.c.look, hat: 'none' }, 0.45, -0.48, -0.5);
    for (const c of [l, g]) {
      c.pose = 'sit';
      c.lift = 0.16;
    }
    const r = M.actor(RED(), 1.85, 1.5, -2.45);
    M.cam([1.9, 1.75, 5.5], [0.5, 1, -0.4], [1.55, 1.55, 5], [0.55, 1, -0.4], 13);
    M.step(0.2);
    await fade(0, 1);
    await cap(
      '二十年前的冬天太冷。他带着戒指来求婚，手冻得拿不住。',
      'Twenty winters ago it was bitterly cold. He had come with a ring, and his hands were too frozen to hold it.',
      4.6
    );
    r.armR && (r.waveT = 1);
    await cap('有人摘下手套，把手心里的火给了他。', 'Someone took off a glove and gave him the fire in their palm.', 4);
    await cap('从那以后，那个人的手，一直是凉的。', 'Ever since, that someone’s hands have been cold.', 4);
  }
  if (id === 'night') return M;
  await fade(1, 0.8, '#fff4dc');
  M.close();
  music('s-hope');
  await fade(0, 1.1);
  return M;
}

/* reached from modules that load before this one */
provide({
  memory
});
