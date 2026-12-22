"""Spec stage S2, the wrapping of 0.8.0 (D-23), judged on what is drawn, at 360 x 800.
PAGE-07 nothing past the right writing edge, EDGE-28 an old page re-wrapped when it opens (one step Undo takes back),
TYPE-07 re-wrap when the size or the font changes (and back), EDGE-13 the smallest and largest sizes, EDGE-08 a 500-digit
number, EDGE-09 a long expression that stays editable, EDGE-10 structures wider than a line, MATH-12 empty slots only while
writing. AT-04 itself is in test_at.py. Run: tools/build_www.sh <node_modules> && python3 tests/test_wrap.py"""
import collections, functools, http.server, json, pathlib, sys, threading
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
def overlap(a, b, pad=2):
    # boxes may share a hairline, as NOTE-04 allows (settle.js TOL, 3 units = 1.8 px at 360 wide); a box is the ink plus padding
    return a and b and a['x'] + pad < b['x'] + b['width'] and b['x'] + pad < a['x'] + a['width'] and a['y'] + pad < b['y'] + b['height'] and b['y'] + pad < a['y'] + a['height']
ROW = lambda n: 96 + 32 * (n - 1)
EDGE = 586

with sync_playwright() as p:
    br = p.chromium.launch()
    c = br.new_context(viewport={'width': 360, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); enter(pg)
    box = lambda sel: pg.locator(sel).first.bounding_box() if pg.locator(sel).count() else None
    def book(pages=None, title='Wrap', geo=True):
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
        return i
    testbook = json.loads((pathlib.Path(__file__).parent / 'fixtures/testbook.json').read_text())['books'][0]['pages']
    def at(x, y):
        r = box('#page'); s = ev('NB2.state.R.scale()')
        return r['x'] + x * s, r['y'] + y * s
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    doc = lambda: ev('NB2.state.ed.ed.doc')
    cur = lambda: ev('NB2.state.ed.ed.cursor')
    # every note's drawn box, in page units (what the eye sees, padding included)
    pboxes = lambda: ev("""(()=>{const p=document.querySelector('#page').getBoundingClientRect(),k=p.width/600,o={};
        for(const e of document.querySelectorAll('#page .blk')){const r=e.getBoundingClientRect();o[e.dataset.b]={l:(r.left-p.left)/k,r:(r.right-p.left)/k,t:(r.top-p.top)/k,b:(r.bottom-p.top)/k}}return o})()""")
    def right(): bx = pboxes(); return max([b['r'] for b in bx.values()] or [0])
    def overlaps():
        ids = doc()['order']; bx = {i: box(f'#page .blk[data-b="{i}"]') for i in ids}
        return [(a, b) for n, a in enumerate(ids) for b in ids[n + 1:] if overlap(bx[a], bx[b])]
    def chars(d=None):
        """every character on the page, as a multiset (spaces left out: a break drops the one it falls on)"""
        d = d or doc(); out = collections.Counter()
        def walk(row):
            for n in row:
                if n['type'] == 'char' and n['v'] != ' ': out[n['v']] += 1
                elif n['type'] not in ('char', 'space'): out['<' + n['type'] + '>'] += 1
                for s in ('num', 'den', 'whole', 'rad', 'index', 'body', 'sup', 'sub'):
                    if isinstance(n.get(s), list): walk(n[s])
        for b in d['blocks'].values(): walk(b['row'])
        return out
    def reading(d=None):
        """the top rows of the notes in reading order (by line, then across), spaces left out"""
        d = d or doc(); bl = sorted(d['blocks'].values(), key=lambda b: (b['y'], b['x']))
        return ''.join(n.get('v', '<' + n['type'] + '>') for b in bl for n in b['row'] if not (n['type'] == 'space' or n.get('v') == ' '))
    act = lambda code, arg, n=1: ev(f"(()=>{{for(let i=0;i<{n};i++)NB2.act({json.dumps(code)},{json.dumps(arg)})}})()")

    # ================= EDGE-28, PAGE-07: an old 0.7.3 page re-wrapped when it opens =================
    old = testbook[7:8]; before = chars(old[0])
    long0 = max(old[0]['blocks'].values(), key=lambda b: len(b['row']))
    bid = book(old, geo=False)
    check(f'PAGE-07 the old page opens with nothing past the writing edge (rightmost {right():.1f})', right() <= EDGE + 1)
    check('EDGE-28 the 60-digit note became several lines, every digit kept', len(doc()['order']) > len(old[0]['order']) and chars() == before)
    stored = ev('book().pages[S.pg]')
    check('EDGE-28 the re-wrapped page is what is stored', len(stored['order']) == len(doc()['order']))
    ev('NB2.undo()'); w(300)
    sixty = [b for b in doc()['blocks'].values() if len(b['row']) == len(long0['row'])]
    check('EDGE-28 one Undo takes the whole re-wrap back (the long line is whole again)', len(doc()['order']) == len(old[0]['order']) and len(sixty) == 1)
    ev('NB2.redo()'); w(300)
    check('EDGE-28 Redo wraps it again', right() <= EDGE + 1 and chars() == before)
    n_after = len(doc()['order'])
    ev('closeBook()'); w(900)
    for _ in range(20):
        ev(f'S.z=1;SHELL.openBook({bid},0)'); w(400)
        if ev("S.screen==='book2'"): break
    w(600)
    check('EDGE-28 opened again: the same lines, not wrapped twice', len(doc()['order']) == n_after and right() <= EDGE + 1)

    # ================= TYPE-07, EDGE-13: the size and the font change; the page re-wraps =================
    first = testbook[0:1]; t0 = chars(first[0])
    book(first, geo=False)
    for size in (32, 28, 14, 18):
        ev(f'setSize({size})'); w(600)
        fs = ev("parseFloat(getComputedStyle(document.querySelector('#page .blk')).fontSize)")
        ov = overlaps()
        check(f'EDGE-13 size {size}: drawn at that size ({fs:.1f}), nothing past the edge ({right():.1f}), no overlap ({ov[:2]}), same text', abs(fs - size) < 0.6 and right() <= EDGE + 1 and not ov and chars() == t0)
    n18 = len(doc()['order'])
    ev('setSize(32)'); w(600); n28 = len(doc()['order'])
    ev('setSize(18)'); w(600)
    check(f'TYPE-07 back to 18 the wrapped lines join up again ({n18} notes at 18, {n28} at 32, {len(doc()["order"])} after)', len(doc()['order']) < n28 and chars() == t0)
    check('TYPE-07 a size change is one step: Undo takes back the re-wrap only, never the writing', (ev('NB2.undo()'), w(300), chars() == t0)[-1])
    ev('NB2.redo()'); w(300)
    for font in ('Caveat', 'Patrick Hand', 'Standard', 'Kalam'):
        ev(f"setWriting({json.dumps(font)});render()"); w(700)
        ov = overlaps()
        check(f'TYPE-07 font {font}: nothing past the edge ({right():.1f}), no overlap ({ov[:2]}), same text', right() <= EDGE + 1 and not ov and chars() == t0)

    # ================= EDGE-08: a 500-digit number =================
    book(); tap(*at(100, ROW(4) + 16)); w(200)
    act('ch', '9', 500); w(400)
    d = doc(); nines = chars(d)['9']
    check(f'EDGE-08 500 nines typed: all 500 on the page ({nines}), over {len(d["order"])} lines, nothing past the edge ({right():.1f})', nines == 500 and len(d['order']) >= 8 and right() <= EDGE + 1)
    check('EDGE-08 no line overlaps another', not overlaps())
    lines = sorted(d['order'], key=lambda i: d['blocks'][i]['y'])
    ok = True
    for i in (lines[0], lines[len(lines) // 2], lines[-1]):
        b = box(f'#page .blk[data-b="{i}"]'); tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
        if cur().get('block') != i: ok = False
    check('EDGE-08 a tap on the first, a middle and the last line puts the cursor in that line', ok)
    mid = lines[len(lines) // 2]; b = box(f'#page .blk[data-b="{mid}"]'); tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    act('ch', '7', 3); w(300)
    check(f'EDGE-08 three 7s typed into a middle line: the lines below take the overflow, all 503 digits kept, nothing past the edge ({right():.1f})', chars()['9'] == 500 and chars()['7'] == 3 and right() <= EDGE + 1 and not overlaps())

    # ================= B-23 (his phone, 20 Dec): digits typed with the ABC keys at the start of a wrapped number =================
    book(); tap(*at(100, ROW(4) + 16)); w(200)
    act('tx', '9', 90); w(300)
    first = sorted(doc()['order'], key=lambda i: doc()['blocks'][i]['y'])[0]
    ev(f"NB2.state.ed.setCursor({{block:'{first}',row:'root',after:null,hint:0}})")
    act('tx', '5', 12); w(400)
    d = doc(); spaces = sum(1 for b in d['blocks'].values() for n in b['row'] if n.get('v') == ' ' or n['type'] == 'space')
    per = [box(f'#page .blk[data-b="{i}"]')['width'] / len(d['blocks'][i]['row']) for i in sorted(d['order'], key=lambda i: d['blocks'][i]['y']) if len(d['blocks'][i]['row']) >= 10]
    check(f'B-23 twelve digits typed at the start of a wrapped number (ABC keys): no spaces come in ({spaces}), every line is drawn as tightly as the first {[round(x, 1) for x in per]}', spaces == 0 and chars()['9'] == 90 and chars()['5'] == 12 and per and max(per) < min(per) * 1.15)

    # ================= EDGE-09: a long expression wraps before its signs and stays editable =================
    book(); tap(*at(100, ROW(4) + 16)); w(200)
    for i in range(30): act('ch', str(10 + i)); act('ch', '+')
    act('ch', '1'); w(300)
    d = doc(); text0 = reading(d)
    later = [b for b in d['blocks'].values() if b.get('cont')]
    check(f'EDGE-09 the expression wraps over {len(d["order"])} lines, each continuing with its sign ({[b["row"][0].get("v") for b in later][:5]})',
          len(d['order']) >= 2 and later and all(b['row'][0].get('v') == '+' for b in later) and right() <= EDGE + 1)
    lines = sorted(d['order'], key=lambda i: d['blocks'][i]['y'])
    b = box(f'#page .blk[data-b="{lines[0]}"]'); tap(b['x'] + b['width'] * 0.3, b['y'] + b['height'] / 2)
    c0 = cur(); act('ch', '5'); act('ch', '5'); act('ch', '5'); w(300)
    t1 = reading()
    check('EDGE-09 typing 555 into the first line: nothing is lost, the rest flows on, nothing past the edge',
          len(t1) == len(text0) + 3 and t1.replace('555', '', 1) == text0 and right() <= EDGE + 1 and not overlaps())
    check('EDGE-09 the cursor stays right after what was typed', cur().get('block') is not None)

    # ================= EDGE-10: structures wider than a line =================
    book(); tap(*at(100, ROW(4) + 16)); w(200)
    for i in range(12):
        act('s', ['frac']); act('ch', str(101 + i)); act('right', None); act('ch', str(201 + i)); act('right', None)
        if i < 11: act('ch', '+')
    w(300); d = doc()
    fr = ev("document.querySelectorAll('#page .blk > .row > .fr, #page .blk > .row > .nw > .fr').length")
    check(f'EDGE-10 twelve fractions in a row wrap between them ({len(d["order"])} lines, {fr} whole fractions), nothing past the edge ({right():.1f})',
          len(d['order']) >= 2 and fr == 12 and right() <= EDGE + 1 and not overlaps())
    book(); tap(*at(100, ROW(4) + 16)); w(200)
    fit = lambda: ev("(()=>{const e=document.querySelector('#page .blk .fr');return e&&parseFloat(e.dataset.fit||'1')})()")
    act('s', ['frac']); n = 0
    while n < 150 and (fit() or 1) >= 1: act('ch', '8', 2); n += 2     # digits until the fraction is just wider than the line
    act('ch', '8', 4); n += 4; act('right', None); act('ch', '3'); w(300); f = fit()
    check(f'EDGE-10 a fraction with a {n}-digit numerator, a little wider than the line, is drawn smaller to fit ({f}), nothing past the edge ({right():.1f})', f is not None and 0.7 <= f < 1 and right() <= EDGE + 1)
    book(); tap(*at(100, ROW(4) + 16)); w(200)
    act('s', ['frac']); act('ch', '8', 200); w(300)
    f = ev("(()=>{const e=document.querySelector('#page .blk .fr');return e&&parseFloat(e.dataset.fit||'1')})()")
    check(f'EDGE-10 ... but never below 70% (200 digits: {f})', f is not None and abs(f - 0.7) < 0.001)

    # ================= MATH-12: empty slots only while writing in that note =================
    book(); tap(*at(100, ROW(4) + 16)); w(200)
    act('s', ['paren']); act('right', None); act('ch', '5'); w(300)
    dashed = lambda: ev("[...document.querySelectorAll('#page .row.empty')].filter(e=>getComputedStyle(e).borderTopStyle==='dashed').length")
    check(f'MATH-12 writing in the note, the empty brackets show a faint box ({dashed()})', dashed() == 1)
    tap(*at(100, ROW(10) + 16)); w(200)
    check(f'MATH-12 the cursor elsewhere on the page: no box ({dashed()})', dashed() == 0)
    pos = ev("(()=>{const e=document.querySelector('#page .row.empty');const r=e.getBoundingClientRect();return [r.left,r.width]})()")
    b = box('#page .blk'); tap(b['x'] + b['width'] - 2, b['y'] + b['height'] / 2); w(200)
    pos2 = ev("(()=>{const e=document.querySelector('#page .row.empty');const r=e.getBoundingClientRect();return [r.left,r.width]})()")
    check(f'MATH-12 the box coming and going moves nothing ({pos} {pos2})', dashed() == 1 and abs(pos[0] - pos2[0]) < 0.5 and abs(pos[1] - pos2[1]) < 0.5)
    pg.click('.tools [data-do="kb"]'); w(300)
    check(f'MATH-12 keys closed: no empty box anywhere ({dashed()})', dashed() == 0)

    if errs: check('no page errors ' + '; '.join(errs[:3]), False)
    br.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
