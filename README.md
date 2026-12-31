# flapboard

**Pipe anything into an airport split-flap board.**

![A split-flap board in a terminal listing deployments. The rows flip to new statuses.](docs/demo.gif)

```sh
git log --oneline | npx github:afortunadofu-bot/flapboard
```

Or keep it running, like `watch`, on the spare monitor:

```sh
npx github:afortunadofu-bot/flapboard -n 10 -t "Departures" "gh pr list"
```

Only the tiles that changed flip, so your eye goes straight to what is new.

[繁體中文](README.zh-TW.md)

## Try it on

Install it with `npm i -g github:afortunadofu-bot/flapboard`, then:

```sh
flapboard -n 5  -t "Containers"  "docker ps"
flapboard -n 15 -t "Pods"        "kubectl get pods"
flapboard -n 30 -t "CI"          "gh run list"
tail -f app.log | flapboard --follow
```

Tab-separated output is lined up into columns. Words like `FAILED`, `PENDING` and `ON TIME` get a colour. 中文、日本語 and other wide characters flip too.

## Options

```
-n, --every <s>    rerun the command every <s> seconds
-f, --follow       keep showing the newest lines
-t, --title <str>  headline above the board, with a clock
    --theme <name> solari, amber, paper
    --speed <x>    0.2 to 10, default 1
    --keep-case    do not uppercase
    --plain        do not colour status words
```

Press q to leave `--every`. A piped board stays in your scrollback when it is done.

## Good to know

- The board shows one screenful and then stops reading, so `git log` on a huge repo is fine.
- When output is not a terminal, text passes through untouched. It is safe in scripts.
- `--every` runs your command through the shell, like `watch` does.
- Needs Node 20+. No dependencies.

## License

MIT
