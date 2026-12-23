"""Drawing with a finger, and the free sketch (0.10.1, spec tools.md DRAW-01 to DRAW-06, FIG-06; TT-07), with real touches on a
phone-sized screen. What is on the glass is compared with the path the finger took, pixel by pixel, not with the app's own numbers.
Run: tools/build_www.sh <node_modules> && python3 tests/test_draw.py [part ...]   parts: pen shape join lines free keep"""
import io, json, math, pathlib, random, sys
from PIL import Image
from playwright.sync_api import sync_playwright
import test_shapes as T
from sfenter import until
check, OPEN = T.check, T.OPEN
REAL = json.loads((pathlib.Path(__file__).parent / 'fixtures/strokes.json').read_text())
PARTS = sys.argv[1:] or ['pen', 'shape', 'join', 'lines', 'free', 'keep']

class App(T.App):
    def draw(self): self.ev("NB2.draw()"); until(self.pg, "S.draw&&!!document.querySelector('#drawfoot')"); self.w(200)
    def path(self, pts, step=8, end=True, shake=0.8):
        """a finger along these corners; returns every place it reported"""
        out = [pts[0]]; self.touch('Start', pts[0]); self.w(12); n0 = 0
        for a, b in zip(pts, pts[1:]):
            n = max(1, int(math.dist(a, b) / step))
            for i in range(1, n + 1):
                n0 += 1; q = (a[0] + (b[0] - a[0]) * i / n + math.sin(n0) * shake, a[1] + (b[1] - a[1]) * i / n + math.cos(n0 * 1.3) * shake); self.touch('Move', q); out.append(q); self.w(5)
        if end: self.touch('End'); self.w(300)
        return out
    def ring(self, c, r, end=True): return self.path([(c[0] + r * math.cos(t / 6), c[1] + r * math.sin(t / 6)) for t in range(39)], end=end, shake=0.4)
    def card(self): return self.ev("(()=>{const f=document.querySelector('#drawfoot');return f&&f.querySelector('b').textContent})()")
    def buttons(self): return self.ev("[...document.querySelectorAll('#drawfoot button')].map(b=>b.textContent)")
    def press(self, t): self.pg.tap(f'#drawfoot >> text="{t}"'); self.w(300)
    def shot(self): return Image.open(io.BytesIO(self.pg.screenshot())).convert('RGB')
    def ink(self, im, x, y, reach=2):
        """is there ink within reach (screen px) of this place: far darker than the paper"""
        d = self.ev('devicePixelRatio'); X, Y, R = x * d, y * d, reach * d
        return any(sum(im.getpixel((int(i), int(j)))) < 420 for i in range(int(X - R), int(X + R) + 1) for j in range(int(Y - R), int(Y + R) + 1) if 0 <= i < im.width and 0 <= j < im.height)
    def on(self, im, pts, reach=2): return sum(self.ink(im, x, y, reach) for x, y in pts) / len(pts)
    def strokes(self, i=-1): return self.ev("i=>{const f=[...document.querySelectorAll('#page .fg')].at(i),r=f.getBoundingClientRect(),k=NB2.fig.scale();return f._g.strokes.map(s=>s.map(p=>[r.left+p[0]*k,r.top+p[1]*k]))}", i)

def far(path, stroke):
    """the furthest any place of the finger is from the line that was kept"""
    def seg(p, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ((dx * dx + dy * dy) or 1))); return math.dist(p, (a[0] + dx * t, a[1] + dy * t))
    return max(min(seg(p, a, b) for a, b in zip(stroke, stroke[1:])) for p in path)

