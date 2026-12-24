import { RECIPIENT } from '../config/card.js';
import { R, RI, damp, dampAng, lerp, pick, rand } from '../core/kit.js';
import { BND, MAP } from '../core/collision.js';
import { Vec, Zoo, stage } from '../engine/lighting.js';
import { pavement } from '../world/streets.js';
import { STALLS, hLocal } from '../world/scenery.js';
import { HOUSES, blockAt } from '../world/houses.js';
import { GAZEBO, PK, POND } from '../world/parks.js';
import { Char, HATS, SCARFS, randomLook } from './character.js';
import { DOG_LINES, GEN, KID_LINES, LANG_QUOTA, OLD_NAME, nameFor, swap } from './lines.js';

/* ---- p5_npcs.js ---- */
/* ===== Christmas Town · townsfolk and their wishes ===== */
const N_ = s => s.replace(/\{n\}/g, RECIPIENT);
const SHOP_FOLK = {
  bakery: {
    g: 'm',
    lang: 'zh',
    name: ['面包师傅老林', 'Baker Lin'],
    look: { hat: 'none', apron: true, coat: 0xf2ede2, hairStyle: 'cap' },
    lines: [
      ['面包房的灯，为你亮到最晚。圣诞快乐！', 'The bakery lights stay on latest, just for you. Merry Christmas!'],
      ['新年要好好吃饭，好好睡觉哦。', 'In the new year, eat well and sleep well.']
    ]
  },
  books: {
    g: 'm',
    lang: 'zh',
    name: ['书店的苏先生', 'Mr. Su of the bookshop'],
    look: { hat: 'none', glasses: true, coat: 0x7a4a36, hair: 0xe8e2d8 },
    lines: [
      [
        '书架上有一本《古诗十九首》，我猜你会喜欢。',
        "There's a copy of the Nineteen Old Poems on the shelf. I think you'd like it."
      ],
      [
        '岁寒，然后知松柏之后凋也。愿你经冬不凋。',
        '"Only when the year turns cold do we see that pine and cypress stay green." May you stay green through every winter. (Analects)'
      ]
    ]
  },
  tea: {
    g: 'f',
    lang: 'zh',
    name: ['茶馆的阿青', 'Aqing of the teahouse'],
    look: { hat: 'none', coat: 0x2f6d55, hairStyle: 'buns', scarf: 0xe86a8a },
    lines: [
      ['晚来天欲雪，能饮一杯无？', '"Snow is coming this evening. Will you share a cup with me?" (Bai Juyi)'],
      ['那张古琴，在等一个懂它的人。', 'That guqin is waiting for someone who understands it.'],
      ['茶要慢慢喝，日子也要慢慢过。', 'Sip tea slowly, and live the days slowly too.']
    ]
  },
  music: {
    g: 'f',
    lang: 'en',
    name: ['音乐老师艾拉', 'Ella the music teacher'],
    look: { hat: 'bow', hatCol: 0xd23a3a, coat: 0x8a5bb8, hairStyle: 'long' },
    lines: [
      ['Every song tonight is for you. Merry Christmas!', '今晚的每一首歌，都是唱给你听的。圣诞快乐！'],
      [
        "Come and play the piano with me. Any tune will do, as long as it's a happy one.",
        '来和我一起弹琴吧，什么曲子都行，只要是快乐的。'
      ]
    ]
  },
  toys: {
    g: 'm',
    age: 'old',
    lang: 'zh',
    name: ['玩具匠陈爷爷', 'Grandpa Chen the toymaker'],
    look: { hat: 'none', glasses: true, hair: 0xe8e2d8, apron: true, coat: 0x3f6fb5 },
    lines: [
      ['小火车会一直转，就像好运一直跟着你。', 'The little train goes round and round, like good luck following you.'],
      [
        '这些玩具都是我亲手做的，每一个都祝你快乐。',
        'I made every one of these toys by hand, and each one wishes you joy.'
      ]
    ]
  },
  post: {
    g: 'm',
    lang: 'zh',
    name: ['邮差小北', 'Bei the postman'],
    look: { hat: 'beanie', hatCol: 0x3c6ad2, coat: 0x3f6fb5, scarf: 0xf2c14e },
    lines: [
      [
        '这儿有一封寄给你的信，信封上写着：平安喜乐。',
        'There is a letter here for you. The envelope says: peace and joy.'
      ],
      ['不管隔得多远，祝福总能送到。', 'However far apart, a wish always arrives.']
    ]
  },
  flowers: {
    g: 'f',
    lang: 'zh',
    name: ['花店的柚子', 'Youzi of the flower shop'],
    look: { hat: 'earmuff', hatCol: 0xf4f2f0, hatCol2: 0xe86a8a, coat: 0xe86a8a },
    lines: [
      [
        '梅花开了。凌寒独自开，祝你也有这样的勇气。',
        'The plum is in bloom, alone through the cold. May you have that courage too.'
      ],
      ['一枝梅送给你，春天就快到了。', 'A sprig of plum for you. Spring is on its way.']
    ]
  },
  cocoa: {
    g: 'f',
    lang: 'zh',
    name: ['可可小馆的糖糖', 'Tangtang of the cocoa café'],
    look: { hat: 'santa', coat: 0xb5523b, apron: true },
    lines: [
      ['热可可加双份棉花糖，我请客！', 'Hot cocoa with double marshmallows, on the house!'],
      ['捧着热杯子，许个愿吧。', 'Hold the warm cup and make a wish.']
    ]
  }
};

