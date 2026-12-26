# The demonstration table: the first sample
A sheet from an exercise book, folded in time with her recorded words in Indices, `what`, board 1. A sample for him to judge (26 December 2026); nothing of it is in the app.
- `paper.py OUT WIDTH SAMPLES from to fps [part parts]` makes the frames (Blender 5.3 as a Python module: python 3.13, `pip install bpy`). Every frame follows from the time alone. Made with `656 14`, 2.7 to 12.6 s and 16.2 to 18.7 s at 20 a second, about 16 minutes on 4 cores. The background is see-through and the shadow is real, so it can lie on any board.
- How a fold works: `bend` rolls the moving half over a wide arc that tightens to a crease; `PILE` is the height of the pile, so each fold is thicker, and the crease is placed so that the edges meet. A sixth fold gives a little and springs back.
- `cap.py` films the real board (`src/js/board.js`) with the frames under her pen; it reads `tests/test_board.py` and needs `. tools/pw_env.sh`.
- For the app: 250 frames are 6 MB as pictures, too much for one class. It must become a small film with a see-through background, or fewer frames.
- Not decided: her two hands holding the sheet.

## The second sample: her hand on the first fold (26 December 2026)
He said of the first: the paper feels real, the speed is right, 2, 4 and 8 come exactly when the layers do. **The hand must hold the paper, never slip or flicker, never look cheap.**
- The folding hand is her LEFT one: the right one holds the pen and both are seen at once. `paper-left.py` draws everything turned round (`hand.py` turns it back), stands further off for the first fold, and writes down where the sheet's edge is in every frame.
- The hand is one photograph-like picture (ElevenLabs, gpt-image-2.5-sunburst, 190 credits), cut out by `cut.py`. The picture is not in this public repository; before it goes into the app, check that the plan it was made on allows that.
- `hand.py` holds the picture to the sheet's edge (place, turning and size follow the edge itself), gives it the tone of the pen hand, its shadows, and the sleeve that goes into the dark. She lets go at 3.625 s: past the top the thumb would be on the wrong side of the sheet. After that the sheet lies over the hand.
- `all.py` makes every frame, `cap2.py` films the board.
- Not done: the fingers do not open when she lets go, nothing presses the crease, folds two to five have no hand. That needs more pictures of the same hand in other positions.
