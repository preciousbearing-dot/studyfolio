"""0.8.0 part 1: colours, judged on what is drawn, at 360 x 800 (spec D-21, D-22, NOTE-14..18, Q-07).
NOTE-14 the borrowed colour (hold an ink dot: it pulses; what is written, boxed or underlined uses it; tap it again to go
back; tap another to move on), NOTE-15 a box and an underline in their own colour, NOTE-16 recolour one part from the hold
menu (Writing, Box, Underline), NOTE-17 a tap on a box edge or an underline picks just that line, NOTE-18 one note holding
two inks (InkHand's strokes too), and a dot tap that leaves what is written as it is (Q-07).
Run: tools/build_www.sh <node_modules> && python3 tests/test_colours.py"""
import functools, http.server, io, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
from PIL import Image

fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)

ROW = lambda n: 96 + 32 * (n - 1)
class Page:
    def __init__(self): self.n = 1; self.blocks = {}; self.order = []
    def note(self, x, line, text, look=None):
        bid = f'b{self.n}'; self.n += 1; row = []
        for ch in text: row.append({'id': f'n{self.n}', 'type': 'char', 'v': ch, 'mode': 'math'}); self.n += 1
        self.blocks[bid] = {'id': bid, 'x': x, 'y': ROW(line), 'row': row}
        if look: self.blocks[bid]['look'] = look
        self.order.append(bid); return bid
    def doc(self): return {'nextId': self.n + 1, 'blocks': self.blocks, 'order': self.order}

