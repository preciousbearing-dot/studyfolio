"""Keeping notebooks safe (0.7): daily copies, save a copy (export), open a saved copy (import), recently deleted,
and the notebooks of the app before 0.7 (hidden for 30 days, can be saved or brought over, then deleted).
Run: tools/build_www.sh <node_modules> && python3 tests/test_safe.py"""
import functools, http.server, json, pathlib, sys, tempfile, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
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
tmp = pathlib.Path(tempfile.mkdtemp())

OLDDB = """v=>new Promise(ok=>{const o=indexedDB.open('studyfolio');o.onupgradeneeded=()=>o.result.createObjectStore('kv');
  o.onsuccess=()=>{const t=o.result.transaction('kv','readwrite');t.objectStore('kv').put(v,'state');t.oncomplete=()=>{o.result.close();ok(1)}}})"""
OLD_THERE = "indexedDB.databases().then(l=>l.some(d=>d.name==='studyfolio'))"


def new_book(pg, title, write=('3', 'x', '+', '1')):
    """Makes a notebook from the ＋ button, writes on its first page and closes it."""
    w = pg.wait_for_timeout
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', title)
    pg.click('#shell >> text=Place on the'); w(1800)
    pg.click('#page', position={'x': 120, 'y': 150}); w(300)
    for k in write: pg.click(f'#kb [data-k="{k}"]')
    pg.evaluate('closeBook()'); w(1400)


def settings(pg):
    [pg.evaluate('SHELL.back()') for _ in range(pg.locator('#shell .sh-panel').count())]; pg.evaluate("SHELL.open('settings')"); pg.wait_for_timeout(400); pg.click('#shell .sh-sets >> text=Copies'); pg.wait_for_timeout(400)


