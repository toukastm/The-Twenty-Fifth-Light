/* A player made of code. Runs inside the page, beside the game, and plays it the way a person does: it presses keys,
   drags the mouse to look round, clicks the buttons that are on the screen, and decides from what the game shows
   (the goal, the prompt, the dialogue box, the alert, the bells that swing).

   Time belongs to the bot. Every tick moves one clock that the game loop, timers, frames and performance.now all follow, and
   Math.random is seeded, so a run takes seconds instead of half an hour and goes the same way every time.

   It is driven from Node by BOT.start(chapter, options) and BOT.next(), which plays on to the next beat. */
(() => {
  const T = window.__T,
    $ = s => document.querySelector(s),
    seen = el => !!el && !el.hidden && el.getClientRects().length > 0;
  const { STORY, TALK, P, player, CAM, clock, live, late } = T;

  /* ---------- time ---------- */
  let ms = performance.now(),
    timerId = 1e6,
    timers = [];
  const channel = new MessageChannel(),
    waiting = [];
  channel.port1.onmessage = () => waiting.shift()();
  const settle = () => new Promise(r => (waiting.push(r), channel.port2.postMessage(0))); // lets every promise run dry
  window.setTimeout = (f, d = 0, ...a) => (timers.push({ id: ++timerId, at: ms + d, f: () => f(...a) }), timerId);
  window.clearTimeout = id => (timers = timers.filter(q => q.id !== id));
  window.requestAnimationFrame = f => window.setTimeout(() => f(ms), 16); // the laboratory has parked the real ones
  Object.defineProperty(performance, 'now', { value: () => ms, configurable: true });
  let seed = 1;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  let opt = {},
    time = 0; // seconds of play since the chapter began
  const log = [];
  const goalText = () => (seen($('#goal')) ? $('#goal b').textContent : '');
  const promptText = () => (seen($('#gh')) ? $('#gh').textContent : '');
  const where = () => ({ t: +time.toFixed(1), x: +player.x.toFixed(1), z: +player.z.toFixed(1), goal: goalText() });
  const note = (kind, text) => log.push({ kind, text, ...where() });
  class Failed extends Error {}
  const fail = why => {
    throw new Failed(why);
  };

  /* what counts as getting somewhere */
  const signature = () =>
    [
      Object.keys(STORY.done).length,
      STORY.phase,
      STORY.stars.length,
      STORY.bless.length,
      STORY.goal?.zh,
      TALK.full,
      TALK.open,
      TALK.n >> 3,
      $('#cap').textContent,
      $('#gain').textContent,
      T.RINGL.s.join(''),
      T.FAWN.st + T.FAWN.stage,
      !!STORY.lock,
      live.started,
      T.WORLD.running && Math.round(T.WORLD.sx / 8),
      T.WORLD.lit,
      $('#holdUI i')?.style.transform,
      $('#wind').style.getPropertyValue('--w'),
      seen($('#letter2')),
      seen($('#guest'))
    ].join('|');
  let mark = '',
    markAt = 0;
  const progress = () => ((markAt = time), (mark = signature()));

  let odd = 0;
  function check(dt) {
    for (const v of [player.x, player.z, player.y, P.base, T.camera.position.x, T.camera.position.y])
      if (!Number.isFinite(v)) fail('a position is not a number');
    if (STORY.lock < 0) fail('the story gave back control it did not hold');
    // someone standing inside a wall for longer than the solver needs to push them out
    const inside =
      live.started && !STORY.lock && !late.ALT && !P.active && !P.region && T.blocked(player.x, player.z, 0.2);
    if ((odd = inside ? odd + dt : 0) > 1) fail('standing inside something solid');
    const s = signature();
    if (s !== mark) progress();
    else if (time - markAt > opt.patience) fail(`nothing has happened for ${opt.patience} s`);
  }
  async function tick(n = 1) {
    for (; n > 0; n--) {
      const dt = opt.dt;
      ms += dt * 1000;
      time += dt;
      const due = timers.filter(q => q.at <= ms).sort((a, b) => a.at - b.at);
      if (due.length) {
        timers = timers.filter(q => q.at > ms);
        for (const q of due) q.f();
      }
      if (!late.storyFrame(dt)) T.step(dt);
      await settle();
      check(dt);
      const w = watching.find(q => q.when());
      if (w) {
        watching.splice(watching.indexOf(w), 1);
        await beat(w.name);
      }
    }
  }
  /* a picture to take the moment something is on the screen, in the middle of a scene too */
  let watching = [];
  const watch = (name, when, after = 0) => {
    let since = -1;
    watching.push({
      name,
      when: () => (when() ? (since < 0 && (since = time), time - since >= after) : ((since = -1), false))
    });
  };
  const rest = s => tick(Math.max(1, Math.round(s / opt.dt)));

  /* ---------- hands ---------- */
  const held = new Set();
  const key = (type, code, repeat = false) =>
    (document.activeElement || document.body).dispatchEvent(
      new KeyboardEvent(type, { code, key: code.replace(/^Key|^Digit/, ''), repeat, bubbles: true, cancelable: true })
    );
  const down = code => held.has(code) || (held.add(code), key('keydown', code));
  const up = code => held.delete(code) && key('keyup', code);
  const press = async code => {
    key('keydown', code);
    await tick(2);
    key('keyup', code);
  };
  const letGo = () => [...held].forEach(up);
  const pointer = (el, type, x, y) =>
    el.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 7,
        pointerType: 'mouse',
        clientX: x,
        clientY: y,
        bubbles: true,
        cancelable: true
      })
    );
  function click(el) {
    if (typeof el === 'string') el = $(el);
    if (!seen(el)) fail('there is no button to click: ' + (el?.id || el?.textContent || 'missing'));
    if (el.disabled) fail('the button is disabled: ' + el.textContent);
    const b = el.getBoundingClientRect();
    pointer(el, 'pointerdown', b.x + b.width / 2, b.y + b.height / 2);
    pointer(el, 'pointerup', b.x + b.width / 2, b.y + b.height / 2);
    el.click();
  }
  /* look round by dragging, until W leads towards the heading */
  function look(heading) {
    const k = live.FP ? 0.0055 * 0.8 : 0.0055,
      turn = T.angWrap(CAM.yaw - (heading + Math.PI));
    if (Math.abs(turn) < 0.03) return;
    const c = $('#c'),
      x = innerWidth * 0.6,
      y = innerHeight * 0.5;
    pointer(c, 'pointerdown', x, y);
    pointer(c, 'pointermove', x + turn / k, y);
    pointer(c, 'pointerup', x + turn / k, y);
  }

  /* ---------- the parts of the story that ask for something ---------- */
  const mind = { read: 0, bells: [], hits: [], listening: false, answers: [], wrong: 0, wound: 0 };
  const plan = () => (mind.answers.length ? mind.answers.shift() : opt.answer);

  /* deals with whatever is on the screen and waiting for the player; false when nothing is */
  async function tend() {
    if (opt.fast && seen($('#ff')) && !STORY.fast && !seen($('#dPick'))) click('#ff');
    if (TALK.open && TALK.pick) {
      await rest(0.5);
      if (!TALK.pick) return true;
      const n = TALK.len,
        i = Math.min(n - 1, Math.max(0, plan()));
      note('choice', $('#dPick').children[i].querySelector('span').textContent);
      await press('Digit' + (i + 1));
      if (TALK.pick) fail('a choice did not take');
      return true;
    }
    if (TALK.open) {
      if (TALK.n >= TALK.full.length && (mind.read += opt.dt) > 0.4) {
        mind.read = 0;
        note('line', ($('#dWho').firstChild?.textContent || '') + '：' + TALK.full);
        if (!STORY.fast) await press('Space');
      } else await tick();
      return true;
    }
    if (seen($('#gain')) && $('#gain').classList.contains('on')) {
      await rest(1.6);
      if (seen($('#gain')) && STORY.mode) await press('Space');
      return true;
    }
    if (seen($('#bellpad'))) return bells();
    if (seen($('#wind'))) return (await rest(0.3), await press('Space'), true);
    if (seen($('#holdUI'))) {
      down('Space');
      while (seen($('#holdUI'))) await tick();
      up('Space');
      return true;
    }
    if (seen($('#wishpick'))) return pack();
    if (seen($('#envelope')) && STORY.mode) return (await rest(0.8), await press('Enter'), true);
    if (seen($('#letter2')) && STORY.reading) return letter();
    if (seen($('#guest')) && STORY.mode) return (await rest(0.7), await press('Enter'), true);
    if (seen($('#bag'))) return (await rest(1.5), click('#bag button'), true);
    return false;
  }

  async function bells() {
    const buttons = [...document.querySelectorAll('#bellpad button')],
      listen = $('#bellpad').classList.contains('listen');
    buttons.forEach((b, i) => {
      const hit = b.classList.contains('hit');
      if (hit && !mind.hits[i] && listen) mind.bells.push(i);
      mind.hits[i] = hit;
    });
    if (listen) mind.listening = true;
    else if (mind.listening && mind.bells.length) {
      mind.listening = false;
      const tune = mind.bells.splice(0);
      note('bells', tune.map(i => i + 1).join(' '));
      if (opt.wrongBells > 0) {
        opt.wrongBells--;
        await rest(0.4);
        await press('Digit' + (((tune[0] + 1) % 6) + 1));
        note('bells', 'a wrong one on purpose');
      } else
        for (const i of tune) {
          await rest(0.35);
          if (i % 2) await press('Digit' + (i + 1));
          else pointer(buttons[i], 'pointerdown', 0, 0);
        }
      mind.hits = [];
      return true;
    }
    await tick();
    return true;
  }

  async function pack() {
    const chips = [...document.querySelectorAll('#wishpick .chips button')],
      ok = $('#wishpick .ok');
    if (chips.filter(b => b.classList.contains('on')).length < 3 && !ok.disabled) fail('the sack closes half empty');
    for (const i of opt.wishes) {
      if (!chips[i].classList.contains('on')) click(chips[i]);
      await rest(0.4);
    }
    // a fourth wish does not fit
    click(chips.find(b => !b.classList.contains('on')));
    if (chips.filter(b => b.classList.contains('on')).length !== 3) fail('the sack took a fourth wish');
    if (opt.own) {
      const box = $('#wishpick input');
      box.focus();
      box.value = opt.own;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      await rest(0.6);
      box.blur();
    }
    note('packed', STORY.bless.join(' ') + (STORY.own ? ' + a line of their own' : ''));
    await beat('the sack');
    click(ok);
    await tick(2);
    if (seen($('#wishpick'))) fail('the sack does not close');
    return true;
  }

  async function letter() {
    const text = $('#letter2').textContent;
    for (const id of STORY.bless)
      if (!text.includes(T.WISHES.find(w => w.id === id).back[0])) fail('the letter forgets the wish “' + id + '”');
    if (STORY.own && !text.includes(STORY.own)) fail('the letter forgets the line the player wrote');
    if (/undefined|NaN|null|\[object/.test(text)) fail('the letter contains a hole');
    await rest(3);
    await beat('the letter');
    click('#letter2 button');
    await rest(1);
    return true;
  }

  /* ---------- feet ---------- */
  const dist = (x, z) => Math.hypot(player.x - x, player.z - z);
  const spotOf = q => (q.c ? { x: q.c.x, z: q.c.z } : q.n ? { x: q.n.c.x, z: q.n.c.z } : { x: q.x, z: q.z });
  /* walks to `to` (a place, a person or a function giving either) until `near(d)`; people move, so the way is looked up again */
  async function walk(to, { reach = 1, run = true, stop = () => false, way = null, what = 'the goal' } = {}) {
    const aim = () => spotOf(typeof to === 'function' ? to() : to);
    let path = [],
      planned = -1e9,
      best = 1e9,
      bestAt = time,
      snags = 0;
    for (;;) {
      if (STORY.lock || stop()) return (letGo(), true);
      const g = aim();
      if (dist(g.x, g.z) < reach) return (letGo(), true);
      if (time - planned > (way ? 1e9 : 2)) {
        planned = time;
        path = (way ? way() : T.townPath(player.x, player.z, g.x, g.z)).slice(1);
      }
      while (path.length > 1 && dist(path[0].x, path[0].z) < (P.active ? 0.3 : 0.9)) path.shift();
      const p = path[0] || g;
      let left = dist(p.x, p.z);
      for (let i = 1; i < path.length; i++) left += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
      if (left < best - 0.4) ((best = left), (bestAt = time), progress());
      else if (time - bestAt > 2.5) {
        if (++snags > 8)
          fail(`cannot reach ${what} at ${g.x.toFixed(1)}, ${g.z.toFixed(1)}; stopped ${left.toFixed(1)} m short`);
        note('snag', `held up on the way to ${what}`);
        letGo();
        down('KeyS');
        await rest(0.25);
        down(snags % 2 ? 'KeyA' : 'KeyD');
        await rest(0.35 + snags * 0.1);
        letGo();
        planned = -1e9;
        best = 1e9;
        bestAt = time;
        continue;
      }
      look(Math.atan2(p.x - player.x, p.z - player.z));
      down('KeyW');
      if (run && left > 3) down('ShiftLeft');
      else up('ShiftLeft');
      await tick(2);
    }
  }
  /* a person stands at the prompt and presses E */
  async function use(what) {
    letGo();
    await tick(2);
    if (!STORY.near) fail('no prompt at ' + what);
    const shown = promptText();
    if (!shown.includes(STORY.near.zh) || !shown.includes(STORY.near.en))
      fail(`the prompt at ${what} is not on the screen`);
    note('prompt', STORY.near.zh);
    await press('KeyE');
    await tick(2);
  }
  async function goAndUse(to, what, o = {}) {
    // story props with prompts of their own (the old sleigh) may lie on the way: only the right one counts
    const mine = () => STORY.near && (!o.spot || o.spot(STORY.near));
    await walk(to, { ...o, reach: o.reach || 0.9, stop: mine, what });
    if (STORY.lock) return;
    if (!mine()) fail('arrived, but nothing offers itself at ' + what);
    await use(what);
  }

  /* ---------- indoors: a small map of the room the feet can really walk, made with the house's own navigator ---------- */
  function roomPath(h, from, to) {
    const y = h.isDom ? P.base : h.asset.userData.floorLevels[0],
      s = 0.2,
      V = T.Vec,
      cell = p => Math.round((p.x - h.x) / s) + ',' + Math.round((p.z - h.z) / s),
      at = k => {
        const [i, j] = k.split(',').map(Number);
        return { x: h.x + i * s, z: h.z + j * s };
      };
    const start = cell(from),
      seenAt = new Map([[start, null]]),
      queue = [start];
    let end = null,
      nearest = 1e9;
    for (let q = 0; q < queue.length && q < 6000; q++) {
      const k = queue[q],
        a = at(k),
        d = Math.hypot(a.x - to.x, a.z - to.z);
      if (d < nearest) ((nearest = d), (end = k));
      if (d < 0.25) break;
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ]) {
        const b = { x: a.x + i * s, z: a.z + j * s },
          n = cell(b);
        if (seenAt.has(n)) continue;
        const p = new V(a.x, y, a.z);
        h.nav.move(p, i * s, j * s);
        if (Math.hypot(p.x - b.x, p.z - b.z) > 0.03 || Math.abs(p.y - y) > 0.3) continue;
        seenAt.set(n, k);
        queue.push(n);
      }
    }
    const out = [];
    for (let k = end; k; k = seenAt.get(k)) out.unshift(at(k));
    return out.length ? out : [from, to];
  }
  async function enter(h) {
    const e = h.asset.userData.entrances[0],
      door = T.hWorld(h, e.outside.x, 0, e.outside.z + 0.6),
      sill = T.hWorld(h, e.inside.x, 0, e.inside.z);
    await walk(door, { reach: 0.6, what: 'the door of ' + h.enName });
    await walk(sill, { reach: 0.35, run: false, way: () => [player, door, sill], what: 'the hall of ' + h.enName });
    if (P.house !== h) fail('walked through the door of ' + h.enName + ' and is still outside');
    note('indoors', h.zhName);
  }
  async function leave() {
    const h = P.house;
    if (!h) return;
    const e = h.asset.userData.entrances[0],
      sill = T.hWorld(h, e.inside.x, 0, e.inside.z),
      door = T.hWorld(h, e.outside.x, 0, e.outside.z + 1);
    await walk(sill, { reach: 0.35, run: false, way: () => roomPath(h, player, sill), what: 'the way out' });
    await walk(door, { reach: 0.5, run: false, way: () => [player, sill, door], what: 'the street' });
    if (P.house) fail('cannot leave ' + h.enName);
  }
  const inRoom = (to, o) =>
    walk(to, { run: false, way: () => roomPath(P.house, player, spotOf(typeof to === 'function' ? to() : to)), ...o });

  /* ---------- what to do next ---------- */
  const offer = async (n, tag) => {
    const h = n.house;
    if (h) {
      if (P.house !== h) (await leave(), await enter(h));
      await inRoom(() => n, { reach: 1.5, stop: () => T.nearest === n && dist(n.c.x, n.c.z) < 2.4, what: n.name[1] });
    } else {
      await leave();
      await walk(() => n, { reach: 1.5, stop: () => T.nearest === n && dist(n.c.x, n.c.z) < 2.6, what: n.name[1] });
    }
    letGo();
    if (T.nearest !== n) fail('stands beside ' + n.name[1] + ', who does not notice');
    mind.answers.push(tag);
    await press('KeyE');
    await tick(3);
    if (!STORY.lock) fail(n.name[1] + ' is not offered a letter');
  };
  async function letters() {
    const left = T.lettersLeft(),
      ids = left.map(l => l.id);
    if (opt.wrongLetters > 0) {
      // the wrong person first, and a plain hello
      opt.wrongLetters--;
      const to = T.NPCS.filter(
        n => !n.house && n.role === 'walk' && !n.staged && !n.away && !Object.values(T.CAST).includes(n)
      ).sort((a, b) => dist(a.c.x, a.c.z) - dist(b.c.x, b.c.z))[0];
      return offer(to, opt.wrongLetters % 2 ? left.length : 0);
    }
    const id = opt.letters.find(q => ids.includes(q)) || ids[0];
    await offer(T.CAST[id], ids.indexOf(id));
  }
  async function creep() {
    const F = T.FAWN,
      el = $('#alert');
    if (dist(F.x, F.z) > 15 || F.st === 'run') {
      await walk(F, { reach: 13, stop: () => seen(el) && F.st !== 'run', what: 'the fawn' });
      return void (await tick());
    }
    if (opt.scare > 0 && el.dataset.s === 'stop') {
      opt.scare--;
      note('fawn', 'moves too early on purpose');
      look(Math.atan2(F.x - player.x, F.z - player.z));
      down('KeyW');
      for (let i = 0; i < 60 && F.st !== 'run'; i++) await tick();
      letGo();
      if (F.st !== 'run') fail('the fawn let itself be rushed');
      return;
    }
    // round what stands in the way, as anybody would; the third hiding place is behind a hedge
    const free = () => seen(el) && el.dataset.s === 'go';
    if (free()) await walk(F, { reach: 0.6, run: false, stop: () => !free(), what: 'the fawn' });
    letGo();
    await tick();
  }
  const flip = (s, i) => s.map((v, j) => (j === i || j === (i + 1) % 5 || j === (i + 4) % 5 ? v ^ 1 : v));
  async function lanterns() {
    const s = T.RINGL.s;
    let first = null;
    for (let m = 1, least = 9; m < 32; m++) {
      const set = [0, 1, 2, 3, 4].filter(i => (m >> i) & 1);
      if (set.length < least && set.reduce(flip, s).every(Boolean)) ((least = set.length), (first = set));
    }
    if (!first) fail('the lanterns cannot all be lit from here');
    // with `fumble` the bot is someone who has not understood the rule yet, long enough for Glim to help
    const i = opt.fumble-- > 0 ? 0 : first[0],
      l = T.RINGL.list[i];
    await goAndUse(l, 'lantern ' + (i + 1), { spot: q => q === l.sp, reach: 1 });
    while (T.RINGL.busy) await tick();
    note('lanterns', T.RINGL.s.map(v => (v ? '●' : '○')).join(''));
    await rest(0.4);
  }
  async function fly() {
    const W = T.WORLD,
      ask = $('#askGlim');
    if (seen(ask)) {
      await rest(1);
      if (seen(ask)) click(`#askGlim [data-h="${opt.glim ? 1 : 0}"]`);
      note('flight', opt.glim ? 'lets Glim help' : 'would rather do it alone');
      return;
    }
    if (opt.fast || opt.glim) return tick();
    const speed = 16,
      dark = W.houses
        .filter(h => !h.lit && h.x > player.x + speed * 1.6 && h.x < player.x + 120)
        .sort(
          (a, b) => a.x - player.x + Math.abs(a.z - player.z) * 2 - (b.x - player.x + Math.abs(b.z - player.z) * 2)
        )[0],
      to = W.guide || dark;
    const dz = to ? to.z - player.z : -player.z;
    dz > 5 ? down('KeyD') : up('KeyD');
    dz < -5 ? down('KeyA') : up('KeyA');
    await tick(3);
    const h = W.running && !W.V.busy && seen($('#aim')) && W.aim();
    if (h && (!W.guide || h === W.guide) && time - (mind.threw || 0) > 1.1 && Math.abs(h.z - player.z) < 30) {
      mind.threw = time;
      await press('Space');
    }
  }

  /* one thing at a time, chosen from what the screen says; the story decides the rest */
  async function act() {
    if (T.WORLD.running) return fly();
    if (!live.started || STORY.lock || STORY.reading || late.ALT || T.TOUR.lock) return tick();
    const d = STORY.done,
      C = T.CAST;
    if (P.house && STORY.phase !== 'clock' && !(d.letters && !d.hear)) return leave();
    if (STORY.phase === 'open' && !STORY.free) {
      // three wishes in any order; the lanterns stay open once they are, whatever the goal says
      const next = opt.order.find(k => !d[k]);
      if (next === 'brave')
        return d.fawnSeen
          ? creep()
          : goAndUse(C.kid, 'the child by the snowmen', { spot: s => s.n === C.kid, reach: 2.4 });
      if (next === 'voice') return goAndUse(C.ella, 'Ella and the bells', { spot: s => s.n === C.ella, reach: 2.4 });
      if (next === 'warm')
        return d.gazMet
          ? lanterns()
          : goAndUse(C.lady, 'the couple in the gazebo', { spot: s => s.n === C.lady, reach: 2.4 });
    }
    if (!STORY.goal) return tick();
    if (!goalText()) fail('there is a goal, and the screen does not show it');
    if (d.letters && !d.hear && T.lettersLeft().length) return letters();
    if (STORY.phase === 'clock') {
      if (P.house !== C.chen.house) return enter(C.chen.house);
      await inRoom(C.chen, { reach: 1.5, stop: () => STORY.near?.n === C.chen, what: 'Grandpa Chen' });
      return STORY.lock ? undefined : use('Grandpa Chen');
    }
    const g = T.goalPoints()[0];
    if (!g) return tick();
    await walk(() => T.goalPoints()[0] || g, {
      reach: 1,
      stop: () => STORY.near && STORY.near !== live.sleighSpot,
      what: goalText()
    });
    if (STORY.lock) return;
    if (STORY.near && STORY.near !== live.sleighSpot) return use(goalText());
    for (let i = 0; i < 60 && !STORY.lock && !STORY.near; i++) await tick(); // some places answer by themselves
    if (!STORY.lock && !STORY.near && T.goalPoints()[0] && dist(g.x, g.z) < 1.5)
      fail('nothing happens at the goal: ' + goalText());
  }
  async function play(until, limit = 1200) {
    const end = time + limit;
    while (!until()) {
      if (time > end) fail(`not there after ${limit} s`);
      if (!(await tend())) await act();
    }
    letGo();
  }

  /* ---------- beats ---------- */
  let wake = null,
    arrived = null;
  async function beat(name) {
    letGo();
    note('beat', name);
    const entry = log.at(-1);
    await new Promise(r => {
      wake = r;
      arrived({ beat: name, ...entry });
    });
    progress();
  }

  const B = {
    T,
    P,
    STORY,
    seen,
    $,
    press,
    click,
    walk,
    use,
    goAndUse,
    enter,
    leave,
    inRoom,
    play,
    tend,
    rest,
    tick,
    beat,
    watch,
    note,
    fail,
    dist,
    down,
    up,
    look,
    letGo,
    promptText,
    goalText,
    get opt() {
      return opt;
    },
    get time() {
      return time;
    }
  };
  const next = () => new Promise(r => ((arrived = r), wake && wake((wake = null))));
  window.BOT = {
    chapters: {},
    log,
    start(name, options) {
      opt = {
        dt: 1 / 30,
        patience: 45,
        answer: 0,
        fast: false,
        order: ['brave', 'voice', 'warm'],
        letters: ['snowman', 'baker', 'skater'],
        wrongLetters: 0,
        wrongBells: 0,
        fumble: 0,
        scare: 0,
        glim: false,
        wishes: [0, 3, 5],
        own: '',
        seed: 1,
        ...options
      };
      seed = opt.seed;
      clock.last = ms;
      progress();
      const first = next();
      window.BOT.chapters[name](B).then(
        () => arrived({ done: true, ...where() }),
        e => arrived({ failed: e.message, stack: e instanceof Failed ? '' : e.stack, prompt: promptText(), ...where() })
      );
      return first;
    },
    next
  };
})();
