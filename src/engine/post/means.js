import { IS_SMALL } from '../../core/kit.js';

/* ---------- what this machine can draw into ----------
   Asked on a throw-away context, because the answer decides how the real one is made: a canvas that only receives the
   finished picture needs no multisampling of its own, and saves the memory and the resolve of four copies of itself. */
export const SOFTWARE =
  /SwiftShader|llvmpipe|softpipe|software rasterizer|software renderer|Microsoft Basic Render Driver|\bWARP\b|lavapipe/i;

export const MEANS = (() => {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }),
    none = { hdr: false, samples: 0, software: false };
  if (!gl) return none;
  const ext = gl.getExtension('WEBGL_debug_renderer_info'),
    name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''),
    software = SOFTWARE.test(name),
    /* software renderers can do it, but each full-screen pass costs them more than the street they are drawing. The
       laboratory draws in software and wants to see the real thing */
    hdr = !!gl.getExtension('EXT_color_buffer_float') && (window.__TEST === 'lab' || !software),
    samples = hdr && !IS_SMALL ? gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) : null;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { ...none, software, ...(hdr && { hdr, samples: samples?.length ? samples[0] : 0 }) };
})();
