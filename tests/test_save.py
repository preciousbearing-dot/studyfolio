"""Saving safely (spec stage S5, part 1): the newest save wins (SAVE-03), a library from a newer app is only shown (SAVE-05),
no two notebooks share an id (SAVE-07), a full phone keeps the work and says so with Save a copy (SAVE-09, A11Y-05), the save
dot (SAVE-13), each page's place and cursor come back while zoom does not (STYLE-02), and five forced restarts in the middle
of a save leave no duplicate notebook or page (EDGE-19).
Run: tools/build_www.sh <node_modules> && python3 tests/test_save.py"""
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

note = lambda t, y=96: {'nextId': 3, 'order': ['b1'], 'blocks': {'b1': {'id': 'b1', 'x': 68, 'y': y, 'row': [{'id': 'n2', 'type': 'char', 'v': t, 'mode': 'text'}]}}}
BOOK = lambda i, title, n: {'id': i, 'title': title, 'engine': 2, 'pages': n, 'dates': ['1/12/2026'] * n, 'last': 0, 'cover': 'forest', 'paper': 'ruled',
                            'leaves': 40, 'made': 1, 'used': 1, 'meta': {'who': '', 'sub': 'Mathematics', 'cls': 'SS2', 'date': '1/12/2026'}}
PUT = """([m,p])=>new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onupgradeneeded=()=>{o.result.createObjectStore('meta');o.result.createObjectStore('pages')};
  o.onsuccess=()=>{const tx=o.result.transaction(['meta','pages'],'readwrite');tx.objectStore('meta').put(m,'state');const ps=tx.objectStore('pages');ps.clear();
  for(const [k,d] of p)ps.put(d,k);tx.oncomplete=()=>{o.result.close();ok()}}})"""
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
RAW = """k=>new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const s=o.result.transaction(['meta','pages']);
  const r=k==='state'?s.objectStore('meta').get('state'):k==='keys'?s.objectStore('pages').getAllKeys():s.objectStore('pages').get(k);
  r.onsuccess=()=>{o.result.close();ok(JSON.parse(JSON.stringify(r.result===undefined?null:r.result)))}}})"""


def new_book(pg, title, write=('3', 'x', '+', '1')):
    """Makes a notebook from the ＋ button and writes on its first page (it stays open)."""
    w = pg.wait_for_timeout
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', title)
    pg.click('#shell >> text=Place on the'); w(1800)
    pg.click('#page', position={'x': 120, 'y': 150}); w(300)
    for k in write: pg.click(f'#kb [aria-label="{k}"]'); w(40)


def fresh(b):
    c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True, accept_downloads=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(500); enter(pg)
    return c, pg, errs


