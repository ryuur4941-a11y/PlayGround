# PlayGround

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/ryuur4941-a11y/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/ryuur4941-a11y/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/ryuur4941-a11y/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/ryuur4941-a11y/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/ryuur4941-a11y/PlayGround).
- 🛠️ [Check build runs](https://github.com/ryuur4941-a11y/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/ryuur4941-a11y/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/ryuur4941-a11y).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->

# EURO HAUL — European Trucking Simulator

5つのヨーロッパ都市（Rotterdam → Frankfurt → München → Wien → Milano）をめぐる、
ブラウザだけで遊べる本格3Dトラック配送シミュレーターです。

- **実在の道路ルート**: 5都市間を結ぶ約 **3,123 km** の走行ルートを事前生成して同梱
- **実在の地形と国境**: 標高タイルから作った地形、Natural Earth由来の国境・欧州ミニマップ
- **3Dトラック運転**: アクセル／ブレーキ／ステアリング、ウインカー、ホーン、ハイビーム、カメラ切替
- **配送キャリア**: 積み込み → 納品のミッション、期限、報酬、安全運転ボーナス、XP／レベル
- **HUD**: 速度計・制限速度標識・コンパス・実道路名／国コード・欧州全体ミニマップ
- **ローカル完結**: 実行時の外部通信なし。Three.js・フォント・地図データをすべて同梱

## 起動方法

ES Modules と import map を使っているため、`file://` ではなくローカルHTTPサーバー経由で開いてください。

```bash
cd /home/runner/work/PlayGround/PlayGround
python3 -m http.server 8000
# ブラウザで http://localhost:8000 を開く
```

Node.js がある場合は `npx serve .` などでも起動できます。ビルド作業や `npm install` は不要です。

### 操作

| 操作 | キー |
| --- | --- |
| アクセル / ブレーキ・バック | `W` / `S` または `↑` / `↓` |
| ステアリング | `A` / `D` または `←` / `→` |
| ウインカー（左 / 右） | `Q` / `E` |
| ホーン | `H` |
| カメラ切替（チェイス / ワイド / サイド / コックピット） | `C` |
| ハイビーム | `F` |
| 車線に復帰 | `R` |
| ハンドブレーキ | `Space` |
| 一時停止 / メニュー | `Esc` |

タッチ操作にも対応しています（画面下部のステアリング、ペダル、ユーティリティボタン）。
メニューでは `Enter` で求人一覧を開けます。

## ゲーム内容

- **キャリアモード**: 都市間の配送案件を選び、積み込み場で停車して積み込み、目的地の配送エリアで停車して納品。
  走行距離は実道路のkm、期限・報酬・XPもその距離に応じて計算されます。
- **フリードライブ**: 現在の都市から自由に走行。
- **ガレージ**: 保存した所持金でトラックのペイントを変更。
- **設定 / ヘルプ**: サウンド、ボリューム、ステアリング感度などを変更。
- 進行状況（所持金、XP、配送回数、総走行距離、現在都市、設定）は `localStorage` に保存されます。

### 世界のスケールについて

ヨーロッパ全体をブラウザで走れる大きさに圧縮しています。

- 水平方向: 実距離の約 **1 / 115.6**（`MAP_META.scale = 0.00865`、1ワールドメートル ≈ 実115.6 m）
- 垂直方向: 実標高の **1 / 55.6**（`MAP_META.elevScale = 0.018`）
- ルート長: 22,452ワールドm、標本間隔 6 m（`MAP_META.ds = 6`）、全72道路セクション
- ルート上に10か所の休憩所（RASTSTÄTTE）、都市ごとの配送ヤードとランドマークを配置

地形・道路・建物・標識は実際の緯度経度・標高・道路名を由来としますが、
記号化・デフォルメされたゲーム世界です。ナビゲーションや実運転には使用しないでください。

## データ出典とライセンス

同梱の `js/map-data.js` と `js/europe-map.js` は、以下のオープンデータを事前処理して生成したものです。
**ゲーム実行時に外部サーバーへアクセスする必要はありません。**

| データ | 出典 | ライセンス / 備考 |
| --- | --- | --- |
| 道路ルート・道路番号／名称・都市間距離 | [OpenStreetMap](https://www.openstreetmap.org/) contributors のデータを [OSRM](https://project-osrm.org/)（demo server）で経路計算 | OSMデータ: **ODbL 1.0**（© OpenStreetMap contributors）。OSRM: BSD-2-Clause |
| 標高・地形グリッド | [Mapzen / AWS Open Data Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（Terrarium PNG, zoom 7）。主に NASA SRTM をはじめとする地形データ | タイル提供元のオープンライセンスに従う。SRTM は NASA の公開データ |
| 国境ポリゴン・ミニマップ用国形状 | [Natural Earth](https://www.naturalearthdata.com/) 1:50m Admin 0 – Countries | Public Domain |
| 3D描画 | [Three.js](https://threejs.org/) r180（`vendor/three.module.min.js`, `vendor/three.core.min.js`） | MIT License（`vendor/THREE-LICENSE.txt`） |
| フォント | Barlow Condensed, Inter（`assets/fonts/` に同梱の woff2） | SIL Open Font License 1.1 |
| 車両・建物・テクスチャ・サウンド | 本プロジェクト内で Canvas / Web Audio API により生成 | ― |

### 地図データの構成

- `js/map-data.js`
  - `MAP_META`: 基準緯度経度（48.5°N, 10.5°E）、スケール、ルート長、標本間隔、出典表記
  - `ROUTE_POINTS` / `ROUTE_ELEV`: ルート中心線（ワールド座標）と標高
  - `ROUTE_LEGS`: 5区間の実道路距離（Rotterdam–Frankfurt 454.7 km、Frankfurt–München 393.3 km、
    München–Wien 403.4 km、Wien–Milano 830.1 km、Milano–Rotterdam 1,041.2 km、合計約 3,123 km）
  - `ROUTE_SECTIONS`: OSRM steps 由来の道路参照番号・道路名・国コード（72区間）
  - `ROUTE_CITIES`: 5都市の緯度経度・ルート上の位置・配送会社情報
  - `TERRAIN`: Terrariumタイルから生成した標高グリッド
- `js/europe-map.js`
  - `MAP_WORLD`: 欧州ミニマップの表示範囲
  - `EUROPE_COUNTRIES`: Natural Earth由来の国コード・国名・ポリゴン列

ゲーム内の道路名、制限速度（国別の自動車道制限を基準に、市街地付近は80 km/h）、
道路番号、ミニマップ上の現在位置・目的地ハイライトは、この事前生成データを参照しています。

### 謝辞

- © OpenStreetMap contributors
- OSRM (Project OSRM)
- Mapzen / AWS Open Data Terrain Tiles、NASA SRTM ほか地形データ提供者
- Natural Earth
- Three.js および Barlow Condensed / Inter フォントの作者

## ファイル構成

```
index.html            画面構造・HUDマークアップ
css/style.css         UI / HUD / レスポンシブスタイル
js/main.js            ゲーム進行、入力、カメラ、HUD更新、シミュレーション
js/world.js           実道路ワールド、地形、都市、休憩所、標識、交通、環境
js/truck.js           3Dトラック（トレーラー、ライブリー、ライト）
js/hud.js             スピードメーター、コンパス、欧州ミニマップ描画
js/jobs.js            実距離ベースの配送案件生成・報酬計算
js/views.js           メニュー・モーダル・ジョブカード HTML
js/audio.js           Web Audio API によるエンジン音・効果音
js/config.js          設定定数（道路寸法、都市、制限速度など）
js/map-data.js        事前生成したルート・標高・地形・都市データ
js/europe-map.js      事前生成した国境ポリゴン
vendor/               Three.js 本体とライセンス
assets/fonts/         同梱フォント
```
