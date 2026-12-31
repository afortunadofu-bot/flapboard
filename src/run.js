import { spawn } from 'node:child_process';
import { Board } from './board.js';
import { THEMES, boardCells, colorMode, headerCells, rowToAnsi, tallHeight } from './draw.js';
import { alignTabs, splitLines, textWidth } from './text.js';

const FPS = 24;
const clock = () => new Date().toTimeString().slice(0, 5);

// Owns the block of terminal rows the board lives in and repaints only the
// rows that changed. Inline mode leaves the finished board in the scrollback.
class Stage {
  constructor(out, full) {
    Object.assign(this, { out, full, height: 0, prev: [] });
    out.write(full ? '\x1b[?1049h\x1b[?25l\x1b[2J' : '\x1b[?25l');
  }
  paint(rows) {
    let s = '';
    if (this.full) {
      if (rows.length < this.prev.length) s += '\x1b[2J', (this.prev = []);
      rows.forEach((r, i) => { if (r !== this.prev[i]) s += `\x1b[${i + 1};1H${r}\x1b[K`; });
    } else {
      if (rows.length > this.height) {
        s += '\n'.repeat(rows.length - this.height);
        this.height = rows.length;
      }
      rows.forEach((r, i) => {
        const up = this.height - i;
        if (r !== this.prev[i]) s += `\x1b[${up}A\r${r}\x1b[K\x1b[${up}B\r`;
      });
    }
    this.prev = rows;
    if (s) this.out.write(`\x1b[?2026h${s}\x1b[?2026l`);
  }
  forget() {
    this.prev = [];
    if (this.full) this.out.write('\x1b[2J');
  }
  close() {
    this.out.write(this.full ? '\x1b[0m\x1b[?25h\x1b[?1049l' : '\x1b[0m\x1b[?25h');
  }
}

// Runs a command line through the shell, the way watch(1) does.
export function capture(command, { timeout = 60000, env = process.env } = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, { shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env, timeout });
    let out = '';
    let err = '';
    child.stdout.setEncoding('utf8').on('data', (d) => (out += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (err += d));
    child.on('error', (e) => resolve({ code: 1, text: e.message }));
    child.on('close', (code, signal) => resolve({ code: code ?? signal, text: code === 0 ? out || err : err || out }));
  });
}

export async function run({ command, every, follow, title, theme, upper, highlight, speed }, { stdin = process.stdin, stdout = process.stdout } = {}) {
  const colors = THEMES[theme];
  const mode = colorMode();
  const full = Boolean(command);
  const stage = new Stage(stdout, full);
  const width = () => Math.max(10, (stdout.columns || 80) - (full ? 0 : 1));
  const room = () => Math.max(1, (stdout.rows || 24) - (title ? 2 : 0) - 2);
  const board = new Board(1, 1, { upper, speed, highlight });
  let lines = [];
  let note = '';
  let tall = false;

  const frame = () => {
    const rows = boardCells(board, colors, { tall });
    if (title) rows.unshift(headerCells(board.cols, colors, upper ? title.toUpperCase() : title, clock()), headerCells(board.cols, colors, ''));
    if (note) rows.push(headerCells(board.cols, { ...colors, title: colors.bad }, note));
    stage.paint(rows.map((r) => rowToAnsi(r, mode)));
  };
  const load = (next) => {
    lines = next;
    const cap = room();
    const seen = follow ? next.slice(-cap) : next.slice(0, cap);
    // Boards only grow, so a shorter update blanks its old rows by flipping them.
    const rows = Math.min(cap, Math.max(1, seen.length, board.rows));
    const want = Math.max(24, ...seen.map(textWidth), title ? textWidth(title) + 8 : 0) + 1;
    const cols = full ? width() : Math.min(width(), Math.max(want, board.cols));
    tall = mode !== 'none' && tallHeight(rows) <= cap;
    board.resize(cols, rows);
    board.show(seen.map((l) => ` ${l}`));
  };

  let closed = false;
  const finish = (code) => {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    clearTimeout(next);
    stage.close();
    if (stdin.isTTY && full) stdin.setRawMode(false);
    process.exit(code);
  };
  let next;
  let inputDone = false;
  let last = performance.now();
  const timer = setInterval(() => {
    if (stdout.writableNeedDrain) return;
    const now = performance.now();
    const busy = board.step(Math.min(0.2, (now - last) / 1000));
    last = now;
    frame();
    if (!full && inputDone && !busy) finish(0);
  }, 1000 / FPS);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => finish(s === 'SIGINT' ? 130 : 143));
  stdout.on('resize', () => {
    stage.forget();
    load(lines);
  });
  stdout.on('error', () => process.exit(0)); // the reader went away

  if (full) {
    if (stdin.isTTY) {
      stdin.setRawMode(true);
      stdin.on('data', (d) => /[q\x03\x1b]/.test(String(d)) && finish(0));
    }
    const tick = async () => {
      const r = await capture(command);
      if (closed) return;
      note = r.code === 0 ? '' : ` exit ${r.code}  ${command}`;
      load(alignTabs(splitLines(r.text)));
      next = setTimeout(tick, every * 1000);
    };
    tick();
    return;
  }

  let text = '';
  let queued;
  const update = () => {
    queued = null;
    load(alignTabs(splitLines(text)));
  };
  stdin.setEncoding('utf8');
  stdin.on('data', (d) => {
    text += d;
    if (follow && text.length > 200000) text = text.slice(text.indexOf('\n', text.length - 100000) + 1);
    queued ??= setTimeout(update, 60);
    if (!follow && text.split('\n', room() + 2).length > room() + 1) {
      stdin.destroy(); // a full board needs no more, and neither does `git log`
      clearTimeout(queued);
      update(); // before inputDone, or the board could close while still blank
      inputDone = true;
    }
  });
  stdin.on('end', () => {
    clearTimeout(queued);
    update();
    inputDone = true;
  });
}
