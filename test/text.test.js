import test from 'node:test';
import assert from 'node:assert/strict';
import { alignTabs, clean, splitLines, textWidth, tones } from '../src/text.js';
import { capture } from '../src/run.js';

test('escape sequences and control characters are removed', () => {
  assert.equal(clean('\x1b[31mred\x1b[0m \x1b]8;;http://x\x07link\x1b]8;;\x07\x07'), 'red link');
});

test('lines: CRLF, trailing newline, progress bars', () => {
  assert.deepEqual(splitLines('a\r\nb  \n'), ['a', 'b']);
  assert.deepEqual(splitLines('10%\r50%\r100%\ndone\n'), ['100%', 'done']);
  assert.deepEqual(splitLines(''), []);
});

test('tab separated output becomes columns, wide characters included', () => {
  const out = alignTabs(['1\t台北\topen', '1234\tx\tmerged']);
  assert.deepEqual(out, ['1     台北  open', '1234  x     merged']);
  assert.equal(textWidth(out[0].slice(0, out[0].indexOf('open'))), out[1].indexOf('merged'));
  assert.deepEqual(alignTabs(['a\tb']), ['a       b']);
});

test('status words are coloured, lookalikes are not', () => {
  const at = (line, word) => tones(line)[line.indexOf(word)];
  assert.equal(at('build FAILED', 'FAILED'), 'bad');
  assert.equal(at('flight On Time', 'On Time'), 'good');
  assert.equal(at('job in_progress', 'in_progress'), 'wait');
  assert.equal(at('Exited (1) 3 hours ago', 'Exited'), 'bad');
  for (const [line, word] of [['token refresh', 'ok'], ['src/error.js', 'error'], ['feat/ready-check', 'ready'], ['breakdown', 'down']]) assert.equal(at(line, word), 'text', line);
});

test('capture runs a shell command line and reports failure', async () => {
  assert.deepEqual(await capture('node -e "console.log(6*7)"'), { code: 0, text: '42\n' });
  const bad = await capture('node -e "console.error(\'no\');process.exit(3)"');
  assert.deepEqual(bad, { code: 3, text: 'no\n' });
});
