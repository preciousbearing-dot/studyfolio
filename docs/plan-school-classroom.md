# School, Classroom, Notebook and Amani: the plan (23 Dec 2026, order approved)

What he said on 23 Dec is under **He said**. What Claude adds is under **Proposed**. He approved the order below on 23 Dec, after the old plan (shapes and tools) is finished; the plan is a benchmark and may grow. The reference video: `design/classroom-video.md`.

## He said
**The idea.** The AI is the small gear, the app the big one: Conduit fetches a small structured lesson pack, the app does the writing, drawing, speaking and timing. Calm, confident, step by step. No drawn teacher: Amani is a voice, the writing hand (InkHand) and a small living icon.

**School.** Pick class, department and subject; see the whole school curriculum (not only the exam topics), each topic labelled WAEC, JAMB, NECO where it is needed. A topic has a full structured lesson, worked examples, then exercises. Read it alone, or a button takes it to Classroom with its lesson as the context.

**Classroom.** The board is the notebook page, dark as a choice. Two modes:
- *Direct*: like a video; made, checked by the app and by a second AI, saved by itself.
- *Interactive*: Amani stops and asks; he can try, pause, go back, go forward, ask.
Length (one long lesson or short parts) is chosen when the lesson is made. Plain English first, Pidgin a choice, personas later. Voice: Gemini, then a voice on the phone.

**Exercises in the notebook.** "Solve" asks which notebook (or makes one) and puts the numbered questions in, over as many pages as they need. Tap a question: solve it myself, or let Amani solve and explain it. Solving opens a space under that question with all the tools; Done closes it and ticks it. Submit at any time, finished or not. The app scores, and keeps what is solved, not solved and wrong, for corrections. Exams too. Progress is kept.

**Amani anywhere.** The icon is there in the notebook and in School; ask at any time.

**Keys.** One account per provider, as many providers as he likes: Gemini, Groq, OpenRouter, NVIDIA, and Tavily for searching the web. First topic: quadratic equations. He is an adult, so Gemini is fine for his own use; the public release is looked at again when it comes.

## Proposed
1. **One topic is one package**: lesson, examples, questions, answers and method marks, labels, board script. School reads it, Classroom performs it, the notebook practises it. Nothing is written twice.
2. **The main lessons are written once, checked and kept in the app**, so School works offline and costs no AI calls. The AI is for what is personal: a question, another explanation, more practice, a lesson on something not there yet.
3. **Marking maths is the app's job** (`engine/working.js`, exact answers), not the AI's. AI marks only what the app cannot, and says so.
4. **Marks tell the truth**: a question Amani solved is "learnt with Amani" and earns no score; it comes back later as a similar one to do alone. A hint is noted.
5. **Wrong answers return**: corrections straight away, a similar question some days later. A topic is mastered by doing, not by reading.
6. **All subjects are listed, maths is filled first.** The app can prove maths right; it cannot prove biology or literature right, so those need sources and another kind of check.
7. **Topic lists in our own words** from the official syllabuses, each label with its source. Our own questions in the exam's style: past papers belong to the exam bodies.
8. **Old and new curriculum**: the subject list was revised in 2025 (Science, Humanities, Business; new core subjects), starting with new SS1 classes. The app keeps which one a topic belongs to.
9. **Lesson packs are data, never code**: a fixed list of allowed actions (write, circle, underline, arrow, shape, graph, point, wait, ask). Anything else is refused, everything passes `NB2.cleanDoc`.

## Order (approved 23 Dec)
Department first: Science. Exams to serve: JAMB, WAEC and NECO; JAMB maths (UTME 15 to 25 March 2027, jamb.gov.ng) is the first date to be ready for, so topics are weighed by it.

1. Conduit in the app: a screen for keys (kept on the phone only), limits remembered, a test against each real provider. **Built: 0.20.0.** The test against the real services is his own Save and test.
2. The exercise space in the notebook, marking and progress (needs no AI).
3. Quadratic equations in School, whole.
4. Classroom, direct mode, on that topic: the board player and the voice.
5. Interactive mode and Amani's icon.
6. Then topic after topic, in the order the exam rewards.

## Limits found (23 Dec 2026)
NVIDIA about 40 requests a minute, not published, for trying out only; Tavily 1,000 credits a month; Gemini counts per project and forbids getting round its limits; OpenRouter 50 free requests a day; Groq as its account page says.
