"""The spec's acceptance tests (section 8) that a browser can run, judged on what is drawn, at 360 x 800.
Each stage adds its own: S1 needs AT-01, AT-08, AT-09 and AT-10. The phone halves (Gboard's own close, airplane mode)
are in the phone checklist. Run: tools/build_www.sh <node_modules> && python3 tests/test_at.py"""
import functools, http.server, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until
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
    k = lambda l: (pg.click(f'#kb [data-k="{l}"]'), w(60))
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
        if ev(f"!!document.elementFromPoint({x},{y})?.closest('.am-fab')"): x -= 35   # Amani stands half hidden at the edge: a touch on her is hers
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

    # ---- AT-04 (TYPE-07, NOTE-04): size 18 -> 32 (the largest since 0.8.5), 28 and each font on page 7: no overlap, nothing past the edge,
    #      identical text (spaces aside: a break drops the one it falls on)
    def chars():
        out = {}
        def walk(row):
            for n in row:
                if n['type'] == 'char' and n['v'] != ' ': out[n['v']] = out.get(n['v'], 0) + 1
                for s_ in ('num', 'den', 'whole', 'rad', 'index', 'body', 'sup', 'sub'):
                    if isinstance(n.get(s_), list): walk(n[s_])
        for b_ in doc()['blocks'].values(): walk(b_['row'])
        return out
    def worst():
        r = box('#page'); kk = ev('NB2.state.R.scale()')
        return max([(b_['x'] + b_['width'] - r['x']) / kk for b_ in boxes('#page .blk')] or [0])
    def collide():
        # boxes may share a hairline, as NOTE-04 allows (settle.js TOL, 3 units = 1.8 px here): a box is the ink plus 3 of padding
        bl = boxes('#page .blk')
        tx = ev("[...document.querySelectorAll('#page .blk')].map(e=>e.textContent.slice(0,8))")
        return [(tx[i], tx[i + 1 + j], round(a['y']), round(b_['y'])) for i, a in enumerate(bl) for j, b_ in enumerate(bl[i + 1:]) if a['x'] + 2 < b_['x'] + b_['width'] and b_['x'] + 2 < a['x'] + a['width'] and a['y'] + 2 < b_['y'] + b_['height'] and b_['y'] + 2 < a['y'] + a['height']]
    book(testbook[6:7]); t0 = chars()
    for step_, js in (('size 32', 'setSize(32)'), ('size 28', 'setSize(28)'), ('Caveat', "setWriting('Caveat');render()"), ('Patrick Hand', "setWriting('Patrick Hand');render()"),
                      ('Standard', "setWriting('Standard');render()"), ('Kalam', "setWriting('Kalam');render()"), ('size 18', 'setSize(18)')):
        ev(js); w(700)
        cl, edge_ = collide(), worst()
        check(f'AT-04 {step_}: no overlap ({len(cl)} {cl[:3]}), nothing past 586 ({edge_:.1f}), identical text ({chars() == t0})', not cl and edge_ <= 587 and chars() == t0)

    # ---- CUR-11: the cursor is kept through keyboard changes
    book(); tap(200, 300); ev("pickTab('Basic')"); w(100); k('2')
    ev("NB2.act('tx','x')"); ev("document.querySelector('#kb [data-tab=Phone]').click()"); w(400)
    pg.keyboard.type(' plus'); w(200)
    ev("document.querySelector('#kb [data-tab=Basic]').click()"); w(200); k('3')
    rows = ev("[...document.querySelectorAll('#page .blk')].map(e=>e.textContent)")
    check(f'CUR-11 2x, Phone " plus", Basic 3 is one note {rows}', len(rows) == 1 and 'plus3' in rows[0].replace(' ', '') )

    # ---- KEY-11: nothing is drawn over the keys (zoom pill, page label, notices)
    book(); tap(200, 300); ev('setZoom(2)'); ev("NB2.hint('test note')"); w(300)
    over = [s for s in ('#zpill', '.work > .pgpill', '#nbnote') if overlap(box(s), box('#kb')) or overlap(box(s), box('.tools'))]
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

    # ---- B-20 / INK-07 (CUR-05): a tap inside a written number puts the cursor in it; typing there makes room, and with
    # InkHand on the pen strokes follow (no character drawn over another). At 100% and 300%, with InkHand off and on.
    def glyphs(): return ev("[...document.querySelectorAll('#page .blk .row[data-ref=root] > .c')].map(e=>{const r=e.getBoundingClientRect();return {n:(e.closest('[data-id]')||e).dataset.id,t:e.textContent,x:r.x,y:r.y,w:r.width,h:r.height}})")
    for ink in (0, 1):
        for z in (1, 3):
            book(); ev(f"DATA.ink={{...(DATA.ink||{{}}),on:{ink},hand:1,way:'strokes'}};render()"); w(200)
            tap(*at(160, 96 + 32 * 4))
            for ch in '589655': k(ch); w(120)
            w(900)
            if z > 1:
                ev(f'setZoom({z})'); w(200)
                ev("(()=>{const s=$('#stage'),b=document.querySelector('#page .blk').getBoundingClientRect(),r=s.getBoundingClientRect();s.scrollLeft+=b.left-r.left-40;s.scrollTop+=b.top-r.top-200})()"); w(300)
            g = glyphs(); nine = g[2]
            tap(nine['x'] + nine['w'] * 0.25, nine['y'] + nine['h'] * 0.5); k('7'); w(1500)
            d = doc(); notes = [''.join(n.get('v', '') for n in b['row']) for b in d['blocks'].values()]
            check(f'B-20 ink {ink} at {z}x: the tapped number takes the new digit ({notes})', notes == ['5879655'])
            g = glyphs(); bad = [(a['t'], b['t']) for a, b in zip(g, g[1:]) if a['x'] + a['w'] > b['x'] + 0.5]
            check(f'B-20 ink {ink} at {z}x: no printed character over another {bad}', not bad)
            if ink:
                ib = ev("[...document.querySelectorAll('#page svg.ih g')].map(e=>{const r=e.getBoundingClientRect();return {n:e.dataset.n,x:r.x,w:r.width}})")
                byn = {i['n']: i for i in ib}
                off = [c['t'] for c in g if c['n'] not in byn or abs(byn[c['n']]['x'] + byn[c['n']]['w'] / 2 - (c['x'] + c['w'] / 2)) > c['w'] * 0.4]
                check(f'B-20 at {z}x: one pen character per digit, each over its own place ({len(ib)} drawn, off {off})', len(ib) == 7 and not off)
                ss = sorted(ib, key=lambda i: i['x']); ov = [(a['n'], b['n']) for a, b in zip(ss, ss[1:]) if a['x'] + a['w'] > b['x'] + b['w'] * 0.35]
                check(f'B-20 at {z}x: no pen strokes drawn over other pen strokes {ov}', not ov)
                # drawn pixels: the ink spans the printed number, not more (an old stroke left behind would widen it)
                try:
                    from PIL import Image
                    y0 = min(c['y'] for c in g) - 4; y1 = max(c['y'] + c['h'] for c in g) + 4; x0 = g[0]['x'] - 30; x1 = g[-1]['x'] + g[-1]['w'] + 30
                    im = Image.open(io.BytesIO(pg.screenshot(clip={'x': x0, 'y': y0, 'width': x1 - x0, 'height': y1 - y0}))).convert('L'); W, H = im.size; sc = W / (x1 - x0)
                    cols = [x for x in range(W) if any(im.getpixel((x, y)) < 110 for y in range(H))]
                    left, right = x0 + cols[0] / sc, x0 + cols[-1] / sc
                    tol = g[0]['w'] * 0.6
                    check(f'B-20 at {z}x: the drawn ink spans the number ({left:.0f}-{right:.0f} vs {g[0]["x"]:.0f}-{g[-1]["x"] + g[-1]["w"]:.0f})', abs(left - g[0]['x']) < tol and abs(right - g[-1]['x'] - g[-1]['w']) < tol)
                except ImportError:
                    print('skip B-20 pixels (no Pillow)')
            ev('setZoom(1)')
    ev("DATA.ink={...(DATA.ink||{}),on:0};render()")

    # ---- B-22 / STYLE-06 (docked since 0.8.4, D-25): the Aa panel closes with a tap outside it, a swipe down on it, its handle,
    # or Back; the closing tap does nothing else
    def aa():
        ev('S.bars=true;S.panel=true;render()'); w(350)
        return pg.locator('.pgtools').count() == 1 and pg.locator('.pgtools').is_visible()
    shut = lambda: pg.locator('.pgtools').count() == 0
    book(); ok = aa(); pb = box('.pgtools')
    tap(180, max(120, pb['y'] - 120))
    check(f'B-22 a tap on the page above the panel closes it and places no cursor (opened {ok})', ok and shut() and not ev('S.kb') and not ev('NB2.state.ed.cursor'))
    check('B-22 the toolbar stays after the panel closes', pg.locator('.top.over').count() == 1)
    # with the keys open: Aa takes the keys' place; a tap on the page closes it, types nothing, and the keys come back
    ev('S.bars=false;render()'); w(100)              # (0.8.8: with the bar open, a tap on the page only closes the bar)
    tap(200, 300); n0 = typed(); ok = aa()
    check('D-25 with the keys open, Aa takes their place (no keys under it)', ok and pg.locator('#kb').count() == 0 and ev('S.kb'))
    tap(200, 200)
    check(f'B-22 a tap outside the docked panel closes it, types nothing, and the keys are back (opened {ok})', ok and shut() and typed() == n0 and ev('S.kb') and pg.locator('#kb [data-k="7"]').count() == 1)
    pg.click('#kb [data-k="7"]'); w(120)
    check('B-22 the next tap on a key types again', typed() == n0 + 1)
    # a swipe down on the panel (from its top)
    ok = aa(); pb = box('.pgtools'); cx = pb['x'] + pb['width'] / 2; y0 = pb['y'] + 30
    swipe(cx, y0, cx, y0 + 140, 8)
    check(f'B-22 a swipe down on the panel closes it (opened {ok})', ok and shut() and ev("S.screen==='book2'"))
    ok = aa(); pg.click('.pgtools .grab'); w(200)
    check(f'D-25 the handle on top of the panel closes it (opened {ok})', ok and shut())
    # its own controls still work, and a tap inside does not close it
    ok = aa(); pg.click('.pgtools [data-do="zin"]'); w(200)
    check('B-22 a tap inside the panel uses the control and keeps the panel open', ok and not shut() and ev('S.z') > 1.1)
    ev('setZoom(1)'); w(100)
    ok = aa(); ev('goBack()'); w(200)
    check(f'B-22 Back closes the panel and the notebook stays open (opened {ok})', ok and shut() and ev("S.screen==='book2'"))
    ok = aa(); pg.click('.top [data-do="tools"]'); w(200)
    check('B-22 the Aa button still closes its own panel', ok and shut())
    ev('S.bars=false;render()'); w(100)

    # ---- B-21 / VIEW-09: Phone tab on the last line. Gboard covers the bottom of the screen; whether the window shrinks for it
    # (the browser model) or not (the native side then reports how much it covers), the cursor's line and our bar stay above it
    def lastline():
        book(); ev("$('#stage').scrollTop=1e5"); w(200)
        ph = ev("document.querySelector('#page').getBoundingClientRect().height/NB2.state.R.scale()")
        tap(*at(200, 96 + 32 * int((ph - 96) / 32 - 1) - 10)); pg.click('#kb [data-tab="Phone"]'); w(300)
        for ch in 'x = 5': pg.keyboard.type(ch); w(60)
        w(200)
    for gb in (260, 340):
        lastline(); ok = ev("S.tab==='Phone'")
        pg.set_viewport_size({'width': 360, 'height': 800 - gb}); w(500)
        cr, kb_ = caret(), box('#kb')
        check(f'B-21 window shrinks by {gb}: the cursor is a line above the Phone bar ({cr and cr["y"] + cr["height"]:.0f} vs {kb_["y"]:.0f})', ok and cr and cr['y'] + cr['height'] + 15 <= kb_['y'] and cr['y'] >= 0)
        lastline(); ok = ev("S.tab==='Phone'")
        ev(f"window.sfKeyboard&&sfKeyboard({gb})"); w(500)
        cr, kb_ = caret(), box('#kb'); top = 800 - gb
        check(f'B-21 Gboard covers {gb} without the window shrinking: the Phone bar sits above it ({kb_["y"] + kb_["height"]:.0f} <= {top})', ok and kb_['y'] + kb_['height'] <= top + 1)
        check(f'B-21 ... and the cursor is a line above the bar and Gboard ({cr and cr["y"] + cr["height"]:.0f} vs {min(kb_["y"], top):.0f})', cr and cr['y'] + cr['height'] + 15 <= min(kb_['y'], top) and cr['y'] >= 0)
        try:
            from PIL import Image
            im = Image.open(io.BytesIO(pg.screenshot(clip={'x': 0, 'y': cr['y'] - 4, 'width': 360, 'height': cr['height'] + 8}))).convert('L')
            check('B-21 ... the typed text is drawn there, on screen', sum(1 for x in range(im.size[0]) for y in range(im.size[1]) if im.getpixel((x, y)) < 100) > 20)
        except ImportError: print('skip B-21 pixels (no Pillow)')
        ev("window.sfKeyboard&&sfKeyboard(0)"); w(300)
        kb_ = box('#kb')
        check('B-21 when Gboard closes the bar returns to the bottom', abs(kb_['y'] + kb_['height'] - 800) <= 1)
    pg.set_viewport_size({'width': 360, 'height': 800}); ev("S.tab='Basic';DATA.tab='Basic'")

    # ---- AT-06 (NUM-01..07): margin: 1. step, next line x2, an empty next line ends the list; deleting step 2 renumbers
    book()
    nums = lambda: ev("[...document.querySelectorAll('#page .nums .mnum')].filter(e=>e.textContent).map(e=>[Math.round((+e.dataset.y-96)/32)+1,e.textContent])")
    tap(*at(30, 96 + 32 * 2 + 18))
    ok = ev("S.tab==='Num'") and not doc()['order']
    k('1'); k('.'); k('2'); k('↵ next line'); k('3'); k('↵ next line'); k('4'); k('↵ next line')
    n1 = nums()
    k('↵ next line')
    n2 = nums()
    check(f'AT-06 the margin opens the pad; 1. step, next line x2 gives 1. 2. 3. and 4. waiting; an empty next line ends it ({n1} -> {n2})',
          ok and n1 == [[3, '1.'], [4, '2.'], [5, '3.'], [6, '4.']] and n2 == [[3, '1.'], [4, '2.'], [5, '3.']])
    s2 = next(b['id'] for b in doc()['blocks'].values() if b['y'] == 96 + 32 * 3)
    r = box(f'#page .blk[data-b="{s2}"]'); touch('touchStart', [{'x': r['x'] + r['width'] / 2, 'y': r['y'] + r['height'] / 2}]); w(600); touch('touchEnd', []); w(250)
    pg.click('#nbbar [data-a="del"]'); w(300)
    check(f'AT-06 deleting step 2 renumbers: 3. becomes 2. ({nums()})', nums() == [[3, '1.'], [5, '2.']] and s2 not in doc()['blocks'])

    # ================= stage S4 (0.8.3) =================
    tab = lambda t: (w(450), ev(f"document.querySelector('#kb [data-tab=\"{t}\"]').click()"), w(150))   # after a pick, a click with no finger down is swallowed for 400 ms
    def flat(row):
        o = ''
        for n in row:
            if n['type'] == 'char': o += n['v']
            elif n['type'] == 'space': o += ' '
            elif n['type'] in ('frac', 'mixed'): o += '[' + '|'.join(flat(n[s_]) for s_ in ('whole', 'num', 'den') if s_ in n) + ']'
            else: o += '<' + n['type'] + '>'
        return o
    texts = lambda: [flat(doc()['blocks'][i]['row']) for i in doc()['order']]
    def hold_at(b, ms=450): pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); pg.mouse.down(); w(ms)
    def hide_app(hidden=True):
        ev(f"(()=>{{Object.defineProperty(document,'hidden',{{configurable:true,get:()=>{'true' if hidden else 'false'}}});document.dispatchEvent(new Event('visibilitychange'))}})()")

    # ---- AT-02 (PHONE-03, PHONE-04, TYPE-06): a sentence with the phone keyboard wraps, the keyboard stays open, Enter is next line
    book(); tap(*at(70, 160)); tab('Phone')
    kept = []
    for word in 'the sum of the angles in a triangle is always one hundred and eighty degrees so each angle here is sixty'.split():
        pg.keyboard.type(word + ' ', delay=5); kept.append(ev("document.activeElement.id") == 'phonein')
    n = len(doc()['order']); wrapped = sum(1 for b in doc()['blocks'].values() if b.get('cont'))
    pg.keyboard.press('Enter'); pg.keyboard.type('ok'); w(150)
    last = doc()['blocks'][doc()['order'][-1]]
    check(f'AT-02 a sentence typed with the phone keyboard wraps ({wrapped} wrapped lines), the keyboard keeps the focus throughout, Enter is next line',
          wrapped >= 1 and all(kept) and len(doc()['order']) == n + 1 and flat(last['row']) == 'ok' and ev("document.activeElement.id") == 'phonein')
    pg.click('.tools [data-do="kb"]'); w(200); ev("S.tab='Basic';DATA.tab='Basic'")

    # ---- AT-03 (MATH-03, MATH-04, MATH-12): 3 a/b 4; 6 mixed 5 ▶ 2; close and reopen the keys: no placeholders
    book(); tap(*at(70, 160)); tab('Basic')
    k('3'); k('a⁄b'); k('4'); k('▶'); k('6')
    hold_at(box('#kb [data-k="a⁄b"]')); fb = box('#fpop [data-k="Mixed number"]'); pg.mouse.move(fb['x'] + 20, fb['y'] + 20, steps=3); pg.mouse.up(); w(150)
    k('5'); k('▶'); k('2')
    t3 = texts()
    dotted = lambda: ev("[...document.querySelectorAll('#page .row.empty')].filter(e=>getComputedStyle(e).borderStyle!=='none'&&e.getBoundingClientRect().width>0).length")
    pg.click('.tools [data-do="kb"]'); w(300); d1 = dotted()
    tap(*at(300, 400)); d2 = dotted()
    check(f'AT-03 3/4 and 6 5/2 are written ({t3}); with the keys closed and opened again elsewhere, no placeholder is drawn ({d1}, {d2})', t3 == ['[3|4][6|5|2]'] and d1 == 0 and d2 == 0)

    # ---- AT-11 (KEY-05, KEY-07, KEY-08): every key and every hold option on every tab writes; every strip is on screen
    book(); tap(*at(70, 160))
    fresh = lambda: ev("(()=>{const e=NB2.state.ed;e.ed.doc={nextId:1,blocks:{},order:[]};e.setCursor({free:true,x:120,y:224})})()")
    NAV = {'◀', '▲', '▼', '▶', 'space', '↵ next line', '⌫', '⇧'}
    silent, offscreen, greyed, count = [], [], [], 0
    for t in ['Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus', 'ABC']:
        tab(t); greyed += [(t, x) for x in ev("[...document.querySelectorAll('#kb .k.off')].map(b=>b.dataset.k)")]
        ks = pg.locator('#kb .row .k'); n = ks.count()
        for i in range(n):
            lab = ks.nth(i).get_attribute('data-k')
            if lab in NAV or 'off' in (ks.nth(i).get_attribute('class') or ''): continue
            fresh(); kb_ = ks.nth(i).bounding_box(); pg.mouse.click(kb_['x'] + kb_['width'] / 2, kb_['y'] + kb_['height'] / 2); w(40); count += 1
            if not doc()['order']: silent.append((t, lab))
            if 'more' not in (ks.nth(i).get_attribute('class') or ''): continue
            hold_at(kb_, 420); m = pg.locator('#fpop .k').count(); fp, tb = box('#fpop'), box('#tabs')
            if not (fp and fp['x'] >= 7.5 and fp['x'] + fp['width'] <= 352.5 and fp['y'] >= 0 and not (fp['y'] < tb['y'] + tb['height'] and tb['y'] < fp['y'] + fp['height'])): offscreen.append((t, lab))
            pg.mouse.up(); w(60); ev('closePop()')
            for j in range(m):
                if ev('S.tab') != t: tab(t)                                  # Describe it opens the letters
                fresh(); hold_at(kb_, 420); o = pg.locator('#fpop .k').nth(j); ob = o.bounding_box(); ol = o.get_attribute('data-k')
                pg.mouse.move(ob['x'] + ob['width'] / 2, ob['y'] + ob['height'] / 2, steps=2); pg.mouse.up(); w(60); count += 1
                if 'finger' in ol.lower() or ev("document.querySelector('.work.drawing')?1:0"):   # Draw it writes nothing: it opens drawing, and Back brings the keys' page back
                    until(pg, 'S.draw&&!!document.querySelector("#drawfoot")'); w(100); ev('goBack()'); w(200); ev('S.kb=true;render()'); w(200); continue
                if not doc()['order']: silent.append((t, lab + ' > ' + ol))
        ks = None
    check(f'AT-11 {count} keys and hold options on six tabs: none greyed {greyed}, each writes {silent[:6]}, every strip on screen {offscreen[:6]}', not greyed and not silent and not offscreen and count > 250)
    tab('Basic')

    # ---- AT-19 (GEST-04): leaving the app mid-hold, mid-move and mid-curl: nothing stuck, nothing changed
    book(testbook[:2]); tap(*at(300, 500)); tab('Basic'); fresh()
    hold_at(box('#kb [data-k="x²"]'), 450); had = pg.locator('#fpop').count()
    hide_app(); w(100); gone = pg.locator('#fpop').count() == 0; pg.mouse.up(); w(100); hide_app(False)
    check(f'AT-19 leaving the app while a key\'s strip is open closes it, and nothing is typed', had == 1 and gone and not doc()['order'])
    for ch in '123456789': k(ch)
    hold_at(box('#kb [data-k="⌫"]'), 550); hide_app(); n1 = len(texts()[0]); w(500); n2 = len(texts()[0]); pg.mouse.up(); w(100); hide_app(False)
    check(f'AT-19 leaving the app while ⌫ repeats stops it at once ({n1} then {n2})', n1 == n2 and n1 < 9)
    ev("S.kb=false;render()"); w(200)
    ids0 = {b: (v['x'], v['y']) for b, v in doc()['blocks'].items()}
    nb = boxes('#page .blk')[0]
    touch('touchStart', [{'x': nb['x'] + 6, 'y': nb['y'] + 8}]); w(600)
    for i in range(1, 6): touch('touchMove', [{'x': nb['x'] + 6, 'y': nb['y'] + 8 + i * 20}]); w(30)
    hide_app(); w(100); touch('touchEnd', []); w(300); hide_app(False)
    check('AT-19 leaving the app mid-move puts the note back where it was', {b: (v['x'], v['y']) for b, v in doc()['blocks'].items()} == ids0 and not ev('NB2.state.gesture'))
    pg0 = ev('S.pg'); touch('touchStart', [{'x': 330, 'y': 400}])
    for i in range(1, 8): touch('touchMove', [{'x': 330 - i * 20, 'y': 400}]); w(30)
    curled = pg.locator('#flip').count() == 1
    hide_app(); w(600); touch('touchEnd', []); w(300); hide_app(False)
    check(f'AT-19 leaving the app mid-curl lays the page back (curl seen {curled})', curled and pg.locator('#flip').count() == 0 and ev('S.pg') == pg0)

    # ---- AT-20 (GEST-02), EDGE-21: the Back order, one layer at a time, the page still
    book(testbook[:2]); tap(*at(300, 500)); tab('Basic')
    ys = lambda: [b['y'] for b in boxes('#page .blk')[:4]]
    steps = []
    y0 = ys(); hold_at(box('#kb [data-k="x²"]'), 450); pg.mouse.up(); w(50)
    ev('goBack()'); w(150); steps.append(('pop-up', pg.locator('#fpop').count() == 0 and ev('S.kb')))
    nb = boxes('#page .blk')[0]; touch('touchStart', [{'x': nb['x'] + 6, 'y': nb['y'] + 8}]); w(600); touch('touchEnd', []); w(200)
    ok = pg.locator('#nbbar').is_visible(); ev('goBack()'); w(150); steps.append(('menu', ok and pg.locator('#nbbar').is_hidden() and ev('S.kb')))
    ev("(()=>{const b=NB2.state.ed.ed.doc.blocks[NB2.state.ed.ed.doc.order[0]];NB2.state.ed.setCursor({block:b.id,row:'root',after:b.row[b.row.length-1].id,hint:b.row.length});NB2.state.ed.select({block:b.id,row:'root',after:null,hint:0},{block:b.id,row:'root',after:b.row[b.row.length-1].id,hint:b.row.length})})()")
    ok = ev('!!NB2.state.ed.ed.sel'); ev('goBack()'); w(150); steps.append(('selection', ok and not ev('NB2.state.ed.ed.sel') and ev('S.kb')))
    pg.click('.tools [data-do="tools"]'); w(250); ok = pg.locator('.pgtools').count() == 1
    ev('goBack()'); w(150); steps.append(('Aa', ok and pg.locator('.pgtools').count() == 0 and ev('S.kb')))
    ev('goBack()'); w(250); steps.append(('keys', not ev('S.kb') and ev("getComputedStyle(document.querySelector('#caret')).display") != 'none'))
    ev('goBack()'); w(150); steps.append(('cursor', ev("getComputedStyle(document.querySelector('#caret')).display") == 'none' and ev("S.screen==='book2'")))
    still = ys() == y0
    ev('goBack()'); w(300); steps.append(('notebook', ev("S.screen==='home'"))); w(1200)
    check(f'AT-20 Back closes, one press each: pop-up, menu, selection, Aa, keys (cursor stays), cursor, notebook; the page never moved ({steps}, still {still})', all(ok_ for _, ok_ in steps) and still)
    book(testbook[:2]); ev("S.kb=false;render()"); w(200)
    ids0 = {b: (v['x'], v['y']) for b, v in doc()['blocks'].items()}; nb = boxes('#page .blk')[0]
    touch('touchStart', [{'x': nb['x'] + 6, 'y': nb['y'] + 8}]); w(600)
    for i in range(1, 6): touch('touchMove', [{'x': nb['x'] + 6, 'y': nb['y'] + 8 + i * 20}]); w(30)
    ev('goBack()'); w(100); touch('touchEnd', []); w(300)
    check('EDGE-21 Back during a move puts the note back, and only ends the move', {b: (v['x'], v['y']) for b, v in doc()['blocks'].items()} == ids0 and ev("S.screen==='book2'"))
    touch('touchStart', [{'x': 330, 'y': 400}])
    for i in range(1, 8): touch('touchMove', [{'x': 330 - i * 20, 'y': 400}]); w(30)
    curled = pg.locator('#flip').count() == 1
    ev('goBack()'); w(600); touch('touchEnd', []); w(300)
    check(f'EDGE-21 Back during a page curl lays it back whole (curl seen {curled})', curled and pg.locator('#flip').count() == 0 and ev('S.pg') == 0 and ev("S.screen==='book2'"))

    if errs: check('no page errors ' + '; '.join(errs[:3]), False)
    br.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
