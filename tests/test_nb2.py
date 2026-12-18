"""Notebooks on the new engine (js/nb2.js): writing with the app's keyboard, the hold menu, pages, undo, Back, saving,
safe copies, and pixel checks that the writing stands on the blue lines.
Run: tools/build_www.sh <node_modules> && python3 tests/test_nb2.py"""
import functools, http.server, io, json, os, pathlib, sys, tempfile, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
from PIL import Image
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
shots = os.environ.get('SHOTS')
fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)
tmp = pathlib.Path(tempfile.mkdtemp())

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 393, 'height': 851}, has_touch=True, is_mobile=True, accept_downloads=True)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); w(500)
    shot = lambda n: shots and pg.screenshot(path=f'{shots}/{n}.png')
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(60))
    keys = lambda *ls: [k(l) for l in ls]
    doc = lambda: ev('NB2.state.ed.ed.doc')
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})

    # ---- every writing style draws digits at the same height (his recording, 18 Dec: Caveat and Patrick Hand were smaller)
    hs = ev("""async()=>{const o={};for(const f of ["Kalam","Patrick Hand","Caveat","Inter"]){await document.fonts.load(`100px '${f}'`);
      const c=document.createElement('canvas').getContext('2d');c.font=`100px '${f}'`;o[f]=c.measureText('0123456789').actualBoundingBoxAscent}return o}""")
    check('digits are the same height in every writing style (within 4%)', max(hs.values()) / min(hs.values()) < 1.04)
    if max(hs.values()) / min(hs.values()) >= 1.04: print(hs)
    enter(pg)
    # a notebook is made from the ＋ button, flies off the shelf and opens
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.click('#shell >> text=Place on the'); w(1800)
    check('the notebook opens on the new-engine page', ev("S.screen==='book2' && book().engine===2 && !Array.isArray(book().pages[0])"))
    check('the shell steps aside while the page is open', ev("document.querySelector('#shell .sh-view')===null && !document.querySelector('#app').hidden"))
    check('no old editor is drawn on it', pg.locator('#page .katex, #page math-field').count() == 0)

    # ---- writing
    pg.click('#page', position={'x': 120, 'y': 170}); w(300)
    check('a tap opens the keys with the free cursor showing', ev('S.kb') and pg.locator('#page #caret').is_visible())
    check('no phone-keyboard tab on the new engine', pg.locator('#kb [data-tab="Phone"]').count() == 0)
    keys('3', 'x', 'a⁄b', '4', '▶', '+', '2', '=', '7')
    d = doc(); bl = d['blocks'][d['order'][0]]
    check('a note with a fraction is written', [n['type'] for n in bl['row']] == ['frac', 'char', 'char', 'char', 'char'])
    check('the fraction key took 3x as the numerator', [n['v'] for n in bl['row'][0]['num']] == ['3', 'x'] and bl['row'][0]['den'][0]['v'] == '4')
    check('the page is stored in the notebook as you type', ev('book().pages[0].order.length') == 1 and ev('book().pages[0]===NB2.state.ed.ed.doc'))
    k('↵ next line'); keys('x', 'x²', '−', '5', 'x', '+', '6', '=', '0')
    d = doc(); n2 = d['blocks'][d['order'][1]]
    check('next line starts under the fraction, clear of its denominator', n2['y'] == bl['y'] + 64 and n2['x'] == bl['x'])
    check('x² is a power on x', n2['row'][0].get('sup') == [{'id': n2['row'][0]['sup'][0]['id'], 'type': 'char', 'v': '2', 'mode': 'math'}])
    k('↵ next line'); keys('√', '2', '5', '▶', '=', '5')
    d = doc(); n3 = d['blocks'][d['order'][2]]
    check('next line after a plain line is the very next row', n3['y'] == n2['y'] + 32)
    check('a square root with 25 inside', n3['row'][0]['type'] == 'root' and len(n3['row'][0]['rad']) == 2)
    shot('nb2_written')

    # ---- keys the engine cannot do yet are greyed out, not broken
    pg.click('#kb [data-tab="Algebra"]'); w(200)
    off = ev('[...document.querySelectorAll("#kb .k.off")].map(b=>b.getAttribute("aria-label"))')
    check('matrix and column keys are greyed out', '2×2 matrix' in off and 'column' in off)
    check('greek letters, ≤ and subscripts are available', ev('[...document.querySelectorAll("#kb .k:not(.off)")].map(b=>b.getAttribute("aria-label"))').count('xₙ') == 1 and '\\le' not in off)
    pg.click('#kb [data-tab="Calculus"]'); w(150)
    before = len(doc()['order'])
    pg.click('#kb .k.off >> nth=0', force=True); w(100)
    check('a greyed key does nothing', len(doc()['order']) == before and not errs)
    pg.click('#kb [data-tab="Basic"]'); w(150)

    # ---- fraction formats from holding the fraction key
    pg.click('#page', position={'x': 60, 'y': 600}); w(200)
    fk = pg.locator('#kb [aria-label="a⁄b"]').bounding_box()
    pg.mouse.move(fk['x'] + 10, fk['y'] + 10); pg.mouse.down(); w(600)
    check('holding the fraction key offers the three formats', pg.locator('#fpop button').count() == 3)
    pg.click('#fpop [aria-label="Slanted"]'); w(200); keys('3', '▶', '4')
    d = doc(); sl = d['blocks'][d['order'][-1]]
    check('the slanted format writes a slanted fraction', sl['row'][0]['type'] == 'frac' and sl['row'][0]['form'] == 'slanted')
    k('⌫'); k('⌫'); k('⌫'); k('⌫')
    check('backspace takes it all away and the empty note disappears', len(doc()['order']) == 3)

    # ---- undo and redo from the tools bar
    pg.click('#page', position={'x': 60, 'y': 700}); w(200); keys('9', '9')
    n = len(doc()['order']); pg.click('.tools [data-do="undo"]'); w(100)
    check('undo removes the last typing', len(doc()['order']) == n - 1)
    pg.click('.tools [data-do="redo"]'); w(100)
    check('redo puts it back', len(doc()['order']) == n)

    # ---- press and hold a note: the menu
    see = lambda i: (ev(f"document.querySelectorAll('#page .blk')[{i}].scrollIntoView({{block:'center'}})"), w(150))
    see(1); nb = pg.locator('#page .blk').nth(1).bounding_box()
    touch('touchStart', [{'x': nb['x'] + 10, 'y': nb['y'] + 8}]); w(600); touch('touchEnd', []); w(250)
    check('holding a note shows Move, Select, Duplicate and Delete', pg.locator('#nbbar').is_visible() and pg.locator('#nbbar button').count() == 4)
    ev('window.__back=null')
    pg.click('#nbbar [data-a="dup"]'); w(200)
    check('Duplicate adds a copy two rows lower', len(doc()['order']) == n + 1)
    pg.click('#nbbar [data-a="del"]'); w(200)
    check('Delete removes the copy', len(doc()['order']) == n and pg.locator('#nbbar').is_hidden())
    # drag a note to move it
    ids_before = doc()['order']; y0 = doc()['blocks'][ids_before[2]]['y']
    see(2); nb = pg.locator('#page .blk').nth(2).bounding_box(); x, y = nb['x'] + 10, nb['y'] + 8
    touch('touchStart', [{'x': x, 'y': y}]); w(600)
    for i in range(1, 7): touch('touchMove', [{'x': x, 'y': y + i * 12}]); w(30)
    touch('touchEnd', []); w(300)
    y1 = doc()['blocks'][ids_before[2]]['y']
    check('hold and drag moves a note down onto a row', y1 > y0 and (y1 - 96) % 32 == 0)
    pg.click('.tools [data-do="undo"]'); w(100)
    check('moving is one undo step', doc()['blocks'][ids_before[2]]['y'] == y0)

    # ---- the writing stands on the blue lines (pixels)
    ev("S.kb=false;S.bars=false;render();document.querySelector('#stage').scrollTop=0"); w(300)
    shot('nb2_page')
    png = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    def lowest_ink(el_index):
        r = pg.locator('#page .blk').nth(el_index).bounding_box()
        lo = None
        for yy in range(int(r['y']), int(r['y'] + r['height']) + 1):
            for xx in range(int(r['x']), int(r['x'] + r['width'])):
                R, G, B = png.getpixel((xx, yy))
                if B > 60 and R < 90 and G < 90: lo = yy; break
        return lo
    rule = lambda y: ev(f"(()=>{{const p=document.querySelector('#page').getBoundingClientRect();const k=p.width/360;return p.top+({y}+30.8)*k}})()")
    lo = lowest_ink(1)  # the line x² − 5x + 6 = 0 (no descenders)
    ry = rule(doc()['blocks'][doc()['order'][1]]['y'])
    check(f'ink stands on the blue line (lowest ink {lo}, line {ry:.1f})', lo is not None and abs(lo - ry) <= 3)

    # ---- pages
    ev("S.bars=true;render()"); w(150); pg.click('[data-do="next"]'); w(300)
    check('next page opens a new empty page', ev('S.pg===1 && book().pages.length===2 && NB2.state.ed.ed.doc.order.length===0'))
    pg.click('[data-do="next"]') if ev('S.bars') else None; w(200)
    check('no third page after an empty one', ev('book().pages.length') == 2)
    ev('S.bars=true;render()'); pg.click('[data-do="prev"]'); w(300)
    check('previous page shows the writing again', ev('S.pg===0') and pg.locator('#page .blk').count() == n)
    # a sideways swipe turns the page
    pg.mouse.move(300, 400); pg.mouse.down(); pg.mouse.move(200, 405, steps=6); pg.mouse.move(150, 405, steps=4); pg.mouse.up(); w(300)
    check('a swipe to the left turns to the next page', ev('S.pg') == 1)
    ev('NB2.turn(-1)'); w(200)
    # next line at the foot of the page continues on the next page
    pg.click('#page', position={'x': 120, 'y': 600}); w(200)
    ev("NB2.state.ed.setCursor({free:true,x:44,y:1376})"); keys('1'); k('↵ next line'); keys('2')
    check('next line at the bottom continues on the next page', ev('S.pg===1 && NB2.state.ed.ed.doc.order.length===1 && S.kb'))

    # ---- the free cursor walks under notes (his 18 Dec recording: it jumped into the note above, and could not step down)
    cur = lambda: ev('NB2.state.ed.ed.cursor')
    def walk_under(label, fmt, rows):
        ev("NB2.state.ed.setCursor({free:true,x:44,y:%d})" % (416 if fmt == 'Slanted' else 608))
        keys('3', '×')
        fk = pg.locator('#kb [aria-label="a⁄b"]').bounding_box()
        pg.mouse.move(fk['x'] + 10, fk['y'] + 10); pg.mouse.down(); w(600)
        pg.click(f'#fpop [aria-label="{fmt}"]'); w(200); keys('4', '▶', '3')
        d = doc(); note = d['blocks'][d['order'][-1]]; below = note['y'] + 32 * rows
        k('▼')
        c = cur()
        check(f'{label}: down from inside the note steps out to the first clear row below it', c.get('free') and c['y'] == below)
        ev("NB2.state.ed.setCursor({free:true,x:200,y:%d})" % below)
        for _ in range(40): k('◀')
        c = cur()
        check(f'{label}: walking left under the note stays under it', c.get('free') and c['y'] == below and c['x'] <= 40)
        ev("NB2.state.ed.setCursor({free:true,x:200,y:%d})" % note['y'])
        inside = False
        for _ in range(40):
            k('◀')
            if not cur().get('free'): inside = True; break
        check(f'{label}: walking left on its own row still enters it', inside)
    walk_under('slanted fraction', 'Slanted', 1)
    walk_under('stacked fraction', 'Stacked', 2)
    ev('NB2.turn(-1)'); w(200)

    # ---- Back closes one layer at a time
    pg.click('#page', position={'x': 200, 'y': 900}); w(200)
    see(0); nb = pg.locator('#page .blk').nth(0).bounding_box(); touch('touchStart', [{'x': nb['x'] + 6, 'y': nb['y'] + 8}]); w(600); touch('touchEnd', []); w(200)
    ev('goBack()'); w(150)
    check('Back closes the hold menu first', pg.locator('#nbbar').is_hidden() and ev('S.kb'))
    ev('goBack()'); w(150)
    check('then the keys', not ev('S.kb') and ev("S.screen==='book2'"))
    ev('goBack()'); w(300)
    check('then closes the notebook back to Home', ev("S.screen==='home'")); w(1400)
    check('the notebook lands back on the shelf (no flight left over)', pg.locator('#shell .sh-fly').count() == 0 and pg.locator('#shell .sh-view').count() == 1)

    # ---- saved: survives a restart
    count = len(ev('DATA.books.find(b=>b.engine===2).pages[0].order'))
    ev('flush()'); w(300); pg.reload(); w(800)
    enter(pg)
    pg.click('#shell >> text=Open page'); w(1700)
    check('after a restart the notebook reopens from Home with its notes', ev("S.screen==='book2'") and pg.locator('#page .blk').count() == count)
    check('each page is its own record in the store', ev('''new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const r=o.result.transaction('pages').objectStore('pages').getAllKeys();r.onsuccess=()=>{o.result.close();ok(r.result.length)}}})''') == ev('book().pages.length'))

    # ---- a damaged page is repaired, the original kept
    ev("closeBook()"); w(1400)
    ev("const bk=DATA.books.find(b=>b.engine===2);bk.pages[0]={nextId:2,order:['b1','zz'],blocks:{b1:{id:'b1',x:'far',y:128,row:[{id:'n9',type:'char',v:'5',mode:'math'},{type:'weird'}]}}};bk.last=0;render()")
    pg.click('#shell >> text=Open page'); w(1700)
    bk = ev('book()')
    check('a damaged page opens repaired, with a message', pg.locator('#nbnote').count() == 1 and len(bk['pages'][0]['order']) == 1 and isinstance(bk['pages'][0]['blocks'][bk['pages'][0]['order'][0]]['x'], (int, float)))
    check('the damaged original is kept with the notebook', len(bk.get('quarantine', [])) == 1)

    # ---- safe copies include new-engine notebooks
    ev("closeBook()"); w(1400)
    pg.click('#shell [aria-label="Settings"]'); w(500)
    with pg.expect_download() as dl: pg.click('text=Save a copy of all')
    f = tmp / 'c.json'; dl.value.save_as(f); data = json.loads(f.read_text())
    eb = [x for x in data['books'] if x.get('engine') == 2]
    check('a copy holds the new-engine notebook and its pages', len(eb) == 1 and 'order' in eb[0]['pages'][0])
    with pg.expect_file_chooser() as fc: pg.click('text=Open a saved copy')
    fc.value.set_files(str(f)); w(400)
    check('opening the copy brings it back as a new-engine notebook', ev('DATA.books.filter(b=>b.engine===2).length') == 2)
    ev("goBack()"); w(400); ev("openBook(DATA.books.filter(b=>b.engine===2)[0].id)"); w(500)
    check('and it opens with its writing', ev("S.screen==='book2'") and pg.locator('#page .blk').count() >= 1)
    check('no page errors', not errs)
    if errs: print(errs)
    b.close()

print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
