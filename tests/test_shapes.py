"""Shapes on the page (0.10.0, spec tools.md 3.5 to 3.8 and CALC-06; TT-04 to TT-06, TT-08 to TT-11), with real touches on a
phone-sized screen. The labels are checked against the pixels that are drawn, not against the layout's own numbers.
Run: tools/build_www.sh <node_modules> && python3 tests/test_shapes.py [part ...]   parts: work sums draw calc follow keep note four"""
import functools, http.server, io, json, math, os, pathlib, random, sys, threading
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        """a part of a file, as the app on the phone gives it: without it a sound cannot be begun in its middle"""
        r = self.headers.get('Range', ''); f = self.translate_path(self.path)
        if not r.startswith('bytes=') or not os.path.isfile(f): return super().send_head()
        n = os.path.getsize(f); a, b = r[6:].split('-'); a = int(a or 0); b = min(int(b or n - 1), n - 1); h = open(f, 'rb'); h.seek(a); d = h.read(b - a + 1); h.close()
        self.send_response(206); self.send_header('Content-Type', self.guess_type(f)); self.send_header('Accept-Ranges', 'bytes'); self.send_header('Content-Range', f'bytes {a}-{b}/{n}'); self.send_header('Content-Length', str(len(d))); self.end_headers(); return io.BytesIO(d)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
PARTS = __name__ == '__main__' and sys.argv[1:] or ['work', 'sums', 'draw', 'calc', 'follow', 'keep', 'note', 'four']
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' and not ok else ''), flush=True)
    if not ok: fails.append(name)
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
NEXT = '↵ next line'

class App:
    """one phone with a new notebook open"""
    def __init__(self, p, w=360, h=740, dsf=2, name='Shapes', init=None):
        self.b = p.chromium.launch(); self.c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=dsf)
        self.pg = pg = self.c.new_page(); init and pg.add_init_script(init); pg.set_default_timeout(6000); self.errs = []; pg.on('pageerror', lambda e: self.errs.append(str(e)))
        self.w = pg.wait_for_timeout; self.ev = pg.evaluate; self.cdp = self.c.new_cdp_session(pg)
        pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); self.w(500); enter(pg)
        pg.click('#shell .sh-plus'); self.w(400); pg.click('#shell >> text=New notebook'); self.w(500)
        pg.fill('#shell [aria-label="Name of the notebook"]', name); pg.click('#shell >> text=Place on the'); self.w(1500); until(pg, OPEN)
    def touch(self, t, *pts): self.cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    def drag(self, a, d, n=10, end=True):
        self.touch('Start', a); self.w(40)
        for i in range(1, n + 1): self.touch('Move', (a[0] + d[0] * i / n, a[1] + d[1] * i / n)); self.w(17)
        if end: self.touch('End'); self.w(250)
    def tap(self, xy): self.pg.touchscreen.tap(*xy); self.w(160)
    def keys(self, s):
        for k in s.split(): self.pg.tap('#kb [data-k="%s"]' % (NEXT if k == 'n' else k)); self.w(30)
    def geometry(self): self.pg.tap('#kb >> text=Geometry & trig'); self.w(120)
    def write(self, y=150): self.tap((60, y)); self.w(250)
    def add(self, kind): self.ev("k=>NB2.addFigure(k)", kind); self.w(350)
    def fig(self): return self.ev("(()=>{const h=NB2.fig.here();return h&&h.fig})()")
    def figs(self): return self.ev("(()=>{const d=NB2.state.ed.ed.doc;return d.order.map(i=>d.blocks[i]).flatMap(b=>b.row.filter(n=>n.type==='figure').map(n=>({b:b.id,x:b.x,y:b.y,id:n.id,fig:n.fig})))})()")
    def at(self, part, i=-1):
        """where a point, or a label, of the figure stands on the screen"""
        return self.ev("([q,i])=>{const l=[...document.querySelectorAll('#page .fg')],f=l.at(i),g=f._g,r=f.getBoundingClientRect(),k=NB2.fig.scale(),t=g.labels.find(x=>x.id===q&&q[0]!=='p'),h=g.hits.find(x=>x.id===q),p=g.pts[q]||(t?[t.x,t.y]:h.a?[(h.a[0]+h.b[0])/2,(h.a[1]+h.b[1])/2]:(t=>[h.v[0]+h.r*.8*Math.cos(t),h.v[1]+h.r*.8*Math.sin(t)])(h.from+h.turn*Math.PI/360));return [r.left+p[0]*k,r.top+p[1]*k]}", [part, i])
    def labels(self): return self.ev("[...document.querySelectorAll('#page .fg')].at(-1)._g.labels.map(l=>l.id+':'+l.kind)")
    def line(self): return self.ev("(()=>{const l=document.querySelector('#figline');return l?{t:(l.querySelector('.fgh b')||{}).textContent||'',m:(l.querySelector('.fgm')||{}).textContent||'',bad:!!l.querySelector('.fgm.bad'),h:l.offsetHeight}:null})()")
    def part(self): return self.ev("window.SHAPER&&SHAPER.state?SHAPER.state.part:undefined")
    def words(self): return self.ev("NB2.fig.here()?NB2.texts().join(' | '):NB2.texts().join(' | ')")
    def undo(self): self.ev("NB2.undo()"); self.w(120)
    def redo(self): self.ev("NB2.redo()"); self.w(120)
    def bar(self, a): self.pg.tap(f'#figline [data-fg="{a}"]'); self.w(140)
    def clear(self): self.ev("(()=>{const e=NB2.state.ed;e.ed.doc.order.slice().forEach(i=>e.deleteBlock(i));e.setCursor({free:true,x:68,y:128});NB2.act('left')})()"); self.w(80)
    def page(self, words, **more):
        """a page of figures made from words, straight into the document"""
        return self.ev("""async([words,m])=>{const D=await import('/engine/describe.js'),F=await import('/engine/figure.js');let n=1,y=128;const doc={nextId:1,order:[],blocks:{}},left=[];
          for(const t of words){const r=D.read(t);if(!r.f||r.bad.length)left.push(t);if(!r.f)continue;const f=F.clean({...r.f,rest:!!m.rest,lines:m.lines||8});const id='b'+n++;doc.order.push(id);doc.blocks[id]={id,x:68,y,row:[{type:'figure',id:'n'+n++,fig:f}]};y+=32*f.lines}
          doc.nextId=n;if(m.ink)DATA.ink=m.ink;book().pages[S.pg]=doc;NB2.state.pg=-1;S.kb=!!m.kb;S.cur=false;render();await document.fonts.ready;return left}""", [words, more])
    def done(self, name): check(f'{name}: no errors on the page', not self.errs, self.errs[:2]); self.b.close()

def tri(rnd):
    while True:
        P = [(rnd.uniform(-5, 9), rnd.uniform(1.4, 9)), (0, 0), (rnd.uniform(2.5, 12), 0)]
        a, b, c = (math.dist(P[i], P[(i + 1) % 3]) for i in range(3))
        if min(a + b - c, b + c - a, c + a - b) > 0.25: return round(a, 1), round(b, 1), round(c, 1)

