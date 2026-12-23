import * as THREE from 'three';
import { late } from '../core/late.js';
import { live } from '../core/live.js';
import { $, IS_SMALL, IS_TOUCH, lerp } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { FOG_COL } from '../world/map.js';
import './post/film.js'; // before any material is compiled

export const canvas = $('#c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_SMALL, powerPreference: 'high-performance' });
// All drawing-buffer changes are committed once, at the start of a frame.
// The browser can never present a cleared buffer between resize and draw.

// Read only the WebGL context that Three.js already created for this town.
export const gpuPanel = (() => {
  const chip = $('#gpuBadge'),
    panel = $('#gpuCard'),
    label = $('#gpuName'),
    raw = $('#gpuRaw'),
    what = $('#gpuWhat'),
    note = $('#gpuHow'),
    values = $('#gpuStats');
  const ctx = renderer.getContext();
  let active = false,
    hadLoss = 0;
  function identify(text) {
    const sw =
      /SwiftShader|llvmpipe|softpipe|software rasterizer|software renderer|Microsoft Basic Render Driver|\bWARP\b|lavapipe/i.test(
        text
      );
    const match = text.match(/\b(?:GeForce\s+)?(?:RTX|GTX)\s*[\d]{3,4}(?:\s*Ti)?(?:\s+SUPER)?(?:\s+Laptop(?: GPU)?)?/i);
    if (sw)
      return [
        'soft',
        '软件渲染',
        '当前检测到软件渲染',
        '请检查浏览器的图形加速开关。调整后彻底退出浏览器，再重新打开贺卡。'
      ];
    if (match)
      return [
        'rtx',
        match[0].replace(/^GeForce\s+|\s+Laptop(?: GPU)?$/gi, ''),
        '正在使用 ' + match[0],
        '若画面仍然卡顿，可在同一位置按 P 切换画质，对比帧率和分辨率。这里的帧率包含游戏逻辑和浏览器调度耗时。'
      ];
    if (
      /Radeon(?:\(TM\))?\s*(?:Radeon\s*)?(610M|660M|680M|740M|760M|780M|8050S|8060S|890M|880M)\b|Intel.*(?:Iris|UHD|HD Graphics)/i.test(
        text
      )
    )
      return [
        'other',
        '集成显卡',
        '检测到集成显卡',
        '若要使用独显，在 Windows 图形设置中将当前浏览器设为高性能，然后彻底退出浏览器并重开。'
      ];
    if (/NVIDIA|GeForce|Quadro|Radeon|AMD\b|Intel|Adreno|Mali|Apple (?:M\d|A\d)/i.test(text))
      return [
        'other',
        text.match(/NVIDIA|GeForce|Quadro|Radeon|AMD\b|Intel|Adreno|Mali|Apple/i)[0],
        '浏览器报告了图形设备',
        '请核对上方完整名称。品牌或通用名称不足以确定具体显卡型号。'
      ];
    return [
      'unknown',
      '型号未公开',
      '暂时无法核实显卡型号',
      '浏览器可能隐藏了设备名称。这种情况不能据此认定是软件渲染。可在 Windows 任务管理器中核对浏览器进程的 GPU 引擎。'
    ];
  }
  function inspect() {
    let name = '';
    try {
      const ext = ctx.getExtension('WEBGL_debug_renderer_info');
      if (ext) name = String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (!name) name = String(ctx.getParameter(ctx.RENDERER) || '');
    } catch (_) {}
    let data = identify(name);
    if (ctx.isContextLost()) {
      data = ['soft', '连接中断', 'WebGL 上下文已中断', '若无法自动恢复，请重新打开贺卡。'];
      name = '';
    }
    chip.dataset.chip = data[0];
    label.textContent = data[1];
    what.textContent = data[2];
    note.textContent = data[3];
    raw.textContent = name || '浏览器未提供可用的渲染器名称';
    chip.setAttribute('aria-label', data[2] + '，按 I 查看详情');
    chip.hidden = false;
  }
  function report(fps) {
    if (panel.hidden) return;
    values.textContent =
      (active ? (fps > 0 ? fps + ' FPS' : '正在采样') : '进入小镇后显示帧率') +
      '　·　' +
      canvas.width +
      ' × ' +
      canvas.height +
      (hadLoss ? '　·　图形上下文曾中断 ' + hadLoss + ' 次' : '');
  }
  function toggle(show) {
    panel.hidden = !show;
    chip.setAttribute('aria-expanded', String(show));
    if (show) {
      inspect();
      report(active ? perf.fps : 0);
    }
  }
  chip.onclick = () => toggle(true);
  $('#gpuClose').onclick = () => toggle(false);
  addEventListener('keydown', e => {
    if (!e.repeat && e.code === 'KeyI' && !e.ctrlKey && !e.altKey && !e.metaKey) toggle(panel.hidden);
    if (e.code === 'Escape') toggle(false);
  });
  canvas.addEventListener('webglcontextlost', () => {
    hadLoss++;
    toggle(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    inspect();
    report(0);
  });
  inspect();
  return {
    report,
    get kind() {
      return chip.dataset.chip;
    },
    get label() {
      return label.textContent;
    },
    play() {
      active = true;
      chip.classList.add('playing');
      toggle(false);
    }
  };
})();

const perfMode = ['自动', '流畅', '原画'],
  meter = $('#fps'),
  meterValue = $('#frVal'),
  meterLabel = $('#frMode');
export let savedQ = 0;
try {
  const k = localStorage.getItem('christmastown.graphics.2');
  if (k === '1' || k === '2') savedQ = +k;
} catch (e) {}
export const perf = {
  mode: savedQ,
  warm: 12,
  fps: 0,
  level: 0,
  width: 0,
  height: 0,
  samples: 0,
  total: 0,
  lag: 0,
  fast: 0,
  swaps: 0,
  cool: 0,
  tier: savedQ === 1 ? 2 : 0
};
const ratioSteps = [1, 0.88, 0.77, 0.67, 0.59];
function targetRatio() {
  const dpr = Math.min(devicePixelRatio || 1, IS_SMALL ? 1.6 : 2);
  const area = Math.max(1, innerWidth * innerHeight),
    mobile = IS_SMALL || IS_TOUCH;
  const cap =
    perf.mode === 1
      ? mobile
        ? 560000
        : 1036800
      : perf.mode === 2
        ? mobile
          ? 1400000
          : 3686400
        : mobile
          ? 980000
          : 1690000;
  return Math.min(dpr, Math.sqrt(cap / area)) * ratioSteps[perf.level];
}
/* first visit on this computer: begin at a level the graphics device can carry (the FPS check then fine-tunes it) */
let savedAny = false;
try {
  savedAny = localStorage.getItem('christmastown.graphics.2') !== null;
} catch (e) {}
export function startLevel() {
  if (savedAny || perf.mode !== 0) return;
  const k = gpuPanel.kind,
    lb = gpuPanel.label;
  if (k === 'soft') graphicsMode(1, false);
  else if (lb === '集成显卡' || (IS_SMALL && k !== 'rtx')) {
    perf.level = 1;
    perf.tier = 1;
    applyBudget();
    screenDirty = true;
  }
}
export let PR = targetRatio(),
  screenDirty = true;
function resize() {
  screenDirty = true;
}
export function commitSize() {
  if (!screenDirty) return;
  const w = innerWidth,
    h = innerHeight;
  if (w < 1 || h < 1) return;
  const next = targetRatio();
  screenDirty = false;
  if (perf.width === w && perf.height === h && Math.abs(PR - next) < 0.0001) return;
  perf.width = w;
  perf.height = h;
  perf.swaps++;
  PR = next;
  renderer.setDrawingBufferSize(w, h, PR);
  camera.aspect = w / h;
  if (live.fovK >= -1) applyProj(Math.max(0, live.fovK));
  else camera.updateProjectionMatrix();
}
export function sampleFrame(t) {
  if (!live.started || document.hidden || t <= 0) return;
  perf.total += t;
  perf.samples++;
  if (perf.total < 0.92) return;
  const avg = perf.total / perf.samples;
  perf.fps = Math.round(1 / avg);
  meterValue.textContent = String(perf.fps);
  gpuPanel.report(perf.fps);
  meter.title = '画质切换 (P) · ' + canvas.width + ' × ' + canvas.height + ' · ' + perf.fps + ' FPS';
  perf.samples = 0;
  perf.total = 0;
  if (perf.cool > 0) {
    perf.cool--;
    return;
  }
  if (!late.navMenu.hidden || !$('#help').hidden) return;
  const m2 = perf.mode === 2,
    warm = perf.warm > 0;
  if (warm) perf.warm--;
  const slow = avg > (perf.mode === 1 ? 0.022 : m2 ? 0.024 : 0.025);
  perf.lag = slow ? perf.lag + 1 : 0;
  perf.fast = avg < 0.0178 ? perf.fast + 1 : 0;
  const top = perf.mode === 1 ? 3 : m2 ? 2 : 4;
  if (perf.lag >= (warm ? 1 : 2) && perf.level < top) {
    /* the first seconds on a new computer: a very slow start drops two steps at once */
    perf.level = Math.min(top, perf.level + (warm && avg > 0.04 ? 2 : 1));
    perf.lag = perf.fast = 0;
    perf.cool = warm ? 0 : 1;
    screenDirty = true;
  } else if (perf.fast >= 9 && perf.level > 0 && !late.TOUR.lock) {
    perf.level--;
    perf.fast = 0;
    perf.cool = 4;
    screenDirty = true;
  }
  perf.tier = perf.mode === 1 ? 2 : m2 ? 0 : perf.level > 1 ? 2 : perf.level;
  applyBudget();
}
function applyBudget() {
  live.lowQ = perf.tier > 0;
  TCFG.cull.npc = perf.tier === 2 ? 53 : live.lowQ ? 67 : 88;
  TCFG.cull.animal = perf.tier === 2 ? 37 : live.lowQ ? 46 : 58;
  TCFG.cull.house = perf.mode === 2 ? 112 : perf.tier === 2 ? 94 : 112;
}
export function graphicsMode(n, feedback = true) {
  perf.mode = n;
  perf.level = 0;
  perf.cool = 1;
  perf.warm = 6;
  perf.lag = perf.fast = perf.samples = perf.total = 0;
  perf.tier = n === 1 ? 2 : 0;
  applyBudget();
  screenDirty = true;
  meterLabel.textContent = perfMode[n];
  if (typeof late.qualityUI === 'function') late.qualityUI();
  meter.dataset.mode = n;
  meter.setAttribute('aria-label', '画质切换，当前' + perfMode[n] + '，快捷键 P');
  if (feedback) {
    try {
      localStorage.setItem('christmastown.graphics.2', String(n));
    } catch (e) {}
    renderer.shadowMap.needsUpdate = true;
    late.toast(
      '<span class="zh">' +
        ['自动调节画质', '优先保持流畅', '原画 · 最高清晰度'][n] +
        '</span><span class="en">' +
        ['Adaptive quality', 'Performance', 'Full detail'][n] +
        ' · P</span>',
      1600
    );
  }
}
meter.addEventListener('click', () => graphicsMode((perf.mode + 1) % 3));
addEventListener('keydown', e => {
  if (live.started && e.code === 'KeyP' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey)
    graphicsMode((perf.mode + 1) % 3);
});

renderer.setClearColor(FOG_COL);
/* moon shadows: the shadow map is redrawn only when the player moves to a new grid cell or a roof opens (see updateShadowCam) */
if (TCFG.shadows) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
}
export const camera = new THREE.PerspectiveCamera(IS_SMALL ? 62 : 55, innerWidth / innerHeight, 0.5, TCFG.camFar);
live.fovK = -1;
export function applyProj(k) {
  const w = innerWidth,
    h = innerHeight,
    base = w < h ? 68 : IS_SMALL ? 62 : 55,
    fp = w < h ? 80 : 72;
  camera.fov = lerp(base, fp, k);
  camera.near = k > 0.5 ? 0.06 : 0.135;
  camera.far = TCFG.camFar;
  camera.updateProjectionMatrix();
  live.fovK = k;
  const s = (h * PR) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  GLOW_MAT.uniforms.uScale.value = s;
  if (late.SOFT_MAT) late.SOFT_MAT.uniforms.uScale.value = s;
}

addEventListener('resize', resize);
