/* Opus packets (what a phone's own encoder gives) set into an Ogg file that <audio> plays, and the plain WAV for a phone that has no encoder.
     ogg(packets, { head, pre, frames }) → Uint8Array     packets: Uint8Array each; frames: samples at 48 000 in each; head: OpusHead, when the encoder gave one
     wav(wave, sr)                       → Uint8Array */
const CRC = new Uint32Array(256).map((_, i) => { let r = i << 24; for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
const ascii = t => Uint8Array.from(t, c => c.charCodeAt(0)), glue = l => { const o = new Uint8Array(l.reduce((a, b) => a + b.length, 0)); let n = 0; for (const b of l) { o.set(b, n); n += b.length; } return o; };
function page(packets, granule, serial, no, flags) {
  const lace = []; for (const p of packets) { let n = p.length; while (n >= 255) { lace.push(255); n -= 255; } lace.push(n); }
  const h = new Uint8Array(27 + lace.length), v = new DataView(h.buffer); h.set(ascii('OggS')); h[5] = flags; v.setUint32(6, granule % 4294967296, true); v.setUint32(10, Math.floor(granule / 4294967296), true); v.setUint32(14, serial, true); v.setUint32(18, no, true); h[26] = lace.length; h.set(lace, 27);
  const out = glue([h, ...packets]); let c = 0; for (const b of out) c = ((c << 8) ^ CRC[((c >>> 24) ^ b) & 255]) >>> 0; new DataView(out.buffer).setUint32(22, c, true); return out;
}
export function ogg(packets, { head = null, pre = 312, frames = 960, sr = 24000 } = {}) {
  if (!head) { head = new Uint8Array(19); head.set(ascii('OpusHead')); const v = new DataView(head.buffer); head[8] = 1; head[9] = 1; v.setUint16(10, pre, true); v.setUint32(12, sr, true); }
  const tags = glue([ascii('OpusTags'), Uint8Array.of(10, 0, 0, 0), ascii('StudyFolio'), Uint8Array.of(0, 0, 0, 0)]), out = [page([head], 0, 7, 0, 2), page([tags], 0, 7, 1, 0)]; let no = 2, set = [], laced = 0, g = 0;
  packets.forEach((p, i) => { const n = Math.floor(p.length / 255) + 1; if (set.length && (laced + n > 250 || set.length >= 50)) { out.push(page(set, g, 7, no++, 0)); set = []; laced = 0; } set.push(p); laced += n; g += Array.isArray(frames) ? frames[i] : frames; });
  out.push(page(set, g, 7, no, 4)); return glue(out);
}
export function wav(wave, sr) {
  const o = new Uint8Array(44 + wave.length * 2), v = new DataView(o.buffer); o.set(ascii('RIFF')); v.setUint32(4, 36 + wave.length * 2, true); o.set(ascii('WAVEfmt '), 8); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); o.set(ascii('data'), 36); v.setUint32(40, wave.length * 2, true);
  for (let i = 0; i < wave.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, wave[i])) * 32767, true); return o;
}
/* 16-bit samples as they come from the voice → Float32Array */
export const floats = b => { const n = b.length >> 1, o = new Float32Array(n), v = new DataView(b.buffer, b.byteOffset, n * 2); for (let i = 0; i < n; i++) o[i] = v.getInt16(i * 2, true) / 32768; return o; };
/* the same sound at 16 000 a second, for the listener */
export function slower(w, from, to = 16000) { const k = from / to, n = Math.floor(w.length / k), o = new Float32Array(n); for (let i = 0; i < n; i++) { const a = i * k, b = Math.min(w.length, a + k); let s = 0, c = 0; for (let j = Math.floor(a); j < b; j++) { s += w[j]; c++; } o[i] = s / (c || 1); } return o; }
