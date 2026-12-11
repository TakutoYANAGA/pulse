# Pulse — 技術リファレンス

[English](TECHNICAL_REFERENCE.md) · [README](../README.ja.md) · [ユーザーマニュアル](USER_MANUAL.ja.md)

**対象実装：PWA v0.9.4**。ソースコードに基づく内部仕様です。ブラウザのタイミング精度やOSの挙動を保証するものではなく、内部APIは変更される場合があります。

## 1. アーキテクチャ

Pulseは外部実行時依存関係のない静的Webアプリです。ES Modulesで状態管理・リズム規則・音声エンジンを実装します。Node.jsはテストと配布用ファイル生成に使用し、実行時に専用バックエンドは不要です。

```mermaid
flowchart TD
    UI[app.js / index.html] --> H[HybridPlayback]
    UI --> S[セッション・プリセット保存]
    H --> E[Engine / Web Audio]
    H --> C[ProgressiveCache]
    C --> W[Worker / WAV生成]
    W --> M[HTMLAudioElement]
    E --> R[Rhythm / Pattern / Poly / Practice]
    W --> R
```

| モジュール | 役割 |
| --- | --- |
| `app.js`, `index.html`, `style.css` | 状態・操作・DOM描画・ダイアログ・保存・更新UI |
| `rhythm.js` | Basic初期値、Subdivision、Swing、拍時間、発音パラメータ |
| `pattern.js` | 小節の生成・復元・構造変更・消去・発音走査 |
| `poly.js` | tick単位の周期・位相・イベントカーソル・ミキサー規則 |
| `practice.js` | 練習設定の検証、テンポ・Gap・確率消音、Audio Session要求 |
| `engine.js` | クリック音合成、Web Audioスケジューリング、位置キュー、割り込み復帰 |
| `hybrid.js` | Live/メディア切り替え、座標変換、再生許可取得、ライフサイクル |
| `buffered.js` | 発音タイムライン、PCM/WAV生成、マーカー検索、キャッシュキー |
| `progressive.js` | 段階的キャッシュ・キャンセル・診断 |
| `buffer-renderer.js`, `buffer-worker.js` | Worker通信・ローカル生成へのフォールバック |
| `presets.js`, `factory.js` | データ検証・スナップショット・統合・ネイティブ変換・内蔵サンプル |
| `i18n.js`, `quick-guide.js`, `mobile.js` | 表示翻訳・ガイド・端末初期値・Wake Lock |
| `sw.js`, `build-release.mjs` | オフラインシェル・バージョン別ファイル・リリース生成 |

## 2. タイミングモデル

Basic・Patternの拍時間は `D = 60/B × R/N` 秒（BはBPM、Rは基準音価の分母、Nは拍音価の分母）です。等分nの発音位置はk/n、Shuffleは[0, swing/100]、Dottedは[0, 0.75]です。隣接する位置の差にDを掛けて発音間隔を求め、最終境界は1とします。Patternはstep→beat→barの順で走査して反復します。`resizeBar` は公称Subdivision位置の一致に基づいて旧セルを保持します。

Polyでは4分音符あたり960 tick（PPQ）、BPMは常に4分音符基準です。パルス数n、音価の分母d、修飾倍率mのトラックiについて：

- 1パルスのtick数：`P = 960 × 4/d × m`（mは1、1.5、2/3）。
- Polymeter周期：`L_i = n_i × P_i`。
- Polyrhythm周期：全トラックで `L_i = n_reference × 960`。
- セルjの発音位置：`((j/n_i + phase_i/360) mod 1) × L_i`。
- 共通周期：`LCM(L_1, …, L_k)`、一定BPMでの秒数は `LCM / 960 × 60/B`。

同時発音ガイドは表示専用です。`alignmentGuides` は `slots` を `polyEvent` の正のGainで絞り、offsetをソートして1e-7 tick以内の一致をまとめ、周期内の正規化位置と参加トラック番号を返します。全一致は全トラック、部分一致は2トラック以上を条件とし、共通周期全体は展開しません。パルスマーカーの背後に独立SVGレイヤーを置き、ポインター操作を妨げず、関連する配置・消音設定が変化した場合だけ更新します。アニメーションフレームでは再計算しません。端末内の `alignmentMode` はプリセットおよび音源キャッシュキーから除外されます。Masterや練習機能による一時消音はガイドの判定対象外です。Polymeterでは非表示ですが、Focusでは選択した表示設定を維持します。