export const NPCS = [];
class NPC {
  constructor(look, o) {
    this.c = new Char(look);
    Object.assign(
      this,
      { role: 'static', house: null, met: false, cool: 0, ready: true, bubT: 0, focusT: 0, lineI: 0, greetR: 3.6 },
      o
    );
    this.c.place(o.x, o.z, o.yaw || 0);
    this.baseYaw = o.yaw || 0;
    if (o.pose) this.c.pose = o.pose;
    if (o.lift) this.c.lift = o.lift;
    NPCS.push(this);
  }
  line() {
    const l = this.lines[this.lineI % this.lines.length];
    this.lineI++;
    return l;
  }
}

/* road graph for walkers, built from the map's roads: a node at every crossing and road end,
   an eight-sided ring round Market Square (so nobody walks through the stalls), and a walk up to the cathedral */
const MARKET_RING = 21;
export const GRAPH = (() => {
  const nodes = [],
    idx = {};
  const add = (x, z) => {
    const k = x.toFixed(1) + ',' + z.toFixed(1);
    if (idx[k] === undefined) {
      idx[k] = nodes.length;
      nodes.push({ x, z, n: [], w: [] });
    }
    return idx[k];
  };
  const link = (a, b, w) => {
    const i = add(...a),
      j = add(...b);
    if (i === j || nodes[i].n.includes(j)) return;
    nodes[i].n.push(j);
    nodes[i].w.push(w);
    nodes[j].n.push(i);
    nodes[j].w.push(w);
  };
  const P = (r, a) => (r.ax === 'z' ? [r.c, a] : [a, r.c]);
  for (const r of MAP.roads) {
    let st = [r.a0 + 3, r.a1 - 3];
    for (const q of MAP.roads) {
      if (q.ax === r.ax) continue;
      if (q.c >= r.a0 && q.c <= r.a1 && r.c >= q.a0 && r.c <= q.a1) st.push(q.c);
    }
    /* keep the ends inside the town fence */
    st = st.map(a =>
      Math.max(r.ax === 'z' ? BND.z0 + 4 : BND.x0 + 4, Math.min(r.ax === 'z' ? BND.z1 - 6 : BND.x1 - 6, a))
    );
    const thruMarket = r.c === 0 && r.a0 < 0 && r.a1 > 0;
    if (thruMarket) {
      st = st.filter(a => Math.abs(a) > MARKET_RING);
      for (const a of [-MARKET_RING, MARKET_RING]) if (a > r.a0 && a < r.a1) st.push(a);
    }
    st = [...new Set(st.map(a => Math.round(a * 10) / 10))].sort((x, y) => x - y);
    for (let i = 0; i < st.length - 1; i++) {
      if (thruMarket && st[i] === -MARKET_RING && st[i + 1] === MARKET_RING) continue;
      link(P(r, st[i]), P(r, st[i + 1]), r.w);
    }
  }
  for (let k = 0; k < 8; k++) {
    const a0 = (k * Math.PI) / 4,
      a1 = ((k + 1) * Math.PI) / 4,
      R0 = MARKET_RING;
    const p0 = [Math.round(Math.cos(a0) * R0 * 10) / 10, Math.round(Math.sin(a0) * R0 * 10) / 10],
      p1 = [Math.round(Math.cos(a1) * R0 * 10) / 10, Math.round(Math.sin(a1) * R0 * 10) / 10];
    link(p0, p1, 'ring');
  }
  /* up the plaza to the cathedral steps and back */
  const PZ = MAP.plots.cathedralPlaza;
  link([0, -40], [0, PZ.z0 + 8], 14);
  link([0, PZ.z0 + 8], [-30, PZ.z0 + 14], 14);
  link([0, PZ.z0 + 8], [30, PZ.z0 + 14], 14);
  link([-30, PZ.z0 + 14], [-40, -40], 14);
  link([30, PZ.z0 + 14], [40, -40], 14);
  return nodes;
})();
/* walk on the right, a metre in from the kerb; tighter on the market ring and the plaza */
function laneTarget(a, b, lane) {
  const A = GRAPH[a],
    B = GRAPH[b];
  const dx = B.x - A.x,
    dz = B.z - A.z,
    l = Math.hypot(dx, dz) || 1;
  const w = A.w[A.n.indexOf(b)];
  const base = w === 'ring' ? 1.3 : w >= 14 ? 3.2 : w / 2 - 1.0;
  const ln = base + lane;
  return { x: B.x - (dz / l) * ln, z: B.z + (dx / l) * ln };
}

