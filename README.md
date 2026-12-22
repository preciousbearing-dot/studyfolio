# StudyFolio

An offline notebook for Android with a mathematics keyboard, made for solving school maths on a phone.

## What works
- One app (0.8.9, stable and test app): Home with a greeting for the time of day, a bottom bar (Home, Library, School, Classroom) and a ＋ button for a new notebook or a quick page of rough work
- A Library of wooden shelves, one per subject: tap a notebook and it opens like a real book; hold it to rename it, change its cover, move it, arrange the shelves by dragging, save a copy or delete it
- Fifteen covers and a Library style (walls, woods, name plates, spacing); four themes (Forest, Midnight, Cocoa, Pure) in light, dark or auto
- The maths page: a free cursor, stacked, slanted and mixed fractions, powers, roots, the structured maths keyboard, hold a note to move, duplicate or delete it, undo and redo, pages and swipes
- An exercise-book page: a wide ruled page with a red margin and a numbering column, writing that never overlaps and wraps over lines, pinch zoom, a page that turns like paper, ruled, squared, graph, dotted or plain paper for each page, page titles, a rough-work line and the phone on its side (test app), ink colours with box, underline and highlight, InkHand writing
- Typing with the app's maths keys or any phone keyboard (Gboard, swipe, autocorrect); the Aa card for style, size, zoom and page turn
- Pages: see every page, add, copy, move or delete pages, Recently deleted pages for 30 days; a save dot, and a clear bar if saving ever fails
- Writing style Kalam (default), Patrick Hand, Caveat or Standard, and writing size
- School: SS1 to SS3 maths topics by term, ticked off as the class covers them
- Keeping notebooks safe: save a copy to Google Drive, WhatsApp or email and open it again; a copy on the phone for each of the last 7 days; Recently deleted for 30 days. Each page is saved on its own
- Notebooks from before 0.7 are kept for 30 days and can be saved or brought into the new app
- Everything works without internet; in-app updates; the Android back button closes one layer at a time and asks before exiting

## Not built yet
Adding files, the tutor, classes, automatic backup to the cloud, drawing, diagrams, voice typing, AI hints, a full check against the WAEC syllabus.

## Layout
`src/` the app (plain HTML, CSS and JavaScript) · `shell/` the new app shell (TypeScript + React) · `android/` Android settings and icons · `tools/` build scripts · `tests/` phone-sized browser test

## Install and release
1. Add four repository secrets: `STUDYFOLIO_KEYSTORE_B64`, `STUDYFOLIO_STORE_PASSWORD`, `STUDYFOLIO_KEY_ALIAS`, `STUDYFOLIO_KEY_PASSWORD`.
2. Every push to `main` builds a signed APK and publishes it to the `apk-latest` release. Every push to a `claude/...` branch builds the separate "StudyFolio Test" app and publishes it to the `apk-test` pre-release.
3. Installed apps notice every newer build by themselves. Before merging, update `version` and `notes` in `version.json`; the notes appear in the update pop-up.

Never commit the signing key or its password. If the key is lost, installed copies cannot be updated.
