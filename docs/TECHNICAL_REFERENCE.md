# Pulse — Technical Reference

[日本語](TECHNICAL_REFERENCE.ja.md) · [README](../README.md) · [User Manual](USER_MANUAL.md)

**Implementation baseline: PWA v0.9.4.** This is a source-level description, not a guarantee of browser timing or OS behavior. Internal interfaces may change.

## 1. Architecture

Pulse is a static, dependency-free browser application. ES modules implement the working state, rhythm rules and audio engines. Node.js is used for tests and release packaging, not runtime. No application backend is required.

```mermaid
flowchart TD
    UI[app.js / index.html] --> H[HybridPlayback]
    UI --> S[Session and preset storage]
    H --> E[Engine / Web Audio]
    H --> C[ProgressiveCache]
    C --> W[Worker / WAV renderer]
    W --> M[HTMLAudioElement]
    E --> R[Rhythm / Pattern / Poly / Practice]
    W --> R
```

| Module | Responsibility |
| --- | --- |
| `app.js`, `index.html`, `style.css` | State, controls, DOM rendering, dialogs, transport, persistence and update UI |
| `rhythm.js` | Basic defaults, subdivisions, swing, beat duration and event parameters |
| `pattern.js` | Bar construction, restoration, resizing, clearing, event traversal |
| `poly.js` | Tick-domain periods, phase, event cursor, mixer rules |
| `practice.js` | Practice validation, unit-based tempo/gap, probabilistic drop, audio session request |
| `engine.js` | Click synthesis, Web Audio scheduling, position queues, interruption recovery |
| `hybrid.js` | Live/media handoff, coordinate conversion, media priming, lifecycle |
| `buffered.js` | Offline event timeline, PCM/WAV generation, marker lookup, cache key |
| `progressive.js` | Staged cache, cancellation, diagnostics |
| `buffer-renderer.js`, `buffer-worker.js` | Worker transport and local fallback |
| `presets.js`, `factory.js` | Validation, snapshots, library merge, native conversion, factory data |
| `i18n.js`, `quick-guide.js`, `mobile.js` | Display localization, guide data, device defaults, Wake Lock |
| `sw.js`, `build-release.mjs` | Offline shell, versioned assets and release build |

## 2. Timing model

Basic and Pattern use beat duration `D = 60/B × R/N` seconds, where B is BPM, R the reference denominator and N the beat denominator. Subdivision offsets are fractions of D. Equal subdivision n uses offsets k/n; Shuffle uses [0, swing/100]; Dotted uses [0, 0.75]. Consecutive event intervals are the difference of adjacent offsets times D, using 1 for the final boundary. Pattern traverses step → beat → bar and wraps the sequence. `resizeBar` matches nominal subdivision offsets when preserving cells.

Poly uses 960 pulses per quarter note (PPQ) and quarter-note BPM, independent of Basic/Pattern's reference. For track i with pulse count n, denominator d and modifier m:

- Pulse duration in ticks: `P = 960 × 4/d × m`, with m = 1, 1.5 or 2/3.
- Polymeter period: `L_i = n_i × P_i`.
- Polyrhythm period for every track: `L_i = n_reference × 960`.
- Cell j onset offset: `((j/n_i + phase_i/360) mod 1) × L_i`.
- Common cycle: `LCM(L_1, …, L_k)`; seconds at constant BPM: `LCM / 960 × 60/B`.

Alignment guides are display-only. `alignmentGuides` filters `slots` by positive `polyEvent` gain, sorts offsets, groups coincidences within 1e-7 ticks, then returns normalized cycle fractions and participating track indices. Full mode requires every track; All mode requires at least two. No common-cycle expansion is performed. The SVG guide layer is behind pulse markers, ignores pointer events, and is updated only when relevant geometry or configured audibility changes; animation frames do not recalculate it. The local `alignmentMode` preference is excluded from preset snapshots and audio cache keys. Master and temporary practice suppression are not part of the guide mask. Polymeter suppresses the display; Focus preserves the selected guide visibility.

`PolyCursor` keeps one next-event cursor per cell and caches the minimum next tick. `pop` groups coincident events (tolerance 1e-7 ticks) and advances their cursors. It does not materialize the potentially very long common cycle. `seekAfter` advances each cursor strictly beyond the supplied musical tick. Tempo changes re-anchor tick-to-time mapping, rather than changing track phase. The displayed common-cycle duration is evaluated at the current Trainer BPM, not a prediction integrating future tempo changes.

## 3. Practice state