/* look for a person of a given gender and age (randomLook in p4 reads g and old) */
function lookFor(g, age, opts) {
  opts = Object.assign({}, opts || {});
  opts.g = g;
  if (age === 'child' && !opts.scale) opts.scale = R(0.72, 0.78);
  if (age === 'old') opts.old = true;
  return randomLook(opts);
}
export function npcLabel(n) {
  const nm = n.name;
  if (!Array.isArray(nm)) return nm || '';
  return n.lang === 'zh' ? nm[0] + ' · ' + nm[1] : nm[1] + ' · ' + nm[0];
}
await stage(68, '迎接镇民 · 200 wishes');
function buildNPCs() {
  const P_ = (look, o) => {
    if (!o.age) o.age = OLD_NAME.test(Array.isArray(o.name) ? o.name[0] : '') ? 'old' : 'adult';
    return new NPC(look, o);
  };
  const L1 = (lang, pair) => ({ lang, lines: [pair] });
  /* gatekeepers */
  P_(
    randomLook({ g: 'm', old: true, hat: 'tophat', hatCol: 0xd23a3a, coat: 0x3a7d5c, scarf: 0xd23a3a, trim: 0xf4f2f0 }),
    {
      x: -3.2,
      z: 113.6,
      yaw: 0.4,
      name: ['守门人老周', 'Old Zhou the gatekeeper'],
      g: 'm',
      age: 'old',
      lang: 'zh',
      lines: [
        [
          '欢迎来到圣诞小镇，{n}！大家等你好久啦。',
          'Welcome to Christmas Town, {n}! Everyone has been waiting for you.'
        ],
        [
          '走到谁身边，谁就会跟你打招呼。集齐二十份祝福，会有惊喜哦。',
          "Walk up to anyone and they'll say hello. Gather twenty wishes for a surprise."
        ],
        ['每一扇门都开着，进屋暖和暖和吧。', 'Every door is open. Step inside and warm up.']
      ]
    }
  );
  P_(
    lookFor('f', 'adult', { hat: 'santa', coat: 0x3f6fb5 }),
    Object.assign(
      { x: -114.6, z: 3.2, yaw: -Math.PI / 2 + 0.4, name: ['西门的霍莉', 'Holly at the west gate'], g: 'f' },
      L1('en', [
        "You came all the way out here? The forest is just to the west, and the snow's even deeper there.",
        '走到这儿啦？西边就是森林，那边的雪更深呢。'
      ])
    )
  );
  /* two people on Cathedral Plaza, looking up at the spires */
  P_(
    lookFor('m', 'adult', { hat: 'beanie', coat: 0x5b4a8a, scarf: 0xf2c14e }),
    Object.assign(
      {
        x: -9,
        z: -58,
        yaw: Math.PI + 0.25,
        g: 'm',
        name: (nm => ['广场上的' + nm[0], nm[1] + ' on the plaza'])(nameFor('de', 'm'))
      },
      L1('de', [
        'Hörst du die Glocken? Der Dom klingt heute Abend besonders schön.',
        'Hear the bells? The cathedral sounds especially lovely tonight.'
      ])
    )
  );
  P_(
    lookFor('f', 'adult', { hat: 'earmuff', coat: 0xb5523b }),
    Object.assign(
      {
        x: -7.4,
        z: -57.2,
        yaw: Math.PI - 0.2,
        g: 'f',
        name: (nm => ['广场上的' + nm[0], nm[1] + ' on the plaza'])(nameFor('de', 'f'))
      },
      L1('de', [
        'Schau mal nach oben! Die Türme berühren fast die Sterne.',
        'Look up! The spires almost touch the stars.'
      ])
    )
  );
  /* Santa, Mr Snowman, carolers in the square */
  P_(
    {
      coat: 0xd23a3a,
      skin: 0xffdcc6,
      hair: 0xf4f4f6,
      hairStyle: 'cap',
      hat: 'santa',
      hatCol: 0xd23a3a,
      beard: true,
      belt: true,
      trim: 0xf8f8fa,
      boots: 0x1e1c24,
      mitt: 0xf8f8fa,
      scale: 1.28,
      fluff: true
    },
    {
      x: -3.6,
      z: 4.9,
      yaw: 0.35,
      name: ['圣诞老人', 'Santa Claus'],
      greetR: 4.4,
      g: 'm',
      age: 'old',
      lang: 'en',
      voice: 'santa',
      lines: [
        ['呵呵呵！圣诞快乐，{n}！你今年真的很棒。', 'Ho ho ho! Merry Christmas, {n}! You were wonderful this year.'],
        ['我的名单上，你的名字写在最前面。', 'Your name is right at the top of my list.'],
        ['愿你想要的都在路上，拥有的都在身边。', 'May all you wish for be on its way, and all you have stay close.']
      ].map(swap)
    }
  );
  P_(
    { kind: 'snowman', skin: 0xf6f9ff, coat: 0xf6f9ff, scarf: 0xd23a3a, scarf2: 0x2d7a4e, scale: 1.15 },
    {
      x: 6.1,
      z: 0,
      yaw: Math.PI / 2,
      pose: 'hop',
      name: ['雪人先生', 'Mr. Snowman'],
      greetR: 3.8,
      g: 'm',
      lang: 'en',
      voice: 'snowman',
      lines: [
        [
          '我是雪人先生！我从不怕冷，可见到你，心里还是一暖。',
          "I'm Mr. Snowman! I never feel the cold, but seeing you still warms me up."
        ],
        ['趁我还没化，先祝你圣诞快乐！', 'Before I melt: Merry Christmas!'],
        ['胡萝卜鼻子是我最骄傲的地方。', 'My carrot nose is my pride and joy.']
      ].map(swap)
    }
  );
  const carols = [
    [
      'en',
      'f',
      ['♪ Jingle bells, jingle bells, jingle all the way! Merry Christmas!', '♪ 叮叮当，叮叮当，铃儿响叮当！圣诞快乐！']
    ],
    [
      'fr',
      'm',
      [
        '♪ Il est né, le divin enfant ! Jouez hautbois, résonnez musettes ! Joyeux Noël !',
        '♪ He is born, the holy child! Play, oboes, sound, bagpipes! Merry Christmas!'
      ]
    ],
    [
      'da',
      'f',
      [
        '♪ Glade jul, dejlige jul, engle dale ned i skjul. Glædelig jul!',
        '♪ Merry Christmas, lovely Christmas, angels come down unseen. Merry Christmas!'
      ]
    ]
  ];
  [
    [-6.2, -1.35],
    [-6.55, 0],
    [-6.2, 1.35]
  ].forEach(([x, z], i) => {
    const [lang, g, pair] = carols[i];
    const look = lookFor(g, 'adult', {
      hat: pick(['santa', 'beanie', 'earmuff']),
      scarf: [0xd23a3a, 0x2d7a4e, 0xf2c14e][i]
    });
    P_(
      look,
      Object.assign(
        {
          x,
          z,
          yaw: -Math.PI / 2 + (i - 1) * 0.2,
          pose: 'sing',
          g,
          name: (nm => ['唱诗班的' + nm[0], nm[1] + ' the caroler'])(nameFor(lang, g))
        },
        L1(lang, pair)
      )
    );
  });
  /* market vendors */
  const vend = [
    [
      'de',
      'f',
      [
        'Frische Lebkuchen! Ich habe dir den dicksten aufgehoben. Frohe Weihnachten!',
        'Fresh gingerbread! I saved you the chubbiest one. Merry Christmas!'
      ]
    ],
    [
      'da',
      'm',
      [
        'Varm gløgg med appelsin og kanel! Den varmer både hænder og hjerte.',
        'Warm gløgg with orange and cinnamon! It warms your hands and your heart.'
      ]
    ],
    [
      'fr',
      'f',
      [
        "Choisis une étoile à accrocher ! Qu'elle illumine ta nouvelle année.",
        'Pick a star to hang up! May it light up your new year.'
      ]
    ],
    [
      'zh',
      'm',
      ['糖炒栗子！小心烫，祝你的日子甜甜的。', 'Sugar-roasted chestnuts! Careful, hot. May your days be sweet.']
    ]
  ];
  STALLS.forEach((s, i) => {
    const [lang, g, pair] = vend[i];
    const nm = nameFor(lang, g);
    P_(
      lookFor(g, 'adult', { apron: true, hat: pick(['santa', 'beanie', 'elf']) }),
      Object.assign(
        {
          x: s.vendor.x,
          z: s.vendor.z,
          yaw: s.ry,
          pose: 'work',
          greetR: 3.9,
          g,
          name: [
            ['姜饼摊', '热红酒摊', '挂饰摊', '栗子摊'][i] + '的' + nm[0],
            nm[1] + ' at the ' + ['gingerbread', 'mulled wine', 'ornament', 'chestnut'][i] + ' stall'
          ]
        },
        L1(lang, pair)
      )
    );
  });
  /* children running round the tree */
  const treeKids = [
    ['en', 'm', ["Can't catch me! Merry Christmas!", '追不上我！圣诞快乐！']],
    [
      'zh',
      'f',
      ['我转了一百圈啦，头好晕！圣诞快乐！', "I've gone round a hundred times, I'm so dizzy! Merry Christmas!"]
    ]
  ];
  for (let i = 0; i < 2; i++) {
    const [lang, g, pair] = treeKids[i];
    P_(
      lookFor(g, 'child', { hat: pick(['beanie', 'antlers', 'elf']) }),
      Object.assign(
        {
          x: 7.3,
          z: 0,
          role: 'circle',
          cx: 0,
          cz: 0,
          rad: 7.3,
          ang: i * Math.PI,
          spd: 2.4,
          dir: 1,
          g,
          age: 'child',
          name: nameFor(lang, g)
        },
        L1(lang, pair)
      )
    );
  }
  /* skaters on the pond */
  const skaters = [
    [
      'da',
      'f',
      [
        'Kom og skøjt en runde med mig! Falder du, griber jeg dig.',
        "Come and skate a round with me! If you fall, I'll catch you."
      ]
    ],
    [
      'fr',
      'm',
      ['La glace est un miroir pour toutes les lumières de ce soir.', 'The ice is a mirror for every light tonight.']
    ],
    ['en', 'f', ["Watch this twirl! Okay, maybe don't watch the landing.", '看我转一圈！呃，落地那下就别看了。']]
  ];
  [
    [5.2, 1, 2.4],
    [5.2, 1, 2.4],
    [3.4, -1, 1.8]
  ].forEach(([r, d, sp], i) => {
    const [lang, g, pair] = skaters[i];
    P_(
      lookFor(g, 'adult', {
        hat: pick(g === 'f' ? ['beanie', 'earmuff', 'bow'] : ['beanie', 'earmuff']),
        scarf: pick(SCARFS)
      }),
      Object.assign(
        {
          x: POND.x + r,
          z: POND.z,
          role: 'circle',
          cx: POND.x,
          cz: POND.z,
          rad: r,
          ang: i * 2.1,
          spd: sp,
          dir: d,
          pose: 'skate',
          g,
          name: nameFor(lang, g)
        },
        L1(lang, pair)
      )
    );
  });
  /* a child making a snowman, a couple in the gazebo */
  P_(
    lookFor('f', 'child', { hat: 'beanie' }),
    Object.assign(
      {
        x: PK.snow.x - 0.8,
        z: PK.snow.z + 2.4,
        yaw: Math.PI + 0.3,
        pose: 'work',
        g: 'f',
        age: 'child',
        name: nameFor('en', 'f')
      },
      L1('en', ["We're a whole family of snowmen! Want to be one too?", '我们一家都是雪人！你要不要也当一个？'])
    )
  );
  const gaz = [
    [
      'f',
      [
        'Assieds-toi et regarde la neige. Ce soir, rien ne presse.',
        "Sit down and watch the snow. Tonight there's no hurry."
      ]
    ],
    [
      'm',
      [
        "On vient ici chaque Noël depuis vingt ans. C'est toujours aussi beau.",
        "We've come here every Christmas for twenty years. It's always this beautiful."
      ]
    ]
  ];
  [-0.35, 0.75].forEach((dz, i) => {
    const [g, pair] = gaz[i];
    P_(
      lookFor(g, 'adult'),
      Object.assign(
        {
          x: GAZEBO.x - 1.25,
          z: GAZEBO.z + 0.2 + dz,
          yaw: Math.PI / 2,
          pose: 'sit',
          lift: 0.16,
          g,
          name: nameFor('fr', g)
        },
        L1('fr', pair)
      )
    );
  });
  /* townsfolk walking the streets: the first seven walk a dog (the dogs are added in p5b) */
  const walker = (lang, g, age, lines, dog) => {
    let a = RI(0, GRAPH.length - 1),
      b = pick(GRAPH[a].n);
    if (dog) {
      const pair = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
        [0, 1],
        [-1, 0]
      ][NPCS.filter(n => n.dogWalker).length];
      a = GRAPH.findIndex(p => p.x === pair[0] * MARKET_RING && p.z === pair[1] * MARKET_RING);
      b = GRAPH[a].n.find(i => Math.hypot(GRAPH[i].x, GRAPH[i].z) > MARKET_RING + 0.2) ?? GRAPH[a].n[0];
    }
    let nm = nameFor(lang, g);
    while (age === 'child' && OLD_NAME.test(nm[0])) nm = nameFor(lang, g);
    if (age !== 'child') age = OLD_NAME.test(nm[0]) ? 'old' : 'adult';
    const n = P_(lookFor(g, age, { scale: age === 'child' ? R(0.74, 0.78) : R(0.95, 1.07) }), {
      x: GRAPH[a].x,
      z: GRAPH[a].z,
      role: 'walk',
      from: a,
      to: b,
      lane: R(-0.25, 0.25),
      spd: dog ? R(1.0, 1.3) : age === 'child' ? R(1.5, 1.9) : R(1.15, 1.7),
      pause: 0,
      g,
      age,
      lang,
      name: nm,
      lines,
      dogWalker: !!dog
    });
    if (dog) n.c.holding = true;
    const t = laneTarget(a, b, n.lane);
    const k = dog ? [0.28, 0.23, 0.14, 0.31, 0.98, 0.66, 0.84][NPCS.filter(s => s.dogWalker).length - 1] : rand();
    n.c.x = lerp(GRAPH[a].x, t.x, k);
    n.c.z = lerp(GRAPH[a].z, t.z, k);
    n.c.yaw = Math.atan2(t.x - n.c.x, t.z - n.c.z);
    return n;
  };
  DOG_LINES.forEach(([lang, pair], i) => walker(lang, i % 2 ? 'f' : 'm', 'adult', [pair], true));
  /* shopkeepers in the special houses */
  const plain = [];
  HOUSES.forEach(h => {
    if (h.special) {
      const f = SHOP_FOLK[h.type];
      P_(lookFor(f.g, f.age || 'adult', Object.assign({}, f.look)), {
        x: h.spots[0].x,
        z: h.spots[0].z,
        yaw: h.ry,
        role: 'indoor',
        house: h,
        spot: 0,
        wait: R(2, 5),
        name: f.name,
        g: f.g,
        age: f.age || 'adult',
        lang: f.lang,
        lines: f.lines.slice()
      });
      h.zhName = h.zh;
      h.enName = h.en;
    } else plain.push(h);
  });
  /* children at home, spread through the town */
  KID_LINES.forEach(([lang, pair], i) => {
    const h = plain[Math.floor(((i + 0.5) * plain.length) / KID_LINES.length)];
    const g = i % 2 ? 'm' : 'f';
    h.kid = P_(
      lookFor(g, 'child', { hat: pick(['beanie', 'antlers', 'bow', 'none'].filter(x => g === 'f' || x !== 'bow')) }),
      {
        x: h.spots[2].x,
        z: h.spots[2].z,
        yaw: h.ry + Math.PI,
        role: 'indoor',
        house: h,
        spot: 2,
        wait: R(1, 3),
        g,
        age: 'child',
        lang,
        name: nameFor(lang, g),
        lines: [pair]
      }
    );
  });
  /* everyone else speaks one of the five languages; the share is fixed at 100/40/20/20/20 over all 200 people */
  const have = { en: 0, zh: 0, fr: 0, de: 0, da: 0 };
  for (const n of NPCS) have[n.lang]++;
  const queue = [];
  for (const k in LANG_QUOTA) for (let i = have[k]; i < LANG_QUOTA[k]; i++) queue.push(k);
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  const genI = { en: 0, zh: 0, fr: 0, de: 0, da: 0 },
    gCnt = { en: 0, zh: 0, fr: 0, de: 0, da: 0 };
  const nextGen = () => {
    const lang = queue.pop();
    const pair = GEN[lang][genI[lang]++ % GEN[lang].length];
    const g = (gCnt[lang]++ + (rand() < 0.5 ? 0 : 1)) % 2 ? 'm' : 'f';
    return { lang, pair, g };
  };
  const WALKERS = 200 - NPCS.length - plain.length + DOG_LINES.length;
  for (let i = DOG_LINES.length; i < WALKERS; i++) {
    const q = nextGen();
    walker(q.lang, q.g, rand() < 0.14 ? 'child' : 'adult', [q.pair], false);
  }
  for (const h of plain) {
    const q = nextGen();
    const nm = nameFor(q.lang, q.g);
    h.zhName = nm[0] + '的家';
    h.enName = nm[1] + "'s home";
    P_(
      lookFor(q.g, OLD_NAME.test(nm[0]) ? 'old' : 'adult', {
        hat: rand() < 0.5 ? 'none' : pick(HATS),
        glasses: rand() < 0.2
      }),
      {
        x: h.spots[0].x,
        z: h.spots[0].z,
        yaw: h.ry,
        role: 'indoor',
        house: h,
        spot: 0,
        wait: R(2, 6),
        g: q.g,
        lang: q.lang,
        name: nm,
        lines: [q.pair]
      }
    );
  }
  for (const n of NPCS) {
    n.lines = n.lines.map(l => [N_(l[0]), N_(l[1])]);
    n.label = npcLabel(n);
  }
}
buildNPCs();
const INDOOR_COUNT = NPCS.filter(n => n.house).length;

