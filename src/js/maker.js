/* The class maker (LSN-03, 0.35.0): a class at the board for any part of a downloaded lesson, made on this phone with his own free keys. What is written on
   the board comes from the lesson; a free model writes what Amani says around it (engine/classplan.js has the rules); her voice is Google's, the same as in
   the classes that came with the app; a listener (Groq) tells when every word is said, and the pen is tied to it (engine/heard.js). Loaded when first asked for.
   Kept in a database of its own ("studyfolio-classes"), never part of his notebooks or a saved copy: it can be made again.
     classes['indices/divide'] = { id, boards, take, sound, mime }        words['indices/divide'] = { id, sign, boards }  (written, not yet spoken)
   DATA.classes['indices/divide'] = { at, secs, t, topic, by: 'model' or 'lesson' }: what the screens ask, and MADE (room.js) answers from it.
   One class is made at a time; the others wait in a line that is kept (0.37.0):
     DATA.making = { q: ['indices/divide', ...], wait: not before then, why: 'used' | 'busy' | 'off', hold: he stopped it, tries: { key: n } }
   Every stage is kept as soon as it is done, first the words, then her voice, so a class goes on where it was after a break of the internet, a closed app or
   a day without recordings: Google gives about ten free ones a day, and the line goes on when they are back. While Android keeps the app alive (work.js) it
   goes on with the screen off or another app in front. */
import * as C from '../engine/classplan.js';
import { cut, holes, lay, patch } from '../engine/heard.js';
import { floats, ogg, slower, wav } from '../engine/ogg.js';
import { faults, sign } from '../engine/boards.js';
import { testPart } from '../engine/pack.js';
import { MADE } from './made.js';
import { createBoard } from './board.js';
import { VOICE } from './voice.js';
import { TOPICS } from './topics.js';
import { REC } from './recorded.js';

const SR = 24000, heard = new Set(), tell = () => heard.forEach(f => f());
let job = null, last = {};      /* last[key]: what went wrong, or how it went, until it is made again */
const ai = async () => { if (!window.AI) await import('./ai.js'); await window.AI.ready; return window.AI; };
/* a board that is closed lets the screen sleep again, the hidden one here too: while a class is made it is kept awake anew */
let woke = 0; const awake = () => { if (!window.WORK?.keeps() && Date.now() - woke > 4000) { woke = Date.now(); VOICE.awake(true); } };
const PART = { words: [0, 0.25], voice: [0.25, 0.65], listen: [0.9, 0.1] };
const at = (step, share, say) => { if (job) { Object.assign(job, { step, share, say }); awake(); tell(); const n = plan().q.length; window.WORK?.on('class', { title: `Amani's class: ${job.t}`, text: n > 1 ? `${say} ${n - 1} more after this one.` : say, share: PART[step][0] + PART[step][1] * share }); } };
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
    const m = C.make(p, n ? null : talk); if (m.why) { if (n || !talk) return null; console.warn('words', m.why); continue; }   /* her words did not fit: the lesson's own */
    const r = await board(m.boards); if (!r.lost.trim()) return { boards: m.boards, needs: r.needs };
    const no = [...new Set(r.lost.replace(/\s/g, ''))], has = v => no.some(c => JSON.stringify(v).includes(c)); p = { ...p, b: p.b.filter(b => !(['m', 'ex', 'slip', 'ask', 'pic', 'graph', 'table'].includes(b[0]) && (has(b) || (n > 0 && ['pic', 'graph'].includes(b[0]))))) };
  }
  return null;
}

