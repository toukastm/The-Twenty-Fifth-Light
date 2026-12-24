import * as THREE from 'three';
import { Geo, placeAt } from '../core/geometry.js';
import { materialLibrary, uniforms } from '../materials/building.js';

/* ---------- Everything with lettering or a painted face shares one sheet and one material ---------- */
const W = 2048,
  H = 1280,
  ZH = '"Kaiti SC","STKaiti","KaiTi","Songti SC","Noto Serif CJK SC",serif',
  sheet = document.createElement('canvas'),
  cells = new Map(),
  pen = { x: 0, y: 0, row: 0 };
sheet.width = W;
sheet.height = H;
const g = sheet.getContext('2d', { willReadFrequently: true });

/** paint a face once: draw(g, w, h) in pixels */
function face(name, w, h, draw) {
  if (pen.x + w > W) {
    pen.x = 0;
    pen.y += pen.row + 4;
    pen.row = 0;
  }
  if (pen.y + h > H) throw new Error('the sign sheet is full: ' + name);
  g.save();
  g.beginPath();
  g.rect(pen.x, pen.y, w, h);
  g.clip();
  g.translate(pen.x, pen.y);
  draw(g, w, h);
  g.restore();
  cells.set(name, [pen.x + 1, pen.y + 1, w - 2, h - 2]);
  pen.x += w + 4;
  pen.row = Math.max(pen.row, h);
}

/** the face on a flat board w × h metres, centred, towards +z */
export function putFace(k, name, w, h, m, color) {
  signMaterial();
  const [x, y, cw, ch] = cells.get(name),
    u0 = x / W,
    u1 = (x + cw) / W,
    v0 = 1 - (y + ch) / H,
    v1 = 1 - y / H,
    a = w / 2,
    b = h / 2;
  k.add(
    'signs',
    new Geo().quadFlat(
      [-a, -b, 0],
      [a, -b, 0],
      [a, b, 0],
      [-a, b, 0],
      [0, 0, 1],
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1]
    ),
    { m: m || placeAt(), color }
  );
}

/** painted boards catch a little of the town's light so that they can be read at night, and none while it is dark */
function signMaterial() {
  if (materialLibrary.signs) return;
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.72, vertexColors: true });
  mat.name = 'signs';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uGlow = uniforms.uGlow;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, .8, .55) * uGlow * .3;'
      );
  };
  mat.customProgramCacheKey = () => 'signs';
  materialLibrary.signs = { mat, uv: 'keep', scale: 1, cast: false };
}

/** wood-grained ground for a painted board */
function planks(g, w, h, base, line, n = 3) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.lineWidth = 1;
  for (let i = 0; i < h * 0.7; i++) {
    const y = r() * h;
    g.strokeStyle = line;
    g.globalAlpha = 0.05 + r() * 0.13;
    g.beginPath();
    g.moveTo(r() * w * 0.4, y);
    g.bezierCurveTo(w * 0.4, y + r() * 5 - 2.5, w * 0.7, y + r() * 5 - 2.5, w * (0.6 + r() * 0.4), y + r() * 3);
    g.stroke();
  }
  g.globalAlpha = 0.55;
  for (let i = 1; i < n; i++) {
    g.fillStyle = line;
    g.fillRect(0, (h * i) / n - 1, w, 2);
  }
  g.globalAlpha = 1;
}

/** gilt letters: a dark edge below, gold above */
function gilt(g, text, x, y, font, top = '#ffe9ac', bottom = '#d29a3a') {
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const size = parseInt(/(\d+)px/.exec(font)[1], 10),
    q = g.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.1);
  q.addColorStop(0, top);
  q.addColorStop(1, bottom);
  g.fillStyle = 'rgba(20,6,4,.75)';
  g.fillText(text, x + size * 0.035, y + size * 0.05);
  g.fillStyle = q;
  g.fillText(text, x, y);
}
const star = (g, x, y, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      q = i & 1 ? r * 0.36 : i % 4 ? r * 0.62 : r;
    g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q);
  }
  g.fill();
};
function sprig(g, x, y, s, flip = 1) {
  g.save();
  g.translate(x, y);
  g.scale(s * flip, s);
  g.strokeStyle = '#2f6b45';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(26, -10, 56, -2);
  for (let i = 0; i < 9; i++) {
    const t = i / 9,
      px = 56 * t,
      py = -10 * Math.sin(t * 2.6);
    for (const d of [-1, 1]) {
      g.moveTo(px, py);
      g.lineTo(px + 11, py + d * 9);
    }
  }
  g.stroke();
  for (const [a, b] of [
    [0, 0],
    [7, -6],
    [8, 5]
  ]) {
    g.fillStyle = '#c3202b';
    g.beginPath();
    g.arc(a, b, 5, 0, 7);
    g.fill();
  }
  g.restore();
}

