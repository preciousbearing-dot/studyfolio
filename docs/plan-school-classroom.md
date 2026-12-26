# School, Classroom, Notebook and Amani: the plan (23 Dec 2026, order approved)

What he said on 23 Dec is under **He said**. What Claude adds is under **Proposed**. **What is agreed and not built yet is in `open-list.md`.** He approved the order below on 23 Dec, after the old plan (shapes and tools) is finished; the plan is a benchmark and may grow. The reference video: `design/classroom-video.md`.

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
2. The exercise space in the notebook, marking and progress (needs no AI). **Built: 0.21.0 to 0.23.0.**
3. Quadratic equations in School, whole. **Built: 0.24.0.** The rules for a lesson are in `engine/lessons.js`.
4. Classroom, direct mode, on that topic: the board player and the voice. **Built: 0.25.0**, with the phone's own voice; the Gemini voice since 0.26.0; still to come: lessons an AI makes for a topic that has none.
5. Interactive mode and Amani's icon.
6. Then topic after topic, in the order the exam rewards.

## Limits found (23 Dec 2026)
NVIDIA about 40 requests a minute, not published, for trying out only; Tavily 1,000 credits a month; Gemini counts per project and forbids getting round its limits; OpenRouter 50 free requests a day; Groq as its account page says.

## One notebook for each subject (his idea of 23 December, with what we add)
Goal: he never loses the history of what he studied, and nothing is confused or made twice. To be release 0.22.0; snapping a question moves to the release after it.
- **Size.** A new notebook is 40, 60, 80 or 100 leaves (2 pages to a leaf), chosen when it is made; the Library shows how much is used. When it is nearly full, one tap adds leaves. A full notebook never stops him in the middle of his work. A notebook from before that already holds more gets the next size up.
- **One notebook for a subject.** School remembers which notebook is the subject's own by a link, not by its title, so renaming it changes nothing. With none yet, he picks one he has or makes one there, once. It lives in the Library like any other.
- **On a topic, three buttons.** Notes and Practice open the page he left *in that topic* (ours: not simply the last page of the notebook, or notes on one topic would land under another); the first time, the next free page, with the topic written in the title's place, and he may change it. Exercise takes the next free page; one already started is opened, never made a second time.
- **Closing** the notebook goes back to the topic he was reading.
- **History.** Everything lies in the order he did it, and he swipes through it. Ours: Contents, a list in each notebook of topics with their notes, practice and exercises (with scores); a touch goes to the page. The topic in School shows the same.
- The same topic in two classes (Quadratic equations in SS1 and SS2) is one topic, so its notes stay together.

## What he said on 23 December, evening (the opening and the bestie are built since, 0.26.0; the rest is in `open-list.md`)
- **A wrong line in interactive mode, decided:** first a small hint and another try. Wrong again: Amani shows exactly where it went wrong and why, carries on teaching, and later gives another one like it, to be sure he has understood.
- **How the rest of interactive mode works** he leaves to our proposal.
- **Characters for Amani**, to choose from: a smart girl, an encouraging teacher, a strict tutor, a mentor who encourages and pushes, a friend (male), a bestie (female). Each with a choice of accent: Nigerian, or neutral, UK or US. He wants to hear samples explaining something, and our idea of where the setting goes and how it fits free keys.
- **Lessons should be a journey:** comprehensive, very well explained, lively without being forced, with stories and real instances, so that he wants to go on reading. Structured, but not the same fixed structure for every topic or subject.
- **The reading place** should be serious, premium and beautiful, with as much to see as possible.
- He likes the proposed rules of how Check my working speaks. The topic after Quadratic equations waits until he has seen how this one holds up.
- **Slow down:** one step at a time, nothing lost, and no new feature is begun before it is talked over.

### His answers after hearing the voices (23 December, night)
- ElevenLabs is out: it costs too much. **Gemini it is.** Six characters (encouraging teacher, smart girl, strict tutor, mentor, friend, bestie), each in three accents: Nigerian first, neutral, US. **Only the Nigerian bestie is made for now**, as the test. Light Pidgin is welcome.
- **A lesson opens softly:** the meaning of the topic, then where it came from when there is a history, then a real problem, and the journey goes on from there.
- His idea, tried and working: **the voice of a whole topic in few requests**, then cut into its pieces on the phone.

