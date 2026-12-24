import { provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first

/* ---------- the twenty-four paper stars: one advent note each, in order of the days.
   [x, z, 中文, English]  They read like a lamplighter's diary. They are not a lamplighter's. ---------- */
export const NOTES = [
  [
    5.9,
    108,
    '今天只画了一盏灯。还要找一个角落，让你能注意到它。',
    'Today I drew a single lamp. I still have to find the corner where you’ll notice it.'
  ],
  [
    -6.1,
    86,
    '有了灯，就得有路。石头一块一块铺，铺成扇子的样子。',
    'A lamp needs a road. Laid the stones one at a time, in the shape of fans.'
  ],
  [
    6.1,
    52,
    '第一座房子。楼梯是真的，能一直走到阁楼。万一有人想上去看看呢。',
    'The first house. The stairs are real and go all the way to the attic, in case someone wants to look.'
  ],
  [
    24.5,
    43,
    '挖了个池塘，冻好了。要够滑，又不能摔疼人。',
    'Made a pond and let it freeze. Slippery enough for fun, never enough to hurt.'
  ],
  [
    -38,
    24.5,
    '堆雪人。胡萝卜鼻子歪了一点，没有改。歪一点，比较像活的。',
    'Built a snowman. The carrot sits a little crooked. I left it. Crooked is closer to alive.'
  ],
  [
    19.5,
    -9,
    '雪该怎么下呢？要慢一点，让人忍不住抬头。',
    'How should the snow fall? Slowly enough that you can’t help looking up.'
  ],
  [
    -7.4,
    9.6,
    '树。灯要一直挂到最高的那根枝上，从南门就能看见。',
    'The tree. Lights all the way to the highest branch, so you can see it from the south gate.'
  ],
  [
    -19,
    -47,
    '想要一座很高很高的教堂，让看见它的人忘记低头。',
    'Wanted a cathedral so tall that anyone who saw it would forget to look down.'
  ],
  [10.5, -66, '石头太冷了，所以在里面放了一首歌。', 'Stone is cold, so I put a song inside.'],
  [
    -46,
    6.4,
    '镇上太安静。请来第一个邻居：面包师傅。先有香味，才像家。',
    'Too quiet here. Invited the first neighbour: a baker. A place smells like home before it looks like one.'
  ],
  [
    -114,
    -6.4,
    '想让每个人都能用自己的话说圣诞快乐。丹麦语是这样说的：Glædelig jul。',
    'Everyone here should get to say Merry Christmas in their own words. In Danish it goes: Glædelig jul.'
  ],
  [
    -69.4,
    -22,
    '两百个人都有名字了。最难的，是让每个人的第一句话都不一样。',
    'Two hundred people have names now. The hard part was giving each a different first line.'
  ],
  [
    46,
    -6.4,
    '在窗台上给猫留了位置。猫没有说谢谢。',
    'Left room on the window ledges for the cats. The cats did not say thank you.'
  ],
  [69.4, 22, '七只狗，七种走路的样子。', 'Seven dogs, seven ways of walking.'],
  [
    -25.5,
    101.5,
    '凉亭里放了一张长椅。两个人坐刚好，一个人坐也不显得空。',
    'A bench for the gazebo. Just right for two, and not too empty for one.'
  ],
  [
    25.5,
    86,
    '礼物盒里该放什么？想了一天，放了诗。',
    'What goes inside a gift? Thought about it all day. Put poems in.'
  ],
  [
    -24,
    67.3,
    '小巴士绕着镇子一直开。走累的人，总会等到它。',
    'The little bus goes round and round. Anyone tired of walking will find it comes.'
  ],
  [
    -58,
    -143,
    '镇子最北边，谁会走到这儿来呢。还是挂了一盏灯。万一呢。',
    'The far north of town. Who would ever walk out here? Hung a lamp anyway. Just in case.'
  ],
  [
    96,
    -45.3,
    '走不动的时候，就回去看看第一天那盏灯。',
    'When it’s hard to go on, go back and look at that first lamp.'
  ],
  [
    96,
    67.3,
    '有人问：做这么大，她走得完吗？我说，不用走完。她知道有这么大，就好。',
    'Someone asked: so big, will she ever walk all of it? She needn’t. It’s enough that she knows how big it is.'
  ],
  [
    58.7,
    -70,
    '给外套选了米白色，配一条红围巾。这么大的雪里，我想一眼就找到她。',
    'Chose a cream coat and a red scarf. In all this snow, I want to find her at a glance.'
  ],
  [
    13,
    24.6,
    '该写信了。原来造一座镇子，比写一句话容易。',
    'Time to write the letter. It turns out that building a town is easier than one sentence.'
  ],
  [
    -13,
    24.6,
    '都差不多了。还剩最后一盏灯，不知道该挂在哪里。',
    'Nearly done. One lamp left over, and I can’t think where to hang it.'
  ],
  [3.4, -19.6, '十二月二十四日。都好了。就差你了。', 'December 24. Everything is ready. All that’s missing is you.']
];
/* A line in a street: [what they say, subtitle, second subtitle]. Chinese and English carry each other; French, German and
   Danish carry both. `until` marks a line that stops being true once that piece of the story is back in place. */
const until = (flag, line) => Object.assign(line, { until: flag });
/* what the town says while the clock is stopped */
export const DARK_LINES = {
  zh: [
    ['你也在等他吗？', 'Are you waiting for him too?'],
    ['灯一灭，连雪都不敢落了。', 'The lamps went out, and now even the snow doesn’t dare to fall.'],
    ['对不起，我们……认识吗？', 'I’m sorry, do we… know each other?'],
    [
      '孩子们还挂着袜子。我不忍心跟他们说。',
      'The children still have their stockings up. I can’t bring myself to tell them.'
    ],
    ['再等等吧，他从来没迟到过。', 'Let’s wait a little longer. He has never been late.'],
    ['十一点五十九分。刚才也是。', '11:59. It was 11:59 before, too.'],
    until('warm', ['你的手好凉。快去暖暖。', 'Your hands are so cold. Go and warm up.'])
  ],
  en: [
    ['Have you seen him? Red coat, you can’t miss him.', '你看见他了吗？红衣服的，不会认错。'],
    ['It’s been a minute to midnight for ever so long.', '差一分钟就十二点，已经差了好久好久了。'],
    ['Sorry, love, have we met? You look like someone I ought to thank.', '抱歉，我们见过吗？总觉得……我该谢谢你。'],
    ['I keep looking up. Nothing. Not one star.', '我一直抬头看。没有，一颗星星都没有。'],
    ['Funny. I was about to call you by name, and it slipped away.', '奇怪，刚想叫你的名字，话到嘴边就没了。'],
    ['If you find a light, would you leave it on?', '要是你找到了一盏灯，能让它亮着吗？'],
    ['He’ll come. He always does.', '他会来的，他每年都来。']
  ],
  fr: [
    [
      'La neige s’est arrêtée en l’air. C’est beau, et c’est triste.',
      'The snow has stopped in mid-air. It’s beautiful, and sad.',
      '雪停在半空里。真美，也真叫人难过。'
    ],
    [
      'On se connaît ? Votre visage me dit quelque chose.',
      'Do we know each other? Your face reminds me of something.',
      '我们认识吗？您的脸让我想起点什么。'
    ],
    ['Encore une minute… toujours la même.', 'One more minute… always the same one.', '还差一分钟……总是这一分钟。']
  ],
  de: [
    [
      'Ohne den Stern finde ich nicht einmal nach Hause.',
      'Without the star I can’t even find my way home.',
      '没有那颗星星，我连回家的路都找不到。'
    ],
    [
      'Kennen wir uns? Irgendwie ist mir warm geworden.',
      'Do we know each other? I suddenly feel a bit warmer.',
      '我们认识吗？不知怎么，忽然暖和了一点。'
    ],
    until('voice', [
      'Die Glocken schweigen. Das haben sie noch nie getan.',
      'The bells are silent. They have never done that before.',
      '钟都不响了。从来没有过这样的事。'
    ])
  ],
  da: [
    ['Er det dig, vi venter på?', 'Are you the one we’re waiting for?', '我们在等的，是你吗？'],
    [
      'Klokken er gået i stå, og sneen med den.',
      'The clock has stopped, and the snow with it.',
      '钟停了，雪也跟着停了。'
    ],
    [
      'Jeg lader lyset stå i vinduet alligevel.',
      'I’ll leave the candle in the window anyway.',
      '我还是把蜡烛留在窗台上。'
    ]
  ]
};
/* after two wishes have been heard, people start to notice; once the clock runs again, they talk about nothing else */
export const HOPE_LINES = {
  zh: [
    [
      '刚才有盏灯自己亮了。就一下，可是我看见了。',
      'A lamp came on by itself just now. Only for a moment, but I saw it.'
    ],
    ['你听见了吗？好像有人在笑。', 'Did you hear that? It sounded like somebody laughing.'],
    ['奇怪，没那么冷了。', 'Strange. It isn’t so cold any more.'],
    ['你的背影……让我想起一个人。', 'The way you walk… you remind me of someone.'],
    [
      '孩子们又把袜子挂正了。他们说，快了。',
      'The children have straightened their stockings. They say it won’t be long.'
    ]
  ],
  en: [
    ['Is it me, or are there more lights than before?', '是我的错觉吗？灯好像变多了。'],
    ['Your scarf suits you. Was it always that red?', '这条围巾真适合你。它一直这么红吗？'],
    ['I was humming just now. I’d forgotten I knew any songs.', '我刚刚在哼歌。我都忘了自己会唱歌。'],
    ['Whatever you’re doing, love, keep doing it.', '不管你在做什么，继续做下去吧。']
  ],
  fr: [
    [
      'Une fenêtre s’est rallumée, là-bas. Vous avez vu ?',
      'A window has come back on over there. Did you see?',
      '那边有扇窗又亮了。您看见了吗？'
    ],
    ['J’ai moins froid depuis votre passage.', 'I’ve felt warmer since you came by.', '您走过以后，我没那么冷了。']
  ],
  de: [
    ['Da drüben brennt wieder ein Licht!', 'There’s a light burning over there again!', '那边又有一盏灯亮着！'],
    [
      'Irgendetwas kommt zurück. Ich spüre es.',
      'Something is coming back. I can feel it.',
      '有什么东西正在回来。我感觉得到。'
    ]
  ],
  da: [
    ['Se, der er lys i vinduet igen!', 'Look, there’s light in the window again!', '看，窗户里又有光了！'],
    ['Jeg tror, det bliver jul alligevel.', 'I think it will be Christmas after all.', '我想，圣诞节还是会来的。']
  ]
};
export const SNOW_LINES = {
  zh: [
    ['下雪了！真的下下来了！', 'It’s snowing! It’s really coming down!'],
    ['钟响了。十二点，十二点！', 'The bells! It’s midnight, it’s midnight!'],
    ['快去大树那边，大家都去了。', 'Go to the great tree, everyone’s there.'],
    ['我就知道，今年也会有圣诞节。', 'I knew it. There would be a Christmas this year too.']
  ],
  en: [
    ['It’s moving! The snow’s moving!', '动了！雪在动了！'],
    ['Midnight at last. Come on, to the tree!', '终于十二点了。走，去大树那边！'],
    ['I could kiss that clock.', '我真想亲一口那座钟。']
  ],
  fr: [
    ['Il neige ! Il neige pour de vrai !', 'It’s snowing! Really snowing!', '下雪了！真的下雪了！'],
    [
      'Tout le monde est sous le grand sapin. Venez !',
      'Everyone is under the great tree. Come along!',
      '大家都在大树下。快来！'
    ]
  ],
  de: [
    ['Es schneit wieder! Schau doch!', 'It’s snowing again! Look!', '又下雪了！你看呀！'],
    [
      'Mitternacht! Alle sind am großen Baum.',
      'Midnight! Everyone is at the great tree.',
      '十二点了！大家都在大树那儿。'
    ]
  ],
  da: [
    ['Det sner igen! Se!', 'It’s snowing again! Look!', '又下雪了！看！'],
    [
      'Klokken er tolv! Kom, alle står ved træet.',
      'It’s twelve o’clock! Come, everyone is by the tree.',
      '十二点了！来吧，大家都在树下。'
    ]
  ]
};
/* children wait differently */
export const KID_DARK = {
  zh: [
    ['妈妈说，睡着了他才会来。可是我睡不着。', 'Mum says he only comes once I’m asleep. But I can’t sleep.'],
    ['我数到六十，数了好多遍。还是没到。', 'I counted to sixty, lots of times. It still isn’t midnight.']
  ],
  en: [
    ['I’m staying up till midnight. It’s taking for ever.', '我要撑到十二点。今天怎么这么久都不到。'],
    ['My stocking is still empty. I checked.', '我的袜子还是空的。我看过了。']
  ],
  fr: [
    [
      'Il va venir, hein ? J’ai mis mes chaussons.',
      'He’s coming, isn’t he? I put my slippers out.',
      '他会来的，对吧？我把拖鞋都摆好了。'
    ]
  ],
  de: [
    [
      'Ich bin gar nicht müde. Nur ein bisschen.',
      'I’m not tired at all. Only a little bit.',
      '我一点也不困。就一点点。'
    ]
  ],
  da: [['Er det ikke snart jul?', 'Isn’t it nearly Christmas?', '还没到圣诞节吗？']]
};
export const KID_SNOW = {
  zh: [['下雪啦！我就说他会来的！', 'It’s snowing! I told you he’d come!']],
  en: [['Snow! Real falling snow!', '下雪啦！真的在下的雪！']],
  fr: [['Il neige ! On peut sortir ?', 'It’s snowing! Can we go out?', '下雪了！我们能出去吗？']],
  de: [['Schnee! Ganz echter Schnee!', 'Snow! Really real snow!', '雪！真真正正的雪！']],
  da: [['Det sner! Må jeg komme med ud?', 'It’s snowing! Can I come out too?', '下雪了！我也能出去吗？']]
};
/* The people the story is about never forget what has happened to them. For each: [flag, lines], and the last flag that is
   set speaks ('' is the beginning, 'free' the evening after). A line is { zh, en, nat }, nat being their own language. */
export const CAST_LINES = {
  zhou: [
    [
      'gate',
      [
        { zh: '名字不急。那一行，我给你空着。', en: 'No hurry about the name. I’m keeping that line open for you.' },
        { zh: '广场就在前面，沿着大道一直走。', en: 'The square is straight ahead, all the way up the avenue.' }
      ]
    ],
    ['free', [{ zh: '你来啦。登记簿我还摊开着呢。', en: 'There you are. I’ve left the guest book open.' }]],
    [
      'book',
      [
        { zh: '欢迎回家。', en: 'Welcome home.' },
        { zh: '这本子我会好好收着。第一页是你的。', en: 'I’ll take good care of this book. The first page is yours.' }
      ]
    ]
  ],
  bei: [
    [
      'letters',
      [{ zh: '剩下的我来捡。那三封，拜托你了。', en: 'I’ll pick up the rest. I’m counting on you for those three.' }]
    ],
    [
      'hear',
      [
        {
          zh: '奇怪，我现在好像也能猜到一点了。念慢一点就行。',
          en: 'Funny. I think I can almost tell, now. You just have to read slowly.'
        },
        { zh: '你去吧。这些信我守着。', en: 'You go on. I’ll look after the letters.' }
      ]
    ],
    [
      'free',
      [
        { zh: '信都送到了。一封也没退回来。', en: 'Every letter got there. Not one of them came back.' },
        { zh: '我不辞职了。今年不，明年也不。', en: 'I’m not quitting. Not this year, and not next year.' }
      ]
    ]
  ],
  ella: [
    ['', [{ zh: '想哼首歌，可是一个音也想不起来。', en: 'I wanted to hum a carol, and I can’t find a single note.' }]],
    [
      'voice',
      [
        { zh: '你听，他们唱起来了。', en: 'Listen. They’re singing again.' },
        { zh: '刚才是你在笑吗？真好听。', en: 'Was that you laughing just now? What a lovely sound.' }
      ]
    ],
    [
      'free',
      [
        {
          zh: '第一排还有一个位子。谁想唱，都可以来。',
          en: 'There’s a place in the front row. Anyone who wants to sing may have it.'
        }
      ]
    ]
  ],
  kid: [
    [
      '',
      [
        {
          zh: '我在堆雪人。今晚的雪可乖了，一动也不动。',
          en: 'I’m making a snowman. The snow is being very good tonight. It doesn’t move at all.'
        }
      ]
    ],
    ['fawnSeen', [{ zh: '嘘。你一动，它就看见你了。', en: 'Shh. If you move, it’ll see you.' }]],
    [
      'brave',
      [
        { zh: '你走慢一点，它腿短。', en: 'Walk slowly. Its legs are short.' },
        {
          zh: '雪人先生的鼻子是我挑的。信也是我写的。你别告诉他。',
          en: 'I picked Mr. Snowman’s nose. I wrote him the letter, too. Don’t tell him.'
        }
      ]
    ],
    [
      'free',
      [{ zh: '雪人先生今天笑得鼻子都歪了。', en: 'Mr. Snowman laughed so hard today that his nose went crooked.' }]
    ]
  ],
  lady: [
    [
      '',
      [
        {
          zh: '我们每年都来。今年……好像少了点什么。',
          en: 'We come every year. This year… something seems to be missing.',
          nat: 'On vient chaque année. Cette année… il manque quelque chose.'
        }
      ]
    ],
    [
      'warm',
      [
        {
          zh: '五盏都亮着。我们再坐一会儿。',
          en: 'All five are lit. We’ll sit here a little longer.',
          nat: 'Les cinq sont allumées. On reste encore un peu.'
        }
      ]
    ],
    [
      'free',
      [
        {
          zh: '明年的平安夜，你也来坐坐。',
          en: 'Come and sit with us next Christmas Eve, too.',
          nat: 'Venez vous asseoir avec nous l’année prochaine aussi.'
        }
      ]
    ]
  ],
  man: [
    [
      '',
      [
        {
          zh: '不急。今晚好像什么都不急。',
          en: 'No hurry. Nothing seems to be in a hurry tonight.',
          nat: 'Rien ne presse. Ce soir, rien ne semble pressé.'
        }
      ]
    ],
    [
      'warm',
      [{ zh: '你的手暖了。那就好。', en: 'Your hands are warm now. Good.', nat: 'Vos mains sont chaudes. Tant mieux.' }]
    ],
    [
      'free',
      [
        {
          zh: '谢谢你。二十年了，总算能当面说一声。',
          en: 'Thank you. Twenty years, and at last I can say it to your face.',
          nat: 'Merci. Vingt ans, et je peux enfin vous le dire en face.'
        }
      ]
    ]
  ],
  chen: [
    [
      '',
      [
        { zh: '那把椅子有人坐的。……没事，你暖和你的。', en: 'That chair is taken. …Never mind. Warm yourself.' },
        { zh: '外面怎么样了？……不，先别告诉我。', en: 'What is it like outside? …No. Don’t tell me yet.' }
      ]
    ],
    ['night', [{ zh: '还在下呢。', en: 'It’s still coming down.' }]],
    [
      'free',
      [
        { zh: '我替她多看一会儿。……真好看。', en: 'I’m watching it a little longer, for her. …It’s beautiful.' },
        { zh: '我又做了一只鸭子。这回会走了。', en: 'I’ve made another duck. This one can walk.' }
      ]
    ]
  ],
  baker: [
    [
      '',
      [
        {
          zh: '我得忙到天亮。整条街，就剩我这盏灯了。',
          en: 'I’ll be working till morning. Mine is the last light on the street.'
        }
      ]
    ],
    [
      'L_baker',
      [{ zh: '灯芯我换了根新的。今晚要亮很久。', en: 'I’ve put in a new wick. It has a long night ahead of it.' }]
    ],
    [
      'free',
      [
        {
          zh: '窗台上的牛奶喝完了，饼干也少了一块。……是你吧？',
          en: 'The milk on the sill is gone, and there’s a biscuit missing. …That was you, wasn’t it?'
        },
        {
          zh: '有个老是晚归的人，今天进来坐了坐。',
          en: 'Someone who always comes home late stopped in today, and sat down for a while.'
        }
      ]
    ]
  ],
  skater: [
    [
      '',
      [
        {
          zh: '冰上黑，慢点滑。你要是摔倒了，我会接住你。',
          en: 'It’s dark out here, so go slowly. If you fall, I’ll catch you.',
          nat: 'Det er mørkt på isen, så kør langsomt. Falder du, griber jeg dig.'
        }
      ]
    ],
    [
      'L_skater',
      [
        {
          zh: '她要是摔第十二次，我也会接住她。',
          en: 'If she falls a twelfth time, I’ll catch her then, too.',
          nat: 'Falder hun en tolvte gang, griber jeg hende også.'
        }
      ]
    ],
    [
      'free',
      [
        {
          zh: '她今天来了。摔了一次。我接住了。',
          en: 'She came today. She fell once. I caught her.',
          nat: 'Hun kom i dag. Hun faldt én gang. Jeg greb hende.'
        }
      ]
    ]
  ],
  snowman: [
    [
      '',
      [
        { zh: '胡萝卜鼻子是我最骄傲的地方。', en: 'My carrot nose is my pride and joy.' },
        { zh: '灯灭了也没关系，我反正一直在笑。', en: 'I don’t mind the dark. I’d be smiling either way.' }
      ]
    ],
    [
      'L_snowman',
      [
        {
          zh: '信我藏在围巾里了。那儿最凉，字不会洇。',
          en: 'I keep the letter inside my scarf. It’s coldest there, so the ink won’t run.'
        }
      ]
    ],
    [
      'free',
      [
        { zh: '我算过了，我大概能撑到三月。', en: 'I’ve done the sums. I should last until March.' },
        {
          zh: '有人说我鼻子有点歪。我觉得正好。',
          en: 'Someone says my nose is a little crooked. I think it’s just right.'
        }
      ]
    ]
  ]
};
/* what Santa can wish the world; `scene` is what happens at the first door it reaches, `first` is how the letter recalls that,
   `back` is what the letter says in return */
export const WISHES = [
  {
    id: 'home',
    scene: [
      '雪地上的脚印，一直走到了门口。门开了。',
      'The footprints in the snow go all the way to the door. It opens.'
    ],
    first: ['雪地上的脚印，一直走到了门口。', 'The footprints in the snow went all the way to the door.'],
    zh: '平安到家',
    en: 'Safe home',
    line: ['愿还在路上的人，都平安到家。', 'May everyone still on the road get safely home.'],
    back: [
      '你祝路上的人平安到家。我也祝你：不管今年走到哪里，总有一盏灯是为你留的。',
      'You wished travellers safely home. So I wish you this: wherever this year takes you, one lamp will always be left on for you.'
    ]
  },
  {
    id: 'sleep',
    scene: ['楼上的灯调暗了。有人终于睡着了。', 'Upstairs the lamp is turned low. Someone is asleep at last.'],
    first: ['楼上的灯调暗了，有人终于睡着了。', 'Upstairs the lamp went low, and someone slept at last.'],
    zh: '一个好觉',
    en: 'Good sleep',
    line: ['愿睡不着的人，今晚睡个好觉。', 'May everyone lying awake sleep well tonight.'],
    back: [
      '你祝睡不着的人睡个好觉。我也祝你：把没做完的事留给明天，今晚什么都不用想。',
      'You wished good sleep to those lying awake. So I wish you this: leave the rest for tomorrow. Tonight there is nothing you need to think about.'
    ]
  },
  {
    id: 'brave',
    scene: [
      '门开了一条缝。一个小小的人，自己走了出来。',
      'The door opens a crack. Someone small steps out, all alone.'
    ],
    first: [
      '门开了一条缝，一个小小的人，自己走了出来。',
      'The door opened a crack, and someone small stepped out, all alone.'
    ],
    zh: '一点勇气',
    en: 'Courage',
    line: ['愿害怕的人，多出一点点勇气。', 'May everyone who is afraid find a little more courage.'],
    back: [
      '你把勇气分给了害怕的人。我也祝你：想做的那件事，明年就去做。我站你这边。',
      'You gave courage to those who were afraid. So I wish you this: the thing you want to do, do it next year. I’m on your side.'
    ]
  },
  {
    id: 'meet',
    scene: ['两行脚印，从两边走来，停在了一起。', 'Two lines of footprints come from either side, and stop together.'],
    first: [
      '两行脚印，从两边走来，停在了一起。',
      'Two lines of footprints came from either side and stopped together.'
    ],
    zh: '重逢',
    en: 'Reunion',
    line: ['愿互相想念的人，很快就能见面。', 'May people who miss each other meet again soon.'],
    back: [
      '你祝想念的人重逢。我也祝你：你惦记的人，也正惦记着你。',
      'You wished for reunions. So I wish you this: the people on your mind have you on theirs.'
    ]
  },
  {
    id: 'gentle',
    scene: ['有人推开门，长长地呼出一口气。', 'Someone opens the door and lets out a long, slow breath.'],
    first: ['有人推开门，长长地呼出一口气。', 'Someone opened the door and let out a long, slow breath.'],
    zh: '原谅自己',
    en: 'Gentleness',
    line: ['愿你原谅今年不够好的自己。', 'May you forgive yourself for whatever this year was not.'],
    back: [
      '你让全世界都对自己温柔一点。这一句，你最该留给自己。',
      'You asked the whole world to be gentler with itself. That one, you should keep for yourself first.'
    ]
  },
  {
    id: 'warm',
    scene: ['烟囱冒烟了。桌上多摆了一副碗筷。', 'Smoke rises from the chimney. One more place is laid at the table.'],
    first: [
      '烟囱冒了烟，桌上多摆了一副碗筷。',
      'Smoke rose from the chimney, and one more place was laid at the table.'
    ],
    zh: '一碗热汤',
    en: 'A warm table',
    line: ['愿每张桌子上，都有热的东西。', 'May there be something warm on every table.'],
    back: [
      '你祝每张桌子都有热汤。我也祝你：好好吃饭，有人陪你吃饭。',
      'You wished something warm on every table. So I wish you this: eat well, and never have to eat alone.'
    ]
  },
  {
    id: 'laugh',
    scene: ['整座房子，笑得晃了一下。', 'The whole house shakes with laughing.'],
    first: ['整座房子，笑得晃了一下。', 'The whole house shook with laughing.'],
    zh: '大笑',
    en: 'Laughter',
    line: ['愿明年有很多很多没有原因的大笑。', 'May next year be full of laughing for no reason at all.'],
    back: [
      '你送出去那么多笑声。我也祝你：明年笑到肚子疼，至少十次。',
      'You gave away so much laughter. So I wish you this: laugh until it hurts, at least ten times next year.'
    ]
  },
  {
    id: 'seen',
    scene: ['有人抬起了头。对面的灯，朝这边闪了三下。', 'Someone looks up. Across the way, a lamp blinks three times.'],
    first: [
      '有人抬起了头。对面的灯，朝那扇窗闪了三下。',
      'Someone looked up, and across the way a lamp blinked three times.'
    ],
    zh: '被看见',
    en: 'To be seen',
    line: ['愿默默努力的人，被人看见。', 'May those who try quietly be seen.'],
    back: [
      '你祝默默努力的人被看见。我想告诉你：你的努力，我看见了。',
      'You wished that quiet effort be seen. I want you to know: I have seen yours.'
    ]
  }
];
/* the lands under the flight, one for each letter of the name */
export const LANDS = [
  { zh: '雪山里的村子', en: 'A village in the mountains', hi: 'Joyeux Noël · Frohe Weihnachten' },
  { zh: '江南的水乡', en: 'A river town in the south', hi: '圣诞快乐' },
  { zh: '沙漠边上的城', en: 'A town at the edge of the desert', hi: 'عيد ميلاد مجيد' },
  { zh: '北海的小岛', en: 'Islands in the northern sea', hi: 'Glædelig jul · God jul' },
  { zh: '不睡觉的城市', en: 'The city that stays awake', hi: 'Merry Christmas · Feliz Navidad' },
  { zh: '草原上的部落', en: 'A camp on the savanna', hi: 'Krismasi Njema' }
];

/* reached from modules that load before this one */
provide({
  NOTES,
  WISHES
});
