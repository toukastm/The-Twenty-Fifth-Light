/* Everything a sender is meant to change lives in this file. */
/* ================= SETTINGS ================= */
export const RECIPIENT = 'Sidi'; // <- the recipient's name: change it here and every greeting, the cover and the letter follow
export const SENDER = 'Aki Liu'; // <- PLEASE CHECK: the signature under the letter, proposed from the earlier card. Change it, or leave '' for no signature
export const MEMORY_ZH = ''; // <- optional: one real memory you share, in Chinese. Left empty, the letter simply does not mention one
export const MEMORY_EN = ''; // <- the same memory in English
export const FINALE_AT = 20; // how many wishes she needs to collect for the fireworks surprise
/* Length of the flight in seconds, from take-off to touch-down. */
export const TOUR_DURATION = 30;
/* Spoken greetings (the browser reading lines aloud when you meet someone). Off for now; set to true to bring them back. The text bubbles always show. */
export const VOICE_GREETINGS = false;

export const SPECTACLE_CFG = {
  /* the sleigh lands here, just south of the gifts, nose to the south gate; it lands back facing the tree */
  pad: { x: 0, z: 10.65, heading: 0 }, // heading 0 = facing +Z (south)
  land: { x: 0, z: 20.45, heading: Math.PI }, // facing -Z (north, toward the tree)
  autoBoardAfter: 1.5, // seconds after the sleigh lands before you're helped aboard (or press Hop On)
  arriveTime: 1.1, // the sleigh's swoop down from the sky
  fov: { from: 55, to: 68 }, // the camera widens by (to - from) degrees in the fastest swoops
  bankMax: 0.62, // radians of roll in the tightest turns
  chase: { dist: 11.6, height: 1.98, pitch: 0.055 }, // third-person chase camera behind the sleigh
  burstSafe: 30, // no firework bursts closer than this to the sleigh (m)
  fogDuringFlight: 0.55, // fog thins to this share so you can see the whole town from the air

  route: [
    { x: -14, z: 116, dy: -21, at: 'South Gate', zh: '南门' },
    { x: -73, z: 112, dy: -27, at: 'Gazebo Garden', zh: '雪中凉亭' },
    { x: -113, z: 46, dy: -28, at: 'West Gate', zh: '西门与松林' },
    { x: -90, z: -52, dy: -22, at: 'West Ring', zh: '西环街' },
    { x: -63, z: -123, dy: -9, at: 'North Lane', zh: '北巷' },
    { x: 0, z: -151, dy: 0, at: 'The apse', zh: '教堂后殿' },
    { x: 42, z: -119, dy: 0, at: 'The choir roof', zh: '唱诗席上空' },
    { x: 30, z: -82, dy: 0, at: 'South tower', zh: '南塔观景台' },
    { x: 8, z: -59, dy: 0, at: 'Twin spires', zh: '双塔之巅' },
    { x: -29, z: -62, dy: -6, at: 'Cathedral Plaza', zh: '大教堂广场' },
    { x: -50, z: -36, dy: -25, at: 'The rooftops', zh: '山墙与烟囱' },
    { x: -33, z: 5, dy: -36, at: 'King Street', zh: '国王街' },
    { x: -10, z: 5, dy: -40, at: 'The star', zh: '圣诞树星光' },
    { x: 14, z: -5, dy: -38, at: 'Market Square', zh: '集市广场' },
    { x: 48, z: -35, dy: -31, at: 'Plaza Street', zh: '广场街' },
    { x: 97, z: -21, dy: -23, at: 'East Ring', zh: '东环街' },
    { x: 111, z: 48, dy: -18, at: 'East woods', zh: '东边的森林' },
    { x: 71, z: 100, dy: -23, at: 'Gift Grove', zh: '礼物林' },
    { x: 24, z: 101, dy: -25, at: 'South Lane', zh: '南巷' }
  ],

  /* One preset per gift (gift 0 = plum blossom paper, 1 = bamboo, 2 = clouds).
     More gifts than presets? Extra gifts get a theme built from their index automatically. */
  gifts: [
    {
      name: 'Gold & Crimson',
      zh: '金红菊花与垂柳',
      fireworks: {
        colors: [
          [1, 0.78, 0.3],
          [0.95, 0.12, 0.18],
          [1, 0.93, 0.72]
        ],
        shells: ['chrysDouble', 'willow', 'chrysDouble', 'willow', 'chrysWillow'],
        every: 0.46
      },
      snow: {
        kind: 'stardust',
        colors: [
          [1, 0.82, 0.38],
          [1, 0.95, 0.75],
          [1, 0.55, 0.35]
        ],
        sprites: [2, 3],
        size: [0.16, 0.34],
        fall: 0.9,
        spin: 2.6,
        sway: 0.5,
        vortex: 0.7,
        twinkle: 1
      }
    },
    {
      name: 'Ice Blue & Sakura',
      zh: '冰蓝樱粉螺旋',
      fireworks: {
        colors: [
          [0.55, 0.86, 1],
          [1, 0.62, 0.82],
          [0.95, 0.97, 1]
        ],
        shells: ['spiral', 'bloom', 'spiral', 'starburst', 'bloom'],
        every: 0.46
      },
      snow: {
        kind: 'petals',
        colors: [
          [1, 0.7, 0.85],
          [1, 0.84, 0.92],
          [0.7, 0.88, 1]
        ],
        sprites: [1],
        size: [0.22, 0.4],
        fall: 0.7,
        spin: 1.6,
        sway: 1.4,
        vortex: 1.0,
        twinkle: 0
      }
    },
    {
      name: 'Emerald, Violet & Champagne',
      zh: '翠绿紫金频闪与彗星',
      fireworks: {
        colors: [
          [0.25, 1, 0.55],
          [0.72, 0.38, 1],
          [1, 0.88, 0.6]
        ],
        shells: ['strobe', 'crackle', 'strobe', 'comets', 'crackle'],
        every: 0.5
      },
      snow: {
        kind: 'crystals',
        colors: [
          [0.75, 1, 0.88],
          [0.86, 0.76, 1],
          [1, 0.94, 0.8]
        ],
        sprites: [0],
        size: [0.26, 0.48],
        fall: 0.75,
        spin: 0.8,
        sway: 0.6,
        vortex: 0.45,
        twinkle: 0.6
      }
    }
  ],
  /* shell patterns an extra gift can be given, and the snow kinds */
  autoShells: ['chrysDouble', 'spiral', 'strobe', 'bloom', 'willow', 'starburst', 'crackle', 'comets'],
  autoSnow: ['stardust', 'petals', 'crystals'],

  /* what Santa says (spoken in English, Chinese shown under it) */
  invite: [
    "Hop on! Let's soar over town and watch the fireworks!",
    '快上雪橇！我带你去天上兜一圈，看看整个小镇和烟花！'
  ],
  farewell: ['Ho ho ho! Merry Christmas! Fly with me again anytime.', '呵呵呵！圣诞快乐！随时再来和我一起飞！']
};
