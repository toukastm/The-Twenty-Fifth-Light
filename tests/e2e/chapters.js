/* What the bot plays (see bot.js). Every chapter begins at a real save point and ends when the story has reached the next
   one. A beat is a moment worth a picture; between beats the bot decides for itself what to do. */
(() => {
  const C = window.BOT.chapters;
  const onStage = () => document.body.classList.contains('mem');

  // continuing replaces STORY.done, so chapters take hold of it only after this
  const begin = async (b, title) => {
    const { $, STORY } = b;
    if (title && $('#goT').textContent !== title) b.fail('the cover says “' + $('#goT').textContent + '”');
    b.click('#go');
    await b.play(() => b.T.live.started && STORY.on);
  };
  const go = (b, title = '继续旅程') => begin(b, title);
  const giftBack = (b, id) => {
    if (!b.STORY.can[{ hear: 'hear', brave: 'hop', voice: 'laugh', warm: 'kindle' }[id]] && id !== 'night')
      b.fail('“' + id + '” came back and gave nothing');
    const saved = b.T.loadSave();
    if (!saved.done[id]) b.fail('“' + id + '” is not in the save');
  };

  C.prologue = async b => {
    const { STORY, $ } = b,
      d = STORY.done;
    await b.beat('the cover');
    b.watch('the lights go out', () => $('#intro').classList.contains('leaving'), 3);
    b.watch('waking in the snow', () => STORY.phase === 'prologue', 7);
    b.watch('the tag', () => b.T.TALK.full.includes('小卡片'), 1);
    await begin(b, '走进小镇');
    await b.play(() => d.woke && !STORY.lock);
    await b.beat('on your feet');
    b.watch('the guest book', () => b.T.TALK.pick && !d.gate);
    await b.play(() => d.gate && !STORY.lock);
    b.watch('the dark avenue', () => b.P && b.T.player.z < 80);
    b.watch('a star is missing', () => b.T.TALK.full.includes('应该有颗星星'));
    await b.play(() => d.square && !STORY.lock);
    await b.beat('someone in the snow');
  };

  C.letters = async b => {
    await go(b);
    const d = b.STORY.done;
    b.watch('Bei and his letters', () => b.T.TALK.pick);
    b.watch('three letters', () => b.seen(b.$('#bag')), 0.5);
    for (const id of b.opt.letters) b.watch('the letter for the ' + id, () => d['L_' + id] && b.T.TALK.open, 0.6);
    await b.play(() => b.T.lettersLeft().length === 0 && !b.STORY.lock);
    b.watch('Bei remembers', onStage, 6);
    b.watch('listening', () => b.$('#gain').classList.contains('on'), 1);
    await b.play(() => d.hear && !b.STORY.lock);
    giftBack(b, 'hear');
    await b.beat('three golden threads');
  };

  C.wishes = async b => {
    await go(b);
    const d = b.STORY.done;
    const look = {
      brave: [
        ['the child whispers', () => b.T.TALK.full.includes('吓跑')],
        ['creeping up on the fawn', () => b.seen(b.$('#alert')), 1],
        ['it waits for you', () => b.T.FAWN.st === 'sit' && b.T.TALK.open, 0.5]
      ],
      voice: [
        ['Ella', () => b.T.TALK.full.includes('唱诗班')],
        ['six bells', () => b.seen(b.$('#bellpad')), 2.5]
      ],
      warm: [
        ['the gazebo', () => b.T.TALK.full.includes('二十年')],
        ['five lanterns', () => b.T.TALK.full.includes('一模一样')]
      ]
    };
    for (const id of b.opt.order) {
      look[id].forEach(w => b.watch(...w));
      b.watch(id + ': the memory', onStage, 6);
      await b.play(() => d[id] && !b.STORY.lock, 400);
      giftBack(b, id);
      await b.beat(id + ' is back');
    }
    if (b.STORY.phase === 'open') await b.play(() => b.STORY.phase === 'clock', 20);
  };

  C.clock = async b => {
    await go(b);
    const d = b.STORY.done;
    await b.play(() => b.goalText().includes('玩具铺'));
    b.watch('in the toy shop', () => b.P.house === b.T.CAST.chen.house, 1);
    b.watch('Grandpa Chen', () => b.T.TALK.full.includes('门没锁'), 0.5);
    b.watch('it was you', () => b.$('#cap').textContent.includes('是你'), 0.8);
    b.watch('the music box', () => b.seen(b.$('#wind')));
    b.watch('it is snowing', () => b.T.TALK.full.includes('下雪了'), 0.8);
    await b.play(() => d.night && !b.STORY.lock);
    if (b.STORY.flow < 0.95) b.fail('the snow has not started to fall');
    await b.beat('the first stroke of twelve');
  };

  C.tree = async b => {
    const { STORY, T } = b;
    await go(b);
    b.watch('lift me', () => b.seen(b.$('#holdUI')), 4);
    b.watch('at the top', () => T.TALK.full.includes('就是这儿'), 0.5);
    b.watch('the light runs out over the town', () => STORY.done.star, 5);
    b.watch('Merry Christmas, Santa Claus', () => b.$('#cap').textContent.includes('圣诞老人'), 1);
    b.watch('they have you back', () => T.TALK.full.includes('没有迟到'), 1);
    await b.play(() => STORY.cp === 'packed');
    b.watch('the old sleigh', () => T.TALK.full.includes('跟你学的'), 0.5);
    b.watch('up and away', () => STORY.riding, 3.5);
    await b.play(() => T.WORLD.running);
    if (STORY.outfit !== 'santa') b.fail('nobody is wearing the red coat');
    await b.rest(2);
    await b.beat('over a dark world');
  };

  const landed = async b => {
    const { STORY, T } = b;
    b.watch('every light in the world', () => b.$('#cap').textContent.includes('全世界的灯'), 1.5);
    b.watch('higher', () => b.seen(b.$('#holdUI')), 4);
    b.watch('one name', () => b.$('#cap').textContent.includes('你的名字'), 1.5);
    b.watch('the desk', () => b.$('#cap').textContent.includes('贺卡'), 1.5);
    b.watch('the lamp', () => T.TALK.full.includes('一盏台灯'), 0.5);
    b.watch('a letter for you', () => b.seen(b.$('#envelope')), 0.5);
    await b.play(() => STORY.free && !STORY.lock);
    if (T.loadSave().cp !== 'home') b.fail('the way home is not saved');
    await b.beat('welcome back');
  };
  C.flight = async b => {
    const { T, STORY } = b;
    await go(b);
    await b.play(() => T.WORLD.running);
    b.watch('the first window', () => T.WORLD.V.busy, 5);
    b.watch('streets light up', () => T.WORLD.lit > T.WORLD.houses.length * 0.35 && !T.WORLD.V.busy);
    await b.play(() => !T.WORLD.running, 400);
    const f = STORY.fly;
    b.note('flight', JSON.stringify(f));
    if (!b.opt.glim && !b.opt.fast && f.hits < 8)
      b.fail('steering and dropping gifts reached only ' + f.hits + ' homes');
    if (b.opt.glim && !f.helped) b.fail('Glim promised to help and carried nothing');
    await landed(b);
  };

  C.epilogue = async b => {
    const { STORY, T } = b;
    await go(b);
    const d = STORY.done;
    await b.play(() => b.goalText().includes('登记簿'));
    b.watch('the first page', () => b.seen(b.$('#guest')), 0.5);
    await b.play(() => d.book && !STORY.lock);
    if (b.goalText()) b.fail('the story is told and there is still a goal: ' + b.goalText());
    // the town stays: a few paper stars, a laugh among people, and home for the night
    const stars = T.PAPER.list.filter(s => !s.lit).sort((p, q) => b.dist(p.x, p.z) - b.dist(q.x, q.z));
    for (const s of stars.slice(0, 3)) {
      const n = STORY.stars.length;
      await b.walk(s, { reach: 0.9, stop: () => s.lit, what: 'paper star ' + (s.i + 1) });
      if (!s.lit || STORY.stars.length !== n + 1) b.fail('a paper star stays dark');
    }
    await b.rest(1);
    await b.beat('three paper stars');
    const n = T.NPCS.filter(q => q.role === 'walk' && !q.staged && !q.away).sort(
      (p, q) => b.dist(p.c.x, p.c.z) - b.dist(q.c.x, q.c.z)
    )[0];
    await b.walk(() => n, { reach: 3, what: n.name[1] });
    const met = STORY.met.length;
    await b.rest(1);
    if (!n.met || STORY.met.length <= 0) b.fail(n.name[1] + ' does not greet (' + met + ')');
    await b.press('KeyQ');
    await b.rest(1);
    await b.press('KeyJ');
    if (!b.seen(b.$('#journal'))) b.fail('the journal does not open');
    await b.beat('the journal');
    b.click('#journal .x');
    await b.enter(T.HOUSES[0]);
    await b.rest(1);
    await b.beat('in the bakery');
    await b.leave();
  };

  /* everything the town still has to give once the story is told: the red coat, the cathedral, the wand, rides in the
     sleigh, the last paper star, the twentieth good wish */
  C.afterwards = async b => {
    const { STORY, T, $ } = b;
    await go(b);
    await b.play(() => STORY.free && !STORY.lock);

    await b.press('KeyJ');
    b.click('#journal [data-a=coat]');
    if (STORY.outfit !== 'santa') b.fail('the red coat stays in the wardrobe');
    await b.rest(1);
    await b.beat('in the red coat');

    const near = T.NPCS.filter(n => n.c.root.visible && !n.house && !n.quiet).sort(
      (p, q) => b.dist(p.c.x, p.c.z) - b.dist(q.c.x, q.c.z)
    )[0];
    await b.walk(() => near, { reach: 3, what: near.name[1] });
    b.look(Math.atan2(near.c.x - T.player.x, near.c.z - T.player.z));
    await b.press('Digit1');
    await b.rest(0.6);
    const p = new T.Vec(near.c.x, 0.95 * near.c.scale, near.c.z).project(T.camera);
    T.wandTap(((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight);
    await b.rest(1.6);
    if (!T.WAND.toons.size) b.fail('the wand does nothing');
    await b.beat('somebody else for ten seconds');
    await b.rest(12);
    if (T.WAND.toons.size) b.fail('the spell does not wear off');
    await b.press('Digit1');

    // the three with a show of their own, and one far from the tree, whose show is made up from its number
    const far = T.GIFTS.reduce((p, q) => (Math.hypot(q.x, q.z) > Math.hypot(p.x, p.z) ? q : p));
    for (const [k, g] of [...T.GIFTS.slice(0, 3), far].entries()) {
      const i = g.i,
        T0 = T.TOUR;
      await b.walk(g, { reach: 0.1, run: false, stop: () => T0.phase !== 'idle', what: 'gift ' + (i + 1) });
      if (T0.phase === 'idle') b.fail('gift ' + (i + 1) + ' does not call the sleigh');
      while (T0.phase !== 'wait') await b.tick();
      if (k === 0) {
        await b.rest(0.6);
        await b.beat('the sleigh has come');
        b.click('#hopOn');
      }
      while (T0.phase !== 'fly') await b.tick(); // left alone, she is helped aboard
      await b.rest(4 + k * 4);
      await b.beat('a ride, gift ' + (i + 1));
      await b.rest(10 - k * 2);
      await b.beat('over the town, gift ' + (i + 1));
      while (T0.phase !== 'idle') await b.tick();
      if (T0.lock || document.body.classList.contains('flying')) b.fail('the ride does not end');
      const { x, z } = T.player;
      b.look(0);
      b.down('KeyW');
      await b.rest(1);
      b.letGo();
      if (b.dist(x, z) < 1) b.fail('back on the ground and unable to walk');
    }

    const last = T.PAPER.list.find(s => !s.lit);
    b.watch('twenty-four stars', () => $('#cap').textContent.includes('二十四盏'), 6);
    b.watch('and one more', () => $('#cap').textContent.includes('还差一盏'), 3);
    await b.walk(last, { reach: 0.9, stop: () => last.lit, what: 'the last paper star' });
    await b.play(() => STORY.done.sky && !STORY.lock, 120);
    await b.beat('the twenty-fifth goes with you');

    while (T.live.wishes < 20) {
      const n = T.NPCS.filter(q => q.role === 'walk' && !q.met && !q.staged && !q.away && !q.house).sort(
        (p, q) => b.dist(p.c.x, p.c.z) - b.dist(q.c.x, q.c.z)
      )[0];
      await b.walk(() => n, { reach: 1.4, stop: () => n.met, what: n.name[1] });
      for (let i = 0; i < 12 && !n.met; i++) await b.rest(0.5); // people take turns to speak
      if (!n.met) b.fail(`${n.name[1]} says nothing (${JSON.stringify([n.greetR, n.ready, n.cool, n.focusT])})`);
    }
    // the show begins on the wall clock, a little after the twentieth
    for (let i = 0; !T.live.finaleDone; i++) {
      if (i > 200) b.fail('twenty good wishes and no fireworks');
      await new Promise(r => setTimeout(r, 50));
      await b.tick();
    }
    await b.rest(6);
    await b.beat('fireworks');
    for (let i = 0; !$('#letter').classList.contains('on'); i++) {
      if (i > 240) b.fail('the town does not write');
      await new Promise(r => setTimeout(r, 50));
      await b.tick();
    }
    await b.rest(0.5);
    await b.beat('the whole town has signed');
    b.click('#letterClose');
    while (!$('#letter').hidden) await new Promise(r => setTimeout(r, 50));

    await b.walk({ x: 0, z: T.cathedral.z + 34 }, { reach: 2, what: 'the steps of the cathedral' });
    await b.walk({ x: 0, z: T.cathedral.z + 18 }, { reach: 1, run: false, stop: () => T.P.dom, what: 'the nave' });
    if (!T.P.dom) b.fail('the cathedral does not let anybody in');
    await b.rest(2);
    await b.beat('in the cathedral');
  };

  /* from a save point until the story has visibly picked up its thread */
  C.resume = async b => {
    const { T, STORY } = b,
      o = b.opt.expect;
    await go(b);
    const ready = {
      goal: () => b.goalText().includes(o.goal) && !STORY.lock,
      sack: () => b.seen(b.$('#wishpick')),
      flight: () => T.WORLD.running,
      reveal: () => document.body.classList.contains('reveal'),
      envelope: () => b.seen(b.$('#envelope')),
      letter: () => b.seen(b.$('#letter2'))
    };
    await b.play(o.goal ? ready.goal : ready[o.sees], 240);
    if (o.goal && T.goalPoints().length) {
      // and the way on is open
      const g = T.goalPoints()[0],
        path = T.townPath(T.player.x, T.player.z, g.x, g.z);
      if (path.length < 2) b.fail('there is no way to the goal');
    }
    if (o.sees === 'sack') {
      const on = [...document.querySelectorAll('#wishpick .chips .on')].length;
      if (on !== STORY.bless.length) b.fail('the sack forgot what was in it');
    }
    await b.rest(0.6);
    await b.beat('resumed: ' + b.opt.point);
  };

  /* one sitting, from the cover to the end */
  C.whole = async b => {
    const { STORY, T } = b,
      d = STORY.done;
    await begin(b, '走进小镇');
    const steps = [
      ['the south gate', () => d.gate],
      ['the square', () => d.square],
      ['three letters', () => d.letters],
      ['listening', () => d.hear],
      ['courage', () => d.brave],
      ['laughter', () => d.voice],
      ['warmth', () => d.warm],
      ['one whole night', () => d.night],
      ['the star', () => d.star],
      ['the sack is packed', () => STORY.cp === 'packed'],
      ['in the air', () => T.WORLD.running],
      ['landed', () => STORY.phase === 'last'],
      ['the letter', () => d.world],
      ['free', () => STORY.free && !STORY.lock],
      ['the guest book', () => d.book && !STORY.lock]
    ];
    const order = b.opt.order.map(k => ({ brave: 'courage', voice: 'laughter', warm: 'warmth' })[k]);
    steps.splice(4, 3, ...order.map(n => steps.find(s => s[0] === n)));
    for (const [name, when] of steps) {
      await b.play(when, 600);
      await b.beat(name);
    }
    if (b.goalText()) b.fail('the story is told and there is still a goal');
  };
})();