/* ---------- her voice ---------- */
async function say(A, boards, stop, some) {
  const turns = some || C.turns(boards), long = turns.reduce((a, t) => a + t.words.length, 0) / 2.45, more = { signal: stop, heard: s => at('voice', Math.min(0.97, s / long), 'Amani is recording…') };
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
/* 2: her pen writes what she explains. 3: no word is missing, and she writes less than she says. 4: nothing is said twice. An older class can be made again */
const NOW = 4;
async function make(key, topic, part) {
  const A = await ai(), stop = job.stop.signal, halt = () => { if (stop.aborted) throw Object.assign(new Error(), { code: 'stopped' }); }; at('words', 0, 'Preparing the class…');
  let w = await MADE.words(key); const own = JSON.stringify(part).length + ':' + part.t + ':' + NOW; if (!w || w.of !== own || faults(w.boards || []).length) {
    const t = await words(A, topic, part, stop); halt(); const d = await drawable(part, t.talk); if (!d) throw Object.assign(new Error(), { code: 'never', say: 'This part cannot be made into a class. Read it instead.' });
    w = { id: key, of: own, boards: d.boards, by: t.by }; await MADE.keep('words', w).catch(() => {});
  }
  const { needs } = await board(w.boards); let v = null;
  if (w.sound?.length) v = { turns: C.turns(w.boards), sound: w.sound };
  else { at('voice', 0, 'Amani is getting ready to speak…'); v = await say(A, w.boards, stop); await MADE.keep('words', { ...w, sound: v.sound }).catch(() => {}); }
  halt();
  let wave = floats(v.sound);
  at('listen', 0, 'Listening to every word…');
  const listen = async (turns, z) => { let l = null; if (A.has('groq')) try { l = await A.hear(b64(wav(slower(z, SR), 16000)), 'audio/wav', { signal: stop, prompt: 'x squared, plus six x, equals minus one. b squared minus four a c, all over two a.' }); } catch (e) { if (['stopped', 'offline'].includes(e.code)) throw e; } return lay(turns, l, z, SR); };
  let L = await listen(v.turns, wave);
  /* her voice went blank somewhere, or said something twice: those sentences are said again, and only when they are whole is it a class (his word, 26 December) */
  for (let n = 0, bad = holes(v.turns, L); bad.length; n++) {
    if (n === 2 || bad.length > v.turns.length / 2) { await MADE.keep('words', { ...w, sound: null }).catch(() => {}); throw Object.assign(new Error(), { code: 'broken_off', say: 'Her voice broke off in the middle, so this class is recorded again.' }); }
    at('listen', 0.3, bad.length === 1 ? 'One sentence was not whole. Amani says it again…' : `${bad.length} sentences were not whole. Amani says them again…`);
    const few = bad.map(k => v.turns[k]), more = await say(A, null, stop, few), z = floats(more.sound), M = await listen(few, z), p = patch(v.turns, bad, L, wave, M, z, SR); halt();
    wave = p.wave; L = lay(v.turns, null, wave, SR, p); bad = holes(v.turns, L);
  }
  const r = cut(w.boards, needs, v.turns, L, wave, SR), p = await pack(r.wave); halt();
  await MADE.keep('classes', { id: key, boards: w.boards, take: r.take, ...p }); await MADE.drop('words', key);
  DATA.classes[key] = { at: Date.now(), secs: Math.round(r.take.end), t: part.t, topic, by: w.by, sure: L.sure ? 1 : 0, v: sign(w.boards), mk: NOW }; save();
}

/* ---------- the line ---------- */
const plan = () => { let m = DATA.making; if (!m || typeof m !== 'object') m = DATA.making = { q: [] }; if (!Array.isArray(m.q)) m.q = []; m.q = m.q.filter(k => /^[a-z0-9-]+\/[a-z0-9-]+$/i.test(k)); if (!m.tries || typeof m.tries !== 'object') m.tries = {}; return m; };
/* the parts that can be taught: a test has nothing to teach (MakeClass.tsx asks the same) */
const teach = P => { const t = testPart(P); return P.parts.filter(p => p.b.length > 2 && p.id !== t); };
const good = key => { const c = DATA.classes?.[key]; return !!c && (c.mk === NOW || c.by === 'amani'); };
/* a class that Amani has recorded for everyone is downloaded, never made (recorded.js) */
const mine = async l => { await REC.start(); return l.filter(k => !REC.has(k)); };
/* Google counts its days by the clock of California: when is it midnight there? (and ten minutes, to be sure) */
export function nextDay(now = Date.now()) { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now), v = t => +p.find(x => x.type === t).value; return now + (24 * 60 - v('hour') * 60 - v('minute') + 10) * 60000; }
const partOf = async key => { const [id, p] = key.split('/'), o = await TOPICS.pack(id), part = o?.pack.parts.find(x => x.id === p); return part ? { topic: o.pack.topic, part } : null; };
/* "Make every class by itself": the topic he is in first, then the others in their order; broken ones last */
async function fill() {
  if (!window.WORK?.auto().classes) return; const here = await TOPICS.all(), at0 = typeof DATA.room?.last === 'string' ? DATA.room.last.split('|')[0] : '', no = plan().tries; let old = '';
  for (const h of here.sort((a, b) => (b.topic === at0) - (a.topic === at0))) { const o = await TOPICS.pack(h.id); for (const p of o ? teach(o.pack) : []) { const k = `${h.id}/${p.id}`; if (good(k) || no[k] >= 3 || !(await mine([k])).length) continue; if (DATA.classes?.[k]) { if (broken(k)) old ||= k; continue; } plan().q.push(k); save(); return; } }
  if (old) { plan().q.push(old); save(); }
}
let timer = 0, lined = null, made = 0;
const later = () => { clearTimeout(timer); const w = plan().wait - Date.now(); if (w > 0) timer = setTimeout(() => MAKER.go(), Math.min(w + 500, 2 ** 31 - 1)); };
const HELD = { used: 'Her free recordings for today are used up. She goes on by herself when they are back.', busy: 'Google is busy just now. She tries again by herself in a few minutes.', off: 'No internet just now. She goes on by herself when you are online again.' };
/* A class made before every word was checked: is it whole? Only the listener works (his Groq key), so nothing of Google's day is used. What is missing or
   said twice is counted; the waits of the pen are quiet on purpose, so silence alone says nothing here. A whole one counts as a new one and is kept. */
