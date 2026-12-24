#!/usr/bin/env node
/* The card is sent as one file, often over a phone's connection: it may not quietly grow. Run after both builds. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/* The original card had 2178 kB, 663 compressed. A twentieth of what this one has goes to a second copy of the painting code
   for the helpers (assets/workshop): a file opened from disk may not load another, and they halve the time she waits. */
const LIMITS = [
  // [folder, files, kilobytes, kilobytes when compressed]
  ['dist-card', /\.html$/, 2300, 815],
  ['dist', /\.(html|js|css)$/, 2275, 805]
];

let failed = false;
for (const [folder, pattern, most, mostZipped] of LIMITS) {
  const dir = path.join(ROOT, folder);
  if (!existsSync(dir)) {
    console.error(`${folder}/ is missing: run npm run build and npm run build:card first`);
    process.exit(1);
  }
  const files = readdirSync(dir, { recursive: true }).filter(f => pattern.test(f));
  const all = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile());
  const data = files.map(f => readFileSync(path.join(dir, f)));
  const kb = data.reduce((n, d) => n + d.length, 0) / 1000,
    zip = data.reduce((n, d) => n + gzipSync(d, { level: 9 }).length, 0) / 1000,
    over = kb > most || zip > mostZipped;
  failed ||= over;
  console.log(
    `${over ? 'TOO BIG' : 'ok     '} ${folder}: ${kb.toFixed(0)} kB of ${most}, compressed ${zip.toFixed(0)} kB of ${mostZipped}`
  );
  if (folder === 'dist-card') {
    const html = data[0].toString();
    if (all.length !== 1) {
      console.error(`the card must be a single file, dist-card/ holds ${all.length}`);
      failed = true;
    }
    const outside = html.match(/<(?:script|link|img|iframe)[^>]+(?:src|href)=["']?(?!data:|#)[^"'\s>]+/gi);
    if (outside) {
      console.error('the card asks for other files:\n  ' + outside.join('\n  '));
      failed = true;
    }
  }
}
process.exit(failed ? 1 : 0);
