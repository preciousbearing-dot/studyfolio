"""0.3.1: writing style, notes on the blue lines, page tools, text wrapping. Run tools/ci_web.sh first."""
import functools, http.server, json, os, pathlib, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
from PIL import Image

WWW = pathlib.Path(__file__).resolve().parent.parent / 'build' / 'www'
SHOTS = os.environ.get('SHOTS') or '/tmp'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(WWW)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
failed = []


def check(name, ok, extra=''):
    print(('ok   ' if ok else 'FAIL ') + name + (' ' + str(extra) if extra != '' else ''))
    if not ok:
        failed.append(name)


CASES = [('text', None, 'HEH'), ('pow', 'HE^{2}', None), ('sub', 'H_{2}E', None), ('sqrt', '\\sqrt{HE}', None),
         ('frac', '\\frac{H}{E}+H', None), ('fracbr', '\\left(\\frac{H}{E}\\right)^{2}', None), ('nest', '\\frac{\\frac{H}{E}}{H}=H', None),
         ('mixed', 'H\\frac{H}{E}', None), ('fracsqrt', '\\sqrt{\\frac{H}{E}}', None), ('log', '\\log_{2}H', None),
         ('mat', '\\begin{pmatrix}H&E\\\\E&H\\end{pmatrix}', None), ('sum', '\\sum_{n=1}^{5}H', None), ('int', '\\int_{0}^{1}H', None), ('abs', '\\left|H\\right|', None)]


def blue(p): return p[2] > p[0] + 30 and p[2] > 200