`PolyCursor` はセルごとに次の発音tickを保持し、その最小値をキャッシュします。`pop` で同時発音（許容誤差1e-7 tick）をまとめ、該当カーソルを更新します。巨大になり得る共通周期全体を展開しません。`seekAfter` は指定tickより厳密に後の発音へ移動します。テンポ変更時はtickと秒の対応の基準点を更新し、トラック位相を変えません。共通周期の表示秒数は現在のTrainer BPMで計算した値であり、将来のテンポ変化を積分した予測値ではありません。

## 3. 練習状態

0始まりの単位uはBasic・Patternで1小節、Polyで基準トラック1周期です。`practiceInfo` は1始まりの表示単位、BPM、Gapフラグ、Stopフラグを返します。間隔I、正の増分S、開始A、目標Zとして、段階q = floor(u/I)、最終段階K = ceil(abs(Z−A)/S)です。Repeatではq mod (K+1)、その他はqを用います。テンポはA + sign(Z−A) × min(abs(Z−A), q×S)を小数第2位に丸めた値です（Repeatでは折り返した段階を使用）。Stopでは折り返し前の段階がKを超えたとき停止します。Gapは有効時に `u mod (on+off) >= on` で消音します。Random Muteは `Math.random()` と確率/100を比較し、Basicは拍単位、Pattern・Polyはイベント単位で判定します。LiveとWAV生成で決定論的な乱数シードを共有していません。

## 4. Live Engine

`Engine.ready` はAudioContext（webkitAudioContextへのフォールバックあり）を作成または復帰させ、対応時に再生用Audio Sessionを要求し、クリックバッファをキャッシュします。`clickPCM` はナイキスト周波数未満の高調波と短いアタック・減衰包絡を使ってモノラルの正弦波・三角波・矩形波を合成します。

| 音色ID | 基本周波数Hz | 公称長さ秒 | 波形 |
| --- | ---: | ---: | --- |
| short | 1800 | 0.013 | 正弦波 |
| wood | 850 | 0.046 | 三角波 |
| beep | 1050 | 0.070 | 正弦波 |
| rim | 2300 | 0.025 | 三角波 |
| digital | 1400 | 0.035 | 矩形波 |
| cowbell | 560 | 0.085 | 矩形波 |

AudioContextごとに標準18組（6音色×3音高倍率）をキャッシュします。AudioBufferSourceNodeからGain、必要に応じてStereoPanner、Master Gainへ接続します。アクセント0/1/2/3はMute/Low/Normal/High、音高を変えるイベントの倍率は0.75/1/1.5です。BasicのSubdivisionは音高固定です。LiveのイベントGainにはMasterを含めず、出力ノードで一度だけ適用します。PatternはステップGain、PolyはトラックGain×セルGainとMute/Solo条件を適用します。Liveに明示的なリミッターはありません。

スケジューラーの実行間隔20ms、先読み85ms、初回先行時間40msです。UIタイマーではなく `AudioContext.currentTime` を発音時刻の基準にします。15msを超えて遅れた発音は省略し、直近の過去にある発音は現在+2ms以降に設定します。次の期限が100msを超えて遅れた場合は溜まった発音を連続再生せず停止します。位置・練習情報のキューは音声時刻で消化し、画面表示中にrequestAnimationFrameで描画します。これらの定数は制御方針であり、実測レイテンシや精度保証ではありません。

v0.9.2の復帰処理では、明示的操作時に古い・interrupted・closedのContextを必要に応じて再生成し、close完了は待ちません。`resume()` は1.8秒タイムアウトと競合させ、世代トークンおよびrunning状態を確認します。再生中にrunning以外へ変化すると停止します。停止中の非表示移行は復帰必要フラグを設定します。失敗時はpendingを解除し再操作を可能にします。Hybridの自動復帰はユーザー操作ではない場合があり、失敗の可能性は残ります。

