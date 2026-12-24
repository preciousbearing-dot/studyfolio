# Faults of the app found by the topics

His word, 24 December 2026: Claude Duet writes all 34 topics first. Whatever is found wrong in the app on the way is **only collected here**, and mended in one go, as one update, when the last topic is done. Then School and Amani are talked over. No topic goes into the app before that.

Each entry: what goes wrong, found in which topic, and whether it was seen happening. What 0.29.3 mended is not here (its CHANGELOG entry).

| # | What goes wrong | Found in | Seen |
|---|---|---|---|
| 1 | **Numbers with a base cannot be read.** `213_4 = 103_6` and `1011_2` are skipped by Check my working, and an answer like `44_5` cannot be marked: only 30 of the 115 answers of Number bases mark themselves. The largest one so far. | Number bases | yes |
| 2 | **"To 2 significant figures" is not used in marking.** The question is read (`sf` in `engine/marking.js`), then nothing uses it; decimal places work. | Fractions, decimals | in the code |
| 3 | **≈ beside a percentage** is held too tightly: `0.046/3.846`, then `≈1.2%`, is called not equal. | Fractions, decimals | yes |
| 4 | **A length found from s² + s² = 10²:** `s = √50` is called a lost answer, though the same is passed after `c² = 3² + 3²`. | Surds | yes |
| 5 | **Pictures in a lesson are told in words, not drawn** (`pic` in the form; LSN-04, LSN-05). No topic uses one yet; the geometry, graph and statistics topics (16 to 31, 34) will need them. | the form | known |
| 6 | **The checker does not see how a topic looks.** Log bases and bar numbers were drawn wrong while it said PASSED. Each topic is drawn by hand until then. | Logarithms | yes |

## Still to read, word for word
The lessons of Logarithms (but for what, tables, bars, calcs, change), Surds, Number bases, and Fractions and decimals. Read in full: Indices.