### What was found by trying (gemini-3.8-flash-tts, free key)
- One request gives at most 16,384 sound tokens at 25 a second: about 10.9 minutes (Google's model page). Half of the present Quadratic equations (6 parts, 112 pieces) came back whole from one request: 545 seconds. A topic of this size is **two requests**. About 10 requests a day are free by a forum post; Google's own page gives no number.
- Google has no Nigerian voice ready (Kenyan and South African only), but **voice design** (`POST /v1beta/voices`, language en-NG) makes one from a description and keeps it for a year from last use. A designed voice belongs to the project of the key that made it: the app must make its own with his key.
- Cutting: the pieces are sent as separate turns ending in `<long pause>`. By silence and length alone 23 of 25 and 106 of 112 pieces were cut right. With a listener that gives each word its time, the cut goes in the longest silence between the last word of one piece and the first of the next (`exact.py`): used for the sample's 25 pieces. How the phone gets those times is still to be settled.
- A free key lets Google learn from what is sent: only lesson words go, never his notes.
- The sample is https://claude.ai/artifact/2tgV1Ywm7jgUzHKLPXhSde (private to him); its words and the scripts that made the voice are in `docs/design/bestie-sample/`. Seen while making it: a square on the board (`r` with equal sides named alike) must be drawn square (`rect` in `src/js/board.js`), not yet changed in the app.

### His word on the sample (23 December, late): the bestie and the live hand
Built since: the live sample, then 0.26.0.
- **Voice:** B is the nearest; A and C sound 28 to 30. She is 20 or 21, a Nigerian student, sweet-voiced, intelligent, sound English with the accent pushed a little on purpose, never foreign. They are friends who study together and she explains to him.
- **Thoughtful means strategic, not pausing to think.** She knows the topic fully and works to put it into his head: she chooses the order, the example and the way in so that he is convinced. No hesitating in the script or the voice.
- **It must feel live**, as if she were in the phone with a hand and a pen. Every step she writes is tied to its words, rough work and diagrams too. She mostly writes as she talks; she may stop talking for a moment to finish writing, then explain.
- **Diagrams:** drawn quickly; the sides are labelled as she names them, or, when they are there already, the pen points at each one as she speaks of it (the width when she says width).
- **The hand is almost always at the board** and hardly ever fades. It may leave only while she talks of something that is not on the board.
- **The hand needs gestures**, so that it is not stiff.
- Everything said that is working is also written; rough work is always shown.

### The live sample (23 December, late), made on his yes; waits for his judgement
Voices D, E, F (Voice 1, 2, 3 in the sample), 20 or 21 years old, designed from B's direction; she smiles and laughs where a tricky part lands. Not in the app. Sources in `docs/design/live-sample/`.
- **One clock: her voice.** The script marks the exact words of every act (`{w:b|plus one}`): write, draw, point, circle, underline, slide along a side, tick. `tie.py` finds those words in the recording, and puts a small wait in the sound only where the pen needs longer (at most 0.4 s). The page is a picture at time t, so pause and going back cost nothing. This replaces "each sentence starts the pen" of the 0.25.0 board if he likes it.
- Checked by listening to the finished sound again: the pen starts within about 0.2 s of its word for 90% of acts. A listener counts the silence before a word as part of it: start where the sound does.
- **The hand** is the picture we have, moved as a hand: the wrist trails the nib and turns, the pen lifts between strokes, taps twice to point, and sways with her voice when there is nothing to write. It is off the page about 2% of the time.
- **If the hand itself does not convince:** he offered new pictures from prompts, and Blender. Blender would render many small poses beforehand, the app only showing them (never 3D on the phone); it needs a hand model we may use.

### His word on the live sample (23 December): yes
- **Voice 1 is the bestie** (`voice_6puqmf9s42fm`, description D in `docs/design/live-sample/design.py`). The pen feels live with her voice; "exactly what I was talking about". The hand is good enough for now.
- **His question: can the app do this without Claude, whatever the model, above all with the free ones?** The intelligence must be in the app.

### The lesson maker: tried with small free models, proposed, waits for his word
Scripts and answers in `docs/design/lesson-maker/`. Three topics (factors, a linear equation, a discount).
- **The model writes everything** (gemini-3.5-flash-lite): it read aloud what it wrote in 7 of 37 places, wrote half lines, one of three talks was full of proverbs and religion. Not usable. Two other models (gemma-4-26b, gemini-3.8-flash) answered 503, too busy: the app must go on to the next service, which Conduit does.
- **The app owns the working and its reading, the model writes only the talk before and after each line** (gemini-3.1-flash-lite and 3.5-flash-lite): six of six usable; the only faults were an `after` left out and one entry too many, both of which the app can mend. The working in this test was written by us and passed by `engine/working.js`; a free model's own working through that gate has not been tried.
- So: 1 plan and working from a model, or from our own makers like `quadgen.js`; 2 `working.js` refuses a line that does not follow, and it is asked again; 3 `speak.js` reads each line, so the words tied to the pen are always there; 4 the model writes the talk to a form with rules the app checks; 5 the app sets out the page, the rough work and the gestures; 6 one or two voice requests a topic, kept; 7 the words are timed and tied as in `tie.py`.
- **Still open:** what times the words on the phone (here it was a listener on this computer): a free listening service, or a small listener in the app. What `working.js` cannot judge (proofs, geometry, word problems turned into equations) needs a second model to agree, or a topic we make ourselves.

### Step 1 built (0.26.0, 23 December): "put my bestie in the app"
All twelve parts of Quadratic equations in Voice 1 with the live pen, recorded here with `tools/voice` and kept inside the app. Five voice requests made the whole topic (34 minutes). Next, on his word: step 2, the lesson maker for free models; step 3, interactive mode.

### His word after listening on his phone (24 December): it works, and what he wants next
He installed 0.26.0 and listened to the lessons: "it plays, it's fine, right now it works"; he may want changes later. He asked how the lesson maker works and wants this; **explained to him; the basics are built since (0.27.0), the lesson maker is not**:
- **What is taught must be very true and comprehensive.** He asks whether the maker makes its own teaching or uses the topic as School teaches it.
- **Prior knowledge.** Where a step leans on a basic (his example: minus 2 times 3 is minus 6; signs, BODMAS), she should know that it is tricky and say quickly why it is so, without leaving the topic, and name the topic that teaches it, as a good teacher does.
- **At those points, buttons:** ask about it, go and learn that topic, or have the bestie explain it better.
What we propose:
1. **One checked lesson for a topic is the source of everything.** The page to read and her board both come from it; the maker turns it into her talk and never makes up the teaching. A topic with no lesson yet may get a draft from a model, marked as not checked. (Today only Quadratic equations has a lesson; its reading and its boards were written separately.)
2. **Basics**: short revisions, each made and recorded once and used by every topic. A step in a lesson names the basic it leans on.
3. **Three depths**: one sentence in her talk the first time it matters; a button that pauses her, plays the short revision and returns to the same second; from there the whole topic, with Back to the lesson. The buttons can go on the present recordings; her extra sentences need those parts recorded again.
4. **Ask my bestie** (his own question, needs internet and a key) comes with interactive mode.

### His word on the basics and prior topics (24 December, after our proposal): yes to a Basics section, and how she uses it
Built since: 0.27.0.
- **Every topic knows the topics it needs.** He asks which should find them, the app or the model.
- **In the opening**, after the meaning and the start, she names them: "for you to understand this topic very well, you must remember your laws of indices".
- **Level:** nothing below junior secondary (never 2 + 1). JSS or, mostly, SS1.
- **At a step that leans on one** (his example: 2 to the power 0 is 1) she says "you understand this, right?", names the topic and the very law, and **goes on without waiting**. A button "No, explain why" shows for 3 to 4 seconds and fades.
- Touched, she gives a **quick revision, recorded beforehand with the class**, so that it works offline. Direct mode, not interactive.
- **Only the first time or a few times**; after that just "remember your laws of indices". The class stays compact and saves free voice requests.
- **Learn or revise that topic** goes straight to it when School already has it.
What we add or change:
1. **The app knows, not the model:** a checked map, written with each lesson, of the topics it needs and the steps that lean on them. A model making a lesson may only choose from that list; the app looks at the maths of a line to find places (a power of 0, two signs multiplied).
2. **Recorded once, shared by every class**, not again inside each class.
3. **The button stays a little longer**, as long as she is on that step (at least 6 seconds), and leaves a small mark at the line that can still be touched later, or after going back.
4. After a revision she says her last sentence again, so that the thread is not lost. A revision has no such buttons of its own: one level deep.
5. "Learn this topic" shows only when that topic has a lesson; until then only the revision.
6. Few in a class (about 3 to 5), and her words for it change, so that it is not a refrain.
7. His example of logarithms: they lean on indices. The base of a logarithm is not the topic number bases, though the word is the same.


### Built for Quadratic equations (0.27.0, 24 December), on his "Yes, start building it"
As agreed above. Small choices made while building: BODMAS is one of the basics; "Learn this topic" always shows, because every basic now has a part in School; lines where she does not ask have only the small mark, so that she asks six times in the twelve lessons and never twice in the same words. Next, only on his word: the lesson maker, then interactive mode.

### Topic packs, and one standard for all of them (24 December)
- **His idea:** Claude (and, if he likes, ChatGPT or Gemini) writes whole topics while the app is being built. Each topic says what must be known first and what one can do after it, and the bestie says so too. Everything tidy in one place, and all of it alike whoever wrote it.
- **Our changes, which he liked:** a private repository of its own for the topics (not made yet), one form, one guide, a checker, a last reader; a blind test before many are made: two models write the same topic and he reads both without knowing whose is whose.
- **The goal, in his words:** that they "understand and solve any question thrown at them" from the topic; nothing hidden; interesting and lively. All charts, figures and diagrams possible in School, some in colour, given as data and drawn by the app.
- **Later, not now: the app as a monitor.** It follows his progress and activity, and with permission sends notifications: questions left unfinished, questions got wrong, topics and lessons not completed. The packs are made ready for it from the start.
- **Written:** `docs/spec/topic-standard.md`; he approved it the same day (version 1) with two additions: no topic is held to a fixed number of parts, the topic decides how many it needs; and the typography must be beautiful, premium and crisp, with settings for the font and its size, serious for those who like a fine page and plain for those who like computer writing. Next: Quadratic equations put into it as the model topic (most of its parts have three examples but very few words of explanation between them), then the blind test with Indices.

### Quadratic equations as the model topic: step 1 done, step 2 begun (24 December)
- The card, promises and question map: `docs/topics/mathematics/quadratic-equations/plan.md`. It shows what our lesson lacks: two parts (equations with fractions; reading more from the graph, with the tangent that WAEC and NECO ask for), a few reasons, and practice for seven kinds.
- One part written to the standard, in the proposed look with reading settings (four styles, working printed or handwritten, five sizes, spacing, three pages): `docs/design/lesson-look/index.html`, for him to judge. **Since:** he left the look as it is for now, and the whole topic is written and recorded (0.28.0).

### School, Amani, Conduit and the new look (25 December 2026)
**He said:**
- School: the department first (only Science for now), then the subject (Mathematics, English, Physics, Chemistry), then the class, then the topics.
- **Topics are not put into the app; they are downloaded.** All are listed; one that is not on the phone shows it and has a download button. The app must stay light through every update.
- Claude (Duet) writes the topics still missing: the second list in `ORDER.md` of the topics repository; the message was sent to Duet's channel.
- Amani on every topic and in every notebook, a floating icon, a small chat that can fill the screen, settings from Knowvia. She explains, teaches step by step in the chat, checks his working **with the app's own checker**, takes him straight to a class, and points to other topics. "Super connected and intelligent."
- His keys are in the app: Gemini, Groq, OpenRouter, NVIDIA, Tavily.
- The voices: the small Kitten is too flat, he does not want it anywhere; the Gemini voices. He asked to hear the big Kitten (Kitten-TTS 2).
- **The look:** an upgrade of everything, before building: expensive, premium, a bit of luxury, mature, never childish, "like I am the son of a king"; smooth transitions; a chat like a serious workspace, with beautiful moments when a message is sent and when she replies. Her icon must be alive: one sees whether she is idle or active.
**Made for him to judge** (not built): `docs/design/new-look/`, https://claude.ai/artifact/8xJN97tsyNA546VM7oefvU . Green cloth, paper, gold; subjects as bound books; a topic's emblem and one colour for each branch; four forms of Amani (the queen, the signet, the living stone, the eclipse), all drawn live with the states resting, reading, thinking, answering, giving a hint; the chat as a workspace.
**Found:** the text of all 34 topics is about 2.6 MB together; a topic's recorded class is about 11 MB. So the text of a topic and its class are two downloads, and the voice classes of Quadratic equations (11 MB) should leave the app too. Downloaded topics stay on the phone through an update.
**We propose besides:** a question Amani solved earns no score; wrong answers come back some days later; she always shows what she is looking at; nothing is written on his page without his touch; the days left to JAMB on Home.
**Waiting on him:** the look, her form, and his yes to putting the 34 topics where the app can fetch them (that place is public).

### What he said of the first design (25 December 2026, later)
- **Kitten is dropped**, the big one too: flat, no laugh to be heard, too slow. Gemini stays.
- **"Royal" was the mistake**: he does not want everything green and gold. The app's own Home is better than the one drawn.
- He takes from it: the bottom bar, Amani's **signet**, the library's depth (books that stand in the shelf, **with the covers the app has, still to be chosen**), and the chat, "still okay a bit".
- A chart of his progress, yes; tied to what he does in the app, **not to JAMB** or any exam.
- Topics listed with a picture beside each, better than the line emblems.
- Now: **modern, premium, intelligent, editorial**, every screen, the chat too. Design only, nothing built. If it is still not right, design waits until he brings a reference and work on the system goes on.

The second design is in `docs/design/new-look-2/`: ink on neutral paper, one blue, large Schibsted Grotesk, Newsreader for reading, hairlines instead of cards. Each topic has a small sculpture rendered with Blender by `scenes.py` (ours, no licence to mind; 640 px, about 15 KB each). To see it, put beside it `shell/src/covers.css`, `src/img/art/` as `tex/`, and `../new-look/inkhand.woff2`.

### He loves the second design; it now holds every screen (25 December 2026, evening)
**He said:** he loves it, the Blender part and the motion most of all. Still design only: "Don't build anything yet", and every other job waits. What he asked for:
- Keep the transitions, the topic pictures, Amani's signet and its half-hiding while the page moves. Blender is part of how we work from now on.
- Amani's icon **opens out into the chat and folds back into the icon**. She speaks up by herself in a comic's call-out, knowing the screen and what he has been doing.
- In her message box he sees **which model is answering and chooses the model**, as in ChatGPT and Claude.
- **The app is clever by itself**: what it can do on the phone it does there, with no call to an AI service. He makes one step and it takes the remaining ones.
- A finer, smaller greeting with the sun or the moon; one brand on every screen; the notebook page only polished, its tools and keys as glass that moves smoothly.
- The splash stays as it is. The welcome tour gets Blender pictures. The Classroom works as it does; he chooses the blackboard or a notebook board. Many options in Settings.
- It should feel alive and make him want to come back the next day; "if you know some other things that could come in, please do."

**Made** (same link, `docs/design/new-look-2/`; `more.js`, `more.css`, `motion.py`): 32 views, all listed in Settings > The app > Every screen. We added, for him to judge: the day's three steps behind one button; a collection of clay sculptures that take their colour as a topic is solved; a question to sleep on, answered the next day; a Sunday letter; Find that also works out sums and equations; a page named from what is on it.
**Settled by us:** at most one message a day and none after ten at night; no streak that is lost, no guilt; the pale ending on his page only finishes a line whose steps he has already done (`x = −2` offers `or x = −3`), it never does his maths for him; what the phone worked out says so under the answer.
**Not real in it:** the numbers, the names of the models and the free chat (it answers from the phone only). Not tried on a real phone.

### The brand is found; the third round of the design (25 December 2026, night)
**He said:** "I think we've discovered our brand." Ninety per cent is right. The brand is written down in `docs/design/brand.md`. What he asked for:
- Home's sky must follow the real time: early morning, afternoon, evening, night, midnight. No seasons.
- Her call-out was too big. Two shapes from pictures he sent, a comic's thought and a comic's speech, both in Settings. Compact, readable, the buttons easy to touch; he loves the buttons.
- No setting of the present app may be lost; better ones are welcome.
- The notebook in two looks with a setting between them, the new one and the one of today. Every key, tab, dot, undo and redo in its place; page width, size of writing, adding and deleting pages as in the app. Rough paper from the side. The redesigned Slip; the Night Dial stays.
- The white theme stays; its dark is to be black, brilliant, crisp. Three more themes, each with its own dark. More typefaces.
**Made** (same link): Paper, Adire, Harmattan, Zobo; six pairs of typefaces, five greetings, six reading faces; the sky by the clock; the two bubbles; the app's real notebook inside the design, in both looks; Settings in ten parts with every setting of 0.30.0 in it.
**Settled by us:** a bubble folds into three dots after 11 seconds; the strong colour is the theme's own unless he picks another; pictures take the theme's colours; "With the day" (dark from seven at night); in the design the notebook's working is a sample, but the keys, checking, calculator, shapes and pages are the app's own code.
**Not tried on a real phone.** Still a design: it goes into the app on his word.

### He said yes to the look (25 December 2026, later)
"This might be the best Christmas gift I've got so far." **He wants it built in the app, after he has seen the call-outs once more.**
- The bubble was too far from her and too drawn out, its trace too long: now right over her head with a tiny trace, in both styles; both styles stay. Her icon was too big: 60 to 50 px.
- In the notebook she got in the way: now half hidden at the edge until touched (`brand.md`, The notebook).
- The notebook's two looks both stay, switched in Settings.
- The design page felt slow while typing. Speed must not be given up for the look: the rules are in `brand.md`.
- The old app is kept whole for his portfolio, LinkedIn, launch film and mock-ups: `docs/archive/`.

### Amani built (25 December 2026, 0.32.0, test app)
Her icon, both bubbles (his word: the thought is the default) and the chat, after the prototype.
**Settled by us:** the middle choice of how often she speaks is "Sometimes" and is the one he starts with; with the phone on its side she steps away; words of an answer come without blur, for speed; a question that will be marked gets hints only; when he has chosen one model, no other is asked in its place; maths an AI writes is held against the app's checker; talks are not in saved copies.
**Not yet:** messages outside the app, progress, her own voice in the chat.

## Google's terms and the public app (read 26 December 2026)
Google's page for the Gemini API says two things: whoever uses it must be 18 or older, and it may not be part of an app that is directed to people under 18 or that they are likely to use. StudyFolio is for SS1 to SS3, so this is about us. For Precious himself, an adult with his own key, nothing changes. For the public app (not decided, his word is needed):
1. Gemini is left out of the public app; Groq, OpenRouter, Cohere and others answer instead. Their own rules on age must be read in the same way first.
2. Amani's voice is Gemini's. In the public app the classes would come ready recorded, made by him and downloaded, as the Quadratic class is now, and no phone would make its own. Whether recordings made with it may be given to people under 18 has to be asked of Google.
3. Or a paid agreement through our own server, with the subscription. The rule on age holds there too, unless another contract says otherwise.

**He answered (26 December):** there is no Gemini in the public app; its classes are recorded ones, built in or downloaded. "Don't take off the Gemini feature yet": until he decides to launch it publicly, his keys, the voice and the class maker stay as they are. Claude Duet records the classes on its own (`classes/kit/`), while the app is built further here. Still open, and to be asked of Google before the launch: whether recordings made with its voice may be given to people under 18.