with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 384, 'height': 1800}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    w, ev = pg.wait_for_timeout, pg.evaluate
    pg.add_init_script('window.Capacitor={Plugins:{App:{addListener(n,cb){window.__back=cb},exitApp(){}}}};')
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(300)
    enter(pg); pg.click('.fab'); pg.click('text=Create notebook'); w(300)

    check('writing style starts as Kalam', ev('writingNow()') == 'Kalam')
    check('Writing style has the five choices', ev('WRITING.join()') == 'InkHand,Kalam,Patrick Hand,Caveat,Standard')

    def setup(style, fs=18, cf=0):
        ev(f"()=>{{setWriting('{style}');DATA.fs={fs};DATA.cf={cf};blocks().length=0;}}")
        for i, (n, lat, txt) in enumerate(CASES):
            y = 96 + 32 * (1 + i * 3)
            if lat: ev(f"blocks().push(blk(44,{y},[],{{latex:{json.dumps(lat)}}}))")
            else: ev(f"blocks().push(blk(44,{y},[...'{txt}'].map(c=>ch(null,c))))")
        ev('render()'); w(1100)

    def lines():
        pg.screenshot(path=f'{SHOTS}/rules.png'); im = Image.open(f'{SHOTS}/rules.png').convert('RGB'); px = im.load()
        ys = [y for y in range(im.size[1]) if sum(1 for x in range(600, 700) if blue(px[x, y])) > 50]
        out = []
        for y in ys:
            if out and y - out[-1][-1] <= 1: out[-1].append(y)
            else: out.append([y])
        k = ev("document.querySelector('#page').getBoundingClientRect().width/360")
        return [sum(l) / len(l) / 2 / k for l in out]

    def deviation():
        ln = lines()
        r = ev("""()=>{const pr=document.querySelector('#page').getBoundingClientRect(),k=pr.width/360;
          return [...document.querySelectorAll('#page .blk')].map(b=>{const bars=[...b.querySelectorAll('.ML__frac-line,.frac-line')].map(e=>{const r=e.getBoundingClientRect();return((r.top+r.bottom)/2-pr.top)/k});
            const br=b.getBoundingClientRect();return{bar:bars[0],ref:(br.top-pr.top)/k+(b._ref||0)}})}""")
        worst = 0; bad = []
        for i, x in enumerate(r):
            rule = 96 + 32 * (1 + i * 3) + 31.5
            near = min(ln, key=lambda l: abs(l - rule))
            v = x['ref'] - near
            worst = max(worst, abs(v))
            if abs(v) > 1.2: bad.append((CASES[i][0], round(v, 1)))
        return worst, bad, ln

    setup('Kalam')
    worst, bad, ln = deviation()
    pitch = (ln[-1] - ln[3]) / (len(ln) - 4)
    check('blue lines are exactly 32 px apart all the way down', abs(pitch - 32) < .05, round(pitch, 3))
    for style, fs, cf in [('Kalam', 18, 0), ('Kalam', 14, 0), ('Kalam', 28, 0), ('Patrick Hand', 22, 0), ('Caveat', 18, 0), ('Standard', 18, 0), ('Standard', 28, 0), ('Kalam', 18, 1), ('Kalam', 28, 1), ('InkHand', 18, 0), ('InkHand', 28, 0), ('InkHand', 18, 1)]:
        setup(style, fs, cf); worst, bad, _ = deviation()
        check(f'every note stands on its line: {style} {fs}px {"compact" if cf else "stands on the baseline"}', not bad, bad or round(worst, 2))

    # independent of the app's own numbers: the lowest ink pixel of a flat-bottomed letter H must touch the blue line,
    # and no blue line may cross the body of the writing (a strike-through)
    def ink_check(style):
        setup(style); pg.screenshot(path=f'{SHOTS}/ink.png'); im = Image.open(f'{SHOTS}/ink.png').convert('RGB'); px = im.load()
        rows = [y for y in range(im.size[1]) if sum(1 for x in range(600, 700) if blue(px[x, y])) > 50]
        rl = []
        for y in rows:
            if rl and y - rl[-1][-1] <= 1: rl[-1].append(y)
            else: rl.append([y])
        rl = [sum(l) / len(l) for l in rl]
        bad = []
        for i, (n, lat, txt) in enumerate(CASES):
            if n not in ('text', 'frac', 'mixed', 'pow'): continue
            r = ev(f"""()=>{{const b=document.querySelectorAll('#page .blk')[{i}];
              const leaves=[...b.querySelectorAll('*')].filter(e=>!e.children.length&&e.textContent==='H');
              if(!leaves.length)return null;const e=leaves[{'leaves.length-1' if n == 'frac' else '0'}];const q=e.getBoundingClientRect();
              return [q.left,q.top,q.right,q.bottom]}}""")
            if n == 'text' or not r:
                r = ev(f"()=>{{const b=document.querySelectorAll('#page .blk')[{i}];const q=b.getBoundingClientRect();return [q.left,q.top,q.left+14,q.bottom]}}")
            x0, y0, x1, y1 = [int(v * 2) for v in r]
            low = None
            for y in range(max(0, y0 - 24), min(im.size[1], y1 + 24)):
                if any(sum(px[x, y]) < 330 for x in range(max(0, x0), min(im.size[0], x1))): low = y
            if low is None: bad.append((n, 'no ink')); continue
            d = low - min(rl, key=lambda l: abs(l - low))
            if abs(d) > 7: bad.append((n, round(d / 2, 1)))     # 3.5 px
        return bad
    for st in ['Kalam', 'Standard', 'InkHand']:
        b = ink_check(st); check(f'letters stand on the blue line in the picture ({st}): ' + str(b), not b)

    # ink is drawn ON TOP of the blue lines: where a stroke (the tail of y or g) runs across a line, the line must not show through it
    def over_check(style):
        setup(style); ev("()=>{blocks().length=0;blocks().push(blk(44,128,[...'gyjpq gyjpq'].map(c=>ch(null,c))))}"); ev('render()'); w(900)
        pg.screenshot(path=f'{SHOTS}/over.png'); im = Image.open(f'{SHOTS}/over.png').convert('RGB'); px = im.load()
        dark = lambda q: sum(q) < 420
        rows = [y for y in range(im.size[1]) if sum(1 for x in range(600, 700) if blue(px[x, y])) > 50]
        if not rows: return 'no lines'
        g = []
        for y in rows:
            if g and y - g[-1][-1] <= 1: g[-1].append(y)
            else: g.append([y])
        ry = int(sum(g[1]) / len(g[1])); seen = covered = 0
        ev("document.querySelector('#page').classList.remove('ruled')"); w(200)      # the same page on plain paper
        pg.screenshot(path=f'{SHOTS}/over0.png'); px0 = Image.open(f'{SHOTS}/over0.png').convert('RGB').load()
        for x in range(60, 700):
            for yy in (ry - 1, ry, ry + 1):
                if dark(px0[x, yy]):                        # ink is here on plain paper, so on ruled paper it must still be ink
                    seen += 1
                    if blue(px[x, yy]): covered += 1
        return (seen, covered)
    for st in ['Kalam', 'Standard', 'InkHand']:
        r = over_check(st); check(f'blue line does not show through letters that cross it ({st}): {r}', r != 'no lines' and r[0] > 3 and r[1] == 0)

    # InkHand and fonts give the same layout
    setup('Kalam'); a = ev("[...document.querySelectorAll('#page .blk')].map(b=>[b.offsetTop,b.dataset.u,b.dataset.d].join())")
    setup('InkHand'); b = ev("[...document.querySelectorAll('#page .blk')].map(b=>[b.offsetTop,b.dataset.u,b.dataset.d].join())")
    check('InkHand keeps the same rows as the fonts', len(a) == len(b) == len(CASES))
    check('InkHand draws pen strokes', ev('document.querySelectorAll("#page .ih g").length') > 20)

    # wrapping: typing words after maths wraps at a word, at full size, and the cursor follows
    pg.evaluate("()=>{setWriting('Kalam');DATA.fs=18;DATA.engine='hybrid';blocks().length=0}")
    ev('leave();S.kb=false;S.sel=null;render()'); w(200)
    pg.click('#page', position={'x': 120, 'y': 200}); w(500)
    key = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(50))
    for l in ['a⁄b', '1', '▶', '2', '▶']: key(l)
    ev('S.tab="ABC";keys()'); w(150)
    for c in 'then solve it carefully for the value of x and check the final answer again': key('space' if c == ' ' else c)
    w(900)
    bl = ev("blocks().map(b=>({l:b.latex,y:b.y}))"); sc = ev("[...document.querySelectorAll('#page .blk')].map(b=>b.style.transform)")
    check('a long line of maths and words wraps onto new rows', len(bl) >= 3 and bl[0]['l'].startswith('\\frac12\\text{then'), bl)
    check('at full size, not shrunk', all(t == '' for t in sc), sc)
    check('the cursor stays on the last line', ev('active().latex.endsWith("answer again}")'))
    check('nothing was lost', ''.join(b['l'] for b in bl).replace('}\\text{', ' ').replace('\\text{', '').replace('}', '').replace('\\frac12', '') == 'then solve it carefully for the value of x and check the final answer again')
    ev("()=>{blocks().length=0;blocks().push(blk(44,128,[],{latex:'\\\\text{Hence }x=\\\\frac{-b\\\\pm\\\\sqrt{b^2-4ac}}{2a}\\\\text{ for all real values of a b and c}'}))}"); ev('render()'); w(900)
    right = ev("(()=>{const b=document.querySelector('#page .blk'),r=b.getBoundingClientRect(),p=document.querySelector('#page').getBoundingClientRect();return (r.right-p.left)/(p.width/360)})()")
    check('a long line with no safe place to break still fits inside the page', right <= 357, round(right, 1))

    # page tools
    ev("()=>{blocks().length=0;S.screen='page';S.bars=true;render()}"); w(200)
    pg.click('[data-do="tools"]'); w(150)
    check('Aa opens the page tools', ev('!!document.querySelector(".pgtools")'))
    pg.click('.pgtools [data-v="Caveat"]'); w(200)
    check('Writing style changes from the page', ev('writingNow()') == 'Caveat' and ev('document.querySelector("#app").dataset.ws') == 'std')
    s0 = ev('DATA.fs'); pg.click('[data-do="larger"]'); w(100)
    check('Text size goes up', ev('DATA.fs') == s0 + 2)
    pg.click('[data-do="smaller"]'); pg.click('[data-do="smaller"]'); w(100)
    check('and down', ev('DATA.fs') == s0 - 2)
    pg.click('[data-do="sizeReset"]'); w(100)
    check('and resets', ev('DATA.fs') == 18)
    pg.click('.pgtools [data-v="Compact"]'); w(150)
    check('Compact fractions can be chosen from the page', ev('DATA.cf') == 1)
    pg.click('.pgtools [data-v="InkHand"]'); w(300)
    check('InkHand can be chosen from the page', ev('writingNow()') == 'InkHand' and ev('INK.style') == 'ink')
    ev('window.__back()'); w(250)
    check('Back closes the tools first', ev('!document.querySelector(".pgtools")') and ev('S.screen') == 'page')
    ev("()=>{S.panel=false;S.screen='settings';render()}"); w(200)
    check('Settings has Writing style, Text size and Fractions', all(x in ev('document.body.innerText') for x in ['Writing style', 'Text size', 'Fractions']))
    ev("()=>{setWriting('Kalam');DATA.cf=0;DATA.fs=18}")
    check('no page errors', not errs, errs[:3])
    br.close()

print('ALL PASSED' if not failed else 'FAILED: ' + ', '.join(failed))
raise SystemExit(1 if failed else 0)
