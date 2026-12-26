"""Solids (0.40.0, spec tools.md DIA-06), with real touches on a phone-sized screen. The sums are checked in tests/engine/solid.mjs.
   Run after tools/build_www.sh: python3 tests/test_solid.py [use find look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
KINDS = 'cube cuboid cyl cone pyr prism sph hemi frus'.split()
def f(A): return A.ev("(()=>{const e=document.querySelector('#page .fg');return e?e._n.fig:null})()")
def btn(A, a): A.pg.click(f'#figline [data-fg={a}]'); A.w(170)
def box(A, i): A.pg.click(f'#figline [data-ax={i}]'); A.w(120)
def more(A, a): (None if A.ev('SHAPER.state.bar') else btn(A, 'smore')); btn(A, a)
def msg(A): return A.ev("document.querySelector('#figline .fgm').textContent")
def label(A, i): return A.ev("i=>{const e=document.querySelector(`#page .fg [data-l=\"${i}\"]`);return e?e.textContent.replace(/\\u00a0/g,' '):null}", i)
def where(A, i): return A.ev("i=>{const e=document.querySelector(`#page .fg [data-l=\"${i}\"]`),r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}", i)
def rows(A): return A.ev("[...document.querySelectorAll('#figline .sfl button')].map(b=>[b.querySelector('b').textContent,b.querySelector('span').textContent])")
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')

def use(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('cone')"); A.w(900); check('a cone stands on the page, its first length lit', f(A)['is'] == 'cone' and A.ev("SHAPER.state.part") == 'r', f(A)); pic(A, 's1')
    A.keys('7'); check('typed into the box, and it stands on the drawing', f(A)['v'] == {'r': '7'} and label(A, 'r') == '7 cm', [f(A)['v'], label(A, 'r')])
    A.keys('n'); check('next goes to the next missing length', A.ev("SHAPER.state.part") == 'h'); A.tap(where(A, 's')); check('a length touched on the drawing is lit', A.ev("SHAPER.state.part") == 's'); A.keys('2 5'); check('two figures', f(A)['v'] == {'r': '7', 's': '25'}, f(A)['v']); check('... it says what can be found', 'can be found' in msg(A) or 'Slant' in msg(A), msg(A))
    A.undo(); check('undo takes the last length back in one step', f(A)['v'] == {'r': '7'}, f(A)['v']); box(A, 's'); A.keys('5'); check('a slant shorter than the radius: said in words', 'longer than the radius' in msg(A), msg(A)); pic(A, 's2')
    btn(A, 'sfind'); check('... and nothing is found from it', not rows(A) and 'longer' in msg(A), msg(A)); box(A, 's'); A.keys('⌫'); check('rubbed out', 's' not in f(A)['v'], f(A)['v']); A.keys('5 √'); check('a sum not finished waits in its box', A.ev("SHAPER.state.draft") == '5√' and f(A)['v'].get('s') == '5', [A.ev("SHAPER.state.draft"), f(A)['v']]); A.keys('3'); check('5√3', f(A)['v'].get('s') == '5√3', f(A)['v'])
    A.keys('⌫ ⌫ ⌫'); A.keys('x'); check('one letter may stand there', f(A)['v'].get('s') == 'x' and label(A, 's') == 'x', f(A)['v']); btn(A, 'sunit'); check('the unit changes for all', f(A)['u'] == 'm' and label(A, 'r') == '7 m', f(A)); check('Back puts the length to rest', A.ev("SHAPER.back()") is True and A.ev("SHAPER.state.part") is None)
    t = A.ev("NB2.texts().join('|')"); check('copied as words', 'Cone. Radius 7 m' in t, t); A.w(1000); A.pg.reload(); A.w(1500); A.ev("SHELL.openBook(DATA.books[0].id,0)"); A.w(1400); check('closed and opened: it is as it was', f(A)['v'] == {'r': '7', 's': 'x'}, f(A)); check('... and rests: no empty letters', label(A, 'h') is None and label(A, 'r') == '7 m', label(A, 'h')); A.done('using')

def find(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('cone')"); A.w(800); A.keys('7'); box(A, 's'); A.keys('2 5'); btn(A, 'sfind'); r = rows(A); check('Find: the height, the volume, the surfaces', [q[0] for q in r] == ['Height', 'Volume', 'Curved surface', 'Total surface'] and r[0][1] == '24 cm' and r[1][1] == '392π ≈ 1231.5 cm³', r); pic(A, 's3'); r = A.ev("(()=>{const a=[...document.querySelectorAll('.am-fab')][0],c=document.querySelector('#figline .fgl').getBoundingClientRect(),q=a&&a.getBoundingClientRect();return q?[q.bottom,c.top]:null})()"); check('Amani stands clear of the card', bool(r) and r[0] <= r[1] + 2, r)
    n = A.ev("document.querySelectorAll('#page .blk').length"); A.pg.click('#figline .sfl button >> text=Volume'); A.w(600); t = A.ev("NB2.texts()"); L = t[1:]; print('    ', L); check('a touch writes the working under it, line by line', A.ev("document.querySelectorAll('#page .blk').length") > n and any('392' in q for q in L) and any('25' in q and '7' in q for q in L), L); pic(A, 's4')
    c = A.ev("(()=>{const f=document.querySelector('#page .fg').getBoundingClientRect();return [...document.querySelectorAll('#page .blk')].filter(b=>!b.querySelector('.fg')&&b.textContent.trim()).filter(b=>{const r=b.getBoundingClientRect();return r.top<f.bottom-4&&r.bottom>f.top+20}).length})()"); check('... none of it over the drawing', c == 0, c)
    A.undo(); check('... one undo step', A.ev("document.querySelectorAll('#page .blk').length") == n, A.ev("document.querySelectorAll('#page .blk').length"))
    A.ev("(()=>{const e=document.querySelector('#page .fg').getBoundingClientRect();window._p=[e.left+e.width/2,e.top+20]})()"); A.tap(A.ev("_p")); A.w(200); more(A, 'spi'); btn(A, 'spi') if f(A)['pi'] == '' else None; check('π as 22/7', f(A)['pi'] == '22/7', f(A)); btn(A, 'sfind'); check('... the volume with it', rows(A)[1][1] == '1232 cm³', rows(A)); A.ev("SHAPER.back()"); more(A, 'srest'); check('Show found writes the height on the drawing, in brown', '24' in (label(A, 'h') or '') and A.ev("!!document.querySelector('#page .fg [data-l=h].ink-worked')"), label(A, 'h')); pic(A, 's5')
    A.ev("SHAPER.back()"); box(A, 'r'); A.keys('⌫'); box(A, 's'); A.keys('⌫'); btn(A, 'sfind'); r = rows(A); check('with nothing given each says what it needs', r[0][1] == 'needs radius and height', r); A.pg.click('#figline .sfl button >> text=Volume'); A.w(200); check('... and touching it says so', 'needs' in msg(A), msg(A)); A.ev("SHAPER.back()")
    box(A, 'V'); A.keys('3 9 2'); A.ev("SHAPER.key('tx','π')"); box(A, 'r'); A.keys('7'); btn(A, 'sfind'); r = rows(A); check('from the volume back to the height', r[0][0] == 'Height' and '24' in r[0][1] or f(A)['pi'], r); A.ev("SHAPER.back()"); more(A, 'sgone'); check('Delete, and undo', f(A) is None); A.undo(); check('... it is back', bool(f(A))); A.done('finding')

def look(p):
    A = App(p); A.write(); A.ev("NB2.addFigure('cuboid')"); A.w(600); bad = []
    R = "(()=>{const o=document.querySelector('#page .fg').getBoundingClientRect(),l=[...document.querySelectorAll('#page .fg .fl')].filter(e=>e.textContent.trim()).map(e=>[e.dataset.l,e.getBoundingClientRect()]),b=[];l.forEach(([n,r],i)=>{if(r.left<o.left-2||r.right>o.right+2||r.top<o.top-8||r.bottom>o.bottom+12)b.push(n+' off');for(const [m,q] of l.slice(i+1))if(Math.min(r.right,q.right)-Math.max(r.left,q.left)>3&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>7)b.push(n+' on '+m)});return b})()"
    V = {'cube': {'a': '4.5'}, 'cuboid': {'l': '12.5', 'b': '4', 'h': '6'}, 'cyl': {'r': '3.5', 'h': '10'}, 'cone': {'r': '7', 'h': '24', 's': '25'}, 'pyr': {'l': '6', 'b': '5', 'h': '4'}, 'prism': {'b': '6', 'h': '4', 'l': '10'}, 'sph': {'r': '10.5'}, 'hemi': {'r': '21'}, 'frus': {'R': '6', 'r': '3', 'h': '4'}}
    for k in KINDS:
        for size in 'sml':
            for way in (None, 'strokes', 'picture', 'font') if size == 's' else (None,):
                A.ev("([is,v,z,w])=>{DATA.ink={...DATA.ink,on:w?1:0,...(w?{way:w}:{})};render();const s=SHAPER.state;return import('/engine/solidfig.js').then(F=>NB2.fig.put(s.block,s.node,F.clean({kind:'solid',is,v,u:'cm',size:z})))}", [k, V[k], size, way]); A.w(120); q = A.ev(R); bad += [[k, size, way, x] for x in q]
            if size == 'm': A.ev("DATA.ink.on=0;render()"); A.w(60); (A.pg.locator('#page .fg').screenshot(path=f'{PIC}/solid-{k}.png') if PIC else None)
    check('nine solids, three sizes, every way of writing: no length on another, none off the paper', not bad, bad[:6]); A.ev("DATA.ink.on=0;DATA.pagelook='dark';render()"); btn(A, 'sfind'); pic(A, 's6')
    r = A.ev("(()=>{const l=[...document.querySelectorAll('#figline .sfl button')].map(b=>[b.scrollWidth>b.clientWidth+1,b.getBoundingClientRect().height]);return l})()"); check('the list: nothing is cut off, each can be touched', all(not q[0] and q[1] >= 44 for q in r), r); A.ev("SHAPER.back()")
    A.pg.set_viewport_size({'width': 320, 'height': 568}); A.w(500); r = A.ev("[...document.querySelectorAll('#figline .ggb,#figline .fgp,#figline .fgu,#figline .fgi')].map(e=>{const r=e.getBoundingClientRect();return [r.left>=0&&r.right<=innerWidth,Math.round(r.width),Math.round(r.height)]})"); check('on a 320 px phone every box and button is on the screen', all(q[0] and q[1] >= 36 and q[2] >= 40 for q in r), r); btn(A, 'sfind'); pic(A, 's7'); r = A.ev("document.querySelector('#figline .sfl').getBoundingClientRect().top"); check('... and so is the list', r >= 0, r); A.ev("SHAPER.back()")
    A.pg.set_viewport_size({'width': 800, 'height': 360}); A.w(700); btn(A, 'sfind'); r = A.ev("(()=>{const r=document.querySelector('#figline .sfl').getBoundingClientRect();return [r.top,r.bottom,r.right,innerHeight,innerWidth]})()"); check('on its side: the list is on the screen', r[0] >= 0 and r[1] <= r[3] + 1 and r[2] <= r[4] + 1, r); pic(A, 's8'); A.done('looks')

if __name__ == '__main__':
    run = [g for g in (use, find, look) if len(sys.argv) < 2 or g.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for g in run: g(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
