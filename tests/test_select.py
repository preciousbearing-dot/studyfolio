"""Selection, handles and the clipboard (0.9.0, spec CUR-10, CUR-12, CUR-13, CUR-14, TYPE-10, TYPE-11, EDGE-14, EDGE-17,
EDGE-29). A double tap selects a word or number, with a handle at each end and a bar over it (Cut, Copy, Paste, Delete, its
colour); typing replaces exactly it; a tap elsewhere or Back ends it. Dragging a handle changes the selection a character at a
time, and a selection that reaches into a fraction takes the whole fraction. After a tap into writing a handle under the cursor
moves it exactly; a tap on it offers Paste and Select. Copy puts plain text on the phone's clipboard and keeps the maths for
pasting here; a paste from another app comes in as plain characters (no markup), as one undo step, a long one a piece at a
time. A paste into the phone keyboard is one paste too. The phone's clipboard is a stand-in here (the app uses Android's).
Run: tools/build_www.sh <node_modules> && python3 tests/test_select.py"""
import functools, http.server, json, pathlib, sys, threading, time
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

OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
# the phone's clipboard, as a stand-in the test can read and fill (fail: the next write is refused)
FAKE_CLIP = "(()=>{const c={t:'',fail:false};window.__clip=c;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async x=>{if(c.fail){c.fail=false;throw new Error('no')}c.t=x},readText:async()=>c.t}})})()"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    def tap(x, y, wait=350): pg.touchscreen.tap(x, y); w(wait)
    texts = lambda: ev('NB2.texts()')
    sel = lambda: ev('NB2.state.ed.ed.sel')
    seltext = lambda: ev("[...document.querySelectorAll('#page .selected')].map(e=>e.textContent).join('').replace(/\\u00a0/g,' ')")
    def ch(blk, t, nth=0):
        return ev(f"(()=>{{const e=[...document.querySelectorAll('#page .blk')[{blk}].querySelectorAll('[data-id]')].filter(x=>x.textContent==={t!r})[{nth}];if(!e)return null;const r=e.getBoundingClientRect();return {{x:r.left,y:r.top,w:r.width,h:r.height,r:r.right,b:r.bottom,id:e.dataset.id}}}})()")
    def typed(s):
        for x in s:
            ev("NB2.act('ch', %s)" % json.dumps('\\ ' if x == ' ' else x)); w(25)
        w(120)
    def at(x, y):                                  # a free cursor on the page, in page units
        ev(f"NB2.state.ed.setCursor({{free:true,x:{x},y:{y}}})"); w(50)
    top = lambda: ev("$('#stage').scrollTop=0")
    def dbl(r):
        x, y = r['x'] + r['w'] / 2, r['y'] + r['h'] * 0.4
        pg.touchscreen.tap(x, y); w(110); pg.touchscreen.tap(x, y); w(300)
    hbox = lambda h: pg.locator(f'#selui .sfh[data-h="{h}"]').bounding_box() if ev(f"!!document.querySelector('#selui .sfh[data-h=\"{h}\"].on')") else None
    bar = lambda: ev("(()=>{const b=document.querySelector('#selbar');return b&&!b.hidden?[...b.querySelectorAll('button')].map(x=>x.textContent||x.getAttribute('aria-label')):null})()")
    def drag(fr, to_x, to_y, steps=10):
        pg.mouse.move(fr[0], fr[1]); pg.mouse.down(); pg.mouse.move(to_x, to_y, steps=steps); pg.mouse.up(); w(250)
    def click_bar(label):
        pg.locator('#selbar button', has_text=label).first.click(); w(300)

    pg.goto(URL); w(500); enter(pg); ev(FAKE_CLIP)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Select')
    pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN); w(150)
    ev('S.kb=true;kbOpened();render()'); w(300)
    at(100, 160); typed('965855 + 3')
    check('a note to work on', texts() == ['965855 + 3'], texts())

    # ---- double tap selects a word or number (CUR-12)
    r5 = ch(0, '5', 1); tap(r5['x'] + r5['w'] / 2, r5['y'] + r5['h'] / 2, 500)
    print('     (after one tap: caret', pg.locator('#caret').bounding_box(), 'handle', hbox('c'), 'char', r5, ')')
    dbl(ch(0, '5', 1))
    check('a double tap on 965855 selects it all', sel() is not None and seltext() == '965855', (seltext(), bar(), hbox('c')))
    bl = bar()
    check('the bar over it: Cut, Copy, Paste, Delete and the colours', bl and bl[:4] == ['Cut', 'Copy', 'Paste', 'Delete'] and 'Red' in bl, bl)
    ha, hb = hbox('a'), hbox('b')
    f, l = ch(0, '9'), ch(0, '5', 2)
    check('a handle at each end of it', ha and hb and abs(ha['x'] + ha['width'] / 2 - f['x']) < 4 and abs(hb['x'] + hb['width'] / 2 - l['r']) < 4, (ha, hb, f, l))
    check('no cursor handle while there is a selection', hbox('c') is None)
    sb = pg.locator('#selbar').bounding_box()
    check('the bar is on screen, clear of the keys', sb and sb['y'] >= 0 and sb['y'] + sb['height'] <= ev("document.querySelector('#kb').getBoundingClientRect().top") and sb['x'] >= 0 and sb['x'] + sb['width'] <= 360, sb)
    ev('render()'); w(200)
    check('the selection stays through a redraw of the screen (CUR-14)', seltext() == '965855' and bar())
    ev('fitPage()'); w(300)
    check('Fit keeps the selection (EDGE-29)', seltext() == '965855')
    typed('7')
    check('typing replaces exactly it', texts() == ['7 + 3'], texts())
    check('... and the selection, bar and handles are gone', sel() is None and bar() is None and hbox('a') is None)
    ev('NB2.undo()'); w(200)
    check('one Undo brings it back', texts() == ['965855 + 3'], texts())

    # ---- copy, and paste it back (TYPE-11, TYPE-10)
    dbl(ch(0, '6'))
    click_bar('Copy')
    check('Copy puts plain text on the phone\'s clipboard', ev('__clip.t') == '965855', ev('__clip.t'))
    check('... keeps the selection\'s writing', texts() == ['965855 + 3'] and ev('NB2.clip.last.text') == '965855')
    r3 = ch(0, '3'); tap(r3['r'] - 1, r3['y'] + r3['h'] / 2)
    hc = hbox('c')
    caret = pg.locator('#caret').bounding_box()
    check('a tap into writing shows a handle under the cursor', hc and abs(hc['x'] + hc['width'] / 2 - (caret['x'] + caret['width'] / 2)) < 4 and hc['y'] >= caret['y'] + caret['height'] - 3, (hc, caret))
    w(300)   # more than a double tap's 0.4 s after the tap that placed the cursor
    pg.mouse.click(hc['x'] + hc['width'] / 2, hc['y'] + hc['height'] / 2); w(250)
    check('a tap on the cursor handle offers Paste and Select', bar() == ['Paste', 'Select', 'Select all'], bar())
    click_bar('Paste')
    check('Paste puts it in at the cursor', texts() == ['965855 + 3965855'], texts())
    ev('NB2.undo()'); w(200)
    check('one Undo takes the paste back', texts() == ['965855 + 3'], texts())

    # ---- a fraction copied here is pasted back as a fraction
    at(100, 224); typed('2'); ev("NB2.act('s',['frac',2])"); typed('3'); ev("NB2.act('right')"); typed('+x')
    check('a second note with a fraction', texts()[1] == '2/3+x', texts())
    dbl(ch(1, 'x'))
    check('a double tap on writing with a fraction takes the whole term, fraction and all', ev("document.querySelectorAll('#page .blk')[1].querySelector('.fr').closest('.selected')!==null"))
    click_bar('Copy')
    check('... copied as the text 2/3+x', ev('__clip.t') == '2/3+x', ev('__clip.t'))
    ev("NB2.clip.paste()"); w(400)
    check('pasted back, the fraction is still a fraction', ev("document.querySelectorAll('#page .blk')[1].querySelectorAll('.fr').length") == 2 and texts()[1] == '2/3+x2/3+x', texts())
    ev('NB2.undo()'); w(200)

    # ---- dragging a handle (CUR-13): from inside a fraction to the text after it takes the whole fraction
    dbl(ch(1, '2'))
    check('a double tap inside the fraction\'s top selects just its 2', seltext() == '2' and ev("JSON.stringify(NB2.state.ed.ed.sel.row)") != '"root"')
    hb = hbox('b'); xr = ch(1, 'x')
    drag((hb['x'] + hb['width'] / 2, hb['y'] + hb['height'] / 2), xr['r'] + 2, hb['y'] + hb['height'] / 2)
    check('dragging the end handle past x takes the whole fraction and the text', ev("JSON.stringify(NB2.state.ed.ed.sel?.row)") == '"root"' and ev("document.querySelectorAll('#page .blk')[1].querySelector('.fr').classList.contains('selected')") and seltext().endswith('+x'), (seltext(), sel()))
    hb2 = hbox('b')
    check('the handle stays at the end of the selection', hb2 and abs(hb2['x'] + hb2['width'] / 2 - xr['r']) < 6, (hb2, xr))
    ev('goBack()'); w(200)
    check('Back ends the selection and keeps the keys', sel() is None and ev('S.kb'))

    # ---- the selection's colour (CUR-14)
    dbl(ch(0, '9'))
    pg.locator('#selbar [data-a="ink"][data-v="red"]').click(); w(250)
    check('a colour paints the selection, which stays', sel() is not None and seltext() == '965855' and ev("[...document.querySelectorAll('#page .blk')[0].querySelectorAll('.ink-red')].map(e=>e.textContent).join('')") == '965855')
    check('the colour shows as chosen', ev("document.querySelector('#selbar [data-v=\"red\"]').getAttribute('aria-pressed')") == 'true')
    ev('NB2.undo()'); w(200)
    check('one Undo takes the colour back', ev("document.querySelectorAll('#page .blk')[0].querySelectorAll('.ink-red').length") == 0)

    # ---- cut, and a cut the clipboard refuses takes nothing (TYPE-11)
    dbl(ch(0, '9'))
    ev('__clip.fail=true'); click_bar('Cut'); w(200)
    check('a cut the phone\'s clipboard refuses takes nothing away', texts()[0] == '965855 + 3', texts())
    dbl(ch(0, '9')); click_bar('Cut'); w(200)
    check('Cut takes it away and puts it on the clipboard', texts()[0] == ' + 3' or texts()[0] == '+ 3' or texts()[0].strip() == '+ 3', texts())
    check('... the clipboard has it', ev('__clip.t') == '965855')
    ev('NB2.undo()'); w(200)
    dbl(ch(0, '3')); click_bar('Delete')
    check('Delete takes the selection away', texts()[0].rstrip() == '965855 +', texts())
    ev('NB2.undo()'); w(200)

    # ---- the cursor handle moves the cursor exactly (CUR-10): between 6 and + in 8 × 6 + 3
    at(100, 288); typed('8×6+3')
    n3 = len(texts()) - 1
    r = ch(n3, '3'); tap(r['r'] - 1, r['y'] + r['h'] / 2)
    hc = hbox('c'); six = ch(n3, '6'); plus = ch(n3, '+')
    target = (six['r'] + plus['x']) / 2
    drag((hc['x'] + hc['width'] / 2, hc['y'] + hc['height'] / 2), target, hc['y'] + hc['height'] / 2, steps=14)
    check('dragging the cursor handle lands between 6 and + first time', ev("NB2.state.ed.ed.cursor.after") == six['id'], (ev('NB2.state.ed.ed.cursor'), six))
    check('the note did not move and the page did not scroll', ch(n3, '6')['x'] == six['x'])
    typed('0')
    check('... typing goes in there', texts()[n3] == '8×60+3', texts())

    # ---- paste from another app: plain characters, never markup (TYPE-10)
    ev("__clip.t='<b>hi</b> \\\\href{x}'; NB2.clip.last=null")
    r = ch(n3, '3'); tap(r['r'] - 1, r['y'] + r['h'] / 2)
    ev('NB2.clip.paste()'); w(400)
    check('text from another app comes in as the characters themselves', texts()[n3] == '8×60+3<b>hi</b> \\href{x}', texts()[n3])
    check('... and no markup came into the page', ev("document.querySelectorAll('#page b, #page a, #page script').length") == 0)
    ev('NB2.undo()'); w(200)

    # ---- several lines: one note a line, under each other; one Undo takes all
    before = texts()
    ev("__clip.t='first\\nsecond\\nthird'")
    at(100, 352); ev('NB2.clip.paste()'); w(500)
    t = texts()
    check('three lines pasted as three notes', t[len(before):] == ['first', 'second', 'third'], t)
    ys = ev("Object.values(NB2.state.ed.ed.doc.blocks).filter(b=>['first','second','third'].includes(b.row.map(n=>n.v).join(''))).map(b=>[b.x,b.y])")
    check('... on the lines under each other, in line', len(ys) == 3 and len({x for x, _ in ys}) == 1 and sorted(y for _, y in ys) == [ys[0][1], ys[0][1] + 32, ys[0][1] + 64], ys)
    ev('NB2.undo()'); w(250)
    check('one Undo takes all three away', texts() == before, texts())

    # ---- a big paste (EDGE-14): cut at the limit, wrapped, no freeze, one Undo
    ev("__clip.t='word '.repeat(700)")
    at(100, 480); t0 = time.time(); ev('NB2.clip.paste()'); took = time.time() - t0; w(300)
    total = sum(len(x) for x in texts()) - sum(len(x) for x in before)
    check('a paste of 3500 characters is cut to 3000, and he is told', 2800 <= total <= 3000 and 'Only the first 3000' in (ev("document.querySelector('#nbnote')?.textContent") or ''), (total, ev("document.querySelector('#nbnote')?.textContent")))
    check('it takes under 2.5 s here', took < 2.5, round(took, 2))
    over = ev("(()=>{const p=document.querySelector('#page').getBoundingClientRect(),k=p.width/600;return [...document.querySelectorAll('#page .blk')].map(e=>(e.getBoundingClientRect().right-p.left)/k).filter(x=>x>590).length})()")
    check('every line of it wraps inside the page', over == 0, over)
    ev('NB2.undo()'); w(300)
    check('one Undo takes the whole paste away', texts() == before, len(texts()))

    # ---- a paste into the phone keyboard is one paste (EDGE-17)
    top(); w(100); r = ch(0, '3'); tap(r['r'] - 1, r['y'] + r['h'] / 2)
    ev("S.tab='Phone';render()"); w(300)
    ev("(()=>{const t=document.getElementById('phonein');t.value=' pasted from the phone clipboard';t.dispatchEvent(new Event('input'))})()"); w(400)
    check('text pasted into the phone keyboard goes in at the cursor', texts()[0] == '965855 + 3pasted from the phone clipboard', texts()[0])
    ev('NB2.undo()'); w(250)
    check('... as one undo step', texts()[0] == '965855 + 3', texts()[0])
    ev("S.tab='Basic';render()"); w(200)

    # ---- Paste on a held empty line
    ev("__clip.t='held'")
    ev('S.kb=false;S.cur=true;render()'); top(); w(200)
    pg.mouse.move(180, 413); pg.mouse.down(); w(600); pg.mouse.up(); w(250)
    check('holding an empty line offers Paste', pg.locator('#nbbar button', has_text='Paste').count() == 1)
    pg.locator('#nbbar button', has_text='Paste').click(); w(400)
    check('... which pastes there', 'held' in texts(), texts())

    # ---- the hold menu's Select takes the whole note, with the bar
    top(); w(100); r = ch(0, '9'); pg.mouse.move(r['x'] + 3, r['y'] + r['h'] / 2); pg.mouse.down(); w(600); pg.mouse.up(); w(200)
    pg.locator('#nbbar button', has_text='Select').click(); w(300)
    check('Select in the hold menu selects the whole note, with the bar and handles', seltext().replace(' ', '') == '965855+3' and bar() and hbox('a') and hbox('b'))
    tap(150, 360)
    check('a tap elsewhere ends the selection', sel() is None and bar() is None)

    check('no page errors', not errs, errs[:3])
    c.close(); b.close()
srv.shutdown()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
