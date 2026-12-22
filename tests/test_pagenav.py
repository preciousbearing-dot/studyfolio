"""Pages (spec stage S5, part 2): the page count opens a strip of little pages where a page can be added after this one,
duplicated, moved (buttons, or held and dragged) and deleted (BOOK-07); a page with writing asks first and waits in Recently
deleted for 30 days, coming back where it was (BOOK-08); Undo in Pages takes back adding, deleting, moving and bringing back
(UNDO-09); each page keeps its own Undo while the notebook is open (UNDO-08).
Run: tools/build_www.sh <node_modules> && python3 tests/test_pagenav.py"""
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
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)

OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
RAW = """k=>new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const s=o.result.transaction(['meta','pages']);
  const r=k==='state'?s.objectStore('meta').get('state'):k==='keys'?s.objectStore('pages').getAllKeys():s.objectStore('pages').get(k);
  r.onsuccess=()=>{o.result.close();ok(JSON.parse(JSON.stringify(r.result===undefined?null:r.result)))}}})"""
PUT_STATE = """m=>new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const tx=o.result.transaction('meta','readwrite');
  tx.objectStore('meta').put(m,'state');tx.oncomplete=()=>{o.result.close();ok()}}})"""
# the first character of each page of the open notebook ('' for an empty page), in page order
TEXTS = "book().pages.map(p=>p.order.length?p.blocks[p.order[0]].row.map(n=>n.v||'').join(''):'')"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    cdp = c.new_cdp_session(pg)
    w = pg.wait_for_timeout; ev = pg.evaluate
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Pages')
    pg.click('#shell >> text=Place on the'); w(1800); until(pg, OPEN)
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(50))
    pg.click('#page', position={'x': 140, 'y': 150}); w(300)
    ev("NB2.act('tx','a')"); w(100)
    pnav = lambda: pg.locator('#pnav').count() == 1 and pg.locator('#pnav').is_visible()
    def pages_open():
        ev("S.bars=true;render()"); w(150); pg.click('.top .pgn'); w(350)
    act = lambda a: (pg.click(f'#pnav [data-pn="{a}"]'), w(350))
    live = lambda: pg.inner_text('#pnav .pnlive') if pg.locator('#pnav .pnlive').count() else ''

    # ---- BOOK-07: the page count opens Pages
    ev("S.bars=true;render()"); w(150)
    check('the page count in the bar is a button that says it shows all pages', 'Show all pages' in (pg.get_attribute('.top .pgn', 'aria-label') or ''))
    pg.click('.top .pgn'); w(350)
    check('Pages opens docked at the foot, with the keys closed', pnav() and not ev('S.kb') and pg.locator('#kb').count() == 0)
    box = pg.locator('#pnav').bounding_box()
    check('it sits at the bottom of the screen and leaves the page above in view', box and abs(box['y'] + box['height'] - 800) < 2 and box['y'] > 300)
    check('one little page, outlined as the open one, numbered 1', pg.locator('#pnav .pnt').count() == 1 and pg.locator('#pnav .pnt.cur .pnn').inner_text() == '1')
    w(300)
    check('the little page shows the writing on it', pg.locator('#pnav .pnt .pnpaper .pgcopy .blk').count() >= 1)
    check('no second caret is made (ids stay unique)', ev("document.querySelectorAll('#caret').length") == 1)
    check('the only page cannot be deleted, and says so', pg.locator('#pnav [data-pn="del"]').is_disabled() and 'at least one page' in pg.inner_text('#pnav'))
    check('Undo has nothing to take back yet', pg.locator('#pnav [data-pn="undo"]').is_disabled())

    # ---- add a page after this one; write on it; duplicate it
    act('add')
    check('Add page puts a new page after this one and opens it', ev('book().pages.length') == 2 and ev('S.pg') == 1 and ev(TEXTS)[1] == '')
    check('the strip and the count follow', pg.locator('#pnav .pnt').count() == 2 and pg.locator('#pnav .pnt.cur').get_attribute('data-i') == '1'
          and 'Page 2 of 2' in pg.inner_text('#pnav .pncount') and pg.inner_text('.top .pgn').strip() == '2 / 2')
    check('Pages stays open over the new page', pnav())
    ev("NB2.pages.close()"); w(200)
    check('it closes', not pnav() and not ev('S.pnav'))
    ev("NB2.act('tx','c')"); w(100)
    pages_open(); act('dup')
    check('Duplicate puts a copy right after and opens it', ev('book().pages.length') == 3 and ev(TEXTS) == [ev(TEXTS)[0], 'c', 'c'] and ev('S.pg') == 2)
    check('the copy has its own id and its own date', len(set(ev('book().pids'))) == 3 and len(ev('book().dates')) == 3)
    ev("book().pages[2]={nextId:3,order:['b1'],blocks:{b1:{id:'b1',x:68,y:96,row:[{id:'n2',type:'char',v:'d',mode:'text'}]}}};NB2.state.ed=null;render()"); w(250)
    t0 = ev(TEXTS)
    check('three pages: a, c, d', t0[1:] == ['c', 'd'] and t0[0] != '')

    # ---- move with the buttons, and Undo
    act('left')
    check('Move earlier moves the open page one place and keeps it open', ev(TEXTS)[1:] == ['d', 'c'] and ev('S.pg') == 1 and 'place 2' in live())
    act('undo')
    check('Undo puts it back', ev(TEXTS) == t0 and ev('S.pg') == 2)
    check('the last page cannot move later', pg.locator('#pnav [data-pn="right"]').is_disabled())

    # ---- tap a little page to open it
    pg.click('#pnav .pnt[data-i="0"]'); w(400)
    check('a tap on a little page opens that page, Pages stays open', ev('S.pg') == 0 and pnav() and pg.locator('#pnav .pnt.cur').get_attribute('data-i') == '0')
    check('the page behind is the one tapped', ev("NB2.state.ed.ed.doc===book().pages[0]"))

    # ---- hold and drag a little page (touch)
    pg.click('#pnav .pnt[data-i="2"]'); w(400)
    sb = pg.locator('#pnav .pnt[data-i="2"]').bounding_box(); s0 = pg.locator('#pnav .pnt[data-i="0"]').bounding_box()
    x0, y0 = sb['x'] + sb['width'] / 2, sb['y'] + 40
    touch('touchStart', [{'x': x0, 'y': y0}]); w(550)
    check('held, the little page lifts', pg.locator('#pnav .pnt.lift').count() == 1)
    for i in range(1, 11):
        touch('touchMove', [{'x': x0 + (s0['x'] + 10 - x0) * i / 10, 'y': y0}]); w(30)
    check('a mark shows where it will go', pg.locator('#pnav .pnmark').count() == 1)
    touch('touchEnd', []); w(450)
    check('let go before the first page, it becomes page 1 (and stays open)', ev(TEXTS)[0] == 'd' and ev('S.pg') == 0)
    act('undo')
    check('Undo puts the dragged page back', ev(TEXTS) == t0)
    sb = pg.locator('#pnav .pnt[data-i="1"]').bounding_box()
    touch('touchStart', [{'x': sb['x'] + 20, 'y': sb['y'] + 40}]); w(60)
    touch('touchMove', [{'x': sb['x'] + 60, 'y': sb['y'] + 42}]); w(500)
    touch('touchEnd', []); w(300)
    check('moving before the hold ends only scrolls: nothing moves', ev(TEXTS) == t0 and pg.locator('#pnav .pnt.lift').count() == 0)

    # ---- BOOK-08: delete safely
    pg.click('#pnav .pnt[data-i="1"]'); w(400)
    act('del')
    check('deleting a page with writing asks first', pg.locator('#pnav .pnask').count() == 1 and 'Delete page 2?' in pg.inner_text('#pnav .pnask')
          and ev('book().pages.length') == 3)
    act('keep')
    check('Keep it leaves it', ev(TEXTS) == t0 and pg.locator('#pnav .pnask').count() == 0)
    act('del'); act('delok')
    check('Delete takes it out; the next page opens in its place', ev(TEXTS) == [t0[0], 'd'] and ev('S.pg') == 1)
    check('it waits in Recently deleted with its writing', ev('book().bin.length') == 1 and ev("book().bin[0].page.blocks[book().bin[0].page.order[0]].row[0].v") == 'c'
          and 'Recently deleted (1)' in pg.inner_text('#pnav .pnbinbtn'))
    ev('flush()'); w(200)
    st = ev(RAW, 'state'); bk = [x for x in st['books'] if x['title'] == 'Pages'][0]
    check('stored: the list keeps the deleted page without its writing, the data version is 8',
          st['v'] == 8 and len(bk['bin']) == 1 and 'page' not in bk['bin'][0] and bk['pages'] == 2)
    keys = ev(RAW, 'keys')
    check('stored: its record keeps its key, so nothing is rewritten', f"{bk['id']}:{bk['bin'][0]['pid']}" in keys)
    act('undo')
    check('Undo brings a deleted page back where it was', ev(TEXTS) == t0 and ev('S.pg') == 1 and not ev('(book().bin||[]).length'))

    # an empty page goes without asking, and not into Recently deleted
    act('add')
    n0 = ev('book().pages.length')
    act('del')
    check('an empty page is deleted at once, without the question', ev('book().pages.length') == n0 - 1 and pg.locator('#pnav .pnask').count() == 0
          and not ev('(book().bin||[]).length'))
    act('undo')
    check('Undo brings the empty page back too', ev('book().pages.length') == n0)
    act('undo')
    check('and Undo again takes back the Add', ev(TEXTS) == t0)

    # ---- Recently deleted: restore after a reload
    pg.click('#pnav .pnt[data-i="1"]'); w(400); act('del'); act('delok')
    ev('flush()'); w(200)
    bid = ev('book().id')
    ev('closeBook()'); w(1300); ev('flush()'); w(200)
    pg.reload(); w(500); enter(pg)
    ev(f"SHELL.openBook({bid},0)"); until(pg, OPEN); w(400)
    check('after a restart the deleted page is still in Recently deleted, with its writing',
          ev('book().bin.length') == 1 and ev("book().bin[0].page.blocks[book().bin[0].page.order[0]].row[0].v") == 'c' and ev('book().pages.length') == 2)
    pages_open(); act('bin')
    check('Recently deleted lists it with where it was and when', pg.locator('#pnav .pnrow').count() == 1 and 'Was page 2' in pg.inner_text('#pnav .pnbin'))
    ev("goBack()"); w(250)
    check('Back from Recently deleted goes to the strip', pnav() and pg.locator('#pnav .pnstrip').count() == 1)
    act('bin'); act('restore')
    check('Restore puts it back at its place and opens it', ev(TEXTS) == t0 and ev('S.pg') == 1 and not ev('(book().bin||[]).length') and pg.locator('#pnav .pnstrip').count() == 1)
    act('undo')
    check('Undo sends it back to Recently deleted', ev('book().bin.length') == 1 and ev('book().pages.length') == 2)

    # ---- 30 days later the deleted page is gone for good
    ev('NB2.pages.close();closeBook()'); w(1300); ev('flush()'); w(200)
    st = ev(RAW, 'state')
    for x in st['books']:
        for e in x.get('bin', []): e['at'] -= 31 * 86400000
    gone = [f"{x['id']}:{e['pid']}" for x in st['books'] for e in x.get('bin', [])]
    ev(PUT_STATE, st)
    pg.reload(); w(500); enter(pg); ev('save();flush()'); w(400)
    check('after 30 days a deleted page is let go, record and all', not ev(f"(DATA.books.find(b=>b.id==={bid}).bin||[]).length")
          and gone and not [k for k in ev(RAW, 'keys') if k in gone])

    # ---- UNDO-08: each page keeps its Undo while the notebook is open
    ev(f"SHELL.openBook({bid},0)"); until(pg, OPEN); w(400)
    P0 = "JSON.stringify([book().pages[0].order,book().pages[0].blocks])"   # Undo keeps nextId moving on: compare the writing
    before = ev(P0)
    ev("NB2.act('tx','z')"); w(100)
    check('typed on page 1', ev(P0) != before)
    ev('NB2.turn(1)'); w(700); ev('NB2.turn(-1)'); w(700)
    check('turned away and back, and the page still has its Undo', ev('S.pg') == 0 and ev('NB2.state.ed.ed.history.undo.length') > 0)
    ev('NB2.undo()'); w(150)
    check('Undo still takes back the typing after a turn away and back', ev(P0) == before)
    ev('NB2.redo()'); w(150)
    pages_open(); pg.click('#pnav .pnt[data-i="1"]'); w(400); pg.click('#pnav .pnt[data-i="0"]'); w(400)
    ev('NB2.pages.close()'); w(200)
    ev('NB2.undo()'); w(150)
    check('... and after going there and back through Pages', ev(P0) == before)
    ev('closeBook()'); w(1300)
    ev(f"SHELL.openBook({bid},0)"); until(pg, OPEN); w(400)
    check('a notebook closed and opened again starts with no Undo', ev('NB2.state.ed.ed.history.undo.length') == 0)

    # ---- a tap outside closes Pages and writes nothing
    pages_open()
    check('Pages is open again over the reopened notebook', pnav())
    n = ev('JSON.stringify(book().pages)')
    pg.touchscreen.tap(200, 220); w(400)
    check('a tap on the page above closes Pages', not pnav() and not ev('S.pnav'))
    check('... and writes nothing', ev('JSON.stringify(book().pages)') == n)
    check('... and opens no keys', not ev('S.kb'))
    pages_open(); ev('goBack()'); w(250)
    check('Back closes Pages', not pnav())
    pages_open(); ev("DO.tools()"); w(300)
    check('Aa opened from Pages closes Pages', ev('S.panel') and not ev('S.pnav'))
    ev("NB2.pages.open()"); w(300)
    check('Pages opened from Aa closes Aa: never both', pnav() and not ev('S.panel'))

    check('no page errors', not errs)
    if errs: print(errs[:5])
    c.close(); b.close()

print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: {fails}'))
sys.exit(1 if fails else 0)
