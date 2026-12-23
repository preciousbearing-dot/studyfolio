"""Graphs (0.14.0, spec tools.md DIA-04), with real touches on a phone-sized screen. The sums are checked in tests/engine/graph.mjs
and graphfig.mjs.   Run after tools/build_www.sh: python3 tests/test_graph.py [work read eq look]"""
import math, random, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

import os
PIC = os.environ.get('PIC')
def cell(A, id): return A.ev("(id=>{const e=document.querySelector('#page .fg'),r=e.getBoundingClientRect(),k=NB2.fig.scale();return import('/engine/graphfig.js').then(F=>{const c=F.dims(e._f).cells.find(q=>q[0]===id);return [r.left+(c[1]+c[3]/2)*k,r.top+(c[2]-16)*k]})})(%r)" % id)
def spot(A, x, y): return A.ev("(p=>{const e=document.querySelector('#page .fg'),r=e.getBoundingClientRect(),k=NB2.fig.scale();return import('/engine/graphfig.js').then(F=>{const q=F.dims(e._f).to(p);return [r.left+q[0]*k,r.top+q[1]*k]})})(%r)" % [x, y])
def see(A, x, y):
    """the place on the paper, brought clear of the keys and the top bar first"""
    A.ev("document.querySelector('#page .fg')&&0"); q = spot(A, x, y); st = A.ev("(()=>{const s=document.querySelector('#stage').getBoundingClientRect();return [s.top,s.bottom]})()")
    if not st[0] + 30 < q[1] < st[1] - 30: A.ev("(d=>{document.querySelector('#stage').scrollTop+=d})(%f)" % (q[1] - (st[0] + st[1]) / 2)); A.w(150); q = spot(A, x, y)
    return q
def insight(A, id):
    q = cell(A, id); st = A.ev("(()=>{const s=document.querySelector('#stage').getBoundingClientRect();return [s.top,s.bottom]})()"); return st[0] < q[1] < st[1]
def g(A): return A.ev("(()=>{const e=document.querySelector('#page .fg');return e?e._n.fig:null})()")
def table(A, xs, ys): A.keys(' n '.join(' '.join(x) for x in xs) + ' n n ' + ' n '.join(' '.join(y) for y in ys) + ' n'); A.w(120)
def btn(A, a): A.pg.click(f'#figline [data-fg={a}]'); A.w(200)
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')

