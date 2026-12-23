"""Bearings and distances, and an eye above the ground (0.11.0, spec tools.md DIA-01, DIA-02), with real touches on a phone-sized
screen. The sums are checked in tests/engine/bearing.mjs.   Run after tools/build_www.sh: python3 tests/test_bear.py [bear eye more]"""
import math, sys
from playwright.sync_api import sync_playwright
import test_shapes
from test_shapes import App, check, fails

def label(A, q): return A.ev("q=>{const l=[...document.querySelectorAll('#page .fg')].at(-1)._g.labels.find(l=>l.id===q);return l?l.text||'nodes':null}", q)
def shown(A, q): return A.ev("q=>{const e=[...document.querySelectorAll('#page .fg .fl')].filter(e=>e.dataset.l===q).at(-1);return e?e.textContent.replace(/\\s+/g,' ').trim():null}", q)
def geo(A): return A.ev("(()=>{const g=[...document.querySelectorAll('#page .fg')].at(-1)._g;return {pts:g.pts,north:g.lines.filter(l=>l.north).length}})()")
def rest(A): A.ev("(()=>{const s=SHAPER.state;s.part=null;s.draft=null;s.bar=false;NB2.fig.draw()})()"); A.w(80)
def quad(A): return A.ev("(document.querySelector('[data-fg=quad]')||{}).textContent")

def bear(p):
    A = App(p); A.write(); A.geometry(); val = lambda k: (A.fig()['val'].get(k) or {}).get('t')
    k = A.pg.locator('#kb [data-k="∠"]').bounding_box(); A.touch('Start', (k['x'] + 20, k['y'] + 20)); A.w(650); A.touch('End'); A.w(200); A.pg.tap('[aria-label="Bearings and distances"]'); A.w(500)
    check('DIA-01 hold ∠, Bearings: one leg, its bearing lit', A.part() == 'a0' and A.line()['t'] == 'Bearing of B from A' and A.fig()['u'] == 'km', (A.part(), A.line()))
    A.keys('6'); a = label(A, 'a0'); A.keys('0'); check('... 60 is read 060°', (a, label(A, 'a0')) == ('006°', '060°'), (a, label(A, 'a0')))
    A.keys('0'); check('... no bearing past 360°', '360°' in A.line()['m'] and A.line()['bad'] and val('a0') == '60', A.line())
    A.keys('n 1 2 n'); check('... then its distance; the leg is complete', A.part() is None and A.line()['t'] == 'Bearings AB' and val('s0') == '12', (A.part(), A.line()))
    A.bar('leg'); check('... one more leg, its bearing lit', A.part() == 'a1' and A.fig()['n'] == 3, A.part()); A.keys('1 5 0 n 5 n'); A.bar('rest')
    check('... Show the rest: 13 km, and back on 262.62°', (label(A, 'a2'), shown(A, 's2')) == ('≈ 262.62°', '13 km'), (label(A, 'a2'), shown(A, 's2')))
    g = geo(A); a, b = g['pts']['p0'], g['pts']['p1']; check('... north at every point, and the leg drawn 60° from it', g['north'] == 3 and abs(math.degrees(math.atan2(b[0] - a[0], a[1] - b[1])) - 60) < 0.3, g)
    A.bar('more'); o = A.ev("[...document.querySelectorAll('.fgbar button')].map(e=>{const r=e.getBoundingClientRect(),s=e.querySelector('span').getBoundingClientRect();return [r.left,r.right,s.width,r.width,Math.round(r.top)]})")
    check('... the marks of a path fit in two rows, no word on another', len(o) == 9 and all(x[0] >= 0 and x[1] <= 360 and x[2] <= x[3] for x in o) and len({x[4] for x in o}) == 2, o)
    cross = lambda: A.ev("(()=>{const g=[...document.querySelectorAll('#page .fg')].at(-1)._g,o={};for(const l of g.labels)if(/^[nESW]\\d$/.test(l.id)){const p=g.pts['p'+l.id[1]];o[l.id]=[l.text,Math.sign(Math.round((l.x-p[0])/12)),Math.sign(Math.round((l.y-p[1])/12))]}return {o,poles:g.lines.filter(l=>l.pole).length,svg:document.querySelectorAll('#page .fg .f-pole').length}})()")
    c = cross(); way = {'n': ['N', 0, -1], 'E': ['E', 1, 0], 'S': ['S', 0, 1], 'W': ['W', -1, 0]}; check('DIA-08 north, east, south and west at every point, each letter at its own pole', c['poles'] == 9 and c['svg'] == 9 and all(v == way[k[0]] for k, v in c['o'].items()) and {'n0', 'E0', 'S0', 'W0', 'n1', 'n2'} <= set(c['o']), c)
    A.bar('poles'); c = cross(); check('... only north, when he wants', c['poles'] == 0 and {k[0] for k in c['o']} == {'n'} and not A.fig().get('pole') and A.ev('NB2.fig.set().pole') is False, c); A.bar('poles'); check('... and back', cross()['poles'] == 9 and A.fig()['pole'] is True)
    A.bar('style'); t = [label(A, q) for q in ('a0', 'a1', 'a2')]; check('N 60° E: the same path, written from north and south', t == ['N 60° E', 'S 30° E', '≈ S 82.62° W'] and val('a1') == '150', t); A.bar('more')
    A.tap(A.at('a1')); check('... a bearing tapped has its quarter beside it', A.part() == 'a1' and quad(A) == 'S E', (A.part(), quad(A))); A.bar('quad'); check('... which turns', label(A, 'a1') == 'S 30° W', label(A, 'a1'))
    A.keys('9 1'); check('... no more than 90° from south', A.line()['bad'] and '90°' in A.line()['m'] and label(A, 'a1') == 'S 9° W', (A.line(), label(A, 'a1'))); A.keys('⌫')
    A.pg.tap('#kb >> text=ABC'); A.w(150)
    for c in ['N', '4', '0', 'W']: A.ev("c=>NB2.act('ch',c)", c)
    A.w(100); check('... or typed as it is read: N 40 W', label(A, 'a1') == 'N 40° W' and A.fig()['val']['a1'] == {'t': '40', 'q': 'NW'}, A.fig()['val'])
    A.undo(); A.undo(); A.redo(); check('... Undo and Redo keep a whole path', A.fig()['n'] == 3 and A.fig().get('brg') == 'c', A.fig()); A.geometry()
    A.clear(); A.add('bear'); check('... the next one is written the same way', A.fig().get('brg') == 'c' and quad(A) == 'N E', (A.fig(), quad(A)))
    A.keys('6 0'); A.bar('more'); A.bar('style'); check('... and back to three figures', 'brg' not in A.fig() and label(A, 'a0') == '060°', (A.fig(), label(A, 'a0'))); A.done('bearings')

