"""Spec stage S2, part 2 (0.7.8): lines and the page, judged on what is drawn, at 360 x 800.
LINE-02 hold an empty line for the line menu, LINE-03 insert lines, LINE-04 remove a line, LINE-05 next line aligns the
step, LINE-06 line actions undo, PAGE-08 the page grows, PAGE-09 it shrinks back, PAGE-12 a clean empty page,
UNDO-01 everything undoes (AT-13 without numbering, which is S3), EDGE-23 a hold right after typing, EDGE-24 inserting
with writing on the last line, and AT-05.
Run: tools/build_www.sh <node_modules> && python3 tests/test_lines.py"""
import functools, http.server, io, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
try:
    from PIL import Image
except ImportError:
    Image = None

fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)
def info(name, ok):
    """a part of an acceptance test that belongs to a later part of S2: reported, never failing the run"""
    print(('info ok   ' if ok else 'info open ') + name)
def overlap(a, b, pad=1):
    return a and b and a['x'] + pad < b['x'] + b['width'] and b['x'] + pad < a['x'] + a['width'] and a['y'] + pad < b['y'] + b['height'] and b['y'] + pad < a['y'] + a['height']

ROW = lambda n: 96 + 32 * (n - 1)
PAGE_H = 1408
class Page:
    def __init__(self): self.n = 1; self.blocks = {}; self.order = []
    def note(self, x, line, text, mode='math'):
        bid = f'b{self.n}'; self.n += 1; row = []
        for ch in text:
            if ch == ' ' and mode == 'math': row.append({'id': f'n{self.n}', 'type': 'space'})
            else: row.append({'id': f'n{self.n}', 'type': 'char', 'v': ch, 'mode': mode})
            self.n += 1
        self.blocks[bid] = {'id': bid, 'x': x, 'y': ROW(line), 'row': row}; self.order.append(bid); return bid
    def doc(self): return {'nextId': self.n + 1, 'blocks': self.blocks, 'order': self.order}