/* ---- the town gates ---- */
for (const [name, zh, en] of [
  ['gate-south', '圣诞小镇', 'Christmas Town'],
  ['gate-west', '圣诞快乐', 'Merry Christmas']
])
  face(name, 1016, 300, (g, w, h) => {
    planks(g, w, h, '#5d1a1f', '#1d0507', 3);
    for (const [q, c, lw] of [
      [14, '#d9a441', 7],
      [26, '#8d5a22', 2]
    ]) {
      g.strokeStyle = c;
      g.lineWidth = lw;
      g.beginPath();
      g.roundRect(q, q, w - q * 2, h - q * 2, 22);
      g.stroke();
    }
    gilt(g, zh.split('').join(' '), w / 2, 168, `bold 142px ${ZH}`);
    gilt(g, en, w / 2, 246, 'italic 60px Georgia,"Times New Roman",serif', '#f8dfae', '#cf9b4c');
    for (const s of [-1, 1]) {
      star(g, w / 2 + s * 442, 104, 30, '#e9be62');
      sprig(g, w / 2 + s * 372, 226, 1.15, s);
    }
  });

/* ---- market boards ---- */
for (const [name, zh, en, base] of [
  ['stall-0', '姜饼小铺', 'Gingerbread', '#5b2f17'],
  ['stall-1', '热红酒', 'Mulled wine', '#641523'],
  ['stall-2', '挂饰', 'Ornaments', '#1e4636'],
  ['stall-3', '烤栗子', 'Roast chestnuts', '#3f2a1d'],
  ['cart-toys', '木偶与玩具', 'Wooden toys', '#7a2226'],
  ['cart-wool', '羊毛与手套', 'Wool & mittens', '#2c4767'],
  ['cart-candles', '蜂蜡烛', 'Beeswax candles', '#6a4413'],
  ['skates', '溜冰鞋', 'Skates to borrow', '#234a6b']
])
  face(name, 504, 132, (g, w, h) => {
    planks(g, w, h, base, '#120806', 2);
    g.strokeStyle = '#e2b25a';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    gilt(g, zh, w / 2, 72, `bold 60px ${ZH}`);
    gilt(g, en, w / 2, 112, 'italic 32px Georgia,serif', '#f7e2b8', '#d6ab66');
    for (const s of [-1, 1]) star(g, w / 2 + s * 218, 66, 15, '#e9be62');
  });

