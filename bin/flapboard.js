#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { run } from '../src/run.js';
import { THEMES } from '../src/draw.js';

const HELP = `flapboard - pipe anything into a split-flap board

Usage
  <command> | flapboard [options]
  flapboard [options] --every <seconds> "<command>"

Options
  -n, --every <s>    rerun the command every <s> seconds, flipping what changed
  -f, --follow       keep showing the newest lines (tail -f app.log | flapboard -f)
  -t, --title <str>  headline above the board, with a clock
      --theme <name> ${Object.keys(THEMES).join(', ')} (default solari)
      --speed <x>    flip speed, 0.2 to 10 (default 1)
      --keep-case    do not uppercase
      --plain        do not colour words like FAILED or ON TIME
  -v, --version
  -h, --help

Press q or Ctrl+C to leave --every. When output is not a terminal, the text
passes through untouched.
`;

function fail(msg) {
  console.error(`flapboard: ${msg}\nTry flapboard --help`);
  process.exit(2);
}

let opt;
let positionals;
try {
  ({ values: opt, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      every: { type: 'string', short: 'n' }, follow: { type: 'boolean', short: 'f' }, title: { type: 'string', short: 't' },
      theme: { type: 'string', default: 'solari' }, speed: { type: 'string', default: '1' }, 'keep-case': { type: 'boolean' },
      plain: { type: 'boolean' }, version: { type: 'boolean', short: 'v' }, help: { type: 'boolean', short: 'h' },
    },
  }));
} catch (e) {
  fail(e.message);
}

if (opt.help) {
  console.log(HELP);
  process.exit(0);
}
if (opt.version) {
  console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version);
  process.exit(0);
}
const speed = Number(opt.speed);
const every = opt.every === undefined ? null : Number(opt.every);
const command = positionals.join(' ');
if (!Object.hasOwn(THEMES, opt.theme)) fail(`unknown theme "${opt.theme}", pick one of ${Object.keys(THEMES).join(', ')}`);
if (!(speed >= 0.2 && speed <= 10)) fail('--speed must be between 0.2 and 10');
if (every !== null && !(every >= 0.5 && every <= 86400)) fail('--every must be between 0.5 and 86400 seconds');
if (every !== null && !command) fail('--every needs a command to run, e.g. flapboard -n 5 "docker ps"');
if (command && every === null) fail(`to run a command, add --every, e.g. flapboard -n 5 "${command}"`);
if (!command && process.stdin.isTTY) {
  console.log(HELP);
  process.exit(0);
}

if (!process.stdout.isTTY) {
  if (command) fail('--every needs a terminal to draw on');
  process.stdout.on('error', () => process.exit(0));
  process.stdin.pipe(process.stdout);
} else {
  run({ command, every, follow: opt.follow, title: opt.title, theme: opt.theme, upper: !opt['keep-case'], highlight: !opt.plain, speed });
}