def work(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('graph')"); A.w(900); s = A.ev('SHAPER.state.part'); check('a new graph: its first value of x is lit', s == 'x0', s); check('... and in sight, above the keys', insight(A, 'x0'), cell(A, 'x0')); pic(A, 'g1')
    xs, ys = ['−3', '−2', '−1', '0', '1', '2', '3', '4'], ['12', '5', '0', '−3', '−4', '−3', '0', '5']; table(A, xs, ys); f = g(A)
    check('x typed along, a new column as it is needed, then y', f['xs'] == xs and f['rows'][0]['v'] == ys, f); check('... the card says y runs off the paper', '12, off the paper' in A.line()['m'], A.line()); pic(A, 'g2')
    btn(A, 'gfit'); f = g(A); check('Fit axes: x from −3 to 4 in ones, y from −4 to 12 in twos', f['ax'] == [[-3, 4, 1], [-4, 12, 2]], f['ax']); check('... then it says which point is next', '(−3, 12)' in A.line()['m'], A.line())
    for x, y in zip([-3, -2, -1, 0, 1, 2, 3, 4], [12, 5, 0, -3, -4, -3, 0, 5]): q = see(A, x, y); A.tap((q[0] + 1.5, q[1] - 1.5)); A.w(120)
    f = g(A); check('eight points tapped, each on its own place', f['rows'][0]['p'] == [[-3, 12], [-2, 5], [-1, 0], [0, -3], [1, -4], [2, -3], [3, 0], [4, 5]], f['rows'][0]['p']); btn(A, 'gdone'); check('... all plotted', 'All 8 plotted' in A.line()['m'], A.line()); btn(A, 'gcurve'); check('joined with a smooth curve', g(A)['rows'][0]['j'] == 'curve', g(A)); pic(A, 'g3')
    A.done('a graph')

def read(p):
    """plotting with care, reading off, and what he may do wrong"""
    A = App(p); A.write(); A.add('graph'); A.w(500); table(A, ['0', '1', '2'], ['1', '3', '5']); check('a table of three: the empty columns are gone', g(A)['xs'] == ['0', '1', '2'], g(A)['xs'])
    q = see(A, 0, 1); A.tap((q[0] + 2, q[1] + 2)); check('a point: tapped near, it takes the table’s place, and is lit', A.part() == 'p0_0' and g(A)['rows'][0]['p'] == [[0, 1]] and 'In your table' in A.line()['m'], (A.part(), A.line()))
    A.keys('▶ ▶ ▲'); check('the arrows move it a small square at a time', g(A)['rows'][0]['p'] == [[.2, 1.1]] and 'Not in your table' in A.line()['m'], (g(A)['rows'][0]['p'], A.line())); A.keys('◀ ◀ ▼'); check('... and back', g(A)['rows'][0]['p'] == [[0, 1]], g(A)['rows'][0]['p'])
    a, b = see(A, 0, 1), see(A, 2, 2); a = spot(A, 0, 1); A.touch('Start', a); A.w(40)
    for i in range(1, 11): A.touch('Move', (a[0] + (b[0] - a[0]) * i / 10, a[1] + (b[1] - a[1]) * i / 10)); A.w(17)
    check('dragged: a ring shows it larger', A.ev("!!document.querySelector('#figring')")); pic(A, 'g4'); A.touch('End'); A.w(200); check('... it stays where he let go', g(A)['rows'][0]['p'] == [[2, 2]] and not A.ev("!!document.querySelector('#figring')"), g(A)['rows'][0]['p']); A.undo(); check('... one Undo', g(A)['rows'][0]['p'] == [[0, 1]], g(A)['rows'][0]['p'])
    for x, y in ((1, 3), (2, 5)): A.tap(see(A, x, y))
    btn(A, 'gdone'); btn(A, 'gline'); check('a straight line through them', g(A)['rows'][0]['j'] == 'line' and 'read it' in A.line()['m'], A.line())
    A.tap(see(A, 1.5, 4)); m = A.line()['m']; check('touched, it is read: x ≈ 1.5, y ≈ 4', m == 'x ≈ 1.5, y ≈ 4', m); pic(A, 'g5'); A.keys('▶'); m = A.line()['m']; check('... an arrow reads on, a small square along', m == 'x ≈ 1.6, y ≈ 4.2', m)
    btn(A, 'gmore'); btn(A, 'groots'); m = A.line()['m']; check('... where it crosses the x-axis', m == 'It meets the x-axis: x ≈ −0.5, y ≈ 0', m); btn(A, 'gmore'); btn(A, 'gturns'); check('... a line has no turning point, and it says so', A.line()['bad'] and 'nowhere turns' in A.line()['m'], A.line())
    A.ev('SHAPER.back()'); check('Back puts reading away', not A.ev('!!SHAPER.state.read')); A.tap(see(A, -3, 4)); check('clear paper after joining: no new point', len(g(A)['rows'][0]['p']) == 3 and 'joined' in A.line()['m'], A.line())
    btn(A, 'gaxes'); pic(A, 'g6'); A.keys('0 n 4 n 0 . 5 n 0 n 6 n 1 n'); check('his own axes: x 0 to 4 in halves, y 0 to 6 in ones', g(A)['ax'] == [[0, 4, .5], [0, 6, 1]], g(A)['ax'])
    btn(A, 'gaxes'); A.keys('n 1 0 0 0 n 1'); A.pg.click('#figline [data-fg=gaxdone]'); A.w(150); l = A.line(); check('1000 squares: refused, and why', l['bad'] and '1000 squares' in l['m'] and g(A)['ax'][0] == [0, 4, .5], l); A.ev('SHAPER.back()'); A.w(100)
    btn(A, 'gaxes'); A.keys('5 n 2'); A.pg.click('#figline [data-fg=gaxdone]'); A.w(150); check('from 5 to 2: refused, and why', 'must end above 5' in A.line()['m'], A.line()); A.ev('SHAPER.back()'); A.w(100)
    A.tap(cell(A, 'v0_1')) if insight(A, 'v0_1') else (A.ev("SHAPER.key('left')"), A.w(100)); A.keys('1 a⁄b'); A.keys('n'); check('1/ is not finished: next does not leave it', 'not finished' in A.line()['m'], A.line()); A.keys('2 n'); check('... 1/2 is a value', '1/2' in g(A)['rows'][0]['v'], g(A)['rows'][0]['v'])
    t = A.ev("NB2.texts().join('|')"); check('copied as words', 'Graph.' in t and 'joined by a straight line' in t, t); A.ev("NB2.act('up')"); A.done('reading')

def eq(p):
    A = App(p); A.write(); A.add('graph'); A.w(500); table(A, ['1', '2'], ['1', '4']); btn(A, 'gmore'); pic(A, 'g7'); btn(A, 'geq'); A.keys('x x² − 2 x − 3'); check('typed with our keys', A.ev("document.querySelector('#figline .fgt').textContent") == 'y=x²−2x−3', A.ev("document.querySelector('#figline .fgt').textContent")); pic(A, 'g8'); btn(A, 'gtext'); check('plotted for him, and the table is as he left it', g(A)['eq'] == ['y=x²−2x−3'] and g(A)['rows'][0]['v'] == ['1', '4'] and g(A)['rows'][0]['p'] == [], g(A))
    btn(A, 'gmore'); btn(A, 'geq'); A.keys('x + 1 n'); check('a second one, with the wide key', g(A)['eq'][1:] == ['y=x+1'], g(A)['eq']); pic(A, 'g9')
    btn(A, 'gmore'); btn(A, 'gread'); check('Read off: the reader stands on the first graph', A.ev('SHAPER.state.read.id') == 'e0'); btn(A, 'gmore'); btn(A, 'gmeets'); m = A.line()['m']; check('where they meet: (−1, 0)', '≈ −1, y ≈ 0 (1 of 2)' in m or '≈ −1, y ≈ 0' in m, m); btn(A, 'gmore'); btn(A, 'gturns'); m = A.line()['m']; check('the lowest point is (1, −4)', m == 'Lowest point here: x ≈ 1, y ≈ −4', m); pic(A, 'g10')
    A.ev('SHAPER.back()'); btn(A, 'gmore'); btn(A, 'geq'); A.keys('⌫ x² = x n'); check('y² = x: refused in plain words', 'one y for each x' in A.line()['m'] and len(g(A)['eq']) == 2, A.line()); A.ev('SHAPER.back()'); A.w(100)
    btn(A, 'gmore'); btn(A, 'geq'); A.keys('a⁄b n'); check('unfinished: it says so', A.line()['bad'], A.line()); A.ev('SHAPER.back()'); A.w(100); btn(A, 'gmore'); btn(A, 'geq'); A.keys('√'); A.ev("NB2.act('s',['paren',1])"); A.keys('x n'); check('a bracket he left open is closed', g(A)['eq'][2:] == ['y=√(x)'], g(A)['eq'])
    d = A.ev("(()=>{const d=NB2.state.ed.ed.doc,s=JSON.parse(JSON.stringify({nextId:d.nextId,order:d.order,blocks:d.blocks})),c=NB2.cleanDoc(JSON.parse(JSON.stringify(s)));return [JSON.stringify(c.blocks||(c.doc||{}).blocks)===JSON.stringify(s.blocks),Object.keys(c)]})()"); check('the page is saved and opened again without a repair', d[0], d)
    A.ev("S.kb=false;render()"); A.w(300); n = len(g(A)['rows'][0]['p']); A.ev("document.querySelector('#stage').scrollTop=0"); A.w(150); A.tap(spot(A, -4, 3)); A.w(500); check('the keys closed: a first touch opens the graph and plots nothing', len(g(A)['rows'][0]['p']) == n and A.ev('S.kb') and A.line()['t'] == 'Graph', (A.line(), g(A)['rows'][0]['p']))
    A.tap(see(A, -4, 3)); check('... the next one plots', len(g(A)['rows'][0]['p']) == n + 1, g(A)['rows'][0]['p']); A.undo()
    A.ev("NB2.act('up')"); A.ev("DESK.act('calc')"); A.w(900); A.ev("document.querySelector('#stage').scrollTop=0"); A.w(150); A.tap(spot(A, -4, 3)); A.w(200); check('with the calculator open a touch on the graph changes nothing', len(g(A)['rows'][0]['p']) == n, g(A)['rows'][0]['p']); A.ev("CALC.close(true)"); A.w(200)
    A.w(1500); A.pg.reload(); A.w(1500); has = A.ev("[!!window.CALC,performance.getEntriesByType('resource').some(r=>/engine\\/(calc|equation)\\.js/.test(r.name))]"); check('the app starts without the calculator or the equations', has == [False, False], has)
    A.ev("SHELL.openBook(DATA.books[0].id,0)"); A.w(2500); k = A.ev("document.querySelectorAll('#page .f-ln').length"); check('opened again: the three equations are drawn', k == 3, k)
    f = g(A); ok = A.ev("import('/engine/figure.js').then(F=>{const f=%s;return F.figOk(f)&&JSON.stringify(F.clean(f))===JSON.stringify(f)})" % __import__('json').dumps(f)); check('it is saved whole and passes the checks', ok); A.done('equations')

def look(p):
    """many graphs: nothing outside the frame, no name of a graph on a curve, no value wider than its box"""
    A = App(p); r = random.Random(14); bad = []; n = 0
    for _ in range(14):
        a = lambda lo, hi: r.randint(lo, hi); xs = [str(k).replace('-', '−') for k in range(a(-6, 0), a(2, 7))]; k, c, z = r.choice([-1, 1, 2]), a(-6, 6), r.choice([1, .25, 10, 1500])
        ys = [str(round((k * int(x.replace('−', '-')) ** 2 + c) * z, 2)).replace('-', '−') for x in xs]; eqs = r.sample(['y=2x+1', 'y=1/x', 'y=−x²+4', 'x=2', 'y=√(x)', 'y=x³−3x', '2x+3y=6'], a(0, 3))
        o = A.ev("""async([xs,ys,eq,size])=>{const F=await import('/engine/graphfig.js');let f=F.clean({kind:'graph',xs,rows:[{n:'x²',v:xs.map(()=>'1/2'),p:[],j:''},{n:'y',v:ys,p:[],j:''}],eq,size});const P=F.pairs(f,1).map(q=>[q[0],q[1]]);f=F.clean({...f,rows:[f.rows[0],{...f.rows[1],p:P,j:'curve'}]});f=F.clean({...f,ax:F.fitted(f)});
          book().pages[S.pg]={nextId:9,order:['b1'],blocks:{b1:{id:'b1',x:68,y:128,row:[{id:'b1f',type:'figure',fig:f}]}}};NB2.state.pg=-1;S.kb=false;S.cur=false;render();await document.fonts.ready;await new Promise(q=>setTimeout(q,120));
          const e=document.querySelector('#page .fg'),R=e.getBoundingClientRect(),k=NB2.fig.scale(),d=F.dims(f),o=[];if(F.outside(f))o.push(['off the paper',F.outside(f)]);
          const box=[...e.querySelectorAll('.fl')].map(l=>{const q=l.getBoundingClientRect();return {k:l.dataset.kind,l:l.dataset.l,t:l.textContent,x:(q.left-R.left)/k,y:(q.top-R.top)/k,r:(q.right-R.left)/k,b:(q.bottom-R.top)/k}});
          for(const b of box){if(b.x<-3||b.r>521||b.b>d.h+4)o.push(['outside',b]);if(b.k==='cell'){const c=d.cells.find(q=>q[0]===b.l);if(b.x<c[1]-.5||b.r>c[1]+c[3]+.5)o.push(['wide',b])}}
          const tags=box.filter(b=>b.k==='tag');tags.forEach((a,i)=>tags.slice(i+1).forEach(b=>{if(a.x<b.r&&b.x<a.r&&a.y+4<b.b-4&&b.y+4<a.b-4)o.push(['two names',a,b])}));
          const svg=e.querySelector('svg');for(const t of tags)for(const p of svg.querySelectorAll('.f-ln')){const L=p.getTotalLength();for(let s=0;s<L;s+=6){const q=p.getPointAtLength(s);if(q.x>t.x+1&&q.x<t.r-1&&q.y>t.y+5&&q.y<t.b-5){o.push(['name on a graph',t.t]);break}}}
          return o}""", [xs, ys, eqs, r.choice('sml')]); n += 1
        if o: bad.append((xs, ys, eqs, o[:2])); pic(A, 'bad')
    pic(A, 'g11'); check(f'{n} graphs: nothing outside, no name on a graph or on another, every value in its box', not bad, bad[:2]); A.ev("DATA.ink={on:true,way:'picture'}") if False else None; A.done('looks')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k in sys.argv[1:] or ['work', 'read', 'eq', 'look']: globals()[k](p)
    print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED: ' + '; '.join(fails)); sys.exit(1 if fails else 0)
