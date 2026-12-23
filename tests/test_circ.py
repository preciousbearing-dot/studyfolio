"""Circle theorems (0.13.0, spec tools.md DIA-03), with real touches on a phone-sized screen. The sums are checked in
tests/engine/arcs.mjs.   Run after tools/build_www.sh: python3 tests/test_circ.py [work pull look]"""
import math, random, sys
from playwright.sync_api import sync_playwright
import test_shapes
from test_shapes import App, check, fails
from test_bear import label, shown, geo, rest

CLEAR = "(()=>{const l=[...document.querySelectorAll('#page .fg')],o=[];l.forEach((e,n)=>{const g=e._g.labels;g.forEach((a,i)=>g.slice(i+1).forEach(b=>{if(Math.abs(a.x-b.x)<(a.w+b.w)/2-.5&&Math.abs(a.y-b.y)<(a.h+b.h)/2-.5)o.push([n,a.id,b.id])}))});return o})()"

def work(p):
    A = App(p); A.write(); A.geometry()
    r = A.ev("(()=>{const r=document.querySelector('#kb [data-k=\"○\"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()"); A.touch('Start', r); A.w(600)
    o = A.ev("(()=>{const l=[...document.querySelectorAll('#fpop button,.pop button')].map(b=>{const r=b.getBoundingClientRect();return [r.left,r.right,r.top,r.bottom]});return l})()"); A.touch('End'); A.w(250); A.tap((60, 60)); A.w(200)
    check('the circle key held: every kind of circle, all on the screen', len(o) >= 11 and all(q[0] >= 0 and q[1] <= 360 and q[2] >= 0 and q[3] <= 740 for q in o), o)
    A.clear(); A.add('cen'); check('Angle at the centre: the angle at the circle is lit first', A.part() == 'a0' and A.line()['t'] == 'Angle C', (A.part(), A.line()))
    A.keys('5 0'); rest(A); A.bar('rest'); check('50° at the circle is 100° at the centre', (label(A, 'a0'), shown(A, 'a1')) == ('50°', '100°'), (label(A, 'a0'), shown(A, 'a1')))
    A.tap(A.at('a1')); check('... touched, it says why', A.line()['m'].startswith('100°. ') and 'twice the angle at the circle' in A.line()['m'], A.line())
    A.keys('9 0'); check('... and 90° cannot be: it says so in words', A.line()['bad'] and 'twice' in A.line()['m'], A.line()); A.undo(); A.undo(); check('... Undo', set(A.fig()['val']) == {'a0'}, A.fig()['val'])
    A.clear(); A.add('cyc'); A.keys('8 2'); rest(A); check('Cyclic quadrilateral: one angle gives the opposite one before the rest is known', '1 more angle' in A.line()['m'], A.line()); A.bar('rest'); check('... 98°, and nothing about the other two', shown(A, 'a2') == '98°' and shown(A, 'a1') is None and shown(A, 'a3') is None, [shown(A, q) for q in ('a1', 'a2', 'a3')])
    A.clear(); A.add('semi'); a, o = A.at('p1'), A.at('p0'); A.tap(((a[0] + o[0]) / 2, a[1])); A.keys('1 0'); A.tap(A.at('s1')); A.keys('6'); rest(A); A.bar('rest'); check('Semicircle: 10 and 6 make 8', shown(A, 's2') == '8 cm', shown(A, 's2')); A.tap(A.at('s2')); check('... by Pythagoras', 'Pythagoras' in A.line()['m'], A.line())
    A.clear(); A.add('tans'); A.tap(A.at('a0')); A.keys('6 0'); A.tap(A.at('s2')); A.keys('5'); rest(A); A.bar('rest'); check('Two tangents: 120° at the centre, 5√3 to the point, both sides', shown(A, 'a1') == '120°' and shown(A, 's0') == shown(A, 's1') and '3' in shown(A, 's0'), (shown(A, 'a1'), shown(A, 's0'), shown(A, 's1')))
    A.clear(); A.add('alt'); A.tap(A.at('a0')); A.keys('6 5'); rest(A); A.bar('rest'); f = A.fig(); check('Alternate segment: 65° with the tangent is 65° at C', shown(A, 'a1') == '65°' and A.ev("import('/engine/figure.js').then(F=>F.wordOf(NB2.fig.here().fig,'a1'))") == 'ACB' and label(A, 'a0') == '65°', [shown(A, 'a%d' % i) for i in range(5)])
    A.clear(); A.add('sect'); A.keys('9 0 n 7'); rest(A); A.bar('rest'); check('Sector: its arc and its area', 'Arc ≈ 11 cm' in A.line()['m'] and '38.48 cm²' in A.line()['m'], A.line())
    A.clear(); A.add('same'); A.keys('3 8'); rest(A)
    left = A.page(['cyclic quadrilateral PQRS, ∠SPQ = 70, join PR'], rest=True); check('a circle in words, with a line joined', left == [] and shown(A, 'a2') == '110°', (left, shown(A, 'a2')))
    A.done('circles')

