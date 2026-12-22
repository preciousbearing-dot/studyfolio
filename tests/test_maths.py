"""Matrices, marks over letters, and lim and Σ with their limits, drawn on the page (0.9.0, spec MATH-16, MATH-17, KEY-10's
matrix case). The Algebra tab's matrix key (held: 3 × 3, columns, square brackets, determinants), the Geometry tab's vector,
segment and arc, the Calculus tab's lim and the Σ hold strip all work (none greyed). A 3 × 3 matrix is filled cell by cell,
its brackets are as tall as it, it stands centred on its line and pushes nothing into the writing below; next line goes to the
cell below; it is still a matrix after closing and opening the notebook.
Run: tools/build_www.sh <node_modules> && python3 tests/test_maths.py"""
import functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)

OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    texts = lambda: ev('NB2.texts()')
    def typed(s):
        for x in s:
            ev("NB2.act('ch', %s)" % json.dumps(x)); w(25)
        w(100)
    def at(x, y): ev(f"NB2.state.ed.setCursor({{free:true,x:{x},y:{y}}})"); w(50)
    def tab(t): ev(f"S.tab={t!r};render()"); w(250)
    def key(label):
        return pg.locator(f'#kb .k[aria-label="{label}"]').first
    def press(label):
        k = key(label).bounding_box(); pg.mouse.click(k['x'] + k['width'] / 2, k['y'] + k['height'] / 2); w(250)
    def hold_pick(label, item):
        k = key(label).bounding_box(); pg.mouse.move(k['x'] + k['width'] / 2, k['y'] + k['height'] / 2); pg.mouse.down(); w(450)
        it = pg.locator(f'#fpop .k[aria-label="{item}"]').first.bounding_box()
        pg.mouse.move(it['x'] + it['width'] / 2, it['y'] + it['height'] / 2, steps=4); pg.mouse.up(); w(300)
    rect = lambda sel: ev(f"(()=>{{const e=document.querySelector({sel!r});if(!e)return null;const r=e.getBoundingClientRect();return {{x:r.left,y:r.top,w:r.width,h:r.height,b:r.bottom,r:r.right}}}})()")
    blkrect = lambda i, sel: ev(f"(()=>{{const e=document.querySelectorAll('#page .blk')[{i}].querySelector({sel!r});const r=e.getBoundingClientRect();return {{x:r.left,y:r.top,w:r.width,h:r.height,b:r.bottom,r:r.right}}}})()")

    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Maths')
    pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN); w(150)
    ev('S.kb=true;kbOpened();render()'); w(300)

    # ---- none of the maths keys is greyed any more
    off = []
    for t in ['Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus']:
        tab(t); off += ev("[...document.querySelectorAll('#kb .k.off,#kb .k:disabled')].map(k=>k.getAttribute('aria-label'))")
    check('no key is greyed out in any maths tab', off == [], off)

    # ---- a 3 x 3 matrix from the Algebra tab's hold strip (MATH-16)
    at(100, 192); tab('Algebra')
    check('the Algebra tab has a matrix key', key('2 × 2').count() == 1)
    hold_pick('2 × 2', '3 × 3')
    m = ev("(()=>{const n=NB2.state.ed.ed.doc.blocks[NB2.state.ed.ed.doc.order[0]].row[0];return {t:n.type,r:n.rows,c:n.cols}})()")
    check('holding it offers 3 × 3, which goes in', m == {'t': 'matrix', 'r': 3, 'c': 3}, m)
    for i in range(1, 10):
        typed(str(i)); ev("NB2.act('right')"); w(30)
    typed('+x')
    check('filled cell by cell with ▶, then out of it', texts()[0] == '(1 2 3; 4 5 6; 7 8 9)+x', texts())
    cells = ev("[...document.querySelectorAll('#page .blk .mc')].map(e=>e.textContent)")
    check('it is drawn as nine cells', cells == [str(i) for i in range(1, 10)], cells)
    g, lb, rb = blkrect(0, '.mg'), blkrect(0, '.mb.mo'), blkrect(0, '.mb.mq')
    check('its brackets are as tall as the grid, one each side', abs(lb['h'] - g['h']) < 2 and abs(rb['h'] - g['h']) < 2 and lb['r'] <= g['x'] + 1 and rb['x'] >= g['r'] - 1, (lb, g, rb))
    cols = ev("(()=>{const c=[...document.querySelectorAll('#page .blk .mc')].map(e=>e.getBoundingClientRect());return [c[0].left,c[3].left,c[6].left].map(Math.round)})()")
    check('its columns line up', max(cols) - min(cols) <= 3, cols)
    xr = ev("(()=>{const e=[...document.querySelectorAll('#page .blk')[0].querySelectorAll('[data-id]')].find(x=>x.textContent==='x');const r=e.getBoundingClientRect();return {y:r.top,h:r.height}})()")
    mid = g['y'] + g['h'] / 2
    check('it stands centred on its line, by the x after it', abs(mid - (xr['y'] + xr['h'] / 2)) < 0.25 * xr['h'] + 4, (mid, xr))
    check('it is clear of the page edge', blkrect(0, '.mtx')['r'] <= 360)

    # ---- next line in a cell goes to the cell below (KEY-10)
    at(100, 576); ev("NB2.act('s',['mat22',1])"); typed('a'); ev("NB2.act('right')"); typed('b'); ev('NB2.nextLine()'); w(100); typed('d')
    blocks = ev("NB2.state.ed.ed.doc.order.length")
    check('next line in a cell goes to the cell below, not a new line', texts()[-1].startswith('(a b;') and texts()[-1].endswith('d)') and blocks == 2, (texts(), blocks))
    ev('NB2.nextLine()'); w(100); typed('=1')
    check('... and from the last row out of the matrix', texts()[-1].endswith(')=1'), texts()[-1])

    # ---- what is below is pushed clear (NOTE-04)
    at(100, 384); typed('under')
    at(100, 352); ev("NB2.act('s',['mat33',1])"); w(150)
    for i in range(9):
        typed('7'); ev("NB2.act('right')"); w(20)
    over = ev("(()=>{const b=[...document.querySelectorAll('#page .blk')].map(e=>e.getBoundingClientRect());let n=0;for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){const a=b[i],c=b[j];if(a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1)n++}return n})()")
    check('a tall matrix pushes the writing under it down, nothing overlaps', over == 0, over)

    # ---- marks over letters: vector, segment, arc
    tab('Geometry & trig'); at(100, 640); typed('AB'); press('Vector')
    acc = ev("(()=>{const r=NB2.state.ed.ed.doc.blocks;const n=Object.values(r).map(b=>b.row).flat().find(n=>n.type==='accent');return n&&n.mark+':'+n.body.map(x=>x.v).join('')})()")
    check('AB then the Vector key puts the arrow over AB', acc == 'vec:AB', acc)
    am, ab = rect('#page .ac-vec > .am'), rect('#page .ac-vec > .ab')
    check('the arrow is drawn over the letters, as wide as them', am and ab and am['y'] <= ab['y'] + 2 and abs(am['w'] - ab['w']) < 4, (am, ab))
    ev("NB2.act('right')"); typed(' ')
    hold_pick('Vector', 'Arc'); typed('PQ')
    check('the Vector key\'s strip has the arc, which takes the letters typed after it', ev("!!document.querySelector('#page .ac-arc svg')") and texts()[-1].endswith('arc PQ'), texts()[-1])
    press('Line segment')
    check('the segment key works', ev("!!document.querySelector('#page .ac-seg')"))

    # ---- lim with what x approaches under it; Σ with limits (MATH-17)
    tab('Calculus'); at(100, 736); hold_pick('lim', 'lim x→0'); typed('f')
    bn, bu = rect('#page .bo-lim > .bn'), rect('#page .bo-lim > .bu')
    check('lim x→0: the approaches slot is under lim, centred', bn and bu and bu['y'] >= bn['y'] + bn['h'] * 0.5 and abs((bu['x'] + bu['w'] / 2) - (bn['x'] + bn['w'] / 2)) < 3, (bn, bu))
    fb = ev("(()=>{const e=[...document.querySelectorAll('#page .blk .c')].find(x=>x.textContent==='f'&&!x.closest('.bo'));return e?e.getBoundingClientRect().bottom:null})()")
    check('... and lim stands on the line with the f after it', fb is not None and abs(bn['b'] - fb) < 6, (bn, fb))
    tab('Algebra'); at(100, 800); hold_pick('Σ', 'Sum with limits'); typed('i=1'); ev("NB2.act('right')"); typed('n'); ev("NB2.act('right')"); typed('i')
    check('Σ with limits: under, then over, then out', texts()[-1] == 'Σ(i=1 to n) i', texts()[-1])
    bv, bs, bu = rect('#page .bo-sum > .bv'), rect('#page .bo-sum > .bn'), rect('#page .bo-sum > .bu')
    check('... drawn with the top limit over Σ and the bottom one under it', bv['b'] <= bs['y'] + bs['h'] * 0.4 and bu['y'] >= bs['y'] + bs['h'] * 0.6, (bv, bs, bu))

    # ---- closing and opening the notebook keeps them all
    before = texts()
    bid = ev('S.bookId')
    ev('closeBook()'); w(900); ev('flush&&flush()'); w(300)
    ev(f'SHELL.openBook({bid},0)'); w(1200); until(pg, OPEN); w(400)
    check('after closing and opening the notebook every structure is still there', texts() == before and ev("document.querySelectorAll('#page .mtx').length") >= 2 and ev("document.querySelectorAll('#page .ac').length") == 3 and ev("document.querySelectorAll('#page .bo').length") == 2, texts())

    # ---- a matrix copied is pasted as a matrix, and goes to other apps as text
    ev("(()=>{const c={t:''};window.__clip=c;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async x=>{c.t=x},readText:async()=>c.t}})})()")
    ev("NB2.state.ed.selectNote(NB2.state.ed.ed.doc.order[0])"); ev('NB2.clip.copy()'); w(300)
    check('a copied matrix goes to other apps as text', ev('__clip.t').startswith('(1 2 3; 4 5 6; 7 8 9)'), ev('__clip.t'))

    # ---- maths typed with the phone keyboard (TYPE-12): the Make maths chip
    ev('S.kb=true;render()'); at(100, 896); ev("S.tab='Phone';render()"); w(300)
    def phone(t):
        ev("(()=>{const a=document.getElementById('phonein');a.value=%s;a.dispatchEvent(new Event('input'))})()" % json.dumps(' ' + t)); w(250)
    chip = lambda: ev("(()=>{const b=document.querySelector('#kb .phint .mkm');return !!b&&!b.hidden&&b.getBoundingClientRect().width>0})()")
    phone('hello')
    check('the Make maths chip is hidden for plain words', not chip())
    ev("(()=>{const a=document.getElementById('phonein');a.value=' ';a.dispatchEvent(new Event('input'))})()"); w(150)
    ev("phoneReset()"); w(100)
    ev("NB2.state.ed.setCursor({free:true,x:100,y:960})"); ev('phoneReset()'); w(100)
    phone('x^2')
    check('typed x^2 with the phone keyboard: the chip shows', chip(), texts()[-1])
    pg.locator('#kb .phint .mkm').click(); w(300)
    sup = ev("(()=>{const r=NB2.state.ed.ed.doc.blocks;const b=Object.values(r).find(b=>b.y===960);return b&&b.row.length===1&&b.row[0].v==='x'&&b.row[0].sup&&b.row[0].sup[0].v==='2'})()")
    check('Make maths turns it into x with the power 2', sup, texts()[-1])
    check('... drawn as a raised 2', ev("!!document.querySelector('#page .su.only')"))
    check('... and the phone keyboard is still the one open', ev("S.tab==='Phone'&&document.activeElement===document.getElementById('phonein')"))
    ev('NB2.undo()'); w(200)
    check('one Undo gives back the text as typed', texts()[-1] == 'x^2', texts()[-1])
    ev("S.tab='Basic';render()"); w(150)

    check('no page errors', not errs, errs[:3])
    c.close(); b.close()
srv.shutdown()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
