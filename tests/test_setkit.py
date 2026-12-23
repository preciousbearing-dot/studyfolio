"""The ruler, the protractor and the compass over the page (spec tools.md SET-01, SET-02), with real touches on a phone-sized screen.
What is drawn is measured from the page. The sums are checked in tests/engine/setkit.mjs.
Run after tools/build_www.sh: python3 tests/test_setkit.py [ruler prot comp clear]"""
import math, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

TRI = 'triangle ABC, AB = 5 cm, B = 60, BC = 7 cm'
class Kit(App):
    def kit(self, k): self.ev(f"NB2.kit('{k}')"); self.w(600)
    def g(self): return self.ev("(()=>{const f=[...document.querySelectorAll('#page .fg')].at(-1),r=f.getBoundingClientRect(),k=NB2.fig.scale(),o={};for(const i in f._g.pts)o[i]=[r.left+f._g.pts[i][0]*k,r.top+f._g.pts[i][1]*k];return {p:o,k:f._g.k*k,cons:f._g.cons.map(c=>c.a?{a:[r.left+c.a[0]*k,r.top+c.a[1]*k],b:[r.left+c.b[0]*k,r.top+c.b[1]*k]}:{c:[r.left+c.c[0]*k,r.top+c.c[1]*k],r:c.r*k,turn:Math.abs(c.turn)}),set:f._n.fig.set||[],more:f._n.fig.more.length,val:f._n.fig.val,kind:f._n.fig.kind,n:document.querySelectorAll('#page .fg').length}})()")
    def at_(self): return self.ev("(()=>{const v=SETKIT.view(),I=SETKIT.at,p=v.out(I.p);return {p:[p[0]+v.st.left,p[1]+v.st.top],a:I.a,r:I.r*v.k,f:I.f}})()")
    def box(self, g, n=0): return self.ev(f"(()=>{{const r=document.querySelectorAll('#kit [data-g={g}]')[{n}].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}})()")
    def say(self): return self.ev("document.querySelector('.kts b').textContent")
    def sub(self): return self.ev("document.querySelector('.kts span').textContent")
    def pull(self, a, b, mid=None, lift=True, steps=10):
        """a real finger: down at a, through mid, up at b; what the bubble says just before it lifts"""
        t = lambda k, p: self.cd.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [{'x': p[0], 'y': p[1]}] if p else []})
        t('touchStart', a); at = a
        for q in [*(mid or []), b]:
            for i in range(1, steps + 1): t('touchMove', [at[0] + (q[0] - at[0]) * i / steps, at[1] + (q[1] - at[1]) * i / steps])
            at = q
        self.w(60); v = self.ev("(document.querySelector('#kit .kv text')||{}).textContent||''")
        if lift: t('touchEnd', None); self.w(150)
        return v
    def bring(self, to, g='move'):
        """moves the body so its zero mark goes to a point"""
        z, h = self.at_()['p'], self.box(g, 1 if g == 'move' and self.ev("S.kit==='comp'") else 0); self.pull(h, [h[0] + to[0] - z[0] + 3, h[1] + to[1] - z[1] - 2]); return self.at_()
def near(a, b, e=1.0): return math.hypot(a[0] - b[0], a[1] - b[1]) <= e
def start(p, words=TRI):
    A = Kit(p); A.cd = A.pg.context.new_cdp_session(A.pg)
    if words: A.page([words], kb=True)
    else: A.page([], kb=False)
    A.w(300); return A

