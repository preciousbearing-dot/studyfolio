"""The bugs Precious's recordings and reports showed (spec section 6, B-01..B-19, B-25, B-26), one check each, judged on what is drawn.
Each check must fail on 0.7.3 and pass once its stage is built. KNOWN lists the ones not fixed yet, with their stage:
a KNOWN check that fails is expected; one that passes means the list must be updated (the run fails so it is not missed).
PHONE lists bugs that only a real phone shows: the browser check is the nearest we can do, reported but not judged.
Run: tools/build_www.sh <node_modules> && python3 tests/test_spec.py"""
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

KNOWN = {  # bug -> the stage that fixes it (B-05, B-06 and B-12 fixed in 0.8.3, stage S4)
}
# B-07, B-08, B-16 were seen on the phone but do not happen in desktop Chromium (keyboard and page-label timing on the
# WebView): their browser checks pass, so only the phone checklist (spec section 9) can show them fixed.
PHONE = {'B-07', 'B-08', 'B-09', 'B-10', 'B-15', 'B-16'}
results = {}
def check(bug, name, ok):
    results.setdefault(bug, []).append((name, bool(ok)))

def overlap(a, b, pad=0):
    return a and b and a['x'] < b['x'] + b['width'] - pad and b['x'] < a['x'] + a['width'] - pad and a['y'] < b['y'] + b['height'] - pad and b['y'] < a['y'] + a['height'] - pad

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

    # ---- B-19: a tap where the keyboard will appear makes the cursor AND types that key (CUR-02)
    book()
    typed = 0
    for x in (30, 90, 150, 210, 270, 330):
        ev('S.kb=false;render()'); w(150)
        tap(x, 760)
        typed += sum(len(b['row']) for b in doc()['blocks'].values())
    check('B-19', 'taps where the keys will appear type nothing (6 taps)', typed == 0)

    # ---- B-11 / B-18: a tap near the bottom puts the cursor behind the keyboard (VIEW-09)
    book(); tap(150, 745)
    cr = caret()
    check('B-11', 'a tap on the last visible line: the cursor sits above the keyboard and tools', cr and cr['y'] + cr['height'] <= kbtop() - 4)
    book(); ev("document.querySelector('#stage').scrollTop=500"); w(200); tap(150, 765)
    cr = caret()
    check('B-18', 'scrolled down, keys hidden, tap the last line: the cursor is above the keyboard', cr and cr['y'] + cr['height'] <= kbtop() - 4)

    # ---- B-17: when zoomed, a tap puts the cursor somewhere else (CUR-01)
    for z in (1.8, 3):
        book(); ev(f'setZoom({z})'); w(300)
        tap(200, 400); cr = caret()
        check('B-17', f'at {int(z * 100)}% the cursor lands within 4 px of the tap', cr and abs(cr['x'] + cr['width'] / 2 - 200) <= 4 and cr['y'] - 4 <= 400 <= cr['y'] + cr['height'] + 4)

    # ---- B-14: below 100% the page floats with grey gutters (VIEW-02)
    book(); ev('setZoom(0.6)'); w(300)
    r, s = box('#page'), box('#stage')
    if not r: print('DEBUG', ev("[S.screen,S.bookId,document.querySelector('#app').hidden]"), errs)
    check('B-14', 'zooming out stops at the normal view: the page still fills the width', r['width'] >= s['width'] - 1 and r['x'] <= s['x'] + 1)

    # ---- B-13: turning while zoomed; zoom must be back at normal before a turn (VIEW-14, BOOK-06)
    book(testbook[:3]); ev('setZoom(2.2)'); w(300); ev("(s=>s.scrollLeft=s.scrollWidth)($('#stage'))"); w(100)
    swipe(330, 400, 20, 405)      # pressed hard against the right side of the paper
    check('B-13', 'while zoomed, a hard swipe does not turn the page', ev('S.pg') == 0)
    check('B-13', 'and a hint says how to turn ("Pinch out or tap Fit")', 'Fit to turn' in (ev("document.body.innerText") or ''))
    ev('S.bars=true;render()'); w(200); pg.click('[data-do="next"]'); w(900)
    check('B-13', 'the turn arrow while zoomed turns the page and arrives at normal view', ev('S.pg') == 1 and ev('S.z') == 1)

    # ---- B-16: the page label sits on the writing (BOOK-03)
    book(testbook[:3]); ev('NB2.turn(1)'); w(250)
    # the count: on the page pill while it shows (0.8.9: it goes at once when writing is under it), or in the bar
    vis = ev("(p=>!!p&&p.classList.contains('on')&&!p.classList.contains('gone'))(document.querySelector('.work > .pgpill'))")
    lab = box('.work > .pgpill') if vis else box('.top .pgn')
    ink = boxes('#page .blk') + boxes('#page .pdate')
    check('B-16', 'the page label never covers writing or the date', (lab is None and not vis) or (lab and not any(overlap(lab, b) for b in ink)))

    # ---- B-04: the zoom pill covers writing and then keys (VIEW-11)
    book(testbook[:1]); tap(*at(60, 104)); ev('setZoom(2)'); w(400)
    zp = box('#zpill'); s = box('#stage')
    check('B-04', 'the zoom pill is not over the keys or tools', zp and not overlap(zp, box('#kb')) and not overlap(zp, box('.tools')))
    check('B-04', 'the zoom pill sits top-left under the bar, out of the writing area', zp and zp['y'] < s['y'] + 60 and zp['x'] < s['x'] + s['width'] / 2)
    ev('setZoom(1)'); w(200)

    # ---- B-07: the page jumps when a style is tapped with the keyboard open (VIEW-09, VIEW-10)
    book(testbook[:1]); tap(*at(60, 104)); w(300)
    y0 = pg.locator('#page .blk').nth(4).bounding_box()['y']
    pg.click('.tools [data-arg="box"]'); w(300)
    y1 = pg.locator('#page .blk').nth(4).bounding_box()['y']
    check('B-07', 'tapping Box with the keyboard open moves no line on screen', abs(y1 - y0) < 1)

    # ---- B-08: the page jumps when a keyboard closes (VIEW-10)
    book(testbook[:1]); ev("document.querySelector('#stage').scrollTop=0"); tap(*at(60, 104 + 32 * 9)); w(300)
    drift = []
    for i in range(3):
        y0 = pg.locator('#page .blk').nth(2).bounding_box()['y']
        pg.click('.tools [data-do="kb"]'); w(300)
        drift.append(abs(pg.locator('#page .blk').nth(2).bounding_box()['y'] - y0))
        tap(*at(60, 104 + 32 * 9)); w(300)
    pg.set_viewport_size({'width': 360, 'height': 480}); w(300)          # the phone keyboard opens (the app is resized)
    y0 = pg.locator('#page .blk').nth(2).bounding_box()['y']
    pg.set_viewport_size({'width': 360, 'height': 800}); w(300)          # ... and closes
    drift.append(abs(pg.locator('#page .blk').nth(2).bounding_box()['y'] - y0))
    check('B-08', f'closing a keyboard moves nothing (drift {max(drift):.0f} px)', max(drift) < 1)

    # ---- B-01: one note written over another (NOTE-02..04)
    book(); tap(*at(40, 170))
    for key in ('1', '2', '3'): k(key)
    tap(*at(160, 170)); [k(x) for x in ('4', '5', '6')]
    tap(*at(100, 170)); [k(x) for x in ('7',) * 12]
    bl = boxes('#page .blk')
    check('B-01', 'writing between two notes never runs over the second one', not any(overlap(a, b, 1) for i, a in enumerate(bl) for b in bl[i + 1:]))

    # ---- B-02: old notes cut off at the right edge, not re-wrapped (PAGE-07, EDGE-28)
    book(testbook[7:8]); w(300)
    r = box('#page'); kk = ev('NB2.state.R.scale()'); edge = r['x'] + (ev("document.querySelector('#page').offsetWidth") - 14) * kk
    check('B-02', 'no writing past the right writing edge on an old page', all(b['x'] + b['width'] <= edge + 1 for b in boxes('#page .blk')))

    # ---- B-03: empty ( ) placeholders visible on a finished page (MATH-12)
    book(); tap(*at(60, 200)); k('( )'); k('▶'); k('5'); pg.click('.tools [data-do="kb"]'); w(300)
    dashed = ev("[...document.querySelectorAll('#page .row.empty')].filter(e=>getComputedStyle(e).borderStyle!=='none'&&e.getBoundingClientRect().width>0).length")
    check('B-03', 'no empty slot is drawn once the keys are closed', dashed == 0)

    # ---- B-05: the tool row hides Aa Style, Paper and Hide keys off the right (KEY-03)
    book(); tap(*at(60, 200))
    check('B-05', 'every tool is on screen without scrolling', ev("(()=>{const t=document.querySelector('.tools');return t.scrollWidth<=t.clientWidth+1})()"))

    # ---- B-06: the x² hold strip runs off the right edge and covers the tabs (KEY-08)
    xb = box('#kb [aria-label="x²"]'); pg.mouse.move(xb['x'] + 10, xb['y'] + 10); pg.mouse.down(); w(600)
    fp = box('#fpop'); pg.mouse.up(); w(100); ev("closePop()")
    check('B-06', 'the x² strip is on screen and clear of the tabs', fp and fp['x'] >= 0 and fp['x'] + fp['width'] <= 360 and not overlap(fp, box('#tabs')))

    # ---- B-12: after Hide keys the tab strip shows the wrong end, no tab marked (KEY-02)
    book(); tap(*at(60, 200)); ev("document.querySelector('#kb [data-tab=Phone]').click()"); w(300)
    pg.click('.tools [data-do="kb"]'); w(200); tap(*at(60, 260)); w(300)
    on, strip = box('#kb .tscroll .on'), box('#kb .tscroll')
    check('B-12', 'after Hide and show, the active tab is marked and fully in view', on and strip and on['x'] >= strip['x'] - 1 and on['x'] + on['width'] <= strip['x'] + strip['width'] + 1)
    book(testbook[:2]); tap(*at(60, 300)); ev("document.querySelector('#kb [data-tab=Calculus]').click()"); w(200)
    ev('NB2.turn(1,true)'); w(400); tap(*at(60, 300))
    on, strip = box('#kb .tscroll .on'), box('#kb .tscroll')
    check('B-12', 'after a page turn, the active tab (Calculus) is fully in view', on and strip and on['x'] >= strip['x'] - 1 and on['x'] + on['width'] <= strip['x'] + strip['width'] + 1)

    # ---- B-25: InkHand, the app's ABC keys: an i typed after f does not show; the f moves and a gap opens (20 Dec, 0.8.3).
    # Every character is its own element; the fonts' ligatures (fi, fl, ff, ffi, ft, ll; Inter's -> arrow) joined two of them
    # into one glyph, so the i was drawn with no width and InkHand drew no stroke for it. Checked in all four fonts, ink on and off.
    def glyphs():
        return ev("""[...document.querySelectorAll('#page .blk .c')].filter(e=>e.textContent.trim()).map(e=>{const r=e.getBoundingClientRect();return {t:e.textContent,x:r.left,w:r.width,ink:e.classList.contains('ih-g')}})""")
    WORD = 'fine fluff office ft hill'
    for hand in ["'Kalam'", "'Patrick Hand'", "'Caveat'", 'Inter']:
        for ink in (0, 1):
            book(); ev(f"S.hand={json.dumps(hand)};DATA.hand=S.hand;DATA.ink={{...(DATA.ink||{{}}),on:{ink},speed:'off'}};render()"); w(200)
            ev(f"document.fonts.load('18px '+{json.dumps(hand)})"); w(300)
            tap(*at(72, 224)); ev("document.querySelector('#kb [data-tab=ABC]').click()"); w(500)
            for ch in WORD:
                if ch == ' ': k('space')
                else: k(ch)
            w(300); g = glyphs()
            typed = ''.join(x['t'] for x in g)
            thin = [x['t'] for x in g if x['w'] < 1]
            order = all(g[i + 1]['x'] > g[i]['x'] + 0.5 for i in range(len(g) - 1))
            unink = [x['t'] for x in g if ink and not x['ink']]
            check('B-25', f'{hand} ink {ink}: "{WORD}" typed with the ABC keys, every letter drawn with width, left to right{" and in pen strokes" if ink else ""} ({typed}; thin {thin}; not inked {unink})',
                  typed == WORD.replace(' ', '') and not thin and order and not unink)
            if hand == "'Kalam'" and ink:
                # the control: with ligatures allowed again (as before 0.8.4), the i after f has no width: the bug as he saw it
                ev("document.querySelector('#page').style.cssText+=';font-variant-ligatures:normal;font-feature-settings:normal'"); w(100)
                ws = [x['w'] for x in glyphs()]
                ev("document.querySelector('#page').style.fontVariantLigatures='';document.querySelector('#page').style.fontFeatureSettings=''"); w(100)
                print(f'     control (ligatures on again): widths of f, i in "fine": {ws[:2]}')
                check('B-25', f'control: with ligatures allowed, Kalam joins f and i and the i loses its width ({ws[:2]})', len(ws) > 1 and ws[1] < 1)
    ev("S.hand=\"'Kalam'\";DATA.hand=S.hand;DATA.ink={...DATA.ink,on:0,speed:'normal'};S.tab='Basic';DATA.tab='Basic';render()"); w(200)

    # ---- B-26: Aa open while the phone keyboard (Phone tab) is up: Gboard kept typing into the note under the panel, and
    # InkHand's hand wrote over the panel (20 Dec, 0.8.3). Aa now closes the phone keyboard and takes its place (D-25); a tap outside
    # closes Aa and brings it back.
    book(); tap(*at(72, 224)); ev("document.querySelector('#kb [data-tab=Phone]').click()"); w(400)
    pg.keyboard.type('ab'); w(200)
    before = json.dumps(doc())
    focused = lambda: ev("document.activeElement&&document.activeElement.id==='phonein'")
    pg.click('.tools [data-do="tools"]'); w(300)
    check('B-26', 'opening Aa on the Phone tab closes the phone keyboard (its box loses the focus)', pg.locator('.pgtools').count() == 1 and not focused())
    pg.keyboard.type('zz'); w(200)
    check('B-26', 'keys pressed while Aa is open write nothing on the page', json.dumps(doc()) == before)
    ev("(()=>{const t=document.getElementById('phonein');t.value=t.value+'q';t.dispatchEvent(new Event('input'))})()"); w(300)
    check('B-26', 'a letter Gboard still sends while Aa is open is dropped, and closes Aa', json.dumps(doc()) == before and pg.locator('.pgtools').count() == 0)
    w(800)                                             # the click right after a closing is swallowed for 700 ms (STYLE-06)
    pg.click('.tools [data-do="tools"]'); w(400)
    check('B-26', 'Aa opens again on the Phone tab', pg.locator('.pgtools').count() == 1)
    pb = box('.pgtools') or {'x': 0, 'y': 800, 'width': 0, 'height': 0}
    check('B-26', f'Aa sits in the keyboard area at the foot of the screen ({pb})', pb and abs(pb['y'] + pb['height'] - 800) < 2)
    tap(180, max(120, pb['y'] - 100)); w(200)          # on the page, above the docked panel
    st = {'panel': pg.locator('.pgtools').count(), 'same': json.dumps(doc()) == before, 'focus': ev("document.activeElement&&(document.activeElement.id||document.activeElement.tagName)"), 'tab': ev('S.tab'), 'kb': ev('S.kb')}
    check('B-26', f'a tap on the page closes Aa, types nothing, and the phone keyboard comes back ({st})',
          st['panel'] == 0 and st['same'] and st['focus'] == 'phonein' and st['tab'] == 'Phone')
    pg.keyboard.type('c'); w(200)
    check('B-26', 'after Aa closes, the phone keyboard types into the note again', 'c' in json.dumps(doc()))
    pg.click('.tools [data-do="kb"]'); w(200); ev("S.tab='Basic';DATA.tab='Basic'")

    # ---- phone-only (Gboard): the nearest browser check
    book(); tap(*at(60, 200)); ev("document.querySelector('#kb [data-tab=Phone]').click()"); w(400)
    pg.keyboard.type('hello'); w(200)
    check('B-09', 'the phone keyboard keeps focus after typing', ev("document.activeElement&&document.activeElement.id==='phonein'"))
    kb = box('#kb')
    check('B-10', 'no gap between our bar and the bottom of the screen', kb and abs(kb['y'] + kb['height'] - 800) < 2)
    pg.set_viewport_size({'width': 360, 'height': 450}); w(300)
    t = box('.tools')
    check('B-15', 'with the phone keyboard open, our tools are still on screen', t and t['y'] >= 0 and t['y'] + t['height'] <= 450)
    pg.set_viewport_size({'width': 360, 'height': 800}); w(300)
    if shots: pg.screenshot(path=f'{shots}/spec_end.png')
    br.close()

bad = []
for bug in sorted(results):
    ok = all(r for _, r in results[bug])
    tag = 'phone' if bug in PHONE else (f'known, {KNOWN[bug]}' if bug in KNOWN else '')
    state = 'ok  ' if ok else 'FAIL'
    for name, r in results[bug]: print(f"{'ok  ' if r else 'FAIL'} {bug} {name}")
    if bug in PHONE: continue
    if bug in KNOWN and ok: bad.append(f'{bug} now passes: take it off KNOWN')
    if bug not in KNOWN and not ok: bad.append(f'{bug} fails')
missing = [b for b in [f'B-{i:02d}' for i in range(1, 20)] if b not in results]
if missing: bad.append('no check for ' + ', '.join(missing))
if errs: bad.append('page errors: ' + '; '.join(errs[:3]))
print(f"\n{sum(1 for b in results if b not in PHONE and b in KNOWN)} known bugs still open, " + ('ALL AS EXPECTED' if not bad else 'PROBLEMS:\n  ' + '\n  '.join(bad)))
raise SystemExit(1 if bad else 0)
