"""S3: numbering in the margin, judged on what is drawn, at 360 x 800 (spec 5.8 NUM-01..11, KEY-10, EDGE-22, EDGE-26).
The rules without a screen (labels, marks, lists, the loop's line) are tests/engine/numbering.mjs; AT-06 is in test_at.py.
Run: tools/build_www.sh <node_modules> && python3 tests/test_num.py"""
import functools, http.server, io, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
from PIL import Image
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

ROW = lambda n: 96 + 32 * (n - 1)
class Page:
    def __init__(self): self.n = 1; self.blocks = {}; self.order = []
    def note(self, x, line, text, num=None, mode='math', cont=False):
        bid = f'b{self.n}'; self.n += 1; row = []
        for ch in text: row.append({'id': f'n{self.n}', 'type': 'char', 'v': ch, 'mode': mode}); self.n += 1
        self.blocks[bid] = {'id': bid, 'x': x, 'y': ROW(line), 'row': row}
        if num: self.blocks[bid]['num'] = num
        if cont: self.blocks[bid]['cont'] = True
        self.order.append(bid); return bid
    def doc(self): return {'nextId': self.n + 1, 'blocks': self.blocks, 'order': self.order}
LA = {'list': 'La1', 'k': 'n', 'f': '.', 'at': 1, 'lv': 0}

