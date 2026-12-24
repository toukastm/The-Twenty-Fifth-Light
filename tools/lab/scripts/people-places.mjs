/* People where the town keeps them: do they sit on the bench, reach the counter, hold the book?
     node tools/lab/lab.mjs eval --port P tools/lab/scripts/people-places.mjs [names] [tag] [mood]
   names  gazebo stall sing pond kid bus square choir organ chen baker walkers shop toons sleigh
          memories: hear brave voice warm night (leave these for last: they start the story)
   One contact sheet: .lab/shots/<tag>.jpg */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export default async ({ page, args }) => {
  const [names = 'gazebo,stall,sing,pond,kid,bus,square,choir,organ,chen,baker,walkers', tag = 'places', mood = 'lit'] =
      args,
    shots = [];
  for (const name of names.split(',')) {
    const url = await page.evaluate(
      async ({ name, mood }) => {
        const T = window.__T,
          cv = document.getElementById('c');
        const memories = ['hear', 'brave', 'voice', 'warm'];
        if (memories.includes(name)) {
          T.STORY.on = true;
          T.memory(name);
          for (let i = 0; i < 170; i++) {
            if (!T.late.storyFrame(0.05)) T.step(0.05);
            await new Promise(r => setTimeout(r, 0));
          }
          T.late.storyRender();
          const u = cv.toDataURL('image/jpeg', 0.9);
          for (let i = 0; i < 900 && T.late.ALT; i++) {
            T.STORY.fast = true;
            if (!T.late.storyFrame(0.1)) T.step(0.1);
            await new Promise(r => setTimeout(r, 0));
          }
          T.STORY.fast = false;
          return u;
        }
        T.moodSet({ ...(mood === 'dark' ? T.DARK : T.LIT) });
        T.moodStep(0.016);
        const see = (x, y, z, yaw, side, dist, high, o = {}) => {
          const a = yaw + side;
          T.view([x + Math.sin(a) * dist, y + high, z + Math.cos(a) * dist], [x, y + (o.look ?? 0.95), z], {
            settle: o.settle ?? 8,
            at: o.at || [x + Math.sin(a) * (dist + 1), z + Math.cos(a) * (dist + 1)]
          });
        };
        const away = () => T.setPlace(null, -1);
        const indoors = n => {
          const h = n.house,
            y = h.asset.userData.floorLevels[0],
            { x, z } = n.c,
            a = Math.atan2(h.x - x, h.z - z);
          T.putPlayer(x, z, 0);
          T.setPlace(h, 0);
          T.stand(n, x, z, a, { lift: y });
          n.house = h;
          for (let i = 0; i < 6; i++) {
            T.P.base = T.P.baseShow = y;
            T.shot(
              new T.Vec(x + Math.sin(a + 0.4) * 1.9, y + 1.5, z + Math.cos(a + 0.4) * 1.9),
              new T.Vec(x, y + 1.15, z),
              0,
              { sway: 0 }
            );
            T.player.x = x + Math.sin(a) * 1.4;
            T.player.z = z + Math.cos(a) * 1.4;
            T.step(0.05);
          }
          T.player.root.visible = false;
        };
        if (name === 'gazebo') {
          const c = T.CAST.lady.c;
          see(c.x + 0.2, 0.2, c.z + 0.5, c.yaw, 0.35, 3, 1.3, { look: 0.8 });
        } else if (name === 'stall') {
          const n = T.NPCS.filter(q => q.pose === 'work' && q.age !== 'child')[1].c;
          see(n.x, 0, n.z, n.yaw, 0.3, 3.6, 1.7);
        } else if (name === 'sing') {
          const n = T.NPCS.filter(q => q.pose === 'sing')[1].c;
          see(n.x, 0, n.z, n.yaw, 0.35, 3.8, 1.5);
        } else if (name === 'pond') {
          const n = T.CAST.skater.c;
          T.view([n.x, 1.5, n.z + 6], [n.x, 1, n.z], { settle: 2 });
          see(n.x, 0, n.z, n.yaw, 1.1, 4, 1.4, { settle: 1 });
        } else if (name === 'kid') {
          const n = T.CAST.kid.c;
          see(n.x, 0, n.z, n.yaw, 0.6, 2.8, 1.1, { look: 0.6 });
        } else if (name === 'bus') {
          const B = T.BUS;
          B.speed = 0;
          see(B.driver.x, 0.75, B.driver.z, B.yaw, 0.55, 2.4, 1.3, { settle: 1 });
        } else if (name === 'square') T.view([1.6, 1.7, 11.5], [-2.6, 1.0, 4.2], { settle: 6 });
        else if (name === 'walkers') T.view([5, 1.7, 30], [0, 1.1, 14], { settle: 8 });
        else if (name === 'choir' || name === 'organ') {
          const D = T.late.CATH,
            c = name === 'choir' ? D.choir[2] : D.organist;
          T.putPlayer(D.px, D.pz + (name === 'organ' ? 18 : 7), Math.PI);
          for (let i = 0; i < 30; i++) {
            T.setPlace(T.cathedral, 0);
            T.P.dom = true;
            T.step(0.05);
          }
          const x = D.px + c.x,
            z = D.pz + c.z,
            y = c.lift;
          T.shot(
            new T.Vec(x + 1.1 * (name === 'organ' ? 1.4 : 1), y + 1.55, z + (name === 'organ' ? 2.6 : 2.7)),
            new T.Vec(x + 0.2, y + 0.95, z),
            0,
            { sway: 0 }
          );
          for (let i = 0; i < 6; i++) {
            T.setPlace(T.cathedral, 0);
            T.P.dom = true;
            T.step(0.05);
          }
          T.late.storyRender();
          const u = cv.toDataURL('image/jpeg', 0.9);
          T.SC.on = false;
          T.setPlace(null, -1);
          T.travel(T.treeLoc);
          return u;
        } else if (name === 'toons') {
          T.live.started = true;
          const list = T.NPCS.filter(q => !q.house && q.role !== 'walk').slice(0, 10);
          list.forEach((n, i) => {
            T.stand(n, -4 + (i % 5) * 1.7, 62 + Math.floor(i / 5) * 2.2, 0);
            T.transform({ c: n.c, n }, T.TOONS[i]);
          });
          T.view([-0.6, 3.2, 71.5], [-0.6, 0.9, 63], { settle: 30 });
          const u = cv.toDataURL('image/jpeg', 0.9);
          list.forEach(n => {
            T.untoon(n.c, true);
            T.goHome(n);
          });
          return u;
        } else if (T.CAST[name]) indoors(T.CAST[name]);
        T.late.storyRender();
        const u = cv.toDataURL('image/jpeg', 0.9);
        away();
        return u;
      },
      { name, mood }
    );
    shots.push([name, url]);
  }
  const url = await page.evaluate(async shots => {
    const W = 640,
      H = 360,
      cols = Math.min(3, shots.length),
      c = document.createElement('canvas'),
      g = c.getContext('2d');
    c.width = cols * (W + 4);
    c.height = Math.ceil(shots.length / cols) * (H + 4);
    for (let i = 0; i < shots.length; i++) {
      const im = new Image();
      im.src = shots[i][1];
      await im.decode();
      const x = (i % cols) * (W + 4),
        y = Math.floor(i / cols) * (H + 4);
      g.drawImage(im, x, y, W, H);
      g.fillStyle = '#ffd';
      g.font = '18px sans-serif';
      g.fillText(shots[i][0], x + 8, y + 22);
    }
    return c.toDataURL('image/jpeg', 0.9);
  }, shots);
  const dir = path.resolve('.lab/shots');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, tag + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  return path.join(dir, tag + '.jpg');
};
