"""Spec stage S2, part 1 (0.7.7): notes without collisions, judged on what is drawn, at 360 x 800.
NOTE-02 a tap on writing goes into it, NOTE-03 a new note never starts on occupied space, NOTE-04 push-down (and EDGE-25),
NOTE-05 the hold menu, NOTE-06 moving (AT-07, EDGE-27), NOTE-10 menus on screen, EDGE-04 double-tapping Delete, and the
box at the writing edge that crossed the red margin line on the emulator (0.7.5).
Run: tools/build_www.sh <node_modules> && python3 tests/test_notes.py"""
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
    """two drawn boxes (screen px) share more than a hairline"""
    return a and b and a['x'] + pad < b['x'] + b['width'] and b['x'] + pad < a['x'] + a['width'] and a['y'] + pad < b['y'] + b['height'] and b['y'] + pad < a['y'] + a['height']

# ---- notes written straight into a page (page units: writing from 68, line 1 at 96, a line every 32)
ROW = lambda n: 96 + 32 * (n - 1)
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
    def book(pages=None, title='Notes', geo=True):
        """a new notebook, opened at its first page, normal view, keys closed. geo: the pages are already 600 wide"""
        if ev("S.screen==='book2'"): ev('closeBook()'); w(900)
        pg.set_viewport_size({'width': 360, 'height': 800})
        b = {'title': title, 'engine': 2, 'pages': pages or [{'nextId': 1, 'blocks': {}, 'order': []}]}
        if geo: b['geo'] = 2
        i = ev('t=>importText(t).added[0].id', json.dumps({'format': 'studyfolio-library', 'version': 1, 'books': [b]}))
        for _ in range(20):
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(900)
    testbook = json.loads((pathlib.Path(__file__).parent / 'fixtures/testbook.json').read_text())['books'][0]['pages']
    kk = lambda: ev('NB2.state.R.scale()')
    def at(x, y):
        """the screen point of page units (x, y)"""
        r = box('#page'); s = kk()
        return r['x'] + x * s, r['y'] + y * s
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    doc = lambda: ev('NB2.state.ed.ed.doc')
    cur = lambda: ev('NB2.state.ed.ed.cursor')
    def pbox(bid):
        """a note's drawn box in page units"""
        return ev(f"(()=>{{const e=document.querySelector('#page .blk[data-b=\"{bid}\"]');if(!e)return null;const r=e.getBoundingClientRect(),p=document.querySelector('#page').getBoundingClientRect(),k=p.width/600;return {{l:(r.left-p.left)/k,r:(r.right-p.left)/k,t:(r.top-p.top)/k,b:(r.bottom-p.top)/k}}}})()")
    sbox = lambda bid: box(f'#page .blk[data-b="{bid}"]')
    def overlaps():
        """every pair of notes whose drawn boxes share more than a hairline"""
        ids = doc()['order']; bx = {i: sbox(i) for i in ids}
        return [(a, b) for n, a in enumerate(ids) for b in ids[n + 1:] if overlap(bx[a], bx[b])]
    text = lambda bid: ''.join(n.get('v', ' ' if n['type'] == 'space' else '?') for n in doc()['blocks'][bid]['row'])
    ys = lambda: {i: b['y'] for i, b in doc()['blocks'].items()}
    def hold(bid, ms=600):
        r = sbox(bid); x, y = r['x'] + min(10, r['width'] / 2), r['y'] + r['height'] / 2
        touch('touchStart', [{'x': x, 'y': y}]); w(ms); touch('touchEnd', []); w(250)
    def drag(bid, dx, dy, steps=8, start=None):
        """hold a note, then drag it by (dx, dy) screen px and let go"""
        r = sbox(bid); x, y = start or (r['x'] + min(10, r['width'] / 2), r['y'] + r['height'] / 2)
        touch('touchStart', [{'x': x, 'y': y}]); w(600)
        for i in range(1, steps + 1): touch('touchMove', [{'x': x + dx * i / steps, 'y': y + dy * i / steps}]); w(30)
        touch('touchEnd', []); w(400)
    def undo(): ev('NB2.undo()'); w(150)
    def tall():
        """a fraction with a fraction in its denominator: about three lines tall, reaching well into the lines below"""
        for key in ('a⁄b', '1', '▶', 'a⁄b', '2', '▶', '3'): k(key)
        w(300)

    # ================= NOTE-02: a tap on writing goes into it =================
    P = Page(); eq = P.note(200, 5, '2x+4=10'); book([P.doc()])
    b = pbox(eq); mid = (b['t'] + b['b']) / 2
    spots = {'4 above its top': ((b['l'] + b['r']) / 2, b['t'] - 4), '4 below its foot': ((b['l'] + b['r']) / 2, b['b'] + 4),
             '4 left of it': (b['l'] - 4, mid), '5 right of its end': (b['r'] + 5, mid)}
    for name, (x, y) in spots.items():
        ev('S.kb=false;render()'); w(150)
        tap(*at(x, y)); c0 = cur(); n0 = len(doc()['order'])
        k('7'); same = len(doc()['order']) == n0 and '7' in text(eq)
        check(f'NOTE-02 a tap {name} puts the cursor in the note ({c0.get("block") if c0 else None}, now "{text(eq)}")', c0 and c0.get('block') == eq and same)
        undo()
    # the gap right after a note, on the same line, continues it
    ev('S.kb=false;render()'); w(150); b = pbox(eq)
    tap(*at(b['r'] + 12, mid)); c0 = cur(); k('5')
    check(f'NOTE-02 a tap in the gap just after a note continues it ("{text(eq)}")', c0 and c0.get('block') == eq and text(eq) == '2x+4=105' and len(doc()['order']) == 1)
    undo()

    # ================= NOTE-03: a new note never starts on occupied space =================
    ev('S.kb=false;render()'); w(150); b = pbox(eq)
    tap(*at(b['r'] + 19, mid)); k('5'); w(150)
    new = [i for i in doc()['order'] if i != eq]
    gap = pbox(new[0])['l'] - b['r'] if len(new) == 1 else None
    check(f'NOTE-03 a tap 19 after a note starts a new note at least 16 after it (new notes {len(new)}, gap {gap})', gap is not None and gap >= 16 - 0.5)
    undo()

    # 50 taps over and around the notes of the test notebook's first page: no new note overlaps another
    book(testbook[:1], geo=False)
    ids0 = doc()['order'][:10]; bad = []; taps = 0
    for bid in ids0:
        b = pbox(bid); mx, my = (b['l'] + b['r']) / 2, (b['t'] + b['b']) / 2
        for (x, y) in ((b['l'] - 4, my), (b['r'] + 4, my), (b['r'] + 10, my), (mx, b['t'] - 4), (mx, b['b'] + 3)):
            if not (68 <= x <= 586): continue
            ev('S.kb=false;render()'); w(120)
            before = set(doc()['order']); tap(*at(x, y)); k('7'); taps += 1
            for nid in set(doc()['order']) - before:
                nbx = sbox(nid)
                hit = [o for o in doc()['order'] if o != nid and overlap(nbx, sbox(o))]
                if hit: bad.append((round(x), round(y), hit[:2]))
            undo()
    check(f'NOTE-02/03 {taps} taps around the writing make no new note that overlaps {bad[:3]}', taps >= 40 and not bad)

    # ================= NOTE-04: push-down =================
    # a plain fraction only reaches into the top of the next line, clear of the writing there: nothing moves
    P = Page(); A = P.note(100, 5, 'y='); B = P.note(100, 6, '123'); book([P.doc()]); y0 = ys()
    tap(*at(pbox(A)['r'] - 2, ROW(5) + 20)); k('a⁄b'); k('1'); k('▶'); k('2'); w(300)
    check(f'NOTE-04 a plain fraction over a note on the next line, not touching it, moves nothing {overlaps()}', ys() == y0 and not overlaps())
    # a taller structure grows into the line below: the note under it moves down by the lines needed, with everything below it;
    # a note on the same line as the pushed one, beside it, stays; Undo puts both back
    P = Page(); A = P.note(100, 5, 'y='); B = P.note(100, 6, '123'); C = P.note(420, 6, 'side'); D = P.note(420, 9, 'low')
    book([P.doc()]); y0 = ys()
    tap(*at(pbox(A)['r'] - 2, ROW(5) + 20)); tall()
    y1 = ys(); ov = overlaps()
    check(f'NOTE-04 a fraction growing down pushes the note under it down ({y0[B]} -> {y1[B]})', y1[B] > y0[B] and (y1[B] - y0[B]) % 32 == 0)
    check(f'NOTE-04 ... everything below moves with it ({y0[D]} -> {y1[D]}), the note beside it on its line stays ({y1[C]})', y1[D] - y0[D] == y1[B] - y0[B] and y1[C] == y0[C] and y1[A] == y0[A])
    check(f'NOTE-04 ... and nothing overlaps {ov}', not ov)
    check('NOTE-04 ... by the exact number of lines needed (one more would leave an empty line)', pbox(B)['t'] - pbox(A)['b'] < 32)
    for _ in range(10):
        if text(A) == 'y=': break
        undo()
    check(f'NOTE-04 Undo puts both back ({ys()[B]})', text(A) == 'y=' and ys() == y0)

    # wrapping onto the next line pushes the writing there down (it is not written over, and the line is the very next one)
    P = Page(); A = P.note(68, 5, 'Start', 'text'); B = P.note(68, 6, 'abc'); E = P.note(68, 8, 'end')
    book([P.doc()]); y0 = ys()
    tap(*at(pbox(A)['r'] - 2, ROW(5) + 20))
    ev("for(const ch of ' and the quick brown fox jumps over the lazy dog, then runs far into the woods') NB2.act('tx',ch)"); w(400)
    d = doc(); cont = [i for i in d['order'] if i not in y0]
    y1 = ys(); ov = overlaps()
    check(f'NOTE-04 a wrapped line goes to the very next line ({[y1[i] for i in cont]})', len(cont) >= 1 and y1[cont[0]] == ROW(6))
    check(f'NOTE-04 ... and the writing there is pushed down ({y0[B]} -> {y1[B]}, {y0[E]} -> {y1[E]})', y1[B] > y0[B] and y1[E] - y0[E] == y1[B] - y0[B])
    check(f'NOTE-04 ... with no overlap {ov}', not ov)

    # EDGE-25: a chain of 20 notes under a growing note: each moves once, by the same amount, with no overlap
    P = Page(); A = P.note(100, 5, 'k='); chain = [P.note(100, 6 + i, str(i % 10)) for i in range(20)]
    book([P.doc()]); y0 = ys()
    tap(*at(pbox(A)['r'] - 2, ROW(5) + 20)); tall()
    y1 = ys(); moved = {y1[i] - y0[i] for i in chain}; ov = overlaps()
    check(f'EDGE-25 the chain of 20 moves together by one amount ({sorted(moved)}) with no overlap {ov[:3]}', len(moved) == 1 and moved.pop() > 0 and not ov)
    for _ in range(10):
        if text(A) == 'k=': break
        undo()
    check('EDGE-25 Undo puts the chain back', ys() == y0)

    # ================= NOTE-05: holding a note opens its menu and changes nothing =================
    P = Page(); n1 = P.note(68, 2, 'one'); n2 = P.note(500, 2, 'two'); n3 = P.note(68, 18, 'three'); n4 = P.note(500, 18, 'four')
    book([P.doc()]); d0 = doc()
    hold(n1)
    check('NOTE-05 a hold opens the menu, nothing typed or moved', pg.locator('#nbbar').is_visible() and doc() == d0 and not ev('S.kb'))
    ev('NB2.back()'); w(150)

    # ================= NOTE-10: menus stay on screen, 8 px from every edge, beside the note =================
    def bar_ok(bid, label):
        hold(bid); bar = box('#nbbar'); nb = sbox(bid); st = box('#stage')
        low = min([b_['y'] for b_ in [box('#kb'), box('.tools')] if b_] + [st['y'] + st['height']])
        btns = [box(f'#nbbar button >> nth={i}') for i in range(pg.locator('#nbbar button').count())]
        inside = bar and bar['x'] >= 8 - 0.5 and bar['x'] + bar['width'] <= 360 - 8 + 0.5 and bar['y'] >= st['y'] + 8 - 0.5 and bar['y'] + bar['height'] <= low - 8 + 0.5
        every = len(btns) == 5 and all(b_ and b_['x'] >= 0 and b_['x'] + b_['width'] <= 360 and b_['y'] >= st['y'] and b_['y'] + b_['height'] <= low for b_ in btns)
        clear = bar and not overlap(bar, nb, 0)
        check(f'NOTE-10 {label}: the menu is on screen 8 px from the edges, every action showing, not over the note ({bar})', inside and every and clear)
        ev('NB2.back()'); w(150)
    bar_ok(n1, 'top left'); bar_ok(n2, 'top right')
    # the bottom corners with the keys open: the last lines above the keys
    tap(*at(300, ROW(25) + 10)); ev('NB2.follow()'); w(200)
    ev(f"(()=>{{const s=$('#stage'),e=document.querySelector('#page .blk[data-b=\"{n3}\"]').getBoundingClientRect(),k=$('#kb').getBoundingClientRect();s.scrollTop+=e.bottom-(k.top-30)}})()"); w(300)
    bar_ok(n3, 'bottom left, keys open'); bar_ok(n4, 'bottom right, keys open')
    # zoomed in to 300%, a note at the right of the screen
    ev('S.kb=false;render();setZoom(3)'); w(300)
    ev(f"(()=>{{const s=$('#stage'),e=document.querySelector('#page .blk[data-b=\"{n2}\"]').getBoundingClientRect(),r=s.getBoundingClientRect();s.scrollLeft+=e.right-(r.right-20);s.scrollTop+=e.top-(r.top+60)}})()"); w(300)
    bar_ok(n2, 'at 300%, right edge')
    ev('setZoom(1)'); w(200)

    # ================= EDGE-04: double-tapping Delete removes only one note =================
    P = Page(); keep = [P.note(68, 3, 'top'), P.note(68, 4, 'mid'), P.note(68, 6, 'away')]
    book([P.doc()]); hold(keep[1]); dl = box('#nbbar [data-a="del"]')
    x, y = dl['x'] + dl['width'] / 2, dl['y'] + dl['height'] / 2
    pg.touchscreen.tap(x, y); w(90); pg.touchscreen.tap(x, y); w(400)
    left_ = doc()['order']
    check(f'EDGE-04 a double tap on Delete removes only that note ({left_})', left_ == [keep[0], keep[2]])

    # ================= NOTE-06 / AT-07: moving a note =================
    P = Page(); B = P.note(200, 6, '2x=6'); E = P.note(200, 8, 'x=3'); M = P.note(200, 12, 'note')
    book([P.doc()]); y0 = ys(); s = kk()
    drag(M, 0, (ROW(6) - ROW(12)) * s)                     # straight onto 2x=6
    y1 = ys(); ov = overlaps()
    check(f'AT-07 a note dropped on writing pushes it down ({y0[B]} -> {y1[B]}, dropped at {y1[M]})', y1[M] == ROW(6) and y1[B] > y0[B] and y1[E] - y0[E] == y1[B] - y0[B])
    check(f'AT-07 ... with no overlap {ov}', not ov)
    undo()
    check('AT-07 one Undo puts both back', ys() == y0)
    # snapping: dropped 9 units right of the note above, it lines up under it
    drag(M, 9 * s, (ROW(9) - ROW(12)) * s)
    check(f'NOTE-06 the dropped note snaps to the x of the note above ({doc()["blocks"][M]["x"]})', doc()['blocks'][M]['x'] == 200 and ys()[M] == ROW(9))
    undo()
    # EDGE-27: into the margin column, it snaps right of the red line
    drag(M, -170 * s, 0)
    mb = pbox(M)
    check(f'EDGE-27 a note moved into the margin snaps right of the red line (x {doc()["blocks"][M]["x"]}, drawn from {mb["l"]:.1f})', doc()['blocks'][M]['x'] == 68 and mb['l'] >= 62)
    undo()
    # a drop outside the paper puts the note back: with the keys open, let go over the keys
    tap(*at(500, ROW(20))); y0 = ys(); xs0 = {i: b_['x'] for i, b_ in doc()['blocks'].items()}
    kb = box('#kb'); r = sbox(M); sx, sy = r['x'] + 10, r['y'] + r['height'] / 2
    drag(M, 0, kb['y'] + kb['height'] / 2 - sy, start=(sx, sy))
    check(f'NOTE-06 a drop over the keys (off the paper) puts the note back ({ys()[M]})', ys() == y0 and {i: b_['x'] for i, b_ in doc()['blocks'].items()} == xs0)

    # ================= the box at the writing edge never crosses the red margin line (seen on the emulator, 0.7.5) =================
    P = Page(); bx = P.note(68, 4, 'boxed'); book([P.doc()])
    ev(f"NB2.state.ed.styleBlock('{bx}',{{box:true}});NB2.relayout()"); w(200)
    if Image:
        for state in ('drawn', 'being written'):
            if state == 'being written': ev(f"NB2.state.ed.setCursor({{block:'{bx}',row:'root',after:null,hint:0}});NB2.relayout()"); w(200)
            ev("setZoom(600/360);$('#stage').scrollLeft=0;$('#stage').scrollTop=0"); w(300)
            b = pbox(bx); r = box('#page'); s = kk()
            shot = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); D = shot.size[0] / 360   # device pixels per px
            ink = lambda q: q[2] > q[0] + 10 and q[1] < 150                      # the note's blue-black ink, not the pale blue rule
            amber = lambda q: q[0] > 140 and q[2] < 100 and 90 < q[1] < 170       # the outline of the note being written
            px = lambda u: (r['x'] + u * s) * D                                   # page units across -> device pixels
            ya, yb = int((r['y'] + (b['t'] - 12) * s) * D), int((r['y'] + (b['b'] + 12) * s) * D)
            xa, xb = int(px(54)), int(px(62.5))
            inside = 0 <= xa < xb <= shot.size[0] and 0 <= ya < yb <= shot.size[1]
            hits = [round((x / D - r['x']) / s, 1) for x in range(max(0, xa), min(shot.size[0], xb)) for y in range(max(0, ya), min(shot.size[1], yb)) if ink(shot.getpixel((x, y))) or amber(shot.getpixel((x, y)))]
            check(f'red line: a boxed note at the writing edge ({state}) draws nothing on or left of the red line (on screen {inside}, first at {min(hits) if hits else "-"})', inside and not hits)
            ev('setZoom(1)'); w(150)
    else:
        print('skip red line pixels (no Pillow)')

    # ================= AT-04 / AT-05: the parts of S2 still to come (0.7.8, 0.7.9), reported only =================
    book(testbook[6:7], geo=False); ov0 = overlaps()
    ev('setSize(28)'); w(500); ov1 = overlaps()
    edge = max(pbox(i)['r'] for i in doc()['order'])
    info(f'AT-04 size 28 on the crowded page: no overlap ({len(ov1)} pairs, {len(ov0)} before) and nothing past 586 ({edge:.0f})', not ov1 and edge <= 586)
    ev('setSize(18)'); w(300)
    info('AT-05 insert and remove lines: the line menu comes in 0.7.8', False)

    if errs: check('no page errors ' + '; '.join(errs[:3]), False)
    br.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
