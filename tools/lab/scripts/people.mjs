/* The people's turntable.
     node tools/lab/lab.mjs eval --port P tools/lab/scripts/people.mjs who [tag] [views] [moods] [pose]
   who    a name below, a number (the n-th townsperson), "you0" … "you5", "yousanta" (the player's outfits); several are
          joined by + and each gets a row; "cast" and "folk" are line-ups of the named cast and of a dozen townspeople
   views  front quarter side back face profile hands feet top far line, walk0 … walk9 and run0 … run9 (tenths of a step)
   moods  lit, dark, warm (standing under a lamp)
   pose   sit, kneel, cold, wave, happy, talk, hold … (default: standing)
   Everything heavy is hidden after the first frame, so a picture costs a fraction of a second.
   One contact sheet per call: .lab/shots/<tag>.jpg */
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const LINES = {
  cast: 'you,zhou,bei,ella,kid,lady,man,chen,baker,skater,santa,snowman',
  folk: '20,26,31,37,44,58,63,77,90,111,140,170'
};
export default async ({ page, args }) => {
  const [who = 'you', tag = who, views = 'front,quarter,side,back,face', moods = 'lit,dark', pose = ''] = args;
  const line = LINES[who],
    rows = line ? [line.split(',')] : who.split('+').map(n => [n]);
  const url = await page.evaluate(
    ({ rows, views, moods, pose, line }) => {
      const T = window.__T,
        X = 11,
        Z = 78,
        cv = document.getElementById('c'),
        W = line ? 960 : 400,
        H = 540;
      const VIEW = {
        front: [0, 3.2, 1.0, 1.25],
        quarter: [0.75, 3.2, 1.0, 1.35],
        side: [Math.PI / 2, 3.2, 1.0, 1.25],
        back: [Math.PI, 3.2, 1.0, 1.35],
        face: [0.3, 1.3, 1.52, 1.62],
        full: [0, 1.2, 1.55, 1.58],
        profile: [1.35, 1.3, 1.52, 1.6],
        hands: [0.9, 1.4, 0.75, 0.95],
        feet: [0.6, 1.4, 0.25, 0.5],
        top: [0.6, 1.9, 1.3, 2.5],
        far: [0.5, 21, 1.0, 1.7],
        line: [0.05, 9.4, 0.92, 1.25]
      };
      const find = n => {
        if (n.startsWith('you')) {
          if (n.length > 3) T.dress(isNaN(+n.slice(3)) ? n.slice(3) : +n.slice(3));
          return T.player;
        }
        if (n === 'santa') return T.NPCS.find(q => q.voice === 'santa').c;
        if (n === 'driver') return T.BUS.driver;
        if (n.startsWith('choir')) return T.CATH.choir[+n.slice(5) || 0];
        return (T.CAST[n] || T.NPCS[+n]).c;
      };
      T.moodSet({ ...T.LIT });
      T.moodStep(0.016);
      T.view([X, 1.4, Z + 4], [X, 1, Z], { at: [X, Z + 9], settle: 2 });
      const keep = new Set([T.CROWD, T.sky, T.ground, T.streetRoot]),
        hidden = [];
      for (const o of T.scene.children)
        if (
          !o.isLight &&
          !keep.has(o) &&
          !(o.name || '').startsWith('shadows') &&
          !o.children[0]?.isLight &&
          o.visible
        ) {
          hidden.push(o);
          o.visible = false;
        }
      const views_ = views.split(','),
        moods_ = moods.split(','),
        sheet = document.createElement('canvas'),
        cols = line ? 1 : views_.length,
        lines = rows.length * moods_.length * (line ? views_.length : 1);
      sheet.width = cols * (W + 4);
      sheet.height = lines * (H + 4);
      const g = sheet.getContext('2d');
      let y = 0;
      for (const row of rows) {
        const cs = row.map(find),
          homes = cs.map(c => c.root.parent);
        cs.forEach((c, i) => {
          if (homes[i] !== T.scene) T.scene.add(c.root);
        });
        for (const mood of moods_) {
          const M = mood === 'dark' ? T.DARK : T.LIT;
          T.moodSet({ ...M });
          T.moodStep(0.016);
          let x = 0;
          for (const v of views_) {
            const u = /^(walk|run)(\d)$/.exec(v),
              [a, d, ly, cy] = line ? VIEW.line : VIEW[v] || VIEW.side;
            for (const c of T.CHARS) c.root.visible = false;
            cs.forEach((c, i) => {
              c.place(X + (i - (cs.length - 1) / 2) * 0.98, Z, 0);
              Object.assign(c, {
                y: 0,
                lift: 0,
                speed: 0,
                waveT: 0,
                happyT: 0,
                talkT: 0,
                hopT: 0,
                castT: 0,
                lookK: 0,
                lookW: 0,
                lookT: 99,
                blinkT: 9,
                gaze: 0,
                cold: 0,
                holding: false
              });
              const P = {
                happy: ['happyT', 9],
                talk: ['talkT', 9],
                wave: ['waveT', 9],
                cold: ['cold', 1],
                hold: ['holding', true]
              }[pose];
              c.pose = P ? null : pose || (c.shape?.snow ? null : null);
              if (P) c[P[0]] = P[1];
              if (pose === 'sit') c.lift = 0.12;
              for (let k = 0; k < 45; k++) c.update(0.04, v === 'far' ? 40 : 2);
              if (u) {
                c.phase = 0;
                c.speed = (u[1] === 'run' ? 4.45 : 1.4) * (c.scale || 1);
                for (let k = 0; k < 900; k++) {
                  c.update(0.012, 2);
                  if (k > 90 && Math.abs(((((c.phase / 6.28319) % 1) + 1) % 1) - +u[2] / 10) < 0.03) break;
                }
              }
              c.root.visible = true;
            });
            const s = line ? 1 : cs[0].scale,
              cam = T.camera;
            if (mood === 'warm') {
              const l = T.scene.children.find(o => o.isPointLight && o.userData.follow !== undefined);
              l.position.set(X + 1.9, 3.1, Z + 1.6);
              l.color.setHex(0xffb561);
              l.intensity = 11;
              l.distance = 17;
            }
            cam.fov = 40;
            cam.updateProjectionMatrix();
            cam.position.set(X + Math.sin(a) * d * s, cy * s, Z + Math.cos(a) * d * s);
            cam.lookAt(X, ly * s, Z);
            cam.updateMatrixWorld();
            T.updateShadows([]);
            for (const c of T.CHARS) if (!cs.includes(c)) c.root.visible = false;
            T.late.storyRender();
            g.drawImage(cv, (cv.width - (cv.height * W) / H) / 2, 0, (cv.height * W) / H, cv.height, x, y, W, H);
            if (line) y += H + 4;
            else x += W + 4;
          }
          if (!line) y += H + 4;
        }
        cs.forEach((c, i) => homes[i].add(c.root));
      }
      for (const o of hidden) o.visible = true;
      return sheet.toDataURL('image/jpeg', 0.9);
    },
    { rows, views, moods, pose, line: !!line }
  );
  const dir = path.resolve('.lab/shots');
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, tag + '.jpg');
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  return file;
};
