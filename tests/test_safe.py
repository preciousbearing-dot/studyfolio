"""Keeping notebooks safe: daily copies, save a copy (export), open a saved copy (import), recently deleted.
Run: tools/build_www.sh <node_modules> && python3 tests/test_safe.py"""
import functools, http.server, json, pathlib, sys, tempfile, threading
from playwright.sync_api import sync_playwright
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

BACKUP_KEYS = "new Promise(r=>{const t=db.transaction('kv').objectStore('kv').getAllKeys();t.onsuccess=()=>r(t.result.filter(k=>String(k).startsWith('backup:')).sort())})"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True, accept_downloads=True)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); w(500)
    pg.click('text=Get Started'); ev('DATA.engine="classic"')
    pg.click('.fab'); pg.fill('#nb-who', 'Ada'); pg.click('text=Create notebook'); w(400)
    pg.click('#page', position={'x': 120, 'y': 150}); w(300)
    for k in ['3', 'x', '+', '1']: pg.click(f'#kb [aria-label="{k}"]')
    ev("leave(); S.kb=false; go('library')"); ev('flush()'); w(300)

    # ---- daily copy
    pg.reload(); w(700)
    keys = ev(BACKUP_KEYS)
    check('opening the app keeps a daily copy', len(keys) == 1 and keys[0] == 'backup:' + ev('dayKey()'))
    ev("""(async()=>{const tx=db.transaction('kv','readwrite').objectStore('kv');
      for(let i=1;i<=9;i++)tx.put({at:Date.now()-i*DAY_MS,books:DATA.books},'backup:2020-01-0'+i)})()"""); w(200)
    ev("(async()=>{await req(kv('readwrite').delete('backup:'+dayKey()));SAFE.day=null;await backupToday()})()"); w(300)
    keys = ev(BACKUP_KEYS)
    check('only the newest 7 daily copies are kept, today included', len(keys) == 7 and keys[-1] == 'backup:' + ev('dayKey()') and 'backup:2020-01-01' not in keys)

    # ---- reminder on the shelf
    pg.click('text=Get Started') if ev("S.screen==='splash'") else None; w(300)
    check('the shelf reminds to save a copy when nothing was saved elsewhere', pg.locator('.upd.safe').count() == 1)
    pg.click('.upd.safe >> text=Later'); w(200)
    check('Later hides the reminder', pg.locator('.upd.safe').count() == 0 and ev('DATA.remindAt>0'))

    # ---- save a copy (browser: a download)
    ev("go('settings')"); w(300)
    with pg.expect_download() as d: pg.click('text=Save a copy of all')
    f = tmp / 'copy.json'; d.value.save_as(f)
    data = json.loads(f.read_text())
    check('the copy is a StudyFolio library file', data['format'] == 'studyfolio-library' and data['version'] == 1)
    check('the copy holds the notebook and its writing', len(data['books']) == 1 and len(data['books'][0]['pages'][0]) == 1)
    check('the file name says StudyFolio and the date', d.value.suggested_filename.startswith('StudyFolio-') and d.value.suggested_filename.endswith('.json'))
    check('saving a copy is remembered and stops the reminder', ev('DATA.lastExport>0 && !remindBackup()'))
    check('settings says when the last copy was made', 'never' not in pg.inner_text('.screen'))

    # ---- open a saved copy
    with pg.expect_file_chooser() as fc: pg.click('text=Open a saved copy')
    fc.value.set_files(str(f)); w(400)
    check('opening a copy adds the notebook as a new one', ev('DATA.books.length') == 2)
    check('nothing is overwritten and ids are new', ev('new Set(DATA.books.map(b=>b.id)).size===2 && DATA.books[0].pages[0][0].id!==DATA.books[1].pages[0][0].id'))
    check('the opened notebook has the same writing', ev('JSON.stringify(DATA.books[0].pages[0][0].root)===JSON.stringify(DATA.books[1].pages[0][0].root)'))
    check('a message says what happened', 'Opened 1 notebook' in pg.inner_text('#safemsg'))

    bad = tmp / 'bad.json'; bad.write_text('{"hello": 1}')
    with pg.expect_file_chooser() as fc: pg.click('text=Open a saved copy')
    fc.value.set_files(str(bad)); w(300)
    check('a file that is not a copy is refused with a message', ev('DATA.books.length') == 2 and 'not a StudyFolio copy' in pg.inner_text('#safemsg'))
    newer = tmp / 'newer.json'; newer.write_text(json.dumps({'format': 'studyfolio-library', 'version': 9, 'books': []}))
    with pg.expect_file_chooser() as fc: pg.click('text=Open a saved copy')
    fc.value.set_files(str(newer)); w(300)
    check('a copy from a newer app is refused', 'newer StudyFolio' in pg.inner_text('#safemsg'))

    hostile = {'format': 'studyfolio-library', 'version': 1, 'books': [
        {'title': '<img src=x onerror=alert(1)>', 'pages': [[
            {'x': 50, 'y': 128, 'root': [{'l': '\\href{javascript:alert(1)}{x}'}, {'l': '2'}, {'s': 'frac', 'r': [[{'l': '1'}]]}, {'s': 'evil', 'r': []}, 'junk']},
            {'x': 50, 'y': 192, 'root': [], 'latex': '\\htmlClass{x}{y}'},
            {'x': 'far', 'y': 99999, 'root': [{'l': None, 't': 'k'}], 'ink': 'red;background:url(x)', 'cls': 'weird'}]], 'cover': 77, 'paper': 'lava'},
        'not a book']}
    hf = tmp / 'hostile.json'; hf.write_text(json.dumps(hostile))
    with pg.expect_file_chooser() as fc: pg.click('text=Open a saved copy')
    fc.value.set_files(str(hf)); w(300)
    nb = ev('DATA.books[0]')
    check('a hostile file: the readable notebook is kept, the rest skipped', ev('DATA.books.length') == 3 and '1 could not be read' in pg.inner_text('#safemsg'))
    root0 = nb['pages'][0][0]['root']
    check('links and unknown shapes are dropped, fractions get both parts', root0 == [{'l': '2'}, {'s': 'frac', 'r': [[{'l': '1'}], []]}])
    check('a block with unsafe LaTeX is dropped', len(nb['pages'][0]) == 2)
    blk = nb['pages'][0][1]
    check('positions, colours, styles, cover and paper are made safe', blk['x'] == 44 and blk['y'] == 1376 and 'ink' not in blk and 'cls' not in blk and nb['cover'] == 5 and nb['paper'] == 'ruled')
    ev("go('library')"); w(300)
    check('a hostile title is shown as text, not markup', pg.locator('.shelf img').count() == 0 and '<img' in pg.inner_text('.shelf'))
    ev('openBook(DATA.books[0].id)'); w(500)
    check('the cleaned notebook opens without errors', ev('document.querySelectorAll(".blk").length') == 2 and not errs and pg.locator('#page a').count() == 0)
    ev("go('library')"); w(300)

    # ---- delete goes to Recently deleted
    box = pg.locator('[data-open]').first.bounding_box(); pg.mouse.move(box['x'] + 30, box['y'] + 30); pg.mouse.down(); w(800); pg.mouse.up(); w(200)
    check('holding a cover offers to save a copy of it', pg.locator('.sheet >> text=Save a copy of it').count() == 1)
    pg.click('text=Delete notebook'); w(300)
    check('a deleted notebook goes to Recently deleted', ev('DATA.books.length===2 && DATA.trash.length===1'))
    ev("go('settings')"); w(300); pg.click('text=Recently deleted (1)'); w(200)
    pg.click('.sheet >> text=Bring back'); w(200)
    check('it can be brought back', ev('DATA.books.length===3 && DATA.trash.length===0'))
    ev("trashBook(DATA.books[0].id); render()"); pg.click('text=Done') if pg.locator('.sheet').count() else None
    ev("S.sheet='trash'; render()"); w(100); pg.click('.sheet >> text=Delete forever'); w(200)
    check('Delete forever really removes it', ev('DATA.books.length===2 && DATA.trash.length===0'))
    ev("DATA.trash=[{at:Date.now()-31*DAY_MS,book:DATA.books[1]},{at:Date.now(),book:{id:999,title:'t',pages:[[]]}}]; flush()"); w(200)
    pg.reload(); w(700)
    check('after 30 days a deleted notebook is gone for good', ev('DATA.trash.length===1 && DATA.trash[0].book.id===999'))

    # ---- bring a notebook back from a daily copy
    ev("S.screen='settings'; render()"); w(200); n = ev('DATA.books.length')
    pg.click('text=Daily copies'); w(600)
    check('the daily copies are listed', pg.locator('.sheet .safe-row').count() >= 1)
    pg.locator('.sheet >> text=Bring back').first.click(); w(400)
    check('a notebook comes back from a daily copy as a new notebook', ev('DATA.books.length') == n + 1 and '(copy of' in ev('DATA.books[0].title'))
    check('no page errors', not errs)
    if errs: print(errs)

    # ---- on Android: Save uses the system save screen; Send uses the share sheet
    c2 = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True)
    c2.add_init_script('''window.__calls=[];window.__cancel=false;window.Capacitor={Plugins:{
      StudyFolioFiles:{async saveAs(o){window.__calls.push(['saveAs',o.name,o.text.length]);if(window.__cancel)throw new Error('Save canceled');return{saved:true,name:o.name}}},
      Filesystem:{async writeFile(o){window.__calls.push(['write',o.path,o.directory,o.encoding,o.data.length]);return{uri:'file:///cache/'+o.path}}},
      Share:{async share(o){window.__calls.push(['share',o.files,o.title||null]);if(window.__cancel)throw new Error('Share canceled');return{}}}}};''')
    p2 = c2.new_page(); errs2 = []; p2.on('pageerror', lambda e: errs2.append(str(e)))
    p2.goto(URL); p2.wait_for_timeout(500); p2.click('text=Get Started')
    p2.evaluate("const b=createBook(newNb());b.pages[0].push(blk(44,128,[ch('7')]));go('settings')"); p2.wait_for_timeout(200)
    p2.click('text=Save a copy of all'); p2.wait_for_timeout(300)
    calls = p2.evaluate('window.__calls')
    check('Android: Save opens the system save screen with a .json name and the whole file', len(calls) == 1 and calls[0][0] == 'saveAs' and calls[0][1].endswith('.json') and calls[0][2] > 50)
    check('Android: a written file counts as a copy and says where it went', p2.evaluate('DATA.lastExport>0') and 'Saved: ' in p2.inner_text('#safemsg'))
    p2.evaluate('DATA.lastExport=0;window.__cancel=true'); p2.click('text=Save a copy of all'); p2.wait_for_timeout(300)
    check('Android: closing the save screen is not counted as a copy', p2.evaluate('DATA.lastExport===0') and 'No copy was saved' in p2.inner_text('#safemsg'))
    p2.evaluate('window.__calls=[];window.__cancel=false'); p2.click('text=Send a copy'); p2.wait_for_timeout(300)
    calls = p2.evaluate('window.__calls')
    check('Android: Send writes the file to the app cache as text', calls[0][0] == 'write' and calls[0][2] == 'CACHE' and calls[0][3] == 'utf8' and calls[0][4] > 50)
    check('Android: then hands it to the share sheet without a title (Drive used the title as the file name)', calls[1][:2] == ['share', ['file:///cache/' + calls[0][1]]] and calls[1][2] is None and p2.evaluate('DATA.lastExport>0'))
    check('Android: no page errors', not errs2)
    b.close()

print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
