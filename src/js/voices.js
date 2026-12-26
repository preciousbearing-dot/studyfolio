/* Her recordings for the classes that come with the app (src/voice, made by tools/voice). The words and their times are in the app; the sound is fetched
   when a class is first watched, or all of a lesson's at once when he asks, and then stays on the phone. voice/sums.json (tools/voice_sums.py) says how
   long each file is and what it adds up to; `here` says that the files themselves are in this build (the browser's, never the phone's).
   Kept beside the classes made on the phone (made.js), as 'voice:quad/what' = { sound, sha, mime }.   DATA.voices = ['quad']: lessons he asked for whole */
import { MADE } from './made.js';

const Net = nativePlugin('StudyFolioTopics'), V = { sums: null, kept: null, now: '', share: 0, bad: false }, urls = new Map();
const tell = () => dispatchEvent(new Event('sf-voices')), keyOf = k => 'voice:' + k;
const sums = () => (V.sums ??= fetch('voice/sums.json').then(r => (r.ok ? r.json() : null)).then(s => s && s.files ? s : { here: true, files: {} }).catch(() => { V.sums = null; return { here: true, files: {} }; }));
const kept = () => (V.kept ??= MADE.rows('voice:').then(l => new Map(l)).catch(() => { V.kept = null; return new Map(); }));
const have = async (k, s) => s.here || (await kept()).get(k) === s.files[k]?.[1];
const want = () => (Array.isArray(DATA.voices) ? DATA.voices : (DATA.voices = []));
async function sha(b) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join(''); }
function bytes(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
if (Net) try { Promise.resolve(Net.addListener?.('topic', e => { if (V.now && e?.name === V.now + '.ogg') { V.share = Math.max(0, Math.min(1, +e.share || 0)); tell(); } })).catch(() => {}); } catch (e) { /* the ring then only turns */ }

/* one after another: a class he is waiting for goes before those that are fetched for later */
let line = Promise.resolve(); const going = new Map();
function get(k) { if (going.has(k)) return going.get(k); const p = line.then(() => one(k)).finally(() => going.delete(k)); going.set(k, p); line = p.catch(() => {}); return p; }
async function one(k) {
  const s = await sums(), f = s.files[k]; if (await have(k, s)) return; if (!f) throw new Error('no such recording'); if (!Net) throw new Error('no app');
  V.now = k; V.share = 0; tell();
  try {
    const r = await Net.voice({ name: k + '.ogg' }), b = bytes(r.data); if (b.length !== f[0] || await sha(b) !== f[1]) throw new Error('damaged');
    await MADE.keep('classes', { id: keyOf(k), sound: b.buffer, mime: 'audio/ogg', sha: f[1] }); (await kept()).set(k, f[1]);
  } finally { V.now = ''; V.share = 0; tell(); }
}
let run = null;
export const VOICES = {
  /* where the sound of a class is, or null when it still has to be fetched */
  async src(k) { const s = await sums(); if (s.here) return `voice/${k}.ogg`; if (urls.has(k)) return urls.get(k); if (!await have(k, s)) return null; const r = await MADE.row(keyOf(k)); if (!r || !r.sound) { (await kept()).delete(k); return null; } const u = URL.createObjectURL(new Blob([r.sound], { type: r.mime })); for (const [q, o] of urls) if (urls.size > 2) { URL.revokeObjectURL(o); urls.delete(q); } urls.set(k, u); return u; },
  async bytes(k) { return (await sums()).files[k]?.[0] || 0; }, get,
  /* the sound of a lesson's classes: how many still have to be fetched, and what they weigh */
  async left(id) { const s = await sums(), l = Object.keys(s.files).filter(k => k.startsWith(id + '/')), n = []; for (const k of l) if (!await have(k, s)) n.push(k); return { of: l.length, n: n.length, bytes: n.reduce((a, k) => a + s.files[k][0], 0), busy: want().includes(id), share: n.includes(V.now) ? V.share : 0, off: V.bad }; },
  all(id) { if (!want().includes(id)) { DATA.voices = [...want(), id]; save(); } return VOICES.go(); },
  /* every lesson he asked for, one file after another; what is left goes on when the internet is back, or when the app is next opened */
  go() { return (run ??= (async () => { await null; V.bad = false; try { while (want().length) { const id = want()[0], s = await sums(), k = await (async () => { for (const q of Object.keys(s.files)) if (q.startsWith(id + '/') && !await have(q, s)) return q; })(); if (!k) { DATA.voices = want().filter(x => x !== id); save(); tell(); continue; } const l = await VOICES.left(id); window.WORK?.on('voices', { title: "Amani's voice", text: `${l.of - l.n} of ${l.of} classes`, share: (l.of - l.n) / l.of }); await get(k); } } catch (e) { V.bad = want().length > 0; } finally { run = null; window.WORK?.off('voices'); tell(); } })()); },
};
window.WORK?.online(() => { if (want().length) VOICES.go(); });