Zero-based unit u represents a bar in Basic/Pattern or a reference track period in Poly. `practiceInfo` returns one-based display unit, BPM, gap flag and stop flag. Let interval I, step S > 0, start A, target Z. Stage q = floor(u/I), final stage K = ceil(abs(Z−A)/S). Repeat uses q mod (K+1); other modes use q. Tempo is A + sign(Z−A) × min(abs(Z−A), q×S), rounded to two decimals (using wrapped stage for Repeat). Stop becomes true when the unwrapped stage exceeds K. Gap is `u mod (on+off) >= on` when enabled. Random Mute uses independent `Math.random()` comparisons against probability/100: one decision per Basic beat or per Pattern/Poly event. The Live and rendered timelines do not share a deterministic RNG seed.

## 4. Live Engine

`Engine.ready` creates or resumes AudioContext (including webkitAudioContext fallback), requests playback audio session if available and caches click buffers. `clickPCM` synthesizes mono sine, triangle or square clicks using harmonics below Nyquist and a short attack/decay envelope. Six sound specifications (frequency Hz, nominal duration s, waveform):

| ID | Hz | Seconds | Waveform |
| --- | ---: | ---: | --- |
| short | 1800 | 0.013 | sine |
| wood | 850 | 0.046 | triangle |
| beep | 1050 | 0.070 | sine |
| rim | 2300 | 0.025 | triangle |
| digital | 1400 | 0.035 | square |
| cowbell | 560 | 0.085 | square |

Each AudioContext caches up to 18 standard combinations (six sounds × three pitch ratios). Voices are AudioBufferSourceNodes with gain and optional stereo panner, routed through master gain. Accent levels 0/1/2/3 mean mute/low/normal/high; pitched events use 0.75/1/1.5 multipliers for levels 1/2/3. Basic subdivision pitch is fixed. Per-event gain excludes the master factor in Live scheduling; master gain is applied once at the output node. Pattern uses per-step gain; Poly uses track gain × cell gain and its mute/solo mask. No explicit limiter is implemented in Live.

Scheduler interval is 20 ms, look-ahead horizon 85 ms, initial lead 40 ms. It uses `AudioContext.currentTime`, not UI timers, for event times; late events beyond 15 ms are skipped and events scheduled in the near past are clamped to now+2 ms. If the next deadline is over 100 ms late it stops instead of emitting a backlog. Visual position and practice info queues are drained by audio time; requestAnimationFrame paints only when visible. These constants are scheduling policy, not measured latency or a precision guarantee.

v0.9.2 recovery: explicit gestures rebuild a stale/interrupted/closed context when needed; close is not awaited. `resume()` is raced against 1.8 s timeout and checked against the generation token and actual running state. Non-running state while playing stops the engine. Leaving while idle marks recovery needed. Failures clear pending state so a later Play can retry. Automatic Hybrid return is not necessarily a user gesture and may still fail.

## 5. Hybrid and background rendering

Hybrid is a controller over Live and finite HTMLAudio media. It starts Live and attempts authorization of a reusable media element during the Play gesture using a short silent PCM clip (1.5 s priming timeout). Authorization is best effort; `NotAllowedError` invalidates the recorded authorization. Audio-affecting changes invalidate the cache and schedule preparation after 700 ms of inactivity. Master mute and display preferences are excluded; gain, relevant rhythm, practice configuration and duration are included. Swing only affects the key when Shuffle is used. Live mode avoids preparing WAVs.

`ProgressiveCache` stores the best entry for one key, joins duplicate jobs and cancels stale work via AbortController. The renderer runs in a module Worker when possible; fallback is local rendering with cooperative yields. One render publishes prefixes at 15, 30, 60 and 300 seconds below the target, followed by the final result. A cancelled job cannot publish a newer entry; a usable prefix may survive cancellation. Media loading is separate from PCM generation. Readiness checks and cached media reuse reduce handoff delay; only full preparation enables the optional manual background action.

The offline `timeline` uses the same rhythm primitives as Live, yielding click events and unit markers. The renderer uses 24,000 Hz stereo signed 16-bit little-endian PCM in RIFF/WAV (44-byte header), mixes one-second blocks with a short carry buffer for tails, uses equal-power pan and clips before integer conversion. It caches synthesized clicks and skips conversion of untouched trailing samples. Master gain is baked in; Master Mute is not. Raw PCM costs 96,000 bytes/s: 5/10/15/30 min ≈ 28.8/57.6/86.4/172.8 MB, excluding header and temporary/browser copies. Trainer Stop may shorten output. This is not streaming or unbounded background playback.

`bufferPoint` maps a Live transport coordinate (unit, bar/beat fraction or Poly tick) to media time with markers. When Speed and Gap are disabled, repeating Basic/Pattern positions or Poly common-cycle positions may be rebased; unit/tick offsets are retained for reverse mapping. For non-repeating practice or a very long common cycle, the prepared file may not cover the current position. `livePoint` reverses the mapping; `positionAt` drives buffered visuals via marker binary search.

