"""Engine lab (P2): drawing, caret, ink-on-line, nesting and speed, checked on what is actually drawn.
Run tools/ci_web.sh (or tools/build_www.sh) first. Phone-sized browser; the speed test uses a 4x slowed CPU as a rough stand-in
for the phone (the real number comes from the phone itself, via the Speed test button)."""
import functools, http.server, json, os, pathlib, random, threading, io
from playwright.sync_api import sync_playwright
from sfenter import enter
from PIL import Image

WWW = pathlib.Path(__file__).resolve().parent.parent / 'build' / 'www'
SHOTS = os.environ.get('SHOTS') or '/tmp'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(WWW)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
failed = []


def check(name, ok, extra=''):
    print(('ok   ' if ok else 'FAIL ') + name + (' ' + str(extra) if extra != '' else ''))
    if not ok:
        failed.append(name)


RECT = "e=>{const r=e.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom}}"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 360, 'height': 780}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/lab.html')
    pg.evaluate('document.fonts.ready')
    pg.wait_for_timeout(500)
    carets = lambda: pg.evaluate("document.querySelectorAll('#caret').length")
    check('lab loads without errors', not errs, errs)

    # ---- one caret, always ----
    check('one caret at start', carets() == 1)

    # ---- slanted fraction: the numerator belongs to the slash ----
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('3 [slanted] 5 ▶ 6')")
    sl = pg.query_selector('.sl')
    nu, sg, de = (sl.query_selector(s) for s in ('.nu', '.sg', '.de'))
    n, s_, d = nu.evaluate(RECT), sg.evaluate(RECT), de.evaluate(RECT)
    check('slanted: numerator sits against the top of the slash', -4 <= n['r'] - s_['l'] <= 6 and (n['t'] + n['b']) / 2 < (s_['t'] + s_['b']) / 2, (n, s_))
    check('slanted: denominator sits against the foot of the slash', -6 <= d['l'] - s_['r'] <= 4 and d['t'] > (s_['t'] + s_['b']) / 2 - 4, (d, s_))
    # the numerator must not drift with font or text size
    for font in ('Patrick Hand', 'Caveat', 'Inter', 'Kalam'):
        pg.click(f'button[data-font="{font}"]'); pg.wait_for_timeout(250)
        sl = pg.query_selector('.sl'); nu, sg = sl.query_selector('.nu'), sl.query_selector('.sg')
        n, s_ = nu.evaluate(RECT), sg.evaluate(RECT)
        check(f'slanted: numerator stays on the slash in {font}', -4 <= n['r'] - s_['l'] <= 6 and (n['t'] + n['b']) / 2 < (s_['t'] + s_['b']) / 2, (round(n['r'] - s_['l'], 1)))

    # ---- text on the rule, bar above it ----
    pg.click('button[data-font="Kalam"]'); pg.wait_for_timeout(250)
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('1 2 [frac] 5 ▶ + 4')")
    pg.wait_for_timeout(200)
    page = pg.query_selector('#page').evaluate(RECT)
    rule = page['t'] + 128 + 30.8
    fr = pg.query_selector('.fr'); bar, den = fr.query_selector('.bar').evaluate(RECT), fr.query_selector('.de').evaluate(RECT)
    check('fraction: bar floats above the rule', bar['b'] <= rule - 2, (round(bar['b'] - rule, 1)))
    check('fraction: denominator hangs below the rule', den['b'] > rule + 8, (round(den['b'] - rule, 1)))
    pr = pg.query_selector('.blk > .row > .pr').evaluate(RECT)
    check('text baseline is on the rule', abs(pr['t'] - rule) < 1.0, round(pr['t'] - rule, 2))

    # ink sits on top of the blue line: every dark pixel without the ruling is still dark with it
    def shot():
        return Image.open(io.BytesIO(pg.screenshot(clip={'x': 0, 'y': page['t'] + 96 - pg.evaluate("document.querySelector('#stage').scrollTop"), 'width': 360, 'height': 300}))).convert('L')
    pg.evaluate("document.querySelector('#caret').style.visibility='hidden'")
    A = shot()
    pg.add_style_tag(content='#page:after{display:none!important}'); pg.wait_for_timeout(100)
    B = shot()
    bad = sum(1 for i, (a, c) in enumerate(zip(A.get_flattened_data() if hasattr(A,'get_flattened_data') else A.getdata(), B.get_flattened_data() if hasattr(B,'get_flattened_data') else B.getdata())) if c < 110 and a > 140)
    check('ink is never struck through by the rules', bad == 0, bad)

    # ---- air around signs; none for a sign that only marks a number ----
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('3 + 5 = − 2')")
    g = pg.evaluate("""()=>{const c=[...document.querySelectorAll('.blk > .row > [data-id]')].map(e=>e.getBoundingClientRect());
      return{plus:[c[1].left-c[0].right,c[2].left-c[1].right],eq:c[3].left-c[2].right,minusSign:c[5].left-c[4].right}}""")
    check('signs: air on both sides of +', g['plus'][0] >= 3 and g['plus'][1] >= 3, g)
    check('signs: air before =', g['eq'] >= 3, g)
    check('signs: a sign on a number (= −2) stays tight to it', g['minusSign'] < 2.5, g)

    # ---- numerator sits close on the bar, about as close as the denominator ----
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('8 [frac] 6')")
    pg.evaluate("document.querySelector('#caret').style.visibility='hidden'")
    fb = pg.query_selector('.fr').bounding_box()
    pg2c = Image.open(io.BytesIO(pg.screenshot(clip={'x': fb['x'] - 2, 'y': fb['y'] - 3, 'width': fb['width'] + 4, 'height': fb['height'] + 6}))).convert('L')
    W_, H_ = pg2c.size; px = pg2c.load()
    cnt = [sum(1 for x in range(W_) if px[x, y] < 140) for y in range(H_)]
    by = max(range(H_), key=lambda y: cnt[y]); ink = [y for y in range(H_) if cnt[y]]
    up = [y for y in ink if y < by - 2]; dn = [y for y in ink if y > by + 2]
    gap_n, gap_d = (by - max(up)) / 2, (min(dn) - by) / 2
    check('fraction: numerator ink within 4 px of the bar', gap_n <= 4, gap_n)
    check('fraction: numerator no further from the bar than the denominator + 1 px', gap_n <= gap_d + 1, (gap_n, gap_d))

    # ---- caret follows the slot ----
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('1 [frac] 2')")
    c = pg.query_selector('#caret').evaluate(RECT); de = pg.query_selector('.fr > .de').evaluate(RECT)
    check('caret is inside the denominator', de['l'] - 2 <= c['l'] <= de['r'] + 3 and de['t'] - 2 <= (c['t'] + c['b']) / 2 <= de['b'] + 2, (c, de))
    check('active slot is filled', pg.evaluate("document.querySelectorAll('.on').length") == 1)
    pg.evaluate("lab.keys('▲')")
    nu = pg.query_selector('.fr > .nu').evaluate(RECT); c = pg.query_selector('#caret').evaluate(RECT)
    bar = pg.query_selector('.fr > .bar').evaluate(RECT)
    check('caret moves up into the numerator', nu['t'] - 6 <= (c['t'] + c['b']) / 2 <= nu['b'] + 6 and (c['t'] + c['b']) / 2 < bar['t'], (c, nu, bar))

    # ---- three levels: every child inside its parent, no overlaps between rows of a fraction ----
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('1 [frac] 2 [frac] 4 [frac] 5 ▶ ▶ ▶ + 7')")
    ok = pg.evaluate("""()=>{const bad=[];document.querySelectorAll('.fr').forEach(f=>{
      const r=x=>x.getBoundingClientRect(), nu=f.querySelector(':scope>.nu'), ba=f.querySelector(':scope>.bar'), de=f.querySelector(':scope>.de');
      if(r(nu).bottom>r(ba).top+1.5||r(de).top<r(ba).bottom-1.5)bad.push('rows');
      [nu,de].forEach(s=>s.querySelectorAll('.fr').forEach(i=>{const a=r(i),o=r(s);if(a.left<o.left-1||a.right>o.right+1)bad.push('inside')}))});return bad}""")
    check('nesting: rows of every fraction are clean and children stay inside', not ok, ok)
    check('nesting: three stacked fractions drawn', pg.evaluate("document.querySelectorAll('.fr').length") == 3)

    # ---- samples: no two notes overlap ----
    pg.evaluate("lab.samples()"); pg.wait_for_timeout(300)
    rects = pg.evaluate("[...document.querySelectorAll('.blk')].map(e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]})")
    ov = [(i, j) for i in range(len(rects)) for j in range(i + 1, len(rects))
          if rects[i][0] < rects[j][2] and rects[j][0] < rects[i][2] and rects[i][1] < rects[j][3] - 1 and rects[j][1] < rects[i][3] - 1]
    check('samples: no notes overlap', not ov, ov)
    check('one caret after samples', carets() == 1)
    pg.screenshot(path=f'{SHOTS}/lab_samples.png')

    # ---- taps ----
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('1 2 3 4')")
    box = pg.query_selector('.blk .c:nth-of-type(2)').evaluate(RECT)
    pg.mouse.click(box['l'] + 1, (box['t'] + box['b']) / 2)
    c = pg.query_selector('#caret').evaluate(RECT)
    check('tap on a digit puts the caret before it', abs(c['l'] - box['l']) < 3, (c, box))
    check('tap leaves one caret', carets() == 1)
    pg.mouse.click(250, 400)
    check('tap in free space: one caret, free', carets() == 1 and pg.evaluate("document.querySelector('#caret').classList.contains('free')"))

    # ---- random keys, taps and undo: one caret, valid document, no errors ----
    rnd = random.Random(7)
    toks = list('0123456789xyz+−=') + ['sel', 'sel', '▶', '◀', '▲', '▼', '[frac]', '[slanted]', '[mixed]', '[root]', '[nroot]', '[paren]', '^', '_', '⌫', '⌫', '◀', '▶', '▲', '▼', 'undo', 'redo']
    pg.evaluate("lab.clear()")
    probs = []
    for i in range(300):
        if rnd.random() < 0.05:
            pg.mouse.click(rnd.randint(40, 340), rnd.randint(150, 600))
        else:
            pg.evaluate("t=>lab.press(t)", rnd.choice(toks))
        st = pg.evaluate("""async()=>{const v=await import('./engine/check.js');const e=lab.ed.ed;const c=document.querySelector('#caret').getBoundingClientRect(),p=lab.page.getBoundingClientRect();
          return{n:document.querySelectorAll('#caret').length,v:v.validateDoc(e.doc).concat(v.checkCursor(e.doc,e.cursor)),sn:e.stats.safetyNet,inb:c.left>=p.left-2&&isFinite(c.left)&&isFinite(c.top)&&c.top>=p.top-30&&c.bottom<=p.bottom+30}}""")
        if st['n'] != 1 or st['v'] or st['sn'] or not st['inb']:
            probs.append((i, st)); break
    check('300 random keys and taps: one caret, valid, caret on the page', not probs and not errs, probs or errs)

    # ---- speed (slowed CPU) ----
    cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    rep = pg.evaluate("lab.bench()")
    print('speed test (4x slower CPU):', json.dumps(rep))
    check('speed: typical keypress under 16 ms at 4x slower CPU', rep['workTypicalMs'] < 16, rep['workTypicalMs'])
    check('speed: slow keypress under 50 ms at 4x slower CPU', rep['workSlowMs'] < 50, rep['workSlowMs'])
    check('speed test ends with one caret', rep['carets'] == 1)

    # ---- page behaviours (P2b) ----
    pg.evaluate("lab.clear(); lab.at(40,128)")
    check('P2b: an empty spot shows only the caret (no outline)', pg.evaluate("document.querySelectorAll('.blk').length") == 0 and carets() == 1)
    pg.evaluate("lab.keys('1')")
    w1 = pg.query_selector('.blk.act').evaluate(RECT)
    check('P2b: after the first character the dashed outline appears', pg.evaluate("getComputedStyle(document.querySelector('.blk.act')).outlineStyle") == 'dashed')
    pg.evaluate("lab.keys('2 3 4 5 6')"); w2 = pg.query_selector('.blk.act').evaluate(RECT)
    check('P2b: the outline grows as you type', (w2['r'] - w2['l']) > (w1['r'] - w1['l']) + 20, (w1, w2))
    pg.evaluate("lab.keys('▶')")
    check('P2b: stepping out of the note leaves free space and no outline', pg.evaluate("lab.ed.ed.cursor.free===true && document.querySelectorAll('.blk.act').length")==0 and carets()==1)
    pg.evaluate("lab.keys('▶ ▶')"); x0 = pg.evaluate("lab.ed.ed.cursor.x"); pg.evaluate("lab.keys('▶')")
    check('P2b: free space is walked in small steps', pg.evaluate("lab.ed.ed.cursor.x") - x0 == 6)
    pg.evaluate("lab.keys('◀ ◀ ◀ ◀ ◀ ◀')")
    check('P2b: walking back into the note enters it', pg.evaluate("!lab.ed.ed.cursor.free") and carets() == 1)
    # press and hold -> bar; drag -> moves; one undo puts it back
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('7 8 9'); lab.at(40,224); lab.keys('1')")
    bb = pg.query_selector('.blk').bounding_box(); start_y = pg.evaluate("lab.ed.ed.doc.blocks[lab.ed.ed.doc.order[0]].y")
    pg.mouse.move(bb['x'] + 8, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(520)
    check('P2b: press and hold picks the note and shows Move / Select / Duplicate / Delete', pg.evaluate("document.querySelectorAll('.blk.pick').length")==1 and pg.is_visible('#bar') and pg.inner_text('#bar').replace(chr(10),' ').count('Delete')==1)
    pg.mouse.move(bb['x'] + 8, bb['y'] + 70, steps=6); pg.mouse.up(); pg.wait_for_timeout(100)
    end_y = pg.evaluate("lab.ed.ed.doc.blocks[lab.ed.ed.doc.order[0]].y")
    check('P2b: dragging after holding moves the note onto a ruled row', end_y != start_y and (end_y - 96) % 32 == 0, (start_y, end_y))
    pg.evaluate("lab.closeBar(); lab.press('undo')")
    check('P2b: one undo puts the note back', pg.evaluate("lab.ed.ed.doc.blocks[lab.ed.ed.doc.order[0]].y") == start_y)
    # duplicate and delete from the bar
    pg.evaluate("lab.openBar(lab.ed.ed.doc.order[0])"); pg.click('#bar [data-a=dup]'); pg.wait_for_timeout(100)
    check('P2b: Duplicate makes a copy and picks it', pg.evaluate("lab.ed.ed.doc.order.length")==3 and pg.evaluate("document.querySelectorAll('.blk.pick').length")==1)
    pg.click('#bar [data-a=del]'); pg.wait_for_timeout(100)
    check('P2b: Delete removes the picked note', pg.evaluate("lab.ed.ed.doc.order.length")==2 and not pg.is_visible('#bar') and carets()==1)
    pg.evaluate("lab.press('undo')"); check('P2b: undo brings the deleted note back', pg.evaluate("lab.ed.ed.doc.order.length")==3)
    # select a note, wrap it in a fraction; select and delete
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('1 2 3'); lab.openBar(lab.ed.ed.doc.order[0])"); pg.click('#bar [data-a=select]'); pg.wait_for_timeout(100)
    check('P2b: Select highlights the whole note', pg.evaluate("document.querySelectorAll('.selected').length")==3)
    pg.evaluate("lab.keys('[frac]')")
    check('P2b: the fraction key wraps the selection into a numerator', pg.evaluate("document.querySelectorAll('.fr > .nu .c').length")==3 and carets()==1)
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('4 5 6 sel ◀ ◀')")
    check('P2b: the sel key extends a selection with the arrows', pg.evaluate("document.querySelectorAll('.selected').length")==2)
    pg.evaluate("lab.keys('⌫')"); check('P2b: backspace deletes the selection', pg.evaluate("lab.ed.ed.doc.blocks[lab.ed.ed.doc.order[0]].row.length")==1)
    pg.evaluate("lab.keys('⌫')"); check('P2b: emptying a note removes it and leaves only the caret', pg.evaluate("lab.ed.ed.doc.order.length")==0 and carets()==1 and pg.evaluate("document.querySelectorAll('.blk').length")==0)

    # ---- saving (P3): type, flush, reload -> the page comes back; damage -> previous version; old-notes check is read only ----
    pg.evaluate("lab.ready")
    pg.evaluate("lab.clear(); lab.at(40,128); lab.keys('1 2 [frac] 5 ▶ + x ^ 2')"); pg.evaluate("lab.flush()")
    before = pg.evaluate("JSON.stringify(lab.ed.ed.doc.order.map(i=>lab.ed.ed.doc.blocks[i].row))")
    pg.reload(); pg.evaluate("document.fonts.ready"); pg.evaluate("lab.ready"); pg.wait_for_timeout(300)
    after = pg.evaluate("JSON.stringify(lab.ed.ed.doc.order.map(i=>lab.ed.ed.doc.blocks[i].row))")
    check('saved page is restored after reload', before == after and pg.evaluate("document.querySelectorAll('.fr').length") == 1 and carets() == 1, (before[:80], after[:80]))
    # a second save, then damage the current record directly in the database
    pg.evaluate("lab.keys('▶ ▶ + 7')"); pg.evaluate("lab.flush()")
    pg.evaluate('''async()=>{const s=lab.store;const r=await s.get('pages','lab/p1');r.blocks[0].row[0].v='ZZ';await s.apply([{op:'put',store:'pages',key:'lab/p1',value:r}])}''')
    pg.reload(); pg.evaluate("document.fonts.ready"); pg.evaluate("lab.ready"); pg.wait_for_timeout(300)
    info = pg.evaluate("lab.loadInfo")
    check('damaged page opens from the previous version and says so', info['source'] == 'previous' and info['notice'] and carets() == 1, info)
    check('the damaged copy is kept', pg.evaluate("lab.store.keys('quarantine').then(k=>k.length)") == 1)
    pg.evaluate("lab.saver.flush()")
    # old notes check: no database -> nothing created; with a database -> report, database untouched
    pg.evaluate("indexedDB.deleteDatabase('studyfolio')"); pg.wait_for_timeout(200)
    pg.click('#bOld'); pg.wait_for_timeout(300)
    check('old notes check with no notebooks says so and creates nothing', 'No notebooks found' in pg.inner_text('#report') and not pg.evaluate("indexedDB.databases().then(l=>l.some(d=>d.name==='studyfolio'))"))
    pg.evaluate('''async()=>{await new Promise((ok,no)=>{const o=indexedDB.open('studyfolio',1);o.onupgradeneeded=()=>o.result.createObjectStore('kv');o.onsuccess=()=>{const db=o.result;const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put({books:[{id:1,title:'Old',pages:[[{id:1,x:40,y:128,root:[{s:'frac',r:[[{l:'1'}],[{l:'2'}]]},{l:'+'},{l:'\\pi'}]},{id:2,x:40,y:160,latex:'\\frac{1}{2'}]]}]},'state');tx.oncomplete=()=>{db.close();ok()}}})}''')
    snap = pg.evaluate('''()=>new Promise(ok=>{const o=indexedDB.open('studyfolio');o.onsuccess=()=>{const r=o.result.transaction('kv').objectStore('kv').get('state');r.onsuccess=()=>{o.result.close();ok(JSON.stringify(r.result))}}})''')
    pg.click('#bOld'); pg.wait_for_timeout(400)
    rep = pg.inner_text('#report')
    snap2 = pg.evaluate('''()=>new Promise(ok=>{const o=indexedDB.open('studyfolio');o.onsuccess=()=>{const r=o.result.transaction('kv').objectStore('kv').get('state');r.onsuccess=()=>{o.result.close();ok(JSON.stringify(r.result))}}})''')
    check('old notes check reports notes and kinds', 'notes: 2' in rep and 'kept whole: 1' in rep and 'kept as LaTeX in part: 1' in rep, rep)
    check('old notes check does not change the notebooks', snap == snap2)
    pg.click('#bExport'); pg.wait_for_timeout(300)
    check('export makes a file text', 'Export of the lab page' in pg.inner_text('#report'))
    pg.click('#bImport'); pg.wait_for_timeout(300)
    check('import test makes a copy', 'Imported as a new copy' in pg.inner_text('#report'), pg.inner_text('#report'))
    check('no page errors while saving', not errs, errs)

    # ---- reached from Settings inside the app, and Back returns to Settings ----
    pg.evaluate("indexedDB.deleteDatabase('studyfolio')"); pg.wait_for_timeout(200)  # the fixture above is not a full notebook
    pg2 = ctx.new_page(); e2 = []
    pg2.on('pageerror', lambda e: e2.append(str(e)))
    pg2.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); enter(pg2)
    pg2.evaluate("go('settings')"); pg2.wait_for_timeout(200)
    pg2.click('[data-go="lab"]'); pg2.wait_for_timeout(800)
    fr = pg2.frame_locator('#labframe')
    check('Settings opens the Engine lab', fr.locator('#page').count() == 1 and not e2, e2)
    pg2.evaluate("goBack()"); pg2.wait_for_timeout(300)
    check('Back from the lab returns to Settings', pg2.evaluate("S.screen") == 'settings')
    b.close()

print('\nFAILED: ' + ', '.join(failed) if failed else '\nALL PASSED')
raise SystemExit(1 if failed else 0)