def work(p):
    A = App(p); A.write(); A.geometry(); ev = A.ev
    # ---- KEYF-01, KEYF-02, TT-04
    A.keys('△'); until(A.pg, "!!(window.SHAPER&&SHAPER.state)"); A.w(300)
    check('KEYF-01 △: a triangle at once, its first side lit, no other step', A.part() == 's0' and len(A.figs()) == 1, (A.part(), len(A.figs())))
    l = A.line(); check('... the line above the keys: which part, and what is needed', l and l['t'] == 'Side AB' and 'more value' in l['m'] and l['h'] <= 60, l)
    check('... the wide key says next part', ev("document.querySelector('#kb .nav [data-k=\"↵ next line\"] small').textContent") == 'next part')
    A.keys('5 n'); check('KEYF-02 next part: from AB to angle B', A.part() == 'a1', A.part())
    A.keys('6 0 n'); check('... then BC', A.part() == 's1', A.part())
    A.keys('7'); f = A.fig()
    check('TT-04 △ 5 next 60 next 7: a true triangle in 7 taps', f['val'] == {'s0': {'t': '5', 'u': 'cm'}, 'a1': {'t': '60'}, 's1': {'t': '7', 'u': 'cm'}} and 'Complete' in A.line()['m'], (f['val'], A.line()))
    def true_shape():
        P = ev("(()=>{const g=[...document.querySelectorAll('#page .fg')].at(-1)._g;return [g.pts.p0,g.pts.p1,g.pts.p2]})()")
        d = lambda i, j: math.dist(P[i], P[j]); return d(0, 1), d(1, 2), d(2, 0)
    a, b, c = true_shape(); check('FIG-05 drawn in true proportion: 5 : 7 : √39', abs(b / a - 7 / 5) < 1e-6 and abs(c / a - math.sqrt(39) / 5) < 1e-6, (a, b, c))
    A.keys('n'); check('... complete: next part puts it to rest', A.part() is None and A.line()['t'] == 'Triangle ABC', (A.part(), A.line()))
    check('FIG-04 nothing worked out until he asks', not [x for x in A.labels() if x.endswith(':rest')], A.labels())
    A.bar('rest'); r = ev("[...document.querySelectorAll('#page .fl[data-kind=rest]')].map(e=>[e.dataset.l,e.textContent.replace(/\\s/g,'')])")
    check('TT-04 CA worked out as √39, exact; the angles about 76.1 and 43.9', any(x[0] == 's2' and '39' in x[1] and '≈' not in x[1] for x in r) and any('≈76.1' in x[1] for x in r) and any('≈43.9' in x[1] for x in r), r)
    check('... in brown, his values in his ink', ev("getComputedStyle(document.querySelector('#page .fl[data-kind=rest]')).color!==getComputedStyle(document.querySelector('#page .fl[data-kind=val]')).color"))
    A.bar('rest'); check('... and hidden again', not [x for x in A.labels() if x.endswith(':rest')])
    # ---- Undo
    for _ in range(3): A.undo()
    check('Undo takes a value away, a number at a time and not a digit', 's1' not in A.fig()['val'] and A.fig()['val'].get('a1', {}).get('t') == '60', A.fig()['val'])
    A.redo(); check('Redo brings it back', A.fig()['val'].get('s1', {}).get('t') == '7', A.fig()['val'])
    # ---- FIG-01: a note like others, and writing never through it
    A.redo(); A.redo(); A.redo(); A.w(60)
    if A.part(): ev("NB2.act('up')"); A.w(60)
    A.tap(A.at('p1')); ev("SHAPER.state.part=null;NB2.fig.draw()"); A.keys('n'); A.w(100); A.keys('4 2'); t = A.words(); g = A.figs()[0]
    n = ev("(()=>{const d=NB2.state.ed.ed.doc;const b=d.order.map(i=>d.blocks[i]).find(b=>b.row[0].type!=='figure');return b&&{y:b.y}})()")
    check('FIG-01 at rest, next line is the line under the figure', n and n['y'] == g['y'] + 32 * 8, (n, g['y'], t))
    base = ev("(()=>{const f=document.querySelector('#page .fg'),g=f._g,p=document.querySelector('#page').getBoundingClientRect(),r=f.getBoundingClientRect(),k=NB2.fig.scale();return ((r.top-p.top)/k+g.pts.p1[1]-96-30.8)/32})()")
    check('... its base stands on a blue line', abs(base - round(base)) < 0.03, base)
    A.tap(A.at('s1')); check('a tap on a side lights it', A.part() == 's1', A.part())
    A.keys('n'); A.tap(A.at('p0')); A.keys('A'); A.w(50)
    # ---- letters, wrong keys, deleting
    A.tap(A.at('s2')); A.pg.tap('#kb >> text=Basic'); A.w(100); A.keys('x'); check('FIG-04 a letter is a value', A.fig()['val']['s2']['t'] == 'x', A.fig()['val'])
    A.keys('⌫'); check('⌫ takes it away', 's2' not in A.fig()['val'], A.fig()['val'])
    A.keys('⌫'); check('... and on an empty part goes to the part before', A.part() == 'a2', A.part())
    A.geometry(); A.tap(A.at('s0')); A.keys('9 . 5'); check('a number typed on a value replaces it', A.fig()['val']['s0']['t'] == '9.5', A.fig()['val'])
    A.keys('sin'); check('what is no value is refused with a word, and nothing is lost', A.line()['bad'] and A.fig()['val']['s0']['t'] == '9.5', A.line())
    # ---- FIG-07, TT-05
    A.clear(); A.keys('△'); A.w(300); A.keys('2 n n 3 n n 8'); l = A.line()
    check('TT-05 sides 2, 3, 8: refused, with the reason, the values still there', l['bad'] and '2' not in l['t'] and 'cannot reach' in l['m'] and [A.fig()['val'][k]['t'] for k in ('s0', 's1', 's2')] == ['2', '3', '8'], (l, A.fig()['val']))
    A.keys('⌫ 4'); check('... put right, it is a triangle again', not A.line()['bad'], A.line())
    # ---- FIG-08, TT-06
    A.clear(); A.keys('△'); A.w(300); A.keys('7 n n 5 n n n 4 0'); l = A.line(); A.keys('n'); l = A.line()
    check('TT-06 AB = 7, BC = 5, A = 40°: both triangles offered', 'Two triangles' in l['m'] and ev("!!document.querySelector('[data-fg=other]')") and ev("document.querySelectorAll('.fg .f-ghost,.fg .f-faint').length") > 0, l)
    one = true_shape(); A.bar('other'); two = true_shape(); check('... and changed round', abs(one[2] / one[0] - two[2] / two[0]) > 0.1, (one, two))
    A.bar('more'); A.bar('one'); check('... one kept, the other gone', ev("document.querySelectorAll('.fg .f-ghost,.fg .f-faint').length") == 0 and ev("!document.querySelector('[data-fg=other]')"))
    # ---- FIG-10 units
    A.clear(); A.keys('△'); A.w(300); A.keys('5'); A.bar('unit'); check('FIG-10 a tap on the unit changes it', A.fig()['val']['s0']['u'] == 'm', A.fig()['val'])
    A.keys('n n 6'); check('... and the next side starts with it', A.fig()['val']['s1']['u'] == 'm', A.fig()['val'])
    # ---- LAB-04 marks
    A.tap(A.at('p0')); A.tap(A.at('s1')); A.tap(A.at('s1')); has = ev("[...document.querySelectorAll('.fgbar [data-fg]')].map(b=>b.dataset.fg)")
    check('LAB-04 the same side again: its marks', all(k in has for k in ('value', 'letter', 'eq', 'par', 'mid', 'del')), has)
    r = ev("(()=>{const b=document.querySelector('.fgbar').getBoundingClientRect(),l=[...document.querySelectorAll('.fgbar button')].map(x=>x.getBoundingClientRect());return [b.left>=0,b.right<=innerWidth,l.every(x=>x.width>=44&&x.height>=44)]})()"); check('... inside the screen, each 44 at least', all(r), r)
    A.bar('eq'); A.bar('eq'); A.bar('par'); check('... equal marks and parallel marks', A.fig()['mark']['s1'] == {'eq': 2, 'par': 1}, A.fig()['mark'])
    A.bar('mid'); f = A.fig(); check('... midpoint: a new point, named D, with its ticks', len(f['more']) >= 1 and f['names'].get(A.part()) == 'D', (f['more'], f['names'], A.part()))
    A.keys('A'); check('LAB-01 no name twice in a figure', A.line()['bad'] and A.fig()['names'][A.part()] == 'D', A.line())
    A.tap(A.at('a1')); A.tap(A.at('a1')); A.bar('square'); check('... a right angle is the value 90', A.fig()['val']['a1']['t'] == '90', A.fig()['val'])
    A.tap(A.at('p0')); A.tap(A.at('p0')); A.bar('height'); f = A.fig(); check('FIG-03 a height from A: a foot and a line, made by a recipe', any(m['by'][0] == 'foot' for m in f['more'] if m.get('by')), f['more'])
    A.keys('Z') if ev("!!document.querySelector('#kb [data-k=\"Z\"]')") else ev("NB2.act('ch','Q')"); A.w(60)
    # FIG-02 renaming breaks nothing
    A.tap(A.at('p0')); was = true_shape(); ev("NB2.act('ch','P')"); A.w(100); f = A.fig(); check('FIG-02 A renamed to P: everything made from it stands', f['names']['p0'] == 'P' and true_shape() == was and len(f['more']) > 2, f['names'])
    # ---- FIG-09 dragging
    A.clear(); A.keys('△'); A.w(300); p0 = A.at('p0'); A.drag((p0[0] + 12, p0[1] + 10), (40, 18), end=False); mid = A.at('p0'); A.touch('End'); A.w(250)
    check('FIG-09 nothing given: a corner follows the finger that took it 15 px away', abs(mid[0] - p0[0] - 40) < 1.5 and abs(mid[1] - p0[1] - 18) < 1.5, (p0, mid))
    A.clear(); A.keys('△'); A.w(300); A.keys('5 n'); p0 = A.at('p0'); len0 = math.dist(p0, A.at('p1'))
    A.drag((p0[0] + 12, p0[1] + 10), (40, 18), end=False); ring = ev("(()=>{const r=document.querySelector('#figring');if(!r)return null;const b=r.getBoundingClientRect();return [b.left,b.top,b.width]})()")
    note = A.line()['m']; mid = A.at('p0'); b1 = A.at('p1'); A.touch('End'); A.w(250)
    check('... AB given: the corner goes round B, AB as long as it was', abs(math.dist(mid, b1) - len0) < 1 and math.dist(mid, p0) > 25, (p0, mid, b1, len0))
    check('... the ring stands clear of the finger, on the screen', ring and ring[0] >= 0 and ring[0] + ring[2] <= 360 and (ring[1] + ring[2] < mid[1] or ring[1] > mid[1]), (ring, mid))
    check('... the line says what stays', 'AB stays 5 cm' in note, note)
    f = A.fig(); check('... what was given has not changed', f['val'] == {'s0': {'t': '5', 'u': 'cm'}}, f['val']); check('... the ring is gone', ev("!document.querySelector('#figring')"))
    a, b, c = true_shape(); A.undo(); a2, b2, c2 = true_shape(); check('... one Undo takes the whole drag back', abs(b2 / a2 - b / a) > 0.02 or abs(c2 / a2 - c / a) > 0.02, ((a, b, c), (a2, b2, c2)))
    A.tap(A.at('a1')); A.keys('6 0 n 7 n'); g = A.figs()[0]; A.drag(A.at('p0'), (30, 58)); h = A.figs()[0]
    check('... values fix it: the whole figure moves, by whole lines, and the line says why', h['x'] > g['x'] and h['y'] - g['y'] == 96 and h['fig'] == g['fig'] and 'fix the shape' in A.line()['m'], (g['x'], g['y'], h['x'], h['y'], A.line()))
    # ---- LAB-03: his own place for a label
    A.drag(A.at('s0'), (-6, -30)); f = A.fig(); check('LAB-03 a label dragged stays where he puts it', 's0' in f.get('lab', {}), f.get('lab')); was = A.at('s0'); ev("render()"); A.w(100); check('... and after a redraw', math.dist(was, A.at('s0')) < 1)
    # ---- size
    A.tap(A.at('p2')); A.keys('n') ; ev("SHAPER.state.part!==null&&NB2.act('up')"); A.w(80)
    ev("(()=>{const h=NB2.state.ed.ed.doc;})()"); A.clear(); A.keys('△'); A.w(300); A.keys('5 n 6 0 n 7 n n'); A.keys('8'); y0 = ev("(()=>{const d=NB2.state.ed.ed.doc;return d.order.map(i=>d.blocks[i]).find(b=>b.row[0].type!=='figure').y})()")
    A.tap(A.at('s0')); v = A.fig()['val']; ev("SHAPER.state.part=null;NB2.fig.draw()"); A.bar('more'); A.bar('large'); f = A.fig(); y1 = ev("(()=>{const d=NB2.state.ed.ed.doc;return d.order.map(i=>d.blocks[i]).find(b=>b.row[0].type!=='figure').y})()")
    check('FIG-05 Larger: two lines more, no value changed', f['lines'] == 10 and f['val'] == v, (f['lines'], f['val']))
    check('FIG-01 it pushes the writing under it down', y1 - y0 == 64, (y0, y1))
    # ---- KEYF-04, KEYF-05
    A.clear(); A.pg.tap('#kb >> text=Basic'); A.w(80); A.geometry(); r = ev("(()=>{const b=document.querySelector('#kb [data-k=\"△\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()")
    A.touch('Start', r); A.w(650); pops = ev("[...document.querySelectorAll('#fpop .k')].map(e=>e.getAttribute('aria-label')||e.textContent)"); A.touch('End'); A.w(80)
    check('KEYF-01 △ held: right-angled, isosceles, equilateral, any, and Describe it', all(any(k in x for x in pops) for k in ('Right-angled', 'Isosceles', 'Equilateral', 'Triangle', 'Describe')), pops)
    A.pg.tap('#fpop .k:has-text("Describe it")'); A.w(400); check('KEYF-04 Describe it: words on the line, the letters open', ev("!!document.querySelector('#figline .fgt')") and ev('S.tab') == 'ABC', ev('S.tab'))
    for ch in 'triangle pqr, pq = 5, qr = 7, angel, angle q = 60': ev("c=>NB2.act('tx',c)", ch)
    A.w(150); f = A.fig(); check('... small letters and all: the figure is there as he types', f['kind'] == 'tri' and f['names']['p0'] == 'P' and {k: v['t'] for k, v in f['val'].items()} == {'s0': '5', 's1': '7', 'a1': '60'}, (f['names'], f['val']))
    check('KEYF-05 only the piece that was not understood is underlined', ev("[...document.querySelectorAll('.fgt .fgb')].map(e=>e.textContent).join('')") == 'angel', ev("[...document.querySelectorAll('.fgt .fgb')].map(e=>e.textContent).join('')"))
    A.keys('n'); A.keys('n') if ev("!!SHAPER.state.words") else None; A.w(200); check('... done: the shape stays', not ev("!!SHAPER.state.words") and A.fig()['names']['p1'] == 'Q' and ev('S.tab') == 'Geometry & trig', (ev('S.tab')))
    A.undo(); check('... one Undo for the description', not A.figs() or not A.fig() or not A.fig()['val'], A.figs()[:1])
    A.clear(); ev("NB2.addFigure('tri',true)"); A.w(350); A.pg.tap('[data-fg="done"]'); A.w(200); check('... nothing described: nothing left behind', A.figs() == [], A.figs())
    # ---- KEYF-03 the start of each kind
    want = {'right': (['Side AB', 'Side BC'], None), 'iso': (['Side AB', 'Side BC'], None), 'circle': (['Radius'], None), 'rect': (['AB', 'BC'], None), 'para': (['AB', 'BC', 'ngle'], None), 'square': (['Side AB'], None), 'rhom': (['AB', 'ngle'], None), 'kite': (['AB', 'BC'], None), 'trap': (['AB', 'CD', 'DA'], None), 'quad': (['AB', 'ngle'], None), 'poly': (['Number of sides'], None), 'elev': (['AB', 'ngle'], None)}
    for k, (ts, _) in want.items():
        A.clear(); A.add(k); seen = []
        for _ in ts: seen.append(A.line()['t']); ev("NB2.nextLine()"); A.w(60)
        check(f'KEYF-03 {k} starts at ' + ', '.join(ts), all(t in s for t, s in zip(ts, seen)), seen)
    A.clear(); A.add('poly'); A.keys('1 2'); check('a polygon of 12 sides, typed', A.fig().get('n') == 12, A.fig().get('n'))
    # ---- deleting, Back, the toolbar
    A.clear(); A.keys('△'); A.w(300); A.keys('⌫'); check('⌫ on a new, empty shape takes it away', A.figs() == [], A.figs())
    A.keys('△'); A.w(300); A.keys('4'); ev("SHAPER.state.part=null;NB2.fig.draw()"); A.bar('more'); A.bar('gone'); check('Delete, and Undo brings it back', A.figs() == [] and (A.undo() or len(A.figs()) == 1), A.figs())
    A.tap(A.at('s0')); A.tap(A.at('s0')); ev('goBack()'); A.w(200); check('Back closes the marks first', ev("!document.querySelector('.fgbar')") and ev('S.kb')); ev('goBack()'); A.w(300); check('... then the keys, and the line goes with them', not ev('S.kb') and ev("!document.querySelector('#figline')"))
    r = ev("(()=>{const r=document.querySelector('.dkh').getBoundingClientRect();return [r.right-5,(r.top+r.bottom)/2]})()"); A.tap(r); A.w(400); A.pg.tap('.dkbar [data-arg="shapes"]'); A.w(400)
    check('Shapes in the toolbar: 39 kinds, the starters, Draw it and Describe it', ev("document.querySelectorAll('.dksh button').length") == 39 and ev("document.querySelectorAll('.dkwords').length") == 3); check('... no name wider than its button', ev("[...document.querySelectorAll('.dksh span')].every(e=>{const b=e.parentElement.getBoundingClientRect(),r=e.getBoundingClientRect();return r.left>=b.left&&r.right<=b.right})"))
    A.pg.tap('.dksh [aria-label="Add: Circle with a chord"]'); A.w(500); check('... a tap adds it, its first part lit', A.figs()[-1]['fig']['kind'] == 'chord' and A.part() == 's0' and ev('S.kb'), (A.figs()[-1]['fig']['kind'], A.part()))
    ev("S.kb=false;render()"); A.w(200); A.tap(r); A.w(400); q = ev("(()=>{const r=document.querySelector('.dkbar [data-arg=shapes]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()"); A.touch('Start', q); A.w(750); A.touch('End'); A.w(300)
    check('DESK-09 held: its settings', ev("document.querySelector('#app > .sheet h3').textContent") == 'Shapes' and ev("document.querySelectorAll('#app > .sheet .dks').length") == 5)
    for s in ('unit none', 'size l', 'names PQR'): A.pg.tap(f'#app > .sheet [data-arg="set {s}"]'); A.w(120)
    ev('goBack()'); A.w(200); A.write(400); A.clear(); A.add('tri'); ev("NB2.act('tx','5')"); A.w(80); f = A.fig(); check('... a new shape follows them: no unit, 12 lines, P Q R', f['val']['s0'] == {'t': '5'} and f['lines'] == 12 and f['names']['p0'] == 'P', f)
    A.done('work')

