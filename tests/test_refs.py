"""The formula sheet and the four-figure tables (spec tools.md REF-01, REF-02), with real touches on a phone-sized screen. The formulas themselves are checked with numbers in
tests/engine/formulas.mjs, the tables in tests/engine/fourfig.mjs.   Run after tools/build_www.sh: python3 tests/test_refs.py [use all look figs]"""
import builtins, os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
def open_(A): A.ev("DESK.act('formulas')"); A.pg.wait_for_selector('#fxs .fxc'); A.w(500)
def names(A): return A.ev("[...document.querySelectorAll('#fxs .fxc>b')].map(e=>e.textContent)")
def page(A): return A.ev("[...document.querySelectorAll('#page .blk')].map(e=>e.textContent)")

def use(p):
    A = App(p); A.write(); n = A.ev("import('/engine/formulas.js').then(T=>T.FORMULAS.length)"); open_(A); pic(A, 'f1')
    check('the sheet lists every formula', len(names(A)) == n, len(names(A))); check('the keyboard of the phone does not jump up by itself', A.ev("document.activeElement.id") != 'fxq')
    check('the first ones are drawn', A.ev("document.querySelectorAll('.fxl[data-drawn] .blk').length") >= 4)
    A.pg.click('.sttop [data-arg="ftopic Solids"]'); A.w(200); check('a topic shows only its own', len(names(A)) == 10 and names(A)[0] == 'Cuboid', names(A)); A.pg.click('.sttop [data-arg="ftopic Solids"]'); A.w(200); check('... touched again, all', len(names(A)) == n)
    A.pg.click('#fxq'); A.pg.keyboard.type('quadratc'); A.w(250); check('searched, with a letter missing', names(A)[0] == 'Quadratic formula', names(A)); pic(A, 'f2')
    A.pg.fill('#fxq', '<img src=x onerror=alert(1)>'); A.w(150); check('signs typed do no harm', A.ev("document.querySelectorAll('#fxs img').length") == 0); A.pg.fill('#fxq', 'zzzz'); A.w(150); check('nothing found is said', 'Nothing by that name' in A.ev("document.querySelector('#fxs').textContent"))
    A.pg.fill('#fxq', 'quadratic formula'); A.w(250); A.pg.click('#fxs .fxc'); A.w(700); t = page(A); check('touched, it stands on the page and the sheet is closed', any('4ac' in x for x in t) and not A.ev("!!document.querySelector('.sheet')"), t); pic(A, 'f3')
    A.keys('7'); A.w(150); check('... and he types on after it', A.ev("document.querySelector('#page').textContent.includes('7')")); d = A.ev("JSON.stringify(NB2.calc.doc())"); check('it is maths he can work on: a fraction and a root', '"frac"' in d and '"root"' in d)
    A.ev("DATA.x=0"); k = len(page(A)); open_(A); A.pg.fill('#fxq', 'cone'); A.w(250); A.pg.click('#fxs .fxc'); A.w(700); check('one with three lines puts three notes, under what was there', len(page(A)) == k + 3, page(A)); ys = A.ev("[...document.querySelectorAll('#page .blk')].map(e=>e.getBoundingClientRect()).map(r=>[r.top,r.bottom]).sort((a,b)=>a[0]-b[0])"); check('... none over another', builtins.all(a[1] <= b[0] + 6 for a, b in zip(ys, ys[1:])), ys)
    A.ev("NB2.undo?NB2.undo():document.querySelector('[data-do=undo]').click()"); A.w(300); check('one Undo takes the three away', len(page(A)) == k, page(A)); A.done('using the sheet')

def all(p):
    """every one drawn, whole, within its card, and put on a page"""
    A = App(p); A.write(); open_(A); A.ev("(async()=>{const s=document.querySelector('.sheet');for(let y=0;y<s.scrollHeight;y+=300){s.scrollTop=y;await new Promise(r=>setTimeout(r,60))}})()"); A.w(300)
    r = A.ev("[...document.querySelectorAll('.fxl')].map(e=>{const b=e.querySelector('.blk'),c=e.closest('.fxc').getBoundingClientRect();if(!b)return [e.dataset.f+'/'+e.dataset.i,'not drawn'];const q=b.getBoundingClientRect();return q.left>=c.left+8&&q.right<=c.right-6&&q.top>=c.top&&q.bottom<=c.bottom+1&&q.width>10?0:[e.dataset.f+'/'+e.dataset.i,q.left-c.left,c.right-q.right,q.top-c.top,c.bottom-q.bottom]}).filter(Boolean)"); check('every line of every formula is drawn, inside its card', not r, r[:5])
    A.ev("S.sheet=null;render()"); bad = A.ev("""(async()=>{const T=await import('/engine/formulas.js'),bad=[];for(const f of T.FORMULAS){REFS.put(f.id);await new Promise(r=>setTimeout(r,25));const w=document.querySelector('#page').getBoundingClientRect(),b=[...document.querySelectorAll('#page .blk')].map(e=>e.getBoundingClientRect());const v=b.filter(q=>q.right>w.right);if(v.length||b.length<f.lines.length)bad.push(f.name);for(let k=0;k<3&&document.querySelectorAll('#page .blk').length;k++){document.querySelector('[data-do=undo]').click();await new Promise(r=>setTimeout(r,20))}}return bad})()"""); check('every one goes on the page, inside it', not bad, bad); A.done('every formula')

