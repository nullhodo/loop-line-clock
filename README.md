# loop-line-clock

山手線、大阪環状線、名城線の形を文字盤にして、走る電車を短針と長針に見立てた時計。p5.jsで描いている

![p5.js](https://img.shields.io/badge/p5.js-1.x-ED225D) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6) ![React](https://img.shields.io/badge/React-18-087EA4) ![Vite](https://img.shields.io/badge/Vite-6-646CFF)

![黄緑の山手線、赤い大阪環状線、紫の名城線の内側に1〜12が並び、線路の上の電車が10時9分を指す画面](docs/screenshot.jpg)

## 目次

1. [時計の読み方](#1-時計の読み方)
2. [実行方法](#2-実行方法)
3. [操作](#3-操作)
4. [書き出し](#4-書き出し)
5. [構造](#5-構造)
6. [路線のデータ](#6-路線のデータ)

## 1. 時計の読み方

| 電車 | 役割 | 走る線路 |
| --- | --- | --- |
| 長い編成 | 長針。先頭が分を指す | 外側 |
| 短い編成 | 短針。先頭が時を指す | 内側 |

- 山手線の電車は、銀色の車体に黄緑のドア、黒い前面のE235系に寄せている
- 18時から6時までは夜の見た目になり、電車が前照灯をつける。パネルで昼か夜に固定できる
- 1〜12と先頭車は、中心から見て普通の時計と同じ角度にある。線路の形がいびつなので、間隔は場所によって変わる
- 山手線の中心は、大崎が6時の真下に来て、上下が路線の中央になる位置。ほかの路線は、線路からできるだけ離れた位置
- 駅名は、駅番号と4言語 (日本語、英語、中国語、韓国語) を入れた駅名標、4言語の併記、日本語だけの3通りから選べる
- 1〜12の表記は、算用数字、ローマ数字、漢数字、十二支、番線標、駅番号風の四角い枠、「駅の字」から選べる。「駅の字」は、その方向に一番近い駅の名前から1字ずつ取る
- 駅名と1〜12の書体は、角ゴシックと丸ゴシックから選べる
- 「立体」では、山手線を標高のある地形に載せて斜め上から見る。描画領域のドラッグで向きが変わる
- 立体の高さは強調している (初期値は30倍)。線路の高さは地面の標高で、高架や切り通しの実際の高さとは違う
- 「現在時刻」では、開いたときに1時間前から今の時刻まで走ってくる
- 「早回し」では、1周期で12時間が過ぎる

![暗い背景に山手線だけを大きく表示し、前照灯をつけた銀色の電車が10時9分を指す画面](docs/yamanote.jpg)

![濃淡のある地形の模型に山手線が載り、銀色の電車が10時9分を指す画面](docs/relief.jpg)

## 2. 実行方法

| コマンド | 内容 |
| --- | --- |
| `pnpm install` | 依存パッケージを入れる |
| `pnpm dev` | 開発サーバーを起動する |
| `pnpm build` | 型を検査してビルドする |
| `pnpm test` | テストを実行する |
| `pnpm check` | Biomeで検査する |
| `pnpm format` | Biomeで整形する |
| `pnpm knip` | 使っていないコードを探す |
| `node scripts/fetch-routes.mjs` | 路線のデータを取得し直す |
| `node scripts/fetch-terrain.mjs` | 標高のデータを取得し直す。路線のデータを使う |

## 3. 操作

| キー | 内容 |
| --- | --- |
| `Space` | 選んだ対象をランダムに変える |
| `H` | パネルを開閉する |
| `R` / `S` | 録画を開始 / 停止する |
| `P` | 画像を保存する |
| `D` | デバッグ表示を切り替える |
| `Ctrl+Z` / `Ctrl+Y` | 元に戻す / やり直す |

## 4. 書き出し

- 画像: 画面の縦横比のまま、短辺2160pxのJPG
- SVG: ざらつきは含まない。文字は、Noto SansやZen Maru Gothicなどが入っていない環境では別の書体になる
- 動画: 60fpsのMP4。録画中の時刻は録画したフレーム数から決めるので、描画が遅れても早送りにならない
- ループ録画: 「早回し」では12時ちょうどから始まり、継ぎ目なくつながる
- JSON: 画像・動画と同じ名前で保存する。読み込むと、書き出した瞬間 (動画では1フレーム目) の絵で止まる

## 5. 構造

```text
loop-line-clock/
├── docs/
├── output/                       - 書き出したファイルの置き場 (Git管理外)
├── scripts/
│   ├── fetch-routes.mjs          - 線形と駅の位置の取得
│   └── fetch-terrain.mjs         - 線路の標高と、地形の等高線の取得
└── src/
    ├── App.tsx
    ├── types/
    ├── constants/
    │   ├── palettes.ts
    │   ├── parameters.ts         - 初期値とランダムの範囲
    │   └── sliders.ts            - スライダーの範囲と説明
    ├── data/
    │   ├── routes.json           - 線形と駅の位置 (m)
    │   ├── terrain.json          - 山手線の標高と、5mごとの等高線 (m)
    │   └── stationNames.ts       - 駅番号と、英語・中国語・韓国語の駅名
    ├── core/                     - Reactに依存しない処理
    │   ├── railway.ts            - 線路の形、角度から位置への変換、画面の配置
    │   ├── geometry.ts           - 位置と範囲の型、文字盤の寸法
    │   ├── stationLabels.ts      - 駅名の大きさと、重ならない配置
    │   ├── stationPainter.ts     - 駅名と駅名標の描画
    │   ├── fonts.ts              - 言語ごとの書体
    │   ├── dialTime.ts           - 文字盤が指す時刻
    │   ├── dialRenderer.ts       - 平面の文字盤の描画
    │   ├── clockFace.ts          - 数字と針の描画
    │   ├── numerals.ts           - 1〜12の表記
    │   ├── relief.ts             - 立体の投影、標高、駅名の配置
    │   ├── reliefRenderer.ts     - 地形、線路、電車の立体の描画
    │   ├── trainPainter.ts       - 電車と前照灯の描画
    │   ├── appearance.ts         - 昼と夜の切り替えと、夜の色
    │   ├── clockSketch.ts        - p5の管理と書き出し
    │   ├── clock.ts              - 周期と、録画中の時刻
    │   ├── recorder.ts           - MP4の録画
    │   ├── palette.ts            - 色の割り当てと、1色からの生成
    │   ├── randomizer.ts
    │   ├── history.ts
    │   └── config.ts             - JSONの読み書きと、書き出しサイズ
    ├── state/                    - Jotaiのatom
    ├── hooks/
    ├── components/
    │   ├── sections/             - パネルの分類ごとの部品
    │   ├── drawers/              - ランダム対象の引き出し
    │   └── ui/
    └── utils/
```

## 6. 路線のデータ

線形と駅の位置は [OpenStreetMap](https://www.openstreetmap.org/copyright) から取得し、間引いて使っている

標高は [国土地理院の標高タイル](https://maps.gsi.go.jp/development/ichiran.html) から取得し、加工して使っている

駅番号はOpenStreetMap、外国語の駅名はOpenStreetMapとWikipediaの各言語版を照らし合わせて手で整えた。中国語は簡体字。実際の駅の看板の表記とは違うことがある

© OpenStreetMap contributors (ODbL)
