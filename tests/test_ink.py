#!/usr/bin/env python3
"""InkHand's three ways of drawing (spec INK-08): strokes (SVG, as before 0.9.4), picture (canvases drawn by the processor) and
font (the strokes made into a font). The same page is photographed in each and compared; then the choice in Aa and Settings,
live writing, colours, a dark page, zoom, the page curl, long pages and Undo. The dark blocks he recorded come from his phone's
graphics chip and cannot be made here; what is checked is that the new ways leave no SVG strokes for it to draw.
Usage: tools/build_www.sh <node_modules>, then python3 tests/test_ink.py"""
import functools, http.server, io, json, os, subprocess, sys, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageFilter
from sfenter import enter, until

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f' ({info})' if info != '' else ''))
    if not ok: fails.append(name)

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.join(ROOT, 'build/www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
SHOTS = os.environ.get('INK_SHOTS')
WAYS = ['strokes', 'picture', 'font']

# every character InkHand knows is in both faces of the font, five variants each
from_js = "const fs=require('fs');console.log(JSON.stringify(new Function(fs.readFileSync('src/js/inkdata.js','utf8')+';return Object.keys(STROKES)')()))"
KEYS = json.loads(subprocess.run(['node', '-e', from_js], cwd=ROOT, check=True, capture_output=True, text=True).stdout)

def row(text, ink=None, n=[100]):
    out = []
    for ch in text:
        n[0] += 1; d = {'id': f'n{n[0]}', 'type': 'char', 'v': ch, 'mode': 'text' if ch.isalpha() or ch == ' ' else 'math'}
        if ink: d['ink'] = ink
        out.append(d)
    return out
def page():
    f = {'id': 'f1', 'type': 'frac', 'num': row('9'), 'den': row('656')}
    p = {'id': 'p1', 'type': 'sup', 'sup': row('2')}
    B = {'b1': {'x': 80, 'y': 160, 'row': row('5689425')}, 'b2': {'x': 100, 'y': 256, 'row': row('fix every bugs')},
         'b3': {'x': 330, 'y': 160, 'row': row('826÷89='), 'look': {'ink': 'red'}}, 'b4': {'x': 80, 'y': 352, 'row': row('(x+y') + row('−3)', 'green')},
         'b5': {'x': 330, 'y': 256, 'row': row('Quick 0.5')}, 'b6': {'x': 330, 'y': 352, 'row': row('∠ABC≤π')}}
    return {'nextId': 900, 'order': list(B), 'blocks': {k: {'id': k, **v} for k, v in B.items()}}

with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 360, 'height': 780}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    ev, w = pg.evaluate, pg.wait_for_timeout
    pg.goto(URL); enter(pg)
    k = lambda ch: ev("c=>document.querySelector(`#kb [data-k=\"${c}\"]`).click()", ch)
    def shot(name=''):
        im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
        if SHOTS and name: im.save(os.path.join(SHOTS, name + '.png'))
        return im
    def way(v): ev(f"DATA.ink={{...DATA.ink,on:1,way:'{v}'}};S.kb=false;render()"); (until(pg, "!!document.querySelector('#page .ihf')") if v == 'font' else None); w(350)
    def lay(): return ev("['svg.ih','canvas.ih','.ihf','.ihlive'].map(q=>document.querySelectorAll('#page '+q).length)")
    # how far two pictures of the page differ: the share of ink dots with no ink within one dot of them in the other
    def dark(im): return im.convert('L').point(lambda v: 255 if v < 150 else 0)
    def apart(a, z, whole=False):
        if not whole and a.size == (720, 1560): a, z = (q.crop((80, 170, 720, 480)) for q in (a, z))      # the notes, not the bar or the page pill
        a, z = dark(a), dark(z); n = sum(1 for v in a.getdata() if v) or 1
        miss = ImageChops.subtract(a, z.filter(ImageFilter.MaxFilter(3))); return sum(1 for v in miss.getdata() if v) / n
    def ink(im, box, f): return sum(1 for q in im.crop(box).getdata() if f(*q))

    # a notebook with the page above
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Ink'); pg.click('#shell >> text=Place on the'); until(pg, "S.screen==='book2'&&!document.querySelector('#shell .sh-fly')")
    d = ev('d=>{const r=NB2.cleanDoc(d);NB2.leave();book().pages[0]=r.doc;return [r.changed,r.doc.order.length]}', page())
    check('the test page is read whole', d[1] == 6, d)
    ev("S.hand=\"'Kalam'\";DATA.hand=S.hand;render()"); w(500); ev('window.PILL_ON=false;document.querySelector(".pgpill")?.remove()')
    kalam = shot('kalam'); boxes = lambda: ev("[...document.querySelectorAll('#page .blk')].map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)})"); at0 = boxes()

    # ---- the choice
    ev("S.panel=true;render()"); w(200)
    check('Aa shows no drawing choice while a font is chosen', pg.locator('.pgtools [data-set="inkway"]').count() == 0)
    pg.click('.pgtools [data-set="writing"][data-v="InkHand"]'); w(300)
    names = pg.locator('.pgtools [data-set="inkway"]').all_inner_texts()
    check('with InkHand chosen, Aa offers three ways of drawing', names == ['1 · Original', '2 · Picture', '3 · Font'], names)
    check('Picture is the one chosen until he picks another', pg.locator('.pgtools [data-set="inkway"][aria-pressed="true"]').get_attribute('data-v') == 'picture' and lay()[:3] == [0, 6, 0], lay())
    for v, want in (('font', [0, 0, 6]), ('strokes', [6, 0, 0]), ('picture', [0, 6, 0])):
        pg.click(f'.pgtools [data-set="inkway"][data-v="{v}"]'); w(700)
        check(f'choosing {v} in Aa draws the page that way at once, and nothing of the others is left', lay()[:3] == want and ev('DATA.ink.way') == v and pg.locator('.pgtools [data-set="inkway"][aria-pressed="true"]').get_attribute('data-v') == v, lay())
    ev("S.panel=false;render()"); w(200)

    # ---- the same writing in each way
    pic = {}
    for v in WAYS:
        way(v); pg.evaluate('document.querySelector(".pgpill")?.remove()'); pic[v] = shot('way_' + v)
        check(f'{v}: no note moves or changes size', boxes() == at0)
    check('InkHand is not the printed font (the comparison can tell writings apart)', apart(pic['strokes'], kalam) > .05, round(apart(pic['strokes'], kalam), 3))
    for v in ('picture', 'font'):
        x, y = apart(pic['strokes'], pic[v]), apart(pic[v], pic['strokes'])
        check(f'{v} looks like the original: ink dots out of place by more than one', x < .01 and y < .01, f'{x:.4f} {y:.4f}')
        # and as sharp: how strongly neighbouring dots differ along the writing
        edge = lambda im: sum(abs(p1 - p2) for p1, p2 in zip(*(list(im.convert('L').crop(q).getdata()) for q in ((80, 170, 700, 470), (81, 170, 701, 470)))))
        check(f'{v} is as sharp as the original', edge(pic[v]) > edge(pic['strokes']) * .95, round(edge(pic[v]) / edge(pic['strokes']), 3))
    miss = ev("""()=>{const cv=document.createElement('canvas');cv.width=cv.height=80;const g=cv.getContext('2d',{willReadFrequently:true}),bad=[],n=Object.keys(STROKES).length;
      const pix=(c,wt)=>{g.clearRect(0,0,80,80);g.font=wt+" 40px 'StudyFolio InkHand', monospace";g.fillText(c,20,50);return g.getImageData(0,0,80,80).data.join()};
      for(const wt of [400,700]){const none=pix('\\uf8f0',wt);for(let i=0;i<n*5;i++)if(pix(String.fromCharCode(0xe000+i),wt)===none)bad.push(i)}return [n,bad.length]}""")
    check('every character InkHand knows is in the font, in all its variants and both faces', miss == [len(KEYS), 0], miss)

    # ---- colours, light and dark page
    red = lambda r, g, z: r > 130 and g < 110 and z < 110
    green = lambda r, g, z: g > r + 25 and g > z + 5 and r < 110
    def area(i): r = ev(f"(()=>{{const r=document.querySelectorAll('#page .blk')[{i}].getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}})()"); return [int(v * 2) for v in r]
    # the blue note's ink as a whole: how much red, green and blue it takes out of the paper. Some machines (CI's) smooth the edges of any
    # font text with coloured dots, red on one side and blue on the other (Kalam too): over the whole note they cancel, a wrong ink does not
    def tint(im):
        px = list(im.crop(area(0)).getdata()); t = [sum(252 - q[k] for q in px) for k in range(3)]; return [t[0] / t[2], t[1] / t[2]]
    true = tint(pic['strokes'])
    for v in WAYS:
        t = tint(pic[v]); off = max(abs(p1 / p2 - 1) for p1, p2 in zip(t, true)); odd = ink(pic[v], area(0), red)
        ok = ink(pic[v], area(2), red) > 80 and ink(pic[v], area(3), green) > 40 and off < .06 and (v == 'font' or odd == 0)
        check(f'{v}: the red note is red, the green part of a blue note green, a blue note blue', ok, (ink(pic[v], area(2), red), ink(pic[v], area(3), green), f'colour off by {off:.3f}', f'red dots {odd}, in Kalam {ink(kalam, area(0), red)}'))
    def smoothed(im):       # the same picture with such coloured edges, and with the first quarter of the note in red ink: the check must tell them apart
        r, g, z = im.split(); at = lambda c, d: Image.blend(c, ImageChops.offset(c, d, 0), .5); return Image.merge('RGB', (at(r, -1), g, at(z, 1)))
    def wrong(im):
        q = area(0); im = im.copy(); part = (q[0], q[1], q[0] + (q[2] - q[0]) // 4, q[3]); r, g, z = im.crop(part).split(); im.paste(Image.merge('RGB', (Image.new('L', r.size, 250), g, g)), part); return im
    gap = lambda im: max(abs(p1 / p2 - 1) for p1, p2 in zip(tint(im), true))
    check('the colour check lets coloured edges pass and catches a wrong ink', gap(smoothed(pic['strokes'])) < .06 < gap(wrong(pic['strokes'])), (round(gap(smoothed(pic['strokes'])), 3), round(gap(wrong(pic['strokes'])), 3)))
    light = lambda r, g, z: r > 170 and g > 170 and z > 170
    for v in WAYS:
        way(v); ev("DATA.pagelook='dark';SHELL.applyTheme();render()"); w(400); im = shot('dark_' + v); n = ink(im, area(0), light)
        ev("DATA.pagelook='light';SHELL.applyTheme();render()"); w(400); m = ink(shot(), area(0), lambda r, g, z: r < 90 and g < 100 and z < 165)
        check(f'{v}: a dark page is written in light ink, and dark again on a light page', n > 80 and m > 80, (n, m))

    # ---- zoom: sharp again a moment after
    ev("document.querySelector('#stage').scrollTop=0"); base = {}
    for v in WAYS:
        way(v); ev('setZoom(3);$("#stage").scrollLeft=200;$("#stage").scrollTop=350'); w(500); base[v] = shot('zoom_' + v)
        if v == 'picture':
            r = ev("[...document.querySelectorAll('#page canvas.ih')].filter(c=>c.width).map(c=>c.width/c.getBoundingClientRect().width)")
            check('at 300% the pictures are drawn again, one dot to a screen dot', r and all(abs(x - 2) < .02 for x in r), [round(x, 3) for x in r])
        ev('setZoom(1)'); w(300)
    for v in ('picture', 'font'): check(f'{v}: at 300% it still looks like the original', apart(base['strokes'], base[v], True) < .03 and apart(base[v], base['strokes'], True) < .03, round(apart(base['strokes'], base[v], True), 4))
    ev("document.querySelector('#stage').scrollTop=0"); w(200)

    # ---- live writing, in each way
    for v in WAYS:
        way(v); n = ev('NB2.state.ed.ed.doc.order.length')
        ev("DATA.ink={...DATA.ink,hand:1,speed:'normal',rate:.5}")      # slow, so the middle can be photographed
        pg.click('#page', position={'x': 60, 'y': 600}); w(900); k('8'); w(150)
        hs = ev("(()=>{const h=document.querySelector('#inkhand');return h?[h.style.opacity,h.style.visibility]:null})()")
        r = ev("(()=>{const b=[...document.querySelectorAll('#page .blk')].pop().getBoundingClientRect();return [b.left-2,b.top-2,b.right+2,b.bottom+2].map(x=>Math.round(x*2))})()")
        ev("document.querySelector('#inkhand img').style.opacity=0"); half = ink(shot(), r, lambda a, g, z: a < 110 and g < 110 and z < 175); w(1700)
        ev("document.querySelector('#inkhand img').style.opacity=''"); full = ink(shot('live_' + v), r, lambda a, g, z: a < 110 and g < 110 and z < 175)
        hid = ev("document.querySelector('#inkhand').style.visibility")
        check(f'{v}: the hand writes the 8 stroke by stroke, then leaves it whole', hs == ['1', 'visible'] and 0 < half < full * .95 and full > 40 and hid == 'hidden' and lay()[3] == 0, (hs, half, full, hid, lay()))
        if v != 'strokes': check(f'{v}: no SVG strokes on the page while or after writing', lay()[0] == 0)
        ev("DATA.ink={...DATA.ink,rate:1}")
        for ch in '1234567890': k(ch)
        w(250); shown = ink(shot('fast_' + v), [r[0], r[1], r[2] + 330, r[3]], lambda a, g, z: a < 110 and g < 110 and z < 175)
        check(f'{v}: ten fast keys are all there a quarter of a second later (INK-03)', shown > full * 6 and ev("NB2.texts().pop()") == '81234567890', (shown, full))
        w(1500)
        if v != 'strokes':
            live = shot(); ev("NB2.inkhand.clear(document.querySelector('#page'));NB2.relayout()"); w(400)
            check(f'{v}: what the hand wrote is what is drawn from new', apart(live.crop(r), shot().crop(r)) < .03)
        for _ in range(12):
            if ev('NB2.state.ed.ed.doc.order.length') > n: ev('NB2.undo()'); w(30)
        check(f'{v}: Undo takes the writing and its ink away', len(boxes()) == 6 and sum(lay()[:3]) == 6, lay())
        ev("DATA.ink={...DATA.ink,speed:'off'}"); pg.click('#page', position={'x': 60, 'y': 600}); w(900); k('7'); w(60)
        check(f'{v}: with the speed Off a character is simply there', lay()[3] == 0 and ink(shot(), r, lambda a, g, z: a < 110 and g < 110 and z < 175) > 15)
        ev("NB2.undo();DATA.ink={...DATA.ink,speed:'normal'};S.kb=false;render()"); w(200)

    # ---- the page curl shows copies of the page: the ink is on them too
    for v in WAYS:
        way(v); ev("DATA.flip='curl';NB2.turn(1)"); w(60)
        n = ev("""()=>{const t=document.querySelector('#flip .cl-top');if(!t)return null;const c=[...t.querySelectorAll('canvas.ih')];
          return [t.querySelectorAll('svg.ih g, .ihf i').length,c.length,c.filter(x=>x.width&&x.getContext('2d').getImageData(0,0,x.width,x.height).data.some(q=>q)).length,document.querySelectorAll('#flip .cl-flap canvas.ih').length]}""")
        check(f'{v}: the turning page carries its ink', bool(n) and (n[1] == 6 and n[2] == 6 and n[3] == 6 if v == 'picture' else n[0] > 30), n)
        w(1200); ev("NB2.turn(-1)"); w(1300); ev('document.querySelector(".pgpill")?.remove();document.querySelector("#stage").scrollTop=0'); w(200)
        check(f'{v}: and the page looks the same when he comes back', ev('S.pg') == 0 and apart(pic[v], shot()) < .03)

    # ---- a long page: only pictures near the view are kept; scrolling meets no missing one
    ev("""()=>{const o={nextId:9000,order:[],blocks:{}};for(let i=0;i<240;i++){const id='q'+i;o.order.push(id);o.blocks[id]={id,x:80+(i%4)*120,y:128+32*Math.floor(i/4)*2,row:[...'5689'].map((v,j)=>({id:'z'+i+'_'+j,type:'char',v,mode:'math'}))}}
      NB2.leave();book().pages[0]=NB2.cleanDoc(o).doc;render()}""")
    way('picture'); w(300)
    kept = lambda: ev("[...document.querySelectorAll('#page canvas.ih')].map(c=>c.width*c.height)")
    a = kept(); ev("document.querySelector('#stage').scrollTop=1500"); w(500); z = kept()
    seen = ev("""()=>{const v=document.querySelector('#stage').getBoundingClientRect();return [...document.querySelectorAll('#page .blk')].filter(b=>{const r=b.getBoundingClientRect();return r.bottom>v.top&&r.top<v.bottom}).map(b=>b.querySelector('canvas.ih').width>0)}""")
    check('240 notes: far ones hold no picture, all in view do', len(a) == 240 and 0 < sum(1 for x in a if x) < 240 and a[0] and not z[0] and seen and all(seen), (sum(1 for x in a if x), sum(1 for x in z if x), len(seen)))
    ev('setZoom(5)'); w(500); m = sum(kept()) * 4 / 1e6
    check('at 500% the pictures together stay under 40 MB', 0 < m < 40, f'{m:.1f} MB')
    ev('setZoom(1)'); w(300)

    # ---- Settings has the same choice, and it is remembered
    ev("DATA.ink={...DATA.ink,way:'font'};save()"); w(500); pg.reload(); enter(pg)
    check('the choice comes back after a restart', ev('NB2.inkhand.prefs().way') == 'font')
    ev("DATA.ink={...DATA.ink,way:'<b>'}"); check('a name that is not one of the three is read as Picture', ev('NB2.inkhand.prefs().way') == 'picture')
    ev("DATA.ink={...DATA.ink,way:'font'}")
    pg.click('#shell [aria-label*="Settings"]'); w(600); pg.click('#shell .sh-sets >> text=Handwriting'); w(400)
    g = pg.locator('#shell [aria-label="InkHand drawing"]')
    check('Settings shows the three ways under InkHand', g.count() == 1 and g.locator('[role="radio"]').all_inner_texts() == ['1 · Original', '2 · Picture', '3 · Font'] if g.count() else False)
    if g.count(): g.locator('text=Original').click(); w(200); check('a choice in Settings is the choice in Aa', ev('DATA.ink.way') == 'strokes' and ev('inkwayNow()') == 'strokes')
    check('no errors', not errs, errs[:3]); b.close()

print(f'\n{len(fails)} failed' if fails else '\nall ok'); sys.exit(1 if fails else 0)
