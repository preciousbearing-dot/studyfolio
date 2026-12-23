"""Frequency tables and their charts (0.16.0, spec tools.md DIA-05), with real touches on a phone-sized screen. The sums are checked in
tests/engine/stats.mjs and chartfig.mjs.   Run after tools/build_www.sh: python3 tests/test_chart.py [type kinds look side]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

T = "(()=>{const l=[...document.querySelectorAll('#figline .fgbar button')];return l.length?l.filter(b=>{const r=b.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2,h=document.elementFromPoint(x,y),g=document.createRange();g.selectNodeContents(b.querySelector('span')||b);const w=g.getBoundingClientRect();return w.left<r.left-.5||w.right>r.right+.5||r.top<0||r.left<0||r.right>innerWidth||r.bottom>innerHeight||!h||!b.contains(h)}).map(b=>b.textContent):['no menu']})()"
PIC = os.environ.get('PIC')
def f(A): return A.ev("(()=>{const e=document.querySelector('#page .fg');return e?e._n.fig:null})()")
def at(A, id): return A.ev("(id=>{const e=document.querySelector('#page .fg'),b=e.getBoundingClientRect(),k=NB2.fig.scale();return import('/engine/chartfig.js').then(F=>{const c=F.dims(e._f).cells.find(c=>c[0]===id);return [b.left+(c[1]+c[3]/2)*k,b.top+(c[2]-12)*k]})})('%s')" % id)
def btn(A, a): A.pg.click(f'#figline [data-fg={a}]'); A.w(170)
def more(A, a): (None if A.ev('SHAPER.state.bar') else btn(A, 'cmore')); btn(A, a)
def cell(A): return A.ev('SHAPER.state.part')
def seen(A, kind): return A.ev(f"[...document.querySelectorAll('#page .fg .g-{kind}')].map(e=>e.textContent.replace(/\\u200b/g,'').trim()).filter(Boolean)")
def put(A, o): A.ev("([o])=>Promise.all([import('/engine/figure.js')]).then(([G])=>{const s=window.__s=SHAPER.state?{b:SHAPER.state.block,n:SHAPER.state.node}:window.__s;NB2.fig.put(s.b,s.n,G.clean({...NB2.fig.get(s.b,s.n),rest:false,mark:false,...o}))})", [o]); A.w(140)
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
CL, FR = ['1–10', '11–20', '21–30', '31–40', '41–50'], ['4', '6', '15', '10', '5']

def type(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('hist')"); A.w(900); check('a new histogram, the first class lit', f(A)['type'] == 'hist' and cell(A) == 'x0', cell(A)); A.keys('1 − 1 0 n 1 1 − 2 0 n'); check('10-14 is set with a dash', f(A)['xs'][:2] == ['1–10', '11–20'], f(A)['xs'])
    btn(A, 'ccarry'); check('the next class offered goes in', f(A)['xs'][2] == '21–30' and cell(A) == 'x3', (f(A)['xs'], cell(A))); btn(A, 'ccarry'); check('a new column comes as he needs it', len(f(A)['xs']) == 5 and cell(A) == 'x4', f(A)['xs']); btn(A, 'ccarry'); A.keys('n'); check('an empty one ends the row', len(f(A)['xs']) == 5 and cell(A) == 'f0', (f(A)['xs'], cell(A)))
    A.keys('4 n 6 n 1 5 n 1 0 n 5 n'); check('the frequencies typed along', f(A)['f'] == FR and cell(A) is None, f(A)['f']); check('it says the total', 'Total 40' in A.line()['m'], A.line()); pic(A, 'h1'); check('five bars, their boundaries under them', seen(A, 'num')[-5:] == ['10.5', '20.5', '30.5', '40.5', '50.5'], seen(A, 'num'))
    more(A, 'cavg'); check('Averages, by the formulas', 'mean = 27, median ≈ 27.17, modal class 21–30' in A.line()['m'], A.line()); more(A, 'cmark'); check('the mode by the crossed lines', f(A).get('mark') and 'Mode ≈ 26.9' in A.line()['m'] and '26.9' in seen(A, 'work'), (A.line(), seen(A, 'work'))); pic(A, 'h2')
    A.tap(at(A, 'f2')); check('a touch lights a box', cell(A) == 'f2', cell(A)); A.keys('9'); check('typing puts the new number in place of the old', f(A)['f'][2] == '9', f(A)['f']); check('... one class is no longer the highest alone', f(A)['f'][3] == '10'); A.undo(); check('undo', f(A)['f'] == FR, f(A)['f'])
    A.tap(at(A, 'f2')); A.w(80); A.keys('− 3'); check('a frequency below 0 is refused in words', 'never less than 0' in A.line()['m'] or 'not' in A.line()['m'], A.line()); check('... and not kept', '−' not in ''.join(f(A)['f']), f(A)['f']); A.keys('⌫ ⌫ 1 5 n')
    A.tap(at(A, 'nx')); A.w(100); A.ev("[...'Marks'].forEach(c=>NB2.act('tx',c))"); A.keys('n'); check('the row is named', f(A)['xn'] == 'Marks' and cell(A) == 'x0', f(A)); A.keys('▲'); A.tap(at(A, 'x1')); btn(A, 'cmore'); btn(A, 'cnocol'); check('Remove column: the class and its frequency', f(A)['xs'][1] == '21–30' and f(A)['f'][1] in ('15', ''), f(A)); check('... the missing class is said', 'gap' in A.line()['m'] and A.line()['bad'], A.line()); A.undo()
    A.w(1000); b = f(A); A.pg.reload(); A.w(1500); A.ev("SHELL.openBook(DATA.books[0].id,0)"); A.w(1400); check('closed and opened again: it is the same', f(A) == b, f(A)); t = A.ev("NB2.texts().join('|')"); check('copied as words', 'Histogram. Marks: 1–10' in t, t[:200]); A.done('typing')

def kinds(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('pie')"); A.w(800); A.keys('n'); A.w(60)
    put(A, {'xs': ['Rice', 'Beans', 'Yam'], 'f': ['30', '45', '15']}); A.ev("SHAPER.back()"); A.w(100); check('a pie: three names beside it, no angles yet', seen(A, 'tag') == ['Rice', 'Beans', 'Yam'] and seen(A, 'work') == [], (seen(A, 'tag'), seen(A, 'work'))); more(A, 'crest'); check('Angles: worked out in the table and on the slices', seen(A, 'work') == ['Angle', '120°', '180°', '60°', '120°', '180°', '60°'], seen(A, 'work')); pic(A, 'h3')
    A.tap(at(A, 'w1')); check('a touch on a worked-out number says whose it is', 'app works this row out' in A.line()['m'], A.line()); more(A, 'cbar'); check('the same table as a bar chart', f(A)['type'] == 'bar' and seen(A, 'num')[-3:] == ['Rice', 'Beans', 'Yam'], seen(A, 'num')); more(A, 'chist'); check('... as a histogram: names are no classes, said in words', A.line()['bad'] and 'Rice' in A.line()['m'], A.line()); more(A, 'cmark'); check('... Mode there: refused in words', not f(A).get('mark') and A.line()['bad'], A.line()); A.undo(); A.undo()
    A.ev("SHAPER.back()"); put(A, {'xs': CL, 'f': FR, 'type': 'cum'}); more(A, 'crest'); check('running totals', seen(A, 'work')[:6] == ['Cum.freq.', '4', '10', '25', '35', '40'], seen(A, 'work')); more(A, 'cmark'); check('quartiles read off the curve', 'Q1 ≈ 20.5, Median ≈ 27.2, Q3 ≈ 34.9' in A.line()['m'] and [t for t in seen(A, 'tag') if t in ('Q1', 'Median', 'Q3')] == ['Q1', 'Median', 'Q3'], (A.line(), seen(A, 'tag'))); pic(A, 'h4')
    r = lambda: A.ev("(()=>{const l=[...document.querySelectorAll('#figline .fgbar button')].map(b=>[b.getBoundingClientRect(),b.querySelector('span')]);return l.filter(([r,s])=>{const g=document.createRange();g.selectNodeContents(s);const w=g.getBoundingClientRect();return w.left<r.left-.5||w.right>r.right+.5||r.left<0||r.right>innerWidth}).map(([r,s])=>s.textContent)})()")
    btn(A, 'cmore'); pic(A, 'h5'); check('the menu: every name inside its button', r() == [], r()); btn(A, 'cmore'); A.tap(at(A, 'x1')); btn(A, 'cmore'); pic(A, 'h6'); check('... a box’s too', r() == [], r()); btn(A, 'cmore'); A.ev("SHAPER.back()"); A.w(80)
    put(A, {'xs': ['0–5', '5–20', '20–30'], 'f': ['10', '15', '18'], 'type': 'hist'}); check('unequal classes: the height is the density', 'Frequencydensity' in seen(A, 'tag'), seen(A, 'tag')); more(A, 'clarge'); check('Larger', f(A)['size'] == 'l', f(A)['size']); more(A, 'clarge'); check('... no further', A.line()['bad'], A.line()); more(A, 'cgone'); check('Delete, and undo', f(A) is None); A.undo(); check('... it is back', bool(f(A))); A.done('the four charts')

def look(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('bar')"); A.w(700); bad = []
    R = "(()=>{const l=[...document.querySelectorAll('#page .fg .fl')].filter(e=>e.textContent.trim()).map(e=>[e.getBoundingClientRect(),e.textContent]),o=document.querySelector('#page .fg').getBoundingClientRect(),b=[];l.forEach(([r,t],i)=>{if(r.left<o.left-2||r.right>o.right+3||r.bottom>o.bottom+4)b.push('out '+t);for(let j=0;j<i;j++){const q=l[j][0];if(r.left<q.right-1.5&&q.left<r.right-1.5&&r.top<q.bottom-6&&q.top<r.bottom-6)b.push(l[j][1]+' on '+t)}});return b})()"
    SET = [('bar', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], ['4', '7', '2', '9', '12', '1', '0']), ('pie', ['Rice', 'Beans', 'Yam', 'Garri', 'Plantain', 'Bread'], ['60', '2', '1', '1', '1', '2']), ('pie', ['A', 'B'], ['1', '0']), ('hist', CL, FR), ('hist', ['0–5', '5–20', '20–30'], ['10', '15', '18']), ('cum', CL, FR), ('cum', ['100–149', '150–199', '200–249', '250–299', '300–349', '350–399', '400–449', '450–499'], ['1200', '900', '30', '5', '700', '80', '9', '2000'])]
    for i, (t, x, n) in enumerate(SET):
        for size in ('s', 'l'):
            for way in (None, 'strokes', 'picture', 'font') if size == 's' else (None,):
                A.ev("w=>{DATA.ink={...DATA.ink,on:w?1:0,...(w?{way:w}:{})};render()}", way); put(A, {'type': t, 'xs': x, 'f': n, 'size': size, 'xn': 'Marks', 'fn': 'Students', 'rest': True, 'mark': True}); b = A.ev(R); bad += [(t, len(x), size, way, b)] if b else []
        pic(A, f'k{i}')
    check('seven charts, two sizes, every way of writing: nothing on anything else, nothing off the paper', not bad, bad[:4]); A.ev("DATA.ink.on=0;DATA.pagelook='dark';S.kb=false;render()"); A.w(400); pic(A, 'k8'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(600); A.ev("document.querySelector('#stage').scrollTop=0"); A.w(100); A.tap(at(A, 'x1')); A.w(300); A.tap(at(A, 'x1')); A.w(300); pic(A, 'k9')
    A.w(200); check('on its side: every button of the menu can be touched', A.ev(T) == [], A.ev(T)); A.ev("SHAPER.back()"); A.w(100); A.ev("SHAPER.back()"); A.w(100); btn(A, 'cmore'); check('... the long menu too', A.ev(T) == [], A.ev(T)); pic(A, 'k10'); btn(A, 'cmore')
    r = A.ev("(()=>{const l=document.querySelector('#figline .fgl').getBoundingClientRect();return [l.left,l.right,l.bottom,innerWidth,innerHeight]})()"); check('on its side: the card is on the screen', r[0] >= 0 and r[1] <= r[3] + 1 and r[2] <= r[4] + 1, r)
    A.done('its looks')

def side(p):
    for kind in ('tri', 'graph', 'venn', 'nline', 'circle', 'bar'):
        B = App(p); B.write(); B.ev(f"NB2.addFigure('{kind}')"); B.w(600); B.ev("[...document.querySelectorAll('#figline button')].filter(b=>b.hasAttribute('aria-expanded')).pop().click()"); B.w(250); check(f'upright: the menu of {kind}, every name inside its button', B.ev(T) == [], B.ev(T)); pic(B, 'u_' + kind); B.pg.close()
    for kind in ('tri', 'graph', 'venn', 'nline'):
        B = App(p); B.pg.set_viewport_size({'width': 740, 'height': 360}); B.write(); B.ev(f"NB2.addFigure('{kind}')"); B.w(700); B.ev("SHAPER.back()"); B.w(150); m = B.ev("(()=>{const b=[...document.querySelectorAll('#figline button')].filter(b=>b.hasAttribute('aria-expanded')).pop();if(b)b.click();return !!b})()"); B.w(300); check(f'on its side: every button of the menu of {kind} can be touched', m and B.ev(T) == [], (m, B.ev(T))); pic(B, 'w_' + kind); B.pg.close()
    B = App(p); B.done('on its side')

if __name__ == '__main__':
    run = [g for g in (type, kinds, look, side) if len(sys.argv) < 2 or g.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for g in run: g(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
