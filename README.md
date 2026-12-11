# Pulse — Practice Metronome

[日本語版](README.ja.md)

**Public beta · v0.9.3**

Pulse is a browser-based metronome for musicians practicing everything from steady timekeeping to complex rhythms. It is free to use and requires no account or installation. The interface and built-in Quick Guide are available in English and Japanese.

## Documentation

| Document | Purpose |
| --- | --- |
| [User Manual](docs/USER_MANUAL.md) | Complete operating instructions and settings reference. |
| [Technical Reference](docs/TECHNICAL_REFERENCE.md) | Architecture, timing, storage and release management. |

Read these documents on the GitHub repository; they are not part of the offline app.

## Features

| Feature | Description |
| --- | --- |
| Basic | 10–400 BPM, tap tempo, subdivisions, adjustable swing, four accent levels and selectable click sounds. |
| Pattern | Multi-bar sequences, changing meters and custom step accents. |
| Poly | Up to four independent tracks, polyrhythms, polymeters, phase adjustment, optional alignment guides, pan, mute and solo. |
| Practice Tools | Speed Trainer, Gap Click and Random Mute. |
| Presets | 15 factory presets, personal preset folders and JSON backup. |
| Focus | A simplified screen for focused practice. |
| PWA | Optional installation, offline use and experimental background playback. |

## Getting started

1. Open the published GitHub Pages site in your browser.
2. Set the tempo and press Play.
3. Open the **?** button to access the Quick Guide and try the built-in examples.
4. Use Settings to select English, Japanese or your system language.

## Installation

- **iPhone:** Open Pulse in Safari, tap Share and select Add to Home Screen.
- **Android and desktop:** Use the browser's installation option, if available.

Installation is optional. Offline launch requires a successful initial load and retained browser cache.

## Beta limitations

Hybrid playback attempts to continue audio in the background using finite, prepared audio. OS restrictions, media permissions, interruptions and the prepared audio duration can prevent playback from continuing. Brief timing discontinuities may occur when switching playback engines.

Wake Lock and offline functionality depend on browser support and HTTPS. Settings and personal presets are stored locally; export your presets as JSON before clearing website data or moving to another browser or device. Audio recording is not included.

## Development

Pulse has no runtime dependencies and requires no build service. Node.js is used for tests and release packaging.

```sh
npm test
npm run build
python3 -m http.server 8000
```

Open `http://localhost:8000/`.

To deploy, publish the repository root using GitHub Pages. Include `.nojekyll`, `index.html`, `sw.js`, `manifest.webmanifest`, `icons/` and `releases/`. Keep previous versioned assets for safe updates. Never modify an already published release directory; increment the version in `package.json`, `index.html` and `sw.js` and run the build before committing.

## Privacy and license

See [Privacy](PRIVACY.md) and [Changelog](CHANGELOG.md).

No open-source license has been selected yet. Public access does not itself grant a general license to redistribute or modify the source code.
