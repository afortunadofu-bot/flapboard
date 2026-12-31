// The mechanical part: a grid of tiles, each flipping through a drum of
// characters until it reaches its target. Time only moves in step(), so the
// board can be driven by a clock, a test, or a GIF recorder.
import { charWidth, tones } from './text.js';

const DRUM = [...' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
const LOWER = [...'abcdefghijklmnopqrstuvwxyz'];
const FLIP = 0.05; // seconds per flap
const MOST = 13; // longest visible run of flaps before a tile settles

const blank = () => ({ ch: ' ', tone: 'text' });

export class Board {
  constructor(cols, rows, { rng = Math.random, upper = true, speed = 1, highlight = true } = {}) {
    Object.assign(this, { rng, upper, speed, highlight });
    this.drum = upper ? DRUM : [...DRUM, ...LOWER];
    this.index = new Map(this.drum.map((c, i) => [c, i]));
    this.tiles = [];
    this.resize(cols, rows);
  }

  resize(cols, rows) {
    const old = this.tiles;
    this.cols = cols;
    this.rows = rows;
    this.tiles = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => old[r]?.[c] ?? { now: blank(), goal: blank(), queue: [], wait: 0, phase: 0 }));
  }

  // One entry per cell. A wide character owns two: itself, then ''.
  layout(line) {
    const chars = [...(this.upper ? upperSafe(line) : line)];
    const tone = this.highlight ? tones(line) : [];
    const out = [];
    for (let i = 0; i < chars.length; i++) {
      const w = charWidth(chars[i]);
      if (out.length + w > this.cols) break;
      out.push({ ch: chars[i], tone: tone[i] ?? 'text' });
      if (w === 2) out.push({ ch: '', tone: tone[i] ?? 'text' });
    }
    while (out.length < this.cols) out.push(blank());
    return out;
  }

  show(lines) {
    for (let r = 0; r < this.rows; r++) {
      const want = this.layout(lines[r] ?? '');
      for (let c = 0; c < this.cols; c++) this.#aim(this.tiles[r][c], want[c], r, c);
    }
  }

  #aim(tile, goal, r, c) {
    if (tile.goal.ch === goal.ch) {
      // Same letter: at most the paint changes, which needs no flipping.
      tile.goal = goal;
      if (!tile.queue.length) tile.now = goal;
      return;
    }
    tile.goal = goal;
    const from = this.index.get(tile.now.ch) ?? 0;
    const to = this.index.get(goal.ch);
    const n = this.drum.length;
    const run = [];
    if (to === undefined) {
      // Not on the drum (punctuation, 漢字): shuffle a little, then show it.
      for (let i = 0; i < 5; i++) run.push(this.drum[1 + Math.floor(this.rng() * 36)]);
    } else {
      // Drums only turn forward. Skip ahead when the way round is long.
      const steps = (to - from + n) % n;
      for (let i = Math.min(steps, MOST) - 1; i > 0; i--) run.push(this.drum[(to - i + n) % n]);
    }
    tile.queue = [...run.map((ch) => ({ ch, tone: 'moving' })), goal];
    tile.wait = c * 0.007 + r * 0.05 + this.rng() * 0.09;
    tile.phase = 0;
  }

  get busy() {
    return this.tiles.some((row) => row.some((t) => t.queue.length));
  }

  step(dt) {
    dt *= this.speed;
    for (const row of this.tiles) {
      for (const t of row) {
        if (!t.queue.length) continue;
        let left = dt;
        if (t.wait > 0) {
          left = dt - t.wait;
          t.wait -= dt;
          if (left <= 0) continue;
        }
        t.phase += left / FLIP;
        while (t.phase >= 1 && t.queue.length) {
          t.now = t.queue.shift();
          t.phase--;
        }
        if (!t.queue.length) t.phase = 0;
      }
    }
    return this.busy;
  }

  settle() {
    for (const row of this.tiles) for (const t of row) Object.assign(t, { now: t.goal, queue: [], wait: 0, phase: 0 });
  }

  // What is visible now. `flap` marks a tile caught halfway through a flip.
  row(r) {
    const out = [];
    const row = this.tiles[r];
    for (let c = 0; c < this.cols; c++) {
      const t = row[c];
      const moving = t.queue.length > 0 && t.wait <= 0;
      const next = row[c + 1];
      if (t.now.ch && charWidth(t.now.ch) === 2) {
        // Show a wide character only while both halves are still.
        if (!moving && next && next.now.ch === '' && !(next.queue.length && next.wait <= 0)) {
          out.push({ ...t.now, flap: false }, { ch: '', tone: t.now.tone, flap: false });
          c++;
          continue;
        }
        out.push({ ch: ' ', tone: 'text', flap: moving });
        continue;
      }
      out.push({ ch: t.now.ch || ' ', tone: t.now.tone, flap: moving && t.phase > 0.55 });
    }
    return out;
  }
}

// Uppercase without changing the number of characters (ß would become SS).
function upperSafe(s) {
  return [...s].map((ch) => {
    const u = ch.toUpperCase();
    return [...u].length === 1 ? u : ch;
  }).join('');
}
