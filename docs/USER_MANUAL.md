# Pulse — User Manual

[日本語](USER_MANUAL.ja.md) · [README](../README.md) · [Technical Reference](TECHNICAL_REFERENCE.md)

**Applies to PWA v0.9.4 (public beta).** This manual describes the implementation in that release, not the native macOS/iOS editions. Browser-dependent behavior is not guaranteed.

## 1. Getting started

Open Pulse in a browser. No account or installation is required. Choose Basic, Pattern or Poly, set BPM and press Play. Press the square Stop button to stop. The header opens the preset library, Quick Guide (?) and Settings. The Quick Guide can be read during playback; loading its examples requires stopping and confirmation. Focus hides detailed controls without changing the rhythm.

Install optionally through Safari's Share → Add to Home Screen on iPhone, or the installation option in a supporting browser. Offline use needs a successful initial load, service worker support and retained cache (normally HTTPS or localhost). Pulse does not record audio.

## 2. Tempo and transport

Enter BPM directly (10–400, up to two decimal places), use the integer slider, or press −/+ to change by 1 BPM. Double-click the slider to reset to 120. Tap repeatedly to estimate tempo: up to six taps are averaged, rounded to an integer, and a pause over two seconds resets the tap history. Master controls overall volume (0–100%, default 80%) and has a separate mute; double-click its slider to reset. Muting does not stop transport.

BPM reference and note value are separate. In Basic and Pattern, beat duration in seconds is `60 / BPM × reference denominator / beat denominator`. For example, at 120 BPM with quarter-note reference, eighth-note beats last 0.25 s; with eighth-note reference they last 0.5 s. Poly uses quarter-note BPM independently of this setting.

## 3. Basic

Open Rhythm to set beats per bar (1–32), note value, BPM reference and subdivision. Tap a beat to cycle Mute → Low → Normal → High → Mute; right-click cycles backwards. The initial 4/4 pattern has High on beat 1 and Normal elsewhere. Beat gains are independently adjustable in the mixer.

| Subdivision | Onsets within a beat (fraction) |
| --- | --- |
| None (1) | 0 |
| 2–8 divisions | k/n, k = 0…n−1 |
| Shuffle | 0 and Swing/100 |
| Dotted 3:1 | 0 and 0.75 |

Choose Shuffle to reveal Swing (50–80%, 0.1% slider). 50% is straight, 66.7% is approximately 2:1, 75% is 3:1. At 120 quarter-note BPM with quarter-note beats, 60% produces intervals of 300 and 200 ms. Double-click Swing to reset to exact 2/3 (displayed as 66.7%). Swing is shared by Basic and Pattern, not Poly. Dotted 3:1 is fixed, independent of Swing.

In Basic, Mute suppresses the entire beat including its subdivisions. Low/Normal/High change the beat click's pitch (not a separate gain multiplier); subdivision clicks retain their own sound and pitch. Individual beat gain affects both. During Live playback, changing the rhythm structure restarts the measure.

## 4. Pattern

Pattern repeats an ordered sequence of 1–32 bars. Each bar can have 1–16 beats, its own denominator and subdivision. BPM reference is shared across bars. Stop to add (+), duplicate, delete, reorder (arrows) or resize bars. New bars start as 4/4 with one onset per beat. Resizing preserves matching subdivision positions where possible; new subdivisions are muted by default.

Select a bar to edit it. Step Editor rows represent beats and columns represent subdivision onsets, not sustained notes. Tap a cell to cycle its accent and select it; Gain adjusts that cell (0–100%). The top beat display follows the playing bar; tapping its beat changes that beat's first step. Select the intended bar before editing the step grid. Accent/gain edits are allowed during Live playback.

Clear resets the whole sequence to one initial 4/4 bar after confirmation. Clear steps mutes all cells in the selected bar and resets their gains to 100%, preserving its structure. Both require stopping.

Example: load Odd Meter 7/8 for 2+2+3 (High at beats 1, 3, 5), or Alternating Meters for 4/4 followed by 7/8. At 100 BPM, quarter-note reference, these bars last 2.4 and 2.1 seconds respectively.

## 5. Poly

Create 1–4 tracks, each containing 1–32 pulses. Each ring shows a track; dots correspond to pulse accents and rotating hands show cycle position. Tap a dot or pulse button to cycle accent. Select the reference track to define the practice unit.

### Polyrhythm versus Polymeter

