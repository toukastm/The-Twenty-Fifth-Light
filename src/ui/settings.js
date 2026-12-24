import { provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { canvas, gpuPanel, graphicsMode, perf } from '../engine/renderer.js';
import { toggleMute } from '../audio/music.js';
import { STORY } from '../story/clock.js';
import { DEVICE, glyph, onDevice } from './device.js';
import { toggleHelp } from './hud.js';
import { PREFS, calm, setPref } from './prefs.js';

/* ---------- Help: settings, the controls of whatever is in your hands, and the graphics report ---------- */
const mark = (b, on) => {
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', on);
};
function qualityUI() {
  for (const b of document.querySelectorAll('#qSet [data-q]')) mark(b, +b.dataset.q === perf.mode);
}
for (const b of document.querySelectorAll('#qSet [data-q]')) b.onclick = () => graphicsMode(+b.dataset.q);

const now = { sub: () => PREFS.sub, calm: () => +calm() },
  value = { sub: v => v, calm: v => !!v };
function prefsUI() {
  for (const g of document.querySelectorAll('#qSet [data-set]'))
    for (const b of g.children) mark(b, +b.dataset.v === now[g.dataset.set]());
}
for (const g of document.querySelectorAll('#qSet [data-set]'))
  for (const b of g.children)
    b.onclick = () => {
      setPref(g.dataset.set, value[g.dataset.set](+b.dataset.v));
      prefsUI();
    };

function soundUI() {
  const b = $('#hMute'),
    f = $('#fMute');
  mark(b, live.muted);
  b.innerHTML = (live.muted ? '已静音' : '声音开着') + '<small>' + (live.muted ? 'Muted' : 'Sound on') + '</small>';
  f.classList.toggle('off', live.muted);
  f.setAttribute('aria-pressed', live.muted);
}
$('#hMute').onclick = () => toggleMute();

const KEYS = {
  keys: [
    [
      '<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>',
      '走路，方向键也行；按住 Shift 跑',
      'Walk, or use the arrows. Hold Shift to run'
    ],
    [
      '拖动鼠标',
      '看四周；滚轮拉近拉远，<kbd>R</kbd> 抬头，<kbd>F</kbd> 低头',
      'Drag to look around. Wheel to zoom, R looks up, F down'
    ],
    ['<kbd>E</kbd>', '说话，看看，碰一碰', 'Talk, look, touch'],
    ['<kbd>Space</kbd>', '跳', 'Jump'],
    ['<kbd>Q</kbd>', '挥手', 'Wave'],
    [
      '<kbd>B</kbd> <kbd>N</kbd>',
      '在门口：让人领着进门上楼，下楼出门',
      'At a doorway: be shown in and up, or down and out'
    ],
    ['<kbd>V</kbd> <kbd>1</kbd>', '第一人称；魔法棒', 'First person; the magic wand'],
    ['<kbd>J</kbd> <kbd>G</kbd> <kbd>H</kbd>', '手账，地标，这一页', 'Journal, places, this page'],
    ['<kbd>M</kbd> <kbd>P</kbd>', '静音，画质', 'Mute, picture quality'],
    ['<kbd>Esc</kbd>', '关掉眼前这一页；什么都没开的时候，歇一会儿', 'Close what is open, or pause']
  ],
  touch: [
    ['左边拖动', '走路，推到底是跑', 'Drag on the left to walk, all the way to run'],
    ['右边拖动', '看四周；双指拉近拉远', 'Drag on the right to look around. Pinch to zoom'],
    ['说话', '亮起来的时候，按它', 'Press Talk when it lights up'],
    ['挥手 · 跳', '附近的人会回应你', 'Wave and jump. People nearby will answer']
  ],
  pad: [
    ['左摇杆', '走路，推到底是跑', 'Left stick: walk, all the way to run'],
    ['右摇杆', '看四周', 'Right stick: look around'],
    ['@act', '说话，看看，碰一碰；旁边没有人的时候是跳', 'Talk, look, touch. With nobody near, jump'],
    ['@back', '关掉眼前这一页', 'Close what is open'],
    ['@wave', '挥手', 'Wave'],
    ['@book', '手账；飞行时请小光帮忙', 'Journal. In flight, ask Glim to help'],
    ['LB · RB', '魔法棒；第一人称', 'The magic wand; first person'],
    ['十字键 ↑ ↓', '在门口：上楼，下楼', 'At a doorway: up the stairs, or down'],
    ['@places', '地标', 'Places'],
    ['@menu', '歇一会儿', 'Pause']
  ]
};
const TOWN = [
  ['进屋', '走进亮着灯的房子，屋顶会打开', 'Walk through a front door and the roof opens up'],
  ['地图', '点一下看全镇', 'Tap the map to see the whole town'],
  ['礼物', '故事讲完以后，走到大树下打开它们', 'Open the gifts under the tree once the story is told']
];
function helpUI() {
  const title = { keys: ['键盘和鼠标', 'Keyboard and mouse'], touch: ['手指', 'Touch'], pad: ['手柄', 'Controller'] }[
      DEVICE.kind
    ],
    rows = [...KEYS[DEVICE.kind], ...(STORY.on && !STORY.free ? TOWN.slice(0, 2) : TOWN)];
  $('#helpKeysT').innerHTML = title[0] + '<small>' + title[1] + '</small>';
  $('#helpKeys').innerHTML = rows
    .map(
      ([k, zh, en]) =>
        '<dt>' + (k[0] === '@' ? glyph(k.slice(1)) : k) + '</dt><dd>' + zh + '<small>' + en + '</small></dd>'
    )
    .join('');
  prefsUI();
}
onDevice(() => $('#help').hidden || helpUI());

/* the graphics report stays inside this page, unless there is really no graphics card behind the picture */
if (gpuPanel.kind === 'soft') $('#softNote').hidden = false;
const report = () => {
  toggleHelp(true);
  if ($('#gpuCard').hidden) $('#gpuBadge').click();
  $('#gpuCard').scrollIntoView({ block: 'end' });
};
$('#softNote').onclick = report;
canvas.addEventListener('webglcontextlost', report);
addEventListener('keydown', e => {
  if (e.code === 'KeyI' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !$('#gpuCard').hidden)
    toggleHelp(true);
});

qualityUI();
soundUI();

/* reached from modules that load before this one */
provide({
  qualityUI,
  soundUI,
  helpUI
});
