"""One notebook for each subject (0.22.0, docs/plan-school-classroom.md), with real touches on a phone-sized screen.
Run after tools/build_www.sh: python3 tests/test_study.py [topic pages size contents keep look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_exercise import Ex, SET
from test_shapes import check, fails

PIC = os.environ.get('PIC')
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
Q = 'Quadratic equations'
class St(Ex):
    def shelf(self): self.ev('closeBook()'); self.w(1500)
    def school(self): self.pg.tap('#shell .sh-tab >> text=School'); self.w(400); self.pg.tap('#shell .sh-mathtile'); self.w(500)
    def topic(self, t=Q): self.pg.locator('#shell .sh-topicgo', has_text=t).first.tap(); self.w(400)
    def kind(self, k): self.pg.tap(f'#shell .sh-kind >> text={k}'); self.w(500)
    def seg(self, k): self.pg.tap(f'#exbar .seg >> text={k}'); self.w(500)
    def study(self, a): self.pg.tap(f'[data-do=study][data-arg="{a}"]'); self.w(500)
    def back(self): self.study('back'); self.w(300)
    def title(self): return self.ev("(document.querySelector('#page .ptitle')||{}).innerText||''")
    def marks(self): return self.ev("book().pids.map(p=>{const l=(book().looks||{})[p]||{};return l.on?l.on.k:l.ex?(l.ex.q?'q':'L'):'.'}).join('')")
    def note(self, y, t): self.tap((60, y)); self.w(300); self.keys(' '.join(t)); self.ev('S.kb=false;S.cur=false;render()'); self.w(150)
    def started(self, leaves='80 leaves'):
        """a new Mathematics notebook made from the topic's Notes"""
        self.shelf(); self.school(); self.topic(); self.kind('Notes'); self.pg.tap(f'#shell .sh-chip >> text={leaves}'); self.pg.tap('#shell >> text=Make it'); self.w(700)

def topic(p):
    A = St(p, name='Mine'); ev = A.ev; A.shelf(); A.school(); A.topic(); t = A.pg.inner_text('#shell .sh-topicpage'); check('a topic has three ways in', all(x in t for x in ('My notes', 'Practice', 'Exercise')), t); pic(A, 's1'); A.kind('Notes'); t = A.pg.inner_text('#shell .sh-bsheet'); check('the first time it asks which notebook', 'Your Mathematics notebook' in t and 'Mine' in t and '100 leaves' in t, t); pic(A, 's2')
    A.pg.tap('#shell .sh-chip >> text=80 leaves'); A.pg.tap('#shell >> text=Make it'); A.w(700); check('a notebook of that size, at once', ev("[book().title,book().leaves,book().home].join()") == 'Mathematics,80,Mathematics', ev("[book().title,book().leaves,book().home].join()")); check('its first page has the topic on top', A.title() == Q and A.marks() == 'n', [A.title(), A.marks()])
    A.note(300, 'x=2'); pic(A, 's3'); A.back(); check('back goes to the topic', ev("SHELL.phase()") == 'app' and A.pg.locator('#shell .sh-topicpage').count() == 1); t = A.pg.inner_text('#shell .sh-topicpage'); check('what he did is listed', 'What you have done' in t.replace('WHAT YOU HAVE DONE', 'What you have done') and 'Page 1' in t, t); pic(A, 's4')
    A.kind('Practice'); check('Practice: the next free page, no question asked again', A.marks() == 'np' and A.title() == Q + ', practice', [A.marks(), A.title()]); A.back(); A.kind('Notes'); check('left empty, it is gone; Notes opens where he was', A.marks() == 'n' and ev('S.pg') == 0 and 'x=2' in ''.join(A.shown()).replace(' ', ''), [A.marks(), A.shown()])
    ev("DATA.books.find(b=>b.home).title='Maths 1';save()"); A.back(); A.kind('Notes'); check('renamed, it is still the one', ev("book().title") == 'Maths 1' and ev("DATA.books.length") == 2); A.pg.go_back() if False else None
    ev("goBackOnce=1"); A.back(); A.pg.tap('#shell .sh-panel:last-child .sh-back'); A.w(300); A.pg.tap('#shell .sh-pill >> text=Notebook'); A.w(500); check('School, Notebook: where he left it', ev("book().title") == 'Maths 1' and not ev('!!document.querySelector(".stbar")')); ev('closeBook()'); A.w(400); check('... and back to School', A.pg.locator('#shell .sh-school').count() == 1 and A.pg.locator('#sh-subject-title').count() == 1); A.done('topic')

