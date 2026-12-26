"""The guided tour of a notebook (D-28): it comes by itself once, in a new student's first notebook, and again from Settings. Every step lights
something that is really there, its card never covers it and stays on the screen, Back goes one step back, and his page is left as it was.
Run after tools/build_www.sh: python3 tests/test_guide.py [first again sizes]"""
import json, os, sys
from playwright.sync_api import sync_playwright
from sfenter import enter
from test_lesson import Le
from test_shapes import check, fails, srv, until

PIC = os.environ.get('PIC'); OPENED = "!!document.querySelector('#guide')"
SEE = """(()=>{const r=e=>{const q=e.getBoundingClientRect();return [q.left,q.top,q.right,q.bottom]},L=r(document.querySelector('.gd-light')),C=r(document.querySelector('.gd-card'));
  const over=Math.max(0,Math.min(L[2],C[2])-Math.max(L[0],C[0]))*Math.max(0,Math.min(L[3],C[3])-Math.max(L[1],C[1]));
  const T=GUIDE.what(GUIDE.list[GUIDE.at]).map(r),big=(L[2]-L[0])*(L[3]-L[1])>innerWidth*innerHeight*.3;
  return {t:document.querySelector('.gd-card h2').textContent,over:big?0:Math.round(over),on:C[0]>=0&&C[1]>=0&&C[2]<=innerWidth&&C[3]<=innerHeight,
    lit:T.length>0&&T.every(q=>(Math.max(q[0],0)>=L[0]-4&&Math.max(q[1],0)>=L[1]-4&&Math.min(q[2],innerWidth)<=L[2]+4&&Math.min(q[3],innerHeight)<=L[3]+4)),small:[...document.querySelectorAll('.gd-foot button')].filter(b=>!b.hidden&&b.offsetHeight<44).length}})()"""

def walk(A, name):
    ev = A.ev; seen = []; bad = []
    while ev(OPENED):
        A.w(420); s = ev(SEE); seen.append(s['t'])
        if s['over'] or not s['on'] or not s['lit'] or s['small']: bad.append(s)
        if PIC: A.pg.screenshot(path=f'{PIC}/gd-{name}-{len(seen)}.png')
        if len(seen) > 14: break
        A.pg.click('.gd-next'); A.w(60)
    check(f'{name}: every step lights what it speaks of, and its card covers nothing', not bad, bad); return seen

def first(p):
    b = p.chromium.launch(); pg = b.new_context(viewport={'width': 390, 'height': 780}, has_touch=True).new_page(); pg.set_default_timeout(8000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    class A: ev = staticmethod(pg.evaluate); w = staticmethod(pg.wait_for_timeout)
    A.pg = pg; pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); enter(pg, guide=True); A.w(500); check('a new student is owed the tour', A.ev('DATA.guide') == 1)
    A.ev("SHELL.open('newbook')"); A.w(500); pg.click('#shell .sh-nb-go .sh-cta'); until(pg, OPENED); seen = walk(A, 'first')
    check('ten steps, from the page to Amani', len(seen) == 10 and seen[0] == 'Write anywhere' and seen[-1] == 'Amani is here', seen); check('seen once, it does not come again', A.ev('DATA.guide') == 2); check('the page is empty and the keys closed, as before', A.ev("[S.kb,NB2.calc.doc().order.length]") == [False, 0], A.ev("[S.kb,NB2.calc.doc().order.length]"))
    A.ev('closeBook()'); A.w(900); A.ev('openBook(DATA.books[0].id)'); A.w(900); check('the next notebook opens without it', not A.ev(OPENED)); check('no errors', not errs, errs); b.close()

def again(p):
    A = Le(p); ev = A.ev; pg = A.pg; check('one who has notebooks is not shown it unasked', not ev(OPENED) and ev('DATA.guide') != 1); doc = ev("JSON.stringify(NB2.calc.doc())"); ev('closeBook()'); A.w(900)
    pg.click('#shell [aria-label="Settings"]'); A.w(400); pg.click('#shell .sh-sets button:has(b:text-is("The app"))'); A.w(400); pg.click('#shell >> text=Show me round a notebook'); until(pg, OPENED); A.w(400)
    pg.click('.gd-next'); A.w(300); check('the keys are open for it', ev('S.kb')); ev('goBack()'); A.w(300); check('Back goes one step back', ev('GUIDE.at') == 0 and not ev('S.kb')); ev('goBack()'); A.w(300); check('and from the first step it ends', not ev(OPENED) and ev("S.screen") == 'book2')
    check('nothing on his page changed', ev("JSON.stringify(NB2.calc.doc())") == doc); ev('goBack()'); A.w(1200); check('then Back closes the notebook, to where he was in Settings', ev("S.screen") == 'home' and pg.locator('#shell >> text=Show me round a notebook').count() == 1)
    pg.click('#shell >> text=Show me round a notebook'); until(pg, OPENED); A.w(300); pg.click('.gd-skip'); A.w(200); check('Skip ends it', not ev(OPENED) and ev('DATA.guide') == 2); A.done('again')

def sizes(p):
    for n, w, h, js in [('small', 320, 568, ''), ('dark', 360, 740, "DATA.mode='dark'"), ('old', 390, 780, "DATA.look={nb:'old'}"), ('side', 740, 360, '')]:
        A = Le(p, w=w, h=h); A.ev(js + ';render();SHELL.applyTheme()'); A.w(200); A.ev('guideMe()'); until(A.pg, OPENED); seen = walk(A, n); check(f'{n}: all ten steps', len(seen) == 10, seen); A.done(n)

if __name__ == '__main__':
    P = dict(first=first, again=again, sizes=sizes)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
