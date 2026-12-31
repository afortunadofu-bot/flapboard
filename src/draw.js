// Board to coloured cells, and cells to ANSI.
export const THEMES = {
  solari: { text: 0xf4efdf, moving: 0xb9b4a4, good: 0x8ee39b, wait: 0xffcf5c, bad: 0xff8272, title: 0xffcf5c, note: 0x8f8c82, tile: [0x30343b, 0x292c32], flap: 0x4a4f58, frame: 0x0c0d0f },
  amber: { text: 0xffb937, moving: 0xb57f1d, good: 0xffe08a, wait: 0xffb937, bad: 0xff7a45, title: 0xffe08a, note: 0x94732f, tile: [0x2f2513, 0x271e0f], flap: 0x4d3c1c, frame: 0x0d0a05 },
  paper: { text: 0x22242a, moving: 0x777a82, good: 0x1c7a3a, wait: 0x9a5b00, bad: 0xb3261e, title: 0x22242a, note: 0x6a6d75, tile: [0xf7f3e8, 0xece7d9], flap: 0xcfc9b8, frame: 0xb9b2a0 },
};

// Tall tiles take two rows per line: the text row, and a row whose heavy line
// is the gap between one flap's bottom edge and the next one's top edge.
export const tallHeight = (rows) => rows * 2 + 1;

export function boardCells(board, theme, { tall = false } = {}) {
  const edge = (ch) => Array.from({ length: board.cols }, (_, i) =>
    (ch === '━' ? [ch, theme.frame, theme.tile[i % 2]] : [ch, theme.tile[i % 2], theme.frame]));
  const rows = [];
  if (tall) rows.push(edge('▄'));
  for (let r = 0; r < board.rows; r++) {
    rows.push(board.row(r).map((c, i) => {
      const bg = theme.tile[i % 2];
      // Halfway through a flip the falling flap catches the light.
      return c.flap ? ['▀', theme.flap, bg] : [c.ch, theme[c.tone], bg];
    }));
    if (tall) rows.push(edge(r < board.rows - 1 ? '━' : '▀'));
  }
  return rows;
}

export function headerCells(cols, theme, left, right = '') {
  const l = [...left].slice(0, Math.max(0, cols - right.length - 1)).join('');
  const text = l + ' '.repeat(Math.max(0, cols - l.length - right.length)) + right;
  return [...text].slice(0, cols).map((ch, i) => [ch, i >= cols - right.length ? theme.note : theme.title, theme.frame]);
}

const to256 = (c) => {
  const [r, g, b] = [c >> 16, (c >> 8) & 255, c & 255];
  if (Math.max(r, g, b) - Math.min(r, g, b) < 14) return r < 8 ? 16 : r > 248 ? 231 : 232 + Math.min(23, Math.round((r - 8) / 10));
  const q = (v) => (v < 48 ? 0 : v < 115 ? 1 : Math.min(5, Math.floor((v - 35) / 40)));
  return 16 + 36 * q(r) + 6 * q(g) + q(b);
};

// mode: truecolor, 256, or none
export function rowToAnsi(cells, mode) {
  if (mode === 'none') return cells.map(([ch]) => (/[▀▄━]/.test(ch) ? '-' : ch)).join('');
  const code = (k, c) => (mode === 'truecolor' ? `${k};2;${c >> 16};${(c >> 8) & 255};${c & 255}` : `${k};5;${to256(c)}`);
  let out = '';
  let fg = -1;
  let bg = -1;
  for (const [ch, f, b] of cells) {
    const sgr = [];
    if (f !== fg && ch !== ' ') sgr.push(code(38, (fg = f)));
    if (b !== bg) sgr.push(code(48, (bg = b)));
    out += (sgr.length ? `\x1b[${sgr.join(';')}m` : '') + ch;
  }
  return `${out}\x1b[0m`;
}

export function colorMode(env = process.env, platform = process.platform) {
  if (env.NO_COLOR) return 'none';
  if (platform === 'win32' || /^(truecolor|24bit)$/i.test(env.COLORTERM || '') || /iTerm|vscode|WezTerm|ghostty/.test(env.TERM_PROGRAM || '') || /kitty|alacritty|ghostty/.test(env.TERM || '')) return 'truecolor';
  return '256';
}