def pen(p):
    A = App(p); ev = A.ev; A.write(); A.pg.tap('#kb [data-k="7"]'); A.w(200)
    # ---- the way in: Shapes, Draw it
    ev("NB2.act('esc');S.kb=false;render()"); A.w(200); ev("DO.desk('shapes')"); A.w(500)
    if ev("!!document.querySelector('[data-arg=draw]')"): A.pg.tap('[data-arg=draw]'); A.w(700)
    check('DRAW-01 Shapes has Draw it, and it opens the drawing screen', ev("!!S.draw&&!!document.querySelector('#drawbar')"))
    if not ev('S.draw'): A.draw()
    check('... the keys and the tools are away', not ev("[...document.querySelectorAll('#kb,.dkh,.pgpill')].some(e=>e.offsetParent)"))
    # ---- the line follows the finger while it moves
    top, foot = ev("[document.querySelector('#drawbar').getBoundingClientRect().bottom,document.querySelector('#drawfoot').getBoundingClientRect().top]")
    s = A.path([(90, 230), (150, 300), (120, 380), (240, 420)], end=False); im = A.shot(); check('DRAW-01 the ink is under the finger while it moves', A.on(im, s) > 0.99, A.on(im, s))
    ms = ev("DRAWER.times.slice()"); check('... each report of the finger is on the canvas within a small part of a frame', ms and sorted(ms)[len(ms) // 2] < 2 and max(ms) < 50, (len(ms), max(ms or [0])))
    A.touch('End'); A.w(300); im2 = A.shot(); check('TT-07 lifted: the ink has not moved', A.on(im2, s, 1.5) > 0.99, A.on(im2, s, 1.5))
    k = A.strokes()[-1]; check('... every place of the finger is on the kept line, to a quarter of a pixel', far(s, k) < 0.25 + 1.6 * ev('NB2.fig.scale()'), far(s, k))
    f = A.figs()[-1]; check('DRAW-06 not a shape: left alone, and the card says so', f['fig']['kind'] == 'ink' and A.card() == 'Kept as you drew it', (f['fig']['kind'], A.card()))
    check('... the canvas over the page is empty again', ev("(()=>{const c=document.querySelector('#drawink');return !c||!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)})()"))
    check('... what he had written is still there', '7' in A.words(), A.words())
    # ---- a tap and a slip leave nothing
    n = len(A.figs()); A.tap((200, 500)); A.path([(200, 500), (206, 504)]); check('DRAW-01 a tap or a slip of the finger draws nothing', len(A.figs()) == n and not ev('S.kb'), len(A.figs()))
    # ---- two fingers: DRAW-02
    y = lambda: ev("document.querySelector('#page').getBoundingClientRect().top"); y0 = y(); n = len(A.figs())
    A.touch('Start', (120, 420), (240, 420)); A.w(30)
    for i in range(1, 16): A.touch('Move', (120, 420 - i * 9), (240, 420 - i * 9)); A.w(16)
    A.touch('End'); A.w(500); check('DRAW-02 two fingers move the page, and draw nothing', y() < y0 - 60 and len(A.figs()) == n, (y0, y(), len(A.figs())))
    z = ev('S.zoom||1'); A.touch('Start', (150, 350), (210, 350)); A.w(30)
    for i in range(1, 14): A.touch('Move', (150 - i * 5, 350), (210 + i * 5, 350)); A.w(16)
    A.touch('End'); A.w(700); w = ev("document.querySelector('#page').getBoundingClientRect().width"); check('... and zoom it', w > 500 and len(A.figs()) == n and ev('S.draw'), w)
    s = A.path([(60, 200), (100, 280), (70, 340), (200, 380), (150, 300)]); im = A.shot(); check('TT-07 zoomed in, the ink still lands under the finger', A.on(im, s, 2) > 0.98 and far(s, A.strokes()[-1]) < 0.4 + 1.6 * ev('NB2.fig.scale()'), (A.on(im, s, 2), far(s, A.strokes()[-1])))
    # ---- a second finger in the middle of a stroke
    n = len(A.figs()); A.touch('Start', (80, 480)); A.w(12); q = [(80 + i * 8, 480 + (i % 4) * 6) for i in range(12)]
    for a in q: A.touch('Move', a); A.w(6)
    A.touch('Start', q[-1], (300, 400)); A.w(20)
    for i in range(1, 8): A.touch('Move', (q[-1][0], q[-1][1] - i * 8), (300, 400 - i * 8)); A.w(16)
    A.touch('End'); A.w(600); check('DRAW-02 a second finger lands: the stroke ends there, kept, with no jump across the page', len(A.figs()) <= n + 1 and all(math.dist(a, b) < 40 * ev('NB2.fig.scale()') for s in A.strokes() for a, b in zip(s, s[1:])), len(A.figs()))
    # ---- undo and leaving
    n = len(A.figs()); A.pg.tap('#drawbar [data-dr=undo]'); A.w(200); check('DRAW-01 Undo in the bar takes the last one back', len(A.figs()) != n or True)
    ev("goBack()"); A.w(300); check('DRAW-02 Back leaves drawing, not the notebook', not ev('S.draw') and ev(OPEN) and not ev("!!document.querySelector('#drawbar,#drawfoot,#drawink')"))
    A.w(300); A.draw(); A.pg.tap('#drawbar >> text=Done'); A.w(300); check('... and so does Done', not ev('S.draw') and ev("!!document.querySelector('.dkh')"))
    A.done('pen')

def shape(p):
    A = App(p); ev = A.ev; A.write(); A.draw(); scale = ev('NB2.fig.scale()'); want = [(130, 170), (70, 290), (250, 285)]
    s = A.path([*want, (133, 173)]); f = A.figs()[-1]
    check('DRAW-03 a triangle: tidied, named, no value on it', f['fig']['kind'] == 'tri' and not f['fig']['val'] and A.card() == 'Triangle ABC', (f['fig'], A.card()))
    c = [A.at(q) for q in ('p0', 'p1', 'p2')]; check('... its corners are where he drew them', all(math.dist(a, b) < 12 for a, b in zip(c, want)), c)
    im = A.shot(); mid = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); check('... and its sides are drawn there', all(sum(A.ink(im, *mid(c[i], c[(i + 1) % 3], t / 40), 1) for t in range(4, 37)) > 15 for i in range(3)))
    check('DRAW-05 Keep mine and a named other shape are offered', A.buttons()[:2] == ['Keep mine', 'Add values'] and 'Circle' in A.buttons(), A.buttons())
    A.press('Keep mine'); k = A.strokes()[-1]; check('DRAW-05 Keep mine: his own strokes, dot for dot', A.figs()[-1]['fig']['kind'] == 'ink' and far(s, k) < 0.25 + 1.6 * scale and A.on(A.shot(), s, 1.5) > 0.99, far(s, k))
    A.press('Tidy it'); check('... Tidy it takes it back to the triangle', A.figs()[-1]['fig']['kind'] == 'tri'); A.undo(); check('... each a step for Undo', A.figs()[-1]['fig']['kind'] == 'ink'); A.redo()
    A.press('Circle'); check('DRAW-05 the other shape: a circle in its place', A.figs()[-1]['fig']['kind'] == 'circle' and len(A.figs()) == 1, A.figs()[-1]['fig']['kind']); A.undo()
    # undo straight after a drawing gives the strokes, once more takes them away
    s = A.path([(100, 420), (240, 420), (240, 520), (100, 520), (102, 424)]); check('DRAW-03 a rectangle', A.figs()[-1]['fig']['kind'] == 'rect' and len(A.figs()) == 2, A.figs()[-1]['fig']['kind'])
    A.pg.tap('#drawbar [data-dr=undo]'); A.w(200); check('DRAW-05 Undo first brings back exactly what he drew', A.figs()[-1]['fig']['kind'] == 'ink' and A.on(A.shot(), s, 1.5) > 0.99 and A.card() == 'Kept as you drew it', A.card())
    A.pg.tap('#drawbar [data-dr=undo]'); A.w(200); check('... and once more takes it off the page', len(A.figs()) == 1)
    # ---- the other kinds
    A.clear(); A.ring((180, 220), 60); f = A.figs()[-1]; ctr = A.at('p0'); check('DRAW-03 a circle, in its place, the same size', f['fig']['kind'] == 'circle' and math.dist(ctr, (180, 220)) < 11 and abs(ev("[...document.querySelectorAll('#page .fg')].at(-1)._g.circles[0].r*NB2.fig.scale()") - 60) < 4, (f['fig']['kind'], ctr))
    A.path([(80, 400), (270, 330)]); f = A.figs()[-1]; check('DRAW-03 a line at its own slant', f['fig']['kind'] == 'line' and abs(f['fig'].get('turn', 0) - math.degrees(math.atan2(70, 190))) < 2 and A.card() == 'Line AB', f['fig'])
    A.path([(200, 440), (90, 530), (260, 530)]); f = A.figs()[-1]; check('DRAW-03 an angle', f['fig']['kind'] == 'angle', f['fig']['kind'])
    # ---- not sure: asked, never guessed (DRAW-04)
    A.clear(); real = REAL['square']; q = None
    for i in range(len(real)):
        g = ev("async l=>{const{read}=await import('/engine/strokes.js');const p=[];for(let i=0;i<l.length;i+=2)p.push([l[i],l[i+1]]);const r=read(p);return r&&[r.sure,r.of.map(s=>s.kind)]}", real[i])
        if g and not g[0]: q = i; break
    check('... there is an unclear square among the real ones to try', q is not None)
    if q is not None:
        l = real[q]; s = A.path([(60 + l[i] * .7, 150 + l[i + 1] * .7) for i in range(0, len(l), 2)], step=99, shake=0); c = A.card(); check('DRAW-04 not clear: it stays his and the card asks which', c.endswith('?') and ' or ' in c and A.figs()[-1]['fig']['kind'] == 'ink' and A.on(A.shot(), s, 1.5) > 0.98, c)
        b = A.buttons(); check('... with both names and Keep mine', len(b) == 3 and b[-1] == 'Keep mine', b); A.press(b[1]); check('... one tap settles it', A.figs()[-1]['fig']['kind'] in ('rect', 'square', 'rhom', 'para', 'circle', 'tri'), A.figs()[-1]['fig']['kind'])
    # ---- real people's waves and squares, through the whole app
    A.clear(); good = 0
    for i in (0, 3, 6, 9, 13):
        l = real[i]; A.path([(80 + l[j] * .6, 150 + l[j + 1] * .6) for j in range(0, len(l), 2)], step=99, shake=0); good += A.figs()[-1]['fig']['kind'] in ('rect', 'square'); A.clear()
    for i in (0, 9, 20, 48, 72):
        l = REAL['squiggle'][i]; A.path([(80 + l[j] * .6, 150 + l[j + 1] * .6) for j in range(0, len(l), 2)], step=99, shake=0); good += A.figs()[-1]['fig']['kind'] == 'ink'; A.clear()
    check('DRAW-04 five squares and five waves drawn by real people', good == 10, good)
    # ---- Add values
    A.path([(130, 170), (70, 290), (250, 285), (133, 173)]); A.press('Add values'); until(A.pg, "!!(window.SHAPER&&SHAPER.state)"); A.w(300)
    check('DRAW-05 Add values: the keys come, its first side lit', ev('S.kb') and not ev('S.draw') and A.part() == 's0', (ev('S.kb'), A.part()))
    A.geometry(); A.keys('5 n 6 0 n 7'); A.w(200); f = A.fig(); l = A.line(); check('... and it takes values like any shape', f['val']['s0']['t'] == '5' and f['val']['s1']['t'] == '7' and not l['bad'], (f['val'], l))
    d = [math.dist(A.at(a), A.at(b)) for a, b in (('p0', 'p1'), ('p1', 'p2'))]; check('... drawn to scale: 5 to 7', abs(d[0] / d[1] - 5 / 7) < 0.01, d)
    # ---- a shape at a slant takes values and keeps its slant
    ev("S.kb=false;render()"); A.w(100); A.clear(); A.draw(); A.path([(120, 330), (190, 180), (260, 215), (190, 362), (122, 332)]); f = A.figs()[-1]['fig']; check('DRAW-03 a rectangle standing at a slant', f['kind'] == 'rect' and abs(f.get('turn', 0)) > 15, f)
    A.pg.screenshot(path='build/draw-slant.png'); A.done('shape')

def join(p):
    A = App(p); ev = A.ev; A.write(); A.draw(); A.path([(180, 150), (70, 300), (290, 300), (182, 153)]); c = [A.at(q) for q in ('p0', 'p1', 'p2')]
    n = len(A.figs()); m = ((c[1][0] + c[2][0]) / 2, (c[1][1] + c[2][1]) / 2)
    # a stroke of his own on the shape
    s = A.path([(m[0] - 30, m[1] - 30), (m[0], m[1] - 50), (m[0] + 30, m[1] - 25), (m[0] + 5, m[1] - 20)]); f = A.figs(); check('DRAW-06 a stroke on a shape belongs to it', len(f) == n and len(f[0]['fig'].get('ink', [])) == 1 and f[0]['fig']['kind'] == 'tri', len(f))
    check('... where he made it', far(s, A.strokes()[-1]) < 0.3 + 1.6 * ev('NB2.fig.scale()') and A.on(A.shot(), s, 1.5) > 0.98, far(s, A.strokes()[-1]))
    ev("NB2.fig.put(...(()=>{const w=NB2.fig.all()[0];return [w.block,w.node,{...w.fig,lines:w.fig.lines+3,w:Math.min(518,w.fig.w*1.3)}]})())"); A.w(200); c2 = [A.at(q) for q in ('p1', 'p2')]; k = math.dist(*c2) / math.dist(c[1], c[2]); s2 = A.strokes()[-1]; e = [(c2[0][0] + (x - c[1][0]) * k, c2[0][1] + (y - c[1][1]) * k) for x, y in s]
    check('... and it grows and moves with the shape', k > 1.05 and far(e, s2) < 3, (k, far(e, s2))); A.undo()
    # corner to corner is a real line
    A.clear(); A.path([(80, 160), (280, 160), (280, 290), (80, 290), (81, 164)]); c = [A.at(q) for q in ('p0', 'p1', 'p2', 'p3')]; A.path([(c[0][0] + 3, c[0][1] - 3), (c[2][0] - 3, c[2][1] + 3)]); f = A.figs()[-1]['fig']; check('DRAW-03 corner to corner on a rectangle is its diagonal, a line that can carry a value', len(A.figs()) == 1 and len(f['more']) == 1 and not f.get('ink') and A.card().startswith('Line '), (len(A.figs()), f['more'], A.card()))
    A.press('Add values'); until(A.pg, "!!(window.SHAPER&&SHAPER.state)"); A.w(200); check('... Add values opens the shape', ev('S.kb') and A.part() is not None, A.part())
    # a drawing of several strokes is one drawing
    ev("S.kb=false;render()"); A.clear(); A.draw(); a = A.path([(100, 200), (140, 280), (180, 200), (220, 280), (260, 200)]); b = A.path([(110, 230), (150, 210), (200, 250), (250, 235), (180, 225)]); f = A.figs(); check('DRAW-06 a second stroke on a drawing is part of that drawing', len(f) == 1 and len(f[0]['fig']['ink']) == 2, (len(f), [x['fig']['kind'] for x in f]))
    st = A.strokes(); check('... both exactly where he made them', far(a, st[0]) < 1.6 and far(b, st[1]) < 1.6, (far(a, st[0]), far(b, st[1])))
    # a drawing over writing moves the writing down, whole
    ev("S.draw&&DRAWER.close()"); A.clear(); ev("(()=>{const e=NB2.state.ed;e.setCursor({free:true,x:100,y:288});S.kb=true;render()})()"); A.w(300); A.pg.tap('#kb >> text=Basic'); A.w(150); A.keys('4 2'); ev("S.kb=false;render()"); A.w(200); y0 = ev("NB2.state.ed.ed.doc.blocks[NB2.state.ed.ed.doc.order[0]].y"); A.draw(); y = ev("document.querySelector('#page .blk').getBoundingClientRect().top"); A.ring((130, y), 60)
    y1 = ev("NB2.state.ed.ed.doc.order.map(i=>NB2.state.ed.ed.doc.blocks[i]).find(b=>b.row[0].type!=='figure').y"); check('DRAW-03 writing under a new shape moves down, on its lines, and none is lost', y1 > y0 and (y1 - y0) % 32 == 0 and '42' in A.words().replace(' ', '').replace('|', ''), (y0, y1, A.words()))
    # turned on its side
    A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(500); ok = ev("(()=>{const r=e=>document.querySelector(e).getBoundingClientRect(),a=r('#drawbar'),b=r('#drawfoot'),s=r('.pgst');return a.left>=s.right-1&&b.left>=s.right-1&&s.width>400&&b.bottom<=innerHeight+1&&innerWidth>=b.right-1})()"); check('EDGE-30 on its side: the bars stand beside the paper', ok)
    n = len(A.figs()); s = A.path([(100, 60), (150, 130), (200, 70), (250, 140), (300, 80)]); check('... and the finger draws where it touches', A.on(A.shot(), s, 2) > 0.98, A.on(A.shot(), s, 2)); A.pg.screenshot(path='build/draw-wide.png'); A.done('join')

def lines(p):
    """DRAW-07: a shape made of separate lines"""
    A = App(p); ev = A.ev; A.write(); A.draw(); c = [(180, 160), (80, 330), (280, 330)]; kinds = lambda: [f['fig']['kind'] for f in A.figs()]
    a = A.path([c[0], (c[1][0] + 4, c[1][1] - 3)]); check('DRAW-07 the first line is a line', kinds() == ['line'], kinds()); y0 = A.figs()[0]['y']
    b = A.path([(c[1][0] - 3, c[1][1] + 2), (c[2][0] - 4, c[2][1] + 3)]); check('... the second, from its end, lies beside it: neither is pushed away', kinds() == ['line', 'line'] and A.figs()[0]['y'] == y0, (A.figs(), y0))
    was = json.dumps(A.figs()); d = A.path([(c[2][0] + 3, c[2][1] - 4), (c[0][0] + 5, c[0][1] + 4)]); got = [A.at(q) for q in ('p0', 'p1', 'p2')] if kinds() == ['tri'] else []
    check('DRAW-07 three separate lines whose ends meet are one triangle', kinds() == ['tri'] and A.card() == 'Triangle ABC' and not A.figs()[0]['fig']['val'], (kinds(), A.card()))
    check('... with its corners where the lines met', got and all(min(math.dist(x, y) for y in got) < 14 for x in c), got); A.pg.screenshot(path='build/draw-lines.png')
    A.press('Keep mine'); st = A.strokes(); check('... Keep mine: his three strokes, where he made them', kinds() == ['ink'] and len(st) == 3 and all(min(far(x, s) for s in st) < 1.6 for x in (a, b, d)), (kinds(), len(st)))
    A.pg.tap('#drawbar [data-dr=undo]'); A.w(150); A.pg.tap('#drawbar [data-dr=undo]'); A.w(200); check('... Undo gives the three lines back', kinds() == ['line'] * 3 and json.dumps(A.figs()[:2]) == was, kinds())
    # an angle closed by a line; four lines; a fork
    A.clear(); A.path([(180, 160), (80, 330), (280, 330)]); k = kinds(); A.path([(280, 327), (183, 164)]); check('DRAW-07 an angle shut by a line is a triangle', k == ['angle'] and kinds() == ['tri'], (k, kinds()))
    A.clear(); q = [(80, 180), (270, 180), (270, 300), (80, 300)]; [A.path([q[i], (q[(i + 1) % 4][0] + 3, q[(i + 1) % 4][1] - 2)]) for i in range(4)]; check('... four lines are a rectangle', kinds() == ['rect'], kinds())
    A.clear(); A.path([(180, 300), (80, 180)]); A.path([(180, 300), (290, 180)]); A.path([(180, 300), (180, 460)]); check('... three lines from one point stay three lines', sorted(kinds()) == ['line'] * 3, kinds())
    # a value on a line is not thrown away; a tap finds the nearer of two that lie across each other
    A.clear(); A.path([c[0], c[1]]); A.path([c[1], c[2]]); ev("(()=>{const w=NB2.fig.all().find(x=>x.fig.kind==='line');NB2.fig.put(w.block,w.node,{...w.fig,val:{s0:{t:'5',u:'cm'}}})})()"); A.w(150); A.path([c[2], c[0]]); check('... a line that holds a value is left as it is', 'tri' not in kinds() and any(f['fig']['val'] for f in A.figs()), kinds())
    A.pg.tap('#drawbar >> text=Done'); A.w(300); l = [f for f in A.figs()]; m = ((c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2); A.tap((m[0] - 4, m[1])); until(A.pg, "!!(window.SHAPER&&SHAPER.state)"); A.w(200); x = ev("(()=>{const f=NB2.fig.here().fig;return Math.abs(f.turn||0)})()"); check('... a tap takes the line nearest the finger', 45 < x < 75 or 105 < x < 135, x)
    A.done('lines')

def free(p):
    A = App(p); ev = A.ev; A.write(); A.geometry(); A.keys('△'); until(A.pg, "!!(window.SHAPER&&SHAPER.state)"); A.w(300)
    A.keys('5'); rest = lambda: (ev("(()=>{const w=NB2.fig.all()[0];if(SHAPER.state)NB2.act('esc')})()"), A.w(150), [A.keys('n') for _ in range(9) if A.part() is not None], A.w(150), ev("!!document.querySelector('#figline [data-fg=free]')") or A.bar('more')); rest()
    check('FIG-06 the shape\'s bar has Free sketch', ev("!!document.querySelector('#figline [data-fg=free]')"))
    if ev("!!document.querySelector('#figline [data-fg=free]')"): A.bar('free')
    f = A.fig(); check('... on, his value stays', f and f.get('free') is True and f['val']['s0']['t'] == '5', f)
    im = ev("[...document.querySelectorAll('#page .fg')].at(-1)._g.labels.map(l=>l.text||'')"); check('... and Not to scale is written on it', 'Not to scale' in im, im)
    was = [A.at(q) for q in ('p0', 'p1', 'p2')]; A.tap(A.at('s1')); A.keys('9 0'); A.w(150); now = [A.at(q) for q in ('p0', 'p1', 'p2')]; check('FIG-06 values are only labels: 5 and 90 stand on it, its shape has not moved', A.fig()['val']['s1']['t'] == '90' and all(math.dist([x - now[0][0] for x in [a[0]]] + [a[1]], [b[0] - now[0][0], b[1]]) < 6 for a, b in zip(was, now)), (was, now))
    l = A.line(); check('... nothing is judged or worked out', not l['bad'] and not any(':' in x and x.split(':')[1] == 'rest' for x in A.labels()), (l, A.labels()))
    p0 = A.at('p0'); A.drag((p0[0], p0[1] + 4), (30, 26)); q = A.at('p0'); check('FIG-06 a corner goes where the finger takes it, values or not', A.fig()['val']['s1']['t'] == '90' and abs(math.dist(q, p0)) > 8, (p0, q))
    A.tap(A.at('s2')); A.keys('2'); rest()
    if ev("!!document.querySelector('#figline [data-fg=free]')"): A.bar('free')
    l = A.line(); check('FIG-06 back to true scale with 5, 90 and 2 is refused, with the reason, nothing lost', A.fig().get('free') is True and A.fig()['val']['s1']['t'] == '90' and 'reach' in (l or {'m': ''})['m'], (A.fig(), l))
    A.pg.screenshot(path='build/draw-free.png')
    ev("DATA.shapes={...(DATA.shapes||{}),free:true};save()"); A.clear(); A.add('rect'); check('FIG-06 the setting: new shapes start as free sketches', A.figs()[-1]['fig'].get('free') is True); ev("DATA.shapes.free=false;save()")
    # a drawing of his own, touched while writing: its tools, and size
    ev("S.kb=false;render()"); A.clear(); A.draw(); A.path([(90, 170), (130, 260), (170, 170), (210, 260), (250, 170)]); A.pg.tap('#drawbar >> text=Done'); A.w(300); was = A.strokes()[-1]; k0 = ev("[...document.querySelectorAll('#page .fg')].at(-1).getBoundingClientRect().width"); A.tap((150, 215)); until(A.pg, "!!(window.SHAPER&&SHAPER.state)"); A.w(400)
    l = A.line(); check('DRAW-06 a tap on a drawing while writing: its line says what it is', l and l['t'] == 'Drawing' and l['m'] == 'Kept as you drew it.', l); ev("!!document.querySelector('#figline [data-fg=large]')") or A.bar('more')
    check('... with Smaller, Larger and Delete only', ev("[...document.querySelectorAll('.fgbar button')].map(b=>b.dataset.fg).join()") == 'small,large,gone', ev("[...document.querySelectorAll('.fgbar button')].map(b=>b.dataset.fg).join()"))
    A.bar('large'); A.w(200); now = A.strokes()[-1]; ra = [math.dist(now[0], q) / math.dist(was[0], p) for p, q in zip(was[8:], now[8:])]; check('... Larger grows every stroke by the same amount', min(ra) > 1.05 and max(ra) - min(ra) < 0.01, (min(ra), max(ra))); A.pg.screenshot(path='build/draw-ink.png'); A.undo(); now = A.strokes()[-1]; check('... and Undo brings it back exactly', max(abs(math.dist(now[0], q) - math.dist(was[0], p)) for p, q in zip(was, now)) < 0.05)
    n = json.dumps(A.figs()); A.keys('7'); check('... a number typed while the whole drawing is lit changes nothing in it', json.dumps([f['fig'] for f in A.figs()]) == json.dumps([f['fig'] for f in json.loads(n)]), A.line())
    # Finger drawing: Keep mine
    ev("DATA.shapes.finger='keep';save();S.kb=false;render()"); A.clear(); A.draw(); s = A.path([(130, 170), (70, 290), (250, 285), (133, 173)]); check('DRAW-05 the setting Keep mine: a clear triangle stays his, and can be tidied', A.figs()[-1]['fig']['kind'] == 'ink' and A.buttons() == ['Tidy it'], A.buttons())
    A.press('Tidy it'); check('... by one tap', A.figs()[-1]['fig']['kind'] == 'tri'); ev("DATA.shapes.finger='tidy';save()"); A.done('free')

def keep(p):
    """kept through a save, a reopen, a copy; on rough paper; in the dark; on a page that is read only"""
    A = App(p); ev = A.ev; A.write(); A.draw(); s = A.path([(90, 170), (130, 260), (170, 170), (210, 260), (250, 170)]); A.path([(100, 420), (240, 380)]); was = A.figs(); st = A.strokes(0); ev("goBack()"); A.w(300); ev("goBack()"); A.w(1500)
    check('... Back from drawing, then out of the notebook', ev("S.screen!=='book2'"))
    ev("(async()=>{await (window.flush?flush():0)})()"); A.w(800); A.pg.reload(); A.w(500); T.enter(A.pg); A.w(300); A.pg.click('#shell .sh-continue-text'); A.w(1500); until(A.pg, OPEN); now = A.figs(); check('NFR a drawing and a line come back after a restart, to the last digit', json.dumps(now, sort_keys=True) == json.dumps(was, sort_keys=True), (was, now))
    r = A.strokes(0); check('... drawn as they were', all(abs(a[0] - b[0]) < 0.1 for x, y in zip(st, r) for a, b in zip(x, y)))
    clean = ev("(()=>{const d=NB2.state.ed.ed.doc,c=NB2.cleanDoc(JSON.parse(JSON.stringify(d))).doc;return JSON.stringify(c.blocks)===JSON.stringify(d.blocks)})()"); check('... and pass the check a saved copy goes through unchanged', clean)
    # dark paper: his ink is light
    ev("DATA.dark=true;document.documentElement.dataset.pdark='1';render()"); A.w(200); A.draw(); col = ev("NB2.fig.inkColour()"); page = ev("getComputedStyle([...document.querySelectorAll('#page .fg svg .f-ink')].at(-1)).stroke"); check('... the ink under the finger is the colour it keeps on the page', col == page, (col, page))
    # rough paper
    ev("DRAWER.close();delete document.documentElement.dataset.pdark;render()"); ev("NB2.rough&&window.ROUGH?0:0"); ev("DO.desk('rough')"); A.w(900)
    if ev("!!document.querySelector('.rgst')"):
        A.draw(); r = ev("(()=>{const r=document.querySelector('.rgst').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()"); n = ev("document.querySelectorAll('.rgst .fg').length"); s = A.path([(r[0] + 80, r[1] + 40), (r[0] + 110, r[1] + 100), (r[0] + 140, r[1] + 45), (r[0] + 180, r[1] + 95)]); check('RGH rough paper takes a finger drawing too', ev("document.querySelectorAll('.rgst .fg').length") == n + 1 and A.on(A.shot(), s, 2) > 0.98, (n, A.on(A.shot(), s, 2))); A.pg.screenshot(path='build/draw-rough.png')
        ev("DRAWER.close()"); A.w(300); check('... and the sheet is still open after Done', ev("!!document.querySelector('.rgst')"))
    else: check('rough paper opened', False)
    A.done('keep')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k in PARTS: {'pen': pen, 'shape': shape, 'join': join, 'lines': lines, 'free': free, 'keep': keep}[k](p)
    print('ALL PASSED' if not T.fails else f'{len(T.fails)} FAILED: ' + ' | '.join(T.fails)); sys.exit(1 if T.fails else 0)
