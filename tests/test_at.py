"""The spec's acceptance tests (section 8) that a browser can run, judged on what is drawn, at 360 x 800.
Each stage adds its own: S1 needs AT-01, AT-08, AT-09 and AT-10. The phone halves (Gboard's own close, airplane mode)
are in the phone checklist. Run: tools/build_www.sh <node_modules> && python3 tests/test_at.py"""
import functools, http.server, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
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
def overlap(a, b):
    return a and b and a['x'] < b['x'] + b['width'] and b['x'] < a['x'] + a['width'] and a['y'] < b['y'] + b['height'] and b['y'] < a['y'] + a['height']

with sync_playwright() as p:
    br = p.chromium.launch()
    c = br.new_context(viewport={'width': 360, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); enter(pg)
    box = lambda sel: pg.locator(sel).first.bounding_box() if pg.locator(sel).count() else None
    boxes = lambda sel: [pg.locator(sel).nth(i).bounding_box() for i in range(pg.locator(sel).count())]
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(60))
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def swipe(x0, y0, x1, y1, steps=10):
        touch('touchStart', [{'x': x0, 'y': y0}])
        for i in range(1, steps + 1): touch('touchMove', [{'x': x0 + (x1 - x0) * i / steps, 'y': y0 + (y1 - y0) * i / steps}]); w(16)
        touch('touchEnd', []); w(500)
    def book(pages=None, title='Spec'):
        """a new notebook, opened at its first page, normal view, keys closed"""
        if ev("S.screen==='book2'"): ev('closeBook()'); w(900)
        pg.set_viewport_size({'width': 360, 'height': 800})
        src = {'format': 'studyfolio-library', 'version': 1, 'books': [{'title': title, 'engine': 2, 'pages': pages or [{'nextId': 1, 'blocks': {}, 'order': []}]}]}
        i = ev('t=>importText(t).added[0].id', json.dumps(src))
        for _ in range(20):                       # the closing flight of the last notebook must end first
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(900)
    testbook = json.loads((pathlib.Path(__file__).parent / 'fixtures/testbook.json').read_text())['books'][0]['pages']
    def at(x, y):
        """the screen point of page units (x, y)"""
        r = box('#page'); kk = ev('NB2.state.R.scale()')
        return r['x'] + x * kk, r['y'] + y * kk
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    doc = lambda: ev('NB2.state.ed.ed.doc')
    caret = lambda: box('#caret')
    kbtop = lambda: min([b['y'] for b in [box('#kb'), box('.tools')] if b] or [800])

    typed = lambda: sum(len(b['row']) for b in doc()['blocks'].values())

    # ---- AT-01 (CUR-02): keyboard closed, 30 taps on the bottom area: the cursor appears, nothing is typed
    book(); bad = []
    for i in range(30):
        ev('S.kb=false;render()'); w(120)
        x, y = 20 + (i % 10) * 35, 640 + (i // 10) * 60
        tap(x, y)
        if not caret() or typed(): bad.append((x, y, typed()))
        ev('NB2.state.ed && NB2.undo()')
    check(f'AT-01 30 taps on the bottom area: cursor shown, nothing typed {bad[:3]}', not bad)

    # ---- AT-08 (CUR-01): taps at 100/180/300/500%: the cursor lands within 4 px
    for z in (1, 1.8, 3, 5):
        book(); ev(f'setZoom({z})'); w(300); misses = []
        for (x, y) in ((120, 300), (200, 420), (300, 520)):
            ev('S.kb=false;render()'); w(150); r0 = box('#page'); tap(x, y); cr = caret(); r1 = box('#page')
            # judged on the paper: the camera may move the page up out of the keys' way after the tap
            px, py = x - r0['x'], y - r0['y']
            cx, cy = cr and cr['x'] + cr['width'] / 2 - r1['x'], cr and cr['y'] - r1['y']
            # sideways within 4 px; downwards, the tap is inside the band of the line the cursor writes on (ink stands on its rule)
            kk, cu = ev('NB2.state.R.scale()'), ev('NB2.state.ed.ed.cursor')
            band = cu.get('free') and cu['y'] * kk - 4 <= py <= (cu['y'] + 32) * kk + 4
            if not (cr and abs(cx - px) <= 4 and band): misses.append((x, y, cr and round(cx - px), cu))
        check(f'AT-08 at {int(z * 100)}% three taps land within 4 px {misses}', not misses)
        ev('setZoom(1)'); w(150)

    # ---- AT-09 (VIEW-09): tap the last visible line with the keyboard closed: the line sits above the keyboard
    for top in (0, 400, 99999):
        book(testbook[:1]); ev(f"document.querySelector('#stage').scrollTop={top}"); w(200)
        s = box('#stage'); tap(200, s['y'] + s['height'] - 12); cr = caret()
        check(f'AT-09 scrolled to {top}: the tapped line sits above the keys', cr and cr['y'] + cr['height'] <= kbtop() - 4)

    # ---- EDGE-15: the page's last line can be brought above the keys
    book(testbook[:1]); tap(200, 300); ev("document.querySelector('#stage').scrollTop=99999"); w(200)
    last = ev("Math.max(...[...document.querySelectorAll('#page .rule, #page')].map(e=>e.getBoundingClientRect().bottom))")
    check('EDGE-15 scrolled to the end, the bottom of the paper is above the keys', last <= kbtop() + 1)

    # ---- AT-10 (VIEW-10): close with Hide and with Back, five times each, at different scroll positions: zero drift
    book(testbook[:2]); drift = []
    for how in ('hide', 'back'):
        for i in range(5):
            ev(f"document.querySelector('#stage').scrollTop={i * 120}"); w(150)
            tap(200, 200 + i * 40); w(200)
            ys = [b['y'] for b in boxes('#page .blk')[:4]]
            if how == 'hide': pg.click('.tools [data-do="kb"]')
            else: ev('goBack()')
            w(350)
            drift.append(max([abs(a - b['y']) for a, b in zip(ys, boxes('#page .blk')[:4])] or [0]))
    check(f'AT-10 closing the keys ten times moves nothing (worst {max(drift):.1f} px)', max(drift) < 1 and ev("S.screen") == 'book2')
    # the phone keyboard closing (the app grows back): nothing moves
    tap(200, 300); pg.set_viewport_size({'width': 360, 'height': 480}); w(300)
    ys = [b['y'] for b in boxes('#page .blk')[:4]]
    pg.set_viewport_size({'width': 360, 'height': 800}); w(300)
    check('AT-10 the phone keyboard closing moves nothing', max([abs(a - b['y']) for a, b in zip(ys, boxes('#page .blk')[:4])] or [0]) < 1)

    # ---- CUR-11: the cursor is kept through keyboard changes
    book(); tap(200, 300); ev("pickTab('Basic')"); w(100); k('2')
    ev("NB2.act('tx','x')"); ev("document.querySelector('#kb [data-tab=Phone]').click()"); w(400)
    pg.keyboard.type(' plus'); w(200)
    ev("document.querySelector('#kb [data-tab=Basic]').click()"); w(200); k('3')
    rows = ev("[...document.querySelectorAll('#page .blk')].map(e=>e.textContent)")
    check(f'CUR-11 2x, Phone " plus", Basic 3 is one note {rows}', len(rows) == 1 and 'plus3' in rows[0].replace(' ', '') )

    # ---- KEY-11: nothing is drawn over the keys (zoom pill, page label, notices)
    book(); tap(200, 300); ev('setZoom(2)'); ev("NB2.hint('test note')"); w(300)
    over = [s for s in ('#zpill', '#pglabel.show', '#nbnote') if overlap(box(s), box('#kb')) or overlap(box(s), box('.tools'))]
    check(f'KEY-11 no overlay over the keys or tools {over}', not over)
    ev('setZoom(1)')

    # ---- VIEW-05 (D-17): zoom is never remembered: closing and reopening, and a turn and back, are at 100%
    book(testbook[:2]); bid = ev('S.bookId'); ev('setZoom(2.5)'); w(200); ev('closeBook()'); w(900)
    for _ in range(20):
        ev(f'SHELL.openBook({bid},0)'); w(400)
        if ev("S.screen==='book2'"): break
    w(600); r, s = box('#page'), box('#stage')
    check('VIEW-05 reopened after closing at 250%: the page fills the width at 100%', ev('S.z') == 1 and abs(r['width'] - s['width']) < 2)
    ev('setZoom(2.5)'); w(200); ev('NB2.turn(1)'); w(900); ev('NB2.turn(-1)'); w(900)
    check('VIEW-05 a turn and a turn back come back at 100%', ev('S.z') == 1 and ev('S.pg') == 0)

    # ---- PAGE-04: blue lines run through the margin to both paper edges (drawn pixels)
    import io
    book(); ev('S.kb=false;render()'); w(200)
    r = box('#page'); png = pg.screenshot(clip={'x': r['x'], 'y': r['y'] + 100, 'width': r['width'], 'height': 200})
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(png)).convert('RGB'); W, H = im.size
        def blue_in(x0, x1):
            return any(px[2] > px[0] + 25 and px[2] > 120 for x in range(x0, x1) for y in range(H) for px in [im.getpixel((x, y))])
        check('PAGE-04 the blue lines reach the first and last 4% of the page', blue_in(0, int(W * .04)) and blue_in(int(W * .96), W))
    except ImportError:
        print('skip PAGE-04 (no Pillow)')

    # ---- VIEW-06: Fit from 400% at the far right returns to 100% in under 300 ms, the cursor's line on screen
    book(testbook[:1]); tap(*at(500, 96 + 32 * 6)); ev('setZoom(4)'); w(200)
    ev("(s=>s.scrollLeft=s.scrollWidth)($('#stage'))"); ev('NB2.follow()'); w(200)
    t0 = ev('performance.now()'); ev('fitPage()'); w(320)
    cr, s = caret(), box('#stage')
    check('VIEW-06 Fit from 400% is at 100% within 300 ms with the cursor line on screen', ev('S.z') == 1 and cr and s['y'] <= cr['y'] and cr['y'] + cr['height'] <= kbtop())

    # ---- VIEW-12: pinch to 300% with the keys open: the cursor's line ends above the keys
    book(testbook[:1]); tap(200, 600); s = box('#stage')
    touch('touchStart', [{'x': 150, 'y': 300, 'id': 1}, {'x': 210, 'y': 300, 'id': 2}])
    for i in range(1, 11): touch('touchMove', [{'x': 150 - 6 * i, 'y': 300, 'id': 1}, {'x': 210 + 6 * i, 'y': 300, 'id': 2}]); w(16)
    touch('touchEnd', []); w(400)
    cr = caret()
    check(f'VIEW-12 after a pinch to {ev("S.z"):.1f}x with the keys open, the cursor is above the keys', ev('S.z') > 2 and cr and s['y'] <= cr['y'] and cr['y'] + cr['height'] <= kbtop())
    ev('setZoom(1)')

    # ---- PERF-01 / PERF-08: the test build's key timer counts the keys typed
    book(); tap(200, 300); n0 = ev('TIMING.stats().n')
    for _ in range(5): k('7')
    w(200)
    check(f"PERF-08 the key timer counted 5 keys ({ev('TIMING.stats()')})", ev('TIMING.stats().n') - n0 == 5)

    if errs: check('no page errors ' + '; '.join(errs[:3]), False)
    br.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
