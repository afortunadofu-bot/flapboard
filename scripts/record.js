// Records the README clip: a deploy board and its next update.
//   node scripts/record.js | python scripts/render.py docs/demo.gif
import { Board } from '../src/board.js';
import { THEMES, boardCells, headerCells } from '../src/draw.js';
import { alignTabs } from '../src/text.js';

let a = 5;
const rng = () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const at = process.argv.includes('--at') ? process.argv[process.argv.indexOf('--at') + 1].split(',').map(Number) : null;
const theme = THEMES[process.argv.includes('--theme') ? process.argv[process.argv.indexOf('--theme') + 1] : 'solari'];
const COLS = 74;
const table = (rows) => alignTabs(rows.map((r) => r.join('\t'))).map((l) => ` ${l}`);
const SCENES = [
  ['14:32', table([
    ['Time', 'Service', 'Gate', 'Branch', 'Status'],
    ['14:35', 'api-gateway', 'prod', 'release/4.2', 'Boarding'],
    ['14:41', 'web-frontend', 'prod', 'main', 'On time'],
    ['14:50', 'billing-worker', 'staging', 'fix/rounding', 'Delayed'],
    ['15:02', 'auth-service', 'prod', 'main', 'On time'],
    ['15:10', 'search-indexer', 'dev', 'feat/vectors', 'Pending'],
    ['15:25', 'legacy-monolith', 'prod', 'do-not-touch', 'On time'],
  ])],
  ['14:47', table([
    ['Time', 'Service', 'Gate', 'Branch', 'Status'],
    ['14:41', 'web-frontend', 'prod', 'main', 'Departed'],
    ['15:02', 'auth-service', 'prod', 'main', 'Boarding'],
    ['15:10', 'search-indexer', 'dev', 'feat/vectors', 'On time'],
    ['15:25', 'legacy-monolith', 'prod', 'do-not-touch', 'Cancelled'],
    ['15:40', 'billing-worker', 'staging', 'fix/rounding', 'Delayed'],
    ['16:00', 'data-pipeline', 'prod', 'main', 'On time'],
  ])],
];

const FPS = 20;
const board = new Board(COLS, 7, { rng });
let time = '';
for (let i = 0; i < 8 * FPS; i++) {
  const t = i / FPS;
  if (t === 0 || t === 4) {
    const [clock, lines] = SCENES[t === 0 ? 0 : 1];
    time = clock;
    board.show(lines);
  }
  board.step(1 / FPS);
  if (at && !at.some((x) => Math.abs(x - t) < 1e-6)) continue;
  const body = boardCells(board, theme, { tall: true });
  const rows = [headerCells(COLS, theme, ''), headerCells(COLS, theme, ' DEPLOYMENTS', `${time} `), ...body];
  process.stdout.write(`${JSON.stringify({ cols: COLS, rows: rows.length, ms: 1000 / FPS, cells: rows.flat().map(([ch, f, b]) => (ch === '▄' ? ['▀', b, f] : [ch, f, b])) })}\n`);
}