with sync_playwright() as p:
    br = p.chromium.launch()
    c = br.new_context(viewport={'width': 360, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); enter(pg)
    box = lambda sel: pg.locator(sel).first.bounding_box() if pg.locator(sel).count() else None
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def book(pages):
        if ev("S.screen==='book2'"): ev('closeBook()'); w(900)
        b = {'title': 'Numbers', 'engine': 2, 'geo': 2, 'pages': pages}
        i = ev('t=>importText(t).added[0].id', json.dumps({'format': 'studyfolio-library', 'version': 1, 'books': [b]}))
        for _ in range(20):
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(900)
    empty = lambda: {'nextId': 1, 'blocks': {}, 'order': []}
    kk = lambda: ev('NB2.state.R.scale()')
    def at(x, y):
        r = box('#page'); s = kk(); return r['x'] + x * s, r['y'] + y * s
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    def margin(n): tap(*at(30, ROW(n) + 18))
    def k(label): pg.click(f'#kb [aria-label="{label}"]'); w(90)
    doc = lambda: ev('NB2.state.ed.ed.doc')
    blk = lambda bid: doc()['blocks'][bid]
    def nums():
        """the numbers drawn in the margin, top to bottom: [(line, text, classes)]"""
        return ev("[...document.querySelectorAll('#page .nums .mnum')].map(e=>[Math.round((+e.dataset.y-96)/32)+1,e.textContent,e.className])")
    texts = lambda: [(l, t) for l, t, _ in nums() if t]
    caret = lambda: box('#caret')
    red = lambda: at(60, 0)[0]
    def caret_line():
        cr = caret(); r = box('#page'); s = kk()
        return int(((cr['y'] + cr['height'] * 0.6 - r['y']) / s - 96) // 32) + 1 if cr else None
    def shot(): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    def inkpx(im, rect):
        """dark ink pixels (the blue or black of the writing, not the faint blue rules) inside a page-unit rectangle"""
        r = box('#page'); s = kk(); D = im.size[0] / 360
        xa, ya, xb, yb = [int((r['x'] + v * s) * D) if i % 2 == 0 else int((r['y'] + v * s) * D) for i, v in enumerate(rect)]
        return sum(1 for x in range(max(0, xa), min(im.size[0], xb)) for y in range(max(0, ya), min(im.size[1], yb))
                   if max(im.getpixel((x, y))[:2]) < 110)
    margin_rect = lambda n: (2, ROW(n) + 3, 58, ROW(n) + 30)

    # ================= NUM-01, EDGE-22: a tap on the margin, keys closed =================
    book([empty()])
    margin(4)
    check(f'NUM-01 EDGE-22 a tap left of the red line opens the numbering pad and types nothing (tab {ev("S.tab")})',
          ev('S.kb') and ev("S.tab") == 'Num' and pg.locator('#kb.numpad').count() == 1 and not doc()['order'] and ev('NB2.inMargin'))
    cr = caret()
    check(f'NUM-01 the cursor stands in the margin on line 4 ({cr and round(cr["x"])} < red line {round(red())}, line {caret_line()})', cr and cr['x'] < red() and caret_line() == 4)
    labels = [ev(f"!!document.querySelector('#kb [aria-label=\"{l}\"]')") for l in [*'0123456789', '.', ')', '(', 'a', 'b', 'c', 'i', 'v', 'x', '⌫', 'Write', 'Close the keys', 'Quick 1.', 'Quick 1)', 'Quick (a)', 'Quick (i)', 'Quick bullet']]
    check(f'NUM-02 the pad has 0-9 . ) ( a b c i v x ⌫ → Write ▾ and the quick keys 1. 1) (a) (i) • ({labels.count(False)} missing)', all(labels))
    k('1'); k('2')
    check(f'NUM-01 the mark being typed shows in the margin {texts()}', texts() == [(4, '12')])
    k('3'); k('4')
    check(f'EDGE-26 a fourth character is refused with a shake, the mark stays 123 {texts()}', texts() == [(4, '123')] and pg.locator('#page .mnum.shake').count() == 1)
    k('⌫'); k('⌫'); k('⌫')
    k('1'); k('.')
    cr = caret()
    check(f'NUM-03 1 . crosses: the cursor is right of the red line on line 4, the keys are Basic again (tab {ev("S.tab")})',
          not ev('NB2.inMargin') and ev('S.tab') == 'Basic' and cr and cr['x'] > red() and caret_line() == 4)
    check(f'NUM-03 1. waits in the margin on line 4 {texts()}', texts() == [(4, '1.')])
    k('2'); k('x')
    d = doc(); b1 = d['order'][0] if d['order'] else None
    check(f'NUM-03 the note written there is the numbered step', b1 and blk(b1).get('num', {}).get('k') == 'n' and blk(b1)['y'] == ROW(4))
    # the number stands on the same line as the writing, left of the red line (what is drawn)
    base = ev("(()=>{const a=document.querySelector('#page .mnum .pr').getBoundingClientRect(),b=document.querySelector('#page .blk .row[data-ref=root] > .pr').getBoundingClientRect(),m=document.querySelector('#page .mnum .mt').getBoundingClientRect();return [a.top,b.top,m.right]})()")
    check(f'NUM-01 the number sits on the writing\'s line (baselines {base[0]:.1f} vs {base[1]:.1f}) and ends before the red line ({base[2]:.1f} < {red():.1f})', abs(base[0] - base[1]) < 1.5 and base[2] < red() - 1)
    im = shot()
    check(f'NUM-01 drawn: ink in the margin on line 4 ({inkpx(im, margin_rect(4))} px), none on line 5', inkpx(im, margin_rect(4)) > 20 and inkpx(im, margin_rect(5)) == 0)

    # ================= NUM-04 the loop, NUM-05 leaving it, KEY-10 =================
    k('↵ next line')
    cr = caret()
    check(f'NUM-04 next line opens step 2.: the number on line 5, the cursor in the writing on line 5 {texts()}', texts() == [(4, '1.'), (5, '2.')] and caret_line() == 5 and cr['x'] > red())
    k('3')
    k('↵ next line')
    check(f'NUM-04 ... and 3. {texts()}', texts() == [(4, '1.'), (5, '2.'), (6, '3.')])
    k('↵ next line')
    check(f'NUM-05 KEY-10 next line on the empty step ends the list: 3. goes, the cursor stays on line 6 {texts()}', texts() == [(4, '1.'), (5, '2.')] and caret_line() == 6 and caret()['x'] > red())
    im = shot()
    check(f'NUM-05 drawn: nothing in the margin on line 6 ({inkpx(im, margin_rect(6))} px)', inkpx(im, margin_rect(6)) == 0)
    k('7')
    last = doc()['order'][-1]
    check('NUM-05 what is typed then is an unnumbered note', 'num' not in blk(last))
    k('↵ next line')
    check(f'KEY-10 in a plain note next line opens no number {texts()}', texts() == [(4, '1.'), (5, '2.')])
    # a tap elsewhere ends the loop
    def tap_end(bid):
        nid = blk(bid)['row'][-1]['id']
        r = ev(f"(()=>{{const e=document.querySelector('#page [data-id=\"{nid}\"]').getBoundingClientRect();return [e.right,e.top+e.height/2]}})()")
        tap(r[0] - 1, r[1])
    s2 = next(b['id'] for b in doc()['blocks'].values() if b.get('num') and b['y'] == ROW(5))
    tap_end(s2)
    k('↵ next line')
    check(f'NUM-04 a tap back into step 2 and next line goes on with the list {texts()}', (6, '3.') in texts() or (7, '3.') in texts())
    tap(*at(300, ROW(12) + 18)); k('5')
    check(f'NUM-05 a tap elsewhere ends the loop: the number goes and typing makes an unnumbered note {texts()}', texts() == [(4, '1.'), (5, '2.')] and 'num' not in blk(doc()['order'][-1]))
    # KEY-10: next line in the margin acts as → Write
    margin(15); k('4'); ev('NB2.nextLine()'); w(200)
    check(f'KEY-10 next line in the margin finishes the mark as 4. and crosses {texts()}', (15, '4.') in texts() and not ev('NB2.inMargin'))
    # Back leaves the margin first
    margin(18); ev('goBack()'); w(250)
    check(f'Back leaves the margin, the keys stay open on the tab before (tab {ev("S.tab")})', not ev('NB2.inMargin') and ev('S.kb') and ev('S.tab') == 'Basic')

    # ================= NUM-02 each quick key and kind of mark =================
    book([empty()])
    for i, (q, want) in enumerate([('Quick 1.', '1.'), ('Quick 1)', '1)'), ('Quick (a)', '(a)'), ('Quick (i)', '(i)'), ('Quick bullet', '•')]):
        margin(2 + 2 * i); k(q); k('x')
    got = texts()
    check(f'NUM-02 each quick key writes its mark {got}', got == [(2, '1.'), (4, '1)'), (6, '(a)'), (8, '(i)'), (10, '•')])
    margin(12); k('('); k('b'); k(')'); k('x'); k('↵ next line'); k('x')
    margin(15); k('i'); k('v'); k(')'); k('x'); k('↵ next line'); k('x')
    margin(18); ev("NB2.margin('ch','C')"); k('.'); k('x'); k('↵ next line'); k('x')
    got = texts()
    check(f'NUM-02 NUM-04 typed marks and their sequences: (b) (c), iv) v), C. D. (Q-02) {got[5:]}', got[5:] == [(12, '(b)'), (13, '(c)'), (15, 'iv)'), (16, 'v)'), (18, 'C.'), (19, 'D.')])
    margin(21); k('1'); k('a')
    check('EDGE-26 a letter after a digit is refused', texts()[-1] == (21, '1') and pg.locator('#page .mnum.shake').count() == 1)
    k('Write')
    check(f'NUM-03 → Write finishes a half mark: 1 becomes 1. {texts()[-1]}', texts()[-1] == (21, '1.') and not ev('NB2.inMargin'))

    # ================= NUM-06 a wrapped step carries one number =================
    P = Page()
    long = 'the angles of a triangle add up to one hundred and eighty degrees so the third angle is found by taking away'
    s1 = P.note(68, 3, long, LA, mode='text')
    book([P.doc()])
    w(400)
    conts = [b for b in doc()['blocks'].values() if b.get('cont')]
    check(f'NUM-06 the long step wraps onto {len(conts)} more lines and shows one number {texts()}', len(conts) >= 1 and texts() == [(3, '1.')])
    lastc = max(conts, key=lambda b: b['y']) if conts else None
    if lastc:
        tap_end(lastc['id']); k('↵ next line')
        nl = (lastc['y'] - 96) // 32 + 2
        check(f'NUM-04 NUM-06 next line from the last wrapped line opens 2. under the whole step (line {nl}) {texts()}', texts() == [(3, '1.'), (nl, '2.')])

    # ================= NUM-08 a step inserted mid-list =================
    P = Page(); s1 = P.note(68, 3, 'ab', LA); s2 = P.note(68, 4, 'cd', LA); s3 = P.note(68, 5, 'ef', LA)
    book([P.doc()])
    tap_end(s1); k('↵ next line')
    check(f'NUM-08 next line in step 1 with step 2 under it: a line opens, the new step is 2., the old 2. is 3. {texts()}', texts() == [(3, '1.'), (4, '2.'), (5, '3.'), (6, '4.')] and blk(s2)['y'] == ROW(5) and caret_line() == 4)
    k('x')
    check(f'NUM-08 typed: four steps 1. 2. 3. 4. {texts()}', texts() == [(3, '1.'), (4, '2.'), (5, '3.'), (6, '4.')] and len(doc()['order']) == 4)
    ev('NB2.undo()'); w(150)
    check(f'UNDO the new step goes with its number {texts()}', texts() == [(3, '1.'), (5, '2.'), (6, '3.')])

    # ================= NUM-09 a moved step takes its number; NUM-07 renumbering =================
    P = Page(); ids = [P.note(68, 3 + i, 'ab'[i % 2] * 2, LA) for i in range(4)]
    book([P.doc()])
    ev(f"NB2.state.ed.moveBlock('{ids[2]}',68,{ROW(1)});NB2.relayout()"); w(250)
    check(f'NUM-09 moving step 3 above step 1 renumbers all of them {texts()}', texts() == [(1, '1.'), (3, '2.'), (4, '3.'), (6, '4.')])

    # ================= NUM-10 editing a number =================
    P = Page(); a = P.note(68, 3, 'ab', LA); b = P.note(68, 4, 'cd', LA); c3 = P.note(68, 5, 'ef', LA)
    book([P.doc()])
    margin(4)
    check(f'NUM-10 a tap on 2. puts the cursor on it {[n for n in nums() if n[0] == 4]}', any(n[0] == 4 and 'on' in n[2] for n in nums()) and caret_line() == 4)
    k('5'); k('.')
    check(f'NUM-10 typing 5. over it starts a list from 5: the step after it goes on 6. {texts()}', texts() == [(3, '1.'), (4, '5.'), (5, '6.')] and ev('NB2.state.ed.ed.cursor.block') == b)
    k('↵ next line')
    check(f'NUM-08 NUM-10 the loop then goes on from it: 6. between, the old 6. is 7. {texts()}', texts() == [(3, '1.'), (4, '5.'), (5, '6.'), (6, '7.')])
    P = Page(); a = P.note(68, 3, 'ab', LA); b = P.note(68, 4, 'cd', LA); c3 = P.note(68, 5, 'ef', LA)
    book([P.doc()])
    margin(4); k('⌫')
    check(f'NUM-10 ⌫ on a number removes it: the step is unnumbered and 3. becomes 2. {texts()}', 'num' not in blk(b) and texts() == [(3, '1.'), (5, '2.')])
    ev('NB2.undo()'); w(150)
    check(f'UNDO puts the number back {texts()}', texts() == [(3, '1.'), (4, '2.'), (5, '3.')])

    # ================= NUM-11 a list stays on its page =================
    P = Page(); P.note(68, 3, 'ab', LA); P.note(68, 4, 'cd', LA)
    book([P.doc(), empty()])
    ev('NB2.turn(1)'); w(700)
    tap(*at(100, ROW(2) + 18)); k('x'); k('↵ next line')
    check(f'NUM-11 on the next page nothing carries on the list {texts()}', texts() == [])
    margin(4); k('Quick 1.')
    check(f'NUM-11 a new list there starts at 1. {texts()}', texts() == [(4, '1.')])

    # ================= stored, cleaned, saved =================
    bad = {'nextId': 9, 'order': ['b1'], 'blocks': {'b1': {'id': 'b1', 'x': 68, 'y': 128, 'row': [{'id': 'n2', 'type': 'char', 'v': 'a', 'mode': 'math'}], 'num': {'list': '"><img src=x onerror=alert(1)>', 'k': 'n'}}}}
    clean = ev('d=>NB2.cleanDoc(d)', bad)
    check('NUM-12 a file\'s bad num is dropped when read; a good one keeps its level', clean['changed'] and 'num' not in clean['doc']['blocks']['b1']
          and ev('d=>NB2.cleanDoc(d).doc.blocks.b1.num.lv', {**bad, 'blocks': {'b1': {**bad['blocks']['b1'], 'num': {'list': 'Lx', 'k': 'i', 'f': '()', 'at': 2}}}}) == 0)

    check(f'no page errors {errs[:3]}', not errs)
    br.close()
print(f'{len(fails)} failed' if fails else 'all passed')
sys.exit(1 if fails else 0)
