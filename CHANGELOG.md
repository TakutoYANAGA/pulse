# Pulse PWA v0.9.4

- Preserve Polyrhythm alignment guides in Focus mode according to the selected visibility preference.

# Pulse PWA v0.9.3

- Add optional Polyrhythm alignment guides: Off, Full only (default), All overlaps. Guides respect phase and configured pulse/track audibility.
- Keep guide preferences local and separate from audio and presets.

# Pulse PWA v0.9.2

- Recover Web Audio after external audio interruptions; bound resume waits and log context state.

# Pulse PWA v0.9.1

- Show the active Speed Trainer tempo in the BPM controls and Poly common-cycle duration, without changing the saved tempo.
- Disable manual tempo changes during trainer playback.

# Pulse PWA v0.8.17
macOS Pulse v1.1.3 の仕様と旧Web版 v0.6.2 の rhythm.js・クリック音色定義を基にした Basic・Pattern・Poly対応版。録音関連コード・サーバー依存なし。

## Macで試す
ZIPを展開し、ターミナルで `cd ~/Downloads/PulsePWA`、`python3 -m http.server 8000`。Safari/Chromeで http://localhost:8000/ を開く。file:// ではES ModulesやService Workerが動かない。終了は Ctrl+C。

## GitHub Pages
公開リポジトリのルートへこのフォルダの中身を配置し、Settings → Pages → Deploy from a branch → main / (root) を選択する。公開URLをSafariで開いて共有→ホーム画面に追加。相対パスを使うためプロジェクトサイトにも対応。HTTPSまたはlocalhostでService Workerが有効になる。LANのHTTPアドレスではオフライン機能は通常利用できない。

## 仕様
- BPM 10–400、直接入力は小数2桁、スライダー/Tapは整数。
- 1–32拍、分母とBPM基準は独立。10種類のSubdivision（旧Web版の位置定義を継承）。拍のMuteは裏拍も消音。
- 6音色、拍とSubdivisionの独立ミキサー、Master、拍別音量、Focus、下部固定Play/Tap。
- Web AudioのcurrentTimeで85ms先読み、20msごとに予約。再生中のテンポ・音色変更には先読み分の遅延がありうる。拍子・Subdivision変更は先頭へ戻る。Masterは出力Gainで即時反映。
- タイマー遅延やAudioContext中断時は停止し、意図しない自動再開をしない。ロック画面やバックグラウンド再生は保証しない。
- LocalStorageに設定を保存。音声データや個人情報の送信なし。キャッシュの削除でオフライン起動が失われることがある。
- Service Workerはバージョン単位の静的キャッシュ。更新版が待機中の場合、アプリのタブをすべて閉じて再度開く。公開時はCACHE名を更新すること。
- プリセットライブラリ対応。Basicの五連・七連は分数位置を保持するため旧Web版の計算を使用。

## Tests
Node.js 22: `npm test`（インストール不要）。実際の音声タイミング・PWAインストール・実機ブラウザ動作は別途確認。

## v0.2.0 Pattern
Basic / Pattern切替。最大32小節、各1–16拍、分母・Subdivisionを個別設定。BPM基準は共通。小節追加・複製・削除・左右移動は停止中のみ。再生中も編集小節の選択・アクセント・音量変更が可能。Step Editorは各セルをタップするとアクセントが変化し、そのセルのGainを編集できる。上部の拍ボタンは表示小節の表拍を編集する。Sound & Mixerの開閉状態を保存。

## v0.3.0 Poly
1〜4トラック、各1〜32発音点。Polyrhythmは基準トラックの拍数で共通周期を決定し、Polymeterは四分音符基準の960 PPQで各トラック独立の周期を決定する。NoteとStraight/Dotted/Tripletを独立選択。Phaseは各周期に対する角度。各トラックの音色、音量、Pan、Mute/Solo、各発音点のアクセントとGainを設定可能。構造とPhaseの変更は停止中のみ。BPM変更は次の未予約発音点から反映する。設定はLocalStorageに保存。共通周期の表示は位相ゼロを基準とする。