with sync_playwright() as p:
    br = p.chromium.launch()
    c = br.new_context(viewport={'width': 360, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); enter(pg)
    box = lambda sel: pg.locator(sel).first.bounding_box() if pg.locator(sel).count() else None
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(60))
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def book(pages=None, title='Lines'):
        if ev("S.screen==='book2'"): ev('closeBook()'); w(900)
        pg.set_viewport_size({'width': 360, 'height': 800})
        b = {'title': title, 'engine': 2, 'geo': 2, 'pages': pages or [{'nextId': 1, 'blocks': {}, 'order': []}]}
        i = ev('t=>importText(t).added[0].id', json.dumps({'format': 'studyfolio-library', 'version': 1, 'books': [b]}))
        for _ in range(20):
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(900)
        return i
    def reopen(i):
        ev('closeBook()'); w(900)
        for _ in range(20):
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(900)
    kk = lambda: ev('NB2.state.R.scale()')
    def show(y, pos=0.4):
        """scroll so page unit y sits at `pos` of the stage's height"""
        ev(f"(()=>{{const s=$('#stage'),r=s.getBoundingClientRect(),p=$('#page').getBoundingClientRect(),k=NB2.state.R.scale();s.scrollTop+=p.top+{y}*k-(r.top+r.height*{pos})}})()"); w(200)
    def at(x, y):
        r = box('#page'); s = kk()
        return r['x'] + x * s, r['y'] + y * s
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    def hold_at(x, y, ms=650):
        touch('touchStart', [{'x': x, 'y': y}]); w(ms); touch('touchEnd', []); w(300)
    doc = lambda: ev('NB2.state.ed.ed.doc')
    cur = lambda: ev('NB2.state.ed.ed.cursor')
    sbox = lambda bid: box(f'#page .blk[data-b="{bid}"]')
    def pbox(bid):
        return ev(f"(()=>{{const e=document.querySelector('#page .blk[data-b=\"{bid}\"]');if(!e)return null;const r=e.getBoundingClientRect(),p=document.querySelector('#page').getBoundingClientRect(),k=p.width/600;return {{l:(r.left-p.left)/k,r:(r.right-p.left)/k,t:(r.top-p.top)/k,b:(r.bottom-p.top)/k}}}})()")
    ys = lambda: {i: b['y'] for i, b in doc()['blocks'].items()}
    # the drawn tops of the notes, in page units: what he sees, not the stored numbers
    drawn = lambda: {i: round(pbox(i)['t']) for i in doc()['order']}
    page_len = lambda: ev("(()=>{const p=$('#page').getBoundingClientRect();return Math.round(p.height/NB2.state.R.scale())})()")
    text = lambda bid: ''.join(n.get('v', ' ' if n['type'] == 'space' else '?') for n in doc()['blocks'][bid]['row'])
    def undo(): ev('NB2.undo()'); w(150)
    def redo(): ev('NB2.redo()'); w(150)
    menu = lambda: pg.locator('#nbbar.line').count() == 1 and pg.locator('#nbbar.line').is_visible()
    def line_menu(line, x=80):
        """hold an empty spot of a line (page units x, the middle of the line)"""
        show(ROW(line)); hold_at(*at(x, ROW(line) + 16))
        return menu()
    def press(a): pg.click(f'#nbbar.line [data-a="{a}"]'); w(300)
    def overlaps():
        ids = doc()['order']; bx = {i: sbox(i) for i in ids}
        return [(a, b) for n, a in enumerate(ids) for b in ids[n + 1:] if overlap(bx[a], bx[b])]

    # ================= LINE-02: hold an empty line for the line menu =================
    P = Page(); U = P.note(68, 3, 'top'); A = P.note(300, 10, '2x+4=10'); R = P.note(420, 12, 'rough'); D = P.note(68, 16, 'x=3')
    book([P.doc()]); d0 = doc()
    ok = line_menu(10)
    check('LINE-02 a hold on an empty spot of a line opens the line menu', ok)
    check('LINE-02 ... without opening the keyboard, typing or moving anything', not ev('S.kb') and pg.locator('#kb').count() == 0 and doc() == d0)
    labels = [pg.locator('#nbbar.line button').nth(i).inner_text() for i in range(pg.locator('#nbbar.line button').count())]
    check(f'LINE-02 the menu offers Insert 1 line, Insert 3 lines, Remove line ({labels})', labels == ['Insert 1 line', 'Insert 3 lines', 'Remove line'])
    check('LINE-02 Remove line is greyed on a line that has writing', pg.locator('#nbbar.line [data-a="rm"]').is_disabled())
    hl = box('#page .lnhl'); s = kk(); r = box('#page')
    check(f'LINE-02 the held line is highlighted across the page ({hl})', hl and abs(hl['y'] - (r['y'] + ROW(10) * s)) < 3 and abs(hl['height'] - 32 * s) < 3 and hl['width'] >= r['width'] - 2)
    # on screen, 8 px from the edges, not over the line
    bar = box('#nbbar'); st = box('#stage')
    check(f'LINE-02 the line menu is on screen and clear of the held line ({bar})', bar and bar['x'] >= 7.5 and bar['x'] + bar['width'] <= 352.5 and bar['y'] >= st['y'] + 7.5 and bar['y'] + bar['height'] <= st['y'] + st['height'] - 7.5 and not overlap(bar, hl, 0))
    # Back closes it, and nothing else
    ev('goBack()'); w(200)
    check('LINE-02 Back closes the line menu, the notebook stays open', not menu() and pg.locator('#page .lnhl').count() == 0 and ev("S.screen==='book2'"))
    # a tap elsewhere closes it and does nothing else (contract rule 6)
    line_menu(10); tap(*at(200, ROW(20) + 16))
    check('LINE-02 a tap elsewhere closes the menu and places no cursor', not menu() and not ev('S.kb') and doc() == d0)
    ok = line_menu(14)
    check('LINE-02 on an empty line, Remove line can be pressed', ok and not pg.locator('#nbbar.line [data-a="rm"]').is_disabled())
    ev('NB2.back()'); w(150)
    # a hold that moves is a scroll, not a hold
    show(ROW(14)); x, y = at(80, ROW(14) + 16)
    touch('touchStart', [{'x': x, 'y': y}])
    for i in range(1, 6): touch('touchMove', [{'x': x, 'y': y - 12 * i}]); w(40)
    w(500); touch('touchEnd', []); w(300)
    check('LINE-02 a finger that moves (a scroll) opens no menu', not menu())

    # ================= LINE-03 / LINE-06: insert lines =================
    t0 = drawn(); y0 = ys()
    line_menu(10); press('ins3'); t1 = drawn()
    check(f'LINE-03 Insert 3 lines on line 10 moves its equation to line 13 ({y0[A]} -> {ys()[A]})', ys()[A] == ROW(13))
    check(f'LINE-03 ... everything below moves 3 lines on the page as drawn, the note above stays ({t0} -> {t1})', all(t1[i] - t0[i] == 96 for i in (A, R, D)) and t1[U] == t0[U])
    check('LINE-03 the menu closes after an insert', not menu())
    undo()
    check('LINE-06 one Undo restores the exact layout', drawn() == t0 and ys() == y0)
    redo()
    check('LINE-06 Redo inserts the lines again', drawn() == t1)
    undo()
    line_menu(3, 300); press('ins1')
    check('LINE-03 Insert 1 line (held beside the note on line 3) moves that line and all below by one', ys()[U] == ROW(4) and ys()[A] == ROW(11))
    undo()

    # ================= LINE-04 / LINE-06: remove a line =================
    line_menu(14); press('rm'); t2 = drawn()
    check(f'LINE-04 removing the empty line 14 pulls the note below up one line ({y0[D]} -> {ys()[D]})', ys()[D] == ROW(15) and t2[D] - t0[D] == -32 and t2[A] == t0[A])
    undo()
    check('LINE-06 one Undo puts the removed line back', drawn() == t0)
    redo(); check('LINE-06 Redo removes it again', drawn() == t2)
    undo()
    # a line with writing far along it: Remove line is greyed and pressing it does nothing
    line_menu(12, 100)
    rm = pg.locator('#nbbar.line [data-a="rm"]'); dis = rm.is_disabled()
    rm.click(force=True); w(200)
    check('LINE-04 a line with rough work on it cannot be removed', dis and ys() == y0)
    ev('NB2.back()'); w(150)

    # ================= EDGE-23: holding an empty line right after typing =================
    tap(*at(100, ROW(20) + 16)); k('7'); k('8'); w(200)
    kb_open = ev('S.kb'); n0 = len(doc()['order'])
    ok = line_menu(22)
    check(f'EDGE-23 a hold on an empty line right after typing opens the line menu (keys were open {kb_open})', kb_open and ok)
    check('EDGE-23 ... and the keyboard closes, nothing typed', not ev('S.kb') and pg.locator('#kb').count() == 0 and len(doc()['order']) == n0)
    ev('NB2.back()'); w(150)

    # ================= AT-05 / PAGE-08 / PAGE-09 / EDGE-24: writing on the last line, insert and remove =================
    P = Page(); top = P.note(68, 5, 'start'); last = P.note(68, 41, 'x = 5 last line'); i_ = book([P.doc()])
    check(f'PAGE-08 a page with writing on its last line is 1408 long ({page_len()})', page_len() == PAGE_H)
    t0 = drawn(); txt = text(last)
    line_menu(35); press('ins3')
    check(f'AT-05 / EDGE-24 Insert 3 lines above the last-line writing: the page is 3 lines longer ({page_len()})', page_len() == PAGE_H + 96)
    lb = pbox(last)
    check(f'AT-05 / EDGE-24 ... the writing is whole, on line 44, on the paper (its padding may hang 6 below) ({lb})', ys()[last] == ROW(44) and text(last) == txt and lb['t'] < page_len() and lb['b'] <= page_len() + 12 and drawn()[last] - t0[last] == 96)
    # the new part of the page is ruled paper too, and it can be scrolled into view
    show(ROW(44) + 16, 0.5); lb = sbox(last); st = box('#stage')
    check('PAGE-08 the writing on the new line can be brought on screen', lb and st['y'] <= lb['y'] and lb['y'] + lb['height'] <= st['y'] + st['height'])
    if Image:
        r = box('#page'); s = kk()
        y_a = r['y'] + (ROW(43) + 20) * s; y_b = r['y'] + (ROW(43) + 34) * s
        im = Image.open(io.BytesIO(pg.screenshot(clip={'x': r['x'] + 4, 'y': y_a, 'width': 40, 'height': y_b - y_a}))).convert('RGB')
        blue = any(q[2] > q[0] + 25 and q[2] > 120 for x in range(im.size[0]) for y in range(im.size[1]) for q in [im.getpixel((x, y))])
        check('PAGE-08 ruling continues on the new part of the page (a blue line drawn at line 43)', blue)
    # remove the 3 empty lines: back to 1408
    for _ in range(3):
        line_menu(35); press('rm')
    check(f'PAGE-09 / AT-05 removing the 3 lines puts the writing back on line 41 and the page back to 1408 ({page_len()})', ys()[last] == ROW(41) and page_len() == PAGE_H and drawn() == t0)
    undo(); undo(); undo()
    check(f'AT-05 Undo three times gives the longer page again ({page_len()})', page_len() == PAGE_H + 96 and ys()[last] == ROW(44))
    redo(); redo(); redo()
    check('AT-05 Redo three times gives 1408 again', page_len() == PAGE_H and ys()[last] == ROW(41))
    undo(); undo(); undo()
    # a grown page is kept as it is when the notebook is closed and opened again
    reopen(i_)
    check(f'PAGE-08 the grown page is kept after closing and reopening ({ys().get(last)}, {page_len()})', ys().get(last) == ROW(44) and page_len() == PAGE_H + 96)

    # a push-down at the foot now makes room instead of refusing: a tall fraction on line 40 over writing on line 41
    P = Page(); A = P.note(100, 40, 'y='); B = P.note(100, 41, 'end'); book([P.doc()])
    show(ROW(40)); tap(*at(pbox(A)['r'] - 2, ROW(40) + 20))
    for key in ('a⁄b', '1', '▶', 'a⁄b', '2', '▶', '3'): k(key)
    w(400)
    note = ev("(document.querySelector('#nbnote')||{}).textContent||''")
    check(f'PAGE-08 a fraction growing on line 40 pushes the last line down onto new lines ({ys()[B]}, page {page_len()}, notice "{note}")', ys()[B] > ROW(41) and page_len() > PAGE_H and 'No room' not in note and not overlaps())

    # next line on the last line: the page grows, writing does not jump to the next page (D-10)
    P = Page(); A = P.note(100, 41, 'a=1'); book([P.doc()])
    show(ROW(41)); tap(*at(pbox(A)['r'] - 2, ROW(41) + 20)); pages0 = ev('book().pages.length')
    ev('NB2.nextLine()'); w(300); k('2'); w(300)
    new = [i for i in doc()['order'] if i != A]
    check(f'PAGE-08 next line on the last line writes on a new line of the same page ({[ys()[i] for i in new]}, page {page_len()})', ev('S.pg') == 0 and len(new) == 1 and ys()[new[0]] == ROW(42) and page_len() == PAGE_H + 32)
    cr = box('#caret'); kb_ = box('#kb')
    check('PAGE-08 ... and that line is above the keys', cr and kb_ and cr['y'] + cr['height'] <= kb_['y'])

    # ================= LINE-05: next line aligns the step =================
    P = Page(); A = P.note(120, 6, '2x+4=10'); book([P.doc()])
    tap(*at(pbox(A)['r'] - 2, ROW(6) + 20)); ev('NB2.nextLine()'); w(200); c0 = cur()
    check(f'LINE-05 next line after a step at x 120 puts the cursor at x 120 on the next line ({c0})', c0.get('free') and c0['x'] == 120 and c0['y'] == ROW(7))
    k('2'); k('3'); w(200)
    new = [i for i in doc()['order'] if i != A]
    nb_, ab_ = pbox(new[0]) if new else None, pbox(A)
    check(f'LINE-05 ... and the new step is drawn under the first one, lined up ({nb_ and round(nb_["l"] - ab_["l"], 1)})', nb_ and abs(nb_['l'] - ab_['l']) < 1)
    # writing in the way on the next line: the cursor goes to the line below that writing
    P = Page(); A = P.note(120, 6, '2x=6'); B = P.note(110, 7, 'old step'); book([P.doc()])
    tap(*at(pbox(A)['r'] - 2, ROW(6) + 20)); ev('NB2.nextLine()'); w(200); c0 = cur()
    check(f'LINE-05 with writing in the way on the next line, the cursor goes to the line below it ({c0})', c0.get('free') and c0['x'] == 120 and c0['y'] == ROW(8))

    # ================= PAGE-12: a clean empty page =================
    def paper_png():
        ev('S.kb=false;S.bars=false;render()'); w(400); ev("$('#stage').scrollTop=0"); w(200)
        r = box('#page'); return pg.screenshot(clip={'x': r['x'], 'y': r['y'] + 90, 'width': r['width'], 'height': 500})
    book(); blank = paper_png()
    tap(*at(150, ROW(5) + 16))
    for key in ('3', 'a⁄b', '4', 'x²'): k(key)
    k('▶'); k('2'); w(200)
    for _ in range(14): k('⌫')
    w(300)
    check(f'PAGE-12 a page cleared with ⌫ has no notes left ({doc()["order"]})', doc()['order'] == [])
    cleared = paper_png()
    if Image:
        a = Image.open(io.BytesIO(blank)).convert('L'); b = Image.open(io.BytesIO(cleared)).convert('L')
        diff = sum(1 for x in range(0, a.size[0], 2) for y in range(0, a.size[1], 2) if abs(a.getpixel((x, y)) - b.getpixel((x, y))) > 40)
        check(f'PAGE-12 ... and it draws the same as a new page ({diff} differing points)', a.size == b.size and diff == 0)
    # a space typed on empty paper leaves no invisible note behind
    book(); tap(*at(150, ROW(5) + 16)); pg.click('#kb [data-tab="ABC"]'); w(200)
    ev("NB2.act('tx',' ')"); w(100); tap(*at(300, ROW(12) + 16)); w(200)
    check(f'PAGE-12 a space typed on empty paper, then a tap elsewhere, leaves no invisible note ({doc()["order"]})', doc()['order'] == [])
    ev("S.tab='Basic'")

    # ================= UNDO-01: AT-13 (type, fraction, style, move, insert line, delete; numbering comes with S3) =================
    P = Page(); W0 = P.note(200, 8, 'w=1'); book([P.doc()])
    # the writing and places only: the id counter never goes back, not even on Undo
    page_now = lambda: json.dumps({'blocks': doc()['blocks'], 'order': doc()['order']}, sort_keys=True)
    snaps = [page_now()]
    def step(fn):
        fn(); w(250); snaps.append(page_now())
    step(lambda: (tap(*at(100, ROW(4) + 16)), k('5')))                            # type
    step(lambda: k('a⁄b'))                                                       # fraction
    nid = [i for i in doc()['order'] if i != W0][0]
    step(lambda: ev(f"NB2.state.ed.styleBlock('{nid}',{{box:true}});NB2.relayout()"))   # style
    step(lambda: ev(f"NB2.state.ed.moveBlock('{nid}',300,{ROW(6)});NB2.relayout()"))     # move
    step(lambda: (line_menu(5), press('ins1')))                                  # insert line
    step(lambda: ev(f"NB2.state.ed.deleteBlock('{W0}');NB2.relayout()"))         # delete
    distinct = len(set(snaps)) == len(snaps)
    back_ok = True
    for i in range(len(snaps) - 1, 0, -1):
        undo()
        if page_now() != snaps[i - 1]: back_ok = False
    check(f'UNDO-01 each of type, fraction, style, move, insert line, delete undoes one step at a time (distinct steps {distinct})', distinct and back_ok)
    fwd_ok = True
    for i in range(1, len(snaps)):
        redo()
        if page_now() != snaps[i]: fwd_ok = False
    check('UNDO-01 ... and Redo puts each back exactly', fwd_ok)

    # ================= AT-04: the part of S2 still to come (0.7.9), reported only =================
    testbook = json.loads((pathlib.Path(__file__).parent / 'fixtures/testbook.json').read_text())['books'][0]['pages']
    book(testbook[6:7]); ov0 = overlaps()
    ev('setSize(28)'); w(500); ov1 = overlaps()
    edge = max(pbox(i)['r'] for i in doc()['order'])
    info(f'AT-04 size 28 on the crowded page: no overlap ({len(ov1)} pairs, {len(ov0)} before) and nothing past 586 ({edge:.0f}): re-wrapping is 0.7.9', not ov1 and edge <= 586)
    ev('setSize(18)'); w(300)

    if errs: check('no page errors ' + '; '.join(errs[:3]), False)
    br.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