/* ---- hanging shop signs, one emblem each ---- */
const EMBLEMS = {
  bakery: g => {
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(-34, 46);
    g.bezierCurveTo(30, 20, 66, -40, 34, -52);
    g.bezierCurveTo(6, -60, 0, -30, 0, -20);
    g.bezierCurveTo(0, -30, -6, -60, -34, -52);
    g.bezierCurveTo(-66, -40, -30, 20, 34, 46);
    g.stroke();
  },
  books: g => {
    g.lineWidth = 8;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -30);
      g.quadraticCurveTo(s * 34, -52, s * 62, -34);
      g.lineTo(s * 62, 34);
      g.quadraticCurveTo(s * 34, 18, 0, 40);
      g.closePath();
      g.stroke();
      for (const y of [-12, 6]) {
        g.beginPath();
        g.moveTo(s * 14, y);
        g.lineTo(s * 48, y - 4);
        g.stroke();
      }
    }
  },
  tea: g => {
    g.beginPath();
    g.ellipse(-4, 10, 40, 32, 0, 0, 7);
    g.fill();
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(32, 14);
    g.quadraticCurveTo(54, 6, 60, -22);
    g.stroke();
    g.beginPath();
    g.arc(-46, 6, 16, 1.2, 5.1);
    g.stroke();
    g.fillRect(-20, -30, 32, 8);
    g.beginPath();
    g.arc(-4, -36, 7, 0, 7);
    g.fill();
  },
  music: g => {
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(-14, 34);
    g.lineTo(-14, -44);
    g.lineTo(40, -54);
    g.lineTo(40, 22);
    g.stroke();
    g.beginPath();
    g.moveTo(-18, -46);
    g.lineTo(44, -57);
    g.lineTo(44, -40);
    g.lineTo(-18, -29);
    g.fill();
    for (const [x, y] of [
      [-30, 38],
      [24, 26]
    ]) {
      g.beginPath();
      g.ellipse(x, y, 19, 14, -0.4, 0, 7);
      g.fill();
    }
  },
  toys: g => {
    g.beginPath();
    g.moveTo(-46, 10);
    g.quadraticCurveTo(-30, -14, 8, -10);
    g.lineTo(24, -46);
    g.lineTo(34, -52);
    g.lineTo(58, -26);
    g.lineTo(50, -16);
    g.lineTo(38, -20);
    g.lineTo(34, 14);
    g.lineTo(40, 36);
    g.lineTo(28, 38);
    g.lineTo(16, 18);
    g.lineTo(-26, 18);
    g.lineTo(-38, 38);
    g.lineTo(-50, 34);
    g.fill();
    g.lineWidth = 7;
    g.beginPath();
    g.arc(-2, -30, 82, 0.72, 2.42);
    g.stroke();
  },
  post: g => {
    g.lineWidth = 7;
    g.strokeRect(-54, -34, 108, 72);
    g.beginPath();
    g.moveTo(-54, -34);
    g.lineTo(0, 10);
    g.lineTo(54, -34);
    g.stroke();
    g.beginPath();
    g.arc(0, 12, 11, 0, 7);
    g.fill();
  },
  flowers: g => {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      g.beginPath();
      g.ellipse(Math.sin(a) * 23, -14 - Math.cos(a) * 23, 14, 17, a, 0, 7);
      g.fill();
    }
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, 6);
    g.lineTo(0, 54);
    g.moveTo(0, 44);
    g.quadraticCurveTo(28, 40, 36, 20);
    g.stroke();
  },
  cocoa: g => {
    g.beginPath();
    g.moveTo(-40, -14);
    g.lineTo(26, -14);
    g.quadraticCurveTo(26, 44, -7, 46);
    g.quadraticCurveTo(-40, 44, -40, -14);
    g.fill();
    g.lineWidth = 8;
    g.beginPath();
    g.arc(34, 8, 17, -1.4, 1.5);
    g.stroke();
    g.lineWidth = 5;
    for (const x of [-26, -7, 12]) {
      g.beginPath();
      g.moveTo(x, -22);
      g.bezierCurveTo(x - 12, -34, x + 12, -42, x, -56);
      g.stroke();
    }
  }
};
const GROUND = { tea: '#1f4032', flowers: '#1f4032', post: '#22344f', books: '#22344f' };
for (const [type, draw] of Object.entries(EMBLEMS))
  face('shop-' + type, 184, 184, (g, w, h) => {
    planks(g, w, h, GROUND[type] || '#5b1d1f', '#0c0504', 3);
    g.strokeStyle = '#d9a441';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 8, 0, 7);
    g.stroke();
    g.translate(w / 2, h / 2);
    g.strokeStyle = g.fillStyle = '#f2cf86';
    g.lineCap = g.lineJoin = 'round';
    draw(g);
  });

