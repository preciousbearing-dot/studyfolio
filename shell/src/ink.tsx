/* InkHand's own letters (src/fonts/inkhand.woff2, made by tools/make_inkfont.py): each character lies at 0xE000 + 5 × its place among the
   strokes (src/js/inkdata.js), in five slightly different turns. Only the characters the shell shows are named here. */
const AT: Record<string, number> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, x: 33, o: 24, r: 27, '+': 90, '=': 91, '(': 72, ')': 73, '-': 70, '−': 70, '×': 95, ',': 63 };
const glyph = (c: string, i: number) => (c in AT ? String.fromCharCode(0xe000 + AT[c] * 5 + ((i * 7 + 3) % 5)) : c);
/** A short line of maths in InkHand's own letters; a square is raised. */
export const inkText = (s: string) => [...s].map((c, i) => (c === '²' ? <sup key={i}>{glyph('2', i)}</sup> : glyph(c, i)));