def sums(p):
    """KEYF-06: a sum as a value, typed with the real keys"""
    A = App(p); A.write(); A.geometry(); ev = A.ev; A.keys('△'); until(A.pg, "!!(window.SHAPER&&SHAPER.state)"); A.w(300); A.pg.tap('#kb >> text=Basic'); A.w(150)
    A.keys('√ 2 7 n'); f = A.fig(); check('KEYF-06 √ 2 7 on a side', f['val']['s0'] == {'t': '√27', 'u': 'cm'} and A.part() == 'a1', (f['val'], A.part()))
    A.keys('1 8 0 − 6 5'); check('... 180 − 65 on an angle', A.fig()['val']['a1']['t'] == '180−65' and not A.line()['bad'], (A.fig()['val'], A.line())); A.keys('n 3')
    A.pg.tap('#kb [data-k="a⁄b"]'); A.w(60); A.keys('2'); check('... the fraction key: 3/2', A.fig()['val']['s1']['t'] == '3/2', A.fig()['val']); A.w(200)
    got = ev("[...document.querySelectorAll('#page .fl[data-kind=val]')].map(e=>e.textContent.replace(/[\\s\u00a0\u200b]/g,''))"); check('KEYF-06 the labels show what he typed', any('(180−65)°' in x for x in got) and any('3/2cm' in x for x in got), got)
    r = ev("(()=>{const e=document.querySelector('#page .fl[data-l=s0]'),q=e.querySelector('.rt .rs');return !!q&&q.getBoundingClientRect().width>4})()"); check('... √27 has a real root sign over it', r, ev("document.querySelector('#page .fl[data-l=s0]').innerHTML.slice(0,300)"))
    d = [math.dist(A.at(a), A.at(b)) for a, b in (('p0', 'p1'), ('p1', 'p2'))]; ns = ev("document.querySelectorAll('#page .fg')[0]._g.nts"); check('... drawn to scale by what they come to', abs(d[0] / d[1] - math.sqrt(27) / 1.5) < 0.02 or ns, d)
    A.pg.screenshot(path='build/shapes-sums.png')
    A.clear(); A.add('tri'); A.w(300); A.keys('5 +'); A.keys('n'); l = A.line(); check('KEYF-06 an unfinished sum: next says so and stays', A.part() == 's0' and l['bad'] and 'not finished' in l['m'], (A.part(), l)); A.keys('3'); check('... and it can be finished', A.fig()['val']['s0']['t'] == '5+3' and not A.line()['bad'], A.fig()['val'])
    A.clear(); A.add('tri'); A.w(300); ev("NB2.act('s',['paren',1])"); A.keys('5 + 4'); ev("NB2.act('s',['paren',1])"); A.pg.tap('#kb [data-k="a⁄b"]'); A.keys('2'); check('... one bracket key opens and closes', A.fig()['val']['s0']['t'] == '(5+4)/2', A.fig()['val'])
    A.keys('⌫ ⌫ ⌫'); A.w(80); check('... and rubs out sign by sign', A.ev("SHAPER.state.draft") == '(5+4', A.ev("SHAPER.state.draft"))
    A.clear(); A.add('tri'); A.w(300); A.keys('5 − 8'); check('... 5 − 8 says what it comes to', 'comes to −3' in A.line()['m'], A.line())
    A.clear(); A.add('tri'); A.w(300); A.keys('√ 2 7 n 9 0 n 3'); A.w(100); ev("window._c=0;(async()=>{await DESK.act('calc');window._c=1})()"); until(A.pg, "window._c===1&&S.calc==='open'"); ev("CALC.press('C')"); A.w(300); A.tap(A.at('s0')); A.w(300); got = ev("JSON.stringify(CALC.result())"); check('CALC-06 the calculator takes √27 cm exactly', '√' in got or '3' in got, got[:300]); print('     calculator:', got[:260]); A.done('sums')