- Polyrhythm: all tracks occupy the same period, defined by the reference track's pulse count in quarter notes. With reference 4 and a second track of 3, at 120 BPM both repeat every 2 seconds; their pulses are 0.5 and 2/3 seconds apart. Note values/modifiers do not determine period in this mode.
- Polymeter: each track has its own period, determined by its pulse count and note value. With 5 and 7 straight quarter notes at 120 BPM, periods are 2.5 and 3.5 seconds. The common cycle is 35 quarter notes, or 17.5 seconds. The practice unit is the reference track period, not the common cycle.

```text
Polyrhythm (reference 4):
4 pulses  |x-----x-----x-----x-----|x
3 pulses  |x-------x-------x-------|x
Polymeter (same pulse duration):
4 pulses  |x--x--x--x--|x--x--x--x--|x...
3 pulses  |x--x--x--|x--x--x--|x--x...
```

In Polymeter choose half, quarter, eighth, sixteenth or thirty-second note, then Straight, Dotted (×1.5) or Triplet (×2/3). Phase (0–359°) delays pulse positions by that fraction of the track period, wrapping within the period; 90° is a quarter cycle. Stop before changing track count, pulse count, timing mode, reference, note value, modifier or phase.

Expand track details for sound, volume, pan (−100 left to +100 right) and per-pulse gains. Mute and Solo are mutually exclusive on each track; multiple tracks can be soloed. If any track is soloed, only unmuted soloed tracks sound. These mixer settings and pulse accents can be edited during Live playback. Common cycle displays the least common multiple of track periods and its duration at the current BPM.

### Alignment guides

In Polyrhythm, select Alignment guides in the Poly settings: Off, Full only (default), or All overlaps. Thin radial lines connect coincident configured audible pulses between rings. Full alignments are slightly brighter than partial ones. For 3:4 with zero phase, only the cycle head aligns; for 4:5:20, All overlaps displays eight shared positions, including the head. Phase, pulse accent/gain and track mute/solo/gain affect these guides. Master mute and temporary Gap Click/Random Mute suppression do not alter them. Guides remain visible in Focus according to the selected preference and are hidden in Polymeter. The preference is saved locally, not in presets, and can be changed during Live playback without changing the sound or prepared audio.

## 6. Sound and mixer

Six synthesized sounds: Short Click, Wood, Beep, Rim, Digital, Cowbell. Basic and Pattern share separate Beat and Subdivision sound/volume/mute controls (defaults Short Click at 40%, Wood at 80%). The preview button works while stopped. Poly has independent sound and volume per track (default 80%) and does not use the Beat/Subdivision mixer. Master applies to all modes. Pattern steps and Poly pulses use pitch ratios 0.75, 1, 1.5 for Low, Normal, High; Mute produces silence. Gain controls are separate from accents. Pan is stereo and depends on the output device.

## 7. Practice Tools

Configure while stopped. Tools may be combined. A unit is one bar in Basic/Pattern or one reference-track cycle in Poly. Each Pattern bar counts once regardless of its duration. The sequence begins with unit 1.

### Speed Trainer

Enable Speed Trainer, set Start BPM, Target BPM, BPM step and Every bars (units). It moves toward the target, including descending tempos. It clamps the final step to the target. Hold maintains the target; Stop plays one complete interval at the target and then stops; Repeat returns to the start after that interval. For example, 80→100, step 5, every 2 units gives 80,80,85,85,90,90,95,95,100,100, then the selected finish behavior. The displayed BPM follows playback, including Poly common-cycle duration; manual tempo editing and Tap are disabled during Trainer playback. Stopping restores the original configured BPM.

### Gap Click and Random Mute

Gap Click alternates On and Off units, beginning with On. It suppresses sound without stopping the musical clock. Random Mute independently drops a whole beat (including subdivisions) in Basic, or each event in Pattern and Poly. Probability 0% never drops and 100% drops all. Gap and random muting may combine; neither changes the timing grid. The random sequence in Live is not guaranteed to match prepared background audio.

## 8. Focus and shortcuts

Focus toggles the simplified practice view while keeping transport and rhythm display available. On a keyboard, Space toggles playback, T taps tempo, and Up/Down changes BPM by ±1. Shortcuts are ignored while an input, button, editable field or dialog has focus, or when modifiers/repeat are active. Trainer restrictions still apply.

## 9. Presets

Factory Presets contains 15 read-only examples in Basic, Pattern, Poly and Practice categories. Load replaces the working settings without changing the original; Copy to My Presets saves a separate editable copy in the selected folder. Quick Guide links to the same examples. Loading does not auto-play.

