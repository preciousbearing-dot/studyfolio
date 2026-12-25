/* Amani's signet, alive: a dark glass with light moving in it, drawn once by the graphics chip and copied to every place where her face
   stands. It runs only while it can be seen, slowly while she rests, and not at all while she is half hidden (rest) or where the phone
   asks for less motion. From docs/design/new-look-2/amani.js. */
export type Mood = 'idle' | 'reading' | 'thinking' | 'answering' | 'hint';
const MOODS: Record<Mood, number[]> = { idle: [0.16, 0.12, 0.1, 0], reading: [0.55, 0.5, 0.3, 1], thinking: [1.9, 0.8, 0.55, 0], answering: [0.85, 1, 0.75, 0], hint: [0.4, 0.95, 1, 0] };
const SHADER = `precision highp float;uniform float ph,en,go,sw,t;uniform vec3 gw;
float n(vec2 q){for(int i=1;i<6;i++){float k=float(i);q+=.58/k*sin(k*q.yx*1.55+ph*(.7+.12*k)+k*1.7);}return .5+.5*sin(q.x*1.2+q.y);}
void main(){vec2 p=(gl_FragCoord.xy/220.*2.-1.);float r=length(p);if(r>1.){gl_FragColor=vec4(0.);return;}
float z=sqrt(max(0.,1.-r*r));vec3 A=vec3(.022,.024,.034),B=vec3(.13,.145,.21),G=gw,W=vec3(.92,.95,1.);
vec3 c=mix(A,B*.8,.5+.5*p.y)*(.5+.5*z);float f=n(p*1.1+vec2(0.,1.)),h=n(p*1.9+3.);
c+=G*exp(-length(p-vec2(.02,.16))*2.5)*(.16+.95*en)*(.6+.6*f);c+=G*pow(max(0.,1.-abs(h-.55)*1.9),8.)*(.04+.55*en*(.4+go));c+=mix(G,W,.35)*pow(1.-z,3.)*(.16+.4*en);
if(sw>.01){float y=fract(t*.55)*2.8-1.4;c+=W*exp(-abs(p.y+y)*13.)*.42*sw;}
float al=smoothstep(1.,.975,r);gl_FragColor=vec4(c*al,al);}`;

const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let gl: WebGLRenderingContext | null = null, from: HTMLCanvasElement | null = null, tried = false;
const U: Record<string, WebGLUniformLocation | null> = {};
function begin(): void {
  tried = true;
  from = document.createElement('canvas');
  from.width = from.height = 220;
  from.addEventListener('webglcontextlost', () => { gl = null; tried = false; });
  gl = from.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return;
  const g = gl, shader = (kind: number, text: string) => { const s = g.createShader(kind)!; g.shaderSource(s, text); g.compileShader(s); return s; }, p = g.createProgram()!;
  g.attachShader(p, shader(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  g.attachShader(p, shader(g.FRAGMENT_SHADER, SHADER));
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) { gl = null; return; }
  g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(g.getAttribLocation(p, 'a'), 2, g.FLOAT, false, 0, 0);
  for (const k of ['ph', 'en', 'go', 'sw', 't', 'gw']) U[k] = g.getUniformLocation(p, k);
}

const faces = new Set<HTMLCanvasElement>();
let mood: Mood = 'idle', now = [...MOODS.idle], ph = 2, last = 0, timer = 0, resting = false, frames = 0;
/** The light in the glass: the theme's own strong colour. */
function light(): [number, number, number] {
  const m = /^#([0-9a-f]{6})/i.exec(getComputedStyle(document.documentElement).getPropertyValue('--forest').trim());
  if (!m) return [0.3, 0.42, 1];
  const c = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255), most = Math.max(...c, 0.01);
  return c[2] > 0.6 && c[2] === most && c[0] < 0.45 ? [0.3, 0.42, 1] : (c.map(v => (v / most) ** 2.2) as [number, number, number]);
}
let glow: [number, number, number] | null = null, glowOf = '';
function frame(ts: number): void {
  timer = 0;
  const seen = [...faces].filter(f => f.isConnected && f.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) !== false);
  if (document.hidden || !seen.length) return;
  if (!tried) begin();
  if (!gl || !from) return;
  const dt = Math.min(0.08, (ts - last) / 1000), to = MOODS[mood], T = calm ? 0 : ts / 1000;
  last = ts;
  now = now.map((v, i) => v + (to[i] - v) * (calm ? 1 : Math.min(1, dt * 4.5)));
  if (!calm) ph += now[0] * dt * 1.7;
  const look = document.getElementById('sf-look')?.textContent?.slice(0, 400) ?? '';
  if (!glow || look !== glowOf) { glow = light(); glowOf = look; }
  gl.uniform1f(U.ph, ph);
  gl.uniform1f(U.en, now[1] * (mood === 'answering' ? 0.78 + 0.22 * Math.sin(T * 6.2) : mood === 'idle' ? 1 + 0.6 * Math.sin(T * 1.25) : 1));
  gl.uniform1f(U.go, now[2]);
  gl.uniform1f(U.sw, now[3]);
  gl.uniform3fv(U.gw, glow);
  gl.uniform1f(U.t, T);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  for (const c of seen) { const x = c.getContext('2d'); if (x) { x.clearRect(0, 0, c.width, c.height); x.drawImage(from, 0, 0, c.width, c.height); } }
  frames++;
  if (!calm && !resting) again(mood === 'idle' ? 60 : 33);
}
function again(ms: number): void {
  if (!timer) timer = window.setTimeout(() => requestAnimationFrame(frame), ms);
}
/** Draws her again: a face came, her mood or the colours changed. */
export const wake = (): void => again(0);
export function setMood(m: Mood): void { if (m !== mood) { mood = m; wake(); } }
/** While she is half hidden she is a picture, not a film: the phone keeps its strength for the page. */
export function rest(on: boolean): void { if (on !== resting) { resting = on; wake(); } }
export const facesDrawn = (): number => frames;
export function addFace(c: HTMLCanvasElement): () => void { faces.add(c); wake(); return () => faces.delete(c); }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