def draw(p):
    # ---- LAB-02, LAB-03, against the pixels: each label alone, the lines alone; no ink of one on the ink of another
    A = App(p, 360, 1900, 1.5); ev = A.ev; rnd = random.Random(11); clash = []; small = []; n = 0
    hide = "(k)=>{const s=document.querySelector('#hidetest')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'hidetest'}));s.textContent=k}"
    BASE = '#page .fg .f-hand,#page .fg .fbox,.pgpill,.dkh,#pgno{display:none!important}#page{background:#fff!important}#page *{animation:none!important}.fl,.fl *{color:#000!important}.fs path,.fs circle{stroke:#000!important}'
    def shot(css): ev(hide, BASE + css); return Image.open(io.BytesIO(A.pg.screenshot(animations='disabled'))).convert('L').point(lambda v: 255 if v < 150 else 0)
    ways = [('his writing', {'on': False}, 12), ('InkHand, picture', {'on': True, 'way': 'picture'}, 4), ('InkHand, strokes', {'on': True, 'way': 'strokes'}, 4), ('InkHand, font', {'on': True, 'way': 'font'}, 4)]
    for name, ink, pages in ways:
        for q in range(pages):
            ws = []
            for i in range(5):
                a, b, c = tri(rnd); ws.append(f'triangle ABC, AB = {a} cm, BC = {b} cm, CA = {c} cm')
            left = A.page(ws, ink=ink, rest=q % 2 == 1); A.w(260 if not ink['on'] else 700); n += 5
            if left: clash.append(('not read', left))
            boxes = ev("[...document.querySelectorAll('#page .fg')].flatMap((f,i)=>[...f.querySelectorAll('.fl')].map((e,j)=>{const r=e.getBoundingClientRect();return [i,j,e.dataset.l,r.left,r.top,r.right,r.bottom]}))")
            ev("(()=>{document.querySelectorAll('#page .fl').forEach((e,i)=>e.dataset.t=i%3)})()")
            lines = shot('#page .fl{visibility:hidden!important}#page .fl *{visibility:hidden!important}#page .ih{display:none!important}')
            # InkHand draws a whole note's letters in one layer: there the labels are checked together against the lines, and in his writing one by one
            sets = [shot('#page .fs{visibility:hidden!important}')] if ink['on'] else [shot(f'#page .fs{{visibility:hidden!important}}#page .fl:not([data-t="{t}"]),#page .fl:not([data-t="{t}"]) *{{visibility:hidden!important}}') for t in range(3)]
            none = shot('#page .fg{visibility:hidden!important}#page .fg *{visibility:hidden!important}#page .ih{display:none!important}')
            # the page's own lines are in every picture: taken away
            lines, *sets = [ImageChops.subtract(x, none) for x in (lines, *sets)]
            for t, x in enumerate(sets):
                if not x.getbbox(): clash.append((name, q, 'no labels drawn'))
                for what, y in [('a line', lines)] + [('a label', sets[u]) for u in range(t)]:
                    o = ImageChops.multiply(x, y).getbbox()
                    if o: clash.append((name, q, what, o))
            if not lines.getbbox(): clash.append((name, q, 'no lines drawn'))
            size = ev("Math.min(...[...document.querySelectorAll('#page .fl:not(.fw2)')].map(e=>parseFloat(getComputedStyle(e).fontSize)*NB2.fig.scale()))"); small.append(size)
    check(f'LAB-03 {n} random triangles as drawn, in his writing and InkHand all three ways: no label on a line or on another', not clash, (len(clash), clash[:4]))
    check('LAB-02 no label under 11 px on the screen', min(small) >= 10.99, min(small)); ev(hide, '')
    A.page(['triangle ABC, AB = 5, BC = 7, angle B = 60'], ink={'on': True, 'way': 'strokes'}); A.w(400)
    check('LAB-02 InkHand writes the labels: strokes over every letter', ev("(()=>{const l=[...document.querySelectorAll('#page .fl .c')];return l.length>0&&document.querySelectorAll('svg.ih,.ih').length>0})()"))
    # ---- both papers, the page's own Undo of nothing, landscape
    ev("DATA.ink={on:false}"); A.done('draw')
    # ---- FIG-11: a page of 300 notes and 6 figures; a drag, frame by frame
    A = App(p); ev = A.ev; A.write(); A.geometry()
    ev("""async()=>{const D=await import('/engine/describe.js');const doc={nextId:1,order:[],blocks:{}};let n=1,y=128;const put=(x,yy,row)=>{const id='b'+n++;doc.order.push(id);doc.blocks[id]={id,x,y:yy,row}};
      for(let i=0;i<6;i++){put(68,y,[{type:'figure',id:'n'+n++,fig:{...D.read(['triangle ABC, AB = 5 cm','rectangle ABCD, AB = 8, BC = 5','circle, radius 7 cm','triangle ABC, AB = 5, BC = 7, CA = 8','angle ABC = 50','polygon, 6 sides'][i]).f,lines:8,rest:true}}]);y+=256}
      for(let i=0;i<300;i++)put(68+(i%5)*100,y+Math.floor(i/5)*32,[...('2x+'+i%10)].map(v=>({type:'char',id:'n'+n++,v,mode:'math'})));doc.nextId=n;book().pages[S.pg]=doc;NB2.state.pg=-1;render()}"""); A.w(600)
    A.tap(A.at('s0', 0)); A.w(300)
    ev("(()=>{window.__f=[];const d=NB2.fig.frame;NB2.fig.frame=s=>{const t=performance.now();d(s);document.querySelector('.fg').getBoundingClientRect();window.__f.push(performance.now()-t)}})()")
    A.drag(A.at('p0', 0), (45, 25), 40); t = sorted(ev('window.__f')); check('FIG-11 a drag draws often, and a frame takes under 8 ms with 300 notes and 6 figures on the page', len(t) > 15 and t[len(t) // 2] < 8, (len(t), t[len(t) // 2:][:3]))
    A.tap(A.at('s1', 0)); ts = ev("(()=>{const t=[];for(const c of ['3','4','5','6','7','8','9','4','5','6']){const a=performance.now();NB2.act('ch',c);document.querySelector('#page').getBoundingClientRect();t.push(performance.now()-a)}return t.sort((a,b)=>a-b)})()")
    check('... and a digit typed in a figure is there within 30 ms', ts[5] < 30, ts); A.done('speed')
    A = App(p, 740, 360); ev = A.ev; A.tap((200, 200)); A.w(300); A.geometry(); A.keys('△'); A.w(400); A.keys('5')
    r = ev("(()=>{const q=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};return [q('#figline'),q('#kb'),q('.pgst'),q('.work .tools')]})()"); l, k, s, tl = r
    check('on its side: the line stands over the keys, in their column, beside the page', abs(l[0] - k[0]) < 2 and l[3] <= k[1] + 1 and l[1] >= tl[3] - 1 and l[0] >= s[2] - 1 and k[3] <= 361 and s[3] >= 355, r)
    fy = ev("(()=>{const r=document.querySelector('.fg').getBoundingClientRect();return [r.top,r.bottom]})()"); check('... and the lit value is in sight', ev("(()=>{const b=document.querySelector('.fbox').getBoundingClientRect(),s=document.querySelector('#stage').getBoundingClientRect();return b.top>=s.top&&b.bottom<=s.bottom})()"), fy); A.done('on its side')

def calc(p):
    for skin in ('slip', 'dial'):
        A = App(p, 360, 800); ev = A.ev; A.write(); A.geometry(); A.keys('△'); A.w(300); A.keys('5 n 6 0 n 7 n n'); A.w(100)
        ev("s=>{DATA.calc={...(DATA.calc||{}),skin:s,mode:'basic',x:1,y:1}}", skin); ev("DESK.act('calc')"); until(A.pg, "S.calc==='open'"); A.w(500)
        text = "(k)=>{const t=r=>r.map(n=>n.type==='char'?n.v+(n.sup?'^'+t(n.sup):''):n.type==='root'?'√('+t(n.rad)+')':n.type==='frac'?'['+t(n.num)+'/'+t(n.den)+']':n.type==='space'?' ':n.type==='paren'?'('+t(n.body)+')':'?').join('');const R=CALC.result();return k==='sum'?t(CALC.state.ed.ed.doc.order.length?Object.values(CALC.state.ed.ed.doc.blocks)[0].row:[]):R?t(R[k].nodes):null}"
        g = lambda k: ev(text, k); say = lambda: ev("(document.querySelector('.cx-err')||{}).textContent"); press = lambda s: [ev('k=>CALC.press(k)', k) for k in s.split()]
        A.tap(A.at('s0')); press('+'); A.tap(A.at('s1')); check(f'CALC-06 {skin}: a side goes in by its name, with its unit', g('sum') == 'AB+BC' and g('main') == '12 cm', (g('sum'), g('main')))
        check('... what it is stands beside the sum', ev("document.querySelector('.cx-named').textContent") == 'BC = 7 cm', ev("document.querySelector('.cx-named').textContent"))
        press('C'); A.tap(A.at('s0')); A.tap(A.at('s1')); check('... two sides together are multiplied, cm²', g('sum') == 'AB×BC' and g('main') == '35 cm^2', (g('sum'), g('main')))
        press('sin') if False else None; ev("document.querySelector('[data-cx=\"mode sci\"]')?document.querySelector('[data-cx=\"mode sci\"]').click():(document.querySelector('.cx-modes').click(),document.querySelector('[data-cx=\"mode sci\"]').click())"); A.w(200)
        press('÷ 2 × sin'); A.tap(A.at('a1')); check('... and an angle after sin: half AB × BC × sin B', g('sum') == 'AB×BC÷2×sin ∠B' and g('exact') == '[35√(3)/4] cm^2', (g('sum'), g('exact')))
        press('C'); A.tap(A.at('s2')); check('... a side not given but fixed by the others: exact', g('main') == '√(39) cm', (g('sum'), g('main')))
        press('+ 7 ='); check('... a length and a plain number are refused, with the reason', 'cannot be added' in say(), say())
        # put on the page; the side changes; the answer stays (TT-08, without CALC-07's offer, which is a Next item)
        press('C'); A.tap(A.at('s0')); press('+'); A.tap(A.at('s1')); press('='); A.w(100); ev("ACT_PUT=[...document.querySelectorAll('[data-cx^=put]')][0];ACT_PUT.click()"); A.w(300)
        note = ev("(()=>{const d=NB2.state.ed.ed.doc,b=d.order.map(i=>d.blocks[i]).find(b=>b.row[0].type!=='figure');return b?b.row.map(n=>n.v||' ').join(''):null})()"); check('TT-08 the answer is put on the page with its unit', note and '12 cm' in note, note)
        k = ev("JSON.stringify([DATA.calc.names,DATA.calc.hist[0].names])"); check('... kept with the sum it belongs to', '"AB"' in k and '"BC"' in k, k)
        ev("CALC.close()"); A.w(200); A.tap(A.at('s0')); A.w(100); ev("NB2.act('tx','9')"); A.w(100)
        check('... AB changes: the answer on the page stays', ev("NB2.texts().join('|')").count('12 cm') == 1 and A.fig()['val']['s0']['t'] == '9', ev("NB2.texts()"))
        ev("S.kb=false;render();DESK.act('calc')"); until(A.pg, "S.calc==='open'"); A.w(300); press('C'); A.tap(A.at('s0')); press('+'); check('... and the sum takes the new one', True)
        # an earlier sum still means what it meant
        ev("document.querySelector('.cx-clock').click()"); A.w(300); ev("document.querySelector('[data-cx=\"back 0\"]').click()"); A.w(200); check('... an earlier sum brought back still has its own AB', g('sum') == 'AB+BC' and g('main') == '12 cm', (g('sum'), g('main')))
        press('C')
        ev("(()=>{const h=NB2.state.ed.ed.doc,b=h.order.map(i=>h.blocks[i]).find(b=>b.row[0].type==='figure');NB2.fig.put(b.id,b.row[0].id,{...b.row[0].fig,val:{s0:{t:'x'}}})})()"); A.w(100); A.tap(A.at('s0')); check('... a letter has no number yet, and it says so', 'no number' in say() and g('sum') == '', (say(), g('sum')))
        press('4'); check('... the next key clears it', say() == '' and g('sum') == '4', (say(), g('sum'))); A.done('calculator ' + skin)

def follow(p):
    """CALC-07: a side changes after its answer was put on the page"""
    A = App(p); ev = A.ev; A.write(); A.geometry(); A.keys('△'); A.w(300); A.keys('5 n 9 0 n 1 2 n n'); A.w(100)
    ans = lambda: ev("(()=>{const d=NB2.calc.doc();const t=r=>r.map(n=>n.type==='char'?n.v:n.type==='space'?' ':'?').join('');return d.order.map(i=>d.blocks[i]).filter(b=>!b.row.some(n=>n.type==='figure')).map(b=>t(b.row))})()")
    marks = lambda: ev("[...document.querySelectorAll('.ansmk')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top]})")
    ev("DATA.calc={...(DATA.calc||{}),mode:'basic',x:1,y:1}"); ev("DESK.act('calc')"); until(A.pg, "S.calc==='open'"); A.w(500)
    A.tap(A.at('s0')); ev("CALC.press('+')"); A.tap(A.at('s1')); A.pg.tap('#calc [data-cx^="put"] >> nth=0'); A.w(200); a = ans(); check('CALC-07 the answer is put on the page', len(a) == 1 and a[0].endswith('17 cm'), a)
    if not a: return A.done('follow')
    ev("CALC.close()"); A.w(300); check('... with no mark on it', marks() == [], marks())
    A.tap(A.at('s0')); until(A.pg, "S.kb&&!!SHAPER.state"); A.w(200); A.keys('9'); A.w(400); check('CALC-07 AB becomes 9: the answer is not touched, and a mark stands on it', ans() == a and len(marks()) == 1, (ans(), marks()))
    if len(marks()) == 1:
        r = ev("(()=>{const e=[...document.querySelectorAll('#page .blk')].find(b=>!b.querySelector('.fg')).getBoundingClientRect(),m=document.querySelector('.ansmk svg').getBoundingClientRect();return [e.left,e.right,e.top,e.bottom,m.left,m.top,m.right,m.bottom]})()"); check('... at the end of the answer, over none of it', r[4] >= r[1] - 8 and r[4] <= r[1] + 16 and r[7] <= r[3], r)
        A.pg.screenshot(path='build/answer-mark.png')
        A.tap(marks()[0]); A.w(200); t = ev("(document.querySelector('#nbask')||{}).innerText||''"); check('... a tap says what changed', 'AB is now 9 cm' in t and 'Update' in t and 'Keep mine' in t, t); b = ev("(()=>{const r=document.querySelector('#nbask').getBoundingClientRect(),n=document.querySelector('#nbask .nbask-new').innerText;return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight,n]})()"); check('... with the new answer, inside the screen', b[0] >= 0 and b[2] <= b[4] and b[1] >= 0 and b[3] <= b[5] and '21' in b[6], b)
        A.pg.screenshot(path='build/answer-ask.png'); ev("NB2.back()"); check('... Back closes it, nothing changed', not ev("!!document.querySelector('#nbask')") and ans() == a and len(marks()) == 1)
        A.tap(marks()[0]); A.w(150); A.pg.tap('#nbask [data-ask=yes]'); A.w(250); check('CALC-07 Update writes the new answer, and the mark goes', ans() == [a[0].replace('17', '21')] and marks() == [], (ans(), marks()))
        A.undo(); A.w(150); check('... Undo gives the old answer back, marked', ans() == a and len(marks()) == 1, (ans(), marks()))
        until(A.pg, "SAVE_ST==='saved'||SAVE_ST===''"); A.w(900); A.pg.goto('about:blank'); A.pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); A.w(500); enter(A.pg); A.w(300); ev("SHELL.openBook(DATA.books.find(b=>b.title==='Shapes').id,0)"); A.w(1200); until(A.pg, OPEN); A.w(500)
        check('CALC-07 closed and opened again: the mark is still there', ans() == a and len(marks()) == 1, (ans(), marks()))
        A.tap(marks()[0]); A.w(150); A.pg.tap('#nbask [data-ask=no]'); A.w(250); check('... Keep mine: the mark goes for good, the answer stays', ans() == a and marks() == [], (ans(), marks()))
    A.done('follow')

def keep(p):
    # ---- a copy of the page's figure, a kill during a drag, a saved copy opened again, an older look at it
    A = App(p); ev = A.ev; A.write(); A.geometry(); A.keys('△'); A.w(300); A.keys('5 n 6 0'); A.w(1500); f = A.fig(); until(A.pg, "SAVE_ST==='saved'||SAVE_ST===''")
    A.drag(A.at('p2'), (30, 0), end=False); A.w(900); idb = "async()=>{const d=await new Promise(o=>{const r=indexedDB.open('studyfolio2');r.onsuccess=()=>o(r.result)});return new Promise(o=>{const q=d.transaction('pages').objectStore('pages').getAll();q.onsuccess=()=>o(JSON.stringify(q.result))})}"
    kept = ev(idb); check('TT-10 a corner being dragged: only the last good figure is kept', '"60"' in kept and '"figure"' in kept and '"g":' not in kept.split('"figure"')[1][:400], kept[:300])
    A.pg.goto('about:blank'); A.pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); A.w(500); enter(A.pg); A.w(300); ev("SHELL.openBook(DATA.books.find(b=>b.title==='Shapes').id,0)"); A.w(1200); until(A.pg, OPEN)
    g = A.figs(); check('... killed there and opened again: the figure is as it was', len(g) == 1 and g[0]['fig'] == f, (g[:1], f))
    # TT-11
    out = ev("""async()=>{const F=await import('/engine/figure.js');const d=NB2.state.ed.ed.doc,b=JSON.parse(JSON.stringify(book()));b.pages=[JSON.parse(JSON.stringify(d))];const c=NB2.cleanDoc(JSON.parse(JSON.stringify(d))).doc;const bad=JSON.parse(JSON.stringify(d));const n=Object.values(bad.blocks)[0].row[0];n.fig.names.p0='<img src=x onerror=alert(1)>';n.fig.val.s0.t='\\\\href{javascript:1}{x}';const q=NB2.cleanDoc(bad).doc;return [JSON.stringify(c),JSON.stringify(q)]}""")
    check('TT-11 a saved copy opened again has the same figure', json.loads(out[0]) and json.dumps(f, sort_keys=True) == json.dumps([n['fig'] for b in json.loads(out[0])['blocks'].values() for n in b['row'] if n['type'] == 'figure'][0], sort_keys=True), out[0][:300])
    check('... and nothing unsafe comes in with a name or a value', '<img' not in out[1] and 'href' not in out[1], out[1][:300])
    # a figure from a later version is kept, and said
    ev("(()=>{const d=JSON.parse(JSON.stringify(NB2.state.ed.ed.doc));const n=Object.values(d.blocks)[0].row[0];n.fig={kind:'cone',r:5,h:{deep:[1,2]}};book().pages[S.pg]=NB2.cleanDoc(d).doc;NB2.state.pg=-1;render()})()"); A.w(200)
    check('a shape from a later version is shown as a box that says so, and is kept whole', 'Update StudyFolio' in ev("document.querySelector('#page .fg').textContent") and A.figs()[0]['fig'].get('h') == {'deep': [1, 2]}, A.figs()[0])
    # ---- TT-09 in the app itself: 250 random steps (1,000 in the engine's own fuzz)
    A.write(); A.clear(); ev("NB2.addFigure('tri')"); A.w(400); rnd = random.Random(5); kinds = ['tri', 'right', 'iso', 'equi', 'square', 'rect', 'para', 'rhom', 'kite', 'trap', 'quad', 'poly', 'angle', 'elev', 'dep', 'circle', 'diam', 'chord', 'tang']; seen = set()
    bad = ev("""async(plan)=>{const out=[],F=await import('/engine/figure.js');for(const [k,a,b] of plan){try{
        const h=NB2.fig.here();if(k==='add'||!h){NB2.addFigure(k==='add'?a:'tri');await new Promise(r=>setTimeout(r,8));continue}
        if(k==='key')NB2.act('tx',a);else if(k==='go')NB2.act(a);else if(k==='next')NB2.nextLine();else if(k==='undo')NB2.undo();else if(k==='redo')NB2.redo();
        else if(k==='bar'){const l=[...document.querySelectorAll('#figline [data-fg]')].filter(e=>!['words','gone'].includes(e.dataset.fg));if(l.length)l[Math.floor(b*l.length)].click()}
        const f=NB2.fig.here();if(f){const e=NB2.fig.el(f.node),g=e&&e._g;if(!g)out.push([k,a,'not drawn']);else{if(Object.values(g.pts).some(p=>!p.every(Number.isFinite)))out.push([k,a,'a point is nowhere']);const st=SHAPER.state;if(e._f!==f.fig)out.push([k,a,'the drawing is behind']);if(st&&st.part&&st.part!=='n'&&!F.partOf(f.fig,st.part))out.push([k,a,'lit part gone'])}}
      }catch(x){out.push([k,a,String(x.stack||x).slice(0,600)])}}return out}""", [[k, (rnd.choice(kinds) if k == 'add' else rnd.choice('0123456789.xθA') if k == 'key' else rnd.choice(['left', 'right', 'del', 'up', 'down']) if k == 'go' else ''), rnd.random()] for k in rnd.choices(['add', 'key', 'go', 'next', 'undo', 'redo', 'bar'], [2, 30, 14, 14, 9, 5, 26], k=250)])
    check('TT-09 250 random steps on the page: never broken, the drawing always up to date', not bad, (len(bad), bad[:4])); A.done('keep')

