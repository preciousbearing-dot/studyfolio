"""Starter diagrams (0.17.0, spec tools.md DIA-07), with real touches on a phone-sized screen. The figures and the search are checked in
tests/engine/starters.mjs.   Run after tools/build_www.sh: python3 tests/test_starters.py [use all look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
def open_(A): A.ev("DESK.act('shapes')"); A.w(350); A.pg.click('.dkwords[data-arg=starters]'); A.w(500)
def rows(A): return A.ev("[...document.querySelectorAll('#stl button span')].map(e=>e.textContent)")
def fig(A): return A.ev("(()=>{const e=document.querySelector('#page .fg');return e?e._n.fig:null})()")

def use(p):
    A = App(p); A.write(); open_(A); n = A.ev("import('/engine/starters.js').then(T=>T.STARTERS.length)"); check('Starter diagrams lists them all, by topic', len(rows(A)) == n and A.ev("document.querySelectorAll('.strow>b').length") >= 9, len(rows(A))); check('the keyboard of the phone does not jump up by itself', A.ev("document.activeElement.id") != 'stq'); pic(A, 's1')
    A.pg.click('.sttop [data-arg="topic Bearings"]'); A.w(150); check('a topic shows only its own', len(rows(A)) == 3, rows(A)); A.pg.click('.sttop [data-arg="topic Bearings"]'); A.w(150); check('... touched again, all', len(rows(A)) == n)
    A.pg.click('#stq'); A.pg.keyboard.type('two tangnts'); A.w(150); check('searched, with a letter missing', rows(A)[0] == 'Two tangents from a point', rows(A)); A.pg.fill('#stq', 'parallelogram'); A.w(150); check('the plain shapes are found too', 'Parallelogram' in rows(A) and 'Parallelogram with its diagonals' in rows(A), rows(A)); A.pg.fill('#stq', 'zebra'); A.w(150); check('nothing found: it says what to do', rows(A) == [] and 'Try one word' in A.ev("document.querySelector('#stl').textContent")); pic(A, 's2')
    A.pg.fill('#stq', '<img src=x onerror=alert(1)>'); A.w(150); check('signs typed do no harm', A.ev("document.querySelectorAll('#stl img').length") == 0); A.pg.fill('#stq', 'mid-point'); A.w(150); A.pg.keyboard.press('Enter'); A.w(100); check('Search puts the keyboard away and keeps what was found', A.ev("document.activeElement.id") != 'stq' and rows(A)[0] == 'Mid-point theorem', rows(A)); pic(A, 's3')
    A.pg.click('#stl button'); A.w(900); f = fig(A); check('it is on the page, blank, open for his values', f and f['kind'] == 'tri' and f['val'] == {} and len(f['more']) == 3 and A.ev('!!SHAPER.state') and not A.ev("!!document.querySelector('.sheet')"), f); A.keys('6'); A.w(100); check('... and he types at once', len(fig(A)['val']) == 1, fig(A)['val']); pic(A, 's4'); A.undo(); A.undo(); check('undo takes it off', fig(A) is None, fig(A)); A.done('using a starter')

def all(p):
    """every one of them, put on the page by its own row: drawn, whole, no errors"""
    bad = []; A = App(p); A.write(); ids = A.ev("import('/engine/starters.js').then(T=>T.STARTERS.map(s=>s.id))")
    for i, s in enumerate(ids):
        open_(A) if i == 0 else A.ev("DESK.act('shapes');DESK.act('starters')"); A.w(60 if i else 0); A.ev(f"DESK.act('start {s}')"); A.w(170); r = A.ev("(()=>{const e=document.querySelector('#page .fg');if(!e||!e._n)return 'none';const b=e.getBoundingClientRect(),p=document.querySelector('#page').getBoundingClientRect();return [e.querySelectorAll('svg path,svg circle').length,b.left>=p.left-1&&b.right<=p.right+1,!!(SHAPER.state)]})()"); g = A.ev("NB2.fig.here()&&JSON.stringify(NB2.fig.here().fig)"); w = A.ev(f"Promise.all([import('/engine/starters.js')]).then(([T])=>JSON.stringify(T.build('{s}',NB2.starterSet())))")
        if r == 'none' or not (r[0] > 0 and r[1] and r[2]) or g != w: bad.append((s, r, (g or '')[:80]))
        A.ev("NB2.fig.drop(SHAPER.state?SHAPER.state.block:NB2.fig.here().block)"); A.w(40)
    check(f'all {len(ids)} starters, one after another: drawn, on the paper, as they were made', not bad, bad[:4]); A.done('every starter')

def look(p):
    A = App(p); A.write(); A.ev("DATA.mode='dark';render()"); open_(A); pic(A, 's5'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(500); pic(A, 's6'); r = A.ev("(()=>{const l=document.querySelector('.sheet').getBoundingClientRect(),i=document.querySelector('#stq').getBoundingClientRect();return [l.top>=0,l.bottom<=innerHeight+1,i.top>=l.top,document.querySelector('.sheet').scrollWidth<=document.querySelector('.sheet').clientWidth+1]})()"); check('on its side: the sheet is on the screen, nothing wider than it', r == [True] * 4, r)
    h = A.ev("[...document.querySelectorAll('.strow button,.sttop button')].filter(b=>b.offsetHeight<36).length"); check('every row is big enough to touch', h == 0, h); A.done('its looks')

if __name__ == '__main__':
    run = [g for g in (use, all, look) if len(sys.argv) < 2 or g.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for g in run: g(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