with sync_playwright() as p:
    b = p.chromium.launch()
    c, pg, errs = fresh(b); w = pg.wait_for_timeout; ev = pg.evaluate
    new_book(pg, 'Saving')
    bid = ev("book().id")
    ev('flush()'); w(200)
    key0 = ev(f"pageKey(DATA.books.find(b=>b.id==={bid}),0)")
    stored = lambda: (ev(RAW, key0) or {}).get('blocks', {}).get('b1', {}).get('row', [{}])[0].get('v')
    set_text = lambda t: ev(f"(()=>{{const b=DATA.books.find(b=>b.id==={bid});b.pages[0]={json.dumps(note(t))}}})()")

    # ---- SAVE-13: the dot beside the page count
    ev("S.bars=true;render()"); w(150)
    check('the bar shows a save dot that says saved', ev("document.querySelector('#savedot')?.dataset.st") == 'saved'
          and 'saved' in (ev("document.querySelector('#savedot').getAttribute('aria-label')") or '').lower())
    ev("S.bars=false;render()")
    pg.click('#page', position={'x': 120, 'y': 260}); w(250)
    pg.click('#kb [aria-label="7"]'); w(30)
    check('a change turns the dot to saving at once', ev("SAVE_ST") == 'saving')
    ev('flush()'); w(100)
    check('once written the dot says saved again', ev("SAVE_ST") == 'saved')
    ev("closeBook()"); w(1300); ev('flush()')

    # ---- SAVE-03: an older write held back can never land after a newer one
    ev("STORE_TEST.delay=500")
    set_text('old'); ev("(window.P1=flush(),1)")          # takes 'old' now, then waits 500 ms before writing it
    ev("STORE_TEST.delay=0")
    set_text('new'); ev("(window.P2=flush(),1)")
    ev("Promise.all([P1,P2])"); w(100)
    check('the newest save wins over an older one that was held back', stored() == 'new')
    n0 = ev("STORE_TEST.puts"); ev('flush()'); ev('flush()')
    check('saving again with nothing changed writes no page', ev("STORE_TEST.puts") == n0 and stored() == 'new')
    ev("(flush(),flush(),flush(),1)"); w(300)
    check('saves asked for together are one write, in order', stored() == 'new' and ev("SAVE_ST") == 'saved')

    # ---- SAVE-09 + A11Y-05: a full phone
    ev("STORE_TEST.fail=50")
    ev(f"SHELL.openBook({bid},0)"); until(pg, OPEN); w(300)
    pg.click('#page', position={'x': 120, 'y': 330}); w(250)
    pg.click('#kb [aria-label="9"]'); w(30)
    ev('flush()'); w(150)
    bar = lambda: pg.inner_text('#savebar') if pg.locator('#savebar').count() else ''
    check('a failed save shows a lasting bar saying it is not saved and why', 'Not saved' in bar() and 'full' in bar())
    check('the bar says the work is safe while the app is open, and offers Save a copy', 'safe while the app stays open' in bar() and 'Save a copy' in bar())
    check('the dot says not saved', ev("SAVE_ST") == 'failed' and ev("document.querySelector('#savedot')?.dataset.st") in ('failed', None))
    check('the writing is kept in the app', '9' in json.dumps(ev("book().pages[0]")))
    check('nothing claims it was saved', stored() == 'new')
    pg.click('#kb [aria-label="8"]'); w(300)
    check('writing on keeps the warning (never reports success)', ev("SAVE_ST") == 'failed' and 'Not saved' in bar())
    w(1500)
    check('the bar is still there a while later', 'Not saved' in bar())
    pg.click('#savebar [data-sv="hide"]'); w(100)
    check('Hide folds the bar into a small pill', ev("document.querySelector('#savebar').classList.contains('min')") and 'Save a copy' not in bar())
    pg.click('#savebar button'); w(100)
    check('a tap on the pill opens it again', 'Save a copy' in bar())
    with pg.expect_download() as dl:
        pg.click('#savebar [data-sv="copy"]')
    w(400)
    check('Save a copy makes the file from the work in the app', dl.value.suggested_filename.endswith('.json') and 'Copy made' in bar())
    saved = json.loads(pathlib.Path(dl.value.path()).read_text())
    check('the copy holds the unsaved writing', '9' in json.dumps(saved))
    ev("STORE_TEST.fail=0")
    pg.click('#savebar [data-sv="retry"]'); w(400)
    check('once a write goes through the bar goes and the dot says saved', not bar() and ev("SAVE_ST") == 'saved')
    check('and the writing is on the phone', '9' in json.dumps(ev(RAW, key0)))

    # ---- STYLE-02: each page keeps its place and cursor; the app-wide look comes back; zoom does not
    ev("DATA.flip='off';DATA.fs=22;save()")
    big = {'nextId': 3, 'order': ['b1'], 'blocks': {'b1': {'id': 'b1', 'x': 68, 'y': 1280, 'row': [{'id': 'n2', 'type': 'char', 'v': 'z', 'mode': 'text'}]}}}
    pg.click('#page', position={'x': 200, 'y': 400}); w(250)
    pg.click('#kb [aria-label="5"]'); w(60)
    cur1 = ev("NB2.state.ed.ed.cursor")
    ev("S.kb=false;render()"); w(200)
    ev("document.querySelector('#stage').scrollTop=90"); w(300)
    top1 = ev("document.querySelector('#stage').scrollTop")
    check('the first page can be scrolled', top1 > 40)
    ev("NB2.turn(1)"); w(400)
    ev(f"NB2.leave();book().pages[1]={json.dumps(big)};render()"); w(300)
    ev("document.querySelector('#stage').scrollTop=30"); w(300)
    top2 = ev("document.querySelector('#stage').scrollTop")
    ev("NB2.turn(-1)"); w(400)
    check('turning back, page 1 is where it was left', abs(ev("document.querySelector('#stage').scrollTop") - top1) <= 2)
    ev("NB2.turn(1)"); w(400)
    check('and page 2 where it was left', abs(ev("document.querySelector('#stage').scrollTop") - top2) <= 2)
    ev("NB2.turn(-1)"); w(400)
    ev("S.z=2"); ev("closeBook()"); w(1300); ev('flush()'); w(200)
    pg.reload(); w(500); enter(pg)
    ev(f"SHELL.openBook({bid})"); until(pg, OPEN); w(300)
    check('after a restart the page opens where it was left', abs(ev("document.querySelector('#stage').scrollTop") - top1) <= 2)
    check('with the cursor where it was', ev("NB2.state.ed.ed.cursor") == cur1)
    check('zoom is not remembered (D-17)', ev("S.z") == 1)
    check('size and page turn are remembered app-wide', ev("DATA.fs") == 22 and ev("DATA.flip") == 'off')
    ev("NB2.turn(1)"); w(400)
    check('page 2 too, after the restart', abs(ev("document.querySelector('#stage').scrollTop") - top2) <= 2)
    ev("closeBook()"); w(1300); ev('flush()')

    # ---- EDGE-19: five forced restarts in the middle of a save
    for i in range(5):
        ev(f"SHELL.openBook({bid},0)"); until(pg, OPEN); w(300)
        pg.click('#page', position={'x': 120, 'y': 420 + 20 * i}); w(200)
        pg.click('#kb [aria-label="1"]'); w(20)
        ev("(flush(),1)")
        pg.reload(); w(300); enter(pg)
    ids = ev("DATA.books.map(b=>b.id).concat(DATA.trash.map(t=>t.book.id))")
    check('five restarts in the middle of a save: no notebook twice', len(ids) == len(set(ids)) and ev("DATA.books.filter(b=>b.title==='Saving').length") == 1)
    check('no page twice, and every page record belongs to a page', ev("DATA.books.every(b=>new Set(b.pids).size===b.pids.length&&b.pids.length===b.pages.length)")
          and sorted(map(str, ev(RAW, 'keys'))) == sorted(ev("DATA.books.concat(DATA.trash.map(t=>t.book)).flatMap(b=>b.pids.map(x=>b.id+':'+x))")))
    check('no page errors (main)', not errs)
    if errs: print(errs[:5])
    c.close()

    # ---- SAVE-07: two notebooks with one id (a damaged list) are parted, each with its own pages
    c, pg, errs = fresh(b); w = pg.wait_for_timeout; ev = pg.evaluate
    ev("canSave=false")
    state = {'v': 7, 'books': [BOOK(5, 'First', 1), BOOK(5, 'Second', 1)], 'shelves': [], 'uid': 3, 'trash': [], 'tour': 1}
    ev(PUT, [state, [['5:0', note('a')]]])
    pg.reload(); w(500); enter(pg)
    ids = ev("DATA.books.map(b=>b.id)")
    check('two notebooks with one id get one each', len(set(ids)) == 2 and 5 in ids)
    check('both keep their writing, neither shares the other\'s page', ev("DATA.books.every(b=>b.pages[0].blocks.b1.row[0].v==='a')") and ev("DATA.books[0].pages[0]!==DATA.books[1].pages[0]"))
    check('the id counter is above every id in use', ev("DATA.uid>Math.max(...DATA.books.map(b=>b.id))"))
    ev('flush()'); w(200)
    check('each is saved under its own id', len([k for k in ev(RAW, 'keys') if str(k).endswith(':0')]) == 2)
    check('no page errors (ids)', not errs)
    c.close()

    # ---- SAVE-05: a library written by a newer StudyFolio is shown, never written
    c, pg, errs = fresh(b); w = pg.wait_for_timeout; ev = pg.evaluate
    ev("canSave=false")
    state = {'v': 99, 'books': [BOOK(9, 'From the future', 1)], 'shelves': [], 'uid': 10, 'trash': [], 'tour': 1, 'future': {'x': 1}}
    ev(PUT, [state, [['9:0', note('f')]]])
    pg.reload(); w(500); enter(pg)
    bar = lambda: pg.inner_text('#savebar') if pg.locator('#savebar').count() else ''
    check('a newer library opens read only, and the bar says so and what to do', 'Read only' in bar() and 'Update the app' in bar() and 'Check for an update' in bar())
    check('its notebooks are there to read', ev("DATA.books.length") == 1 and ev("DATA.books[0].pages[0].blocks.b1.row[0].v") == 'f')
    ev("SHELL.openBook(9,0)"); until(pg, OPEN); w(300)
    pg.click('#page', position={'x': 120, 'y': 300}); w(300)
    check('a tap does not open the keys, and says why', not ev("S.kb") and 'read only' in (pg.inner_text('#nbnote') if pg.locator('#nbnote').count() else '').lower())
    ev("NB2.act('tx','q')"); w(100)
    check('a change made anyway is taken back at once', ev("book().pages[0].blocks.b1.row[0].v") == 'f' and 'q' not in json.dumps(ev("NB2.state.ed.ed.doc")))
    ev("S.bars=true;render()"); w(100)
    check('the dot says read only', ev("document.querySelector('#savedot')?.dataset.st") == 'ro')
    ev("book().title='Renamed';save();flush()"); ev("closeBook()"); w(1300); ev("flush()"); w(200)
    raw = ev(RAW, 'state')
    check('nothing is ever written over it', raw['v'] == 99 and raw['books'][0]['title'] == 'From the future' and raw.get('future') == {'x': 1}
          and ev(RAW, '9:0')['blocks']['b1']['row'][0]['v'] == 'f')
    check('no daily copy is made from it', not [k for k in ev("backupKeys()")])
    check('no page errors (read only)', not errs)
    if errs: print(errs[:5])
    c.close()
    b.close()

print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: {fails}'))
sys.exit(1 if fails else 0)
