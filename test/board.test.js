import test from 'node:test';
import assert from 'node:assert/strict';
import { Board } from '../src/board.js';
import { THEMES, boardCells, headerCells, rowToAnsi, tallHeight } from '../src/draw.js';

const make = (c, r, o) => new Board(c, r, { rng: () => 0.5, ...o });
const read = (b) => Array.from({ length: b.rows }, (_, r) => b.row(r).map((c) => c.ch).join('').trimEnd());
const settle = (b) => {
  let n = 0;
  while (b.step(0.04)) if (++n > 500) assert.fail('never settles');
  return n * 0.04;
};

test('ends on exactly the requested text', () => {
  const b = make(20, 2);
  b.show(['hello, world!', '100% (ok) #7']);
  const secs = settle(b);
  assert.deepEqual(read(b), ['HELLO, WORLD!', '100% (OK) #7']);
  assert.ok(secs > 0.3 && secs < 3, `${secs}s`);
});

test('unchanged tiles stay still, changed ones move', () => {
  const b = make(10, 1);
  b.show(['gate 12']);
  settle(b);
  b.show(['gate 19']);
  assert.equal(b.tiles[0].filter((t) => t.queue.length).length, 1);
  settle(b);
  assert.deepEqual(read(b), ['GATE 19']);
});

test('a new target in the middle of a flip still wins', () => {
  const b = make(12, 1);
  b.show(['first']);
  b.step(0.2);
  b.show(['second']);
  b.step(0.1);
  b.show(['third']);
  settle(b);
  assert.deepEqual(read(b), ['THIRD']);
});

test('wide characters keep the row the same width at every moment', () => {
  const b = make(12, 1);
  for (const line of ['台北 TAIPEI', 'abc 東京 x', '桃園機場第二航廈']) {
    b.show([line]);
    do {
      const row = b.row(0);
      assert.equal(row.length, 12);
      row.forEach((c, i) => {
        const wide = c.ch !== '' && c.ch.codePointAt(0) > 0x2e80;
        assert.equal(row[i + 1]?.ch === '', wide, JSON.stringify(row.map((x) => x.ch)));
      });
    } while (b.step(0.03));
  }
  assert.deepEqual(read(b), ['桃園機場第二']); // cut between characters, never through one
});

test('keep-case, and letters whose uppercase is longer', () => {
  const b = make(12, 1, { upper: false });
  b.show(['MiXed 1a']);
  settle(b);
  assert.deepEqual(read(b), ['MiXed 1a']);
  const c = make(12, 1);
  c.show(['straße']);
  settle(c);
  assert.deepEqual(read(c), ['STRAßE']);
});

test('resizing keeps what is on the board', () => {
  const b = make(10, 1);
  b.show(['abc']);
  settle(b);
  b.resize(20, 3);
  assert.deepEqual(read(b), ['ABC', '', '']);
  b.resize(2, 1);
  assert.deepEqual(read(b), ['AB']);
});

test('drawing: every row is full width, in both heights and all themes', () => {
  const b = make(16, 3);
  b.show(['a failed job', 'on time', '網']);
  b.step(0.3);
  for (const theme of Object.values(THEMES)) {
    const tall = boardCells(b, theme, { tall: true });
    assert.equal(tall.length, tallHeight(3));
    for (const row of [...tall, ...boardCells(b, theme), headerCells(16, theme, ' TITLE THAT IS TOO LONG', '12:00')]) {
      assert.equal(row.length, 16);
      for (const [, fg, bg] of row) assert.ok(Number.isInteger(fg) && Number.isInteger(bg));
    }
  }
});

test('without colour there are no escapes', () => {
  const b = make(8, 1);
  b.show(['ok']);
  settle(b);
  assert.equal(rowToAnsi(boardCells(b, THEMES.solari)[0], 'none'), 'OK      ');
});