## v0.5.0 Practice Tools
- Speed Trainer: 開始・目標BPM、増減幅、間隔、Hold/Stop/Repeat。目標テンポでも指定小節数を再生してからStop。
- Gap Click: 指定小節数の発音・無音を交互に繰り返す。
- Random Mute: Basicは拍単位、Pattern/Polyは発音点単位。併用可能。
- Polyは基準トラック周期を練習単位にし、他のトラックの位相を保持する。設定は停止時のみ編集。
- 対応ブラウザでAudio Session APIのplaybackを指定。iPhone消音モードでの再生を意図するが実機未確認。他の音楽再生が停止することがある。バックグラウンド再生は保証しない。

## Preset Library (0.5.0)
ヘッダーの Presets から保存・ロード・上書き・複製・移動・削除・お気に入り・検索・最近使った項目・同一フォルダ内の並べ替えが可能です。フォルダは `/` 区切りで階層化できます。ライブラリは端末の localStorage に保存されます。定期的に Export PWA でバックアップしてください。Import JSON は既存のライブラリに追加し、重複名に連番を付けます。
macOS Native v1.1.3 の `pulse-native-presets` v1 JSON を読み込み、Export macOS で変換できます。Basic が17拍以上、Basic の Shuffle/Dotted、独立Mixer Mute、Random Muteの小数確率などNativeで表現できない設定を含む場合、macOS書き出しを拒否します。PWA専用形式は全設定を保持します。Nativeへの実際の読み込みは実機で確認してください。

## v0.5.1 Preset UI
Favorite star beside the name, trash icon at the top right (confirmation required), Load and a More button. More reveals overwrite, rename/move, duplicate and ordering. Folder and JSON actions are collapsible. Existing preset data is unchanged.

## v0.6.0 Mobile Polish
再生中のみ Screen Wake Lock を要求（ガイド内で切替、初期値ON）。停止・ページ非表示・終了時に解除。HTTPS/localhostかつ対応ブラウザが必要で、OSが拒否・解除することもある。バックグラウンドに移行すると停止し、復帰時に勝手に再開しない。消音モードは従来の Audio Session API 対応を維持し、実機確認が必要。
ガイドの Check for update から更新確認。更新が待機中なら Apply update が表示される（停止中のみ）。同じ公開パスの他タブ・PWAウィンドウがある場合は閉じてから実行。古い v0.5.1 からの最初の更新は従来どおり全タブを閉じて再度起動。更新はキャッシュのみ変更し、設定・プリセットのLocalStorageキーは保持。

## v0.7.0 Performance Optimization
- Cached band-limited click PCM buffers (six sounds, three accent pitches), prewarmed before playback; per-hit gain/pan and source cleanup retained. Timbre may differ slightly from oscillator playback.
- Poly cursor caches next tick and updates it in one pass. No common-cycle expansion.
- Wheel changes only old/new active dots; accent edits update existing SVG and buttons in place.
- Working session writes are debounced 180 ms, flushed on pagehide, hidden visibility and app update; explicit preset commits remain synchronous.
- `node benchmarks/poly.mjs` compares the original cursor with the optimized cursor in Node. Not a browser/audio benchmark.
- Tempo transition behavior is unchanged; immediate tempo rescheduling and shared track audio nodes deferred to avoid regressions. Browser audio and battery measurements still required.

### v0.8.0 UI refinement
Rhythm, Practice Tools and Sound & Mixer summaries; disabled practice settings are collapsed; Poly track mixer/phase and pulse gains are grouped; icon header and compact bar actions. Last loaded preset name is shown during the session (not a dirty-state indicator). Wake Lock distinguishes insecure HTTP from unsupported browsers. Audio engine and preset schema unchanged. Pending hardware checks: silent mode, subdivision sound switching, Wake Lock and audio stability.

### v0.8.1 Quality Assurance / experimental background playback
Settings → Background playback (experimental), OFF by default, persists locally. When enabled, hiding the document no longer explicitly stops an already playing engine. Audio Session playback is still requested; OS suspension, timer throttling, screen lock and standalone PWA restrictions can nevertheless interrupt playback. No automatic restart, silent audio workaround or native background permission is used. Closing/navigating away still stops playback. Wake Lock only applies in the foreground. The scheduler now drains visual/practice queues independently of animation frames, completes the trainer without animation frames, and safely stops on scheduling exceptions or excessive lateness. `npm test` includes simulated one-hour timing, maximum-density rhythms, background queue bounds, trainer completion, stall handling and live subdivision sound switching. These are simulated audio-clock tests, not hardware or real background playback measurements. Verify iPhone Safari and installed PWA separately over HTTPS.

