"""Words offered while he writes on the ABC tab (0.41.0): they stand in the row of the tabs, no key moves, a touch finishes the word as one step for Undo.
Run after tools/build_www.sh: python3 tests/test_words.py [use look]"""
import sys
from playwright.sync_api import sync_playwright
from test_lesson import Le
from test_shapes import check, fails, until

TEXT = "(()=>{const d=NB2.calc.doc();return d.order.map(i=>d.blocks[i].row.map(n=>n.type==='space'?' ':n.v||'?').join('')).join('|')})()"
def begin(p, **k):
    A = Le(p, **k); A.ev("S.kb=true;S.tab='ABC';render()"); A.w(300); A.pg.mouse.click(150, 260); A.w(300); A.ev("S.kb||(S.kb=true,render())"); A.w(200); return A
def typ(A, t):
    for c in t: A.pg.locator(f'#kb .k[data-k="{c}"]' if c != ' ' else '#kb .k[data-k="space"]').first.click()
    A.w(120)
words = lambda A: A.pg.locator('#tabs .wsw').all_inner_texts()

def use(p):
    A = begin(p); ev = A.ev; pg = A.pg; P = "[...document.querySelectorAll('#kb .k,#page')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join()}).join(';')"; tabs = "document.querySelector('#tabs').getBoundingClientRect().height"
    was = [ev(P), ev(tabs)]; typ(A, 'hy'); until(pg, "document.querySelectorAll('#tabs .wsw').length"); check('two letters bring words', 'hypotenuse' in words(A) and len(words(A)) <= 3, words(A)); check('no key and no page moves', [ev(P), ev(tabs)] == was); A.pic('wo1'); cut = ev("[...document.querySelectorAll('#tabs .wsw')].filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.textContent)"); check('no word is cut short', not cut, cut)
    pg.click('#tabs .wsw >> text=hypotenuse'); A.w(200); check('a touch finishes the word, with a space', ev(TEXT) == 'hypotenuse ', ev(TEXT)); check('and the tabs are back', words(A) == [] and pg.locator('#tabs .tscroll').is_visible()); typ(A, '.'); check('a stop takes the place of the space', ev(TEXT) == 'hypotenuse.', ev(TEXT))
    typ(A, ' therefroe'); check('a slip is seen', 'therefore' in words(A), words(A)); pg.click('#tabs .wsw >> text=therefore'); A.w(200); check('and mended by a touch', ev(TEXT).endswith('therefore ') and 'froe' not in ev(TEXT), ev(TEXT))
    b = ev(TEXT); pg.locator('.work .tools [data-do=undo]').first.click(); A.w(200); check('Undo takes the whole word back in one step', ev(TEXT).endswith('therefroe'), [b, ev(TEXT)])
    typ(A, ' tri'); pg.click('#tabs .wsb'); A.w(100); check('the arrow brings the tabs back', words(A) == [] and pg.locator('#tabs [data-tab=Basic]').is_visible()); typ(A, 'a'); check('and they stay for this word', words(A) == []); typ(A, ' tri'); check('the next word is offered again', len(words(A)) > 0)
    pg.click('#tabs .wsb'); pg.click('#tabs [data-tab=Basic]'); A.w(200); check('no words on the other tabs', words(A) == []); ev("DATA.words=0;S.tab='ABC';keys()"); typ(A, ' equ'); check('switched off, there are none', words(A) == []); ev("DATA.words=1"); A.done('use')
def look(p):
    A = begin(p, w=320, h=640); typ(A, 'th'); until(A.pg, "document.querySelectorAll('#tabs .wsw').length"); A.pic('wo2'); wide = A.ev("[...document.querySelectorAll('#tabs .wsw')].map(e=>e.scrollWidth-e.clientWidth)"); check('they fit on a small phone', max(wide) <= 0, wide)
    A.ev("DATA.look={nb:'old'};render()"); A.w(200); typ(A, 'e'); A.pic('wo3'); check('in the notebook as it was too', len(words(A)) > 0); A.ev("DATA.look={nb:'new'};DATA.mode='dark';render()"); A.w(200); typ(A, 'r'); A.pic('wo4')
    slow = A.ev("(()=>{const t=performance.now();for(const c of 'solve the equation by factors and check')NB2.act('tx',c);return (performance.now()-t)/39})()"); print('     a letter takes', round(slow, 1), 'ms'); A.done('look')

if __name__ == '__main__':
    P = dict(use=use, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
