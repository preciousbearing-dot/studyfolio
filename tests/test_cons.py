"""Constructions step by step on a shape (spec tools.md SET-03, SET-04), with real touches on a phone-sized screen. The geometry is
checked in tests/engine/construct.mjs.   Run after tools/build_www.sh: python3 tests/test_cons.py [steps make]"""
import math, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

TRI = 'triangle ABC, AB = 5 cm, B = 60, BC = 7 cm'
def card(A): return A.ev("(()=>{const q=s=>(document.querySelector(s)||{}).textContent||'';return {t:q('.fgcn b'),on:q('.fgcn span'),n:q('.fgcn i'),say:q('.fgcs'),next:q('[data-fg=cnext]')}})()")
def cons(A): return A.ev("(()=>{const f=[...document.querySelectorAll('#page .fg')].at(-1);return {drawn:f._g.cons.length,fade:f.querySelectorAll('.f-out').length,paths:f.querySelectorAll('.f-con,.f-cl').length,kept:f._f.cons||[],k:f._g.k,c:f._g.cons,pts:f._g.pts}})()")
def fresh(A):
    A.page([TRI], kb=True); A.w(250); A.tap(A.at('p0')); A.ev("SHAPER.key('up')"); A.w(60)
def choose(A, part, c, then=None):
    A.tap(A.at(part)); A.ev("SHAPER.state.bar=true;NB2.fig.draw()"); A.w(80); A.pg.tap('[data-fg=cons]'); A.w(100); A.pg.tap(f'[data-fg="make {c}"]'); A.w(120)
    if then: A.tap(A.at(then)); A.w(120)
def step(A, a='cnext'): A.pg.tap(f'[data-fg={a}]'); A.w(120)

def steps(p):
    A = App(p); fresh(A); A.tap(A.at('s1')); A.ev("SHAPER.state.bar=true;NB2.fig.draw()"); A.w(80); A.pg.tap('[data-fg=cons]'); A.w(120)
    o = A.ev("[...document.querySelectorAll('.fgbar.pick button')].map(e=>{const r=e.getBoundingClientRect(),s=e.querySelector('span').getBoundingClientRect();return [r.left,r.right,s.right,r.top,r.height]})")
    check('SET-03 Construct on a side: a list, each name in full', len(o) == 5 and all(x[0] >= 0 and x[2] <= x[1] and x[3] >= 0 and x[4] >= 44 for x in o), o)
    A.pg.tap('[data-fg="make bisect"]'); A.w(150); c, n = card(A), cons(A)
    check('... one plain sentence, the first arcs only', c['t'] == 'Bisect a line' and c['on'] == 'BC' and c['n'] == '1 of 3' and c['say'].startswith('Compasses on B') and n['drawn'] == 2, (c, n['drawn'])); k = n['k']
    step(A); c, n = card(A), cons(A); check('... Next step: the arcs from C', c['n'] == '2 of 3' and n['drawn'] == 4, (c, n['drawn'])); step(A, 'cback'); check('... Back one step', card(A)['n'] == '1 of 3' and cons(A)['drawn'] == 2); step(A); step(A); c, n = card(A), cons(A)
    check('... the last joins them, and the shape kept its size all the way', c['next'] == 'Done' and '90°' in c['say'] and n['drawn'] == 5 and abs(n['k'] - k) < 0.01, (c, n['k'], k))
    l = n['c'][-1]; b, d = n['pts']['p1'], n['pts']['p2']; check('... drawn through the middle of BC and square to it', abs((l['a'][0] + l['b'][0]) / 2 - (b[0] + d[0]) / 2) < 0.1 and abs(l['a'][0] - l['b'][0]) < 0.1, l)
    w = A.ev("['.f-ln','.f-con'].map(s=>parseFloat(getComputedStyle(document.querySelector('#page .fg '+s)).strokeWidth))"); check('SET-04 arcs are thinner than the lines', w[1] < w[0] * 0.7, w)
    step(A, 'cfade'); n = cons(A); check('... they can be faded; the answer stays dark', n['kept'][0].get('fade') is True and 4 <= n['fade'] < n['paths'] + 4 and not A.ev("document.querySelector('#page .fg .f-cl').classList.contains('f-out')"), n['fade']); step(A, 'cfade')
    step(A); check('... Done: the card goes, the arcs stay', A.ev("!document.querySelector('.fgcn')") and cons(A)['drawn'] == 5); A.ev("NB2.act('ch','.')") if False else None
    A.undo(); A.undo(); A.redo(); A.redo(); check('... Undo and Redo go through the steps', cons(A)['kept'][0]['at'] == 3, cons(A)['kept'])
    A.ev("SHAPER.key('up')"); A.tap(A.at('s0')); A.keys('6 n'); n = cons(A); check('... they follow the shape when a side changes', n['drawn'] == 5 and A.fig()['val']['s0']['t'] == '6', n['drawn'])
    A.ev("(()=>{const s=SHAPER.state;s.part=null;s.bar=true;NB2.fig.draw()})()"); A.w(80); A.pg.tap('[data-fg=conlast]'); A.w(100); check('... Steps opens them again', card(A)['n'] == '3 of 3', card(A)); step(A, 'cdel'); check('... and they can be deleted', not cons(A)['kept'] and cons(A)['drawn'] == 0); A.done('steps')