### v0.8.2 Buffered playback (experimental)
Settings → Playback engine → Buffered. Choose 5/10/15/30 minutes. Press Play once to prepare, then again to start media playback with an explicit user gesture. Audio is generated locally as stereo 24 kHz/16-bit WAV, with the same rhythm, accents, sounds, phase, and practice rules. All sessions are finite (no media-loop gap); Trainer Stop may end earlier. Rhythm and master volume are fixed during preparation/playback, Master Mute remains available. Stop or Cancel prepared audio to edit. A 30-minute session requires about 173 MB of PCM plus browser overhead; try 5 minutes first. No upload or recording. iOS background/lock-screen playback is experimental and must be tested on device. Live remains the default and retains its background option.

### v0.8.3 Smart Buffer Cache
Buffered playback keeps a single generated WAV and its timing markers in memory after Stop or session completion. Same audio settings restart from the beginning with one Play gesture, without rendering again. Idle foreground settings changes schedule a render after 700 ms; if the buffer is still missing at Play, preparation completes and a second explicit Play is required as before. Old jobs are cancelled on audio-affecting changes; changing UI panels or Master Mute does not invalidate the buffer. Master volume is baked into the audio and does invalidate it. Cache is not persisted across reloads; Random Mute reuses the same realization until audio settings change. Live playback and background behavior are unchanged. Dynamic edits and automatic engine handoff are not implemented in this release.

## v0.8.4 — Dynamic Buffered (experimental)

While Buffered is playing, tempo, accents, sounds, gains, pan and mute/solo can be edited. After 700 ms without edits the replacement WAV is generated; the original media continues while rendering. The replacement is started muted and aligned to the same reference-bar index and musical offset, then replaces the old source. If autoplay is rejected, tap Apply audio update. Browser media seeking and audio-session behavior may cause a short gap or pause; sample-accurate switching is not guaranteed. If the equivalent position is beyond the new finite session, stop and restart to apply. No structural or Practice Tools changes during playback. Random Mute is regenerated with the WAV. Switching is deferred while hidden. Live and cached stop/start remain available.

## v0.8.5 — Hybrid Playback (experimental)

Select Hybrid in Settings. Live playback runs in the foreground; a worker prepares background audio. Automatic handoff is browser-dependent. If needed, tap Use background audio now before locking the screen. Handoff timing and iPhone behavior require device testing. Live and Buffered remain available.

### 0.8.6 Hybrid optimization
Hybrid and Live are the only selectable engines; previous Buffered preference migrates to Hybrid. Hybrid renders 15/30/60/300-second prefixes (where shorter than the target) in one PCM pass, preloads media and keeps the previous ready prefix while loading a longer one. Ready means the media reports canplay, not only that WAV generation finished. A short prefix can end before the target duration if the browser suspends the worker. Automatic handoff remains experimental; use the manual background audio button before leaving if needed. Settings → Playback diagnostics records the last 100 events for this page session. Copy the log after a failed handoff. No logs are transmitted. Random Mute is not synchronized between independent Live and WAV generators. Browser/device testing is required.

### 0.8.7 Media gesture priming / diagnostics
- On Hybrid Play, attempt to start a 100ms silent PCM WAV on the media element directly within the user gesture. Pause it and reuse that same element for the background WAV. This is experimental: Safari may still reject playback after replacing its source or hiding the page. If rejected, use the existing manual background button before leaving.
- Diagnostics distinguish WAV render, cache hit, media load, gesture priming, and handoff. Copy uses Clipboard API where available, with legacy copy and manual selection fallback; Save TXT is also available.
- Reusing the primed media element means replacing its source during progressive extension; readiness can temporarily drop while the new source loads. Live continues during this time.
- Node tests cover element identity and stale prime cancellation with a mock audio element, not actual Safari playback permission.