On hide, Hybrid cancels pending preparation/loading and attempts handoff with the available ready entry. It seeks and calls `play()`, silences Live on media playing, then stops Live after successful startup. The handoff has a 4 s timeout; rejection restores Live gain where possible. On return, it attempts to ready Live while media continues, then maps the media time, releases media and launches Live. Failure retains the existing media/paused state and offers Return to Live. Media ending stops the session. `pagehide` stops active playback. Neither authorization nor phase mapping guarantees gapless switching; system suspension can interrupt any step.

## 6. Data and validation

`localStorage` keys:

- `pulse-pwa-session-v1`: working state and preferences; debounced 180 ms, flushed on hide/pagehide and before update.
- `pulse-pwa-library-v1`: personal preset library; writes validated before replacing the in-memory library.

Preset format is `pulse-pwa-presets`, version 1. Library contains `folders` and `presets`; each preset has `id`, `name`, `folder`, `favorite`, `lastUsed` (Unix ms or null), and `state`. Snapshot contains the fields returned by `defaults()` plus `mode`, `bars`, `poly`, `practice`. It excludes UI and device playback preferences. Cells contain `level` (0–3) and `volume` (0–100). Bars contain `denominator`, `subdivision`, `steps` (2D cells); Poly contains `timing`, zero-based `base`, `tracks`, each with denominator, modifier, sound, volume, pan, phase, mute, solo, cells. The practice object contains speed, gap, random, start, target, increment, interval, on, off, probability, finish.

`validateState` checks numeric ranges and structure; absent Swing is accepted for older snapshots. `restorePoly` normalizes simultaneous mute/solo to mute when restoring the working session. Mixer toggles enforce mutual exclusion; validation itself does not reject both flags. `validateLibrary` checks IDs, case-insensitive folder/name uniqueness, length limits and all states. Imports merge rather than overwrite; invalid files are rejected. Native version-1 conversion scales gain/pan values and converts last-used timestamps between the Apple reference epoch and Unix milliseconds. Native format is not lossless for all PWA settings; use PWA format for archival backup. Factory presets have stable IDs, are kept in application code and returned as independent copies.

Language selection uses browser language (`navigator.language`) or explicit en/ja; localization targets DOM display strings, not data values. Device defaults use UA/touch information, not viewport width. Wake Lock is requested only for visible playback when enabled, and can be released by the OS. Diagnostics are a bounded 100-line in-memory log with UTC timestamps; no automatic transmission.

## 7. PWA and release lifecycle

The manifest uses relative start URL and scope (`./`), suitable for a GitHub Pages project path. Root source files are copied by `build-release.mjs` into `releases/<version>/`. The HTML references the versioned JS/CSS; their relative imports and Worker URLs resolve in the same directory.

`sw.js` uses a scope-specific cache named `pulse-release:<scope>:<release>`. Install fetches the shell with reload policy, checks the embedded release marker, caches listed versioned assets plus manifest/icons, then stores the shell. Failed installation deletes the candidate cache. Navigation uses the active cached shell first; requests for versioned assets can search retained scoped caches. Activation retains the prior scoped release cache under normal cache creation order and claims clients. Explicit update sends `ACTIVATE_IF_ALONE`; the worker checks that the requester is the only scoped window before skipWaiting. Other windows must be closed. The UI blocks updates during playback. The HTML includes independent boot recovery controls.

**Important:** the manual files are repository documents, not part of the app precache. The active Service Worker handles navigation under its scope with the app shell; read documentation on GitHub's repository interface rather than assuming Pages serves Markdown as a separate navigable page. Do not overwrite an already deployed version directory. Keep prior version assets on the host for old clients.

## 8. Development and tests

```sh
npm test
npm run build
python3 -m http.server 8000
```

Run from the repository root; open localhost:8000. No package installation is needed for the built-in Node test runner. Tests cover rhythm, pattern, poly, practice, presets, factory, localization, mobile, rendering, progressive cache, media priming, recovery, trainer display and update simulation; benchmarks are in `benchmarks/`. These are not physical audio latency or real iOS lifecycle tests.

For an application release, update package.json version, HTML release marker/asset paths and service worker RELEASE; run tests and build, preserve old directories, and publish the root including `.nojekyll`. If adding runtime modules, update both the build and precache lists. Verify initial load, cached update, offline launch, multiple tabs, background/foreground transitions, media interruption and trainer tempo on actual target devices. Documentation-only edits require no new app version or runtime build.

See [User Manual](USER_MANUAL.md), [Changelog](../CHANGELOG.md) and [Privacy](../PRIVACY.md).
