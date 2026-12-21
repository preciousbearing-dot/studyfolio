"""Writing comfort on the new-engine page (0.7.3), from his 18 Dec recording: the underline under the writing (inside a
box), the space bar, long lines wrapping at the page edge, zoom (pinch, Fit), the page turning like a leaf, held keys
with related keys, and the Phone tab. Pixel checks where the complaint was about what is drawn.
Run: tools/build_www.sh <node_modules> && python3 tests/test_write.py"""
import functools, http.server, io, os, pathlib, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
from PIL import Image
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

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 393, 'height': 851}, has_touch=True, is_mobile=True)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    shot = lambda n: shots and pg.screenshot(path=f'{shots}/{n}.png')
    def T(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(25))
    keys = lambda *ls: [k(l) for l in ls]
    doc = lambda: ev('NB2.state.ed.ed.doc')
    text = lambda: [''.join(n.get('v', '') for n in doc()['blocks'][i]['row']) for i in doc()['order']]
    snap = lambda: Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    def hold_key(label):
        r = pg.locator(f'#kb [aria-label="{label}"]').bounding_box(); pg.mouse.move(r['x'] + 10, r['y'] + 10); pg.mouse.down(); w(600); pg.mouse.up(); w(80)
    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500); pg.click('#shell >> text=Place on the'); w(1800)

    # ---- the underline sits just under the blue line, under the writing; with a box it is inside the box
    pg.click('#page', position={'x': 60, 'y': 170}); w(200); keys('x', '+', '1', '=', '4')
    ida = doc()['order'][0]
    k('↵ next line'); k('↵ next line'); keys('a⁄b', '8', '▶', '9')
    idb = doc()['order'][1]
    ev("S.kb=false;render()"); w(200)
    ev(f"NB2.state.ed.styleBlock('{ida}',{{under:true,ink:'red'}});NB2.state.ed.styleBlock('{idb}',{{under:true,box:true,ink:'red'}});render()"); w(300)
    # the fine pixel checks are made at the letter size of 0.7.3 (the normal view of the 600-wide page draws it 0.6 as big)
    ev("setZoom(600/360);document.querySelector('#stage').scrollTop=0;document.querySelector('#stage').scrollLeft=0"); w(150)
    im = snap(); shot('write_underline')
    kx = ev("document.querySelector('#page').getBoundingClientRect().width/600"); top = ev("document.querySelector('#page').getBoundingClientRect().top")
    rule = lambda y: top + (y + 30.8) * kx
    red = lambda q: q[0] > 140 and q[0] - q[1] > 60 and q[0] - q[2] > 50   # red ink, also where a thin line is antialiased
    def red_rows(bid):
        r = pg.locator(f'#page [data-b="{bid}"]').bounding_box(); x = int(r['x'] + r['width'] / 2)
        return [y for y in range(int(r['y']), int(r['y'] + r['height'] + 30)) if red(im.getpixel((x, y)))], r
    ys, ra = red_rows(ida)
    ry = rule(doc()['blocks'][ida]['y'])
    line = [y for y in ys if y > ry - 1]
    check(f'the underline sits just under the blue line (line at {line[:3]}, rule {ry:.1f})', bool(line) and 0 <= line[0] - ry <= 6)
    ys, rb = red_rows(idb)
    bot = rule(doc()['blocks'][idb]['y']) + 32 * kx
    # down the middle column: denominator ink, then the underline, then the box's bottom edge, all red
    runs = []; [runs.append([y]) if not runs or y - runs[-1][-1] > 1 else runs[-1].append(y) for y in ys]
    check(f'under a fraction the underline is under the denominator, and the box closes below it ({[(r_[0], r_[-1]) for r_ in runs]})', len(runs) >= 3 and runs[-1][0] - runs[-2][-1] >= 2)
    left = int(rb['x']) - 7
    inside = any(red(im.getpixel((xx, runs[-2][0]))) for xx in range(left - 2, left + 3)) if len(runs) >= 2 else False
    check('the underline is inside the box (the box\'s side reaches below it)', inside)
    ev("setZoom(1)"); w(150)

    # ---- the space bar: the space shows at once
    pg.click('#page', position={'x': 60, 'y': 520}); w(200)
    pg.evaluate("document.querySelector('#kb .tscroll').scrollLeft=999"); pg.click('#kb [data-tab="ABC"]'); w(150)
    keys('h', 'e', 'y'); x1 = ev("document.querySelector('#caret').getBoundingClientRect().x")
    k('space'); x2 = ev("document.querySelector('#caret').getBoundingClientRect().x")
    check(f'a space moves the cursor at once ({x1:.1f} → {x2:.1f})', x2 - x1 > 3)

    # ---- a long line wraps at the page edge, a whole word at a time
    for wd in 'we will succeed in building this app to be valuable for every student'.split():
        for ch in wd: k(ch)
        k('space')
    t = text()
    lines = [s for s in t if s.startswith('hey') or s in t[t.index(next(s for s in t if s.startswith('hey'))):]]
    check(f'the line wrapped onto the next lines ({lines})', len(lines) >= 2)
    check('no word was cut in two', all(not s.endswith(tuple('abcdefghijklmnopqrstuvwxyz')) or s.split()[-1] in 'hey we will succeed in building this app to be valuable for every student'.split() for s in lines))
    edge = ev("Math.max(...[...document.querySelectorAll('#page .blk')].map(b=>b.getBoundingClientRect().right))")
    pr = ev("document.querySelector('#page').getBoundingClientRect().right")
    check(f'nothing is written past the paper\'s edge ({edge:.1f} < {pr:.1f})', edge < pr - 4)
    cur = ev('NB2.state.ed.ed.cursor')
    check('the cursor went on with the writing, at the end of the last line', cur.get('block') == doc()['order'][-1])
    yy = [doc()['blocks'][i]['y'] for i in doc()['order'][-len(lines):]]
    check(f'each wrapped line is the next ruled line ({yy})', all(b_ - a_ == 32 for a_, b_ in zip(yy, yy[1:])))
    n = len(doc()['order']); pg.click('.tools [data-do="undo"]'); w(100)
    check('a wrap can be undone', len(doc()['order']) <= n)
    pg.click('.tools [data-do="redo"]'); w(100)
    shot('write_wrap')

    # ---- zoom: pinch with two fingers, drag sideways, Fit
    ev("S.kb=false;render()"); w(200)
    before = len(doc()['order'])
    T('touchStart', [{'x': 150, 'y': 300, 'id': 1}, {'x': 240, 'y': 300, 'id': 2}]); w(40)
    for i in range(1, 8): T('touchMove', [{'x': 150 - i * 9, 'y': 300, 'id': 1}, {'x': 240 + i * 9, 'y': 300, 'id': 2}]); w(25)
    T('touchEnd', []); w(300)
    z = ev('S.z')
    check(f'a pinch zooms in ({z:.2f}x)', 1.5 < z <= 3)
    check('a pinch writes nothing and opens no keys', len(doc()['order']) == before and not ev('S.kb'))
    sw = ev("[document.querySelector('#stage').scrollWidth,document.querySelector('#stage').clientWidth]")
    check('zoomed in, the page can be moved sideways', sw[0] > sw[1] * 1.4)
    check('the Fit button shows how far it is zoomed', pg.locator('#zpill').is_visible() and f'{round(z * 100)}%' in pg.locator('#zpill').inner_text())
    shot('write_zoom')
    ev("document.querySelector('#stage').scrollLeft=0"); w(100)
    pg.click('#page', position={'x': 150, 'y': 330}); w(200)
    ccx = ev("NB2.state.ed.ed.cursor")
    check('a tap while zoomed still places the cursor where the finger is', ccx.get('free') and abs(ccx['x'] + 4 - 150 / (393 / 600 * z)) < 3)
    ev("S.kb=false;render()"); w(150)
    check('zoom is kept when the page is drawn again', abs(ev('S.z') - z) < 0.01)
    pg.click('#zpill'); w(450)                        # Fit animates back (about 0.2 s)
    check('Fit puts the page back to the width of the screen', ev('S.z') == 1 and pg.locator('#zpill').count() == 0 and ev("document.querySelector('#stage').scrollWidth<=document.querySelector('#stage').clientWidth+1"))
    ev("S.bars=true;S.panel=true;render()"); w(150)
    pg.click('.pgtools [data-do="zin"]'); w(100)
    check('the page tools zoom in too', abs(ev('S.z') - 1.25) < 0.01)
    pg.click('.pgtools [data-do="zfit"]'); w(100)
    ev("S.bars=false;S.panel=false;render()"); w(150)

    # ---- turning the page: the corner follows the finger (a page curl), and the page number shows
    n0 = ev('DATA.books.find(b=>b.id===S.bookId).pages.length')
    pg.mouse.move(340, 640); pg.mouse.down(); pg.mouse.move(300, 630, steps=4); pg.mouse.move(250, 610, steps=4); w(60)
    clip = ev("(()=>{const t=document.querySelector('#flip .cl-top');return t?t.style.clipPath:null})()")
    check(f'dragging the page lifts its corner (a fold, the page beneath shows)', bool(clip) and clip.startswith('polygon') and ev('S.pg') == 1)
    im = snap(); shot('write_curl_drag')
    st = ev("(()=>{const r=document.querySelector('#stage').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()")
    # the lifted corner is shaded: darker than paper somewhere between the finger and the right edge, near the bottom
    paper = im.getpixel((20, int(st[1]) + 40))
    darks = [x for x in range(200, 392) for y in range(560, 700, 6) if sum(im.getpixel((x, y))) < sum(paper) - 60]
    check(f'the fold casts a shade ({len(darks)} shaded points)', len(darks) > 10)
    pg.mouse.move(320, 635, steps=3); pg.mouse.up(); w(450)
    check('let go early, the page lies back down (same page, no extra page)', ev('S.pg') == 0 and ev('DATA.books.find(b=>b.id===S.bookId).pages.length') == n0 and pg.locator('#flip').count() == 0)
    pg.mouse.move(340, 640); pg.mouse.down(); pg.mouse.move(250, 620, steps=5); pg.mouse.move(120, 600, steps=5); pg.mouse.up(); w(80)
    check('dragged far, the page turns over', ev('S.pg') == 1 and pg.locator('#flip .cl-flap').count() == 1)
    check('the new page number shows (the page pill, glowing)', pg.locator('.work > .pgpill.flash').count() == 1 and pg.locator('.work > .pgpill').inner_text().strip() == '2 / 2')
    w(500)
    check('the turn ends cleanly (nothing left over the page)', pg.locator('#flip').count() == 0)
    check('the old page is not left drawn twice', ev("document.querySelectorAll('.pgcopy').length") == 0)
    ev('NB2.turn(-1)'); w(200)
    check('turning back with the button brings the earlier page back over', pg.locator('#flip .cl-flap').count() == 1)
    shot('write_curl_back')
    w(600)
    check('back on page 1', ev('S.pg') == 0 and pg.locator('#flip').count() == 0)
    ev("S.bars=true;S.panel=true;render()"); w(150)
    check('Aa has a Page turn switch', pg.locator('.pgtools [data-set="flip"]').count() == 2)
    pg.click('.pgtools [data-set="flip"][data-v="off"]'); w(100)
    ev("S.bars=false;S.panel=false;render()"); w(150)
    pg.mouse.move(340, 640); pg.mouse.down(); pg.mouse.move(250, 620, steps=5); pg.mouse.move(150, 620, steps=5); w(40)
    check('with Page turn off, a swipe shows no curl', pg.locator('#flip').count() == 0)
    pg.mouse.up(); w(100)
    check('... and still turns the page, with its number', ev('S.pg') == 1 and pg.locator('.work > .pgpill.flash').count() == 1 and pg.locator('.work > .pgpill').inner_text().strip() == '2 / 2' and ev('DATA.flip') == 'off')
    ev("DATA.flip='curl';NB2.turn(-1)"); w(800)

    # ---- held keys: related keys, marked in the corner
    pg.click('#page', position={'x': 60, 'y': 700}); w(200)
    pg.evaluate("document.querySelector('#kb .tscroll').scrollLeft=0"); pg.click('#kb [data-tab="Basic"]'); w(150)
    marked = ev("[...document.querySelectorAll('#kb .k.more')].map(b=>b.getAttribute('aria-label'))")
    check(f'keys with related keys are marked ({len(marked)})', all(x in marked for x in ['x', 'y', '√', 'x²', '=', '÷', '×', '−', '( )', '.']))
    mark = ev("getComputedStyle(document.querySelector('#kb .k.more'),'::after').content")
    check('the mark is drawn in the key\'s corner', mark not in ('none', 'normal'))
    hold_key('x')
    check('holding x shows more letters', pg.locator('#fpop .k').count() >= 12 and pg.locator('#fpop [aria-label="m"]').count() == 1)
    shot('write_hold_x')
    pg.click('#fpop [aria-label="m"]'); w(100)
    hold_key('√'); pg.click('#fpop [aria-label="∛"]'); w(30); k('8'); k('▶')   # a quick next key is not lost
    hold_key('='); pg.click('#fpop [aria-label="≠"]'); w(100)
    hold_key('x²'); pg.click('#fpop [aria-label="x³"]'); w(100)
    row = doc()['blocks'][doc()['order'][-1]]['row']
    check('a letter, a cube root, ≠ and a cube came from held keys', row[0]['v'] == 'm' and row[1]['type'] == 'root' and row[1]['index'][0]['v'] == '3' and row[1]['rad'][0]['v'] == '8' and row[2]['v'] == '≠' and row[-1].get('sup', [{}])[0].get('v') == '3')
    check('a tap on a marked key still types the key itself', (k('x'), doc()['blocks'][doc()['order'][-1]]['row'][-1].get('v'))[1] == 'x')

    # ---- the Phone tab: the phone's own keyboard writes into the note (its autocorrect included)
    pg.click('#page', position={'x': 60, 'y': 900}); w(200)
    pg.evaluate("document.querySelector('#kb .tscroll').scrollLeft=999"); pg.click('#kb [data-tab="Phone"]'); w(200)
    check('the Phone tab opens the phone keyboard (its text box has the focus)', ev('document.activeElement.id') == 'phonein')
    pg.keyboard.type('helo wrld', delay=10)
    ev("(()=>{const t=document.querySelector('#phonein');t.value=' helo world ';t.dispatchEvent(new Event('input'))})()")
    ev("(()=>{const t=document.querySelector('#phonein');t.value=' hello world ';t.dispatchEvent(new Event('input'))})()")
    check(f'typing and the phone\'s autocorrect reach the note ({text()[-1]!r})', text()[-1] == 'hello world ')
    pg.keyboard.press('Backspace'); pg.keyboard.press('Backspace'); w(50)
    check('backspace on the phone keyboard deletes in the note', text()[-1] == 'hello worl')
    n = len(doc()['order']); pg.keyboard.press('Enter'); pg.keyboard.type('ok'); w(50)
    check('Enter goes to the next line', len(doc()['order']) == n + 1 and text()[-1] == 'ok')
    check('a backspace on an empty box still reaches the note', (pg.keyboard.press('Backspace'), pg.keyboard.press('Backspace'), pg.keyboard.press('Backspace'), w(50), len(doc()['order']) == n)[-1])
    check('no page errors', not errs)
    b.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
raise SystemExit(1 if fails else 0)