def pull(p):
    A = App(p); A.write(); A.geometry()
    for kind, pt in (('cen', 'p3'), ('same', 'p4'), ('semi', 'p3'), ('cyc', 'p3'), ('alt', 'p2'), ('tans', 'p3'), ('sect', 'p1')):
        A.clear(); A.add(kind); rest(A); a = A.at(pt); o = geo(A)['pts']; c = o['p0']; A.drag(a, (26, 22) if kind != 'tans' else (40, 0)); b = A.at(pt); n = geo(A)['pts']; R = lambda q, z: math.dist(q[z], q['p0'])
        on = [q for q in n if q not in ('p0',) and not (kind == 'tans' and q == 'p3') and not (kind == 'alt' and q in ('p4', 'p5'))]
        check(f'{kind}: {pt} follows the finger round the circle, every point stays on it', (math.dist(a, b) > 8 if kind != 'tans' else math.dist(n['p3'], n['p0']) / R(n, 'p1') < math.dist(o['p3'], o['p0']) / R(o, 'p1') - .1) and max(R(n, q) for q in on) - min(R(n, q) for q in on) < 0.5 and A.fig()['val'] == {}, (a, b, {q: round(R(n, q), 1) for q in on}))
        A.undo(); check(f'{kind}: Undo puts it back', math.dist(A.at(pt), a) < 1, (A.at(pt), a))
    A.clear(); A.add('cen'); A.keys('5 0'); rest(A); q = A.at('p3'); A.drag(q, (30, 20)); check('with 50° given, C still moves and the angle stays 50°', math.dist(q, A.at('p3')) > 8 and label(A, 'a0') == '50°', (q, A.at('p3')))
    A.done('pulling')

def look(p):
    """many circles with everything shown: no label on another, nothing outside its frame"""
    A = App(p); r = random.Random(13); n = 0; bad = []
    for _ in range(9):
        a = lambda lo, hi: r.randint(lo, hi); W = []
        for _ in range(3):
            x, y, z = a(30, 75), a(35, 70), a(60, 120)
            W += [r.choice([f'angle at the centre ABC, ∠ACB = {x}, radius {a(3, 15)} cm', f'angle at the centre ABC, ∠ACB = {a(100, 150)}', f'same segment ABCD, ∠ACB = {x}', f'semicircle ABC, ∠CAB = {x}, AB = {a(4, 20)} cm', f'cyclic quadrilateral ABCD, ∠DAB = {z}, ∠ABC = {a(60, 120)}, join AC',
              f'alternate segment ABC, ∠ACB = {x}, ∠BAC = {y}', f'two tangents ABT, ∠ATB = {x}, radius {a(3, 15)} cm', f'sector AB, radius {a(3, 20)} cm, ∠AOB = {a(20, 330)}'])]
        left = A.page(W, rest=True, lines=r.choice([7, 8, 10])); n += len(W); hit = A.ev(CLEAR)
        out = A.ev("[...document.querySelectorAll('#page .fg')].some(e=>{const g=e._g;return g.labels.some(l=>l.x-l.w/2<-1||l.x+l.w/2>g.w+1||l.y-l.h/2<-1||l.y+l.h/2>g.h+1)})")
        if left or hit or out: bad.append((W, left, hit, out))
    check(f'{n} circles with everything shown: no label on another, none outside', not bad, bad[:2]); A.done('looks')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k in sys.argv[1:] or ['work', 'pull', 'look']: {'work': work, 'pull': pull, 'look': look}[k](p)
    print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED: ' + '; '.join(fails)); sys.exit(1 if fails else 0)
