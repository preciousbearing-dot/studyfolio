"""Venn diagrams (0.15.0, spec tools.md DIA-05), with real touches on a phone-sized screen. The sums are checked in tests/engine/venn.mjs
and vennfig.mjs.   Run after tools/build_www.sh: python3 tests/test_venn.py [work shade three look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
def spot(A, id): return A.ev("(id=>{const e=document.querySelector('#page .fg'),r=e.getBoundingClientRect(),k=NB2.fig.scale();return import('/engine/vennfig.js').then(F=>{const d=F.dims(e._f),i='abc'.indexOf(id),q=id==='u'?[d.all[0]+6,d.all[1]-6]:i>=0?[d.name[i][0],d.name[i][1]-6]:d.at[id];return [r.left+q[0]*k,r.top+q[1]*k]})})(%r)" % id)
def see(A, id):
    q = spot(A, id); st = A.ev("(()=>{const s=document.querySelector('#stage').getBoundingClientRect();return [s.top,s.bottom]})()")
    if not st[0] + 24 < q[1] < st[1] - 24: A.ev("(d=>{document.querySelector('#stage').scrollTop+=d})(%f)" % (q[1] - (st[0] + st[1]) / 2)); A.w(150); q = spot(A, id)
    return q
def v(A): return A.ev("(()=>{const e=document.querySelector('#page .fg');return e?e._n.fig:null})()")
def btn(A, a): A.pg.click(f'#figline [data-fg={a}]'); A.w(200)
def signs(A, s): [A.pg.click(f'#figline [data-vs="{c}"]') for c in s]; A.w(150)
def shown(A, kind): return A.ev("(k=>[...document.querySelectorAll('#page .fl[data-kind='+k+']')].map(e=>e.dataset.l+':'+e._t||'').length)(%r)" % kind)
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')

def work(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('venn')"); A.w(900); check('a new Venn diagram: ξ is lit first', A.part() == 'u' and A.line()['t'] == 'n(ξ)', (A.part(), A.line()))
    A.keys('5 0 n 3 0 n 2 5 n'); check('ξ, A and B typed; the middle is next, as he would fill it', A.part() == '3' and v(A)['v'] == {'u': '50', 'a': '30', 'b': '25'}, (A.part(), v(A)['v']))
    A.tap(see(A, '0')); check('outside the circles touched: neither', A.part() == '0' and A.line()['t'] == 'Neither', A.line()); A.keys('1 0'); check('nothing is worked out for him by itself', shown(A, 'rest') == 0)
    A.tap(see(A, '3')); btn(A, 'vrest'); A.w(100); check('Show the rest: three parts in the app’s colour', shown(A, 'rest') == 2 and A.line()['m'] == 'It must be 15.', (shown(A, 'rest'), A.line())); pic(A, 'n1')
    A.keys('1 2'); l = A.line(); check('12 where only 15 can be: it says what clashes', l['bad'] and 'cannot all be true' in l['m'], l); check('... and shows no worked-out numbers', shown(A, 'rest') == 0); pic(A, 'n2'); A.keys('⌫ ⌫'); check('taken off: right again', not A.line()['bad'], A.line())
    A.keys('x'); A.tap(see(A, '1')); A.keys('3 0 −'); check('30− waits, half typed', v(A)['v'].get('1') is None, v(A)['v']); A.keys('n'); check('... Next says it is not finished', 'not finished' in A.line()['m'], A.line()); A.keys('x'); check('30−x is kept, and is 15', v(A)['v']['1'] == '30−x' and A.line()['m'] == '30−x = 15.', A.line())
    A.keys('y'); check('a second letter is refused in words', A.line()['bad'] and v(A)['v']['1'] == '30−x', A.line()); A.keys('√'); check('√ is refused in words', A.line()['bad'], A.line())
    A.tap(see(A, 'a')); btn(A, 'vname'); check('Change the name: the letters come up', A.ev('S.tab') == 'ABC'); [A.ev("NB2.act('tx',%r)" % c) for c in 'Maths']; A.w(100); pic(A, 'n3'); A.keys('n'); check('A is now Maths', v(A)['names'][0] == 'Maths' and not A.ev('!!SHAPER.state.name'), v(A)['names'])
    A.tap(see(A, 'b')); btn(A, 'vname'); [A.ev("NB2.act('tx',%r)" % c) for c in 'Maths']; A.keys('n'); check('the same name twice: refused in words', 'called Maths' in A.line()['m'] and v(A)['names'][1] == 'B', A.line()); A.ev('SHAPER.back()'); A.w(100)
    n = v(A); A.undo(); check('undo takes the name back', v(A)['names'][0] == 'A' and v(A)['v'] == n['v'], v(A)['names']); t = A.ev("NB2.texts().join('|')"); check('copied as words', 'Venn diagram of A and B' in t and 'n(ξ) = 50' in t, t)
    d = A.ev("(()=>{const d=NB2.state.ed.ed.doc,s=JSON.parse(JSON.stringify({nextId:d.nextId,order:d.order,blocks:d.blocks})),c=NB2.cleanDoc(JSON.parse(JSON.stringify(s)));return JSON.stringify(c.blocks||(c.doc||{}).blocks)===JSON.stringify(s.blocks)})()"); check('the saved page keeps it unchanged', d)
    A.w(1200); A.pg.reload(); A.w(1500); A.ev("SHELL.openBook(DATA.books[0].id,0)"); A.w(1500); check('closed and opened again: it is the same', v(A) and v(A)['v'] == n['v'], v(A)); A.done('a Venn diagram')

def shade(p):
    A = App(p); A.write(); A.add('venn'); A.w(500); btn(A, 'vnext'); A.ev('SHAPER.key("up")'); A.w(80); A.ev("SHAPER.state.part=null;NB2.fig.draw()"); btn(A, 'vmore'); pic(A, 'n4'); btn(A, 'vshade'); A.tap(see(A, '1')); check('Shade: a touch shades the part, and it is named', v(A)['sh'] == 2 and 'A∩B′' in A.line()['m'], A.line()); A.tap(see(A, '3')); check('... another joins it: A', v(A)['sh'] == 10 and A.line()['m'] == 'Shaded: A', A.line()); A.tap(see(A, '3')); check('... touched again it is cleared', v(A)['sh'] == 2)
    A.keys('5'); check('typing in Shade writes no stray number', v(A)['v'] == {}, v(A)['v']); s0 = A.ev("document.querySelectorAll('#page .blk').length")
    A.ev("NB2.act('up')"); A.w(100); q = see(A, '3'); A.tap(q); A.w(200); check('touched from outside: opened, not shaded', v(A)['sh'] == 2 and A.part() == '3', (v(A)['sh'], A.part())); A.ev("SHAPER.state.part=null;NB2.fig.draw()")
    btn(A, 'vmore'); btn(A, 'vset'); signs(A, 'A∪'); A.pg.click('#figline [data-fg=vsetdone]'); A.w(150); check('A∪ is not finished, and it says so', 'not finished' in A.line()['m'] or 'not finished' in A.ev("document.querySelector('#figline').textContent"), A.ev("document.querySelector('#figline').textContent"))
    signs(A, 'B'); pic(A, 'n5'); r = A.ev("(()=>{const h=[...document.querySelectorAll('#figline .vnk button')].map(b=>b.getBoundingClientRect());return [Math.min(...h.map(r=>r.width)),Math.min(...h.map(r=>r.height)),Math.max(...h.map(r=>r.right))]})()"); check('the sign buttons are big enough for a finger', r[0] >= 34 and r[1] >= 44 and r[2] <= A.ev('innerWidth'), r)
    btn(A, 'vsetdone'); check('A∪B shaded', v(A)['sh'] == 14 and 'A∪B' in A.line()['m'], (v(A)['sh'], A.line())); btn(A, 'vmore'); btn(A, 'vset'); signs(A, '(A∪B'); btn(A, 'vsetdone'); check('a bracket left open is closed for him', v(A)['sh'] == 14, v(A)['sh'])
    btn(A, 'vmore'); btn(A, 'vset'); signs(A, 'A∩B'); A.pg.click('#figline [data-vs="∪"]'); A.w(100); check('A∩B∪: asks for brackets', 'brackets' in A.ev("document.querySelector('#figline').textContent")); [A.ev("SHAPER.key('del')") for _ in range(9)]; A.ev("NB2.act('tx','a')"); A.w(80); check('the keyboard’s own a is the set A', A.ev("SHAPER.state.set.t.join('')") == 'A', A.ev("SHAPER.state.set.t")); signs(A, '′'); A.keys('n'); check('A′ with the wide key', v(A)['sh'] == 5, v(A)['sh'])
    A.undo(); check('one undo, the shading before', v(A)['sh'] == 14, v(A)['sh']); btn(A, 'vmore'); btn(A, 'vclear'); check('Clear shading', v(A)['sh'] == 0); A.done('shading')

def three(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('venn3')"); A.w(900); A.keys('1 0 0 n 5 0 n 4 5 n 4 0 n x n 2 0 − x n 1 5 − x n 1 0 − x n n n n 5 n'); f = v(A); check('three sets, x in the middle, typed straight through', f['v'] == {'u': '100', 'a': '50', 'b': '45', 'c': '40', '7': 'x', '3': '20−x', '5': '15−x', '6': '10−x', '0': '5'}, f['v'])
    btn(A, 'vrest'); check('x = 5', A.line()['m'].startswith('x = 5.'), A.line()); check('... three parts worked out', shown(A, 'rest') == 3, shown(A, 'rest')); pic(A, 'n6')
    A.ev("document.querySelector('#figline')&&0"); btn(A, 'vmore'); btn(A, 'vlist'); pic(A, 'n7'); w = A.ev("[...document.querySelectorAll('#figline .vnl button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.height>=44&&b.scrollWidth<=b.clientWidth+1})"); check('Other totals: every one in sight, wide enough', w)
    A.pg.click('#figline [data-vt=more]'); A.w(200); check('At least two: it must be 35', A.line()['t'] == 'At least two' and A.line()['m'] == 'It must be 35.', A.line()); h = v(A)['lines']; A.keys('3 5'); check('typed, it stands in a line under the drawing', v(A)['v']['more'] == '35' and v(A)['lines'] == h + 1, v(A)['lines']); pic(A, 'n8'); A.keys('⌫ ⌫'); check('... rubbed out, the line goes', v(A)['lines'] == h)
    A.ev("SHAPER.state.part=null;NB2.fig.draw()"); btn(A, 'vmore'); btn(A, 'vtwo'); f = v(A); check('Two sets: the totals stay, and it says what went', f['n'] == 2 and f['v'] == {'u': '100', 'a': '50', 'b': '45'} and 'Undo' in A.line()['m'], (f, A.line())); A.undo(); check('... undo brings all of it back', v(A)['n'] == 3 and len(v(A)['v']) == 9, v(A))
    btn(A, 'vmore'); btn(A, 'vlarge'); check('Larger', v(A)['size'] == 'l'); btn(A, 'vlarge') if A.ev("!!document.querySelector('#figline [data-fg=vlarge]')") else (btn(A, 'vmore'), btn(A, 'vlarge')); check('... no larger, and it says so', 'largest' in A.line()['m'], A.line())
    A.ev("DESK.act('calc')"); A.w(900); b = v(A)['v']; A.tap(see(A, '1')); A.w(200); check('the calculator open: a touch on it does no harm', v(A)['v'] == b); A.ev("CALC.close(true)"); A.w(200)
    if not A.ev("!!document.querySelector('#figline')"): A.tap(see(A, '7')); A.w(300)
    A.ev("SHAPER.state.part=null;NB2.fig.draw()"); A.ev("SHAPER.state.bar||document.querySelector('#figline [data-fg=vmore]').click()"); A.w(200); btn(A, 'vgone'); check('Delete, and undo', v(A) is None); A.undo(); check('... it is back', v(A) and v(A)['n'] == 3); A.done('three sets')

def look(p):
    """every writing style and ink: no number leaves its part, no name the box; the dark page; the phone on its side"""
    A = App(p); A.write(); A.ev("NB2.addFigure('venn3')"); A.w(600)
    A.ev("import('/engine/figure.js').then(F=>{const s=SHAPER.state,ok=NB2.fig.put(s.block,s.node,F.clean({...NB2.fig.here().fig,names:['Maths','Physics','Chemistry'],v:{u:'1000',a:'500',b:'450',c:'400','7':'x','3':'200−x','5':'150−x','6':'100−x','0':'50'},sh:9,rest:true}));s.part=null;NB2.fig.draw();return ok})"); A.w(300)
    R = """(()=>{const e=document.querySelector('#page .fg'),k=NB2.fig.scale(),o=e.getBoundingClientRect(),d=window._d,bad=[],B=[];for(const l of e.querySelectorAll('.fl')){if(!l.dataset.l)continue;const r=l.getBoundingClientRect(),q={l:(r.left-o.left)/k,r:(r.right-o.left)/k,t:(r.top-o.top)/k,b:(r.bottom-o.top)/k,id:l.dataset.l};if(!l.textContent.trim())continue;if(q.l<d.bx-1||q.r>d.bx+d.bw+1||q.t<d.by-8||q.b>d.by+d.bh+8)bad.push('out '+q.id);if(/^[1-7]$/.test(q.id)){const y=(q.t+q.b)/2;for(const x of [q.l+1,q.r-1]){const m=d.c.reduce((s,c,i)=>Math.hypot(x-c[0],y-c[1])<d.r+2?s|1<<i:s,0),n=d.c.reduce((s,c,i)=>Math.hypot(x-c[0],y-c[1])<d.r-2?s|1<<i:s,0);if((m&+q.id)!==+q.id||(n&~q.id))bad.push('crosses '+q.id)}}for(const p of B)if(q.l<p.r-1&&p.l<q.r-1&&q.t<p.b-6&&p.t<q.b-6)bad.push(q.id+' on '+p.id);B.push(q)}return [bad,B.length]})()"""
    A.ev("import('/engine/vennfig.js').then(F=>{window._d=F.dims(document.querySelector('#page .fg')._f)})"); A.w(100)
    fonts = A.ev("(DATA.font,[...new Set((window.FONTS||[]).map(f=>f.id||f[0]||f))])"); bad = A.ev(R); check(f'long names and 200−x: each in its own place ({bad[1]} pieces of writing)', bad[0] == [] and bad[1] == 12, bad); pic(A, 'n9')
    for way in ('strokes', 'picture', 'font'):
        A.ev("DATA.ink=Object.assign(DATA.ink||{},{on:1,way:%r});S.kb=false;render()" % way); A.w(500); bad = A.ev(R); check(f'... ink on the page, {way}', bad[0] == [], bad)
    A.ev("DATA.ink.on=0;DATA.pagelook='dark';render()"); A.w(500); pic(A, 'n10'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(700); A.tap(see(A, '7')); A.w(300); pic(A, 'n11')
    r = A.ev("(()=>{const l=document.querySelector('#figline .fgl').getBoundingClientRect();return [l.left,l.right,l.bottom,innerWidth,innerHeight]})()"); check('on its side: the card is on the screen', r[0] >= 0 and r[1] <= r[3] + 1 and r[2] <= r[4] + 1, r); A.done('its looks')

if __name__ == '__main__':
    run = [f for f in (work, shade, three, look) if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for f in run: f(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
