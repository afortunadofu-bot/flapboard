// Turning arbitrary command output into rows of characters for the board.
const wide = (c) => (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) ||
  (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe6f) || (c >= 0xff00 && c <= 0xff60) ||
  (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd);
export const charWidth = (ch) => (wide(ch.codePointAt(0)) ? 2 : 1);
export const textWidth = (s) => [...s].reduce((n, ch) => n + charWidth(ch), 0);

// Drops escape sequences, combining marks and anything else without a flap.
export function clean(s) {
  return s
    .replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)?/g, '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b./g, '')
    .replace(/[\u0000-\u0008\u000a-\u001f\u007f-\u009f\u0300-\u036f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff]/g, '');
}

export function splitLines(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  // A bare \r means "redraw this line", as progress bars do: keep the last version.
  return lines.map((l) => clean(l.slice(l.lastIndexOf('\r', l.length - 2) + 1)).replace(/\s+$/, ''));
}

// Tools such as gh print tab separated values when piped. Line them up.
export function alignTabs(lines) {
  if (lines.filter((l) => l.includes('\t')).length < 2) return lines.map(expandTabs);
  const rows = lines.map((l) => (l.includes('\t') ? l.split('\t').map((c) => c.trim()) : null));
  const widths = [];
  for (const r of rows) r?.forEach((c, i) => (widths[i] = Math.max(widths[i] || 0, textWidth(c))));
  return rows.map((r, k) => (r ? r.map((c, i) => c + ' '.repeat(widths[i] - textWidth(c))).join('  ').trimEnd() : lines[k]));
}

function expandTabs(line) {
  let out = '';
  for (const ch of line) out += ch === '\t' ? ' '.repeat(8 - (textWidth(out) % 8)) : ch;
  return out;
}

const BAD = 'fail(?:ed|ure|ing)?|errors?|cancel(?:l?ed)?|crash(?:ed|loopbackoff)?|down|dead|exited|unhealthy|rejected|blocked|critical';
const WAIT = 'delayed|pending|queued|waiting|in[_ -]progress|running late|warn(?:ing)?|draft|starting|restarting|stale|skipped';
const GOOD = 'ok|pass(?:ed|ing)?|success(?:ful)?|on time|boarding|running|healthy|ready|open|merged|done|complete[d]?|departed|landed|up|online|active|approved';
const TONES = new RegExp(`(?<![\\w/.-])(?:(${BAD})|(${WAIT})|(${GOOD}))(?![\\w/-]|\\.\\w)`, 'gi');

// Colours status words, one tone per character column.
export function tones(line) {
  const out = new Array([...line].length).fill('text');
  for (const m of line.matchAll(TONES)) {
    const at = [...line.slice(0, m.index)].length;
    const tone = m[1] ? 'bad' : m[2] ? 'wait' : 'good';
    for (let i = 0; i < [...m[0]].length; i++) out[at + i] = tone;
  }
  return out;
}
