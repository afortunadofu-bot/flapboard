// Runs the real program against a pretend terminal and replays what it drew.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const preload = `data:text/javascript,${encodeURIComponent(`
  Object.defineProperty(process.stdout, 'isTTY', { value: true });
  Object.assign(process.stdout, { columns: 60, rows: 20 });
  if (process.env.FAKE_KEYS) {
    Object.defineProperty(process.stdin, 'isTTY', { value: true });
    process.stdin.setRawMode = () => {};
  }
`)}`;
const bin = fileURLToPath(new URL('../bin/flapboard.js', import.meta.url));
const start = (args, env = {}) => spawn(process.execPath, ['--import', preload, bin, '--speed', '10', ...args], { env: { ...process.env, ...env } });

// Just enough of a terminal to know what is left on the screen.
function screen(bytes) {
  const rows = [[]];
  let y = 0;
  let x = 0;
  for (const m of bytes.matchAll(/\x1b\[\??([\d;]*)([a-zA-Z])|\r|\n|[^\x1b]/gu)) {
    if (m[2]) {
      const [a, b] = m[1].split(';').map(Number);
      if (m[2] === 'A') y -= a || 1;
      else if (m[2] === 'B') y += a || 1;
      else if (m[2] === 'H') [y, x] = [a - 1, b - 1];
      else if (m[2] === 'K') (rows[y] ??= []).length = x;
    } else if (m[0] === '\r') x = 0;
    else if (m[0] === '\n') [y, x] = [y + 1, 0];
    else (rows[y] ??= [])[x++] = m[0];
    rows[y] ??= [];
  }
  return Array.from(rows, (r) => Array.from(r ?? [], (c) => c ?? ' ').join('').trimEnd());
}
const collect = (child) => new Promise((resolve) => {
  let out = '';
  child.stdout.setEncoding('utf8').on('data', (d) => (out += d));
  child.on('close', (code) => resolve({ code, out }));
});
const words = (out) => screen(out).filter((r) => /[A-Za-z0-9]/.test(r)).map((r) => r.trim());

test('pipe: the finished board stays in the scrollback', async () => {
  const child = start(['--title', 'Arrivals']);
  const done = collect(child);
  child.stdin.end('alpha\tok\nbe\tfailed\n');
  const { code, out } = await done;
  assert.equal(code, 0);
  const rows = words(out);
  assert.match(rows[0], /^ARRIVALS +\d\d:\d\d$/);
  assert.deepEqual(rows.slice(1), ['ALPHA  OK', 'BE     FAILED']);
  assert.ok(out.endsWith('\x1b[0m\x1b[?25h'), 'cursor is back');
});

test('pipe: endless input stops at a full board', async () => {
  const child = start([]);
  child.stdin.on('error', () => {});
  const done = collect(child);
  let n = 0;
  const timer = setInterval(() => child.stdin.writable && child.stdin.write(`row ${++n}\n`.repeat(50)), 5);
  const { code, out } = await done;
  clearInterval(timer);
  assert.equal(code, 0);
  assert.equal(words(out).length, 18);
});

test('follow: shows the newest lines', async () => {
  const child = start(['-f']);
  const done = collect(child);
  child.stdin.end(Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n'));
  assert.equal(words((await done).out).at(-1), 'LINE 99');
});

test('every: reruns the command, reports failures, q quits', async () => {
  const child = start(['-n', '0.5', 'node -e "console.log(\'tick\');process.exit(4)"'], { FAKE_KEYS: '1' });
  const done = collect(child);
  setTimeout(() => child.stdin.write('q'), 4000);
  const { code, out } = await done;
  assert.equal(code, 0);
  const rows = words(out);
  assert.equal(rows[0], 'TICK');
  assert.match(rows[1], /^exit 4 +node -e/);
  assert.ok(out.endsWith('\x1b[?1049l'));
});