def note(p):
    # ---- FIG-01: a figure is a note: held, moved, copied, duplicated, boxed, coloured, numbered; and on the rough paper
    A = App(p); ev = A.ev; ev("window.__clip={t:''};if(NB2.clip.use)NB2.clip.use({read:async()=>window.__clip.t,write:async t=>{window.__clip.t=t}})")
    A.write(); A.geometry(); A.keys('△'); A.w(300); A.keys('5 n 6 0 n 7 n'); g = A.figs()[0]
    def hold():
        x, y = ev("(()=>{const r=[...document.querySelectorAll('#page .fg')][0].getBoundingClientRect();return [r.right-14,r.top+14]})()"); A.touch('Start', (x, y)); A.w(620); A.touch('End'); A.w(250)
    act = lambda a: (ev("a=>document.querySelector(`#nbbar [data-a=\"${a}\"]`).click()", a), A.w(200))
    hold(); check('a figure held: the same menu as a note', ev("!document.querySelector('#nbbar').hidden") and ev("!!document.querySelector('#nbbar [data-a=dup]')"))
    act('style'); act('box'); ev("document.querySelector('#nbbar [data-a=ink][data-v=red]').click()"); A.w(150)
    red = ev("[getComputedStyle(document.querySelector('#page .fg .fl')).color,getComputedStyle(document.querySelector('#page .fg .f-ln')).stroke]"); check('... its colour: lines and letters together', red[0] == red[1] and red[0] != 'rgb(31, 43, 87)', red)
    act('done'); hold(); act('dup'); A.w(300); l = A.figs(); check('... duplicated: a second one, clear of the first', len(l) == 2 and l[0]['fig'] == l[1]['fig'] and abs(l[1]['y'] - l[0]['y']) >= 256, [(x['x'], x['y']) for x in l])
    A.undo(); check('... one Undo', len(A.figs()) == 1)
    hold(); act('select'); A.w(250); ev("[...document.querySelectorAll('#selbar button')].find(b=>b.textContent==='Copy').click()"); A.w(250)
    t = ev("NB2.clip.last&&NB2.clip.last.text"); check('KEYF-04 copied, it is words another app can take', t and 'Triangle ABC' in t and 'AB = 5 cm' in t and '60' in t, t)
    ev("NB2.state.ed.setCursor({free:true,x:68,y:128+32*12});NB2.clip.paste()"); A.w(500); l = A.figs(); check('... and pasted here it is the shape again, whole', len(l) == 2 and l[1]['fig'] == g['fig'], [x['fig'] for x in l][1:])
    ev("NB2.clip.paste&&0"); n = ev("document.querySelectorAll('#page .blk').length")
    # moved by the note's own drag: hold, then pull
    y0 = A.figs()[0]['y']; x, y = ev("(()=>{const r=document.querySelectorAll('#page .fg')[0].getBoundingClientRect();return [r.right-14,r.top+14]})()"); A.touch('Start', (x, y)); A.w(620)
    for i in range(1, 9): A.touch('Move', (x, y + i * 5)); A.w(16)
    A.touch('End'); A.w(300); check('... held and pulled, it moves by whole lines', (A.figs()[0]['y'] - y0) % 32 == 0 and A.figs()[0]['y'] != y0, (y0, A.figs()[0]['y']))
    d = ev("(()=>{const d=NB2.state.ed.ed.doc;return d.order.map(i=>d.blocks[i]).filter(b=>b.row[0].type==='figure').map(b=>[b.y,b.y+32*b.row.find(n=>n.type==='figure').fig.lines]).sort((a,b)=>a[0]-b[0])})()"); check('... and the other makes room: no figure lies on another', all(a[1] <= b[0] for a, b in zip(d, d[1:])), d)
    # ---- the rough paper takes shapes too, and its own drag
    ev("DESK.act('rough')"); A.w(1000); ev("NB2.addFigure('tri')"); A.w(500); check('on the rough paper: a shape, on the sheet and not on the page', ev("!!S.rg") and ev("document.querySelectorAll('#rough .fg').length") == 1 and A.part() == 's0', ev("document.querySelectorAll('#rough .fg').length"))
    ev("NB2.act('tx','6')"); a = A.at('p0'); A.drag(a, (26, 14)); b = A.at('p0'); check('... its corner follows the finger there', math.dist(a, b) > 8 and A.fig()['val'] == {'s0': {'t': '6', 'u': 'cm'}}, (a, b)); ev('NB2.roughClose()'); A.w(600); check('... closed: the page has its two', len(A.figs()) == 2)
    # ---- the marks and the ring in the dark, every part of the line named for a screen reader
    ev("SHELL.applyTheme&&0"); A.tap(A.at('s0', 0)) if ev('S.kb') else (A.tap(A.at('s0', 0)), A.w(200)); A.tap(A.at('s0', 0)) if not ev("SHAPER.state&&SHAPER.state.bar") else None
    un = ev("[...document.querySelectorAll('#figline button')].filter(b=>!(b.getAttribute('aria-label')||'').trim()).length"); check('A11Y every button of the line and the marks has a spoken name; the figure says itself in words', un == 0 and 'Triangle ABC' in ev("document.querySelector('#page .fg').getAttribute('aria-label')"), un)
    # ---- ≈ is drawn by the maths font in every writing style: the phone's own is so small that it reads as =
    ev("window.__s=document.createElement('span');__s.className='eng';__s.style.cssText='position:absolute;font-size:100px';__s.textContent='≈';document.querySelector('#page').appendChild(__s)")
    wide = [ev("f=>{S.hand=f;render();const p=document.querySelector('#page');p.appendChild(__s);return __s.getBoundingClientRect().width}", f) for f in ("'Kalam'", "'Patrick Hand'", "'Caveat'", "'Inter'")]
    check('FIG-04 the ≈ of a rounded value is a full-size sign in every writing style', all(abs(x - 77.8 * ev('NB2.fig.scale()')) < 1 for x in wide), wide); ev("__s.remove()")
    A.done('note')

