"""Pages keep their identity (spec BOOK-02, stage S0): each page is stored under its own id, never under its place,
and notebooks saved by 0.7.3 (records '<book>:0', '<book>:1', ...) open with every page, without a record being rewritten.
Run: tools/build_www.sh <node_modules> && python3 tests/test_pages.py"""
import functools, http.server, pathlib, threading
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

KEYS = """new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const r=o.result.transaction('pages').objectStore('pages').getAllKeys();
  r.onsuccess=()=>{o.result.close();ok(r.result.map(String).filter(k=>k.startsWith('7:')).sort())}}})"""
note = lambda t: {'nextId': 3, 'order': ['b1'], 'blocks': {'b1': {'id': 'b1', 'x': 34, 'y': 96, 'row': [{'id': 'n2', 'type': 'char', 'v': t, 'mode': 'text'}]}}}

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 393, 'height': 851}, has_touch=True, is_mobile=True)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); enter(pg)

    # ---- a library as 0.7.3 saved it: the list says how many pages, the pages are keyed by their place
    ev("canSave=false")                     # the running app must not write its own list over the one put in below
    old = {'v': 7, 'books': [{'id': 7, 'title': 'Old maths', 'engine': 2, 'pages': 3, 'dates': ['1/12/2026'] * 3, 'last': 2, 'cover': 'forest', 'paper': 'ruled', 'leaves': 40, 'made': 1, 'used': 1, 'meta': {'who': '', 'sub': 'Mathematics', 'cls': 'SS2', 'date': '1/12/2026'}}],
           'shelves': [], 'uid': 8, 'trash': [], 'tour': 1}
    ev("""([m,p])=>new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const tx=o.result.transaction(['meta','pages'],'readwrite');
      tx.objectStore('meta').put(m,'state');const ps=tx.objectStore('pages');ps.clear();p.forEach((d,i)=>ps.put(d,'7:'+i));
      tx.oncomplete=()=>{o.result.close();ok()}}})""", [old, [note('one'), note('two'), note('three')]])
    pg.reload(); enter(pg)
    bk = lambda: ev("DATA.books.find(b=>b.id===7)")
    text = lambda i: ev(f"DATA.books.find(b=>b.id===7).pages[{i}].blocks.b1?.row[0].v")
    check('a 0.7.3 notebook opens with all three pages in order', [text(i) for i in range(3)] == ['one', 'two', 'three'])
    ev('flush()'); w(300)
    check('its pages keep their old records: nothing is rewritten or renamed', ev(KEYS) == ['7:0', '7:1', '7:2'])
    check('the saved list now holds the page ids', ev("""new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const r=o.result.transaction('meta').objectStore('meta').get('state');
      r.onsuccess=()=>{o.result.close();ok(r.result.books[0].pids)}}})""") == ['0', '1', '2'])

    # ---- the wider page (PAGE-11, SAVE-16): opening a 0.7.3 notebook moves every note 34 to the right, once
    check('before it is opened the notebook is not marked as widened', bk().get('geo') is None and ev("DATA.books.find(b=>b.id===7).pages[1].blocks.b1.x") == 34)
    ev("openBook(7,2)"); w(400)
    check('opening it moves its notes to the 600-wide page (34 -> 68), on every page', [ev(f"DATA.books.find(b=>b.id===7).pages[{i}].blocks.b1.x") for i in range(3)] == [68, 68, 68] and bk().get('geo') == 2)
    ev("closeBook()"); w(600); ev("openBook(7,2)"); w(400)
    check('opening it again moves nothing', ev("DATA.books.find(b=>b.id===7).pages[0].blocks.b1.x") == 68)
    check('a saved copy keeps the mark, so a copy brought back is not moved twice',
          ev("(()=>{const r=importText(JSON.stringify({format:'studyfolio-library',version:1,books:[DATA.books.find(b=>b.id===7)]}));const n=r.added[0];return [n.geo,NB2.widen(n),n.pages[0].blocks.b1.x]})()") == [2, False, 68])
    check('a note in the old margin comes to the writing edge (68)', ev("(()=>{const b={pages:[{nextId:3,order:['b1'],blocks:{b1:{id:'b1',x:6,y:96,row:[]}}}]};NB2.widen(b);return b.pages[0].blocks.b1.x})()") == 68)

    # ---- a new page gets a new id; the old pages keep theirs
    ev("book().pages[2]=JSON.parse(JSON.stringify(book().pages[2]));NB2.turn(1)"); w(700)
    ev('flush()'); w(300)
    check('turning past the last page adds a page with a new id', ev(KEYS) == ['7:0', '7:1', '7:2', '7:p3'] and bk()['pids'] == ['0', '1', '2', 'p3'])

    # ---- moving pages (BOOK-07, later) only reorders ids: no record changes its key
    ev("const b=DATA.books.find(b=>b.id===7);[b.pages[0],b.pages[2]]=[b.pages[2],b.pages[0]];[b.pids[0],b.pids[2]]=[b.pids[2],b.pids[0]];save()")
    ev('flush()'); w(300)
    check('reordering pages keeps every record key', ev(KEYS) == ['7:0', '7:1', '7:2', '7:p3'])
    ev("closeBook()"); w(600); pg.reload(); enter(pg)
    check('after a restart the reordered pages come back in their new order', [text(i) for i in range(3)] == ['three', 'two', 'one'])

    # ---- a damaged id list is rebuilt from the places, never loses a page
    ev("canSave=false")
    ev("""()=>new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const tx=o.result.transaction('meta','readwrite'),s=tx.objectStore('meta'),r=s.get('state');
      r.onsuccess=()=>{const m=r.result;m.books.find(b=>b.id===7).pids=['x','x',5];s.put(m,'state')};tx.oncomplete=()=>{o.result.close();ok()}}})""")
    pg.reload(); enter(pg)
    check('a damaged id list is rebuilt from the stored pages, none lost', bk()['pids'] == ['0', '1', '2', 'p3'] and text(0) == 'one')
    check('no page errors', not errs)
    if errs: print(errs)
    b.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
raise SystemExit(1 if fails else 0)
