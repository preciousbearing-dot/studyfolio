"""Number lines (0.16.0, spec tools.md DIA-05), with real touches on a phone-sized screen. The sums are checked in
tests/engine/numline.mjs and nlinefig.mjs.   Run after tools/build_www.sh: python3 tests/test_nline.py [touch type look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
def at(A, x, r=0): return A.ev("([x,r])=>{const e=document.querySelector('#page .fg'),b=e.getBoundingClientRect(),k=NB2.fig.scale();return import('/engine/nlinefig.js').then(F=>{const d=F.dims(e._f);return [b.left+d.to(x)*k,b.top+d.rowY(r)*k]})}", [x, r])
def f(A): return A.ev("(()=>{const e=document.querySelector('#page .fg');return e?e._n.fig:null})()")
def signs(A, r=0): return A.ev("(r=>import('/engine/nlinefig.js').then(F=>F.inSigns(document.querySelector('#page .fg')._n.fig,r)))(%d)" % r)
def btn(A, a): A.pg.click(f'#figline [data-fg={a}]'); A.w(170)
def chips(A, l): [A.pg.click(f'#figline [data-ns="{c}"]') for c in l]
def more(A, a): (None if A.ev('SHAPER.state.bar') else btn(A, 'nmore')); btn(A, a)
def text(A): return A.ev("document.querySelector('#figline').textContent")
def clear(A): A.ev("SHAPER.state.part=null;SHAPER.state.start=null;SHAPER.state.note=null;NB2.fig.draw()"); A.w(60)
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')

def touch(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('nline')"); A.w(900); check('a new number line, −5 to 5, nothing on it', f(A)['ax'] == [-5, 5, 1] and f(A)['rows'] == [[]], f(A))
    A.tap(at(A, -2)); check('touched at −2: which way?', A.line()['t'] == 'Start at −2' and f(A)['rows'] == [[]], A.line()); btn(A, 'nflip'); btn(A, 'nright'); check('filled, to the right: x ≥ −2', signs(A) == 'x ≥ −2', signs(A)); check('... it says −2 belongs', '−2 belongs' in A.line()['m'], A.line())
    q = at(A, -2); A.tap(q); check('touched again: open, x > −2', signs(A) == 'x > −2', signs(A)); A.undo(); check('... undo', signs(A) == 'x ≥ −2', signs(A)); clear(A)
    A.tap(at(A, -4)); btn(A, 'nonly'); check('only −4 as well', signs(A) == 'x = −4 or x ≥ −2', signs(A)); btn(A, 'ndel'); check('... taken off', signs(A) == 'x ≥ −2', signs(A)); more(A, 'nwipe'); check('Clear', f(A)['rows'] == [[]])
    A.tap(at(A, 3)); A.tap(at(A, -1)); check('from 3 back to −1: one piece', signs(A) == '−1 < x < 3', signs(A)); clear(A); A.tap(at(A, 3)); check('an end touched is lit', A.line()['t'] == 'End at 3', A.line())
    a, b = at(A, 3), at(A, 4.4); A.touch('Start', a); A.w(40)
    for i in range(1, 11): A.touch('Move', (a[0] + (b[0] - a[0]) * i / 10, a[1])); A.w(17)
    check('dragged: a ring shows it larger', A.ev("!!document.querySelector('#figring')")); A.touch('End'); A.w(200); check('... it rests on a mark', signs(A) == '−1 < x < 4', signs(A)); A.undo(); check('... one undo step', signs(A) == '−1 < x < 3', signs(A))
    clear(A); A.tap(at(A, 3)); a, b = at(A, 3), at(A, -4); A.touch('Start', a); A.w(40)
    for i in range(1, 11): A.touch('Move', (a[0] + (b[0] - a[0]) * i / 10, a[1])); A.w(17)
    A.touch('End'); A.w(200); check('pulled past the other end: it stops before it', signs(A) == '−1 < x < 0', signs(A)); A.keys('▶'); check('an arrow moves the lit end a step', signs(A) == '−1 < x < 1', signs(A)); [A.keys('▶') for _ in range(5)]; check('... not off the end of the line, and it says so', signs(A) == '−1 < x < 5' and 'end of the line' in A.line()['m'], A.line())
    A.keys('7'); check('a number typed on an end is not written', signs(A) == '−1 < x < 5' and A.line()['bad'], A.line()); A.keys('n'); A.tap(at(A, -3)); A.keys('⌫'); check('a start rubbed out: nothing changed', signs(A) == '−1 < x < 5' and A.line()['t'] == 'Number line', A.line())
    A.ev("S.kb=false;render()"); A.w(300); A.tap(at(A, -3)); A.w(300); check('the keys closed: a first touch opens it, nothing more', signs(A) == '−1 < x < 5' and A.ev('S.kb') and A.line()['t'] == 'Number line', A.line())
    t = A.ev("NB2.texts().join('|')"); check('copied as words', '−1 < x < 5' in t and 'Number line from −5 to 5' in t, t); A.w(1000); A.pg.reload(); A.w(1500); A.ev("SHELL.openBook(DATA.books[0].id,0)"); A.w(1400); check('closed and opened again: it is the same', f(A) and signs(A) == '−1 < x < 5'); A.done('a number line')

def type(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('nline')"); A.w(800); btn(A, 'ntype'); A.keys('− 2'); chips(A, ['<', 'x', '≤']); A.keys('4'); pic(A, 'l1'); btn(A, 'ndraw'); check('−2<x≤4 typed and drawn', signs(A) == '−2 < x ≤ 4', signs(A))
    btn(A, 'ntype'); chips(A, ['x', '<']); A.keys('n'); check('x< is not finished, and it says so', 'not finished' in text(A), text(A)); A.keys('1'); chips(A, [' or ', 'x', '≥']); A.keys('1 0 0 n'); check('x<1 or x≥100: the line grows to hold it, and it says so', signs(A) == 'x < 1 or x ≥ 100' and f(A)['ax'][1] > 100 and 'was changed' in A.line()['m'], (f(A)['ax'], A.line())); pic(A, 'l2')
    A.undo(); check('undo: the line as it was too', signs(A) == '−2 < x ≤ 4' and f(A)['ax'] == [-5, 5, 1], f(A)['ax'])
    btn(A, 'ntype'); chips(A, ['x', '<', 'x']); A.keys('n'); check('x<x is refused in words', 'not a number' in text(A), text(A)); [A.keys('⌫') for _ in range(3)]; A.keys('5'); chips(A, ['<', 'x', '<']); A.keys('2 n'); check('5<x<2: no number is that', 'No number is above 5 and below 2' in text(A), text(A)); [A.keys('⌫') for _ in range(5)]; chips(A, ['x', '>', ' or ']); A.keys('⌫'); check('or is rubbed out whole', A.ev('SHAPER.state.text.t') == 'x>', A.ev('SHAPER.state.text.t')); A.ev('SHAPER.back()'); A.w(100)
    more(A, 'nread'); check('Read it', A.line()['m'] == '−2 < x ≤ 4', A.line()); more(A, 'nints'); check('Integers', A.line()['m'] == 'Integers: −1, 0, 1, 2, 3, 4', A.line())
    more(A, 'nadd'); btn(A, 'ntype'); chips(A, ['x', '≥']); A.keys('1 n'); check('a second line above the first', signs(A, 1) == 'x ≥ 1' and f(A)['lines'] == 4, f(A)); more(A, 'nints'); check('... its integers have no end', 'without end' in A.line()['m'], A.line()); more(A, 'nboth'); check('On every line: 1 ≤ x ≤ 4', '1 ≤ x ≤ 4' in A.line()['m'], A.line()); more(A, 'neither'); check('On any line: x > −2', 'x > −2' in A.line()['m'], A.line())
    btn(A, 'nmore'); pic(A, 'l3'); r = A.ev("(()=>{const l=[...document.querySelectorAll('#figline .fgbar button')].map(b=>[b.getBoundingClientRect(),b.querySelector('span')]);return l.filter(([r,s])=>{const g=document.createRange();g.selectNodeContents(s);const w=g.getBoundingClientRect();return w.left<r.left-.5||w.right>r.right+.5||r.left<0||r.right>innerWidth}).map(([r,s])=>s.textContent)})()"); check('the menu: every name inside its button', r == [], r); btn(A, 'nmore')
    A.tap(at(A, 1, 1)); check('an end of the line above can be touched', A.line()['t'] == 'End at 1', A.line()); clear(A); more(A, 'naxis'); A.keys('0 n 1 0 n 0 n'); check('steps of 0: refused in words', 'more than 0' in text(A), text(A)); A.keys('2 n'); check('... from 0 would cut −2 off: refused', '−2 would be off the line' in text(A), text(A)); A.pg.click('#figline [data-ax="0"]'); A.keys('− 1 0'); pic(A, 'l4'); btn(A, 'naxdone'); check('his own line: −10 to 10 in twos', f(A)['ax'] == [-10, 10, 2], f(A)['ax'])
    more(A, 'nwipe'); check('Remove line takes the one in hand', len(f(A)['rows']) == 1, f(A)['rows']); A.ev("DESK.act('calc')"); A.w(900); b = f(A); A.tap(at(A, 6)); A.w(200); check('the calculator open: a touch does no harm', f(A) == b); A.ev("CALC.close(true)"); A.w(200)
    if not A.ev("!!document.querySelector('#figline')"): A.tap(at(A, 6)); A.w(300)
    clear(A); more(A, 'ngone'); check('Delete, and undo', f(A) is None); A.undo(); check('... it is back', bool(f(A))); A.done('typing')

def look(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('nline')"); A.w(600); bad = []
    R = "(()=>{const l=[...document.querySelectorAll('#page .fg .fl')].filter(e=>e.textContent.trim()).map(e=>e.getBoundingClientRect()),o=document.querySelector('#page .fg').getBoundingClientRect(),b=[];l.forEach((r,i)=>{if(r.left<o.left-2||r.right>o.right+2||r.bottom>o.bottom+4)b.push('out '+i);for(let j=0;j<i;j++)if(r.left<l[j].right-1&&l[j].left<r.right-1&&r.top<l[j].bottom-6&&l[j].top<r.bottom-6)b.push(j+' on '+i)});return b})()"
    for t in ('−2<x≤4', 'x≥1000 or x<−2000', '0.25≤x<0.75', '1995<x<2003', 'x>100000'):
        for size in 'sml':
            for way in (None, 'strokes', 'picture', 'font') if size == 's' else (None,):
                A.ev("([t,z,w])=>{DATA.ink={...DATA.ink,on:w?1:0,...(w?{way:w}:{})};render();return Promise.all([import('/engine/nlinefig.js'),import('/engine/figure.js')]).then(([F,G])=>{const s=SHAPER.state,r=F.read(t);NB2.fig.put(s.block,s.node,G.clean({...F.setRow(F.make({size:z}),0,r.set,r.x)}))})}", [t, size, way]); A.w(130); b = A.ev(R); bad += [(t, size, way, b)] if b else []
    check('five lines, three sizes, every way of writing: no number on another, none off the paper', not bad, bad[:3]); A.ev("DATA.ink.on=0;DATA.pagelook='dark';S.kb=false;render()"); A.w(500); pic(A, 'l5'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(600); A.ev("document.querySelector('#stage').scrollTop=0"); A.w(100); A.tap(at(A, 0)); A.w(400); btn(A, 'ntype'); pic(A, 'l6')
    r = A.ev("(()=>{const l=document.querySelector('#figline .fgl').getBoundingClientRect();return [l.left,l.right,l.bottom,innerWidth,innerHeight]})()"); check('on its side: the card is on the screen', r[0] >= 0 and r[1] <= r[3] + 1 and r[2] <= r[4] + 1, r); A.done('its looks')

if __name__ == '__main__':
    run = [g for g in (touch, type, look) if len(sys.argv) < 2 or g.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for g in run: g(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