### 0.8.8 Stable manual handoff UI
- Show Use background audio now only when the completed target render is media-ready and Live is running. Shorter prepared prefixes remain eligible for automatic handoff. Return to Live is unchanged.

### 0.8.9 Pattern Clear / Swing / optimization
- Pattern Clear: 停止中に全小節を初期化（確認あり）、通常の4/4小節1つに戻す。Clear steps: 選択小節の全ステップをMute、Gainを100%に戻す。拍子・Subdivisionは維持。
- Shuffle選択時にSwing比率を50–80%で0.1%刻みに調整。50%は均等、66.7%は従来の三連シャッフル（内部初期値は200/3）。BasicとPatternで共通の値。Polyは対象外。ダブルクリックで初期値。Liveでは次の拍から適用。
- PWAプリセット・セッションにSwingを保存。旧プリセットは三連シャッフルに移行。macOS形式への変換は非標準Swingを拒否する。
- 音声設定が変わらないUI操作では先行生成を再予約しない。クリック表示は前後の拍・ステップだけを更新。WAV変換では無音末尾のサンプル変換を省略。
- Hybridのメディア許可・切り替え処理は変更していない。

### 0.8.10 Transport stability / refactor
- Fixed-height transport status and background action slot; intermediate WAV stages share one preparation label.
- Removed standalone Buffered controller and legacy dynamic replacement path; Hybrid and Live only.
- Avoid repeated control updates and hidden diagnostic textarea writes.

### 0.8.11 Compact transport
- Collapse empty status and unavailable action rows instead of reserving their height. Keep the unified preparation status and final-only manual background button.
- Playback engine unchanged.

### 0.8.12 Device defaults / optional manual handoff
- New sessions default to Hybrid on mobile (including tablets and desktop-UA iPad) and Live on desktop. Existing saved engine choices are retained. Device classification is heuristic.
- Settings → Show manual background button defaults off. Automatic handoff is unaffected; Return to Live remains visible when needed. Preference is local, not part of presets.

### 0.8.13 Release-safe updates
- Runtime JS, CSS and module workers are published under `releases/<version>/`, so different versions do not share their runtime URLs. Keep previous release directories when deploying updates; never overwrite the contents of a published release directory. Root source files are the editable originals. Run `npm run build` after updating the version in package.json, HTML release marker/URLs and sw.js; then run `npm test`. Deploy the entire directory, including `releases/`.
- Service Worker checks the HTML release marker and precaches the complete matching graph before activation. Failed installation leaves the old active release intact. Scoped caches keep the immediately previous version; legacy caches are left untouched for migration.
- Update available appears near transport; apply only when stopped, with other Pulse windows closed. Startup recovery is independent of module import and can check for an update without deleting presets/settings. Older broken builds do not contain the recovery screen: close all Pulse windows and reopen online, or use browser reload once if needed.

### 0.8.14 Localization
- Settings → Language: System, English, Japanese. The language preference is saved with the working session, not in exported presets. The language can be changed without restarting the audio engine. User-entered names and diagnostic logs remain unchanged. Some browser/OS-provided errors may remain in their original language.

### 0.8.15 Factory Presets
- Preset Library → Factory Presets contains 15 built-in examples in four groups. Load while stopped, or copy to the selected My Presets folder. Built-in examples are not stored or exported as user presets unless copied. Names and descriptions follow the UI language. No tutorial yet.

## v0.8.16 Quick Guide
ヘッダーの「?」から任意で参照できる日英対応ガイド。Basic、Pattern、Poly、Practice Tools、Focus・ショートカット、プリセット、インストール・背景再生の7項目を収録。Factory Presets全15種へ直接リンクする。サンプル読み込みは停止中のみ、確認後に現在の作業設定を置き換える。保存済みMy Presetsは変更しない。初回強制表示なし。ガイドはバージョン別オフラインキャッシュに収録。

## v0.8.17 Poly mixer fix
Mute and Solo are mutually exclusive on each track. Multiple tracks may still be soloed. Legacy conflicting settings are normalized with Mute taking priority.

## v0.9.0 Public beta
Public-facing bilingual README and privacy notice; versioned release assets. No audio engine changes.