def look(p):
    A = App(p); A.write(); A.ev("DATA.mode='dark';render()"); open_(A); pic(A, 'f4'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(600); pic(A, 'f5'); check('turned, the formulas are drawn again', A.ev("document.querySelectorAll('.fxl[data-drawn] .blk').length") >= 2); check('on its side the sheet is whole', A.ev("(()=>{const l=document.querySelector('.sheet').getBoundingClientRect();return l.top>=0&&l.bottom<=innerHeight+1})()")); A.ev("S.sheet=null;render()"); A.pg.set_viewport_size({'width': 412, 'height': 860}); A.w(300)
    A.ev("S.kb=false;render()"); A.w(300); open_(A); A.pg.click('#fxs .fxc'); A.w(700); check('with the keys put away it still goes on the page, and the keys come', len(page(A)) >= 1 and A.ev('S.kb')); A.done('its looks')

def figs(p):
    A = App(p); A.write(); A.ev("DESK.act('tables4')"); A.pg.wait_for_selector('#ffw .ff'); A.w(400); pic(A, 't1'); ans = lambda: A.ev("(document.querySelector('.ffa')||document.querySelector('#ffr')).textContent")
    check('the table of logarithms is there, 10 to 99', A.ev("document.querySelectorAll('.ff tbody tr').length") == 90 and A.ev("document.querySelector('.ff tbody tr td').textContent") == '0000'); check('no phone keyboard by itself', A.ev("document.activeElement.id") != 'ffq')
    A.pg.click('#ffq'); A.pg.keyboard.type('23.47'); A.w(200); check('a number typed is read off', ans() == 'log 23.47 = 1.3705', ans()); pic(A, 't2')
    lit = A.ev("[...document.querySelectorAll('.ff td.at')].map(e=>e.textContent)"); check('its figure and its difference are lit', lit == ['3692', '13'], lit)
    seen = A.ev("(()=>{const w=document.querySelector('#ffw').getBoundingClientRect(),h=document.querySelector('.ff thead').getBoundingClientRect(),t=document.querySelector('.ff td.at').getBoundingClientRect(),f=document.querySelector('.ff tr.on th').getBoundingClientRect();return t.left>=f.right-1&&t.right<=w.right&&t.top>=h.bottom-1&&t.bottom<=w.bottom&&f.left>=w.left-1&&t.bottom<=innerHeight&&document.querySelector('.ffa').getBoundingClientRect().bottom<=innerHeight})()"); check('... and in view, clear of the headings, with the answer', seen)
    A.pg.fill('#ffq', '0.02347'); A.w(150); check('below 1: a bar number', ans() == 'log 0.02347 = 2\u0305.3705', ans()); A.pg.click('[data-arg=ffput]'); A.w(700); d = A.ev("JSON.stringify(NB2.calc.doc())"); check('put on the page, the bar drawn over the 2', '"seg"' in d and '3' in d and not A.ev("!!document.querySelector('.sheet')"), page(A)); pic(A, 't3')
    A.ev("DESK.act('tables4')"); A.w(400); A.pg.click('[data-arg="ftable anti"]'); A.w(300); A.pg.fill('#ffq', '2.3705'); A.pg.click('[data-arg=ffbar]'); A.w(200); check('the bar key puts the bar on', A.ev("document.querySelector('#ffq').value") == '2\u0305.3705' and ans() == 'antilog 2\u0305.3705 = 0.02347', ans()); A.pg.click('[data-arg=ffbar]'); A.w(150); check('... and off again', ans() == 'antilog 2.3705 = 234.7', ans()); pic(A, 't4')
    for i in ('sin', 'cos', 'tan', 'sq', 'root', 'root10', 'rec'): A.pg.click(f'[data-arg="ftable {i}"]'); A.w(200); A.pg.fill('#ffq', {'sin': '34.5', 'cos': "35 20", 'tan': '60', 'sq': '2.5', 'root': '20', 'root10': '20', 'rec': '4'}[i]); A.w(120); want = {'sin': 'sin 34° 30′ = 0.5664', 'cos': 'cos 35° 20′ = 0.8158', 'tan': 'tan 60° = 1.7321', 'sq': '2.5² = 6.250', 'root': None, 'root10': '√20 = 4.472', 'rec': '1 ÷ 4 = 0.2500'}[i]; check(f'{i} is read', ans() == want if want else 'other table' in ans(), ans())
    A.pg.fill('#ffq', '<img src=x onerror=alert(1)>'); A.w(100); check('signs typed do no harm', A.ev("document.querySelectorAll('.sheet img').length") == 0 and 'Give a number' in ans(), ans()); A.ev("S.sheet=null;DATA.mode='dark';render()"); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(400); A.ev("DESK.act('tables4')"); A.w(400); A.pg.fill('#ffq', '7.777'); A.w(200); pic(A, 't5'); A.done('the tables')

if __name__ == '__main__':
    run = [g for g in (use, all, look, figs) if len(sys.argv) < 2 or g.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for g in run: g(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
