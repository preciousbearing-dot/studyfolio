"""The page pill and the top bar (0.8.9, D-29, his 22 Dec report: the 0.8.8 pill sat on his first line, too big, and took the
attention from the page). The pill is small and soft at the top right, under the date: the page number and the save dot. It
shows for a moment when a notebook opens, a page turns, he scrolls the page or the keys close, and fades after 2.6 s; never on a
tap or a key. If the cursor or writing is under it, it goes at once. A failed save keeps it in sight with its red dot. While it
shows, a tap opens the top bar; faded, a tap there goes to the page. The menu button at the right end of the tool row opens the
same bar (0.8.8, kept). A tap on the page or Back closes the bar (Back after Aa, before the keys). The page number in the bar
opens Pages.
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
    shown = lambda: ev(f"(p=>!!p&&p.classList.contains('on')&&!p.classList.contains('gone')&&getComputedStyle(p).opacity>0.5)(document.querySelector('{PILL}'))")
    faded = lambda: ev(f"(p=>!p||(!p.classList.contains('on')||p.classList.contains('gone')))(document.querySelector('{PILL}'))")
    def gone_soon():
        w(1000); return faded()
    def hide():                                    # let it fade, and end any scroll it would count as his
        ev('pillOff()'); w(550)
    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Pill')
    pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN); w(150)

    # ---- opening the notebook shows it: small, soft, top right under the date
    pb = box(PILL)
    check('opening a notebook shows the pill', shown(), ev(f"document.querySelector('{PILL}')?.className"))
    check('it says the page number, with no arrow', pg.inner_text(PILL).strip() == '1 / 1' and pg.locator(PILL + ' svg').count() == 0 and 'Page 1 of 1' in (pg.get_attribute(PILL, 'aria-label') or ''))
    check('it carries the save dot', pg.locator(PILL + ' .sdot').count() == 1 and ev(f"document.querySelector('{PILL} .sdot').dataset.st") in ('saved', 'saving'))
    check('it is small (at most 20 px tall and 70 px wide)', pb and pb['height'] <= 20 and pb['width'] <= 70, pb)
    check('it sits at the top right, just under the top of the screen', pb and pb['x'] + pb['width'] >= 340 and pb['x'] + pb['width'] <= 352 and 14 <= pb['y'] <= 30, pb)
    dt = box('#page .pdate')
    check('it never covers the date', dt and not overlap(pb, dt), (pb, dt))
    ink = [x for x in ev("[...document.querySelectorAll('#page .blk')].map(e=>{const r=e.getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height}})")]
    top = ev("(()=>{const p=document.querySelector('#page'),r=p.getBoundingClientRect(),k=r.width/600;return r.top+96*k})()")
    check('it is above the first line, out of the writing', pb and pb['y'] + pb['height'] < top - 8, (pb, top))
    alpha = ev(f"(()=>{{const c=getComputedStyle(document.querySelector('{PILL}')).backgroundColor;if(c.includes('/'))return parseFloat(c.split('/')[1]);const m=c.match(/[\\d.]+/g)||[];return m.length>=4?+m[3]:1}})()")
    check('it is soft: a see-through tint, not the dark bar colour', alpha < 0.3, (alpha, ev(f"getComputedStyle(document.querySelector('{PILL}')).backgroundColor")))
    cx, cy = pb['x'] + pb['width'] / 2, pb['y'] + pb['height'] / 2
    check('its touch area is taller than it looks', ev(f"!!document.elementFromPoint({cx},{pb['y'] + pb['height'] + 6}).closest('.pgpill')"))
    w(2900)
    check('it fades by itself after about 3 s', faded() and ev(f"getComputedStyle(document.querySelector('{PILL}')).opacity") == '0')
    check('faded, it takes no taps: the page is under the finger', not ev(f"!!document.elementFromPoint({cx},{cy}).closest('.pgpill')"))

    # ---- a tap that writes, and the keys, never show it
    tap(180, 400)
    check('a tap on the page (the keys open) does not show it', ev('S.kb') and faded())
    for ch in '123':
        ev(f"NB2.act('ch','{ch}')"); w(60)
    w(200)
    check('typing does not show it', faded())

    # ---- the camera moving the page does not show it; his own scroll does
    ev("$('#stage').scrollTop=60"); w(250)
    check('the page moved by the app (the camera) does not show it', faded())
    pg.mouse.move(180, 300); pg.mouse.wheel(0, 120); w(300)
    check('scrolling the page shows it', shown())
    hide()
    ev("$('#stage').scrollTop=0"); w(200)

    # ---- the keys closing show it (he may want the bar)
    ev("S.kb=false;S.cur=false;render()"); w(250)
    check('the keys closing show it', shown())

    # ---- while it shows, a tap opens the bar; the bar has no pill of its own now
    r = box(PILL); tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
    check('a tap on the pill opens the top bar', ev('S.bars') and pg.locator('.top.over').count() == 1)
    check('with the bar open there is no pill (the bar has the page number and the save dot)', pg.locator('.pgpill').count() == 0 and pg.locator('.top .pgn').count() == 1 and pg.locator('#savedot').count() == 1)
    tap(180, 400)
    check('a tap on the page closes the bar, opens no keys and places no cursor', not ev('S.bars') and not ev('S.kb'))
    hide()
    r = box(PILL); tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
    check('faded, a tap where it was does not open the bar', not ev('S.bars'))
    ev("S.kb=false;S.cur=false;render()"); w(150)

    # ---- the menu button at the right end of the tool row (thumb reach), kept from 0.8.8
    tap(180, 400)
    mn = '.tools [data-do="bars"]'
    mb = box(mn)
    others = [x for x in ev("[...document.querySelectorAll('.tools > *')].map(e=>{const r=e.getBoundingClientRect();return r.right})")]
    check('the tool row has a menu button at its right end', mb is not None and abs(mb['x'] + mb['width'] - max(others)) < 1 and mb['x'] + mb['width'] <= 360, mb)
    check('it is 44 px tall and at least 24 px wide, and the row still fits a 360 px screen', mb and mb['height'] >= 43 and mb['width'] >= 24
          and ev("(()=>{const t=document.querySelector('.tools');return t.scrollWidth<=t.clientWidth+1})()"), mb)
    tap_on(mn)
    check('it opens the top bar, and the keys stay open', ev('S.bars') and ev('S.kb') and pg.locator('.top.over').count() == 1 and pg.locator('#kb').count() == 1)
    tap_on(mn)
    check('pressed again it closes the bar, the keys still open', not ev('S.bars') and ev('S.kb'))

    # ---- Back: the bar first (after Aa), then the keys
    tap_on(mn); ev('goBack()'); w(200)
    check('Back closes the bar first, and the keys stay', not ev('S.bars') and ev('S.kb'))
    ev('goBack()'); w(200)
    check('the next Back closes the keys', not ev('S.kb') and ev("S.screen==='book2'"))
    ev('S.bars=true;S.panel=true;render()'); w(300); ev('goBack()'); w(200)
    check('with Aa and the bar open, Back closes Aa first, then the bar', not ev('S.panel') and ev('S.bars'))
    ev('goBack()'); w(200)
    check('... then the bar', not ev('S.bars') and ev("S.screen==='book2'"))
    hide()

    # ---- the cursor under it: it goes at once
    tap(180, 400); w(150)
    ev("NB2.state.ed.setCursor({free:true,x:560,y:96+32*8})"); ev("NB2.act('ch','5')"); w(250)
    ev(f"(()=>{{const c=document.querySelector('#caret').getBoundingClientRect(),p=document.querySelector('{PILL}').getBoundingClientRect(),s=document.querySelector('#stage');s.scrollTop+=c.top-p.top}})()"); w(200)
    hide()
    under = overlap(box('#caret'), box(PILL))
    check('(set up) the cursor is under the pill', under, (box('#caret'), box(PILL)))
    ev('pillShow()'); w(200)
    check('with the cursor under it, it goes at once', faded())
    ev("S.kb=false;S.cur=false;render()"); w(150); ev("$('#stage').scrollTop=0"); w(150); hide()

    # ---- writing under it: it goes at once (a note placed where the pill is)
    ev(f"""(()=>{{const p=document.querySelector('{PILL}').getBoundingClientRect(),pg=document.querySelector('#page'),r=pg.getBoundingClientRect(),k=r.width/600;
        const d=document.createElement('div');d.className='blk';d.id='fakeblk';d.textContent='x';
        d.style.cssText=`position:absolute;left:${{(p.left-r.left)/k}}px;top:${{(p.top-r.top)/k}}px;width:40px;height:20px`;pg.appendChild(d)}})()""")
    ev('pillShow()'); w(200)
    check('with writing under it, it goes at once', faded())
    hide()

    # ---- a failed save keeps it in sight with its red dot; writing under it still wins
    ev("setSave('failed')"); w(300)
    check('a failed save shows it with the red dot', shown() and ev(f"document.querySelector('{PILL} .sdot').dataset.st") == 'failed' or
          (pg.locator(PILL + '.on.gone').count() == 1 and ev(f"document.querySelector('{PILL} .sdot').dataset.st") == 'failed'))
    check('... hidden while writing is under it', pg.locator(PILL + '.on.gone').count() == 1)
    ev("document.querySelector('#fakeblk').remove()"); w(300)
    check('... and back when the writing is gone', shown())
    w(3200)
    check('... and it stays while the save has failed', shown() and ev(f"document.querySelector('{PILL} .sdot').dataset.st") == 'failed')
    ev("setSave('saved')"); w(300)
    check('once saving works the dot is no longer red', ev(f"document.querySelector('{PILL} .sdot').dataset.st") == 'saved')
    check('... and the pill fades as usual', gone_soon() or (w(2200) or faded()))
    ev("document.getElementById('savebar')?.remove()")

    # ---- zoomed: the zoom pill and the page pill never meet
    ev('setZoom(2)'); w(300); ev('pillShow()'); w(100)
    check('zoomed, the zoom pill and the page pill do not overlap', box('#zpill') and not overlap(box('#zpill'), box(PILL)), (box('#zpill'), box(PILL)))
    ev('setZoom(1)'); w(300); hide()

    # ---- a turn shows it with the new number; Pages hides it
    ev("DATA.flip='off'"); ev('NB2.turn(1)'); w(200)
    check('after a turn the pill shows the new page number', pg.inner_text(PILL).strip() == '2 / 2' and shown())
    check('a screen reader hears the new page', 'Page 2 of 2' in (ev("document.querySelector('#pglive')?.textContent") or ''))
    w(2900)
    check('... and fades again', faded())
    ev('S.bars=true;render()'); w(150); pg.click('.top .pgn'); w(400)
    check('Pages opens from the page number in the bar, and no pill shows over it', ev('S.pnav') and pg.locator('.pgpill').count() == 0)
    ev('NB2.pages.close()'); w(200); ev('S.bars=false;render()'); w(150)

    # ---- a sideways swipe turns the page, puts the bar away and shows the pill
    ev('S.bars=true;render()'); w(150)
    pg.mouse.move(60, 450); pg.mouse.down(); pg.mouse.move(160, 455, steps=6); pg.mouse.move(260, 455, steps=4); pg.mouse.up(); w(300)
    check('a swipe with the bar open still turns the page, and closes the bar', ev('S.pg') == 0 and not ev('S.bars'))
    check('... and the pill shows the page', shown() and pg.inner_text(PILL).strip() == '1 / 2')
    ev("DATA.flip='curl';S.bars=true;render()"); w(150)
    pg.mouse.move(320, 450); pg.mouse.down(); pg.mouse.move(220, 455, steps=6); pg.mouse.move(80, 455, steps=6); pg.mouse.up(); w(700)
    check('... and so does a swipe that curls the page over', ev('S.pg') == 1 and not ev('S.bars') and pg.locator('.top.over').count() == 0)

    # ---- dark
    ev("document.documentElement.setAttribute('data-dark','');render();pillShow()"); w(250)
    col = ev(f"getComputedStyle(document.querySelector('{PILL}')).color")
    check('in dark mode the pill has a colour of its own', bool(col), col)
    ev("document.documentElement.removeAttribute('data-dark');render()")

    # ---- leaving the notebook: nothing carries over
    ev('closeBook()'); w(300)
    check('closed, the pill is gone and nothing keeps watching', pg.locator('.pgpill').count() == 0 and ev('!PILL_ON && !PILL_W'))
    check('no page errors', not errs, errs[:3])
    c.close(); b.close()
srv.shutdown()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
