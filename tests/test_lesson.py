"""School's lessons (0.24.0): the way in, reading a part, its maths, a worked example line by line, a quick check, practice in the notebook and
its score, every part on a small phone, dark and on its side.
Run after tools/build_www.sh: python3 tests/test_lesson.py [read do all look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_exercise import Ex
from test_shapes import check, fails, until, OPEN

PIC = os.environ.get('PIC')
class Le(Ex):
    def pic(self, n, full=False):
        if PIC: self.pg.screenshot(path=f'{PIC}/{n}.png')
    def school(self, home=True):
        if home: self.ev("STUDY.setHome(DATA.books[0],'Mathematics')")
        self.ev('goBack()'); self.w(300); self.ev("S.screen==='book2'&&goBack()"); self.w(1700)
        self.ev("SHELL.open('topic')") if False else self.pg.click('#shell .sh-tab >> text=School'); self.w(500); self.pg.click('#shell .sh-mathtile'); self.w(500)
        self.pg.click('#shell .sh-topicgo >> text=Quadratic equations'); self.w(700)
    def tap(self, t, w=500): self.pg.locator(f'#shell >> text={t}').last.click(); self.w(w)
    def back(self): self.ev('goBack()'); self.w(400)
    def drawn(self):
        """every line of maths: drawn, inside its box and the screen"""
        return self.ev("""()=>[...document.querySelectorAll('.sh-line')].map(l=>{const h=l.firstChild,r=h.getBoundingClientRect(),c=[...h.querySelectorAll('.c,.op,.bar,svg')].map(e=>e.getBoundingClientRect()).filter(q=>q.width);return [l.innerText.trim(),c.length>0&&r.height>12&&c.every(q=>q.left>=r.left-3&&q.right<=r.right+4&&q.top>=r.top-6&&q.bottom<=r.bottom+6)&&r.right<=innerWidth]}).filter(x=>!x[1])""")
    def fits(self): return self.ev("(()=>{const s=[...document.querySelectorAll('.sh-scroll')].pop();return [s.scrollWidth<=s.clientWidth+1,[...s.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().height<43.5).map(b=>b.innerText)]})()")

def read(p):
    A = Le(p); ev = A.ev; pg = A.pg; A.school(); check('the topic has a lesson', '15 short parts' in pg.inner_text('.sh-lescard')); A.pic('l0'); pg.tap('.sh-lescard'); A.w(500); check('its fifteen parts', pg.locator('.sh-part').count() == 15); check('the first is next', 'What a quadratic' in pg.inner_text('.sh-part.next')); A.pic('l1')
    pg.locator('.sh-part').nth(2).click(); A.w(700); check('a part opens', pg.inner_text('#sh-part-title') == 'Solving by factors'); check('its maths is drawn', A.drawn() == [], A.drawn()); A.pic('l2'); check('not read yet', not ev('(DATA.les.quad||{}).factor'))
    check('Next line can be read on its button', ev("(()=>{const L=c=>{const [r,g,b]=c.match(/[\\d.]+/g).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b},s=getComputedStyle(document.querySelector('.sh-go')),a=L(s.color),b=L(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})()") > 4.5); ex = pg.locator('.sh-ex').first; n = ex.locator('li').count(); ex.locator('text=Next line').click(); A.w(200); check('one more line at a touch', ex.locator('li').count() == n + 1 == 2); ex.locator('text=Show all').click(); A.w(300); check('or all of them', ex.locator('li').count() == 5 and ex.locator('button').count() == 0); check('all drawn', A.drawn() == [], A.drawn()); ex.scroll_into_view_if_needed(); A.pic('l3')
    q = pg.locator('.sh-askq'); q.locator('button').nth(1).click(); A.w(200); check('a wrong choice says why', 'Not this one' in q.inner_text() and 'sum is −1' in q.inner_text(), q.inner_text()); A.pic('l4'); q.locator('button').nth(2).click(); A.w(200); check('the right one is told', 'Right.' in q.inner_text())
    pg.locator('.sh-lesend').scroll_into_view_if_needed(); A.w(400); check('coming to the end counts as read', ev('DATA.les.quad.factor') > 0); A.pic('l5'); pg.tap('.sh-nextpart'); A.w(600); check('on to the next part, from its top', pg.inner_text('#sh-part-title') == 'Two quick kinds' and ev("[...document.querySelectorAll('.sh-scroll')].pop().scrollTop") == 0); A.back(); check('Back goes to the parts', pg.locator('.sh-part').count() == 15 and pg.locator('.sh-part.done').count() == 1); A.back(); check('and to the topic', '1 of 15' in pg.inner_text('.sh-lescard')); A.w(600); pg.reload(); A.w(1500); check('it is remembered', ev('DATA.les.quad.factor') > 0 and ev('DATA.v') == 17); A.done('read')

def do(p):
    A = Le(p); ev = A.ev; pg = A.pg; A.school(home=False); pg.tap('.sh-lescard'); A.w(500); pg.locator('.sh-part').nth(2).click(); A.w(600); pg.locator('.sh-lesend .sh-cta').click(); A.w(600); check('no notebook yet: it asks which', 'Your Mathematics notebook' in pg.inner_text('#shell')); A.pic('l6'); pg.locator('.sh-sheet .sh-cta, .sh-bsheet .sh-cta').last.click(); until(pg, OPEN); A.w(900)
    b = "DATA.books.find(b=>b.home)"; s = f"{b}.sets.s1"; check('six questions are in it', ev(f'{s}.qs.length') == 6 and ev(f'{s}.key') == 'quad-factor' and ev(f'{s}.topic') == 'Quadratic equations'); check('the list is on the page', ev("!!document.querySelector('#exbar')") and 'Solve the equation' in ev("[...document.querySelectorAll('#page .blk')].map(e=>e.textContent).join(' ')").replace('\u00a0', ' ') or 'Solve' in pg.inner_text('#page')); check('and stands at the margin', ev(f'{b}.pages[0].order.every(i=>{b}.pages[0].blocks[i].x<70)')); A.pic('l7')
    ev('closeBook()'); A.w(700); check('closing comes back to the part', pg.locator('#sh-part-title').count() == 1 and pg.inner_text('#sh-part-title') == 'Solving by factors'); pg.locator('.sh-lesend .sh-cta').click(); until(pg, OPEN); A.w(500); check('what is not handed in yet is opened again', ev(f'Object.keys({b}.sets).length') == 1); ev('closeBook()'); A.w(600)
    ev(f"(()=>{{const s={s};s.sub=Date.now();s.qs.forEach((q,i)=>{{q.st=2;q.mk=q.first=i<5?'r':'w'}});SHELL.refresh&&SHELL.refresh()}})()"); A.back(); A.w(300); check('the score stands at its part', pg.locator('.sh-part em').inner_text() == '5/6'); pg.locator('.sh-part').nth(2).click(); A.w(500); check('and in the part', '5 of 6' in pg.inner_text('.sh-best')); pg.locator('.sh-lesend .sh-cta').click(); until(pg, OPEN); A.w(500); check('then new ones, after the old', ev(f'Object.keys({b}.sets).length') == 2 and ev(f'{b}.sets.s2.qs.map(q=>q.t).join()') != ev(f'{s}.qs.map(q=>q.t).join()')); ev("STUDY.act('contents')"); A.w(300); check('Contents says what each was for', pg.inner_text('.cnts').count('Exercise: solving by factors') == 2, pg.inner_text('.cnts')); A.pic('l8'); A.done('do')

def every(p):
    A = Le(p, w=320, h=640); pg = A.pg; A.school(); pg.tap('.sh-lescard'); A.w(500); bad = []; words = []
    for i in range(15):
        pg.locator('.sh-part').nth(i).click(); A.w(350)
        while pg.locator('.sh-exbtns >> text=Show all').count(): pg.locator('.sh-exbtns >> text=Show all').first.click()
        A.w(250); d = A.drawn(); f = A.fits(); words.append(pg.inner_text('.sh-read'))
        if d or not f[0] or f[1]: bad.append([i, d[:3], f])
        if PIC: A.ev("[...document.querySelectorAll('.sh-scroll')].pop().style.overflow='visible'"); h = A.ev("document.querySelector('.sh-read').getBoundingClientRect().height+90"); pg.set_viewport_size({'width': 320, 'height': int(h)}); A.w(350); A.pic(f'p{i}'); pg.set_viewport_size({'width': 320, 'height': 640}); A.w(200)
        A.back()
    check('every part fits a small phone, all its maths drawn', bad == [], bad); t = ' '.join(words); check('no marks of the typing are left', not any(x in t for x in ['$', '**', '^', 'undefined', 'sqrt']), [t[max(0, t.find(x) - 30):t.find(x) + 30] for x in ['$', '**', '^'] if x in t]); A.done('all')

def look(p):
    A = Le(p); pg = A.pg; A.ev("DATA.mode='dark';SHELL.applyTheme&&SHELL.applyTheme()"); A.school(); pg.tap('.sh-lescard'); A.w(500); A.pic('d1'); pg.locator('.sh-part').nth(10).click(); A.w(700); pg.locator('.sh-graph').first.scroll_into_view_if_needed(); A.w(300); A.pic('d2'); A.ev("[...document.querySelectorAll('.sh-scroll')].pop().scrollTop=0"); pg.set_viewport_size({'width': 740, 'height': 360}); A.w(600); check('on its side', A.fits()[0] and A.drawn() == [], A.drawn()); A.pic('d3'); A.done('look')

if __name__ == '__main__':
    P = dict(read=read, do=do, all=every, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
