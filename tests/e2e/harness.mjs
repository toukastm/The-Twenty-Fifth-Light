/* Runs a browser test inside the laboratory (tools/lab): the test file's default export gets the loaded page.
   A laboratory that is already open on the port is used and left open; otherwise one is opened and closed again.

     LAB_PORT=9500  the port · --no-build  test what the laboratory has loaded, without rebuilding */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PORT = Number(process.env.LAB_PORT || 9500);
const LAB = path.join(ROOT, 'tools/lab/lab.mjs');

export const lab = (...args) =>
  new Promise(done => {
    const [command, ...rest] = args;
    const p = spawn(process.execPath, [LAB, command, '--port', String(PORT), ...rest], { cwd: ROOT, stdio: 'inherit' });
    p.on('close', done);
  });
const isOpen = () =>
  fetch(`http://127.0.0.1:${PORT}/json/version`)
    .then(r => r.ok)
    .catch(() => false);

/* true when the file calling this is the one that was started, not one that was imported */
export const isMain = url => process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(url);

/* runs `file` in the laboratory once for every list of arguments, and exits with 1 if any of them failed */
export async function main(file, runs = [process.argv.slice(2)], timeout = 240) {
  const own = !(await isOpen());
  if (!process.argv.includes('--no-build') && (await lab('reload'))) process.exit(1);
  const failed = [];
  for (const args of runs) {
    const words = args.filter(a => a !== '--no-build').map(a => a.replace(/^--/, '')); // the laboratory keeps --flags to itself
    if (await lab('eval', '--timeout', String(timeout), fileURLToPath(file), ...words)) failed.push(words.join(' '));
  }
  if (own) await lab('down');
  if (failed.length) console.error('FAILED: ' + failed.join(', '));
  process.exit(failed.length ? 1 : 0);
}