let looking = null; const toLook = [], broken = key => (DATA.classes?.[key]?.chk || 0) > 0, unheard = key => !!DATA.classes?.[key] && !good(key) && DATA.classes[key].chk === undefined;
async function lookAt(key) {
  const A = await ai(), c = await MADE.row(key); if (!c || !DATA.classes?.[key]) return; const turns = C.turns(c.boards), buf = await new Blob([c.sound]).arrayBuffer();
  const z = (await new OfflineAudioContext(1, 1, SR).decodeAudioData(buf)).getChannelData(0), l = await A.hear(b64(wav(slower(z, SR), 16000)), 'audio/wav', { prompt: 'x squared, plus six x, equals minus one. b squared minus four a c, all over two a.' });
  if (!l.length) throw Object.assign(new Error(), { say: 'The listener heard nothing. Try again in a little while.' });
  const L = lay(turns, l, z, SR), n = L.real ? holes(turns, { ...L, e: [] }).length : turns.length, d = DATA.classes[key]; if (!d) return; d.chk = n; if (!n) { d.mk = NOW; d.sure = 1; } save();
}
const run = () => (lined ??= (async () => {
  await null;   /* so that `lined` is set before it is cleared again, also when there is nothing to do */
  try {
    for (;;) {
      const m = plan(); if (m.hold) break; if (m.wait > Date.now()) { later(); break; } m.wait = 0; m.why = ''; if (!m.q.length) await fill(); const key = m.q[0]; if (!key) break;
      const o = await partOf(key), gone = () => { m.q = m.q.filter(k => k !== key); save(); }; if (!o) { gone(); continue; }
      job = { key, t: o.part.t, step: 'words', share: 0, say: 'Preparing the class…', stop: new AbortController() }; delete last[key]; woke = 0; tell(); let bad = null;
      try { await make(key, o.topic, o.part); } catch (e) { bad = e; }
      const j = job; job = null;
      if (!bad) { gone(); delete m.tries[key]; made++; const c = DATA.classes[key]; window.WORK?.tell({ id: 'class', title: 'Your class is ready', text: `“${o.part.t}”, ${Math.max(1, Math.round(c.secs / 60))} min${m.q.length ? `. ${m.q.length} more to come` : ''}`, go: 'class:' + key }); tell(); if (j.stop.signal.aborted && !j.drop) { m.hold = 1; save(); } continue; }
      const code = j.stop.signal.aborted ? 'stopped' : bad.code; if (code !== 'stopped' && !bad.say) console.warn('class', bad);
      if (code === 'stopped') { if (j.drop) { gone(); continue; } m.hold = 1; save(); break; }
      last[key] = bad.say || 'The class could not be made. Try again in a little while.';
      /* what will pass by itself is waited for, and nothing that is done is done again */
      const n = m.tries[key] = (m.tries[key] || 0) + 1, hold = (why, ms) => { m.why = why; m.wait = Date.now() + ms; save(); later(); };
      if (code === 'used_up') { m.tries[key] = n - 1; hold('used', nextDay() - Date.now()); break; }
      if (code === 'offline') { m.tries[key] = n - 1; hold('off', 60000); break; }
      if (code === 'key_refused' || code === 'no_keys') { m.hold = 1; save(); break; }
      if (n < 3 && (code === 'busy' || code === 'broken_off')) { hold(code === 'busy' ? 'busy' : 'off', code === 'busy' ? Math.max(bad.retryAfterMs || 0, 90000 * n) : 15000); break; }
      gone(); if (n < 3) { m.tries[key] = 3; save(); }
    }
  } catch (e) { console.warn('line', e); } finally { job = null; lined = null; VOICE.awake(false); window.WORK?.off('class'); tell(); }
})());
window.WORK?.online(() => { const m = plan(); if (m.why === 'off') m.wait = 0; if (m.q.length || window.WORK.auto().classes) MAKER.go(); });

