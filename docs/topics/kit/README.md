# The writer's kit

What anyone, Claude, ChatGPT or Gemini, gets to write a topic: `WRITER.md` (how to work), the standard (`docs/spec/topic-standard.md`), `FORM.md` (the exact form), `ORDER.md` (which topic is next) and `model/` (Quadratic equations in that form; its questions are samples of one kind, because the app makes that topic's practice itself).

- `node tools/check_topic.mjs <folder or file> [--plan]` checks a pack. It needs only Node.
- `task-duet.md` is the task for Claude Duet, which writes in the private repository.
- `StudyFolio-Indices-for-ChatGPT.md` is all of it in one file with the task, for a chat that cannot open the repository. After a change here: `node docs/topics/kit/make.mjs`.