export function npcUpdate(n, dt, P) {
  const c = n.c;
  let moving = false;
  if (n.cool > 0) n.cool -= dt;
  if (n.focusT > 0) {
    n.focusT -= dt;
    c.yaw = dampAng(c.yaw, Math.atan2(P.x - c.x, P.z - c.z), 8, dt);
    c.speed = damp(c.speed, 0, 10, dt);
    if (n.role === 'circle' || n.role === 'walk') c.pose = n.pose || null;
    return;
  }
  switch (n.role) {
    case 'walk': {
      if (n.pause > 0) {
        n.pause -= dt;
        c.speed = damp(c.speed, 0, 8, dt);
        break;
      }
      const t = laneTarget(n.from, n.to, n.lane);
      const dx = t.x - c.x,
        dz = t.z - c.z,
        d = Math.hypot(dx, dz);
      if (d < 0.5) {
        const B = GRAPH[n.to];
        let nx = B.n.filter(j => j !== n.from);
        if (!nx.length) nx = B.n;
        n.from = n.to;
        n.to = pick(nx);
        if (rand() < 0.18) n.pause = R(1.5, 4);
        break;
      }
      /* yield to the bus and to the player */
      const sp = n.spd;
      c.yaw = dampAng(c.yaw, Math.atan2(dx, dz), 6, dt);
      const fx = Math.sin(c.yaw),
        fz = Math.cos(c.yaw);
      const px = P.x - c.x,
        pz = P.z - c.z;
      const ahead = px * fx + pz * fz,
        side = Math.abs(px * fz - pz * fx);
      const block = ahead > 0 && ahead < 1.3 && side < 0.8;
      c.speed = damp(c.speed, block ? 0 : sp, 6, dt);
      c.x += fx * c.speed * dt;
      c.z += fz * c.speed * dt;
      moving = true;
      break;
    }
    case 'circle': {
      n.ang += ((n.dir * n.spd) / n.rad) * dt;
      const tx = n.cx + Math.cos(n.ang) * n.rad,
        tz = n.cz + Math.sin(n.ang) * n.rad;
      c.speed = n.spd;
      c.x = tx;
      c.z = tz;
      c.yaw = dampAng(c.yaw, Math.atan2(-Math.sin(n.ang) * n.dir, Math.cos(n.ang) * n.dir), 10, dt);
      c.pose = n.pose || null;
      moving = true;
      break;
    }
    case 'indoor': {
      const s = n.house.spots[n.spot];
      const dx = s.x - c.x,
        dz = s.z - c.z,
        d = Math.hypot(dx, dz);
      if (d > 0.25) {
        c.yaw = dampAng(c.yaw, Math.atan2(dx, dz), 7, dt);
        c.speed = damp(c.speed, 0.95, 6, dt);
        const p = new Vec(c.x, n.house.asset.userData.floorLevels[0], c.z);
        n.house.nav.move(p, Math.sin(c.yaw) * c.speed * dt, Math.cos(c.yaw) * c.speed * dt);
        if (p.y === n.house.asset.userData.floorLevels[0] && Math.hypot(c.x - p.x, c.z - p.z) > 0.002) {
          c.x = p.x;
          c.z = p.z;
        } else n.spot = (n.spot + 1) % n.house.spots.length;
        moving = true;
      } else {
        c.speed = damp(c.speed, 0, 8, dt);
        n.wait -= dt;
        if (n.wait < 0) {
          n.wait = R(3, 7);
          let k = RI(0, n.house.spots.length - 1);
          if (k === n.spot) k = (k + 1) % n.house.spots.length;
          n.spot = k;
        } else c.yaw = dampAng(c.yaw, n.house.ry + Math.sin(c.t * 0.3) * 0.6, 1.5, dt);
      }
      break;
    }
    default: {
      c.yaw = dampAng(c.yaw, n.baseYaw, 3, dt);
      c.speed = 0;
    }
  }
}