def more(p):
    A = App(p); A.write(); A.geometry(); A.add('bear'); A.keys('0 6 0 n 5 n'); A.bar('leg'); A.keys('n 1 2'); rest(A); A.tap(A.at('p1')); A.ev("SHAPER.state.part=null"); A.ev("(()=>{const h=NB2.fig.here(),F=0;return h})()")
    A.ev("import('/engine/figure.js').then(F=>{const h=NB2.fig.here();NB2.fig.put(h.block,h.node,F.setVal(h.fig,'i1','90'))})"); A.w(150); rest(A)
    check('two paths fit: it says so', 'Two paths' in A.line()['m'], A.line()); a = A.at('p2'); A.bar('other'); b = A.at('p2'); check('... and shows the other', math.dist(a, b) > 20, (a, b)); A.bar('other'); check('... and the first again', math.dist(a, A.at('p2')) < 1, (a, A.at('p2')))
    A.bar('more'); A.bar('less'); check('Remove leg: the last one goes with its values', A.fig()['n'] == 2 and set(A.fig()['val']) == {'s0', 'a0'}, A.fig()['val'])
    A.clear(); A.add('bear'); A.keys('0 9 0 n 1 0 n'); A.bar('leg'); a = A.at('p2'); A.drag(a, (-30, -40)); f = A.fig(); b = A.at('p2')
    check('a point not fixed yet follows the finger; what is given stays', bool(f.get('g')) and f['val'] == {'s0': {'t': '10', 'u': 'km'}, 'a0': {'t': '090'}} and math.dist(a, b) > 15, (f, a, b))
    A.ev("NB2.fig.here()&&0"); A.tap(A.at('s0')); A.bar('more'); A.bar('brg'); check('a distance has a bearing from its other end too', A.part() == 'x1' and A.line()['t'] == 'Bearing of A from B', (A.part(), A.line()))
    rest(A); A.keys('⌫'); A.clear(); A.w(100)
    # described, and taken by the calculator
    left = A.page(['bearings PQR, PQ = 12 km, Q from P = 060, QR = 5 km, R from Q = 150'], rest=True); check('a path in words is a path on the page', left == [] and shown(A, 's2') == '13 km', (left, shown(A, 's2')))
    A.ev("CALC_OPEN=1; void 0"); A.done('two ways, less, drag')
    A = App(p); A.page(['bearings ABCDEF, AB = 5 km, B from A = 010, BC = 6 km, C from B = 080, CD = 4 km, D from C = 160, DE = 7 km, E from D = 230, EF = 3 km, F from E = 300'], rest=True, lines=12); A.w(200)
    t = A.ev("(()=>{const t=performance.now();NB2.state.pg=-1;render();return performance.now()-t})()"); g = geo(A); check('six points: all there, drawn in under 200 ms', g['north'] == 6 and t < 200, (g['north'], round(t))); A.done('six points')

def eye(p):
    A = App(p); A.write(); A.geometry(); A.add('elev'); A.keys('2 0 n 3 5'); rest(A); A.bar('more'); A.bar('eye')
    check('DIA-02 Eye height: an eye above the ground, its height lit', A.fig().get('eye') is True and A.part() == 's3' and A.line()['t'] == 'Eye height', (A.fig(), A.line())); A.keys('1 . 7'); g = geo(A)['pts']
    check('... the feet are under the eye, the foot of the wall level with them', g['p3'][1] - g['p0'][1] > 20 and abs(g['p3'][1] - g['p4'][1]) < 0.01 and abs(g['p3'][0] - g['p0'][0]) < 0.01, g)
    rest(A); A.bar('rest'); check('... Show the rest: 20 tan 35° + 1.7 in all', shown(A, 's4') == '≈ 15.7 cm' and shown(A, 's1') == '≈ 14 cm', (shown(A, 's4'), shown(A, 's1')))
    check('... no label on another', A.ev("(()=>{const l=[...document.querySelectorAll('#page .fg')].at(-1)._g.labels;return l.every((a,i)=>l.slice(i+1).every(b=>Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2))})()"))
    A.tap(A.at('s4')); check('... the whole height can be tapped', A.part() == 's4' and A.line()['t'] == 'Whole height', (A.part(), A.line())); rest(A); A.bar('more'); A.bar('eye'); check('... and off again', 'eye' not in A.fig() and set(A.fig()['val']) == {'s0', 'a0'}, A.fig()); A.done('eye height')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k in sys.argv[1:] or ['bear', 'more', 'eye']: {'bear': bear, 'more': more, 'eye': eye}[k](p)
    print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED: ' + '; '.join(fails)); sys.exit(1 if fails else 0)
