/* The class maker (LSN-03, 0.35.0): a class at the board for any part of a downloaded lesson, made on this phone with his own free keys. What is written on
   the board comes from the lesson; a free model writes what Amani says around it (engine/classplan.js has the rules); her voice is Google's, the same as in
   the classes that came with the app; a listener (Groq) tells when every word is said, and the pen is tied to it (engine/heard.js). Loaded when first asked for.
   Kept in a database of its own ("studyfolio-classes"), never part of his notebooks or a saved copy: it can be made again.
     classes['indices/divide'] = { id, boards, take, sound, mime }        words['indices/divide'] = { id, sign, boards }  (written, not yet spoken)
   DATA.classes['indices/divide'] = { at, secs, t, topic, by: 'model' or 'lesson' }: what the screens ask, and MADE (room.js) answers from it.
   One class is made at a time; leaving the page does not stop it, closing the app does, and then the words that were written are still there. */
import * as C from '../engine/classplan.js';
import { cut, lay } from '../engine/heard.js';
import { floats, ogg, slower, wav } from '../engine/ogg.js';
import { faults, sign } from '../engine/boards.js';
import { MADE } from './made.js';
import { createBoard } from './board.js';
import { VOICE } from './voice.js';
import { TOPICS } from './topics.js';

const SR = 24000, heard = new Set(), tell = () => heard.forEach(f => f());
let job = null, last = {};      /* last[key]: what went wrong, or how it went, until it is made again */
const ai = async () => { if (!window.AI) await import('./ai.js'); await window.AI.ready; return window.AI; };
/* a board that is closed lets the screen sleep again, the hidden one here too: while a class is made it is kept awake anew */
let woke = 0; const awake = () => { if (Date.now() - woke > 4000) { woke = Date.now(); VOICE.awake(true); } };
const at = (step, share, say) => { if (job) { Object.assign(job, { step, share, say }); awake(); tell(); } };
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };

/* ---------- what she says ---------- */
async function words(A, topic, part, stop) {
  const list = C.beats(part); let talk = list.map(() => null), by = 'lesson'; const merge = r => r.talk.forEach((x, i) => { if (x && !talk[i]) talk[i] = x; });
  if (!A.models().length) return { list, talk, by };
  const p = C.prompt(topic, part, list), gone = () => talk.filter(x => !x).length;
  try {
    await A.json({ system: p.system, messages: [{ role: 'user', content: p.user }], shape: C.SHAPE, name: 'class', long: true, effort: 'low', signal: stop, rounds: 3, verify: v => { const r = C.check(list, v); merge(r); return gone() <= (list.length > 12 ? 1 : 0) ? [] : r.bad.map(([i, w]) => `step ${i + 1} ${w}`); } });
  } catch (e) { const t = A.explain(e); if (t.code === 'stopped') throw e; if (gone() === list.length && t.code !== 'failed') throw Object.assign(new Error(t.say), t); /* too little fitted: the lesson's own words stand in */ }
  if (gone() < list.length / 2) by = 'model'; at('words', 0.7, 'Reading over what she will say…');
  /* a second reader, who only strikes out */
  try { const full = list.map((b, i) => talk[i] || C.plainTalk(b)), r = C.review(list, full), v = await A.json({ system: r.system, messages: [{ role: 'user', content: r.user }], shape: C.REVIEW, name: 'review', long: true, effort: 'low', prefer: 'speed', signal: stop, rounds: 1 }); for (const w of v.value.wrong) if (talk[w.n - 1]) talk[w.n - 1] = null; } catch (e) { if (A.explain(e).code === 'stopped') throw e; }
  return { list, talk, by };
}

/* ---------- the board, asked beforehand: how long the pen needs, and which signs it does not know ---------- */
async function board(boards) {
  await document.fonts?.ready; const h = document.createElement('div'); h.style.cssText = 'position:fixed;left:0;top:0;width:360px;height:560px;visibility:hidden;pointer-events:none'; h.setAttribute('aria-hidden', 'true'); document.body.append(h);
  try { const b = createBoard(h, boards), r = { needs: b.needs(), lost: b.lost() }; b.end(); return r; } finally { h.remove(); woke = 0; }
}
/* steps whose signs she cannot write are left out, the others stay */
async function drawable(part, talk) {
  let p = part;
  for (let n = 0; n < 4; n++) {
    const m = C.make(p, n ? null : talk); if (m.why) return null; const r = await board(m.boards); if (!r.lost.trim()) return { boards: m.boards, needs: r.needs };
    const no = [...new Set(r.lost.replace(/\s/g, ''))], has = v => no.some(c => JSON.stringify(v).includes(c)); p = { ...p, b: p.b.filter(b => !(['m', 'ex', 'slip', 'ask', 'pic', 'graph'].includes(b[0]) && (has(b) || (n > 0 && ['pic', 'graph'].includes(b[0]))))) };
  }
  return null;
}