def ruler(p):
    A = start(p); A.ev("DESK.act('toggle')"); A.w(400); A.pg.tap('.dkbar [data-arg=kit]'); A.w(700); check('SET-01 Ruler in the toolbar opens it, the keys go', A.ev("S.kit==='ruler'&&!S.kb&&!!document.querySelector('#kit .kb')"))
    g = A.g(); a = A.bring(g['p']['p1']); check('its zero mark holds on to B', near(a['p'], g['p']['p1']), (a, g['p']['p1'])); t = A.ev("[...document.querySelectorAll('#kit text:not(.in)')].map(e=>[+e.textContent,+e.getAttribute('x')])"); check('... and the numbers printed on it are the shape’s own', len(t) > 3 and all(abs(x[1] / g['k'] - x[0]) < 0.02 for x in t), t); check('SET-02 it reads BC off the shape', A.say() == 'B to C is 7 cm', A.say())
    k = A.box('turn'); d = math.radians(-60); r = math.hypot(k[0] - a['p'][0], k[1] - a['p'][1]); f = math.atan2(k[1] - a['p'][1], k[0] - a['p'][0]) + d; v = A.pull(k, [a['p'][0] + r * math.cos(f), a['p'][1] + r * math.sin(f)], mid=[[a['p'][0] + r * math.cos(f - d / 2), a['p'][1] + r * math.sin(f - d / 2)]])
    check('turned by its knob, it catches on A and says 5 cm before the finger lifts', v == '5 cm' and A.say() == 'B to A is 5 cm' and abs(A.at_()['a'] + 60) < 0.1, (v, A.say(), A.at_())); check('... and nothing is left behind', not A.g()['set'] and A.g()['more'] == 0)
    A.bring(g['p']['p2']); a = A.at_()['p']; m = [(g['p']['p0'][0] + g['p']['p1'][0]) / 2, (g['p']['p0'][1] + g['p']['p1'][1]) / 2]; k = A.box('turn'); f0 = math.atan2(k[1] - a[1], k[0] - a[0]); r = math.hypot(k[0] - a[0], k[1] - a[1]); w0 = math.radians(A.at_()['a']); w1 = math.atan2(m[1] - a[1], m[0] - a[0]); f = f0 + (w1 - w0); stp = [f0 + (w1 - w0) * i / 6 for i in range(1, 6)]
    A.pull(k, [a[0] + r * math.cos(f), a[1] + r * math.sin(f)], mid=[[a[0] + r * math.cos(x), a[1] + r * math.sin(x)] for x in stp], steps=4); t = math.radians(A.at_()['a']); n = [math.sin(t) * 18, -math.cos(t) * 18]; L = 3 * g['k']
    v = A.pull([a[0] + n[0] + 2, a[1] + n[1]], [a[0] + math.cos(t) * L + n[0], a[1] + math.sin(t) * L + n[1]]); q = A.g(); c = q['cons'][-1] if q['cons'] else None
    check('drawing along its edge: 3 cm from C, said while drawing', v == '3 cm' and len(q['set']) == 1, (v, q['set'])); ln = math.hypot(c['a'][0] - c['b'][0], c['a'][1] - c['b'][1]) if c else 0; check('... the line is 3 cm on the shape’s scale and starts at C', c and abs(ln / q['k'] - 3) < 0.02 and min(math.hypot(c[e][0] - q['p']['p2'][0], c[e][1] - q['p']['p2'][1]) for e in 'ab') < 1, (c, ln, q['k']))
    A.pg.tap('[data-kt=undo]'); A.w(200); check('Undo on its card takes it back', not A.g()['set']); x = A.at_(); A.pg.tap('[data-kt=r]'); A.pg.tap('[data-kt=plus]'); A.w(100); y = A.at_(); check('the small buttons: one step across, one degree round', abs(y['p'][0] - x['p'][0] - 1) < 0.05 and abs(y['a'] - round(x['a']) - 1) < 0.01, (x, y))
    b = A.ev("(()=>{const o=[...document.querySelectorAll('#kitfoot button')].map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height,r.right]});return [Math.min(...o.map(x=>x[0])),Math.min(...o.map(x=>x[1])),Math.max(...o.map(x=>x[2])),innerWidth]})()"); check('its buttons are large enough and on the glass', b[0] >= 40 and b[1] >= 44 and b[2] <= b[3], b)
    s = A.ev("document.querySelector('#stage').scrollTop=60"); A.w(200); q = A.g(); A.bring(q['p']['p1']); A.ev("document.querySelector('#stage').scrollTop=20"); A.w(200); check('it goes with the paper when the page is scrolled', near(A.at_()['p'], A.g()['p']['p1'], 1.5), (A.at_(), A.g()['p']['p1']))
    n = A.ev("NB2.fig.all().length+'|'+document.querySelectorAll('#page .blk').length"); A.pg.touchscreen.tap(300, 480); A.w(300); check('a tap on the paper writes nothing meanwhile', A.ev("!S.kb") and n == A.ev("NB2.fig.all().length+'|'+document.querySelectorAll('#page .blk').length")); A.ev("NBACK.fire()") if A.ev("typeof NBACK==='object'") else A.pg.tap('[data-kt=done]'); A.w(200); check('Done puts it away and the tools come back', A.ev("!S.kit&&!document.querySelector('#kit')&&!document.querySelector('#kitfoot')&&!!document.querySelector('.dkh')")); A.done('ruler')