My Presets: enter a name and Save new; select a folder; use Load, the favorite star, delete, or the more menu for Overwrite, Rename/Move, Duplicate and ordering. Search by name or folder and filter by folder, favorites or recent use. Folder paths use `/` for hierarchy. Move or remove contained presets before deleting a folder. Names must be unique (case-insensitive) within a folder. Stop playback to load or overwrite a preset. The last loaded name is not an indication that later edits have been saved to it.

Export PWA JSON to back up the personal library, and Import to merge a backup (duplicates get new IDs and unique names; existing entries are not replaced). Factory examples are not exported. macOS export/import supports the native version-1 format with restrictions: export rejects Basic beat counts above 16, Basic Shuffle/Dotted, non-default Swing, separate Beat/Subdivision mute, or fractional Random Mute. Use PWA JSON for a lossless PWA backup; native conversion is not guaranteed to preserve every setting. The automatic working session is separate from personal presets and device preferences are not part of preset export.

## 10. Playback and Settings

| Setting | Behavior |
| --- | --- |
| Language | System (browser language), English or Japanese; unsupported languages fall back to English. |
| Playback engine | Live or experimental Hybrid; mobile/tablet defaults Hybrid, PC defaults Live, saved choice takes priority. |
| Session duration | Hybrid background audio: 5, 10, 15 or 30 minutes; default 10. |
| Show manual background button | Off by default; enables Use background audio now when preparation completes. |
| Background playback (Live) | Off by default. When enabled, attempts to keep Live playing while hidden; OS can interrupt it. |
| Keep screen awake | On by default; requests Wake Lock during visible playback where supported. |

Live schedules clicks in real time and allows edits without WAV generation. Hybrid starts in Live, prepares audio progressively (15, 30, 60, 300 seconds as applicable, then the requested duration) and attempts automatic switching when hidden. The media audio is finite and may end earlier in Trainer Stop mode. Returning to the foreground attempts to restore Live at the current musical position. If blocked, use Return to Live; while buffered or transitioning, editing is locked. Master mute is not baked into the WAV; master gain is. A short prepared prefix may be used before the full duration is ready. Do not assume uninterrupted playback or a full new session on every handoff, especially for non-repeating practice programs or long common cycles.

## 11. Troubleshooting

| Symptom | Action |
| --- | --- |
| No sound | Check master mute/gain, beat or track mute/gain, solo, Gap Click and Random Mute; try another sound/output. |
| No sound or animation after another audio app | Stop and press Play again. v0.9.2 attempts to rebuild a stale AudioContext on a gesture; OS interruptions may still prevent playback. |
| Background playback stops | Check Hybrid, preparation status and duration. Try the optional manual button before leaving. The OS may refuse playback even if ready. |
| Cannot edit | Stop for structural/practice changes, or Return to Live when buffered. |
| Update available | Stop playback and apply; close other Pulse tabs/windows if requested. |
| App cannot start | Use Check for update / Reload if the recovery screen appears. Back up presets before clearing site data. |
| Copy log fails | Settings → Playback diagnostics → Select all and system Copy, or Save TXT. |

Diagnostics retain the latest 100 events in memory; they use UTC timestamps and are not automatically uploaded. Copy before reloading. The application requests playback audio session where supported, but silent-switch behavior is device-dependent. Wake Lock and service workers require browser support; LAN HTTP may not provide them. See [Privacy](../PRIVACY.md).

## 12. Settings reference

| Parameter | Range / default |
| --- | --- |
| BPM | 10–400 / 120; numeric step 0.01, slider step 1 |
| Basic beats | 1–32 / 4 |
| Note value / BPM reference | 1/2, 1/4, 1/8, 1/16, 1/32 / 1/4 |
| Subdivision | 1–8 equal, Shuffle, Dotted 3:1 / 1 |
| Swing | 50–80% / exact 2/3 |
| Pattern bars / beats | 1–32 / 1–16 per bar |
| Poly tracks / pulses | 1–4 / 1–32 per track |
| Poly phase / pan | 0–359° / −100…100 |
| Gain controls | 0–100% |
| Trainer start / target | 10–400 / 80, 120 BPM |
| Trainer step / interval | 0.01–390 BPM / 1–128 units; defaults 5 / 8 |
| Gap On / Off | 1–128 each / 2, 2 |
| Random Mute | 0–100% / 30% |
| Personal library | Validation limits: 5,000 presets and 5,000 explicit folders; name 80 characters, path 160; import 20 MiB. Browser quota may be lower. |

[Technical Reference](TECHNICAL_REFERENCE.md) · [Changelog](../CHANGELOG.md)
