# The demonstration table: the first sample
A sheet from an exercise book, folded in time with her recorded words in Indices, `what`, board 1. A sample for him to judge (26 December 2026); nothing of it is in the app.
- `paper.py OUT WIDTH SAMPLES from to fps [part parts]` makes the frames (Blender 5.3 as a Python module: python 3.13, `pip install bpy`). Every frame follows from the time alone. Made with `656 14`, 2.7 to 12.6 s and 16.2 to 18.7 s at 20 a second, about 16 minutes on 4 cores. The background is see-through and the shadow is real, so it can lie on any board.
- How a fold works: `bend` rolls the moving half over a wide arc that tightens to a crease; `PILE` is the height of the pile, so each fold is thicker, and the crease is placed so that the edges meet. A sixth fold gives a little and springs back.
- `cap.py` films the real board (`src/js/board.js`) with the frames under her pen; it reads `tests/test_board.py` and needs `. tools/pw_env.sh`.
- For the app: 250 frames are 6 MB as pictures, too much for one class. It must become a small film with a see-through background, or fewer frames.
- Not decided: her two hands holding the sheet.
