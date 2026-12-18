# StudyFolio artwork

Precious generated these pictures himself from the briefs in `IMAGE_PROMPTS.md` and gave them to the project on
18 December 2026 for use in StudyFolio and in this public repository. They are not from a stock library.
Do not reuse them in other projects without his permission.

| File | Brief | Used on |
|---|---|---|
| `src/img/art/book.webp` | ART-01 gold book (trimmed, 960 px wide) | Splash |
| `src/img/art/desk.webp` | ART-02 exercise book on the desk | Welcome tour, slide 1 |
| `src/img/art/hand.webp` | ART-03 student's hand with pencil | Welcome tour, slide 2 |
| `src/img/art/books.webp` | ART-04 three notebooks | Welcome tour, slide 3 |
| `tools/art/icon-foreground.png`, `tools/art/icon-background.png` | ART-05 app icon (432 px) | Launcher icons (`tools/make_icons.py` writes `android/res/mipmap-*`) |

All words and maths on the pictures (the notes in the exercise book, the pencil working, the names on the books) are
drawn in code (`shell/src/Scenes.tsx`), so they stay sharp. Their positions were measured on the pictures; if a picture
is replaced, measure again and run `tests/test_shell.py`.

The design canvas (all screens): https://claude.ai/artifact/V4y1b5ra8qRjzjr3CEmA5Y