## 5. Hybridと背景音源

HybridはLiveと有限長のHTMLAudioを制御します。Play操作時に短い無音PCMを使って再利用可能なメディア要素の再生許可取得を試みます（1.5秒タイムアウト）。許可は保証されず、`NotAllowedError` 時は許可済みフラグを解除します。音声設定変更でキャッシュを無効化し、700ms操作が落ち着いた後に生成を予約します。Master Mute・表示設定はキーから除外、Gain・該当リズム・練習設定・音源長を含めます。SwingはShuffle使用時のみキーに含まれます。LiveモードはWAV準備を行いません。

`ProgressiveCache` は1つのキーの最良エントリを保持し、重複要求を統合、古い処理をAbortControllerでキャンセルします。対応時はモジュールWorkerで生成し、失敗時などは協調的に処理を譲るローカル生成へフォールバックします。1回の生成処理で指定長未満の15・30・60・300秒の部分音源と最終音源を公開します。キャンセル済みジョブは結果を更新できず、利用可能な部分音源を保持する場合があります。PCM生成とメディア読み込みは別処理です。再生準備判定と要素の再利用によって切り替え遅延を抑え、手動切り替えボタンは最終準備完了時のみ有効になります。

`timeline` はLiveと共通のリズム計算から発音と単位マーカーを生成します。WAVは24,000Hz・ステレオ・符号付き16bitリトルエンディアンPCM、RIFFヘッダー44バイトです。1秒ブロックとクリック末尾の持ち越しバッファで合成し、等電力Pan、整数変換前のクリッピングを行います。クリック合成はキャッシュし、無音末尾の変換を省略します。Master Gainは焼き込み、Master Muteは焼き込みません。PCM容量は毎秒96,000バイト、5/10/15/30分で約28.8/57.6/86.4/172.8 MB（ヘッダー・一時バッファ・ブラウザ内コピーを除く）。Trainer Stopで短くなることがあります。無制限ストリーミングではありません。

`bufferPoint` はLiveの音楽座標（単位、小節・拍内割合、またはPoly tick）をマーカーからメディア秒数へ変換します。SpeedとGapが無効なら反復するBasic/Pattern位置やPoly共通周期内に折り返し、復帰用の単位・tickオフセットを保持できます。非反復の練習や非常に長い共通周期では準備済み音源が現在位置を含まないことがあります。`livePoint` は逆変換、`positionAt` はマーカー二分探索でBuffered表示位置を求めます。

非表示移行時は準備・読み込み中の処理をキャンセルし、利用可能な準備済み音源で切り替えを試みます。シーク後に `play()` を呼び、playing時にLiveを消音、開始成功後に停止します。切り替えは4秒タイムアウトを持ち、拒否時は可能な範囲でLive Gainを戻します。画面復帰時はメディアを維持しつつLive準備を試み、成功時に現在位置を逆変換してメディアを解放しLiveを開始します。失敗時はメディア再生・一時停止状態を保持してReturn to Liveを提示します。音源終了でセッション停止、`pagehide` でも再生停止します。許可取得と位相変換を行っても無音区間のない切り替えは保証できず、OSによる中断は残ります。

## 6. データと検証

`localStorage` のキー：

- `pulse-pwa-session-v1`：作業状態と端末環境設定。180msデバウンス、非表示・pagehide・更新前に保存。
- `pulse-pwa-library-v1`：個人プリセットライブラリ。検証後に書き込み、メモリ上のライブラリを更新。

プリセット形式は `pulse-pwa-presets` version 1です。`folders` と `presets` を持ち、各プリセットは `id`, `name`, `folder`, `favorite`, `lastUsed`（Unixミリ秒またはnull）, `state` を持ちます。snapshotには `defaults()` の項目と `mode`, `bars`, `poly`, `practice` を含め、UI・端末再生設定は除外します。セルは `level`（0〜3）と `volume`（0〜100）、小節は `denominator`, `subdivision`, `steps`（セルの二次元配列）、Polyは `timing`, `base`（0始まり）, `tracks` を持ちます。トラックはdenominator、modifier、sound、volume、pan、phase、mute、solo、cellsを保持します。練習設定はspeed、gap、random、start、target、increment、interval、on、off、probability、finishです。

