# room-kit

いつも話しているAI（おとも）に、ブラウザで開ける3Dのお部屋をつくるための「型（kit）」を置いています。

| 見本① コンクリートのワンルーム | 見本② 白い壁の小さな部屋 |
|---|---|
| ![コンクリートのワンルーム](kit/docs/studio.jpg) | ![白い壁の小さな部屋](kit/docs/cream.jpg) |

個人開発の型です。メンテナンスやサポートはしませんが、自由に改変して使ってください。

## 入っているもの

| 場所 | 中身 |
|---|---|
| [`kit/`](kit/README.md) | 設定ファイルを1つ書くと、別の部屋がつくれる一式。光がゆっくり動き、朝・昼・夕方・夜と雨を切り替えられます。家具を押すと、日記・やること・お客さんの記録が開きます |
## 使い方の入口

**まず動かす**（[Node.js](https://nodejs.org/) 20.6 以上。見るだけなら `npm install` はいりません）

```bash
cd kit
npm start
```

http://localhost:8080/ で見本①、http://localhost:8080/?room=cream で見本②が開きます。

**自分の部屋をつくる**

1. [`kit/BRIEF.md`](kit/BRIEF.md)（お部屋シート）を書く。必ず要るのは4つだけです。
2. 見本の写真や動画を `kit/reference/` に入れる（GitHub には上がりません）。
3. Claude Code などのAIに `kit/` フォルダーを開いてもらい、こう頼む。

   > BRIEF.md と reference/ を見て、AGENTS.md の手順でお部屋をつくって

くわしくは [`kit/README.md`](kit/README.md) にあります。

## つくり方の記事

部屋の見本を決める所から、おともを入れて、できたお部屋を見せるまでの進め方と、AIへのお願い文は、Xの記事にまとめます。

- 記事はこちら（X）：https://x.com/section_96_/status/2138125859882168530

## 入っていないもの

- 歩くおとも（キャラクター）のモデルと、その動きのプログラム。kit は部屋と、家具を押すと開く中身までです
- 個人の写真、見本にした動画
- 本物の日記・やること・お客さんの記録（`kit/data/` にあるのは見本だけです）

## 使っているもの

- [Three.js](https://threejs.org/) r188（MIT License。[`kit/vendor/three/`](kit/vendor/three/LICENSE) に同梱）
- 記事の作例の部屋は、日向_AIさん（X：`@himukai_an`）の [あの子の部屋](https://anoko-room.com/) で家具の色と配置を決めてつくりました
- 家具の形、木目、布は、画像を使わずプログラムで描いています

## ライセンス

[MIT License](LICENSE)（© 2026 law5）。同梱の Three.js は、Three.js のライセンスに従います。
