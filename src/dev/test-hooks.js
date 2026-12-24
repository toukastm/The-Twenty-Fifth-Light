/* Laboratory hooks. Inert unless the page sets window.__TEST before loading (tools/lab and the end-to-end tests do).
   window.__T answers for every name any module exports, always with its current value, so a test can read or call what
   the game itself uses without the game having to know about tests. */
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { graphicsMode, renderer } from '../engine/renderer.js';
import { Vec } from '../engine/lighting.js';
import { player } from '../player/input.js';
import { step } from '../engine/loop.js';
import { SC, shot } from '../story/camera.js';
import { STORY } from '../story/clock.js';
import { late } from '../core/late.js';

if (window.__TEST) {
  const modules = import.meta.glob(['../**/*.js', '!../main.js', '!../town.js', '!../dev/**', '!../engine/ready.js'], {
    eager: true
  });
  const spaces = Object.values(modules);

  const lab = {
    live,
    late,
    /* run the game clock without drawing */
    advance(seconds, dt = 0.04) {
      for (; seconds > 0.0001; seconds -= dt) step(Math.min(seconds, dt));
    },
    /* draw one frame through the real pipeline from any point: culling, detail levels and shadows all follow the lens.
       `at` is where the player waits (default: under the camera, on the ground) and is hidden unless show is set */
    view(p, l, { at, show = false, quality = 2, settle = 3 } = {}) {
      graphicsMode(quality, false);
      const spot = at || [p[0], p[2]];
      if (!STORY.lock) {
        player.x = spot[0];
        player.z = spot[1];
      }
      shot(new Vec(...p), new Vec(...l), 0, { sway: 0 });
      for (let i = 0; i < settle; i++) step(0.05);
      player.root.visible = show;
      renderer.shadowMap.needsUpdate = true;
      renderer.info.reset();
      late.storyRender();
      const { calls, triangles, points } = renderer.info.render;
      SC.on = false;
      return { calls, triangles, points, programs: renderer.info.programs.length };
    }
  };

  window.__T = new Proxy(lab, {
    get(own, name) {
      if (name in own) return own[name];
      for (const space of spaces) if (name in space) return space[name];
      return live[name];
    },
    has: (own, name) => name in own || spaces.some(space => name in space) || name in live
  });
}
