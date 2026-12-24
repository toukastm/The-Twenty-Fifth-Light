import '../world/houses.js'; // evaluation order: the loader awaits that module first

/* ---- p5a_lines.js ---- */
/* ===== Christmas Town · who speaks what =====
   200 townsfolk: 100 speak English, 40 Chinese, 20 French, 20 German, 20 Danish.
   Every line is [what they say, subtitle]. English lines carry a Chinese subtitle; all others an English one.
   Every person's first line is different from everyone else's. */
export const LANGS = {
  en: { tag: 'EN', bcp: 'en-GB' },
  zh: { tag: '中', bcp: 'zh-CN' },
  fr: { tag: 'FR', bcp: 'fr-FR' },
  de: { tag: 'DE', bcp: 'de-DE' },
  da: { tag: 'DA', bcp: 'da-DK' }
};
export const LANG_QUOTA = { en: 100, zh: 40, fr: 20, de: 20, da: 20 };
export const swap = p => [p[1], p[0]];
/* lines anyone can say, by language (the people with a set role have their own lines in p5_npcs) */
export const GEN = {
  zh: [
    ['圣诞快乐，{n}！', 'Merry Christmas, {n}!'],
    ['岁岁平安，年年有余。', 'Peace every year, and more than enough every year.'],
    ['瑞雪兆丰年，来年一定好运连连！', 'A good snow means a good year. Luck all the way!'],
    ['热可可刚煮好，要不要来一杯？', "Hot cocoa's just made. Fancy a cup?"],
    ['广场上的大树今晚最亮，去看看吧！', 'The big tree in the square is brightest tonight. Go and see!'],
    ['新的一年，万事胜意。', 'In the new year, may everything turn out better than you hope.'],
    ['平安夜，平安喜乐。', 'A peaceful night, and peace and joy to you.'],
    [
      '忽如一夜春风来，千树万树梨花开。',
      '"As if spring came overnight, ten thousand trees burst into pear blossom." (Cen Shen)'
    ],
    [
      '但愿人长久，千里共婵娟。',
      '"May we all live long, and share the same moon though a thousand miles apart." (Su Shi)'
    ],
    ['欢迎来我们镇上玩！', 'Welcome to our little town!'],
    ['别忘了许个愿哦。', "Don't forget to make a wish."],
    ['愿你心里一直有光。', 'May there always be a light in your heart.'],
    ['抱一下！祝你暖暖的！', 'A big hug! Stay warm!'],
    ['雪落无声，祝福有声：圣诞快乐！', 'Snow falls without a sound, but wishes sing: Merry Christmas!'],
    ['健康、快乐，还有好多好多的好运！', 'Health, happiness, and lots and lots of luck!'],
    ['愿你所行，皆是坦途。', 'May every road you take be smooth.'],
    ['梅花开了，春天就不远了。', 'The plum trees are blooming. Spring is not far.'],
    ['风雪夜归人，屋里炉火正旺。', '"Home through the snowy night", and the fire inside is roaring. (Liu Changqing)'],
    ['祝你平安，顺遂，被爱。', 'Wishing you peace, ease, and love.'],
    ['今年的雪，好像是特地为你下的。', 'This year it snowed as if just for you.'],
    ['一起倒数新年吧！', "Let's count down to the new year together!"],
    ['我刚堆了个雪人，它也说圣诞快乐！', 'I just built a snowman. He says Merry Christmas too!'],
    [
      '窗含西岭千秋雪。今年，窗外也有雪。',
      '"My window frames the thousand-autumn snow of the western hills." This year, snow is at your window too. (Du Fu)'
    ],
    ['愿你被好好爱着，也好好爱自己。', 'May you be well loved, and love yourself well too.'],
    ['镇上的面包房今晚通宵营业哦！', 'The bakery is open all night tonight!'],
    ['有空去茶馆坐坐，听说那儿有一张古琴。', "Drop by the teahouse. I hear there's a guqin there."],
    ['新年快乐，也提前祝你生日快乐，万一呢！', 'Happy new year, and happy birthday in advance, just in case!'],
    [
      '此心安处是吾乡。愿你处处心安。',
      '"Wherever the heart is at peace is home." May your heart be at peace everywhere. (Su Shi)'
    ]
  ],
  en: [
    ...[
      ['愿你今晚的梦里，落满温柔的雪。', "May tonight's dreams be full of gentle snow."],
      ['小心脚下，雪有点滑哦。', "Mind your step, the snow's a little slippery."],
      ['愿这个世界，温柔待你。', 'May the world be gentle with you.'],
      ['你一来，小镇就更暖和了。', 'The town got warmer the moment you arrived.'],
      ['愿你爱的人，都在身边。', 'May everyone you love be close to you.'],
      ['冬天再冷，也有一盏灯为你留着。', 'However cold the winter, a light stays on for you.'],
      ['愿你的袜子里装满惊喜！', 'May your stocking be full of surprises!'],
      ['今晚的星星，是为你点的灯。', "Tonight's stars are lamps lit just for you."],
      ['愿新年的你，比雪还自由。', 'In the new year, may you be freer than the snow.'],
      ['愿你的每一天，都像今晚这样闪闪发光。', 'May every day sparkle like tonight.'],
      ['愿温暖把你裹起来，像一条厚厚的围巾。', 'May warmth wrap you up like a thick scarf.'],
      ['愿你今年读到的每一本书，都是好书。', 'May every book you read this year be a good one.'],
      ['愿你的烦恼，像雪一样落地就化。', 'May your worries melt like snow the moment they land.'],
      ['看，你的脚印在雪上画了一条路。', 'Look, your footprints have drawn a path in the snow.']
    ].map(swap),
    [
      'Merry Christmas! I hope this year gives you more good days than you can count.',
      '圣诞快乐！愿新的一年，好日子多得数不过来。'
    ],
    [
      'Happy Christmas, love. Your cheeks are as red as the bows on the tree!',
      '圣诞快乐，亲爱的！你的脸蛋红得像树上的蝴蝶结！'
    ],
    ["Season's greetings! May your cup of cocoa never go cold.", '节日快乐！愿你的热可可永远不会凉。'],
    [
      'Merry Christmas, {n}! Wishing you a year of easy mornings and cosy evenings.',
      '圣诞快乐，{n}！愿你新的一年早晨轻松，夜晚温馨。'
    ],
    [
      'Hello there! May every door you knock on this year open with a smile.',
      '你好呀！愿你今年敲开的每一扇门，后面都是笑脸。'
    ],
    ["Merry Christmas! Don't eat all the mince pies at once.", '圣诞快乐！百果馅饼别一口气全吃完哦。'],
    ['Wishing you a peaceful night and a bright, merry morning.', '祝你今夜安宁，明早明亮又快乐。'],
    ['May your heart be light and your boots stay dry!', '愿你心情轻快，靴子不进雪！'],
    [
      'Merry Christmas! I hear the bells are ringing just for you tonight.',
      '圣诞快乐！听说今晚的钟声，是专门为你敲的。'
    ],
    [
      'Joy to you, {n}! May happiness follow you like snowflakes follow the wind.',
      '{n}，祝你快乐！愿幸福像雪花追着风一样跟着你。'
    ],
    ['A very merry Christmas! May your plans for the new year all come true.', '圣诞快乐！愿你新年的计划一一实现。'],
    ['Peace on earth, and a warm blanket for everyone. Merry Christmas!', '愿世界和平，人人都有一条暖毯子。圣诞快乐！'],
    ['Happy holidays! May you laugh so hard this year that your tummy aches.', '节日快乐！愿你今年笑到肚子疼。'],
    [
      'Merry Christmas! The kindest people always seem to find this town, and here you are.',
      '圣诞快乐！最善良的人总会找到这个小镇，你看，你来了。'
    ],
    [
      'May your Christmas be merry and your new year full of brave little adventures.',
      '愿你圣诞快乐，新年充满勇敢的小冒险。'
    ],
    ['Cheers to you! May your friends be many and your worries be few.', '敬你一杯！愿你朋友多多，烦恼少少。'],
    [
      'Merry Christmas! Stop and listen; you can almost hear the snow falling.',
      '圣诞快乐！停下来听听，几乎能听见雪落的声音。'
    ],
    [
      'Wishing you warm socks, full plates and good company all winter long.',
      '祝你整个冬天袜子暖和，盘子满满，身边有好伴。'
    ],
    ['May the new year bring you exactly what you need, and a little extra.', '愿新年带给你需要的一切，再多送一点点。'],
    ["Merry Christmas! You've got a smile that could melt an icicle.", '圣诞快乐！你的笑容能把冰柱都融化。'],
    ['Happy Christmas! May your dreams be big and your to-do list be short.', '圣诞快乐！愿你梦想大大，待办清单短短。'],
    ['A merry Christmas to you and yours, from me and mine.', '我和我的家人，祝你和你的家人圣诞快乐。'],
    ['May every candle you light this winter burn bright and steady.', '愿你这个冬天点亮的每一支蜡烛，都明亮又安稳。'],
    [
      'Merry Christmas! Remember to rest; even Santa takes a nap on Boxing Day.',
      '圣诞快乐！记得休息，圣诞老人节后也要睡个午觉呢。'
    ],
    [
      'Glad tidings, {n}! I hope someone gives you a really silly jumper.',
      '{n}，好消息！希望有人送你一件特别搞笑的毛衣。'
    ],
    ['May your home be warm, your tea be strong and your heart be full.', '愿你家里温暖，茶浓，心满。'],
    [
      "Merry Christmas! Every snowflake is different, and so is every wish. Here's mine: be happy.",
      '圣诞快乐！每片雪花都不同，每个祝福也不同。我的是：要快乐。'
    ],
    [
      'Have a magical Christmas, and may the magic stay long after the lights come down.',
      '祝你圣诞充满魔法，彩灯收起后魔法也别走。'
    ],
    [
      "Merry Christmas! May you find something wonderful you weren't even looking for.",
      '圣诞快乐！愿你遇见一件没在找、却很美好的事。'
    ],
    [
      "Wishing you snowball fights you win and hot chocolate you don't have to share.",
      '祝你打雪仗总赢，热巧克力不用分给别人。'
    ],
    ["Season's greetings! May your year be as sweet as a candy cane.", '节日快乐！愿你的一年像拐杖糖一样甜。'],
    [
      'Merry Christmas! I baked too many cookies, so consider yourself warned.',
      '圣诞快乐！我烤了太多饼干，先提醒你一声。'
    ],
    ['May the stars guide you home, wherever home happens to be.', '愿星星指引你回家，无论家在哪里。'],
    [
      "Happy Christmas! Here's to old friends, new friends and friends you haven't met yet.",
      '圣诞快乐！敬老朋友、新朋友，还有还没遇见的朋友。'
    ],
    [
      'Merry Christmas! May your year be full of good news and good soup.',
      '圣诞快乐！愿你的一年好消息不断，好汤不断。'
    ],
    [
      'Wishing you a quiet moment by the window, watching the snow come down.',
      '愿你能在窗边安静地坐一会儿，看雪落下。'
    ],
    ['Merry Christmas, {n}! The whole town is brighter with you in it.', '圣诞快乐，{n}！有你在，全镇都更亮了。'],
    ['May every road you walk this year lead somewhere lovely.', '愿你今年走的每条路，都通向美好的地方。'],
    [
      "Merry Christmas! If you see a reindeer on the roof, don't tell anyone.",
      '圣诞快乐！要是看见屋顶上有驯鹿，可别告诉别人。'
    ],
    ['Wishing you courage for the hard days and company for the good ones.', '愿你难的日子有勇气，好的日子有人陪。'],
    [
      'Happy holidays! May your gifts be thoughtful and your wrapping paper easy to tear.',
      '节日快乐！愿你收到用心的礼物，包装纸一撕就开。'
    ],
    [
      "Merry Christmas! Breathe in that cold, clean air. Doesn't it feel like a fresh start?",
      '圣诞快乐！深吸一口清冷的空气，是不是像重新开始？'
    ],
    ['May your evenings be long, your fire be bright and your stories be funny.', '愿你夜晚悠长，炉火明亮，故事好笑。'],
    ['Merry Christmas! I wish you a year with no lost gloves.', '圣诞快乐！祝你一整年都不丢手套。'],
    ['Sending you the warmest wishes on the coldest night of the year.', '在一年最冷的夜里，送你最暖的祝福。'],
    [
      'Merry Christmas! May your favourite song come on the radio exactly when you need it.',
      '圣诞快乐！愿你最爱的歌，在你最需要时正好响起。'
    ],
    ['Wishing you health, a little wealth, and plenty of happiness.', '祝你健康，有点小财，还有满满的快乐。'],
    [
      "Merry Christmas! The best gifts don't fit under a tree, and I hope you get lots of them.",
      '圣诞快乐！最好的礼物放不进树下，愿你收到很多。'
    ],
    ['May this Christmas wrap you in love and tie it up with a bow.', '愿这个圣诞用爱把你包起来，再系个蝴蝶结。'],
    ['Happy Christmas! Take a slow walk tonight. The lights are worth it.', '圣诞快乐！今晚慢慢走走吧，灯光值得看。'],
    [
      'Merry Christmas! May you always have a seat by the fire and a friend beside you.',
      '圣诞快乐！愿你总有炉边的座位，和身边的朋友。'
    ],
    ["Here's to a year of kind words, soft scarves and second helpings.", '祝你一年里有暖心话、软围巾，还能再添一碗。'],
    [
      "Merry Christmas! You walk like someone who's about to have a very good year.",
      '圣诞快乐！看你走路的样子，就知道你要有个好年。'
    ],
    ['May the joy of tonight last all the way to next December.', '愿今晚的快乐，一直持续到明年十二月。'],
    [
      "Merry Christmas! Let's make a snow angel later, if you're brave enough.",
      '圣诞快乐！待会儿要是你敢，我们一起躺雪地里画雪天使。'
    ],
    ['Wishing you a calm mind, a full belly and a happy heart.', '愿你心静、肚饱、心欢喜。'],
    [
      'Merry Christmas, {n}! May your wishes reach the stars and come back granted.',
      '圣诞快乐，{n}！愿你的愿望飞上星星，再带着回音落下来。'
    ],
    ['May your mittens be warm and your hands always have someone to hold.', '愿你的手套暖暖的，你的手总有人牵。'],
    [
      'Merry Christmas! My grandmother always said a snowy Christmas means a lucky year.',
      '圣诞快乐！我奶奶总说，圣诞下雪，来年走运。'
    ],
    [
      'Happy Christmas! May your year have more sunrises than alarm clocks.',
      '圣诞快乐！愿你这一年看到的日出比闹钟多。'
    ],
    [
      "Merry Christmas! Whatever you're hoping for, I'm hoping for it too.",
      '圣诞快乐！不管你在期盼什么，我也一起替你期盼。'
    ],
    ['Wishing you twinkling lights, cosy nights and everything just right.', '祝你灯光闪闪，夜晚暖暖，一切刚刚好。'],
    [
      'Merry Christmas! The ice on the pond is perfect tonight, if you fancy a spin.',
      '圣诞快乐！今晚池塘的冰正好，想滑一圈就去吧。'
    ],
    ['May you be surrounded by people who make you laugh without even trying.', '愿你身边都是不用费力就能逗你笑的人。'],
    [
      'Merry Christmas! Have you seen the cathedral tonight? The spires glow like candles.',
      '圣诞快乐！见过今晚的大教堂吗？塔尖像蜡烛一样亮。'
    ],
    [
      "Season's greetings, {n}! May kindness find you everywhere you go.",
      '节日快乐，{n}！愿善意在你去的每个地方等你。'
    ],
    ["Merry Christmas! May you finally get a full night's sleep.", '圣诞快乐！祝你终于能睡个整觉。'],
    ['Wishing you a Christmas full of small wonders and big hugs.', '祝你的圣诞充满小惊喜和大拥抱。'],
    [
      'Merry Christmas! Leave a carrot out tonight; the reindeer get hungry.',
      '圣诞快乐！今晚留根胡萝卜吧，驯鹿会饿的。'
    ],
    ['May your new year be gentle at the start and wonderful by the end.', '愿你的新年开头温柔，结尾精彩。'],
    [
      "Merry Christmas! You're exactly the kind of company this town needs tonight.",
      '圣诞快乐！今晚这个小镇正需要你这样的人陪伴。'
    ]
  ],
  fr: [
    [
      "Joyeux Noël ! Que la neige t'apporte la paix et la douceur.",
      'Merry Christmas! May the snow bring you peace and gentleness.'
    ],
    [
      'Bonsoir ! Je te souhaite une nouvelle année pleine de belles surprises.',
      'Good evening! Wishing you a new year full of lovely surprises.'
    ],
    [
      'Joyeux Noël, {n} ! Que ton cœur reste aussi lumineux que ce sapin.',
      'Merry Christmas, {n}! May your heart stay as bright as this tree.'
    ],
    [
      "Meilleurs vœux ! Que chaque jour de l'année te fasse sourire.",
      'Best wishes! May every day of the year make you smile.'
    ],
    [
      "Joyeuses fêtes ! N'oublie pas de goûter la bûche de Noël.",
      "Happy holidays! Don't forget to taste the Yule log cake."
    ],
    [
      "Que la magie de Noël t'accompagne bien au-delà de cette nuit.",
      'May the magic of Christmas stay with you long after tonight.'
    ],
    [
      'Joyeux Noël ! Prends le temps de regarder les étoiles ce soir.',
      'Merry Christmas! Take time to look at the stars tonight.'
    ],
    [
      "Bonne année d'avance ! Que la santé et la joie frappent à ta porte.",
      'Happy new year in advance! May health and joy knock at your door.'
    ],
    [
      'Joyeux Noël ! Un chocolat chaud, une couverture, et le bonheur est là.',
      'Merry Christmas! A hot chocolate, a blanket, and happiness is right there.'
    ],
    ['Je te souhaite des amis fidèles et des rires sans fin.', 'I wish you loyal friends and endless laughter.'],
    [
      'Joyeux Noël ! Que tes rêves les plus fous deviennent réalité.',
      'Merry Christmas! May your wildest dreams come true.'
    ],
    ['Paix, amour et flocons de neige. Joyeux Noël à toi !', 'Peace, love and snowflakes. Merry Christmas to you!'],
    [
      'Quelle belle soirée ! Que la lumière de Noël éclaire ton chemin.',
      'What a lovely evening! May the light of Christmas brighten your way.'
    ]
  ],
  de: [
    [
      'Frohe Weihnachten! Ich wünsche dir besinnliche und fröhliche Feiertage.',
      'Merry Christmas! I wish you peaceful and joyful holidays.'
    ],
    [
      'Guten Abend! Möge das neue Jahr dir viel Glück und Gesundheit bringen.',
      'Good evening! May the new year bring you lots of luck and health.'
    ],
    ['Frohe Weihnachten, {n}! Schön, dass du da bist.', 'Merry Christmas, {n}! So good to have you here.'],
    [
      'Ein gesegnetes Fest und einen guten Rutsch ins neue Jahr!',
      'A blessed holiday and a good slide into the new year!'
    ],
    [
      'Frohe Weihnachten! Probier unbedingt die Lebkuchen vom Markt.',
      'Merry Christmas! Be sure to try the gingerbread from the market.'
    ],
    [
      'Ich wünsche dir warme Füße, ein volles Herz und viele Kekse.',
      'I wish you warm feet, a full heart and lots of cookies.'
    ],
    [
      'Fröhliche Weihnachten! Möge jeder Tag ein kleines Geschenk sein.',
      'Merry Christmas! May every day be a little gift.'
    ],
    [
      'Schöne Feiertage! Vergiss nicht, heute Nacht die Sterne zu zählen.',
      "Happy holidays! Don't forget to count the stars tonight."
    ],
    [
      'Frohes Fest! Ich hoffe, der Weihnachtsmann bringt dir genau das Richtige.',
      'Happy holidays! I hope Santa brings you exactly the right thing.'
    ],
    [
      'Alles Liebe zu Weihnachten! Bleib so herzlich, wie du bist.',
      'All my love at Christmas! Stay as warm-hearted as you are.'
    ],
    [
      'Frohe Weihnachten! Der Schnee knirscht heute so schön unter den Stiefeln.',
      'Merry Christmas! The snow crunches so nicely under your boots tonight.'
    ],
    ['Ich wünsche dir Ruhe, Wärme und ganz viel Kerzenlicht.', 'I wish you calm, warmth and lots of candlelight.'],
    [
      'Frohe Weihnachten! Mögen all deine Wünsche in Erfüllung gehen.',
      'Merry Christmas! May all your wishes come true.'
    ],
    [
      'Ein frohes neues Jahr schon jetzt! Auf viele schöne Momente.',
      "A happy new year already! Here's to many lovely moments."
    ],
    [
      'Frohe Weihnachten! Hast du die Glocken vom Dom gehört? Wunderschön.',
      'Merry Christmas! Did you hear the cathedral bells? Beautiful.'
    ]
  ],
  da: [
    ['Glædelig jul! Jeg håber, du får en hyggelig aften.', 'Merry Christmas! I hope you have a cosy evening.'],
    [
      'God jul og godt nytår! Må det nye år bringe dig masser af lykke.',
      'Merry Christmas and happy new year! May the new year bring you lots of happiness.'
    ],
    ['Glædelig jul, {n}! Hvor er det dejligt at se dig.', 'Merry Christmas, {n}! How lovely to see you.'],
    [
      'Rigtig glædelig jul! Husk at spise risalamande og finde mandlen.',
      'A very merry Christmas! Remember to eat rice pudding and find the almond.'
    ],
    [
      'God jul! Må dit hjem være fyldt med varme og lys.',
      'Merry Christmas! May your home be filled with warmth and light.'
    ],
    [
      'Glædelig jul! Sneen gør alting lidt mere magisk, ikke?',
      "Merry Christmas! Snow makes everything a little more magical, doesn't it?"
    ],
    [
      'Jeg ønsker dig en jul med hygge, kakao og gode venner.',
      'I wish you a Christmas with hygge, cocoa and good friends.'
    ],
    [
      'Godt nytår på forhånd! Må alle dine drømme gå i opfyldelse.',
      'Happy new year in advance! May all your dreams come true.'
    ],
    [
      'Glædelig jul! Pas på nissen, han er fuld af sjov i aften.',
      "Merry Christmas! Watch out for the nisse, he's full of mischief tonight."
    ],
    [
      'God jul! Tag dig tid til at nyde stilheden i sneen.',
      'Merry Christmas! Take time to enjoy the quiet in the snow.'
    ],
    [
      'Glædelig jul! Du ser ud til at have brug for en kop varm gløgg.',
      'Merry Christmas! You look like you need a cup of warm gløgg.'
    ],
    ['Må julens lys følge dig hele året rundt.', 'May the light of Christmas follow you all year round.'],
    [
      'Glædelig jul! Tak fordi du kom forbi vores lille by.',
      'Merry Christmas! Thank you for stopping by our little town.'
    ],
    [
      'God jul! Jeg håber, du får alle de bløde pakker, du ønsker dig.',
      'Merry Christmas! I hope you get all the soft presents you wish for.'
    ],
    [
      'Glædelig jul og et lykkebringende nytår til dig og dine.',
      'Merry Christmas and a lucky new year to you and yours.'
    ]
  ]
};
/* lines for the seven dog walkers and the eight children at home, in a set order of languages */
export const DOG_LINES = [
  [
    'en',
    [
      "Merry Christmas! Don't mind the little one, he just wants to sniff your boots.",
      '圣诞快乐！别管这小家伙，它只是想闻闻你的靴子。'
    ]
  ],
  [
    'de',
    [
      'Frohe Weihnachten! Mein Hund liebt den Schnee noch mehr als Würstchen.',
      'Merry Christmas! My dog loves the snow even more than sausages.'
    ]
  ],
  [
    'da',
    [
      'Glædelig jul! Hunden her har allerede spist to af mine småkager.',
      'Merry Christmas! This dog has already eaten two of my cookies.'
    ]
  ],
  [
    'fr',
    [
      'Joyeux Noël ! Mon chien te souhaite aussi de bonnes fêtes, à sa façon.',
      'Merry Christmas! My dog wishes you happy holidays too, in his own way.'
    ]
  ],
  [
    'zh',
    [
      '圣诞快乐！我家狗狗一看见雪就疯啦，拉都拉不住。',
      'Merry Christmas! My dog goes wild at the sight of snow. I can barely hold the leash.'
    ]
  ],
  [
    'en',
    [
      "Season's greetings! We do three laps of the square every night, rain or snow.",
      '节日快乐！我们每晚都绕广场走三圈，下雨下雪都不例外。'
    ]
  ],
  [
    'en',
    [
      "Merry Christmas! He's wearing his best collar tonight. He knew you were coming.",
      '圣诞快乐！它今晚戴着最好看的项圈，好像知道你要来。'
    ]
  ]
];
export const KID_LINES = [
  ['en', ["I'm waiting for Santa to come down the chimney!", '我在等圣诞老人从烟囱下来！']],
  [
    'zh',
    [
      '妈妈说，今晚乖乖睡觉，明早就有礼物！',
      'Mum says if I go to bed nicely tonight, there will be presents in the morning!'
    ]
  ],
  [
    'en',
    ['I wrote Santa a letter. I asked for a puppy and world peace.', '我给圣诞老人写了信，要一只小狗，还要世界和平。']
  ],
  [
    'de',
    [
      'Ich habe Plätzchen für den Weihnachtsmann gebacken! Willst du eins?',
      'I baked cookies for Santa! Do you want one?'
    ]
  ],
  ['en', ["Shh! I'm trying to stay awake until midnight.", '嘘！我要撑到半夜不睡觉。']],
  [
    'fr',
    [
      "J'ai mis mes chaussons devant la cheminée pour le Père Noël !",
      'I put my slippers by the fireplace for Father Christmas!'
    ]
  ],
  ['en', ["We hung my sock right by the fire. It's the biggest one!", '我们把我的袜子挂在炉火边，是最大的那只！']],
  ['da', ['Jeg har lavet et julehjerte til dig! Glædelig jul!', 'I made a Christmas heart for you! Merry Christmas!']]
];
/* first names by language and gender: [Chinese, own spelling] */
const NAMES_BY = {
  zh: {
    f: [
      ['阿梅', 'Mei'],
      ['小满', 'Xiaoman'],
      ['小雪', 'Xiaoxue'],
      ['小鹿', 'Xiaolu'],
      ['阿宁', 'Aning'],
      ['安安', 'Anan'],
      ['小鱼', 'Xiaoyu'],
      ['阿婷', 'Ting'],
      ['苏苏', 'Susu'],
      ['朵朵', 'Duoduo'],
      ['妞妞', 'Niuniu'],
      ['小葵', 'Xiaokui'],
      ['桃桃', 'Taotao'],
      ['阿秋', 'Aqiu'],
      ['云朵', 'Yunduo'],
      ['小麦', 'Xiaomai'],
      ['小柒', 'Xiaoqi'],
      ['小枣', 'Xiaozao'],
      ['米米', 'Mimi'],
      ['奶糖', 'Naitang'],
      ['阿婆', 'Granny Po']
    ],
    m: [
      ['豆豆', 'Doudou'],
      ['汤圆', 'Tangyuan'],
      ['小橘', 'Xiaoju'],
      ['阿福', 'Afu'],
      ['乐乐', 'Lele'],
      ['团子', 'Tuanzi'],
      ['石头', 'Shitou'],
      ['芝麻', 'Zhima'],
      ['阿木', 'Amu'],
      ['橙子', 'Chengzi'],
      ['小川', 'Xiaochuan'],
      ['大熊', 'Daxiong'],
      ['阿杰', 'Ajie'],
      ['布丁', 'Pudding'],
      ['阿伟', 'Awei'],
      ['老王', 'Old Wang'],
      ['阿强', 'Aqiang'],
      ['小龙', 'Xiaolong'],
      ['阿明', 'Aming'],
      ['小虎', 'Xiaohu']
    ]
  },
  en: {
    f: [
      ['米娅', 'Mia'],
      ['露西', 'Lucy'],
      ['佐伊', 'Zoe'],
      ['诺拉', 'Nora'],
      ['艾米', 'Amy'],
      ['罗莎', 'Rosa'],
      ['贝拉', 'Bella'],
      ['萝拉', 'Lola'],
      ['可可', 'Coco'],
      ['薇薇', 'Vivi'],
      ['艾玛', 'Emma'],
      ['格蕾丝', 'Grace'],
      ['露比', 'Ruby'],
      ['汉娜', 'Hannah'],
      ['爱丽丝', 'Alice'],
      ['艾薇', 'Ivy'],
      ['凯特', 'Kate'],
      ['苏菲', 'Sophie'],
      ['奥利维亚', 'Olivia'],
      ['莉莉', 'Lily'],
      ['波比', 'Poppy'],
      ['黛西', 'Daisy'],
      ['伊薇', 'Evie'],
      ['梅西', 'Maisie'],
      ['艾拉', 'Isla'],
      ['艾娃', 'Ava'],
      ['艾莉', 'Ellie'],
      ['莫莉', 'Molly'],
      ['蒂莉', 'Tilly'],
      ['罗丝', 'Rose'],
      ['菲比', 'Phoebe'],
      ['阿米莉亚', 'Amelia'],
      ['玛蒂尔达', 'Matilda'],
      ['弗洛伦丝', 'Florence'],
      ['哈丽特', 'Harriet'],
      ['杰西', 'Jessie'],
      ['佩妮', 'Penny'],
      ['黑兹尔', 'Hazel'],
      ['维奥莱特', 'Violet'],
      ['艾丽丝', 'Iris'],
      ['薇洛', 'Willow'],
      ['赛迪', 'Sadie'],
      ['内尔', 'Nell'],
      ['莉比', 'Libby'],
      ['艾比', 'Abby'],
      ['梅根', 'Megan'],
      ['劳拉', 'Laura'],
      ['简', 'Jane'],
      ['梅奶奶', 'Granny May'],
      ['贝丝阿姨', 'Aunt Beth'],
      ['温迪', 'Wendy'],
      ['玛莎', 'Martha']
    ],
    m: [
      ['奥利弗', 'Oliver'],
      ['杰克', 'Jack'],
      ['乔', 'Joe'],
      ['奥斯卡', 'Oscar'],
      ['芬恩', 'Finn'],
      ['卢卡', 'Luca'],
      ['本', 'Ben'],
      ['亨利', 'Henry'],
      ['山姆', 'Sam'],
      ['伊万', 'Ivan'],
      ['莱奥', 'Leo'],
      ['米洛', 'Milo'],
      ['西奥', 'Theo'],
      ['亚瑟', 'Arthur'],
      ['查理', 'Charlie'],
      ['哈利', 'Harry'],
      ['乔治', 'George'],
      ['诺亚', 'Noah'],
      ['阿尔菲', 'Alfie'],
      ['弗雷迪', 'Freddie'],
      ['阿奇', 'Archie'],
      ['托比', 'Toby'],
      ['马克斯', 'Max'],
      ['伊森', 'Ethan'],
      ['丹尼尔', 'Daniel'],
      ['汤姆', 'Tom'],
      ['威尔', 'Will'],
      ['詹姆斯', 'James'],
      ['莱恩', 'Ryan'],
      ['欧文', 'Owen'],
      ['罗里', 'Rory'],
      ['迪伦', 'Dylan'],
      ['利亚姆', 'Liam'],
      ['埃利奥特', 'Elliot'],
      ['艾萨克', 'Isaac'],
      ['贾斯珀', 'Jasper'],
      ['罗宾', 'Robin'],
      ['西蒙', 'Simon'],
      ['彼得', 'Peter'],
      ['马丁', 'Martin'],
      ['比尔爷爷', 'Grandpa Bill'],
      ['泰德叔叔', 'Uncle Ted'],
      ['内特', 'Nate'],
      ['迈尔斯', 'Miles'],
      ['以斯拉', 'Ezra'],
      ['鲁弗斯', 'Rufus'],
      ['雷吉', 'Reggie'],
      ['哈维', 'Harvey'],
      ['斯坦利', 'Stanley'],
      ['弗兰克', 'Frank'],
      ['沃尔特', 'Walter'],
      ['马库斯', 'Marcus']
    ]
  },
  fr: {
    f: [
      ['艾米丽', 'Amélie'],
      ['克洛伊', 'Chloé'],
      ['玛农', 'Manon'],
      ['卡米耶', 'Camille'],
      ['莉娜', 'Léna'],
      ['伊内丝', 'Inès'],
      ['朱斯蒂娜', 'Justine'],
      ['埃洛伊丝', 'Héloïse'],
      ['玛尔戈', 'Margaux'],
      ['埃洛迪', 'Élodie'],
      ['朱丽叶', 'Juliette'],
      ['安娜伊斯', 'Anaïs']
    ],
    m: [
      ['吕克', 'Luc'],
      ['朱尔', 'Jules'],
      ['雷米', 'Rémi'],
      ['安托万', 'Antoine'],
      ['马蒂斯', 'Mathis'],
      ['巴蒂斯特', 'Baptiste'],
      ['加斯帕尔', 'Gaspard'],
      ['于格', 'Hugues'],
      ['艾蒂安', 'Étienne'],
      ['皮埃尔', 'Pierre'],
      ['马塞尔爷爷', 'Papi Marcel']
    ]
  },
  de: {
    f: [
      ['格蕾塔', 'Greta'],
      ['莱奥妮', 'Leonie'],
      ['汉娜', 'Hanna'],
      ['玛琳', 'Marlene'],
      ['弗丽达', 'Frieda'],
      ['克拉拉', 'Klara'],
      ['洛特', 'Lotte'],
      ['安珂', 'Anke'],
      ['约翰娜', 'Johanna'],
      ['艾达', 'Ida'],
      ['伊尔泽', 'Ilse'],
      ['英格奶奶', 'Oma Inge']
    ],
    m: [
      ['卢卡斯', 'Lukas'],
      ['费利克斯', 'Felix'],
      ['约纳斯', 'Jonas'],
      ['马蒂亚斯', 'Matthias'],
      ['保罗', 'Paul'],
      ['埃米尔', 'Emil'],
      ['卡尔', 'Karl'],
      ['莫里茨', 'Moritz'],
      ['安东', 'Anton'],
      ['弗里茨', 'Fritz'],
      ['赫尔曼爷爷', 'Opa Hermann']
    ]
  },
  da: {
    f: [
      ['弗蕾亚', 'Freja'],
      ['西格妮', 'Signe'],
      ['阿斯特丽德', 'Astrid'],
      ['卡伦', 'Karen'],
      ['梅特', 'Mette'],
      ['索菲', 'Sofie'],
      ['丽芙', 'Liv'],
      ['玛雅', 'Maja'],
      ['英格丽', 'Ingrid'],
      ['阿斯塔', 'Asta'],
      ['柯尔斯滕', 'Kirsten'],
      ['汉娜外婆', 'Mormor Hanne']
    ],
    m: [
      ['马格努斯', 'Magnus'],
      ['马兹', 'Mads'],
      ['拉斯穆斯', 'Rasmus'],
      ['索伦', 'Søren'],
      ['安德斯', 'Anders'],
      ['尼古拉', 'Nikolaj'],
      ['延斯', 'Jens'],
      ['奥斯卡', 'Oskar'],
      ['克里斯蒂安', 'Christian'],
      ['比约恩', 'Bjørn'],
      ['埃里克外公', 'Morfar Erik']
    ]
  }
};
export const OLD_NAME =
  /^(阿婆|老王|梅奶奶|贝丝阿姨|比尔爷爷|泰德叔叔|马塞尔爷爷|英格奶奶|赫尔曼爷爷|汉娜外婆|埃里克外公)$/;
const nameUsed = {};
export function nameFor(lang, g) {
  const L = NAMES_BY[lang][g];
  const k = lang + g;
  const i = (nameUsed[k] = (nameUsed[k] || 0) + 1);
  const nm = L[(i - 1) % L.length];
  return i > L.length
    ? [
        nm[0] + '·' + Math.ceil(i / L.length),
        nm[1] + ' ' + ['', 'II', 'III', 'IV'][Math.min(3, Math.floor((i - 1) / L.length))]
      ]
    : nm;
}