# the four inks as drawn in light mode (engine.css): blue #1f2b57, black #1d1d1d, red #b3262e, green #17663f
INK = {
    'blue': lambda q: q[2] > q[0] + 25 and q[2] < 150 and q[1] < 90,
    'red': lambda q: q[0] > 120 and q[0] > q[1] + 70 and q[0] > q[2] + 60,
    'green': lambda q: q[1] > q[0] + 40 and q[1] > q[2] + 15 and q[1] < 170,
    'black': lambda q: max(q) < 70 and max(q) - min(q) < 18,
}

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
        b = {'title': 'Colours', 'engine': 2, 'geo': 2, 'pages': pages}
        i = ev('t=>importText(t).added[0].id', json.dumps({'format': 'studyfolio-library', 'version': 1, 'books': [b]}))
        for _ in range(20):
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(900)
    kk = lambda: ev('NB2.state.R.scale()')
    def at(x, y):
        r = box('#page'); s = kk(); return r['x'] + x * s, r['y'] + y * s
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    doc = lambda: ev('NB2.state.ed.ed.doc')
    blk = lambda bid: doc()['blocks'][bid]
    look = lambda bid: blk(bid).get('look')
    inks = lambda bid: [(n.get('v'), n.get('ink')) for n in blk(bid)['row']]
    marks = lambda bid: ev(f"NB2.state.R.marks('{bid}')")
    typed = lambda s: [ev(f"NB2.act('ch',{json.dumps(ch)})") for ch in s] and w(250)
    pressed = lambda: [b.get_attribute('data-ink') for b in pg.locator('.tools [data-ink][aria-pressed="true"]').all()]
    def hold_dot(c, ms=650):
        pg.locator(f'.tools [data-ink="{c}"]').first.scroll_into_view_if_needed(); w(150)   # the tools bar scrolls sideways at 360 (B-05)
        b = box(f'.tools [data-ink="{c}"]'); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
        touch('touchStart', [{'x': x, 'y': y}]); w(ms); touch('touchEnd', []); w(250)
    def tap_dot(c): pg.locator(f'.tools [data-ink="{c}"]').first.tap(); w(200)
    def hold_note(bid):
        r = box(f'#page .blk[data-b="{bid}"]'); touch('touchStart', [{'x': r['x'] + min(10, r['width'] / 2), 'y': r['y'] + r['height'] / 2}]); w(600); touch('touchEnd', []); w(250)
    def shot(): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    def count(im, rect, ink):
        """pixels of an ink inside a page-unit rectangle (l, t, r, b)"""
        r = box('#page'); s = kk(); D = im.size[0] / 360
        xa, ya, xb, yb = [int((r['x'] + v * s) * D) if i % 2 == 0 else int((r['y'] + v * s) * D) for i, v in enumerate(rect)]
        return sum(1 for x in range(max(0, xa), min(im.size[0], xb)) for y in range(max(0, ya), min(im.size[1], yb)) if INK[ink](im.getpixel((x, y))))
    def node_rect(nid):
        return ev(f"(()=>{{const e=document.querySelector('#page [data-id=\"{nid}\"]'),p=document.querySelector('#page').getBoundingClientRect(),k=p.width/600,r=e.getBoundingClientRect();return [(r.left-p.left)/k,(r.top-p.top)/k,(r.right-p.left)/k,(r.bottom-p.top)/k]}})()")

    # ================= NOTE-14 the borrowed colour, NOTE-18 two inks in one note, NOTE-15 a box in the borrowed colour =================
    P = Page(); A = P.note(100, 4, 'x=3', {'ink': 'red'}); book([P.doc()])
    m = marks(A); tap(*at(m['text']['r'] + 4, (m['text']['t'] + m['text']['b']) / 2))
    check(f'the cursor is at the end of the red note and the red dot is pressed (it follows the writing) {pressed()}', ev('NB2.state.ed.ed.cursor.block') == A and pressed() == ['red'])
    d0 = json.dumps(doc(), sort_keys=True)
    hold_dot('green')
    dot = pg.locator('.tools [data-ink="green"]')
    anim = ev("getComputedStyle(document.querySelector('.tools [data-ink=\"green\"]')).animationName")
    outline = ev("getComputedStyle(document.querySelector('.tools [data-ink=\"green\"]')).outlineStyle")
    check(f'NOTE-14 holding the green dot borrows green: it pulses slowly with a dashed ring ({anim}, {outline}) and is the pressed ink', ev('NB2.state.borrow&&NB2.state.borrow.ink') == 'green' and 'borrow' in (dot.get_attribute('class') or '') and anim == 'sf-borrow' and outline == 'dashed' and pressed() == ['green'])
    check('NOTE-14 the hold changes nothing on the page (no key, no recolour)', json.dumps(doc(), sort_keys=True) == d0)
    check('NOTE-14 a short notice says how to end the borrow', 'go back to red' in (pg.locator('#nbnote').inner_text() if pg.locator('#nbnote').count() else ''))
    typed('+1')
    check(f'NOTE-18 what is written while borrowing is green; the note stays red {inks(A)}', inks(A) == [('x', None), ('=', None), ('3', None), ('+', 'green'), ('1', 'green')] and look(A) == {'ink': 'red'})
    im = shot(); g1 = node_rect(blk(A)['row'][4]['id']); r1 = node_rect(blk(A)['row'][0]['id'])
    gn, gr, rr, rg = count(im, g1, 'green'), count(im, g1, 'red'), count(im, r1, 'red'), count(im, r1, 'green')
    check(f'NOTE-18 drawn: the new 1 is green ({gn} green, {gr} red), the old x is red ({rr} red, {rg} green)', gn > 6 and gr == 0 and rr > 20 and rg == 0)
    pg.click('.tools [data-arg="box"]'); w(250)
    check(f'NOTE-15 Box while borrowing draws a green box round the red note {look(A)}', look(A) == {'box': True, 'ink': 'red', 'boxInk': 'green'})
    im = shot(); m = marks(A); q = m['box']
    edge = count(im, (q['l'] - 1.5, q['t'] + 4, q['l'] + 2.5, q['b'] - 4), 'green')
    check(f'NOTE-15 drawn: the left side of the box is green ({edge} px) and not red', edge > 10 and count(im, (q['l'] - 1.5, q['t'] + 4, q['l'] + 2.5, q['b'] - 4), 'red') == 0)
    tap_dot('green')
    check(f'NOTE-14 tapping green again ends the borrow and goes back to red {pressed()}', not ev('NB2.state.borrow') and pressed() == ['red'] and pg.locator('.tools .dot.borrow').count() == 0)
    typed('=')
    check(f'... and what is written next is red again (stored as the note\'s own ink) {inks(A)[-1]}', inks(A)[-1] == ('=', None))
    ev('NB2.undo()'); w(150)
    check('Undo works as usual: one Undo takes back the =', len(blk(A)['row']) == 5 and look(A) == {'box': True, 'ink': 'red', 'boxInk': 'green'})
    ev('NB2.undo()'); w(150)
    check('... the next takes back the green box, and the green writing stays', look(A) == {'ink': 'red'} and inks(A)[-1] == ('1', 'green'))
    hold_dot('black'); tap_dot('green')
    check(f'NOTE-14 tapping another dot ends the borrow and that ink is the pen from then on {pressed()}', not ev('NB2.state.borrow') and pressed() == ['green'] and ev('DATA.pen') == 'green')
    check('Q-07 a dot tap leaves what is written as it is', look(A) == {'ink': 'red'})
    # InkHand draws each character in its own ink
    ev("setWriting('InkHand');DATA.ink.way='strokes';render()"); w(500)
    gid = blk(A)['row'][4]['id']
    col = ev(f"(()=>{{const g=document.querySelector('#page svg.ih g[data-n=\"{gid}\"]');return g?getComputedStyle(g).color:null}})()")
    xcol = ev(f"(()=>{{const g=document.querySelector('#page svg.ih g[data-n=\"{blk(A)['row'][0]['id']}\"]');return g?getComputedStyle(g).color:null}})()")
    check(f'NOTE-18 InkHand writes the green 1 in green and the x in red ({col}, {xcol})', col == 'rgb(23, 102, 63)' and xcol == 'rgb(179, 38, 46)')
    ev("setWriting('Kalam');render()"); w(300)
    clean = ev('d=>NB2.cleanDoc(d).changed', doc())
    check('a page with two inks is kept as it is when read back (nothing repaired)', clean is False)

    # ================= NOTE-16 recolour one part from the hold menu =================
    ev('S.kb=false;render()'); w(200)
    P = Page(); B = P.note(100, 6, 'y=2', {'box': True, 'under': True}); C = P.note(100, 10, 'k=1'); book([P.doc()])
    hold_note(B); pg.click('#nbbar [data-a="style"]'); w(200)
    parts = [b.inner_text() for b in pg.locator('#nbbar [data-a="part"]').all()]
    check(f'NOTE-16 the Colour row offers the parts the note has {parts}', parts == ['Writing', 'Box', 'Underline'] and pg.locator('#nbbar [data-a="part"][data-v="writing"]').get_attribute('aria-pressed') == 'true')
    pg.click('#nbbar [data-a="part"][data-v="box"]'); w(100); pg.click('#nbbar [data-a="ink"][data-v="red"]'); w(200)
    check(f'NOTE-16 Box, then red: only the box is red {look(B)}', look(B) == {'box': True, 'under': True, 'boxInk': 'red'} and pg.locator('#nbbar [data-a="ink"][data-v="red"]').get_attribute('aria-pressed') == 'true')
    pg.click('#nbbar [data-a="part"][data-v="writing"]'); w(100); pg.click('#nbbar [data-a="ink"][data-v="green"]'); w(200)
    check(f'NOTE-16 Writing, then green: the writing is green, the box stays red, the underline keeps the blue it showed {look(B)}', look(B) == {'box': True, 'under': True, 'ink': 'green', 'boxInk': 'red', 'underInk': 'blue'})
    pg.click('#nbbar [data-a="done"]'); w(250)
    im = shot(); m = marks(B); q = m['box']; t = m['text']
    left = (q['l'] - 1.5, t['t'] + 2, q['l'] + 2.5, t['b'] - 2)
    uline = (t['l'] + 2, m['under']['y'] - 2, t['r'] - 2, m['under']['y'] + 2)
    word = (t['l'], t['t'], t['r'], m['under']['y'] - 3)
    vals = (count(im, left, 'red'), count(im, uline, 'blue'), count(im, word, 'green'), count(im, word, 'blue'), count(im, word, 'red'))
    check(f'NOTE-16 drawn: red box side, blue underline, green writing (red {vals[0]}, blue line {vals[1]}, green {vals[2]}, blue in writing {vals[3]}, red in writing {vals[4]})', vals[0] > 10 and vals[1] > 10 and vals[2] > 20 and vals[3] == 0 and vals[4] == 0)
    ev('NB2.undo()'); w(150)
    check('one Undo takes back one recolour', look(B) == {'box': True, 'under': True, 'boxInk': 'red'})
    hold_note(C); pg.click('#nbbar [data-a="style"]'); w(200)
    check('a note with no box or underline offers only its writing', pg.locator('#nbbar [data-a="part"]').count() == 1)
    pg.click('#nbbar [data-a="box"]'); w(200)
    check('Box from the hold menu boxes it in its own ink, and Box joins the Colour row', look(C) == {'box': True} and pg.locator('#nbbar [data-a="part"]').count() == 2)
    pg.click('#nbbar [data-a="done"]'); w(200)

    # ================= NOTE-17 with the note held, a tap on its box edge or underline =================
    ev('S.kb=false;render()'); w(200); n0 = len(doc()['order'])
    m = marks(B); q = m['box']; t = m['text']
    tap(*at(q['l'], (t['t'] + t['b']) / 2))
    check(f'NOTE-02 without a hold, a tap on a box edge goes into the note ({ev("NB2.state.ed.ed.cursor.block")})', not ev('NB2.state.mark') and ev('NB2.state.ed.ed.cursor.block') == B)
    ev('S.kb=false;render()'); w(200); d0 = json.dumps(doc(), sort_keys=True)
    hold_note(B); m = marks(B); q = m['box']; t = m['text']
    tap(*at(q['l'], (t['t'] + t['b']) / 2))
    check(f'NOTE-17 with the note held, a tap on the box\'s left edge picks just the box ({ev("NB2.state.mark")})', ev('NB2.state.mark') == {'id': B, 'part': 'box'} and pg.locator('#nbbar.mark').is_visible() and 'Box colour' in pg.locator('#nbbar').inner_text())
    check('NOTE-17 the picked box is marked, nothing is written and the keys stay closed', pg.locator(f'#page .blk.mk-box[data-b="{B}"]').count() == 1 and json.dumps(doc(), sort_keys=True) == d0 and not ev('S.kb'))
    bar = box('#nbbar')
    check('NOTE-10 its colour menu is on screen', bar['x'] >= 8 - 0.5 and bar['x'] + bar['width'] <= 360 - 8 + 0.5 and bar['y'] >= 0)
    pg.click('#nbbar [data-a="ink"][data-v="black"]'); w(200)
    check(f'NOTE-17 black: only the box is black {look(B)}', look(B) == {'box': True, 'under': True, 'boxInk': 'black'})
    pg.click('#nbbar [data-a="done"]'); w(200)
    check('Done closes it', pg.locator('#nbbar').is_hidden() and not ev('NB2.state.mark'))
    hold_note(B); m = marks(B); tap(*at((m['under']['l'] + m['under']['r']) / 2, m['under']['y'] + 1))
    check(f'NOTE-17 with the note held, a tap on the underline picks just the underline ({ev("NB2.state.mark")})', ev('NB2.state.mark') == {'id': B, 'part': 'under'} and 'Underline colour' in pg.locator('#nbbar').inner_text())
    pg.click('#nbbar [data-a="ink"][data-v="red"]'); w(200)
    check(f'NOTE-17 red: only the underline is red {look(B)}', look(B) == {'box': True, 'under': True, 'boxInk': 'black', 'underInk': 'red'})
    tap(*at(300, ROW(20)))
    check('a tap elsewhere closes the menu and does nothing else', not ev('NB2.state.mark') and len(doc()['order']) == n0)
    hold_note(B); m = marks(B); t = m['text']; tap(*at((t['l'] + t['r']) / 2, (t['t'] + t['b']) / 2 - 2))
    check('with the note held, a tap on its writing closes the menu as before', not ev('NB2.state.mark') and not ev('NB2.state.pick'))
    # dark mode: the inks and the marks follow it
    ev("document.documentElement.setAttribute('data-dark','');document.documentElement.setAttribute('data-pdark','');render()"); w(200)   # a dark app, the page matching it (0.9.0: data-pdark)
    bc = ev(f"getComputedStyle(document.querySelector('#page .blk[data-b=\"{B}\"]'),':before').borderTopColor")
    check(f'a black box is drawn light in dark mode ({bc})', bc == 'rgb(233, 231, 226)')
    ev("document.documentElement.removeAttribute('data-dark');document.documentElement.removeAttribute('data-pdark');render()"); w(150)

    if errs: check('no page errors ' + '; '.join(errs[:3]), False)
    br.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
