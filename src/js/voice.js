/* The voice of the Classroom. On the phone it is Android's own (StudyFolioVoicePlugin.java): it works offline and costs nothing. In a plain browser it
   is the browser's, if it has one. speak() ends with 'end' (said whole), 'stopped', or 'none' (there is no voice: the board keeps its own time). */
import { voiced } from '../engine/speak.js';

const native = typeof NativeVoice === 'undefined' ? null : NativeVoice, web = !native && typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
let n = 0, now = null, broken = false;
const finish = (id, how) => { if (now && now.id === id) { const f = now.done; now = null; f(how); } };
if (native) try { Promise.resolve(native.addListener('voice', e => { if (e.type === 'none') broken = true; finish(e.id, e.type === 'end' ? 'end' : 'none'); })).catch(() => {}); } catch (e) { broken = true; }

export const VOICE = {
  can: () => !!(native || web) && !broken,
  /* another try after a fault, when a lesson is opened again: a voice may have been put on the phone since */
  again() { broken = false; },
  speak(text, rate = 1) {
    VOICE.stop(); const id = 'v' + ++n, t = voiced(text);
    return new Promise(done => {
      now = { id, done };
      if (native) native.speak({ id, text: t, rate }).catch(() => { broken = true; finish(id, 'none'); });
      else if (web) { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = rate; u.onend = () => finish(id, 'end'); u.onerror = () => finish(id, 'none'); web.speak(u); }
      else finish(id, 'none');
    });
  },
  stop() { if (!now) return; const id = now.id; finish(id, 'stopped'); if (native) native.stop().catch(() => {}); else if (web) web.cancel(); },
  /* the screen stays on while a lesson plays */
  awake(on) { if (native) native.awake({ on: !!on }).catch(() => {}); },
};