/* ---- the advent notice board: papers pinned one over another ---- */
face('notices', 700, 420, (g, w, h) => {
  planks(g, w, h, '#6d4c30', '#22140b', 5);
  const paper = (x, y, pw, ph, a, c, fn) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = 'rgba(15,8,4,.4)';
    g.fillRect(-pw / 2 + 4, -ph / 2 + 5, pw, ph);
    g.fillStyle = c;
    g.fillRect(-pw / 2, -ph / 2, pw, ph);
    g.textAlign = 'center';
    fn(pw);
    g.fillStyle = '#a02026';
    g.beginPath();
    g.arc(0, -ph / 2 + 9, 5, 0, 7);
    g.fill();
    g.restore();
  };
  const text = (c, font, s, y) => {
    g.fillStyle = c;
    g.font = font;
    g.fillText(s, 0, y);
  };
  const lines = (pw, y0, n) => {
    g.fillStyle = 'rgba(60,45,40,.62)';
    for (let i = 0; i < n; i++)
      g.fillRect(-pw / 2 + 14, y0 + i * 13, (pw - 28) * (i === n - 1 ? 0.55 : 0.8 + 0.1 * ((i * 7) % 3)), 3);
  };
  paper(140, 122, 196, 184, -0.03, '#f4ead2', pw => {
    text('#7a1c22', `bold 34px ${ZH}`, '圣诞集市', -38);
    text('#7a1c22', 'italic 20px Georgia,serif', 'Christmas market', -10);
    lines(pw, 12, 4);
    star(g, 0, 74, 12, '#b98a34');
  });
  paper(356, 104, 170, 148, 0.04, '#e9efe6', pw => {
    text('#23513c', `bold 28px ${ZH}`, '平安夜 钟声', -28);
    text('#23513c', 'italic 17px Georgia,serif', 'Bells at midnight', -4);
    lines(pw, 16, 3);
  });
  paper(560, 128, 190, 200, 0.02, '#f6e3c4', () => {
    g.strokeStyle = '#8d3a2a';
    g.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const x = -84 + (i % 6) * 28,
        y = -66 + Math.floor(i / 6) * 38;
      g.strokeRect(x, y, 24, 32);
      g.fillStyle = i < 23 ? ['#c9483a', '#39634b', '#d2a03e', '#46628c'][i % 4] : '#f6e3c4';
      g.fillRect(x + 3, y + 3, 18, 26);
      g.fillStyle = i < 23 ? '#fff3d8' : '#8d3a2a';
      g.font = 'bold 13px Georgia,serif';
      g.fillText(i + 1, x + 12, y + 21);
    }
    text('#8d3a2a', 'italic 17px Georgia,serif', 'Advent', -74);
  });
  paper(120, 318, 150, 124, 0.05, '#f7f1e2', () => {
    text('#2b2b33', `22px ${ZH}`, '捡到一只手套', -20);
    text('#2b2b33', 'italic 15px Georgia,serif', 'Found: one red mitten', 2);
    g.fillStyle = '#b3262c';
    g.beginPath();
    g.ellipse(0, 32, 13, 19, 0.2, 0, 7);
    g.ellipse(15, 34, 6, 10, -0.5, 0, 7);
    g.fill();
  });
  paper(300, 296, 164, 168, -0.05, '#efe3cb', pw => {
    text('#2d4668', `bold 26px ${ZH}`, '溜冰池开放', -44);
    text('#2d4668', 'italic 16px Georgia,serif', 'The pond is safe', -22);
    lines(pw, -6, 5);
  });
  paper(468, 330, 128, 116, 0.07, '#f3e7e1', pw => lines(pw, -30, 6));
  paper(606, 326, 122, 130, -0.04, '#f5ecd4', () => {
    g.fillStyle = '#2f6b45';
    for (const [y, s] of [
      [-34, 20],
      [-12, 30],
      [14, 40]
    ]) {
      g.beginPath();
      g.moveTo(0, y - 22);
      g.lineTo(s, y + 14);
      g.lineTo(-s, y + 14);
      g.fill();
    }
    g.fillStyle = '#5a3b28';
    g.fillRect(-5, 28, 10, 12);
    star(g, 0, -56, 9, '#d29a3a');
  });
});

/* ---- an iced gingerbread heart ---- */
face('heart', 184, 184, (g, w, h) => {
  g.fillStyle = '#5f3216';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = g.fillStyle = '#fff4e0';
  g.lineWidth = 7;
  g.setLineDash([3, 10]);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(92, 156);
  g.bezierCurveTo(-34, 74, 44, -20, 92, 48);
  g.bezierCurveTo(140, -20, 218, 74, 92, 156);
  g.stroke();
  g.setLineDash([]);
  g.textAlign = 'center';
  g.font = `bold 46px ${ZH}`;
  g.fillText('平安', 92, 100);
});

/* ---- a coir doormat ---- */
face('doormat', 220, 132, (g, w, h) => {
  g.fillStyle = '#7c5a34';
  g.fillRect(0, 0, w, h);
  let s = 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    g.strokeStyle = ['#8f6c40', '#5f4326', '#a5824f'][i % 3];
    g.globalAlpha = 0.5;
    g.beginPath();
    const x = r() * w,
      y = r() * h;
    g.moveTo(x, y);
    g.lineTo(x + r() * 5 - 2.5, y + r() * 5 - 2.5);
    g.stroke();
  }
  g.globalAlpha = 0.8;
  g.strokeStyle = '#4a1518';
  g.lineWidth = 5;
  g.strokeRect(9, 9, w - 18, h - 18);
  star(g, w / 2, h / 2, 26, '#4a1518');
  for (const q of [-1, 1]) sprig(g, w / 2 + q * 34, h / 2, 0.8, q);
});