msg = lambda pg: pg.inner_text('#shell .sh-msg') if pg.locator('#shell .sh-msg').count() else ''

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True, accept_downloads=True)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); w(500); enter(pg)
    new_book(pg, 'Ada')
    check('a fresh install has no old notebooks to show', ev('oldUntil()') == 0 and pg.locator('#shell >> text=Notebooks from the old app').count() == 0)
    ev('flush()'); w(300)

    # ---- daily copy
    pg.reload(); w(700); enter(pg)
    keys = ev('backupKeys()')
    check('opening the app keeps a daily copy', keys == ['backup:' + ev('dayKey()')])
    ev("""(async()=>{const st=db.transaction('meta','readwrite').objectStore('meta');
      for(let i=1;i<=9;i++)st.put({at:Date.now()-i*DAY_MS,books:DATA.books},'backup:2020-01-0'+i)})()"""); w(200)
    ev("(async()=>{await req(store('meta','readwrite').delete('backup:'+dayKey()));SAFE.day=null;await backupToday()})()"); w(300)
    keys = ev('backupKeys()')
    check('only the newest 7 daily copies are kept, today included', len(keys) == 7 and keys[-1] == 'backup:' + ev('dayKey()') and 'backup:2020-01-01' not in keys)
    check('the daily copy holds the whole pages, not page counts', ev("req(store('meta','readonly').get('backup:'+dayKey())).then(v=>v.books[0].pages[0].order.length)") == 1)

    # ---- reminder on Home
    check('Home reminds to save a copy when nothing was saved elsewhere', pg.locator('#shell .sh-notice.gold').count() == 1)
    pg.click('#shell .sh-notice.gold >> text=Later'); w(200)
    check('Later hides the reminder', pg.locator('#shell .sh-notice.gold').count() == 0 and ev('DATA.remindAt>0'))

    # ---- save a copy (browser: a download)
    settings(pg)
    with pg.expect_download() as d: pg.click('#shell >> text=Save a copy of all')
    f = tmp / 'copy.json'; d.value.save_as(f); w(200)
    data = json.loads(f.read_text())
    check('the copy is a StudyFolio library file', data['format'] == 'studyfolio-library' and data['version'] == 1)
    check('the copy holds the notebook and its writing', len(data['books']) == 1 and data['books'][0]['engine'] == 2 and len(data['books'][0]['pages'][0]['order']) == 1)
    check('the file name says StudyFolio and the date', d.value.suggested_filename.startswith('StudyFolio-') and d.value.suggested_filename.endswith('.json'))
    check('saving a copy is remembered and stops the reminder', ev('DATA.lastExport>0 && !remindBackup()'))
    check('settings says when the last copy was made', 'Last copy saved elsewhere: never' not in pg.inner_text('#shell'))

    # ---- open a saved copy
    with pg.expect_file_chooser() as fc: pg.click('#shell >> text=Open a saved copy')
    fc.value.set_files(str(f)); w(400)
    check('opening a copy adds the notebook as a new one', ev('DATA.books.length') == 2)
    check('nothing is overwritten and ids are new', ev('new Set(DATA.books.map(b=>b.id)).size===2'))
    check('the opened notebook has the same writing', ev('JSON.stringify(DATA.books[0].pages[0])===JSON.stringify(DATA.books[1].pages[0])'))
    check('a message says what happened', 'Opened 1 notebook' in msg(pg))
    check('it is placed on a shelf', ev('DATA.shelves.flatMap(s=>s.ids).length') == 2)

    bad = tmp / 'bad.json'; bad.write_text('{"hello": 1}')
    with pg.expect_file_chooser() as fc: pg.click('#shell >> text=Open a saved copy')
    fc.value.set_files(str(bad)); w(300)
    check('a file that is not a copy is refused with a message', ev('DATA.books.length') == 2 and 'not a StudyFolio copy' in msg(pg))
    newer = tmp / 'newer.json'; newer.write_text(json.dumps({'format': 'studyfolio-library', 'version': 9, 'books': []}))
    with pg.expect_file_chooser() as fc: pg.click('#shell >> text=Open a saved copy')
    fc.value.set_files(str(newer)); w(300)
    check('a copy from a newer app is refused', 'newer StudyFolio' in msg(pg))

    # a copy from the old app (old-style notes), with hostile parts
    hostile = {'format': 'studyfolio-library', 'version': 1, 'books': [
        {'title': '<img src=x onerror=alert(1)>', 'pages': [[
            {'x': 50, 'y': 128, 'root': [{'l': '\\href{javascript:alert(1)}{x}'}, {'l': '2'}, {'s': 'frac', 'r': [[{'l': '1'}]]}, {'s': 'evil', 'r': []}, 'junk']},
            {'x': 50, 'y': 192, 'root': [], 'latex': '\\htmlClass{x}{y}'},
            {'x': 'far', 'y': 99999, 'root': [{'l': '7'}], 'ink': 'red;background:url(x)', 'cls': 'weird'}]], 'cover': 77, 'paper': 'lava'},
        {'title': 'Engine page', 'engine': 2, 'cover': 'javascript:x', 'pages': [{'nextId': 3, 'order': ['b1'], 'blocks': {'b1': {'id': 'b1', 'x': 44, 'y': 128, 'row': [{'id': 'n1', 'type': 'tex', 'v': '\\href{javascript:alert(1)}{x}'}, {'id': 'n2', 'type': 'char', 'v': '5', 'mode': 'math'}]}}}]},
        'not a book']}
    hf = tmp / 'hostile.json'; hf.write_text(json.dumps(hostile))
    with pg.expect_file_chooser() as fc: pg.click('#shell >> text=Open a saved copy')
    fc.value.set_files(str(hf)); w(300)
    check('a hostile file: the readable notebooks are kept, the rest skipped', ev('DATA.books.length') == 4 and '1 could not be read' in msg(pg))
    olds = ev("DATA.books.find(b=>b.title.startsWith('<img'))")
    pg0 = olds['pages'][0]; txt = json.dumps(pg0)
    check('an old-style notebook comes in as a new-engine notebook', olds['engine'] == 2 and isinstance(pg0, dict) and 'order' in pg0)
    check('links and unsafe LaTeX are dropped', 'href' not in txt and 'htmlClass' not in txt and 'javascript' not in txt)
    check('the safe writing is kept (2, the fraction and the 7)', '"2"' in txt and 'frac' in txt and '"7"' in txt)
    check('positions, cover and paper are made safe', all(isinstance(bl['x'], (int, float)) and bl['y'] <= 1376 for bl in pg0['blocks'].values()) and olds['cover'] in ev('COVER_IDS') and olds['paper'] == 'ruled')
    ep = ev("DATA.books.find(b=>b.title==='Engine page')")
    check('an engine page loses unsafe parts too', 'javascript' not in json.dumps(ep) and ep['cover'] in ev('COVER_IDS'))
    ev('goBack()'); w(300); ev('goBack()'); w(400); pg.click('#shell .sh-tab:has-text("Library")'); w(600)
    check('a hostile title is shown as text, not markup', pg.locator('#shell .sh-view img').count() == 0 and '<img' in pg.inner_text('#shell .sh-view'))
    ev("openBook(DATA.books.find(b=>b.title.startsWith('<img')).id)"); w(500)
    check('the cleaned notebook opens without errors', ev('document.querySelectorAll("#page .blk").length') >= 2 and not errs and pg.locator('#page a').count() == 0)
    ev('closeBook()'); w(1400)

    # ---- delete (hold menu) goes to Recently deleted
    ev("const keep=DATA.books.find(b=>b.title==='Ada');DATA.books.filter(b=>b!==keep).forEach(b=>trashBook(b.id));DATA.trash=[];SHELL.refresh();save()"); w(300)
    bx = pg.locator('#shell .sh-view [data-book]').first.bounding_box()
    pg.mouse.move(bx['x'] + 30, bx['y'] + 40); pg.mouse.down(); w(700); pg.mouse.up(); w(500)
    check('holding a notebook opens its menu', pg.locator('#shell .sh-menu').count() == 1)
    pg.click('#shell .sh-menu >> text=Delete'); w(400)
    check('Delete asks first and offers a copy', pg.locator('#shell >> text=Save a copy of it first').count() == 1)
    pg.click('#shell .sh-bsheet .sh-cta.danger'); w(400)
    check('a deleted notebook goes to Recently deleted', ev('DATA.books.length===0 && DATA.trash.length===1') and ev('DATA.shelves.flatMap(s=>s.ids).length') == 0)
    check('its pages stay saved while it is in Recently deleted', ev("flush().then(()=>req(store('pages','readonly').getAllKeys())).then(k=>k.length)") == 1 and ev('DATA.trash[0].book.pages[0].order.length') == 1)
    settings(pg); pg.click('#shell >> text=Recently deleted'); w(400)
    pg.click('#shell .sh-panel >> text=Bring back'); w(300)
    check('it can be brought back, with its writing', ev('DATA.books.length===1 && DATA.trash.length===0 && DATA.books[0].pages[0].order.length===1'))
    check('and is on a shelf again', ev('DATA.shelves.flatMap(s=>s.ids).length') == 1)
    ev("trashBook(DATA.books[0].id); SHELL.refresh()"); w(300)
    pg.click('#shell .sh-panel >> text=Delete now'); w(300)
    check('Delete now really removes it', ev('DATA.books.length===0 && DATA.trash.length===0'))
    check('and its pages leave the page store', ev("flush().then(()=>req(store('pages','readonly').getAllKeys())).then(k=>k.length)") == 0)
    ev("DATA.trash=[{at:Date.now()-31*DAY_MS,book:{id:998,title:'old',pages:[emptyDoc()]}},{at:Date.now(),book:{id:999,title:'t',pages:[emptyDoc()]}}]; flush()"); w(300)
    pg.reload(); w(700); enter(pg)
    check('after 30 days a deleted notebook is gone for good', ev('DATA.trash.length===1 && DATA.trash[0].book.id===999'))

    # ---- bring a notebook back from a daily copy
    n = ev('DATA.books.length')
    settings(pg); pg.click('#shell >> text=Daily copies on this phone'); w(700)
    check('the daily copies are listed', pg.locator('#shell .sh-saferow').count() >= 1)
    pg.locator('#shell .sh-saferow >> text=Bring back').first.click(); w(400)
    check('a notebook comes back from a daily copy as a new notebook', ev('DATA.books.length') == n + 1 and '(copy of' in ev('DATA.books[0].title'))
    check('with its writing', ev('DATA.books[0].pages[0].order.length') == 1)
    check('no page errors', not errs)
    if errs: print(errs)
    c.close()

    # ---- the notebooks of the app before 0.7: hidden, kept 30 days, saved or brought over, then deleted
    c3 = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True, accept_downloads=True)
    p3 = c3.new_page(); e3 = []; p3.on('pageerror', lambda e: e3.append(str(e)))
    p3.goto(URL.replace('index.html', 'version.json'))
    old = {'v': 6, 'uid': 9, 'theme': 'forest', 'mode': 'dark', 'tour': 1, 'books': [
        {'id': 3, 'title': 'Old maths', 'cover': 2, 'paper': 'ruled', 'meta': {'sub': 'Mathematics'}, 'pages': [[{'id': 1, 'x': 44, 'y': 128, 'root': [{'l': '7'}, {'l': '+'}, {'s': 'frac', 'r': [[{'l': '1'}], [{'l': '2'}]]}]}]]},
        {'id': 4, 'title': 'Old physics', 'cover': 0, 'pages': [[]]}]}
    p3.evaluate(OLDDB, old)
    p3.goto(URL); enter(p3); p3.wait_for_timeout(300)
    check('old app: the shelf starts clean', p3.evaluate('DATA.books.length') == 0)
    check('old app: his look is kept (dark mode)', p3.evaluate('DATA.mode') == 'dark')
    check('old app: the old notebooks are noted with the day they were hidden', p3.evaluate('DATA.legacy.books===2 && DATA.legacy.seen>Date.now()-60000'))
    settings(p3)
    check('old app: Settings shows them with the day they go', p3.locator('#shell >> text=Notebooks from before 0.7').count() == 1)
    p3.click('#shell >> text=Notebooks from before 0.7'); p3.wait_for_timeout(400)
    with p3.expect_download() as d: p3.click('#shell >> text=Save a copy of them')
    f3 = tmp / 'old.json'; d.value.save_as(f3); od = json.loads(f3.read_text())
    check('old app: a copy of them can be saved as they were', [x['title'] for x in od['books']] == ['Old maths', 'Old physics'])
    p3.click('#shell >> text=Bring them into this app'); p3.wait_for_timeout(600)
    bk = p3.evaluate("DATA.books.find(b=>b.title==='Old maths')")
    check('old app: bringing them over adds them as new notebooks', p3.evaluate('DATA.books.length') == 2 and bk and bk['engine'] == 2)
    tx = json.dumps(bk['pages'][0])
    check('old app: the writing comes across (7, + and the fraction)', '"7"' in tx and 'frac' in tx)
    check('old app: the old notebooks are untouched', p3.evaluate(OLD_THERE) and p3.evaluate("loadOld().then(v=>v.books.length)") == 2)
    p3.evaluate('goBack();goBack()'); p3.wait_for_timeout(300)
    p3.evaluate("openBook(DATA.books.find(b=>b.title==='Old maths').id)"); p3.wait_for_timeout(500)
    check('old app: a brought-over notebook opens with its writing', p3.locator('#page .blk').count() == 1 and not e3)
    p3.evaluate('closeBook()'); p3.wait_for_timeout(1300)
    p3.evaluate('DATA.legacy.seen=Date.now()-31*DAY_MS; flush()'); p3.wait_for_timeout(300)
    p3.reload(); enter(p3); p3.wait_for_timeout(500)
    check('old app: after 30 days the old notebooks are deleted', not p3.evaluate(OLD_THERE) and p3.evaluate('DATA.legacy.gone') == 1 and p3.evaluate('oldUntil()') == 0)
    check('old app: the brought-over notebooks stay', p3.evaluate('DATA.books.length') == 2)
    check('old app: no page errors', not e3)
    if e3: print(e3)
    c3.close()

    # ---- on Android: Save uses the system save screen; Send uses the share sheet
    c2 = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True)
    c2.add_init_script('''window.__calls=[];window.__cancel=false;window.Capacitor={Plugins:{
      StudyFolioFiles:{async saveAs(o){window.__calls.push(['saveAs',o.name,o.text.length]);if(window.__cancel)throw new Error('Save canceled');return{saved:true,name:o.name}}},
      Filesystem:{async writeFile(o){window.__calls.push(['write',o.path,o.directory,o.encoding,o.data.length]);return{uri:'file:///cache/'+o.path}}},
      Share:{async share(o){window.__calls.push(['share',o.files,o.title||null]);if(window.__cancel)throw new Error('Share canceled');return{}}}}};''')
    p2 = c2.new_page(); errs2 = []; p2.on('pageerror', lambda e: errs2.append(str(e)))
    p2.goto(URL); p2.wait_for_timeout(500); enter(p2)
    new_book(p2, 'Seven', ('7',)); settings(p2)
    p2.click('#shell >> text=Save a copy of all'); p2.wait_for_timeout(300)
    calls = p2.evaluate('window.__calls')
    check('Android: Save opens the system save screen with a .json name and the whole file', len(calls) == 1 and calls[0][0] == 'saveAs' and calls[0][1].endswith('.json') and calls[0][2] > 50)
    check('Android: a written file counts as a copy and says where it went', p2.evaluate('DATA.lastExport>0') and 'Saved: ' in msg(p2))
    p2.evaluate('DATA.lastExport=0;window.__cancel=true'); p2.click('#shell >> text=Save a copy of all'); p2.wait_for_timeout(300)
    check('Android: closing the save screen is not counted as a copy', p2.evaluate('DATA.lastExport===0') and 'No copy was saved' in msg(p2))
    p2.evaluate('window.__calls=[];window.__cancel=false'); p2.click('#shell >> text=Send a copy'); p2.wait_for_timeout(300)
    calls = p2.evaluate('window.__calls')
    check('Android: Send writes the file to the app cache as text', calls[0][0] == 'write' and calls[0][2] == 'CACHE' and calls[0][3] == 'utf8' and calls[0][4] > 50)
    check('Android: then hands it to the share sheet without a title (Drive used the title as the file name)', calls[1][:2] == ['share', ['file:///cache/' + calls[0][1]]] and calls[1][2] is None and p2.evaluate('DATA.lastExport>0'))
    check('Android: no page errors', not errs2)
    b.close()

print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