def pages(p):
    A = St(p, name='Mine'); ev = A.ev; A.started(); A.note(300, 'x=2'); A.seg('Practice'); check('the bar goes to practice', A.marks() == 'np'); A.note(300, '12'); A.seg('Notes'); check('... and back to his notes', ev('S.pg') == 0); A.study('page'); check('a new page of notes goes to the end', A.marks() == 'npn' and A.title() == Q, [A.marks(), A.title()]); A.study('page'); check('not after an empty one', A.marks() == 'npn')
    A.note(300, 'x=5'); A.drag((300, 400), (-240, 0)); A.w(1000); check('turned to a new page: still notes on this topic', A.marks() == 'npnn' and ev('S.pg') == 3, A.marks()); A.note(300, 'x=6'); A.drag((60, 400), (240, 0)); A.w(1000); A.back(); A.kind('Notes'); check('opened at the page he left, not the last', ev('S.pg') == 2, ev('S.pg')); A.back()
    A.pg.tap('#shell .sh-panel:last-child .sh-back'); A.w(300); A.topic('Indices'); A.kind('Notes'); check('another topic, the same notebook, the next page', A.marks() == 'npnnn' and A.title() == 'Indices', [A.marks(), A.title()]); A.note(300, '2')
    A.seg('Exercise'); check('Exercise asks for the questions, topic filled in', ev('S.sheet') == 'exadd' and A.pg.input_value('#extopic') == 'Indices'); A.pg.fill('#exin', SET); check('... and keeps it', A.pg.input_value('#extopic') == 'Indices'); A.do('put', 800); check('it takes the next page', A.marks() == 'npnnnL', A.marks()); A.pg.tap('#exbar [data-do=study]'); A.w(500); t = A.pg.inner_text('#shell .sh-topicpage'); check('back to the topic, with its score', '0 of 4 done' in t, t)
    A.kind('Exercise'); check('Exercise again opens the same one', A.marks() == 'npnnnL' and A.ex()['k'] == 'list' and not ev('S.sheet')); A.open(1); check('a question of it has its own bar', 'Question 1' in A.bar()); A.do('back'); A.done('pages')

def size(p):
    A = St(p, name='Mine'); ev = A.ev; A.shelf(); A.pg.tap('#shell .sh-plus'); A.w(400); A.pg.tap('#shell >> text=New notebook'); A.w(500); A.pg.locator('#shell .sh-chip', has_text='60 leaves').scroll_into_view_if_needed(); A.pg.tap('#shell .sh-chip >> text=60 leaves'); check('New notebook says the pages', '120 pages' in A.pg.inner_text('#shell .sh-nb-form')); pic(A, 's5'); A.pg.fill('#shell [aria-label="Name of the notebook"]', 'Sized'); A.pg.tap('#shell >> text=Place on the'); A.w(1700); check('60 leaves', ev('book().leaves') == 60)
    ev("(()=>{const b=book();b.leaves=40;while(b.pages.length<79){b.pages.push(emptyDoc());b.dates.push(today())}syncPids(b);setSheet(b,78,{title:'Last'});S.pg=78;NB2.sheet.reopen();render()})()"); A.w(300); A.drag((300, 400), (-240, 0)); A.w(1000); check('its 80th page', ev('S.pg') == 79); A.note(300, '7'); A.drag((300, 400), (-240, 0)); A.w(900); check('full: it offers more leaves', ev('S.sheet') == 'full' and ev('book().pages.length') == 80, [ev('S.sheet'), ev('book().pages.length')]); pic(A, 's6')
    A.study('more'); A.w(900); check('one touch, and he writes on', ev('book().leaves') == 60 and ev('S.pg') == 80 and not ev('S.sheet'), [ev('book().leaves'), ev('S.pg')]); ev("(()=>{const b=book();while(b.pages.length<121){b.pages.push(emptyDoc());b.dates.push(today())}render()})()"); check('pages the app adds never stop him', ev('book().leaves') == 80)
    A.shelf(); ev("(()=>{const b=DATA.books.find(b=>b.title==='Mine');b.leaves=40;while(b.pages.length<100){b.pages.push(emptyDoc());b.dates.push(today())}openBook(b.id)})()"); A.w(500); check('an old notebook with more pages gets the size it needs', ev('book().leaves') == 60); A.done('size')

