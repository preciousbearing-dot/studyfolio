"""How each page looks (0.9.1, spec PAGE-13, PAGE-14, PAGE-15). The paper sits in Aa's Page row beside Match app / Light / Dark:
ruled, squared, graph, dotted or plain, for the open page only, or for every page at the tap of one button. The rough-work line is
a faint line down the right third, for the open page. A page's title is typed in its own small sheet and stands in the header.
None of it is ever writing: the page's document stays exactly the same.
Run: tools/build_www.sh <node_modules> && python3 tests/test_paper.py"""
import functools, http.server, io, json, pathlib, sys, threading
from PIL import Image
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
PAPERS = ['ruled', 'grid', 'graph', 'dotted', 'blank']
K = 0.6      # page units to screen at 360 wide

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    doc = lambda: ev("JSON.stringify(NB2.state.ed.ed.doc)")
    cls = lambda: ev("document.querySelector('#page').className.split(' ')[0]")
    rect = lambda q: ev("(q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom}})(%s)" % json.dumps(q))
    def aa(on=True):
        if ev('!!S.panel') != on: ev('DO.tools()'); w(350)
    def write(s):
        for ch in s: ev(f"NB2.act('ch',{json.dumps(ch)})")
        w(60)
    def shot(): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    blue = lambda q: q[2] - q[0] > 14          # a blue line on the warm white paper
    pink = lambda q: q[0] - q[1] > 12
    # does a line run across the page near page unit y (device pixels: x2), looking at a stretch with no writing?
    def across(im, y, x0=430, x1=590): return max(sum(blue(im.getpixel((x, yy))) for x in range(int(x0 * K * 2), int(x1 * K * 2))) for yy in range(int(y * K * 2) - 2, int(y * K * 2) + 3)) > 0.8 * (x1 - x0) * K * 2
    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    check('a new notebook offers the five papers', pg.locator('#shell .sh-paper').count() == 5)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Papers')
    pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN)
    tap(100, 96 * K + 32 * K * 1.5); write('3x+5=20'); ev('NB2.nextLine()'); write('x=5'); d0 = doc()
    ev('S.kb=false;S.cur=true;render()'); w(150)

    # ---- PAGE-14: the papers, in the same row as Match app / Light / Dark
    aa()
    row = ev("[...document.querySelector('.pgtools [data-set=\"pagelook\"]').parentElement.children].filter(e=>e.dataset.set).map(e=>e.dataset.set+':'+e.dataset.v)")
    check('PAGE-14 the paper sits in the same Page row as the light or dark choice', row == ['pagelook:app', 'pagelook:light', 'pagelook:dark'] + ['paper:' + x for x in PAPERS], row)
    tops = ev("[...document.querySelectorAll('.pgrow .chip')].map(e=>Math.round(e.getBoundingClientRect().top))")
    check('... on one line, which slides sideways', len(set(tops)) == 1 and ev("(e=>e.scrollWidth>e.clientWidth)(document.querySelector('.pgrow'))"))
    for x in PAPERS[::-1]:
        pg.click(f'.pgtools [data-set="paper"][data-v="{x}"]'); w(120)
        check(f'PAGE-14 {x} paper shows on the page at once', cls() == x and ev('S.paper') == x)
        if x == 'graph': sl = ev("document.querySelector('.pgrow').scrollLeft")
    pg.click('.pgtools [data-set="paper"][data-v="graph"]'); w(150)
    s0 = ev("document.querySelector('.pgrow').scrollLeft"); pg.click('.pgtools [data-set="paper"][data-v="dotted"]'); w(150)
    check('the row stays where it was slid to after a choice', s0 > 20 and ev("document.querySelector('.pgrow').scrollLeft") >= s0 - 2, s0)
    aa(False)
    check('the writing is exactly as it was after every paper', doc() == d0)
    for x, half in (('ruled', False), ('grid', True), ('graph', False)):
        ev(f"S.paper='{x}';render()"); w(200); im = shot()
        check(f'{x}: a line under each writing line (126.8, 158.8, 286.8), where the writing stands', all(across(im, y) for y in (127.3, 159.3, 287.3)))
        if half: check('squared: another line half way between them', across(im, 143.3) and across(im, 271.3))
    ev("S.paper='blank';render()"); w(200); im = shot()
    check('plain: no lines', not any(across(im, y) for y in (127.3, 143.3, 159.3, 287.3)))

    # ---- per page; a new page takes the notebook's own paper
    ev("S.paper='graph';render();NB2.turn(1)"); w(900)
    check('PAGE-14 a new page takes the notebook\'s own paper, not the graph page\'s', ev('S.pg') == 1 and cls() == 'ruled')
    ev("S.paper='grid';render()"); ev("NB2.turn(-1)"); w(900)
    check('PAGE-14 a notebook mixes pages: the graph page is still graph', cls() == 'graph')
    aa()
    check('one button offers this paper for every page', pg.locator('.pgtools [data-do="paperAll"]').inner_text() == 'Graph on every page')
    pg.click('.pgtools [data-do="paperAll"]'); w(200)
    check('... and does it: both pages and the notebook', ev("[0,1].map(i=>sheetOf(book(),i).paper).join()+','+book().paper") == 'graph,graph,graph')
    check('... then the button has nothing left to offer', pg.locator('.pgtools [data-do="paperAll"]').count() == 0)
    ev("paperAll(book(),'ruled');S.paper='grid';render()"); w(100)

    # ---- PAGE-15: the rough-work line
    pg.click('.pgtools [data-do="rough"]'); w(200)
    check('PAGE-15 the rough-work line is on, and its button says so', ev("document.querySelector('.pgtools [data-do=\"rough\"]').getAttribute('aria-pressed')") == 'true' and pg.locator('#page .rgh').count() == 1)
    aa(False); ev("S.paper='blank';render()"); w(3200); im = shot(); x = int(400 * K * 2)
    col = sum(any(pink(im.getpixel((x + d, y))) for d in range(-2, 4)) for y in range(400, 1000))
    check('... a faint broken line where the right third starts', 200 < col < 560, col)
    check('... and it changes nothing that is written', doc() == d0)
    tap(400 * K + 40, 96 * K + 32 * K * 8.5); write('7'); r7 = ev("(d=>{const k=d.order[d.order.length-1];return d.blocks[k]})(NB2.state.ed.ed.doc)")
    check('... writing there is ordinary writing', r7['x'] >= 400 and r7['row'][0]['v'] == '7', r7)
    ev("NB2.act('del')"); w(80); ev('S.kb=false;S.cur=false;render()'); check('(taken off again)', len(json.loads(doc())['order']) == 2)
    check('PAGE-15 it is for this page only', ev("sheetOf(book(),1).rough") is False)

    # ---- PAGE-13: the title
    before = doc(); aa(); pg.click('.pgtools [data-do="title"]'); w(350)
    check('PAGE-13 Add a title opens a small sheet with the box ready', ev("S.sheet") == 'title' and ev("document.activeElement.id") == 'ptin' and not ev('S.panel'))
    pg.keyboard.type('Linear <b>equations</b>'); pg.click('[data-do="titleOk"]'); w(250)
    check('... the title stands on the page, as plain text', ev("document.querySelector('#page .ptitle span').textContent") == 'Linear <b>equations</b>' and pg.locator('#page .ptitle b').count() == 0)
    check('PAGE-13 the writing, line 1 with it, is exactly as it was', doc() == before)
    t, d1, sp = rect('#page .ptitle'), rect('#page .pdate'), rect('#page .rgh span')
    check('... in the header: under the date, over line 1, clear of the rough-work name', t['t'] >= d1['b'] - 1 and t['b'] <= 96 * K and t['b'] <= sp['t'] + 1, (t, d1, sp))
    tap(t['l'] + 30, (t['t'] + t['b']) / 2)
    check('a tap on the title opens it to change', ev("S.sheet") == 'title' and ev("document.querySelector('#ptin').value") == 'Linear <b>equations</b>')
    pg.fill('#ptin', 'Something else'); ev('goBack()'); w(200)
    check('Back leaves it as it was', ev('S.sheet') is None and ev('S.screen') == 'book2' and ev("sheetOf(book(),0).title") == 'Linear <b>equations</b>')
    tap(t['l'] + 30, (t['t'] + t['b']) / 2); pg.fill('#ptin', '  Simultaneous   equations,\u202e graphs and word problems for the mock exam 2027  '); pg.keyboard.press('Enter'); w(250)
    ttl = ev("sheetOf(book(),0).title"); t = rect('#page .ptitle span')
    check('Enter keeps it; spaces tidied, hidden marks dropped, at most 60 characters', ttl.startswith('Simultaneous equations, graphs and') and len(ttl) <= 60, ttl)
    check('... and a long title stays on the paper, on one line', t['r'] <= 586 * K + 1 and t['b'] <= 96 * K, t)
    tap(200, 8); ev("NB2.act('ch','9')"); y9 = ev("(d=>d.blocks[d.order[d.order.length-1]].y)(NB2.state.ed.ed.doc)")
    check('with a title, a tap beside it in the header writes on line 1, never on the title', y9 >= 96, y9)
    ev("NB2.act('up')"); w(60); ev("NB2.undo()"); w(80); ev("while(JSON.stringify(NB2.state.ed.ed.doc.blocks)!==JSON.stringify(%s.blocks)&&NB2.state.ed.ed.history.undo.length)NB2.undo()" % before); before = doc(); w(100)
    ev('S.kb=false;S.cur=false;render()')
    # the phone keyboard's box must not take the letters meant for the title
    ev("S.kb=true;S.tab='Phone';render()"); w(200); ev('openTitle()'); w(250); pg.fill('#ptin', ''); pg.keyboard.type('Indices')
    check('from the Phone tab, the title box has the phone keyboard, not the page', ev("document.activeElement.id") == 'ptin' and doc() == before)
    pg.keyboard.press('Enter'); w(200); ev("S.tab='Basic';render()")
    check('... and the title is kept', ev("sheetOf(book(),0).title") == 'Indices')

    # ---- a title is a page in use; Pages shows it all
    ev("NB2.turn(1)"); w(900); ev("setSheet(book(),1,{title:'Vectors'});render();NB2.turn(1)"); w(900)
    check('a page with only a title counts as used: the next page opens after it', ev('S.pg') == 2 and ev('book().pages.length') == 3)
    ev("NB2.pages.open()"); w(700)
    labs = ev("[...document.querySelectorAll('#pnav .pnt')].map(e=>e.getAttribute('aria-label'))")
    check('Pages names each page by its title', labs == ['Page 1: Indices', 'Page 2: Vectors', 'Page 3, open'], labs)
    kinds = ev("[...document.querySelectorAll('#pnav .pnpaper .pgcopy')].map(e=>e.className.split(' ')[2]+(e.querySelector('.ptitle')?'+t':'')+(e.querySelector('.rgh')?'+r':''))")
    check('each little page has its own paper, title and line', kinds == ['blank+t+r', 'ruled+t', 'ruled'], kinds)
    pg.click('#pnav .pnt[data-i="0"]'); w(500); pg.click('#pnav [data-pn="dup"]'); w(400)
    check('a copied page looks the same', ev("JSON.stringify([sheetOf(book(),0),sheetOf(book(),1)].map(l=>[l.paper,l.rough,l.title]))") == '[["blank",true,"Indices"],["blank",true,"Indices"]]')
    pg.click('#pnav [data-pn="del"]'); w(200); pg.click('#pnav [data-pn="delok"]'); w(400)
    pg.click('#pnav [data-pn="bin"]'); w(400)
    check('Recently deleted says its title', 'Indices' in pg.locator('#pnav .pnrow').inner_text())
    pg.click('#pnav [data-pn="restore"]'); w(400)
    check('... and it comes back with its look', ev("[sheetOf(book(),1).paper,sheetOf(book(),1).title].join()") == 'blank,Indices')
    ev("NB2.pages.close()"); w(200)

    # ---- kept: after a restart, and in a saved copy
    want = ev("JSON.stringify(book().pages.map((_,i)=>sheetOf(book(),i)))"); ev('flush()'); w(400)
    text = ev("libraryFile([book()])"); ev('closeBook()'); w(1300)
    pg.reload(); w(500); enter(pg); ev("openBook(DATA.books[0].id,0)"); w(300)
    check('STYLE-02 after a restart every page looks as it did', ev("JSON.stringify(book().pages.map((_,i)=>sheetOf(book(),i)))") == want, want)
    got = ev("(t=>{const f=JSON.parse(t);const n=cleanBook(f.books[0]);return JSON.stringify(n.pages.map((_,i)=>sheetOf(n,i)))})(%s)" % json.dumps(text))
    check('a saved copy opened again has them too', got == want, got)
    bad = ev("""(t=>{const f=JSON.parse(t),b=f.books[0];b.looks={[b.pids[0]]:{paper:'x" onload=1',rough:'yes',title:{a:1}},[b.pids[1]]:{title:'<img src=x onerror=1>'+'z'.repeat(200)},__proto__x:{title:'no'}};const n=cleanBook(b);return JSON.stringify([sheetOf(n,0),sheetOf(n,1),Object.keys(n.looks).length])})(%s)""" % json.dumps(text))
    bad = json.loads(bad)
    check('a file cannot bring in anything else: unknown paper is the notebook\'s, a title is short plain text', bad[0]['paper'] == 'ruled' and bad[0]['title'] == '' and len(bad[1]['title']) == 60 and bad[2] == 2, bad)

    # ---- a notebook from before 0.9.1, with one paper for all its pages
    ev("DATA.books.unshift(Object.assign(cleanBook({engine:2,geo:2,title:'Old',paper:'grid',pages:[emptyDoc(),emptyDoc()]})));openBook(DATA.books[0].id,1)"); w(300)
    check('an older squared notebook is squared on every page, as it was', cls() == 'grid' and ev("sheetOf(book(),0).paper") == 'grid' and ev("book().looks") is None)
    # ---- writing already in the header: no title is put over it
    ev('SHELL.openBook(DATA.books[0].id,1)'); w(1200); until(pg, OPEN); ev('S.bars=false;render()'); w(400); tap(150, 24); write('5'); ev('S.kb=false;S.cur=false;render();openTitle()'); w(200)
    check('writing at the top of the page: he is told to move it first', ev('S.sheet') is None and 'Move it down' in (ev("(document.querySelector('#nbnote')||{}).textContent") or ''))
    # ---- a dark page
    ev("DATA.pagelook='dark';S.paper='graph';setSheet(book(),1,{rough:1});render()"); w(200)
    check('a dark page draws them in its own soft colours', ev("getComputedStyle(document.querySelector('#page')).backgroundColor") == 'rgb(22, 33, 29)' and cls() == 'graph' and pg.locator('#page .rgh').count() == 1)
    check('no page errors', not errs, errs)
    b.close()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ' | '.join(fails)))
sys.exit(1 if fails else 0)