/* ---- the two bubbles, drawn to the size of what she says (docs/design/new-look-2/themes.js) ---- */
export type Bubble = 'think' | 'speech';
export function bubble(kind: Bubble, w: number, h: number, left = false, under = false): string {
  const I = 'var(--bi)', F = 'var(--bf)', T = 12, W = w + 4, H = h + T, n = w - 25, flip = `transform="${left ? `translate(${w} 0) scale(-1 1)` : ''} ${under ? `translate(0 ${H}) scale(1 -1)` : ''}"`;
  if (kind === 'speech') {
    const r = Math.min(h / 2, 32), pill = (x: number, y: number, ww: number, hh: number) => `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" rx="${r}"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><g ${flip}><g fill="${I}">${pill(4, 3.5, w - 2.6, h - 3)}</g><g fill="${F}" stroke="${I}" stroke-width="2.2" stroke-linejoin="round">${pill(1.2, 1.2, w - 2.4, h - 2.4)}<path d="M${n - 17} ${h - 1.4}q3 9 17 ${T - 1}q-5-6-4-${T - 1}"/></g><path d="M${n - 17.5} ${h - 4}h15v3.6h-15z" fill="${F}"/><path d="M${w - r - 3} 7.5a${r - 7} ${r - 7} 0 0 1 ${r - 4} ${r - 5}" fill="none" stroke="${I}" stroke-width="2" stroke-linecap="round"/></g></svg>`;
  }
  const egg = (dx: number, dy: number, g: number) => {
    let d = '';
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24, s = (v: number) => Math.sign(v) * Math.abs(v) ** 0.78;
      d += (i ? 'L' : 'M') + (w / 2 + dx + (w / 2 - 1.4 + g) * s(Math.cos(a))).toFixed(1) + ' ' + (h / 2 + dy + (h / 2 - 1.4 + g) * s(Math.sin(a))).toFixed(1);
    }
    return `<path d="${d}z"/>`;
  };
  const c = [[w * 0.8, h * 0.87, h * 0.13, h * 0.12]], tr = [[n - 1, h + 1.6, 5.4, 5.4], [n + 7, h + 9, 2.7, 2.7]], E = (l: number[][], dx: number, dy: number, g = 0) => l.map(e => `<ellipse cx="${e[0] + dx}" cy="${e[1] + dy}" rx="${e[2] + g}" ry="${e[3] + g}"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><g ${flip}><g fill="${I}">${egg(1.6, 3, 0)}${egg(0, 0, 1.1)}${E(c, 1.6, 3)}${E(c, 0, 0, 1.1)}</g><g fill="${F}">${egg(0, 0, -1.1)}${E(c, 0, 0, -1.1)}</g><g fill="${F}" stroke="${I}" stroke-width="1.9">${E(tr, 0, 0)}</g></g></svg>`;
}