def prot(p):
    A = start(p); A.kit('prot'); g = A.g(); A.bring(g['p']['p1']); check('its centre holds on to B, and it reads the angle', near(A.at_()['p'], g['p']['p1']) and A.say() == 'Angle ABC is 60°', A.say())
    c = A.at_()['p']; R = A.ev("Math.min(SETKIT.view().w*.4,158)") + 14; at = lambda d: [c[0] + R * math.cos(math.radians(d)), c[1] - R * math.sin(math.radians(d))]; v = A.pull(at(20), at(35)); q = A.g(); m = q['cons'][-1]; e = max((m['a'], m['b']), key=lambda z: math.hypot(z[0] - q['p']['p1'][0], z[1] - q['p']['p1'][1])); t = math.degrees(math.atan2(q['p']['p1'][1] - e[1], e[0] - q['p']['p1'][0]))
    check('drawing round its rim: 35° at B, said and drawn', v == '35°' and len(q['set']) == 1 and abs(t - 35) < 0.05, (v, t)); A.pg.tap('[data-kt=undo]'); A.w(150)
    A.pg.tap('[data-kt="is ruler"]'); A.w(60); A.pull(A.box('turn'), [300, 560]); A.pg.tap('[data-kt="is prot"]'); A.w(120); check('taken up again on B, it lies along a line by itself', A.say() == 'Angle ABC is 60°', A.say())
    A.bring(A.g()['p']['p2']); check('from the other end it reads from its left', A.say().startswith('Angle ACB is') and '44°' in A.say(), A.say()); v = A.pull(at_c(A, 150), at_c(A, 130)); check('... and draws from its left', v == '50°', v)
    A.pg.tap('[data-kt=undo]'); A.pg.tap('[data-kt=done]'); A.page(['triangle ABC, AB = 5 cm, B = 60, BC = 7 cm'], kb=True); A.ev("(()=>{const f=NB2.fig.all()[0];NB2.fig.put(f.block,f.node,{...f.fig,free:true})})()"); A.w(200); A.kit('prot'); A.bring(A.g()['p']['p1']); check('SET-02 a free sketch is read as about', 'about' in A.say(), A.say()); A.done('prot')
def at_c(A, d): c = A.at_()['p']; R = A.ev("Math.min(SETKIT.view().w*.4,158)") + 14; return [c[0] + R * math.cos(math.radians(d)), c[1] - R * math.sin(math.radians(d))]

def turn(A, start_, sweep):
    s = A.at_(); at = lambda d: [s['p'][0] + s['r'] * math.cos(math.radians(d)), s['p'][1] + s['r'] * math.sin(math.radians(d))]; n = max(2, int(abs(sweep) / 15)); return A.pull(at(start_), at(start_ + sweep), mid=[at(start_ + sweep * i / n) for i in range(1, n)], steps=3)
def comp(p):
    A = start(p); A.kit('comp'); g = A.g(); A.bring(g['p']['p1']); check('its needle holds on to B', near(A.at_()['p'], g['p']['p1']), A.at_()); w = A.box('width'); c = A.at_(); to = g['p']['p2']; v = A.pull(w, [to[0] + 34, to[1]]); check('opened to C it catches there and says 7 cm', v == '7 cm' and abs(A.at_()['r'] - 7 * g['k']) < 0.5, (v, A.at_()['r'], 7 * g['k']))
    A.pg.tap('[data-kt=minus]'); A.w(100); s = A.say(); check('closed a little: 6.9 cm', s == 'Open to 6.9 cm', s); w = A.box('width'); q = A.at_(); r = 4.5 * g['k']; A.pull(w, [q['p'][0] + r + 34, q['p'][1]]); check('4.5 cm by hand', A.say() == 'Open to 4.5 cm', A.say())
    v = turn(A, -80, 60); q = A.g(); c = q['cons'][-1]; check('round the dotted circle: an arc of 60° about B, 4.5 cm', len(q['set']) == 1 and near(c['c'], q['p']['p1'], 0.5) and abs(c['r'] / q['k'] - 4.5) < 0.02 and abs(c['turn'] - 60) < 3 and v == '4.5 cm', (v, c, c['r'] / q['k']))
    A.bring(A.g()['p']['p2']); check('moved to C it keeps its width, though the shape made room', A.say() == 'Open to 4.5 cm', A.say()); turn(A, -160, 60); q = A.g(); check('... and draws the second arc', len(q['set']) == 2 and abs(q['cons'][1]['r'] - q['cons'][0]['r']) < 0.5, q['cons'])
    w = A.ev("['.f-ln','.f-con'].map(s=>parseFloat(getComputedStyle(document.querySelector('#page .fg '+s)).strokeWidth))"); check('SET-04 thinner than the lines', w[1] < w[0] * 0.7, w); k = A.ev("(()=>{const f=[...document.querySelectorAll('#page .fg')].at(-1);const c=f._g.cons.filter(x=>x.c);const [p,q]=c,d=Math.hypot(p.c[0]-q.c[0],p.c[1]-q.c[1]),h=Math.sqrt(p.r*p.r-d*d/4);const r=f.getBoundingClientRect(),z=NB2.fig.scale();return [r.left+(p.c[0]+q.c[0])/2*z,r.top+((p.c[1]+q.c[1])/2-h)*z]})()")
    A.pg.tap('[data-kt="is ruler"]'); A.w(150); A.w(1); z, h = A.at_()['p'], A.box('move'); A.pull(h, [h[0] + k[0] - z[0], h[1] + k[1] - z[1]]); check('the ruler holds on to where they cross', near(A.at_()['p'], k, 1.2), (A.at_()['p'], k)); A.pg.tap('[data-kt=done]'); A.w(200)
    A.tap(A.at('p0')); A.ev("(()=>{const s=SHAPER.state;s.part=null;s.bar=true;NB2.fig.draw()})()"); A.w(100); A.pg.tap('[data-fg=dim]'); A.w(120); check('the shape’s own menu fades them', A.ev("document.querySelectorAll('#page .fg .f-out').length") == 2); A.ev("(()=>{const s=SHAPER.state;s.part=null;s.bar=true;NB2.fig.draw()})()"); A.w(100); A.pg.tap('[data-fg=rubset]'); A.w(120); check('... and rubs out the last', len(A.g()['set']) == 1); A.done('comp')