const dogInfo = [
  ['金毛', 'Golden retriever', 0.92],
  ['柯基', 'Corgi', 0.65],
  ['柴犬', 'Shiba Inu', 0.71],
  ['哈士奇', 'Husky', 0.92],
  ['贵宾犬', 'Poodle', 0.56],
  ['腊肠犬', 'Dachshund', 0.62],
  ['边境牧羊犬', 'Border collie', 0.85]
];
export const DOG_BREEDS = Object.fromEntries(
    Zoo.DOG_BREEDS.map((b, i) => [b, { zh: dogInfo[i][0], en: dogInfo[i][1], len: dogInfo[i][2] }])
  ),
  CAT_BREEDS = Zoo.CAT_BREEDS;
for (const [i, id] of [...Zoo.DOG_BREEDS, ...Zoo.CAT_BREEDS].entries()) {
  await stage(69 + i * 0.99, (i < 7 ? '缝制项圈' : '梳理猫咪的冬毛') + ' · ' + id.replaceAll('_', ' '));
  Zoo.preload([id], 'high');
}
export function petMove(a, dt, speed) {
  let s = dt;
  do {
    Zoo.updateAnimal(a, Math.min(s, 0.085), speed);
    s -= 0.085;
  } while (s > 1e-5);
}
export function petGround(p, old, r) {
  const h = blockAt(p.x, p.z);
  if (!h) return;
  const a = new Vec(old.x, old.y || pavement(old.x, old.z), old.z);
  h.nav.move(a, p.x - old.x, p.z - old.z);
  const cp = hLocal(h, a.x, a.z);
  if (a.y > 0.28 || h.nav.floorAt(a) >= 0) {
    p.x = old.x;
    p.z = old.z;
    return;
  }
  p.x = a.x;
  p.z = a.z;
}
