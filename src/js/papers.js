/* The files of the Library (0.41.0): PDFs and photos he keeps next to his notebooks, such as past questions or his teacher's notes. The files lie in the
   app's own folder on the phone, looked after by StudyFolioPapersPlugin.java, which also draws a page of one as a picture; the page here only shows it.
     DATA.files = [{ id, name, kind: 'pdf' | 'photo', pages, bytes, at, page, open }]   newest first; page: where he was; open: when he last looked
   They are not part of a saved copy, and they stay on this phone. */
const Phone = nativePlugin('StudyFolioPapers'), Out = nativePlugin('Share');
const WHY = { nophone: 'Files can be kept in the app on your phone.', locked: 'This PDF is locked with a password. Save it without one first, then add it.', big: 'This file is too big. Up to 100 MB can be kept.', full: 'There is not enough room on this phone for it.', unread: 'This file could not be opened. A PDF or a picture is what can be kept here.', gone: 'This file is no longer on the phone.', nopicker: 'This phone has no app to choose a file with.', canceled: '' };
const why = e => { const k = String((e && e.message) || e); return k in WHY ? WHY[k] : WHY.unread; };
const tell = () => dispatchEvent(new Event('sf-files')), newId = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const list = () => (Array.isArray(DATA.files) ? DATA.files : (DATA.files = [])), get = id => list().find(f => f.id === id);
const plain = (n, d) => String(n || '').replace(/\.(pdf|jpe?g|png|webp|heic|heif|gif|bmp)$/i, '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').replace(/[_\s]+/g, ' ').trim().slice(0, 80) || d;
const day = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
function added(id, r, name) {
  const f = { id, name: plain(name ?? r.name, r.kind === 'pdf' ? 'PDF of ' + day() : 'Photo of ' + day()), kind: r.kind === 'pdf' ? 'pdf' : 'photo', pages: Math.max(1, r.pages | 0), bytes: Math.max(0, +r.bytes || 0), at: Date.now(), page: 0 };
  list().unshift(f); save(); tell(); return f;
}
const FILEBOX = {
  list, get,
  /* → { file } or { say }: say is '' when he only changed his mind */
  async pick() { if (!Phone) return { say: WHY.nophone }; const id = newId(); try { return { file: added(id, await Phone.pick({ id })) }; } catch (e) { return { say: why(e) }; } },
  /* a photo is framed first (snap.js), then kept; done(file, say) comes when it is */
  async photo(done) {
    if (!Phone) return done(null, WHY.nophone); const id = newId(); await import('./snap.js');
    SNAP.shoot(true, { photo: async url => { try { done(added(id, await Phone.put({ id, data: url.slice(url.indexOf(',') + 1), name: '' }))); } catch (e) { done(null, why(e)); } }, say: 'Frame the page', go: 'Keep it' });
  },
  /* one page as a data address of a JPEG; the last few are remembered */
  async page(id, n, width) {
    const k = [id, n, width].join(); if (seen.has(k)) return seen.get(k); if (!Phone) throw new Error(WHY.nophone);
    const p = Phone.page({ id, n, width }).then(r => ({ url: 'data:image/jpeg;base64,' + r.data, w: r.w, h: r.h }), e => { seen.delete(k); throw new Error(why(e)); });
    seen.set(k, p); if (seen.size > 8) seen.delete(seen.keys().next().value); return p;
  },
  /* a small one for the shelf: kept with the list, so the Library opens without the phone drawing a page again */
  async face(id) {
    const { MADE } = await import('./made.js'), k = 'face:' + id, r0 = await MADE.row(k); if (r0) return r0.url;
    const r = await FILEBOX.page(id, 0, 200); if (get(id)) MADE.keep('classes', { id: k, url: r.url }).catch(() => {}); return r.url;
  },
  at(id, page) { const f = get(id); if (!f) return; const n = Math.max(0, Math.min(f.pages - 1, page | 0)); if (f.page === n && f.open > Date.now() - 6e4) return; f.page = n; f.open = Date.now(); save(); },
  rename(id, name) { const f = get(id); if (f && plain(name, '')) { f.name = plain(name, ''); save(); tell(); } },
  async drop(id) { DATA.files = list().filter(f => f.id !== id); for (const k of [...seen.keys()]) if (k.startsWith(id + ',')) seen.delete(k); save(); tell(); try { await (await import('./made.js')).MADE.drop('classes', 'face:' + id); await Phone?.drop({ id }); } catch (e) { /* it is off the shelf */ } },
  async send(id) { const f = get(id); if (!f || !Phone || !Out) return WHY.nophone; try { const r = await Phone.lend({ id, name: f.name + (f.kind === 'pdf' ? '.pdf' : '.jpg') }); await Out.share({ dialogTitle: 'Send ' + f.name, files: [r.uri] }); return ''; } catch (e) { const t = String((e && e.message) || e); return /cancel/i.test(t) ? '' : why(e); } },
  /* a page of it is the photo the questions are read from: kept until the notebook he chooses has opened (exercise.js wanted) */
  wait: null, async hold(id, n) { FILEBOX.wait = null; const r = await FILEBOX.page(id, n, 2200); FILEBOX.wait = await blob(r.url); },
};
const seen = new Map();
async function blob(url) { const s = atob(url.slice(url.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); }
window.FILEBOX = FILEBOX;
export { FILEBOX };
