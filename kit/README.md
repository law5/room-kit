# お部屋づくりの道具

設定ファイルを1つ書くと、別の部屋がつくれる一式です。写真や動画の「こんな部屋がいいな」をもとに、**光がゆっくり動く3Dのお部屋**をつくれます。
ブラウザだけで動き、朝・昼・夕方・夜と雨を切り替えられます。灯り・レコード・ノートはタップで動きます。

| 見本① `studio` コンクリートのワンルーム | 見本② `cream` 白い壁の小さな部屋 |
|---|---|
| ![コンクリートのワンルーム](docs/studio.jpg) | ![白い壁の小さな部屋](docs/cream.jpg) |

2つの部屋は、プログラムは同じで、[`rooms/`](rooms) の設定ファイルだけが違います。

## まず動かす

[Node.js](https://nodejs.org/) 20.6 以上が必要です。見るだけなら `npm install` はいりません。

```bash
npm start
```

- 見本①: http://localhost:8080/
- 見本②: http://localhost:8080/?room=cream

ドラッグで回転、ピンチやホイールでズームできます。歩くおともは入っていません（入れ方は、Xで公開予定の記事に書きます。リンクは [`../README.md`](../README.md) に貼ります）。

## 自分の部屋をつくる

### AIと一緒につくる（おすすめ）

1. [`BRIEF.md`](BRIEF.md)（お部屋シート）を書きます。**必ず要るのは4つだけ**です。
2. 見本の写真や動画を `reference/` フォルダに入れます（このフォルダは GitHub には上がりません）。
3. Claude Code などのAIに、この `kit/` フォルダを開いて次のように頼みます。

   > BRIEF.md と reference/ を見て、AGENTS.md の手順でお部屋をつくって

4. できた部屋を見て、気になるところに **①②③と番号を書き込んだスクリーンショット**を送ります。言葉だけより、ずっと正確に伝わります。

### 自分で書く

`rooms/cream.js` をコピーして `rooms/myroom.js` をつくり、数字と色を書き換えます。`?room=myroom` で開けます。

```js
{ type: 'desk', at: [-1.3, -1.52], rot: 0, wood: 'oak', on: [
  { type: 'laptop', at: [0, 0.05] },
  { type: 'mug', at: [-0.36, 0.08], steam: true },
] }
```

使える家具と書き方は [`docs/catalog.md`](docs/catalog.md) にあります。

## 家具を押すと、日記などが開くようにする

家具に `opens` を書くと、その家具を押した時に中身が開きます。歩くおともが居なくても動きます。

```js
{ type: 'notebook', at: [0, 0.2], opens: 'diary' }   // 日記
{ type: 'laptop', at: [0, 0.12], opens: 'todos' }    // やること
{ type: 'pouf', at: [-1.28, -1.68], opens: 'guests' } // さいきんのお客さん
```

中身は `data/` に置きます。最初は見本（`data/*.example.json`）が表示されます。見本をコピーして `.example` を取った名前（`diary.json` など）にすると、そちらが表示されます。項目と書き方は [`data/README.md`](data/README.md) にあります。

自分のファイル（`data/*.json`）は `.gitignore` で外してあり、GitHub には上がりません。上がるのは見本だけです。

## 確認の道具

| コマンド | すること | `npm install` |
|---|---|---|
| `npm run check -- myroom` | 家具のはみ出しやぶつかりを調べ、上から見た間取り図を `out/` に書き出す | いらない |
| `npm run render -- myroom` | 朝昼夕夜・雨・4方向の絵を1枚にまとめて `out/` に書き出す | 必要 |
| `npm test -- myroom` | ボタンとタップが動くか、`opens` の家具で中身が開くかを確かめる | 必要 |
| `npm run data` | `data/` の日記・やること・お客さんの書き方を確かめる | いらない |

画面のないサーバーでは、`render` と `test` を `xvfb-run -a npm run render -- myroom` のように実行してください。
最後は必ず、見る予定の端末（スマホなど）でも開いて確かめてください。

## 中身

```
BRIEF.md          お部屋シート（つくりたい人が書く）
AGENTS.md         つくる手順（AIが読む。人が読んでも役立ちます）
rooms/            部屋の設定。1ファイル＝1部屋
data/             家具を押すと開く中身（日記・やること・お客さん）。見本と書き方
src/room.js       床・壁・窓・空。設定を読んで組み立てる
src/catalog.js    家具の一覧。新しい家具はここに足す
src/furniture.js  家具の形
src/life.js       レコード・湯気・めくれるノート・額縁・雨粒
src/light.js      日差し・木漏れ日・時間帯・雨・灯り
src/main.js       画面の操作
src/panel.js      中身を見せるモーダル（おともの反応をつなぐ口つき）
src/content.js    data/ を読んで、表示用に並べる
tools/            点検・描画・テスト
docs/             家具カタログ
```

## 使っているもの

[Three.js](https://threejs.org/) r188（MIT License、`vendor/three/` に同梱）。家具の形も木目も布も、画像を使わずプログラムで描いています。