`validateState` は数値範囲・構造を検証し、旧データのSwing省略を許容します。作業セッション復元の `restorePoly` はMute/Soloの同時ONをMute優先で正規化し、ミキサー操作は排他的ですが、検証自体は両フラグONを拒否しません。`validateLibrary` はID、同一フォルダ内の大文字小文字を区別しない名前一意性、文字数、全状態を確認します。Importは統合方式で、無効なファイルを拒否します。macOS版version 1変換はGain・Panの単位変換とApple基準時刻・Unixミリ秒の変換を行います。全PWA設定を可逆保存できるとは限らず、バックアップにはPWA形式を使用します。Factoryは固定IDのアプリ内データで、独立したコピーを返します。

言語選択は `navigator.language` または明示en/jaに基づき、DOM表示文字列だけを変換しデータ値は維持します。端末初期値はUAとタッチ情報に基づき、画面幅では判定しません。Wake Lockは有効時・画面表示中の再生時のみ要求し、OSによる解除があり得ます。診断ログはメモリ上の最大100行、UTC時刻で記録され、自動送信されません。

## 7. PWAとリリース管理

Manifestは相対start URL・scope（`./`）を使用し、GitHub Pagesのサブパスに対応します。`build-release.mjs` はルートのソースを `releases/<version>/` にコピーします。HTMLはバージョン付きJS/CSSを参照し、相対importとWorker URLも同一ディレクトリ内に解決されます。

`sw.js` はスコープ別キャッシュ `pulse-release:<scope>:<release>` を使用します。Install時はreload指定でHTMLを取得し、埋め込まれたリリース番号を検証、指定されたバージョン付きファイル・manifest・アイコンをキャッシュした後にHTMLを保存します。失敗時は候補キャッシュを削除します。Navigationには有効なキャッシュのHTMLを優先し、バージョン付き資産の要求は保持キャッシュも検索できます。Activate時は通常のキャッシュ作成順に直前のリリースを保持し、クライアントをclaimします。明示更新の `ACTIVATE_IF_ALONE` は要求元がスコープ内唯一のウィンドウか確認してskipWaitingします。他ウィンドウは閉じる必要があります。再生中の更新はUIで無効化します。HTMLには本体と独立した起動復旧操作があります。

**注意：** この説明書はリポジトリ上の文書であり、アプリのprecache対象ではありません。現行Service Workerはスコープ内navigationにアプリのHTMLを返すため、Pages上のMarkdownを別ページとして直接表示できるとは限りません。GitHubリポジトリ画面から閲覧してください。公開済みバージョンのディレクトリを上書きせず、古い利用者のため過去のファイルもホストに保持してください。

## 8. 開発と検証

```sh
npm test
npm run build
python3 -m http.server 8000
```

リポジトリのルートで実行しlocalhost:8000を開きます。Node標準テストランナーを使うためパッケージのインストールは不要です。リズム、Pattern、Poly、練習設定、プリセット、Factory、翻訳、端末設定、レンダラー、段階キャッシュ、再生許可取得、復帰、Trainer表示、更新シミュレーション等のテストがあり、`benchmarks/` に計測コードがあります。実機音声レイテンシやiOSのライフサイクルを保証するテストではありません。

アプリをリリースする際はpackage.jsonのversion、HTMLのリリース番号・参照パス、Service WorkerのRELEASEを更新してテストとビルドを行い、旧ディレクトリを保持し、`.nojekyll` を含むルートを公開します。実行モジュール追加時はビルドとprecacheの両リストを更新してください。初回読み込み、キャッシュ付き更新、オフライン起動、複数タブ、背景移行・復帰、他アプリ割り込み、Trainerテンポを対象実機で検証してください。文書のみの変更ではアプリのバージョン変更や再ビルドは不要です。

[ユーザーマニュアル](USER_MANUAL.ja.md) · [更新履歴](../CHANGELOG.md) · [プライバシー説明](../PRIVACY.md)
