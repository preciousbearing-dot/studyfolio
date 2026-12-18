"""Keyboard behaviour: space, semicolon key, arrows that leave a block, up/down, swiping between tabs.
Phone-sized browser, Classic and Hybrid. Run tools/ci_web.sh first."""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright
from sfenter import enter

WWW = pathlib.Path(__file__).resolve().parent.parent / 'build' / 'www'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(WWW)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
failed = []


def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok:
        failed.append(name)


with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    w, ev = pg.wait_for_timeout, pg.evaluate
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(80))
    tex = lambda i: ev('i => toLatex(blocks()[i])', i)
    sel = lambda: ev('blocks().findIndex(b => b.id === S.sel)')
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(300)
    enter(pg); pg.click('.fab'); pg.click('text=Create notebook'); w(300)

    def fresh(eng):
        ev("e => { DATA.engine = e; save(); }", eng)
        ev('leave(); S.kb=false; S.sel=null; S.pages.push([]); S.dates.push(today()); S.pg=S.pages.length-1; render()'); w(200)
    def tap(x, y): pg.click('#page', position={'x': x, 'y': y}); w(450)
    box = lambda: ev("getComputedStyle(document.querySelector('#page .blk.sel')).outlineStyle")
    n_notes = lambda: ev('blocks().length')
    def press_until(key, cond, limit=70):
        for i in range(limit):
            k(key)
            if cond(): return i + 1
        return None

    for eng in ['hybrid', 'classic']:
        fresh(eng)
        tap(120, 150)
        check(f'[{eng}] a tap shows only the blinking cursor, no dashed box', box() == 'none')
        k('1'); k('2'); w(200)
        check(f'[{eng}] the box appears with the first character ({box()})', box() != 'none')
        # a second note on the same row, to the right
        tap(260, 150); k('3'); k('4'); w(200)
        check(f'[{eng}] two notes on one row', n_notes() == 2)
        tap(125, 150); w(200)
        i0 = ev('blocks().findIndex(b => b.id === S.sel)')
        saw_free = []
        def right_cond():
            if n_notes() == 3: saw_free.append(1)
            return ev('blocks().findIndex(b => b.id === S.sel)') != i0 and n_notes() == 2
        for i in range(8): k('▶')                      # to the end of the first note, then out into the free space
        steps = press_until('▶', right_cond)
        check(f'[{eng}] right moves out of the note, across the free space, into the next note ({steps} presses)', steps is not None and saw_free)
        k('3'); w(150)
        check(f'[{eng}] and writes at the start of it ({tex(ev("blocks().findIndex(b => b.id === S.sel)"))})', tex(ev('blocks().findIndex(b => b.id === S.sel)')).replace(' ', '').startswith('3'))
        saw_free.clear()
        for i in range(6): k('◀')
        back = press_until('◀', lambda: n_notes() == 2 and ev('blocks().findIndex(b => b.id === S.sel)') == i0)
        check(f'[{eng}] left comes back through the free space into the first note ({back} presses)', back is not None)
        k('▼'); w(300)
        check(f'[{eng}] down on a free row is a free cursor, not a jump ({n_notes()} notes)', n_notes() == 3)
        y1 = ev('blocks().find(b => b.id === S.sel).y')
        k('▲'); w(300)
        check(f'[{eng}] up goes back into the note above', n_notes() == 2 and ev('blocks().findIndex(b => b.id === S.sel)') == i0 and y1 > 150)
        k('space'); k('7'); w(200)
        t = tex(ev('blocks().findIndex(b => b.id === S.sel)'))
        check(f'[{eng}] space is a space, not a semicolon ({t})', ';' not in t and t.replace(' ', '').replace('\\', '').endswith('7') or ';' not in t)

    # free cursor on an empty page, and close to the red line
    fresh('hybrid'); tap(120, 150)
    x0 = ev('blocks()[0].x')
    for i in range(5): k('▶')
    check('on an empty page the cursor moves right by itself', ev('blocks()[0].x') == x0 + 30 and n_notes() == 1)
    for i in range(40): k('◀')
    check('and left, up to the red line but not past it', ev('blocks()[0].x') == 34)
    k('▼'); k('▼'); w(200)
    check('and down a row at a time', ev('blocks()[0].y') > 150)
    fresh('hybrid'); tap(40, 150)
    check('a tap right beside the red line starts right beside it', ev('blocks()[0].x') == 34)

    # fraction key: tap is stacked, press and hold offers stacked / slanted / mixed
    fresh('hybrid'); tap(120, 150)
    k('a⁄b'); w(200); check('a plain tap on the fraction key gives a stacked fraction', '\\frac' in tex(0))
    for name, want in [('Slanted', '\\!/\\!_'), ('Mixed number', '\\!/\\!_')]:
        fresh('hybrid'); tap(120, 150)
        bb = pg.locator('#kb [aria-label="a⁄b"]').bounding_box()
        pg.mouse.move(bb['x'] + 10, bb['y'] + 10); pg.mouse.down(); w(700)
        check(f'press and hold shows the three formats', pg.locator('#fpop button').count() == 3)
        pg.mouse.up(); ob = pg.locator(f'#fpop [aria-label="{name}"]').bounding_box()
        pg.mouse.click(ob['x'] + ob['width'] / 2, ob['y'] + ob['height'] / 2); w(300)
        check(f'{name}: choosing it does not tap the key or tab underneath', ev('S.tab') == 'Basic' and pg.locator('#fpop').count() == 0)
        t = tex(0)
        check(f'{name} fraction is written ({t})', want in t and '\\frac' not in t)
        pg.keyboard.type('2'); w(100)
        check(f'{name}: the cursor is inside it, ready to type ({tex(0)})', '2' in tex(0))
    check('the pop-up closed', pg.locator('#fpop').count() == 0)

    # slide from the held key to an option and let go
    fresh('hybrid'); tap(120, 150)
    bb = pg.locator('#kb [aria-label="a⁄b"]').bounding_box()
    pg.mouse.move(bb['x'] + 10, bb['y'] + 10); pg.mouse.down(); w(700)
    ob = pg.locator('#fpop [aria-label="Slanted"]').bounding_box()
    pg.mouse.move(ob['x'] + 20, ob['y'] + 20, steps=4); pg.mouse.up(); w(300)
    check('slide and release on Slanted writes it and closes', '\\!/\\!_' in tex(0) and pg.locator('#fpop').count() == 0 and ev('S.tab') == 'Basic')

    # slots: the cursor goes from box to box with no stops in between, and the box it is in is highlighted
    slot = lambda: ev("(()=>{const e=MF.mf.shadowRoot.querySelector('.slot-on');return e?e.textContent.trim():null})()")
    for shape, keys in [('Mixed number', ['7', 'R', '3', 'R', '4']), ('Slanted', ['3', 'R', '4'])]:
        fresh('hybrid'); tap(120, 150)
        bb = pg.locator('#kb [aria-label="a⁄b"]').bounding_box()
        pg.mouse.move(bb['x'] + 10, bb['y'] + 10); pg.mouse.down(); w(700); pg.mouse.up()
        ob = pg.locator(f'#fpop [aria-label="{shape}"]').bounding_box(); pg.mouse.click(ob['x'] + 20, ob['y'] + 20); w(300)
        if shape == 'Mixed number': ev("MF.mf.executeCommand('moveToMathfieldStart')"); k('▶')
        seen = []
        for c in keys:
            (k('▶') if c == 'R' else k(c)); w(120); seen.append(slot())
        check(f'{shape}: figures land in their own boxes ({tex(0)})', ('\\mathord{7}{}^3' in tex(0) and '_4' in tex(0)) if shape == 'Mixed number' else ('{}^3' in tex(0) and '_4' in tex(0)))
        check(f'{shape}: the box the cursor is in is highlighted ({seen})', all(seen))
        ev("MF.mf.executeCommand('moveToMathfieldStart')")
        stops = []
        for i in range(8):
            k('▶'); stops.append(slot())
            if ev('blocks().length') > 1: break
        gaps = ev("(()=>{const m=MF.mf;return 0})()")
        check(f'{shape}: no stop between boxes (no stop without a highlighted box: {stops})', all(x is not None for x in stops[:3]))

    # semicolon key
    ev("DATA.engine='hybrid';save()"); ev('leave(); S.kb=false; S.sel=null; render()'); w(200)
    pg.click('#page', position={'x': 120, 'y': 330}); w(500)
    k(';'); w(150)
    check(f'Basic has its own ; key ({tex(ev("blocks().findIndex(b=>b.id===S.sel)"))})', ';' in tex(ev('blocks().findIndex(b=>b.id===S.sel)')))

    # swiping the keys changes tab
    def swipe(x0, x1, y):
        pg.mouse.move(x0, y); pg.mouse.down(); pg.mouse.move((x0 + x1) / 2, y + 2, steps=4); pg.mouse.move(x1, y + 3, steps=4); pg.mouse.up(); w(250)
    box = pg.locator('#kb .row').first.bounding_box(); y = box['y'] + box['height'] / 2
    ev("pickTab('Basic')"); w(150)
    swipe(300, 80, y); check('swipe left goes to the next tab', ev('S.tab') == 'Algebra')
    swipe(300, 80, y); check('and the next', ev('S.tab') == 'Geometry & trig')
    swipe(80, 300, y); swipe(80, 300, y); check('swipe right goes back', ev('S.tab') == 'Basic')
    swipe(80, 300, y); check('no wrap before the first tab', ev('S.tab') == 'Basic')
    n = ev('blocks().length'); r = ev("blocks()[blocks().length-1]&&toLatex(blocks()[blocks().length-1])")
    check('a swipe types nothing', ev('blocks().length') == n and ev("toLatex(blocks()[blocks().length-1])") == r)
    sp = pg.locator('#kb [aria-label="space"]').bounding_box(); swipe(sp['x'] + 10, sp['x'] + 90, sp['y'] + sp['height'] / 2)
    check('a slide on the space bar still moves the cursor, not the tab', ev('S.tab') == 'Basic')

    check('no page errors ' + str(errs), not errs)
if failed:
    print('FAILED', failed); raise SystemExit(1)
print('ALL PASSED')