def contents(p):
    A = St(p, name='Mine'); ev = A.ev; A.started(); A.note(300, 'x=2'); A.seg('Practice'); A.note(300, '12'); A.seg('Exercise'); A.pg.fill('#exin', SET); A.do('put', 800); A.answer(1, 'x=2', 'x=3'); ev("NB2.pages.toggle()"); A.w(500); A.pg.tap('.pncont'); A.w(500); t = A.pg.inner_text('.cnts'); check('Contents: one topic, all he did on it', ev("document.querySelectorAll('.cnts section').length") == 1 and all(x in t for x in (Q, 'Notes', 'Practice', 'Exercise', '1 of 4 done')), t); pic(A, 's7')
    A.pg.tap('.cnts button >> text=Notes'); A.w(500); check('a touch goes there', ev('S.pg') == 0 and not ev('S.sheet')); ev("STUDY.act('contents')"); A.w(300); A.study('size'); A.study('leaves 100'); check('its size from there', ev('book().leaves') == 100); ev('S.sheet=null;render()'); A.back(); A.pg.tap('#shell .sh-panel:last-child .sh-back'); A.w(300); A.pg.tap('#shell .sh-panel:last-child .sh-back'); A.w(300); A.pg.tap('#shell .sh-tab >> text=Library'); A.w(500)
    b = A.pg.locator('#shell .sh-library [data-book]').first.bounding_box(); A.pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); A.pg.mouse.down(); A.w(650); A.pg.mouse.up(); A.w(450); t = A.pg.inner_text('#shell .sh-sheetwrap'); check('the hold menu has them', 'Contents' in t and 'Size' in t and 'leaves' in t, t); A.pg.tap('#shell .sh-menu >> text=Contents'); A.w(900); t = A.pg.inner_text('#shell .sh-pages'); pic(A, 'cont'); check('Contents of the app: each page with its topic', all(x + ': ' + Q in t for x in ('Notes', 'Practice', 'Exercise')), t); A.pg.tap(f'#shell .sh-pages >> text=Practice: {Q}'); A.w(1700); check('... and a touch opens that page', ev('S.screen') == 'book2' and ev('S.pg') == 1, ev('S.pg')); A.done('contents')

def keep(p):
    A = St(p, name='Mine'); ev = A.ev; A.started(); A.note(300, 'x=2'); r = ev("(()=>{const c=cleanBook(JSON.parse(JSON.stringify(book())));syncPids(c);return [c.looks[c.pids[0]].on,c.home||null,c.leaves]})()"); check('a saved copy keeps its topics, but is not School\'s own', r == [{'k': 'n', 't': Q}, None, 80], r); A.w(600); A.pg.reload(); A.w(500)
    from sfenter import enter; enter(A.pg); check('kept when the app is closed', ev("DATA.books.find(b=>b.home).looks") is not None); A.school(); A.topic(); A.kind('Notes'); check('Notes opens them', 'x=2' in ''.join(A.shown()).replace(' ', '') and A.marks() == 'n', A.shown()); A.pg.tap('#page .ptitle'); A.w(500); check('the topic can be changed on the page', ev('S.sheet') == 'title'); A.pg.fill('#ptin', 'My way'); ev("document.querySelector('#ptin').blur()"); A.pg.tap('.sheet .chip.on'); A.w(400); A.back(); A.kind('Notes'); check('... and it is still the notes of this topic', A.title() == 'My way' and A.marks() == 'n', A.title())
    ev("(()=>{window.__id=book().id;closeBook();SAFE_API.trash(__id)})()"); A.w(600); check('deleted: School asks again', not ev("!!DATA.books.find(b=>b.home)")); A.kind('Notes'); A.pg.tap('#shell >> text=Make it'); A.w(700); A.back(); ev('SAFE_API.untrash(__id)'); A.w(300); check('brought back, there are never two', ev("DATA.books.length") == 3 and ev("DATA.books.filter(b=>b.home).length") == 1, ev("DATA.books.map(b=>[b.title,b.home])")); A.done('keep')

def look(p):
    A = St(p, w=320, h=640, name='Mine'); ev = A.ev; A.started(); A.note(300, '2'); check('the bar fits a small phone', ev("[...document.querySelectorAll('#exbar button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().right<=320)")); pic(A, 's8'); A.pg.set_viewport_size({'width': 740, 'height': 360}); ev("DATA.mode='dark';render()"); A.w(600); A.tap((100, 250)); A.w(500); pic(A, 's9'); check('on its side, beside the keys', ev("(()=>{const a=document.querySelector('#exbar').getBoundingClientRect(),k=document.querySelector('#kb').getBoundingClientRect();return a.right<=k.left+1})()")); A.done('look')

if __name__ == '__main__':
    P = dict(topic=topic, pages=pages, size=size, contents=contents, keep=keep, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