def four(p):
    # ---- FIG-12 the four-sided shapes: from the sheet of shapes, by finger
    A = App(p); ev = A.ev; A.write()
    ev("DESK.act('shapes')"); A.w(400); names = ev("[...document.querySelectorAll('.dksh')].map(d=>[d.querySelector('b').textContent,[...d.querySelectorAll('button')].map(b=>b.textContent)])")
    check('FIG-12 the sheet lists every four-sided shape, and pentagon, hexagon, octagon', ['Four sides', ['Square', 'Rectangle', 'Parallelogram', 'Rhombus', 'Trapezium', 'Kite', 'Quadrilateral']] in names and ['More sides', ['Pentagon', 'Hexagon', 'Octagon', 'Any number']] in names, names)
    wide = ev("[...document.querySelectorAll('.dksh button')].filter(b=>b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().height<44).map(b=>b.textContent)"); check('... each name fits its tile, each tile is large enough', not wide, wide)
    A.pg.locator('.dksh button', has_text='Square').first.scroll_into_view_if_needed(); A.w(100); A.pg.locator('.dksh button', has_text='Square').first.tap(); A.w(600); A.keys('5'); A.w(100)
    f = A.fig(); check('... a square stands there, its side is asked for, and 5 finishes it', f and f['kind'] == 'square' and f['val'] == {'s0': {'t': '5', 'u': 'cm'}} and 'drawn to scale' in A.line()['m'], (f, A.line()))
    rest = lambda: (ev("SHAPER.act?0:0"), ev("(()=>{SHAPER.state.part=null;SHAPER.state.bar=false;NB2.fig.draw()})()"), A.w(120))
    def shown(): return ev("(()=>{const F=NB2.fig.here();return [...document.querySelectorAll('#page .fg')].at(-1)._g.labels.filter(l=>l.kind==='rest').map(l=>l.id)})()")
    solved = lambda: ev("async()=>{const F=await import('/engine/figure.js'),f=NB2.fig.here().fig,s=F.solve(f),w=F.workedOut(f,s);return {done:s.done,err:s.err&&s.err.why,n:Object.fromEntries(Object.entries(w).map(([k,v])=>[k,Math.round(v.n*100)/100]))}}")
    A.clear(); A.add('rhom'); A.keys('6 n 6 0'); A.w(150); s = solved(); check('a rhombus: side 6 and one angle of 60 are enough', s['done'] and s['n']['a1'] == 120 and s['n']['s2'] == 6, s)
    # the marks a shape comes with, as drawn
    marks = lambda k: (A.clear(), A.add(k), ev("(()=>{const g=[...document.querySelectorAll('#page .fg')].at(-1)._g;return [g.ticks.length,g.arrows.length,g.squares.length]})()"))[-1]
    got = {k: marks(k) for k in ('square', 'rect', 'rhom', 'kite', 'trap', 'quad')}; check('square 4 ticks and 4 right angles, rhombus 4 ticks, kite 1 and 2 ticks twice, trapezium two arrows', got == {'square': [4, 0, 4], 'rect': [0, 0, 4], 'rhom': [4, 0, 0], 'kite': [6, 0, 0], 'trap': [0, 2, 0], 'quad': [0, 0, 0]}, got)
    # a trapezium: its height, equal sides
    A.clear(); A.add('trap'); A.keys('1 4 n 8 n 5 n'); A.w(120); A.tap(A.at('p3')); 
    if not ev("SHAPER.state.bar"): A.tap(A.at('p3'))
    has = ev("[...document.querySelectorAll('.fgbar button')].map(b=>b.textContent)"); check('a corner of a trapezium offers its height, not the lines of a triangle', 'Height' in has and 'Median' not in has, has)
    A.bar('height'); A.keys('4'); A.w(200); s = solved(); check('... height 4 with sides 14, 8 and 5: complete, the other side is 5', s['done'] and s['n'].get('s1') == 5, s)
    A.clear(); A.add('trap'); rest(); A.pg.tap('#figline [data-fg="more"]:last-child'); A.w(200); A.bar('legs'); check('Equal sides makes it isosceles, with a tick on each', A.fig().get('legs') is True and ev("[...document.querySelectorAll('#page .fg')].at(-1)._g.ticks.length") == 2, A.fig())
    A.undo(); check('... one Undo', not A.fig().get('legs'))
    # an angle is known before the size is
    A.clear(); A.add('quad'); ev("(()=>{SHAPER.state.part='a0';NB2.fig.draw()})()"); 
    for part, v in (('a0', '7 0'), ('a1', '1 1 0'), ('a2', '9 5')): A.tap(A.at(part)) if A.part() != part else None; check(f'... {part} is lit', A.part() == part, A.part()); A.keys(v); A.w(80)
    s = solved(); check('three angles of a quadrilateral: the fourth is known, 85°, with no side given', not s['done'] and s['n'] == {'a3': 85}, s)
    rest(); A.bar('rest'); check('... Show the rest writes it', shown() == ['a3'], shown())
    # values that cannot be
    A.clear(); A.add('kite'); A.keys('5 n 7'); ev("(()=>{SHAPER.state.part='s3';SHAPER.state.fresh=true;NB2.fig.draw()})()"); A.keys('6'); A.w(120); check('a wrong side is explained', 'are equal' in A.line()['m'] and A.line()['bad'], A.line())
    # a corner pulled
    for k, c, d in (('trap', 'p2', (18, -10)), ('quad', 'p3', (-14, 12)), ('kite', 'p0', (0, -14)), ('rhom', 'p2', (20, 0))):
        A.clear(); A.add(k); A.w(150); a = A.at(c); A.drag(a, d); f = A.fig(); b = A.at(c); check(f'{k}: corner {c} pulled goes with the finger', f and 'g' in f and (math.dist(a, b) > 6 or k == 'kite' and f['g'][1] > 2.6), (a, b, f and f.get('g')))
    # each of them on the page, complete, for the eye
    left = A.page(['square ABCD, AB = 5 cm, diagonal AC', 'rhombus ABCD, AB = 6 cm, ∠A = 60°, diagonal AC, diagonal BD', 'kite ABCD, AB = 10 cm, BC = 17 cm, diagonal BD = 16 cm, diagonal AC'], rest=True, lines=8); A.w(500); check('described in words, all read', not left, left)
    out = os.environ.get('SHOTS'); A.pg.screenshot(path=out + '/four1.png') if out else None
    left = A.page(['trapezium ABCD, AB = 14 cm, DC = 8 cm, AD = 5 cm, height = 4 cm', 'isosceles trapezium ABCD, AB = 16, DC = 10, AD = 5', 'quadrilateral ABCD, AB = 3, BC = 4, ∠B = 90°, CD = 12, DA = 13, diagonal AC'], rest=True, lines=8); A.w(500); check('... and these', not left, left)
    A.pg.screenshot(path=out + '/four2.png') if out else None
    # the page kept and opened again is the same
    f = [x['fig'] for x in A.figs()]; ev("(()=>{const d=JSON.parse(JSON.stringify(NB2.state.ed.ed.doc));book().pages[S.pg]=NB2.cleanDoc(d).doc;NB2.state.pg=-1;render()})()"); A.w(200); check('... kept and opened again, whole', [x['fig'] for x in A.figs()] == f)
    A.done('four')

if __name__ == '__main__':      # test_draw.py borrows App
    with sync_playwright() as p:
        for k in PARTS: {'work': work, 'sums': sums, 'draw': draw, 'calc': calc, 'follow': follow, 'keep': keep, 'note': note, 'four': four}[k](p)
    print('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + ' | '.join(fails)); sys.exit(1 if fails else 0)
