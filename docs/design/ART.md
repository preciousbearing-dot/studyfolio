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
| `src/img/art/shelf-walnut.webp` | Walnut shelf plank (1024 px) | Library style: Walnut shelf wood |
| `src/img/art/wall-linen.webp` | Linen wall (540 px) | Library style: Linen wall |
| `src/img/art/tex-green.webp` | Green linen texture (512 px tile) | Cover "Linen and brass"; wall "Green linen" |
| `src/img/art/tex-navy.webp` | Navy leather texture | Cover "Navy calf"; wall "Navy leather" |
| `src/img/art/tex-oxblood.webp` | Oxblood pebbled leather | Covers "Oxblood pebble" and "Marbled boards" (spine); wall "Oxblood" |
| `src/img/art/tex-marble.webp` | Marbled paper | Cover "Marbled boards"; wall "Marbled" |
| `src/img/art/tex-adire.webp` | Adire indigo cloth | Cover "Adire cloth"; wall "Adire" |
| `src/img/art/tex-suede.webp` | Cocoa suede | Cover "Stitched suede"; wall "Cocoa suede" |
| `src/img/art/brass-corner.webp` | Antique brass corner (transparent) | Cover "Linen and brass" |
| `tools/art/icon-foreground.png`, `tools/art/icon-background.png` | ART-05 app icon (432 px) | Launcher icons (`tools/make_icons.py` writes `android/res/mipmap-*`) |

The nine pictures above the icon were given on 18 December 2026 for 0.7.0 (shelf, wall and cover textures). The titles on
every cover are drawn in code (`shell/src/covers.tsx`); the nine drawn covers use no pictures at all.

All words and maths on the pictures (the notes in the exercise book, the pencil working, the names on the books) are
drawn in code (`shell/src/Scenes.tsx`), so they stay sharp. Their positions were measured on the pictures; if a picture
is replaced, measure again and run `tests/test_shell.py`.

The design canvas (all screens): https://claude.ai/artifact/V4y1b5ra8qRjzjr3CEmA5Y