/* ---------- her voice ---------- */
async function say(A, boards, stop) {
  const turns = C.turns(boards), long = turns.reduce((a, t) => a + t.words.length, 0) / 2.45, more = { signal: stop, heard: s => at('voice', Math.min(0.97, s / long), 'Amani is recording…') };
  if (!DATA.classes) DATA.classes = {}; const kept = DATA.room?.voice, first = typeof kept === 'string' && /^voice_\w+$/.test(kept) ? kept : C.VOICE.id;
  try { return { turns, ...(await A.speak(C.speech(turns, first), more)) }; }
  catch (e) {
    /* her voice belongs to the account that made it: with another account's key she is described again, in the same words */
    if (!e.voice) throw e; at('voice', 0, 'Setting up her voice on your account…'); const id = await A.voice(C.VOICE), r = { turns, ...(await A.speak(C.speech(turns, id), more)) };
    if (!DATA.room || typeof DATA.room !== 'object') DATA.room = {}; DATA.room.voice = id; save(); return r;
  }
}
/* small enough to keep: Opus from the phone's own encoder; without one, the plain sound */
async function pack(wave) {
  if (typeof AudioEncoder !== 'undefined') try {
    const conf = { codec: 'opus', sampleRate: SR, numberOfChannels: 1, bitrate: 32000 }; if ((await AudioEncoder.isConfigSupported(conf)).supported) {
      const l = [], fr = []; let head = null, bad = null; const enc = new AudioEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); l.push(b); fr.push(Math.round((c.duration || 20000) * 0.048)); const d = m?.decoderConfig?.description; if (d && !head) head = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); }, error: e => { bad = e; } });
      enc.configure(conf); for (let i = 0; i < wave.length; i += SR) { const d = wave.slice(i, i + SR), a = new AudioData({ format: 'f32', sampleRate: SR, numberOfFrames: d.length, numberOfChannels: 1, timestamp: Math.round(i / SR * 1e6), data: d }); enc.encode(a); a.close(); } await enc.flush(); enc.close();
      if (!bad && l.length) return { sound: ogg(l, { head: head && String.fromCharCode(...head.subarray(0, 8)) === 'OpusHead' ? head : null, frames: fr }), mime: 'audio/ogg' };
    }
  } catch (e) { /* the plain sound, then */ }
  return { sound: wav(wave, SR), mime: 'audio/wav' };
}

/* ---------- one class ---------- */
async function make(key, topic, part) {
  const A = await ai(), stop = job.stop.signal; at('words', 0, 'Preparing the class…');
  let w = await MADE.words(key); const own = JSON.stringify(part).length + ':' + part.t; if (!w || w.of !== own || faults(w.boards || []).length) {
    const t = await words(A, topic, part, stop), d = await drawable(part, t.talk); if (!d) throw Object.assign(new Error(), { say: 'This part cannot be made into a class. Read it instead.' });
    w = { id: key, of: own, boards: d.boards, by: t.by }; await MADE.keep('words', w).catch(() => {});
  }
  const { needs } = await board(w.boards); at('voice', 0, 'Amani is getting ready to speak…'); const v = await say(A, w.boards, stop), wave = floats(v.sound);
  at('listen', 0, 'Tying her pen to her words…'); let l = null; if (A.has('groq')) try { l = await A.hear(b64(wav(slower(wave, SR), 16000)), 'audio/wav', { signal: stop, prompt: 'x squared, plus six x, equals minus one. b squared minus four a c, all over two a.' }); } catch (e) { if (e.code === 'stopped') throw e; }
  const L = lay(v.turns, l, wave, SR), r = cut(w.boards, needs, v.turns, L, wave, SR), p = await pack(r.wave);
  await MADE.keep('classes', { id: key, boards: w.boards, take: r.take, ...p }); await MADE.drop('words', key);
  DATA.classes[key] = { at: Date.now(), secs: Math.round(r.take.end), t: part.t, topic, by: w.by, sure: L.sure ? 1 : 0, v: sign(w.boards) }; save();
}

export const MAKER = {
  on: f => { heard.add(f); return () => heard.delete(f); },
  /* what stands in the way: '' none, 'app' (a plain browser), 'key' (no Google key), 'here' his phone could, but a model or the listener is missing */
  async can() { const A = await ai().catch(() => null); if (!A || !A.can()) return 'app'; return A.has('gemini') ? (A.has('groq') ? '' : 'listener') : 'key'; },
  state: key => ({ job: job && job.key === key ? { step: job.step, share: job.share, say: job.say } : null, busy: job && job.key !== key ? job.t : '', msg: last[key] || '' }),
  async make(id, partId) {
    const key = `${id}/${partId}`; if (job) return; const o = await TOPICS.pack(id), part = o && o.pack.parts.find(p => p.id === partId); if (!part || job) return;
    job = { key, t: part.t, step: 'words', share: 0, say: 'Preparing the class…', stop: new AbortController() }; delete last[key]; woke = 0; tell();
    try { await make(key, o.pack.topic, part); } catch (e) { last[key] = e.code === 'stopped' || e.name === 'AbortError' ? '' : e.say || 'The class could not be made. Try again in a little while.'; if (!e.say && e.code !== 'stopped') console.warn('class', e); }
    job = null; VOICE.awake(false); tell();
  },
  stop() { job?.stop.abort(); },
  async remove(key) { await MADE.drop('classes', key); await MADE.drop('words', key); if (DATA.classes) delete DATA.classes[key]; save(); tell(); },
};
window.MAKER = MAKER;
