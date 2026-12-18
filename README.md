# StudyFolio

An offline notebook for Android with a mathematics keyboard, made for solving school maths on a phone.

## What works
- A new look (0.6.0, test app): splash, welcome tour, new icon, and four themes (Forest, Midnight, Cocoa, Pure) in light or dark, from Settings > Appearance
- New maths engine for new notebooks (0.5.0, test): choose Maths engine > New engine (test) when making a notebook
- Keeping notebooks safe (0.4.0): save a copy to Google Drive, WhatsApp or email and open it again; a copy on the phone for each of the last 7 days; Recently deleted for 30 days
- Writing style: InkHand, Kalam (default), Patrick Hand, Caveat or Standard, from Settings or the Aa button on the page
- Notes stand on the blue ruled lines (fraction bars sit on the line; a Compact fractions option); text size smaller and larger
- Three maths keyboards to choose from in Settings: Classic, MathLive and Hybrid (Hybrid is the default)
- InkHand: handwriting and a virtual hand for notes (Settings > InkHand)
- A Phone tab that uses your own keyboard, with its suggestions and auto-correct
- Press and hold a note for Delete, Duplicate and Done
- Notebooks with their own pages, covers (including the Signature cover) and paper styles
- Tap anywhere to write; number your work left of the red margin line
- Structured maths keyboard (fractions, roots, powers, matrices, sets, trigonometry, calculus)
- Hold a note to move it, swipe to turn pages, double-tap to zoom, undo and redo
- Everything is saved on the phone and works without internet
- In-app updates with release notes, download progress and install
- The Android back button closes one layer at a time and asks before exiting

## Not built yet
Automatic backup to the cloud, handwriting and drawing, diagrams, voice typing, AI hints, a full check against the WAEC syllabus.

## Layout
`src/` the app (plain HTML, CSS and JavaScript) · `shell/` the new app shell (TypeScript + React) · `android/` Android settings and icons · `tools/` build scripts · `tests/` phone-sized browser test

## Install and release
1. Add four repository secrets: `STUDYFOLIO_KEYSTORE_B64`, `STUDYFOLIO_STORE_PASSWORD`, `STUDYFOLIO_KEY_ALIAS`, `STUDYFOLIO_KEY_PASSWORD`.
2. Every push to `main` builds a signed APK and publishes it to the `apk-latest` release. Every push to a `claude/...` branch builds the separate "StudyFolio Test" app and publishes it to the `apk-test` pre-release.
3. Installed apps notice every newer build by themselves. Before merging, update `version` and `notes` in `version.json`; the notes appear in the update pop-up.

Never commit the signing key or its password. If the key is lost, installed copies cannot be updated.