def make(p):
    A = App(p); fresh(A); choose(A, 'p1', 'a90', 's2'); check('a point and a line that does not start there: said, and nothing made', 'does not start at B' in A.line()['m'] and not cons(A)['kept'], A.line()); A.tap(A.at('s1')); A.w(120); c = card(A); check('90° at B on BC', c['t'] == '90° angle' and c['on'] == 'at B', c)
    step(A); step(A); n = cons(A); l = n['c'][-1]; check('... stands square on BC, on the side of the shape', abs(l['a'][0] - l['b'][0]) < 0.1 and l['b'][1] < l['a'][1], l); step(A, 'cside'); l = cons(A)['c'][-1]; check('... or on the other side', l['b'][1] > l['a'][1], l)
    fresh(A); choose(A, 'p0', 'drop', 's1'); c = card(A); check('perpendicular from A to BC', c['on'] == 'A to BC' and 'Compasses on A' in c['say'], c)
    fresh(A); choose(A, 's1', 'para', 'p0'); check('parallel, from the line to the point', card(A)['on'] == 'A to BC', card(A))
    fresh(A); choose(A, 'a1', 'half'); check('bisect an angle', card(A)['on'] == 'ABC' and cons(A)['drawn'] == 1, card(A))
    fresh(A); choose(A, 'p1', 'round'); c = card(A); check('a locus asks for its distance', 'distance first' in c['say'] and A.ev("document.querySelector('[data-fg=cnext]').disabled"), c); A.keys('2'); n = cons(A)
    check('... 2 cm round B, to scale', len(n['c']) == 1 and abs(n['c'][0]['r'] / n['k'] - 2) < 1e-6 and '2 cm' in card(A)['say'], (card(A), n['c'])); A.pg.tap('[data-fg=cunit]'); A.w(100); check('... its unit can change', cons(A)['kept'][0]['v']['u'] != 'cm', cons(A)['kept'])
    before = cons(A)['kept']; A.ev("closeBook()"); A.w(1500); A.pg.reload(); A.w(1500); got = A.ev("""new Promise(ok=>{const q=indexedDB.open('studyfolio2');q.onsuccess=()=>{const g=q.result.transaction('pages').objectStore('pages').getAll();g.onsuccess=()=>ok(JSON.stringify(g.result))}})"""); check('... kept after a restart', '"cons":[{' in got and '"c":"round"' in got, before); A.done('make')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k in sys.argv[1:] or ['steps', 'make']: {'steps': steps, 'make': make}[k](p)
    print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED: ' + '; '.join(fails)); sys.exit(1 if fails else 0)
