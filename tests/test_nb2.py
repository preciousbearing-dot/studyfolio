"""Notebooks on the new engine (js/nb2.js): writing with the app's keyboard, the hold menu, pages, undo, Back, saving,
safe copies, and pixel checks that the writing stands on the blue lines.
Run: tools/build_www.sh <node_modules> && python3 tests/test_nb2.py"""
import functools, http.server, io, json, os, pathlib, sys, tempfile, threading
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
tmp = pathlib.Path(tempfile.mkdtemp())

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 393, 'height': 851}, has_touch=True, is_mobile=True, accept_downloads=True)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); w(500)
    shot = lambda n: shots and pg.screenshot(path=f'{shots}/{n}.png')
    k = lambda l: (pg.click(f'#kb [data-k="{l}"]'), w(60))
    keys = lambda *ls: [k(l) for l in ls]
    doc = lambda: ev('NB2.state.ed.ed.doc')
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})

    # ---- every writing style draws digits at the same height (his recording, 18 Dec: Caveat and Patrick Hand were smaller)
    hs = ev("""async()=>{const o={};for(const f of ["Kalam","Patrick Hand","Caveat","Inter"]){await document.fonts.load(`100px '${f}'`);
      const c=document.createElement('canvas').getContext('2d');c.font=`100px '${f}'`;o[f]=c.measureText('0123456789').actualBoundingBoxAscent}return o}""")
    check('digits are the same height in every writing style (within 4%)', max(hs.values()) / min(hs.values()) < 1.04)
    if max(hs.values()) / min(hs.values()) >= 1.04: print(hs)
    enter(pg)
    # a notebook is made from the ＋ button, flies off the shelf and opens
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.click('#shell >> text=Place on the'); w(1800)
    check('the notebook opens on the new-engine page', ev("S.screen==='book2' && book().engine===2 && !Array.isArray(book().pages[0])"))
    check('the shell steps aside while the page is open', ev("document.querySelector('#shell .sh-view')===null && !document.querySelector('#app').hidden"))
    check('no old editor is drawn on it', pg.locator('#page .katex, #page math-field').count() == 0)

    # ---- writing
    pg.click('#page', position={'x': 120, 'y': 170}); w(300)
    check('a tap opens the keys with the free cursor showing', ev('S.kb') and pg.locator('#page #caret').is_visible())
    check('the phone-keyboard tab is there', pg.locator('#kb [data-tab="Phone"]').count() == 1)
    keys('3', 'x', 'a⁄b', '4', '▶', '+', '2', '=', '7')
    d = doc(); bl = d['blocks'][d['order'][0]]
    check('a note with a fraction is written', [n['type'] for n in bl['row']] == ['frac', 'char', 'char', 'char', 'char'])
    check('the fraction key took 3x as the numerator', [n['v'] for n in bl['row'][0]['num']] == ['3', 'x'] and bl['row'][0]['den'][0]['v'] == '4')
    check('the page is stored in the notebook as you type', ev('book().pages[0].order.length') == 1 and ev('book().pages[0]===NB2.state.ed.ed.doc'))
    k('↵ next line'); keys('x', 'x²', '−', '5', 'x', '+', '6', '=', '0')
    d = doc(); n2 = d['blocks'][d['order'][1]]
    check('next line starts under the fraction, clear of its denominator', n2['y'] == bl['y'] + 64 and n2['x'] == bl['x'])
    check('x² is a power on x', n2['row'][0].get('sup') == [{'id': n2['row'][0]['sup'][0]['id'], 'type': 'char', 'v': '2', 'mode': 'math'}])
    k('↵ next line'); keys('√', '2', '5', '▶', '=', '5')
    d = doc(); n3 = d['blocks'][d['order'][2]]
    check('next line after a plain line is the very next row', n3['y'] == n2['y'] + 32)
    check('a square root with 25 inside', n3['row'][0]['type'] == 'root' and len(n3['row'][0]['rad']) == 2)
    shot('nb2_written')

    # ---- every key can be used now (0.8.3: the keys the engine could not do were taken off until their structures come)
    pg.click('#kb [data-tab="Algebra"]'); w(200)
    off = ev('[...document.querySelectorAll("#kb .k.off")].map(b=>b.dataset.k)')
    check(f'no greyed keys on Algebra ({off})', not off)
    check('greek letters, ≤ and subscripts are available', ev('[...document.querySelectorAll("#kb .k:not(.off)")].map(b=>b.dataset.k)').count('xₙ') == 1)
    pg.click('#kb [data-tab="Calculus"]'); w(150)
    check('no greyed keys on Calculus', pg.locator('#kb .k.off').count() == 0)
    pg.click('#kb [data-tab="Basic"]'); w(150)

    # ---- fraction formats from holding the fraction key
    pg.click('#page', position={'x': 60, 'y': 600}); w(200)
    fk = pg.locator('#kb [data-k="a⁄b"]').bounding_box()
    pg.mouse.move(fk['x'] + 10, fk['y'] + 10); pg.mouse.down(); w(600)
    check('holding the fraction key offers the three formats, and % (KEY-05)', pg.locator('#fpop button').count() == 4)
    pg.click('#fpop [data-k="Slanted"]'); w(200); keys('3', '▶', '4')
    d = doc(); sl = d['blocks'][d['order'][-1]]
    check('the slanted format writes a slanted fraction', sl['row'][0]['type'] == 'frac' and sl['row'][0]['form'] == 'slanted')
    k('⌫'); k('⌫'); k('⌫'); k('⌫')
    check('backspace takes it all away and the empty note disappears', len(doc()['order']) == 3)

    # ---- undo and redo from the tools bar
    pg.click('#page', position={'x': 60, 'y': 700}); w(200); keys('9', '9')
    n = len(doc()['order']); pg.click('.tools [data-do="undo"]'); w(100)
    check('undo removes the last typing', len(doc()['order']) == n - 1)
    pg.click('.tools [data-do="redo"]'); w(100)
    check('redo puts it back', len(doc()['order']) == n)

    # ---- press and hold a note: the menu
    see = lambda i: (ev(f"document.querySelectorAll('#page .blk')[{i}].scrollIntoView({{block:'center'}})"), w(150))
    see(1); nb = pg.locator('#page .blk').nth(1).bounding_box()
    touch('touchStart', [{'x': nb['x'] + 10, 'y': nb['y'] + 8}]); w(600); touch('touchEnd', []); w(250)
    check('holding a note shows Move, Select, Style, Duplicate and Delete', pg.locator('#nbbar').is_visible() and pg.locator('#nbbar button').count() == 5)
    ev('window.__back=null')
    pg.click('#nbbar [data-a="dup"]'); w(200)
    check('Duplicate adds a copy two rows lower', len(doc()['order']) == n + 1)
    pg.click('#nbbar [data-a="del"]'); w(200)
    check('Delete removes the copy', len(doc()['order']) == n and pg.locator('#nbbar').is_hidden())
    # drag a note to move it
    ids_before = doc()['order']; y0 = doc()['blocks'][ids_before[2]]['y']
    see(2); nb = pg.locator('#page .blk').nth(2).bounding_box(); x, y = nb['x'] + 10, nb['y'] + 8
    touch('touchStart', [{'x': x, 'y': y}]); w(600)
    for i in range(1, 7): touch('touchMove', [{'x': x, 'y': y + i * 12}]); w(30)
    touch('touchEnd', []); w(300)
    y1 = doc()['blocks'][ids_before[2]]['y']
    check('hold and drag moves a note down onto a row', y1 > y0 and (y1 - 96) % 32 == 0)
    pg.click('.tools [data-do="undo"]'); w(100)
    check('moving is one undo step', doc()['blocks'][ids_before[2]]['y'] == y0)

    # ---- the writing stands on the blue lines (pixels)
    # the fine pixel checks are made at the letter size of 0.7.3 (the normal view of the 600-wide page draws it 0.6 as big)
    ev("S.kb=false;S.bars=false;render();setZoom(600/360);document.querySelector('#stage').scrollTop=0;document.querySelector('#stage').scrollLeft=0"); w(300)
    shot('nb2_page')
    png = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    def lowest_ink(el_index):
        r = pg.locator('#page .blk').nth(el_index).bounding_box()
        lo = None
        xs = range(int(r['x']), int(r['x'] + r['width']))
        for yy in range(int(r['y']), int(r['y'] + r['height']) + 1):
            ink = [xx for xx in xs if (lambda q: q[2] > 60 and q[0] < 90 and q[1] < 90)(png.getpixel((xx, yy)))]
            if ink and len(ink) < 0.6 * len(xs): lo = yy          # a row inked nearly edge to edge is the underline, not writing
        return lo
    rule = lambda y: ev(f"(()=>{{const p=document.querySelector('#page').getBoundingClientRect();const k=p.width/600;return p.top+({y}+30.8)*k}})()")
    lo = lowest_ink(1)  # the line x² − 5x + 6 = 0 (no descenders)
    ry = rule(doc()['blocks'][doc()['order'][1]]['y'])
    check(f'ink stands on the blue line (lowest ink {lo}, line {ry:.1f})', lo is not None and abs(lo - ry) <= 3)

    # ---- box, underline, highlight and ink colour (pixels)
    sid = doc()['order'][1]; look = lambda: doc()['blocks'][sid].get('look')
    def hold(i):
        r = pg.locator('#page .blk').nth(i).bounding_box(); touch('touchStart', [{'x': r['x'] + 10, 'y': r['y'] + 8}]); w(600); touch('touchEnd', []); w(250)
    def snap(): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    hold(1); pg.click('#nbbar [data-a="style"]'); w(200)
    check('Style opens Box, Underline, four highlighters and four inks', pg.locator('#nbbar.style').is_visible() and pg.locator('#nbbar [data-a="hl"]').count() == 5 and pg.locator('#nbbar [data-a="ink"]').count() == 4)
    shot('nb2_style')
    r = pg.locator('#page .blk').nth(1).bounding_box(); bar = pg.locator('#nbbar').bounding_box()
    check('the Style panel does not cover the note', bar['y'] + bar['height'] <= r['y'] - 2 or bar['y'] >= r['y'] + r['height'] + 2)
    pg.click('#nbbar [data-a="box"]'); w(200)
    check('Box puts a box on the note', look() == {'box': True} and pg.locator('#nbbar [data-a="box"]').get_attribute('aria-pressed') == 'true')
    ev("NB2.back()"); w(200); shot('nb2_box')
    im = snap(); r2 = pg.locator('#page .blk').nth(1).bounding_box()
    dark = lambda px: sum(px) < 520 and px[2] > px[0] + 15
    lx = int(r2['x']) - 7; my = int(r2['y'] + r2['height'] / 2)
    left = any(dark(im.getpixel((xx, my))) for xx in range(lx - 3, lx + 3))
    top = any(dark(im.getpixel((int(r2['x'] + r2['width'] / 2), yy))) for yy in range(int(r2['y']) - 8, int(r2['y']) - 2))
    check(f'the box is drawn round the note (left side {left}, top {top}, note {r2})', left and top)
    png = im; lo2 = lowest_ink(1)
    check(f'boxing does not move the writing off its line ({lo2} vs {lo})', lo2 == lo and r2 == r)
    hold(1); pg.click('#nbbar [data-a="style"]'); w(150)
    pg.click('#nbbar [data-a="box"]'); w(100); pg.click('#nbbar [data-a="under"]'); w(100)
    pg.click('#nbbar [data-a="hl"][data-v="yellow"]'); w(100); pg.click('#nbbar [data-a="ink"][data-v="red"]'); w(100)
    check('the Colour row paints the writing first; the underline keeps the colour it showed (0.8.0, NOTE-16)', look() == {'under': True, 'hl': 'yellow', 'ink': 'red', 'underInk': 'blue'})
    pg.click('#nbbar [data-a="part"][data-v="under"]'); w(100); pg.click('#nbbar [data-a="ink"][data-v="red"]'); w(100)
    check('underline, yellow highlight and red ink together', look() == {'under': True, 'hl': 'yellow', 'ink': 'red', 'underInk': 'red'})
    pg.click('#nbbar [data-a="done"]'); w(200)
    check('Done closes the panel', pg.locator('#nbbar').is_hidden())
    ev("document.querySelector('#stage').scrollLeft=0"); w(100)
    shot('nb2_looks')
    im = snap(); r = pg.locator('#page .blk').nth(1).bounding_box()
    ux = int(r['x'] + r['width'] / 2); yb = int(r['y'] + r['height'])
    redq = lambda q: q[0] - q[1] > 80 and q[2] < 120
    xs = range(int(r['x']) + 2, int(r['x'] + r['width']) - 2)
    under = [yy for yy in range(int(r['y']), yb + 7) if sum(redq(im.getpixel((xx, yy))) for xx in xs) > 0.85 * len(xs)]
    check(f'the underline is drawn under the note in red, across it (rows {under})', bool(under) and under[0] > r['y'] + r['height'] / 2)
    ys = [im.getpixel((int(r['x']) + 2, int(r['y']) + 3)), im.getpixel((int(r['x'] + r['width']) - 2, int(r['y']) + 3))]
    check(f'the yellow highlight is behind the note {ys}', all(q[0] > 200 and q[1] > 190 and q[2] < 175 for q in ys))
    px = [im.getpixel((xx, yy)) for yy in range(int(r['y']), int(r['y'] + r['height'])) for xx in range(int(r['x']), int(r['x'] + r['width']))]
    check('the writing is in red ink, none left in blue', sum(1 for q in px if q[0] > 140 and q[1] < 80 and q[2] < 90) > 30 and not any(q[2] > 70 and q[0] < 60 and q[1] < 70 for q in px))
    ev("S.bars=true;render()"); w(150)
    pg.click('.tools [data-do="undo"]'); w(150)
    check("one undo takes back one change (the underline's red)", look() == {'under': True, 'hl': 'yellow', 'ink': 'red', 'underInk': 'blue'})
    pg.click('.tools [data-do="redo"]'); w(150)
    ev("document.documentElement.setAttribute('data-dark','');document.documentElement.setAttribute('data-pdark','');render()"); w(200)   # a dark app, the page matching it (0.9.0: data-pdark)
    col = ev("getComputedStyle(document.querySelectorAll('#page .blk')[1]).color")
    check(f'red ink is lighter in dark mode ({col})', col == 'rgb(255, 138, 138)')
    ev("document.documentElement.removeAttribute('data-dark');document.documentElement.removeAttribute('data-pdark');setZoom(1)"); w(150)
    # the tools bar acts on the note the cursor is in; its ink becomes the pen's
    ev("S.bars=false;S.kb=true;render()"); w(200)
    ev("NB2.state.ed.setCursor({block:'%s',row:'root',after:null,hint:0});render()" % sid); w(150)
    pr = lambda sel: pg.locator('.tools ' + sel).get_attribute('aria-pressed')
    check('the tools bar shows the look of the note being written', pr('[data-arg="under"]') == 'true' and pr('[data-arg="box"]') == 'false' and pr('[data-ink="red"]') == 'true')
    pg.click('.tools [data-arg="box"]'); w(120); pg.click('.tools [data-arg="hl"]'); w(120)
    check('Box and Highlight in the tools bar change that note', look() == {'box': True, 'under': True, 'ink': 'red', 'underInk': 'red'})
    pg.click('.tools [data-ink="green"]'); w(150)
    check('an ink dot becomes the pen and leaves what is written as it is (0.8.0, Q-07)', look().get('ink') == 'red' and ev('DATA.pen') == 'green')
    nb_n = len(doc()['order'])
    ev("NB2.state.ed.setCursor({free:true,x:78,y:1000})"); w(100); keys('8')
    d = doc(); nw = d['blocks'][d['order'][-1]]
    check("a new note is written in the pen's ink", len(d['order']) == nb_n + 1 and nw.get('look') == {'ink': 'green'})
    pg.click('.tools [data-do="undo"]'); w(120)
    check('and undo removes it in one step', len(doc()['order']) == nb_n)
    ev("NB2.state.ed.setCursor({block:'%s',row:'root',after:null,hint:0});render()" % sid); w(100)
    pg.click('.tools [data-ink="blue"]'); w(120)
    check('blue (the page ink) is stored as no colour', ev('DATA.pen') == '' and look().get('ink') == 'red')
    pg.click('.tools [data-arg="box"]'); w(100)
    ev("NB2.state.ed.setCursor({free:true,x:78,y:1000});render()"); w(100)
    pg.click('.tools [data-arg="box"]'); w(200)
    check('Box with no note chosen says what to do', pg.locator('#nbnote').count() == 1 and look() == {'under': True, 'ink': 'red', 'underInk': 'red'})
    ev("S.kb=false;render()"); w(200)
    # a look from a file is cleaned; old notebooks keep their box, underline, highlight and ink
    cl = ev("NB2.cleanDoc({nextId:3,order:['b1'],blocks:{b1:{id:'b1',x:40,y:128,row:[{id:'n2',type:'char',v:'5',mode:'math'}],look:{box:true,under:'yes',hl:'url(x)',ink:'red;x',extra:1}}}})")
    check('a look from a file keeps only known names', cl['doc']['blocks']['b1'].get('look') == {'box': True})
    old = ev("NB2.fromOld([{x:40,y:128,latex:'x+1',cls:'boxed hl',ink:'#a8262c'},{x:40,y:192,latex:'2',cls:'und'}])")
    ob = [old['blocks'][i].get('look') for i in old['order']]
    check(f'old notes keep their box, underline, highlight and ink {ob}', ob == [{'box': True, 'hl': 'yellow', 'ink': 'red'}, {'under': True}])

    # the note is red (a dot tap no longer recolours it, Q-07): its writing goes back to blue for the ink-on-the-line check below
    ev(f"NB2.state.ed.recolour('{sid}','writing','blue');NB2.relayout()"); w(200)
    # ---- InkHand: pen strokes over the laid-out note, and the hand writing a new character
    boxes = lambda: ev("[...document.querySelectorAll('#page .blk')].map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)})")
    before_boxes = boxes()
    ev("S.bars=true;S.panel=true;render()"); w(200)
    check('InkHand is a writing style in the page tools', pg.locator('.pgtools [data-set="writing"][data-v="InkHand"]').count() == 1)
    pg.click('.pgtools [data-set="writing"][data-v="InkHand"]'); w(300)
    # the checks below look at the pen strokes one by one, so they use the first way of drawing; the other two: test_ink.py
    pg.click('.pgtools [data-set="inkway"][data-v="strokes"]'); w(300)
    ev("S.bars=false;S.panel=false;render()"); w(400)
    drawn = ev("document.querySelectorAll('#page svg.ih g').length"); hidden = ev("document.querySelectorAll('#page .ih-g').length")
    check(f'every character is drawn as pen strokes ({drawn} drawn, {hidden} printed glyphs hidden)', ev('DATA.ink.on') == 1 and drawn > 20 and drawn == hidden)
    check('the printed glyph under the strokes is see-through', ev("getComputedStyle(document.querySelector('#page .ih-g')).color") == 'rgba(0, 0, 0, 0)')
    check('the root sign and fraction bars stay drawn', ev("document.querySelector('#page .rs svg')!==null"))
    check('InkHand moves nothing: every note keeps its size and place', boxes() == before_boxes)
    ev("document.querySelector('#stage').scrollTop=0"); w(200)
    png = snap(); lo3 = lowest_ink(1); ry = rule(doc()['blocks'][doc()['order'][1]]['y'])
    check(f'the pen strokes stand on the blue line (lowest ink {lo3}, line {ry:.1f})', lo3 is not None and abs(lo3 - ry) <= 3)
    shot('nb2_inkhand')
    cnt = lambda: ev("document.querySelectorAll('#page svg.ih g').length")
    n0 = cnt()
    pg.click('#page', position={'x': 60, 'y': 760}); w(320); k('7'); w(40)
    hs = ev("(()=>{const h=document.querySelector('#inkhand');return h?[h.style.opacity,h.style.visibility]:null})()")
    check(f'a new character is written by the hand ({hs})', hs == ['1', 'visible'] and cnt() == n0 + 1)
    w(1800)
    hs = ev("(()=>{const h=document.querySelector('#inkhand');return [h.style.opacity,h.style.visibility]})()")
    check(f'then the hand fades and leaves the screen completely ({hs})', hs == ['0', 'hidden'])
    dash = ev("[...document.querySelectorAll('#page svg.ih path')].filter(p=>p.style.strokeDasharray).length")
    check('the character is finished (no half-drawn strokes left)', dash == 0)
    ev("DATA.ink.hand=0"); k('7'); w(40)
    check('with the hand off, nothing moves over the page', ev("document.querySelector('#inkhand').style.visibility") == 'hidden' and cnt() == n0 + 2)
    ev("DATA.ink.hand=1"); pg.click('.tools [data-do="undo"]') if pg.locator('.tools [data-do="undo"]').count() else None; w(100)
    while len(doc()['order']) > n: ev("NB2.undo()"); w(60)
    ev("S.kb=false;render()"); w(300)
    check('existing writing is not written again when the page is drawn again', ev("document.querySelector('#inkhand').style.visibility") == 'hidden')
    ev("NB2.state.ed.styleBlock(NB2.state.ed.ed.doc.order[1],{ink:'red'});render()"); w(200)
    check('pen strokes take the note\'s ink colour', ev("getComputedStyle(document.querySelectorAll('#page .blk')[1].querySelector('svg.ih')).color") == 'rgb(179, 38, 46)')
    pg.click('.tools [data-do="undo"]') if pg.locator('.tools [data-do="undo"]').count() else ev("NB2.undo()"); w(150)
    ev("S.bars=true;S.panel=true;render()"); w(200); pg.click('.pgtools [data-set="writing"][data-v="Kalam"]'); w(200)
    ev("S.bars=false;S.panel=false;render()"); w(300)
    check('choosing a font again takes the pen strokes away', ev("document.querySelectorAll('#page svg.ih, #page .ih-g').length") == 0 and ev('DATA.ink.on') == 0)

    # ---- pages
    ev("S.bars=true;render()"); w(150); pg.click('[data-do="next"]'); w(300)
    check('next page opens a new empty page', ev('S.pg===1 && book().pages.length===2 && NB2.state.ed.ed.doc.order.length===0'))
    pg.click('[data-do="next"]') if ev('S.bars') else None; w(200)
    check('no third page after an empty one', ev('book().pages.length') == 2)
    ev('S.bars=true;render()'); pg.click('[data-do="prev"]'); w(300)
    check('previous page shows the writing again', ev('S.pg===0') and pg.locator('#page .blk').count() == n)
    # a sideways swipe turns the page
    pg.mouse.move(300, 400); pg.mouse.down(); pg.mouse.move(200, 405, steps=6); pg.mouse.move(150, 405, steps=4); pg.mouse.up(); w(300)
    check('a swipe to the left turns to the next page', ev('S.pg') == 1)
    ev('NB2.turn(-1)'); w(200)
    # next line at the foot of the page: the page grows by a line, writing stays on this page (spec D-10, PAGE-08, 0.7.8)
    pg.click('#page', position={'x': 120, 'y': 600}); w(200)
    ev("NB2.state.ed.setCursor({free:true,x:78,y:1376})"); keys('1'); k('↵ next line'); keys('2')
    check('next line at the bottom writes on a new line of the same page', ev("S.pg===0 && S.kb && Object.values(NB2.state.ed.ed.doc.blocks).some(b=>b.y===1408)"))
    ev('NB2.turn(1,true)'); w(300)                 # the next checks work on the empty second page, with the keys open

    # ---- the free cursor walks under notes (his 18 Dec recording: it jumped into the note above, and could not step down)
    cur = lambda: ev('NB2.state.ed.ed.cursor')
    def walk_under(label, fmt, rows):
        ev("NB2.state.ed.setCursor({free:true,x:78,y:%d})" % (416 if fmt == 'Slanted' else 608))
        keys('3', '×')
        fk = pg.locator('#kb [data-k="a⁄b"]').bounding_box()
        pg.mouse.move(fk['x'] + 10, fk['y'] + 10); pg.mouse.down(); w(600)
        pg.click(f'#fpop [data-k="{fmt}"]'); w(200); keys('4', '▶', '3')
        d = doc(); note = d['blocks'][d['order'][-1]]; below = note['y'] + 32 * rows
        k('▼')
        c = cur()
        check(f'{label}: down from inside the note steps out to the first clear row below it', c.get('free') and c['y'] == below)
        ev("NB2.state.ed.setCursor({free:true,x:200,y:%d})" % below)
        for _ in range(40): k('◀')
        c = cur()
        check(f'{label}: walking left under the note stays under it', c.get('free') and c['y'] == below and c['x'] <= 74)
        ev("NB2.state.ed.setCursor({free:true,x:200,y:%d})" % note['y'])
        inside = False
        for _ in range(40):
            k('◀')
            if not cur().get('free'): inside = True; break
        check(f'{label}: walking left on its own row still enters it', inside)
    walk_under('slanted fraction', 'Slanted', 1)
    walk_under('stacked fraction', 'Stacked', 2)
    ev('NB2.turn(-1)'); w(200)

    # ---- Back closes one layer at a time
    pg.click('#page', position={'x': 200, 'y': 900}); w(200)
    see(0); nb = pg.locator('#page .blk').nth(0).bounding_box(); touch('touchStart', [{'x': nb['x'] + 6, 'y': nb['y'] + 8}]); w(600); touch('touchEnd', []); w(200)
    ev('goBack()'); w(150)
    check('Back closes the hold menu first', pg.locator('#nbbar').is_hidden() and ev('S.kb'))
    ev('goBack()'); w(150)
    check('then the keys (the cursor stays, shown)', not ev('S.kb') and ev("S.screen==='book2'") and ev('S.cur'))
    ev('goBack()'); w(150)
    check('then the cursor (spec GEST-02)', not ev('S.cur') and ev("S.screen==='book2'"))
    ev('goBack()'); w(300)
    check('then closes the notebook back to Home', ev("S.screen==='home'")); w(1400)
    check('the notebook lands back on the shelf (no flight left over)', pg.locator('#shell .sh-fly').count() == 0 and pg.locator('#shell .sh-view').count() == 1)

    # ---- saved: survives a restart
    count = len(ev('DATA.books.find(b=>b.engine===2).pages[0].order'))
    ev('flush()'); w(300); pg.reload(); w(800)
    enter(pg)
    pg.click('#shell .sh-continue-book'); w(1700)
    check('after a restart the notebook reopens from Home with its notes', ev("S.screen==='book2'") and pg.locator('#page .blk').count() == count)
    check('the note keeps its look after a restart', ev("book().pages[0].blocks['%s']?.look?.under===true" % sid))
    check('each page is its own record in the store', ev('''new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const r=o.result.transaction('pages').objectStore('pages').getAllKeys();r.onsuccess=()=>{o.result.close();ok(r.result.length)}}})''') == ev('book().pages.length'))

    # ---- a damaged page is repaired, the original kept
    ev("closeBook()"); w(1400)
    ev("const bk=DATA.books.find(b=>b.engine===2);bk.pages[0]={nextId:2,order:['b1','zz'],blocks:{b1:{id:'b1',x:'far',y:128,row:[{id:'n9',type:'char',v:'5',mode:'math'},{type:'weird'}]}}};bk.last=0;render()")
    pg.click('#shell .sh-continue-book'); w(1700)
    bk = ev('book()')
    check('a damaged page opens repaired, with a message', pg.locator('#nbnote').count() == 1 and len(bk['pages'][0]['order']) == 1 and isinstance(bk['pages'][0]['blocks'][bk['pages'][0]['order'][0]]['x'], (int, float)))
    check('the damaged original is kept with the notebook', len(bk.get('quarantine', [])) == 1)

    # ---- safe copies include new-engine notebooks
    ev("closeBook()"); w(1400)
    pg.click('#shell [aria-label="Settings"]'); w(500); pg.click('#shell .sh-sets >> text=Copies'); w(400)
    with pg.expect_download() as dl: pg.click('text=Save a copy of all')
    f = tmp / 'c.json'; dl.value.save_as(f); data = json.loads(f.read_text())
    eb = [x for x in data['books'] if x.get('engine') == 2]
    check('a copy holds the new-engine notebook and its pages', len(eb) == 1 and 'order' in eb[0]['pages'][0])
    with pg.expect_file_chooser() as fc: pg.click('text=Open a saved copy')
    fc.value.set_files(str(f)); w(400)
    check('opening the copy brings it back as a new-engine notebook', ev('DATA.books.filter(b=>b.engine===2).length') == 2)
    ev("goBack()"); w(300); ev("goBack()"); w(400); ev("openBook(DATA.books.filter(b=>b.engine===2)[0].id)"); w(500)
    check('and it opens with its writing', ev("S.screen==='book2'") and pg.locator('#page .blk').count() >= 1)
    check('no page errors', not errs)
    if errs: print(errs)
    b.close()

print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