def clear(p):
    A = start(p, None); A.kit('ruler'); check('SET-02 on clear paper one line space is 1 cm', A.sub() == 'One line space is 1 cm.', A.sub()); z = A.at_()['p']; u = A.ev("32*NB2.fig.scale()"); v = A.pull([z[0], z[1] - 15], [z[0] + 6 * u, z[1] - 15]); q = A.g(); check('a line of 6 cm, with its length written', v == '6 cm' and q['kind'] == 'line' and q['val']['s0'] == {'t': '6', 'u': 'cm'} and abs(math.hypot(q['p']['p0'][0] - q['p']['p1'][0], q['p']['p0'][1] - q['p']['p1'][1]) - 6 * u) < 1, (v, q['val'], q['p']))
    check('... the ruler goes to where the paper put it, and reads it', near(A.at_()['p'], q['p']['p0'], 1) and A.say() == 'Line drawn, 6 cm', (A.at_(), A.say())); A.pg.tap('[data-kt=u]'); A.pg.tap('[data-kt=d]'); A.w(60); check('... as 6 cm', A.say() == 'A to B is 6 cm', A.say())
    A.pg.tap('[data-kt="is comp"]'); A.w(150); A.bring(A.g()['p']['p0']); w = A.box('width'); s = A.at_(); A.pull(w, [s['p'][0] + 5 * A.g()['k'] + 34, s['p'][1]]); turn(A, -95, 60); q = A.g(); check('the compass on A of that line: an arc of 5 cm', len(q['set']) == 1 and abs(q['cons'][0]['r'] / q['k'] - 5) < 0.02, (q['set'], A.say()))
    A.pg.tap('[data-kt=done]'); A.page([], kb=False); A.w(200); A.kit('prot'); v = A.pull(at_c(A, 30), at_c(A, 72)); q = A.g(); check('the protractor on clear paper: an angle of 72°', v == '72°' and q['kind'] == 'angle' and q['val']['a0']['t'] == '72', (v, q['kind'], q['val'])); A.pg.tap('[data-kt=done]'); A.page([], kb=False); A.w(200); A.kit('comp'); v = turn(A, 100, 375); q = A.g(); check('the compass once round: a circle with its radius', q['kind'] == 'circle' and v == q['val']['s0']['t'] + ' cm' and abs(A.at_()['r'] - math.hypot(q['p']['p0'][0] - q['p']['p1'][0], q['p']['p0'][1] - q['p']['p1'][1])) < 0.5 and near(A.at_()['p'], q['p']['p0']), (v, q['kind'], q['val']))
    A.pg.tap('[data-kt=done]'); A.page([], kb=False); A.w(200); A.kit('comp'); turn(A, 200, 80); q = A.g(); check('... part of the way: an arc left as drawn', q['kind'] == 'ink', q['kind']); A.done('clear')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k in sys.argv[1:] or ['ruler', 'prot', 'comp', 'clear']: {'ruler': ruler, 'prot': prot, 'comp': comp, 'clear': clear}[k](p)
    print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED: ' + '; '.join(fails)); sys.exit(1 if fails else 0)
