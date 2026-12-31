# flapboard

**把任何輸出變成機場的翻牌看板。**

![終端機裡的翻牌看板](docs/demo.gif)

```sh
git log --oneline | npx github:afortunadofu-bot/flapboard
```

也可以像 `watch` 一樣一直開著，放在旁邊的螢幕：

```sh
npx github:afortunadofu-bot/flapboard -n 10 -t "Departures" "gh pr list"
```

只有變動的牌會翻，一眼就看到哪裡不一樣。

[English](README.md)

## 特色

- 中文會用兩格寬的牌顯示，不會切成一半
- 用 Tab 分隔的輸出會自動對齊成欄位
- `FAILED`、`PENDING`、`ON TIME` 這類狀態字會上色
- 三種配色：`--theme solari`、`amber`、`paper`
- `tail -f app.log | flapboard --follow` 會一直顯示最新的幾行（先用 `npm i -g github:afortunadofu-bot/flapboard` 安裝）
- 輸出不是終端機時，文字原封不動通過，放進腳本也安全

需要 Node 20 以上，沒有其他相依套件。

## 授權

MIT