export const MAKER = {
  on: f => { heard.add(f); return () => heard.delete(f); },
  /* what stands in the way: '' none, 'app' (a plain browser), 'key' (no Google key), 'here' his phone could, but a model or the listener is missing */
  async can() { const A = await ai().catch(() => null); if (!A || !A.can()) return 'app'; return A.has('gemini') ? (A.has('groq') ? '' : 'listener') : 'key'; },
  /* one part: what is going on with it. at: its place in the line (0 it is its turn, -1 not in it); old: made before her pen wrote what she explains */
  state: key => { const m = plan(), i = m.q.indexOf(key); return { job: job && job.key === key ? { step: job.step, share: job.share, say: job.say } : null, at: i, of: m.q.length, held: i >= 0 && !job ? (m.hold ? 'stopped' : m.why) : '', say: i >= 0 && !job ? (m.hold ? 'Stopped. What is done is kept.' : HELD[m.why] || '') : '', msg: last[key] || '', old: !!DATA.classes?.[key] && !good(key), unheard: unheard(key), broken: broken(key) && !good(key) ? DATA.classes[key].chk : 0, looking: looking === key || toLook.includes(key) }; },
  /* the whole line, for Settings and a topic's page */
  line: () => { const m = plan(); return { q: m.q.slice(), now: job && { key: job.key, t: job.t, step: job.step, share: PART[job.step][0] + PART[job.step][1] * job.share, say: job.say }, held: job ? '' : m.hold ? 'stopped' : m.wait > Date.now() ? m.why : '', wait: m.wait || 0, say: job ? job.say : m.hold ? 'Stopped. What is done is kept.' : m.wait > Date.now() ? HELD[m.why] || '' : '' }; },
  async make(id, partId) { return MAKER.add([`${id}/${partId}`], true); },
  /* first: before the others (but after the one that is being made). He asked for them, so one that failed before has its turns again */
  async add(keys, first) { const m = plan(), l = keys.filter(k => !(job && job.key === k)), rest = m.q.filter(k => !l.includes(k)), k0 = job ? rest.splice(0, 1) : []; m.q = first ? [...k0, ...l, ...rest] : [...k0, ...rest, ...l]; for (const k of l) { delete m.tries[k]; delete last[k]; } m.hold = 0; if (m.why !== 'used') m.wait = 0; else if (first && keys.length === 1) m.wait = 0; save(); tell(); window.WORK?.ask(); return run(); },
  /* every part of a topic that has no class yet */
  async all(id) { const o = await TOPICS.pack(id); return o ? MAKER.add((await mine(teach(o.pack).map(p => `${id}/${p.id}`))).filter(k => !good(k) && !unheard(k))) : undefined; },
  /* listens to classes of before, one after another; those that are whole need no recording again */
  async check(keys) {
    for (const k of keys) if (unheard(k) && !toLook.includes(k)) { toLook.push(k); delete last[k]; } tell(); if (looking) return; 
    try { while ((looking = toLook.shift() || null)) { tell(); await lookAt(looking); tell(); } }
    catch (e) { last[looking] = e.say || 'It could not be checked just now. Try again in a little while.'; toLook.length = 0; } finally { looking = null; tell(); }
  },
  /* goes on: after the app was opened again, a pause, or online again */
  go() { const m = plan(); if (m.hold) return Promise.resolve(); return run(); },
  goOn() { const m = plan(); m.hold = 0; if (m.why !== 'used') m.wait = 0; save(); return run(); },
  /* the one that is being made stops where it is and the line waits; with drop, it is taken out of the line */
  stop() { if (job) job.stop.abort(); else { plan().hold = 1; save(); tell(); } },
  drop(key) { if (job && job.key === key) { job.drop = true; job.stop.abort(); } else { const m = plan(); m.q = m.q.filter(k => k !== key); save(); tell(); } },
  clear() { const m = plan(); m.q = job ? [job.key] : []; m.wait = 0; m.why = ''; m.hold = 0; if (job) { job.drop = true; job.stop.abort(); } save(); tell(); },
  async remove(key) { await MADE.drop('classes', key); await MADE.drop('words', key); if (DATA.classes) delete DATA.classes[key]; save(); tell(); },
};
window.MAKER = MAKER;
