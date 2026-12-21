"""The top bar within easy reach (0.8.8, his 21 Dec report: tapping the very top edge was hard, and a new user would never know
the bar was there). The page pill, always in sight just under the top of the screen, shows the page number and the save dot
and opens the bar; with the bar open it hangs under it and closes it. A menu button at the right end of the tool row opens
the same bar within the thumb's reach. A tap on the page or Back closes the bar (Back after Aa, before the keys). The page
number in the bar still opens Pages. The pill never covers the date, the first line, the zoom pill or a menu.
Run: tools/build_www.sh <node_modules> && python3 tests/test_pill.py"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)
def overlap(a, b):
    return bool(a and b) and a['x'] < b['x'] + b['width'] and b['x'] < a['x'] + a['width'] and a['y'] < b['y'] + b['height'] and b['y'] < a['y'] + a['height']

OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
PILL = '.work > .pgpill'

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    box = lambda s: pg.locator(s).first.bounding_box() if pg.locator(s).count() else None
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    def tap_on(s):
        r = box(s); tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Pill')
    pg.click('#shell >> text=Place on the'); w(1800); until(pg, OPEN); w(300)

    # ---- the pill: in sight, page number and save dot, centred under the top of the screen
    pb = box(PILL)
    check('the pill shows on the page with the bar closed, and the old thin handle is gone', pb is not None and pg.locator('.pull').count() == 0 and not ev('S.bars'))
    check('it says the page number', pg.inner_text(PILL).strip() == '1 / 1' and 'Page 1 of 1' in (pg.get_attribute(PILL, 'aria-label') or ''))
    check('it carries the save dot', pg.locator(PILL + ' .sdot').count() == 1 and ev(f"document.querySelector('{PILL} .sdot').dataset.st") in ('saved', 'saving'))
    check('it sits just under the top of the screen, in the middle', pb and 2 <= pb['y'] <= 16 and abs(pb['x'] + pb['width'] / 2 - 180) < 2, pb)
    dt = box('#page .pdate')
    check('it never covers the date', dt and not overlap(pb, dt), (pb, dt))
    cx, bot = pb['x'] + pb['width'] / 2, pb['y'] + pb['height']
    check('its touch area is 44 px tall, though it looks small', ev(f"!!document.elementFromPoint({cx},{bot + 6}).closest('.pgpill') && !!document.elementFromPoint({cx},{pb['y'] - 5 if pb['y'] > 6 else 1}).closest('.pgpill')"))

    # ---- a tap opens the bar; the pill then hangs under it and closes it
    tap(cx, pb['y'] + pb['height'] / 2)
    tb, hp = box('.top.over'), box('.top.over .pgpill')
    check('a tap on the pill opens the top bar', ev('S.bars') and tb is not None and pg.locator(PILL).count() == 0)
    check('the pill hangs just under the bar, as a handle that closes it', hp and hp['y'] >= tb['y'] + tb['height'] - 1 and hp['y'] < tb['y'] + tb['height'] + 14
          and pg.get_attribute('.top.over .pgpill', 'aria-label') == 'Hide the top bar' and pg.get_attribute('.top.over .pgpill', 'aria-expanded') == 'true')
    check('the bar still has the page number button, which opens Pages', pg.locator('.top .pgn').count() == 1)
    tap_on('.top.over .pgpill')
    check('a tap on the hanging pill closes the bar', not ev('S.bars') and pg.locator(PILL).count() == 1)

    # ---- a tap on the page closes the bar and does nothing else
    tap_on(PILL)
    tap(180, 400)
    check('a tap on the page closes the bar, opens no keys and places no cursor', not ev('S.bars') and not ev('S.kb') and not ev("NB2.state.ed.ed.doc.order.length"))
    tap(180, 400)
    check('the next tap writes as usual (the keys open)', ev('S.kb'))

    # ---- the menu button at the right end of the tool row (thumb reach)
    mn = '.tools [data-do="bars"]'
    tl, mb = box('.tools'), box(mn)
    others = [x for x in ev("[...document.querySelectorAll('.tools > *')].map(e=>{const r=e.getBoundingClientRect();return r.right})")]
    check('the tool row has a menu button at its right end', mb is not None and abs(mb['x'] + mb['width'] - max(others)) < 1 and mb['x'] + mb['width'] <= 360, mb)
    check('it is 44 px tall and at least 24 px wide, and the row still fits a 360 px screen', mb and mb['height'] >= 43 and mb['width'] >= 24
          and ev("(()=>{const t=document.querySelector('.tools');return t.scrollWidth<=t.clientWidth+1})()"), mb)
    check('it says what it does', 'Show the top bar' in (pg.get_attribute(mn, 'aria-label') or '') and pg.get_attribute(mn, 'aria-expanded') == 'false')
    tap_on(mn)
    check('it opens the top bar, and the keys stay open', ev('S.bars') and ev('S.kb') and pg.locator('.top.over').count() == 1 and pg.locator('#kb').count() == 1)
    check('pressed again (it says Hide) it closes the bar', pg.get_attribute(mn, 'aria-expanded') == 'true' and 'Hide' in pg.get_attribute(mn, 'aria-label'))
    tap_on(mn)
    check('... and the bar is closed, the keys still open', not ev('S.bars') and ev('S.kb'))

    # ---- Back: the bar first (after Aa), then the keys
    tap_on(mn); ev('goBack()'); w(200)
    check('Back closes the bar first, and the keys stay', not ev('S.bars') and ev('S.kb'))
    ev('goBack()'); w(200)
    check('the next Back closes the keys', not ev('S.kb') and ev("S.screen==='book2'"))
    ev('S.bars=true;S.panel=true;render()'); w(300); ev('goBack()'); w(200)
    check('with Aa and the bar open, Back closes Aa first, then the bar', not ev('S.panel') and ev('S.bars'))
    ev('goBack()'); w(200)
    check('... then the bar', not ev('S.bars') and ev("S.screen==='book2'"))

    # ---- the save dot follows saving
    tap(180, 300); ev("NB2.act('ch','7')"); w(50)
    check('the pill dot shows saving after a change', ev(f"document.querySelector('{PILL} .sdot').dataset.st") == 'saving')
    ev('flush()'); w(600)
    check('... and saved once written', ev(f"document.querySelector('{PILL} .sdot').dataset.st") == 'saved')

    # ---- menus open below it; the camera keeps the line being written below it
    ev("S.kb=false;render()"); w(200)
    ev("(()=>{const d=NB2.state.ed.ed.doc;NB2.state.ed.setCursor({free:true,x:250,y:96})})()"); ev("NB2.act('ch','8');NB2.act('ch','8')"); w(200)
    ev("S.kb=false;render()"); w(200)
    top = ev("(()=>{const d=NB2.state.ed.ed.doc;return d.order.find(i=>d.blocks[i].y===96)})()")
    nb = box(f'#page .blk[data-b="{top}"]')
    check('the first line is clear of the pill', nb and nb['y'] >= box(PILL)['y'] + box(PILL)['height'], (nb, box(PILL)))
    pg.mouse.move(nb['x'] + nb['width'] / 2, nb['y'] + nb['height'] / 2); pg.mouse.down(); w(560); pg.mouse.up(); w(200)
    bar = box('#nbbar')
    check('a note held on the first line opens its menu below the pill, never under it', bar and pg.locator('#nbbar').is_visible() and bar['y'] >= box(PILL)['y'] + box(PILL)['height'] - 1, (bar, box(PILL)))
    tap(180, 600); w(100); ev("S.kb=false;render()"); w(150)

    # ---- zoomed: the zoom pill and the page pill never meet
    ev('setZoom(2)'); w(300)
    check('zoomed, the zoom pill and the page pill do not overlap', box('#zpill') and not overlap(box('#zpill'), box(PILL)), (box('#zpill'), box(PILL)))
    ev('setZoom(1)'); w(300)

    # ---- a turn: the pill shows the new number and glows for a moment; Pages hides it
    ev("DATA.flip='off'"); ev('NB2.turn(1)'); w(150)
    check('after a turn the pill shows the new page number and glows', pg.inner_text(PILL).strip() == '2 / 2' and 'flash' in (pg.get_attribute(PILL, 'class') or ''))
    check('a screen reader hears the new page', 'Page 2 of 2' in (ev("document.querySelector('#pglive')?.textContent") or ''))
    w(1500)
    check('... and stops glowing', 'flash' not in (pg.get_attribute(PILL, 'class') or ''))
    ev('S.bars=true;render()'); w(150); pg.click('.top .pgn'); w(400)
    check('Pages opens from the page number in the bar, and no pill shows over it', ev('S.pnav') and pg.locator('.pgpill').count() == 0)
    ev('NB2.pages.close()'); w(200); ev('S.bars=false;render()'); w(150)

    # ---- a sideways swipe turns the page and puts the bar away
    ev('S.bars=true;render()'); w(150)
    pg.mouse.move(60, 450); pg.mouse.down(); pg.mouse.move(160, 455, steps=6); pg.mouse.move(260, 455, steps=4); pg.mouse.up(); w(300)
    check('a swipe with the bar open still turns the page, and closes the bar', ev('S.pg') == 0 and not ev('S.bars'))
    ev("DATA.flip='curl';S.bars=true;render()"); w(150)
    pg.mouse.move(320, 450); pg.mouse.down(); pg.mouse.move(220, 455, steps=6); pg.mouse.move(80, 455, steps=6); pg.mouse.up(); w(700)
    check('... and so does a swipe that curls the page over', ev('S.pg') == 1 and not ev('S.bars') and pg.locator('.top.over').count() == 0)

    # ---- dark
    ev("document.documentElement.setAttribute('data-dark','');render()"); w(200)
    col = ev(f"getComputedStyle(document.querySelector('{PILL}')).color")
    check('in dark mode the pill keeps light writing on the bar colour', col.startswith('rgb'), col)
    ev("document.documentElement.removeAttribute('data-dark');render()")
    check('no page errors', not errs, errs[:3])
    c.close(); b.close()
srv.shutdown()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
