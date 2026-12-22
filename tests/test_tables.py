"""Working tables on the page (0.9.5, spec tools.md TAB-01..05): drawn on the blue lines, next line is next box, taps go into the
box tapped, notes below are pushed down, and the whole table moves, copies and undoes like a note.
Run: tools/build_www.sh <node_modules> && python3 tests/test_tables.py"""
import functools, http.server, json, pathlib, threading, sys
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' and not ok else ''), flush=True)
    if not ok: fails.append(name)
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
K = 0.6
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    def tap(x, y): pg.touchscreen.tap(x, y); w(420)
    def ty(s):
        for ch in s: ev("c=>NB2.act('ch',c)", ch)
    def nx(): ev('NB2.nextLine()'); w(20)
    def fill(s):
        for v in s.split(): ty(v); nx()
    txt = lambda: ev("NB2.texts().join('|')")
    slot = lambda: ev("(c=>c.free?'free '+c.x+' '+c.y:c.row==='root'?'root':c.row.slot)(NB2.state.ed.ed.cursor)")
    # where each row's writing stands, against the blue lines (30.8 below each line's top, in page units)
    BASE = """()=>{const p=document.querySelector('#page').getBoundingClientRect(),k=p.width/600;return [...document.querySelectorAll('#page .tb>.tr>.pr')].map(e=>((e.getBoundingClientRect().top-p.top)/k-30.8)/32)}"""
    onlines = lambda: all(abs(v - round(v)) < .03 for v in ev(BASE))
    page = lambda: ev("JSON.stringify(NB2.state.ed.ed.doc)")
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Tables'); pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN)

    # ---- from the toolbar
    tap(72 * K, 112 * K); ty('LCM'); w(100); r = ev("(r=>[r.right-5,r.top+40])(document.querySelector('.dkh').getBoundingClientRect())"); tap(*r); pg.click('.dkbar [data-arg="tables"]'); w(300)
    check('TAB-01 the sheet offers the three kinds', ev("[...document.querySelectorAll('.dkt b')].map(e=>e.textContent).filter(t=>t.length>2).join()") == 'LCM and HCF ladder,Long division,Plain table')
    sh = ev("(s=>[s.scrollWidth-s.clientWidth,[...s.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=360&&r.height>=36})])(document.querySelector('#app>.sheet'))"); check('... everything inside the screen', sh[0] <= 0 and sh[1], sh)
    pg.click('[data-arg="n3"]'); w(100); pg.click('.dkt [data-arg="ladder"]'); w(400)
    d = json.loads(page()); t = d['blocks'][d['order'][1]]
    check('TAB-01 a ladder for three numbers stands on the line under his writing', t['row'][0]['kind'] == 'ladder' and t['row'][0]['cols'] == 4 and t['y'] == d['blocks'][d['order'][0]]['y'] + 32 and slot() == 't001', (t['y'], slot()))
    fill('12 18 30 2 6 9 15 3 2 3 5'); w(100)
    check('TAB-02, TAB-03 next line is next box; only what he typed is there', txt() == 'LCM|2\t12\t18\t30\n3\t6\t9\t15\n\t2\t3\t5' and slot() == 't020', (txt(), slot()))
    check('TAB-05 every row stands on a blue line', onlines(), ev(BASE))
    nx(); check('TAB-03 done: the cursor is under the table', slot() == 'free 68 224', slot())
    ty('=180'); w(100); check('... and he writes on', ev("(d=>d.blocks[d.order[2]].y)(NB2.state.ed.ed.doc)") == 224)

    # ---- taps
    q = ev("(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelectorAll('#page .tr')[1].querySelectorAll('.td')[0].getBoundingClientRect())"); tap(*q); check('a tap in a box puts the cursor in it', slot() == 't010', slot())
    q = ev("(r=>[r.left+3,r.top+r.height/2])(document.querySelectorAll('#page .tr')[2].querySelectorAll('.td')[0].getBoundingClientRect())"); tap(*q); check('... an empty box too', slot() == 't020', slot())
    q = ev("(r=>[r.right-1,r.top+4])(document.querySelectorAll('#page .tr')[0].querySelectorAll('.td')[2].getBoundingClientRect())"); tap(*q); check('... and beside the writing in one', slot() == 't002', slot())
    # TAB-04: it pushes down and gives the line back
    q = ev("(r=>[r.left+3,r.top+r.height/2])(document.querySelectorAll('#page .tr')[2].querySelectorAll('.td')[0].getBoundingClientRect())"); tap(*q); before = page(); ty('2'); nx(); w(100)
    ys = ev("(d=>d.order.map(k=>d.blocks[k].y))(NB2.state.ed.ed.doc)"); check('TAB-04, TAB-05 a new row pushes the note under it down', ys[2] == 256 and slot() == 't031', (ys, slot()))
    ev('NB2.undo()'); w(60); ys = ev("(d=>d.order.map(k=>d.blocks[k].y))(NB2.state.ed.ed.doc)"); check('... one Undo takes back both', ys[2] == 224 and txt().count('\n') == 2, ys)
    ev('NB2.redo()'); w(60); ev("NB2.state.ed.ed.history.redo.length=0"); tap(200, 330); w(100)
    check('TAB-04 the empty last row goes when he leaves the table', txt().count('\n') == 2, txt())

    # ---- fractions in a box: the row takes the lines it needs, and stands on them
    ev("NB2.addTable('grid',{rows:2,cols:3})"); w(200); ty('x'); nx(); ev("NB2.state.ed.structure('frac')"); ty('1'); ev("NB2.act('down')"); ty('2'); w(150)
    check('a fraction in a box: still on the lines', onlines() and '1/2' in txt(), (ev(BASE), txt()))
    f = ev("(()=>{const a=document.querySelectorAll('#page .tb');const t=a[a.length-1],r=t.querySelector('.fr').getBoundingClientRect(),q=t.querySelector('.tr').getBoundingClientRect();return [r.top>=q.top-1,r.bottom<=q.bottom+1]})()"); check('... inside its box', f == [True, True], f)
    nx(); ty('y'); nx(); check('next line inside the fraction went on to the next box', slot() == 't010', slot())

    # ---- long division, and the digits' columns
    ev("(()=>{const e=NB2.state.ed;e.setCursor({free:true,x:68,y:800})})()"); ev("NB2.addTable('longdiv')"); w(200)
    fill('56 1288 2 112 168 3 168 0'); w(100)
    X = """()=>{const a=document.querySelectorAll('#page .tb-longdiv'),t=a[a.length-1],o=t.querySelectorAll('.tr')[1].querySelectorAll('.td')[1].getBoundingClientRect(),q=o.width/4;return [...t.querySelectorAll('.tr')].map(tr=>[...tr.querySelectorAll('.td')[1].querySelectorAll('.c')].map(e=>{const r=e.getBoundingClientRect();return Math.round(((r.left+r.right)/2-o.left)/q-.5)}).join(''))}"""
    cols = ev(X); check('TAB-03 long division: each digit in the column it belongs to', cols == ['23', '0123', '012', '123', '123', '3'], cols)
    check('... on the lines', onlines()); check('... and finished, next line leaves it', slot() == 't001'); nx(); check('... under it', slot().startswith('free'), slot())
    cv = ev("(()=>{const c=document.querySelector('#caret').getBoundingClientRect(),k=document.querySelector('.tools').getBoundingClientRect();return c.bottom<=k.top&&c.top>=0})()"); check('TAB-03 the cursor never hides behind the keys', cv)

    # ---- like a note: moved, copied, coloured, undone; InkHand; wide tables shrink
    ids = ev("NB2.state.ed.ed.doc.order"); last = ids[-1]; ev("i=>{NB2.state.ed.duplicateBlock(i);render()}", last); w(200)
    check('TAB-05 a table is copied whole, like a note', ev("document.querySelectorAll('#page .tb-longdiv').length") == 2 and onlines()); ev('NB2.undo()'); w(100)
    y0 = ev("i=>NB2.state.ed.ed.doc.blocks[i].y", last); ev("i=>{NB2.state.ed.moveBlock(i,100,832);render()}", last); w(150); check('... and moved', onlines() and ev("i=>NB2.state.ed.ed.doc.blocks[i].x", last) == 100); ev('NB2.undo()'); w(100); check('... and put back', ev("i=>NB2.state.ed.ed.doc.blocks[i].y", last) == y0)
    ev("(()=>{const e=NB2.state.ed;e.setCursor({free:true,x:68,y:1152})})()"); ev("NB2.addTable('grid',{rows:2,cols:6})"); fill('123456 234567 345678 456789 567890 678901'); w(200)
    wb = ev("(()=>{const a=document.querySelectorAll('#page .tb');const t=a[a.length-1].getBoundingClientRect(),p=document.querySelector('#page').getBoundingClientRect();return (t.right-p.left)/(p.width/600)})()"); check('a wide table is drawn smaller to stay on the paper', wb <= 590 and onlines(), wb)
    ev("DATA.ink={on:1,way:'strokes',hand:0};render()"); w(400); check('InkHand writes in the boxes', ev("(()=>{const g=document.querySelectorAll('#page .tb .c').length,s=document.querySelectorAll('#page .tb .c.ih-g').length;return g>40&&s/g>.95})()"), ev("[document.querySelectorAll('#page .tb .c').length,document.querySelectorAll('#page .tb .c.ih-g').length]")); ev("DATA.ink.on=0;render()")
    t0 = txt(); ev("NB2.leave();flush()"); w(500); pg.reload(); w(500); enter(pg); ev("SHELL.openBook(DATA.books[0].id,0)"); w(1300); until(pg, OPEN); w(300)
    check('kept after a restart, drawn the same', txt() == t0 and onlines(), (t0[:80], txt()[:80]))
    # pasted while the cursor is inside a note, it stands on a line of its own
    n0 = ev("NB2.state.ed.ed.doc.order.length"); ev("(()=>{const e=NB2.state.ed;e.selectNote(e.ed.doc.order[1]);return NB2.clip.copy()})()"); w(200)
    ev("(()=>{const e=NB2.state.ed;const b=e.ed.doc.blocks[e.ed.doc.order[2]];e.setCursor({block:b.id,row:'root',after:b.row[0].id,hint:1});return NB2.clip.paste()})()"); w(300)
    check('TAB-05 a pasted table never goes inside another note', ev("NB2.state.ed.ed.doc.order.length") == n0 + 1 and ev("(d=>d.order.every(k=>d.blocks[k].row.length===1||!d.blocks[k].row.some(n=>n.type==='table')))(NB2.state.ed.ed.doc)") and onlines(), ev("NB2.state.ed.ed.doc.order.length"))
    check('no script errors', not errs, errs[:3])
    b.close()
print('FAILED ' + str(len(fails)) if fails else 'all ok'); sys.exit(1 if fails else 0)
