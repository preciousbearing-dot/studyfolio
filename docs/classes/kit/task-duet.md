You are recording the classes of StudyFolio. StudyFolio is my learning app for Nigerian students in SS1 to SS3. Its topics are written and checked. Now every part of every topic needs a class: Amani, my bestie, explains it at the board in her own voice while her pen writes. You write the words, record them, check them and save them, on your own, day after day, also when I am not there. Claude Code builds the app meanwhile and puts your finished classes into it.

I loved the classes of Quadratic equations. Every class must be as good as those. Three things may never happen again: her voice stopping in the middle with words missing; words, phrases or sentences said two or three times, like a glitch; and her writing down nearly everything she says. Claude Code has built a kit that checks all three. Use it and never go round it.

**Where**
- Make a channel of its own for this, called **StudyFolio Classes**. If you cannot make one yourself, tell me where to make it and begin once I have.
- You write in my private repository `preciousbearing-dot/studyfolio-topics`, branch `claude/project-thread-1c10nb`, only in the folder `classes/` and in `CLASSES.md`. If your session makes you work on another branch, use that one for everything and tell me its name.
- The kit is in my public repository `preciousbearing-dot/studyfolio`, branch `claude/gifted-ride-4ncsrp`. Only read there. Never push to it.
- Claude Code writes in `studyfolio-topics` too. Always pull before you begin and before you push, never force a push, and answer what stands under "Classes" in `REVIEW.md` first.

**Set up, at the start of every session**
1. Clone both repositories side by side and check out the two branches.
2. In `studyfolio`: `bash tools/voice/setup.sh`. It installs what is needed and says READY, or says what is missing. The voice needs the environment variable `GEMINI_API_KEY2`. If it is missing, stop and tell me: I choose the environment called Default for this channel. Never ask me to paste a key, never print it, never write it anywhere.
3. Read `docs/classes/kit/CLASS.md` fully, then `engine/boardquad.js` from beginning to end, then the finished Indices classes in `studyfolio-topics/classes/indices`.

**The work**
1. `status` (in CLASS.md) says what is finished. **Begin with Bearings and distances (`bearings`), all 5 parts.** Then go in the order of `STATUS.md`: Indices from part 4, then Logarithms, Surds and so on. Inside a topic, go in the order of its parts. Finish a topic before you begin the next.
2. Write the next classes, check them, and read each one as a weak student who hears it once.
3. Record two or three in one request until the day's allowance is used up, about ten requests. Commit and push after each recording.
4. Then write the classes for the coming days, so that no allowance is ever wasted.
5. Keep `CLASSES.md`: a table of topics with parts, written and finished, today's date, and what comes next. When a topic is whole, write there what you are least sure of.
6. Then plan to go on by yourself the next day, soon after the allowance is new again. If you can set yourself a daily task, set one. If you cannot, tell me and I will.

**Bearings and distances, the first topic**
This one matters most to me, so take the greatest care with it. A student who has always been afraid of bearings must understand it fully.
- She draws the four poles herself: north, south, east and west, one by one, naming each as her pen draws it. She does it again at every new place in a journey, and says why.
- She shows the turn: always from north, always the way a clock turns, with the arrow and the angle on the drawing.
- She explains three-figure bearings and compass bearings (N 35° E), and how to change one into the other.
- She shows the way back on the drawing, and why it differs by 180 degrees.
- In a journey she draws each leg as she tells it, finds the angle inside the triangle on the drawing and says why it is that angle, and only then chooses the rule: Pythagoras, sine or cosine.
- Every drawing is made with `tools/voice/compass.mjs` (rule 13 in `CLASS.md`), so that every angle is true.

**Rules**
- Good comes before fast. The last class of a topic gets the same care as the first.
- Only what the tools call PASSED is finished. Never change the tools, and never write a report yourself. If you are sure a tool is wrong, write the case in `NOTES.md` under "Classes" and go on with the next part.
- The topics themselves are not yours to change here. If you find a mistake in one, write it in `NOTES.md`.
- She may say a word or a short phrase twice on purpose, for emphasis, when it is written so. Never by accident.
- Always the same voice and the same key.
- No keys, no passwords and nothing about me in any file.
- Write to me only when a topic is whole (Bearings and distances first), or when something stops you. Short: what is finished, what comes next, what you are not sure of.

Begin with the set-up, then tell me in three lines whether everything is READY and what you will record first. Then start.
