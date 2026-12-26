"""Exercises in the notebook (0.21.0, spec exercises.md), with real touches on a phone-sized screen.
Run after tools/build_www.sh: python3 tests/test_exercise.py [put solve turn lock mark given change keep home look see rows]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
SET = 'Solve these equations.\n1. x^2 - 5x + 6 = 0\n2. 2x + 3 = 11\n3. x^2 = 9\n4. A garden is 3 m longer than it is wide and its area is 40 m^2. Find its width, and then find the length of the fence that goes all the way round it.'
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
class Ex(App):
    def put(self, t=SET, topic=None):
        self.ev("DESK.act('exercise')"); self.w(400); self.pg.fill('#exin', t); self.w(80)
        if topic is not None: self.pg.fill('#extopic', topic)
        self.pg.tap('[data-arg=put]'); self.w(700)
    def do(self, a, w=600): self.pg.tap(f'[data-do=ex][data-arg="{a}"]'); self.w(w)
    def at(self, n):
        """the middle of question n on the screen"""
        return self.ev("n=>{const e=document.querySelectorAll('.exq')[n-1],s=document.querySelector('#stage');let r=e.getBoundingClientRect();const v=s.getBoundingClientRect();if(r.bottom>v.bottom){s.scrollTop+=r.bottom-v.bottom+20;r=e.getBoundingClientRect()}return [170,(r.top+r.bottom)/2]}", n)
    def ask(self, n): self.tap(self.at(n)); self.w(350)
    def open(self, n): self.ask(n); self.do('solve', 700)
    def writeAt(self, y, *lines):
        self.tap((60, y)); self.w(300)
        for i, l in enumerate(lines):
            if i: self.keys('n')
            self.keys(' '.join(l))
        self.w(100)
    def answer(self, n, *lines): self.open(n); self.writeAt(300, *lines); self.do('done', 700)
    def set(self): return self.ev("Object.values(book().sets||{})[0]")
    def ex(self): return self.ev("(h=>h&&{k:h.kind,n:h.n,part:h.part,of:h.of})(EXER.now())")
    def bar(self): return self.ev("(e=>e&&e.innerText.replace(/\\s+/g,' '))(document.querySelector('#exbar'))")
    def ids(self): return self.ev("book().pids.map((p,i)=>(book().looks?.[p]?.ex?(book().looks[p].ex.q||'L'):'.')).join(' ')")
    def shown(self): return self.ev("NB2.texts()")
    def hint(self): return self.ev("(document.querySelector('.toast,.hintbar,#hint,#nbhint')||{}).textContent||''")

def put(p):
    A = Ex(p); ev = A.ev; ev("DESK.act('exercise')"); A.w(400); A.pg.fill('#exin', SET); check('it counts them as they are typed', '4 questions' in A.pg.inner_text('#exfound'), A.pg.inner_text('#exfound')); check('the topic is found', A.pg.input_value('#extopic') == 'Quadratic equations', A.pg.input_value('#extopic'))
    A.pg.fill('#extopic', 'My own topic'); A.pg.fill('#exin', SET + '\n5. x=1'); check('his own topic is kept', A.pg.input_value('#extopic') == 'My own topic'); A.do('put', 700)
    s = A.set(); check('five questions in a set', len(s['qs']) == 5 and s['topic'] == 'My own topic'); check('they lie on the page he was on, which was empty', ev('book().pages.length') == 1 and A.ex()['k'] == 'list'); check('the topic is the title', A.pg.inner_text('#page .ptitle') == 'My own topic')
    check('each has its number', ev("[...document.querySelectorAll('#page .mnum,#page [class*=num]')].map(e=>e.textContent.trim()).filter(Boolean).join(' ')").endswith('1. 2. 3. 4. 5.'), ev("[...document.querySelectorAll('#page [class*=num]')].map(e=>e.className+e.textContent).join()")); check('nothing passes the edge or meets the marks', ev("(()=>{const k=NB2.fig.scale(),p=document.querySelector('#page').getBoundingClientRect();return Math.max(...[...document.querySelectorAll('#page .blk')].map(b=>(b.getBoundingClientRect().right-p.left)/k))})()") <= 567)
    check('no two lines meet', ev("(()=>{const l=[...document.querySelectorAll('#page .blk')].map(b=>b.getBoundingClientRect()).sort((a,b)=>a.top-b.top);return l.every((r,i)=>!i||r.top>=l[i-1].bottom-6)})()")); check('no keys, no toolbar here', not ev("!!document.querySelector('#kb')||!!document.querySelector('#desk')") and not ev('S.kb')); pic(A, 'e1')
    A.tap((60, 640)); A.w(400); check('a tap under them does nothing', not ev('S.kb||!!S.sheet')); A.ask(2); check('a tap on one asks how', 'Question 2' in A.pg.inner_text('.sheet') and 'Solve it myself' in A.pg.inner_text('.sheet')); check('... and Amani explains it only when it is marked', 'Amani' not in A.pg.inner_text('.sheet')); pic(A, 'e2')
    # a long set: many pages, no question cut
    ev("S.sheet=null;render()"); ev("DESK.act('exercise')"); A.w(300); A.pg.fill('#exin', '\n'.join(f'{i}. A trader bought {i} bags of rice at ₦{i}500 each and sold them all at a profit of 12%. Find the total selling price, and then the profit made on one bag.' for i in range(6, 66))); A.do('put', 900)
    check('added to the same set', len(A.set()['qs']) == 65); n = ev('EXER.listPages(book(),"s1").length'); check('on as many pages as they need', n >= 4, n); check('every question is on one page', ev("(()=>{const b=book();return EXER.listPages(b,'s1').every(i=>{const o=b.pages[i].order.map(k=>b.pages[i].blocks[k]);return (o[0].num||!i)&&o.every(x=>x.y<=96+32*41)})})()"))
    check('the numbers go on over the pages', '65.' in ev("document.querySelector('#page').textContent"), ev("document.querySelector('#page').textContent")[-300:]); A.done('put')

def solve(p):
    A = Ex(p); ev = A.ev; A.put(); A.open(4); x = A.ex(); check('the question has its own page', x == {'k': 'work', 'n': 4, 'part': 1, 'of': 1}, x); t = ' '.join(A.shown()); check('the question is there and the others are not', 'garden' in t and '5x' not in t, t); check('with its number', '4.' in ev("document.querySelector('#page').textContent")); check('under the topic', A.pg.inner_text('#page .ptitle') == 'Quadratic equations' and ev("NB2.state.ed.ed.doc.blocks[NB2.state.ed.ed.doc.order[0]].y") == 96)
    low = ev("Math.max(...Object.values(NB2.state.ed.ed.doc.blocks).map(b=>b.y))"); check('the cursor waits under it', ev("NB2.state.ed.ed.cursor.y") > low); pic(A, 'e3'); A.do('done'); check('Done with nothing written is refused', A.ex()['k'] == 'work' and A.set()['qs'][3].get('st') is None)
    A.do('back'); check('back, and the empty page is gone', A.ex()['k'] == 'list' and A.ids() == 'L', A.ids()); A.open(4); A.writeAt(400, '40', 'x=5'); A.do('later'); q = A.set()['qs'][3]; check('Unfinished is kept', q.get('st') == 1 and A.ids() == 'L q4'); check('with its mark in the list', ev("!!document.querySelector('.exm.part')") and '1 unfinished' in A.bar(), A.bar())
    A.ask(4); check('Carry on solving', 'Carry on' in A.pg.inner_text('.sheet')); A.do('solve', 700); check('his working is there', 'x=5' in ' '.join(A.shown()).replace(' ', ''), A.shown()); A.do('done'); check('Done is ticked', A.set()['qs'][3]['st'] == 2 and ev("!!document.querySelector('.exm.done')") and '1 of 4 done' in A.bar(), A.bar())
    A.open(1); A.writeAt(300, 'x=2'); A.do('back'); check('leaving is enough: it counts as unfinished', '1 unfinished' in A.bar() and A.ids() == 'L q1 q4', [A.bar(), A.ids()])
    A.open(2); A.writeAt(300, 'x=4'); ev('goBack?goBack():0') if ev("typeof goBack==='function'") else ev("history.length"); A.done('solve')

def turn(p):
    A = Ex(p); ev = A.ev; A.put(); A.open(1); [A.drag((300, 400), (-220, 0)) for _ in range(1)]; A.w(900); check('no second page from an empty one', A.ex()['of'] == 1 and A.ex()['n'] == 1, A.ids()); A.writeAt(300, 'x=2'); ev('S.kb=false;S.cur=false;render()'); A.w(200)
    A.drag((300, 400), (-60, 0)); A.w(900); check('a swipe let go leaves nothing', A.ex() == {'k': 'work', 'n': 1, 'part': 1, 'of': 1}, A.ids()); A.drag((300, 400), (-240, 0)); A.w(1000); check('a swipe gives a second page', A.ex() == {'k': 'work', 'n': 1, 'part': 2, 'of': 2}, [A.ex(), A.ids()]); check('it says whose it is', 'Question 1, continued' in A.pg.inner_text('#page .ptitle'))
    A.writeAt(300, '12'); ev('S.kb=false;S.cur=false;render()'); A.do('page', 1000); check('the button gives a third', A.ex() == {'k': 'work', 'n': 1, 'part': 3, 'of': 3}, A.ids()); A.writeAt(300, '13'); ev('S.kb=false;S.cur=false;render()'); A.w(200); A.do('page', 900); check('three at the most', A.ids() == 'L q1 q1 q1', A.ids()); A.drag((300, 400), (-240, 0)); A.w(900); check('... by a swipe too', A.ids() == 'L q1 q1 q1' and A.ex()['part'] == 3, A.ids())
    for _ in range(3): A.drag((60, 400), (240, 0)); A.w(900)
    check('back stops at its first page', A.ex()['part'] == 1, A.ex()); A.do('later'); A.drag((300, 400), (-240, 0)); A.w(1000); check('from the list the working pages are passed over', A.ex() is None and A.ids() == 'L q1 q1 q1 .', [A.ex(), A.ids()]); A.drag((60, 400), (240, 0)); A.w(1000); check('... and back', A.ex() and A.ex()['k'] == 'list', A.ex())
    A.open(1); check('opened again at its first page', A.ex()['part'] == 1); A.done('turn')

def lock(p):
    A = Ex(p); ev = A.ev; A.put(); A.open(4); q0 = ev("JSON.stringify(NB2.state.ed.ed.doc)"); y = ev("(()=>{const r=document.querySelectorAll('#page .blk')[1].getBoundingClientRect();return r.top+r.height/2})()")
    A.tap((150, y)); A.w(300); check('a tap on the question goes under it', ev("(c=>c.free&&c.y>NB2.state.ed.ed.doc.blocks[NB2.state.ed.ed.doc.order.at(-1)].y)(NB2.state.ed.ed.cursor)"), ev('NB2.state.ed.ed.cursor')); A.keys('⌫ ⌫ ⌫ ▲ ▲ ▲ ▲ ▲ 7'); A.w(200); check('nothing typed gets into it', 'garden' in ' '.join(A.shown()) and ev("Object.values(NB2.state.ed.ed.doc.blocks).filter(b=>b.ask).length") == ev("JSON.parse(%r).order.length" % q0))
    a = ev("NB2.state.ed.ed.doc.order.filter(i=>NB2.state.ed.ed.doc.blocks[i].ask).map(i=>JSON.stringify(NB2.state.ed.ed.doc.blocks[i])).join()"); check('it is as it was', a == ev("(d=>d.order.map(i=>JSON.stringify(d.blocks[i])).join())(JSON.parse(%r))" % q0), a[:200])
    ev('S.kb=false;S.cur=false;render()'); A.w(200); y = ev("(()=>{const r=document.querySelectorAll('#page .blk')[0].getBoundingClientRect();return r.top+r.height/2})()"); A.touch('Start', (150, y)); A.w(900); A.touch('Move', (150, y + 90)); A.w(60); A.touch('End'); A.w(300); check('it is not held or moved', a == ev("NB2.state.ed.ed.doc.order.filter(i=>NB2.state.ed.ed.doc.blocks[i].ask).map(i=>JSON.stringify(NB2.state.ed.ed.doc.blocks[i])).join()") and not ev('NB2.state.pick'))
    for _ in range(12): ev('NB2.undo()')
    A.w(200); check('Undo never takes the question', 'garden' in ' '.join(A.shown()), A.shown()); [ev('NB2.redo()') for _ in range(12)]; check('Redo brings his own back', '7' in A.shown()[-1] or any('7' == t for t in A.shown()), A.shown())
    ev("(()=>{const e=NB2.state.ed;e.deleteBlock(e.ed.doc.order[0]);NB2.act('left')})()"); A.w(200); check('a change by any other way is not kept', 'garden' in ' '.join(A.shown()), A.shown()); A.done('lock')

def mark(p):
    A = Ex(p); ev = A.ev; A.put(); A.answer(1, 'x=2', 'x=3'); A.answer(2, '2x=14', 'x=7'); A.answer(4, 'x=5'); check('three done', '3 of 4 done' in A.bar(), A.bar()); A.do('submit', 300); t = A.pg.inner_text('.sheet'); check('it says what will be marked', '3 questions will be marked' in t and '1 is not finished' in t, t); pic(A, 'e4'); A.do('mark', 1200)
    q = A.set()['qs']; check('right, wrong, and one for him', [x.get('mk') for x in q] == ['r', 'w', None, 'u'], q); t = A.pg.inner_text('.sheet'); check('the results', '1' in t and 'of 4 right' in t and 'To correct' in t and 'For you to mark' in t and 'Not finished' in t, t); pic(A, 'e5')
    A.do('pick q2', 400); t = A.pg.inner_text('.sheet'); check('a wrong one says so', 'Wrong' in t and 'Correct it myself' in t, t); A.do('solve', 700); ev("(()=>{const e=NB2.state.ed;const id=e.ed.doc.order.at(-1);e.setCursor({block:id,row:'root',after:e.ed.doc.blocks[id].row.at(-1).id})})()"); ev('S.kb=true;render()'); A.w(300); A.keys('⌫ 4'); A.do('done', 700); q = A.set()['qs'][1]; check('corrected: right now, but not the first time', q['mk'] == 'r' and q['first'] == 'w', q); check('the bar says so', '1 of 4 right, 1 corrected' in A.bar(), A.bar())
    A.ask(4); A.do('self r', 400); q = A.set()['qs'][3]; check('he marks his own', q['mk'] == 'r' and q['self'] and q['first'] == 'r', q); A.ask(4); A.do('self w', 400); q = A.set()['qs'][3]; check('... and may change his mind', q['mk'] == 'w' and q['first'] == 'w', q); A.ask(4); A.do('self r', 400)
    A.answer(3, 'x=3', 'x=-3'.replace('-', '−')); check('one finished after is marked at once', A.set()['qs'][2]['mk'] == 'r', A.set()['qs'][2]); check('all right', '3 of 4 right' in A.bar(), A.bar()); check('four marks in the margin', ev("document.querySelectorAll('.exm.right').length") == 4); A.do('results', 300); check('nothing is left', 'Every question is right' in A.pg.inner_text('.sheet')); A.done('mark')

def given(p):
    """the values of a question of an exercise are known to Check my working"""
    A = Ex(p); A.put('1. y varies directly as x, and y = 12 when x = 3. Find y when x = 5.\n2. Solve 2x = 6.'); A.open(1); A.ev("async l=>{const {mathify}=await import('./engine/mathify.js');NB2.putLines(l.map(t=>mathify(t)||[...t].map(v=>({type:'char',v,mode:'math'}))))}", ['y=kx', '12=3k', 'k=4', 'y=4×5', 'y=20']); A.w(300); A.ev("S.kb=false;render();DESK.toggle()"); A.w(500); A.pg.locator('.dkl [data-arg=check]').tap(); A.w(1500)
    m = A.ev("[...document.querySelectorAll('#page .wmk')].map(m=>[parseFloat(m.style.top),m.className.split(' ')[1]]).sort((a,b)=>a[0]-b[0]).map(m=>m[1]).join(' ')"); check('in an exercise, too', m == 'ok ok ok ok', m); A.done('given')

def change(p):
    A = Ex(p); ev = A.ev; A.put(); A.open(2); A.writeAt(300, 'x=4'); A.do('done'); A.ask(2); A.do('edit', 300); A.pg.fill('#exone', '2x + 3 = 13'); A.do('editOk', 700); check('the list has the new words', '13' in ' '.join(A.shown()), A.shown()); A.open(2); t = A.shown(); check('so has its page, with his working kept', '13' in ' '.join(t) and '11' not in ' '.join(t) and t[-1].replace(' ', '') == 'x=4', t); A.do('back')
    A.do('more', 300); A.do('topic', 300); A.pg.fill('#extopic', 'Revision'); A.do('topicOk', 400); check('a new topic, on every page', A.pg.inner_text('#page .ptitle') == 'Revision' and ev("sheetOf(book(),1).title") == 'Revision'); A.ask(1); A.do('edit', 300); A.do('offOne', 700); check('one taken away', len(A.set()['qs']) == 3 and '5x' not in ' '.join(A.shown()))
    A.do('more', 300); A.do('gone', 300); A.do('goneOk', 700); check('the list goes, his pages stay', not A.set() and ev('book().pages.length') == 1 and ev("book().pages[0].order.length") >= 2 and A.ids() == '.', [A.ids(), ev('book().sets')]); ev('NB2.pages.toggle()'); A.w(500); check('an ordinary page now', ev("Object.values(book().pages[0].blocks).every(b=>!b.ask)"))
    A.done('change')

def keep(p):
    A = Ex(p); ev = A.ev; A.put(); A.answer(1, 'x=2', 'x=3'); ev("EXER.act('mark')"); A.w(900); ev('S.sheet=null;render()'); ev('NB2.pages.toggle()'); A.w(600); check('the list cannot be deleted from Pages', ev("(b=>!!b&&(b.disabled||b.getAttribute('aria-disabled')==='true'))(document.querySelector('.pnwrap .danger'))"), ev("(document.querySelector('.pnwrap .danger')||{}).outerHTML")); ev('NB2.pages.close()'); A.w(400)
    r = ev("(()=>{const b=book(),c=cleanBook(JSON.parse(JSON.stringify(b)));const h=c.pids?c:c;syncPids(c);return {sets:JSON.stringify(c.sets)===JSON.stringify(b.sets),ex:c.pids.map(p=>c.looks[p]&&c.looks[p].ex),ask:Object.values(c.pages[1].blocks).filter(x=>x.ask).length}})()"); check('a saved copy holds the set, its pages and the marks', r['sets'] and r['ex'][0] == {'s': 's1'} and r['ex'][1] == {'s': 's1', 'q': 'q1'} and r['ask'] >= 1, r)
    r = ev("(()=>{const b=JSON.parse(JSON.stringify(book()));b.sets={s1:{topic:'<img src=x onerror=alert(1)>',qs:[{id:'q1',t:'\\\\\\\\href{javascript:alert(1)}{x}',mk:'zz',st:7}]},evil:{qs:[{}]}};return cleanBook(b).sets})()"); check('one from outside is cleaned', set(r) == {'s1'} and set(r['s1']['qs'][0]) == {'id', 't'}, r)
    ev('S.bars=false;render()'); A.w(200); A.open(2); A.writeAt(300, 'x=4'); ev('closeBook()'); A.w(1500); A.pg.reload(); A.w(500); from_ = A.ev("DATA.books[0].sets&&DATA.books[0].sets.s1.qs.length"); check('there after the app is closed', from_ == 4, from_); from sfenter import enter; enter(A.pg); ev('openBook(DATA.books[0].id)'); A.w(700); check('it opens where he was', A.ex() and A.ex()['k'] == 'work' and A.ex()['n'] == 2 and 'x=4' in ' '.join(A.shown()).replace(' ', ''), [A.ex(), A.shown()])
    ev("EXER.act('back')"); A.w(500); check('... with his marks', ev("document.querySelectorAll('.exm.right').length") == 1); A.done('keep')

def home(p):
    A = Ex(p); ev = A.ev; ev('closeBook()'); A.w(1500); A.pg.tap('#shell .sh-plus'); A.w(400); A.pg.tap('#shell >> text=Questions to solve'); A.w(400); pic(A, 'e6'); A.pg.tap('#shell .sh-listrow >> text=Shapes'); A.w(1600); check('Home: it opens asking for the questions', ev('S.sheet') == 'exadd' and ev("book().title") == 'Shapes', ev('S.sheet')); A.pg.fill('#exin', SET); A.do('put', 700); A.answer(1, 'x=2')
    ev('closeBook()'); A.w(1500); A.pg.tap('#shell .sh-tab >> text=School'); A.w(500); t = A.pg.inner_text('#shell .sh-school'); check('School lists it, with how it stands', 'your exercises' in t.lower() and 'Quadratic equations' in t and '1 of 4 done' in t, t[:300]); pic(A, 'e7'); A.pg.tap('#shell .sh-listrow >> text=Quadratic equations'); A.w(1600); check('... and opens it', A.ex() and A.ex()['k'] == 'list', A.ex())
    ev('closeBook()'); A.w(1500); A.pg.tap('#shell .sh-plus'); A.w(400); A.pg.tap('#shell >> text=Questions to solve'); A.w(400); A.pg.tap('#shell >> text=A new notebook, Exercises'); A.w(1700); check('or in a new notebook', ev("book().title") == 'Exercises' and ev('S.sheet') == 'exadd'); A.done('home')

def look(p):
    A = Ex(p); ev = A.ev; A.put(); A.answer(1, 'x=2'); ev("DATA.mode='dark';DATA.pagelook='app';render()"); A.w(300); pic(A, 'e8'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(600); ev('render()'); A.w(300); pic(A, 'e9'); check('on its side the bar is over the page', ev("document.querySelector('#exbar').getBoundingClientRect().bottom<=document.querySelector('#stage').getBoundingClientRect().top+1")); A.open(2); A.tap((100, 250)); A.w(500); pic(A, 'e10')
    check('... with the keys beside it', ev("(()=>{const a=document.querySelector('#exbar').getBoundingClientRect(),b=document.querySelector('#stage').getBoundingClientRect(),k=document.querySelector('#kb').getBoundingClientRect();return a.bottom<=b.top+1&&a.right<=k.left+1})()"), ev("[...document.querySelectorAll('#exbar,#stage,#kb')].map(e=>JSON.stringify(e.getBoundingClientRect())).join()")); A.pg.set_viewport_size({'width': 320, 'height': 640}); A.w(600); ev('S.kb=false;render()'); A.w(300); pic(A, 'e11')
    check('on a small phone the bar holds its words', ev("[...document.querySelectorAll('#exbar button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().right<=320)") and ev("(b=>b.scrollWidth<=b.clientWidth+1)(document.querySelector('.ext b'))")); check('every button is 44 or more', ev("[...document.querySelectorAll('#exbar button')].every(b=>b.offsetHeight>=44&&b.offsetWidth>=44)"))
    ev("DATA.fs=24;render()"); ev("EXER.act('back')"); A.w(500); check('bigger writing: laid out again', ev("(()=>{const k=NB2.fig.scale(),p=document.querySelector('#page').getBoundingClientRect();return Math.max(...[...document.querySelectorAll('#page .blk')].map(b=>(b.getBoundingClientRect().right-p.left)/k))})()") <= 567); pic(A, 'e12'); A.done('look')

def see(p):
    A = Ex(p); ev = A.ev; A.put(); ys = "(()=>[...document.querySelectorAll('.exq')].map(e=>parseFloat(e.style.top)))()"; y0 = ev(ys); A.ask(1); check('nothing to see before he solves it', 'See my working' not in A.pg.inner_text('.sheet')); ev('S.sheet=null;render()')
    A.answer(1, '2x=4', 'x=4÷2', 'x=2', 'x=3'); A.answer(2, 'x=4'); A.ask(1); t = A.pg.inner_text('.sheet'); check('solved: see the working, or open its page', 'See my working' in t and 'Open its page' in t, t); pic(A, 'v1'); A.do('see', 90); pic(A, 'v2'); A.w(500); y1 = ev(ys)
    check('the others move down by the lines it took', y1[0] == y0[0] and [b - a for a, b in zip(y0, y1)][1:] == [5 * 32] * 3, [y0, y1]); check('his working is under its question', 'x=3' in ''.join(A.shown()).replace(' ', '') and ev("document.querySelectorAll('.exf').length") == 1, A.shown()); check('no two lines meet', ev("(()=>{const l=[...document.querySelectorAll('#page .blk')].map(b=>b.getBoundingClientRect()).sort((a,b)=>a.top-b.top);return l.every((r,i)=>!i||r.top>=l[i-1].bottom-6)})()")); pic(A, 'v3')
    check('it cannot be written on there', ev("Object.values(NB2.state.ed.ed.doc.blocks).every(b=>b.ask)")); A.ask(2); A.do('see', 600); y2 = ev(ys); check('another one too', y2[1] == y1[1] and y2[2] - y1[2] == 2 * 32, [y1, y2]); pic(A, 'v4')
    b = ev("(()=>{const e=document.querySelector('.exf'),r=e.getBoundingClientRect();return [200,r.top+r.height/2]})()"); A.tap(b); A.w(600); y3 = ev(ys); check('Hide folds it back', y3[1] == y0[1] and y3[2] - y0[2] == 64 and not ev('S.sheet'), [y3, y0]); A.ask(2); check('its sheet hides it too', 'Hide my working' in A.pg.inner_text('.sheet')); A.do('see', 600); check('all as it was', ev(ys) == y0, ev(ys))
    A.ask(1); A.do('see', 500); A.open(1); check('its page has only his own', A.ids() == 'L q1 q2' and A.ex()['k'] == 'work', A.ids()); A.tap((60, 620)); A.w(300); A.keys('7'); A.do('done', 800); check('worked on again, the list shows it as it is now', '7' in A.shown(), A.shown()); check('empty lines close up to one', ev(ys)[1] - y0[1] < 9 * 32, [ev(ys), y0])
    ev("S.sheet=null;closeBook()"); A.w(1700); A.pg.tap('#shell .sh-continue-book'); A.w(1800); check('opened again, the list is folded', ev(ys) == y0, ev(ys))
    # long workings: the page has a longest length, and the one opened first folds
    ev("(()=>{const b=book();for(const q of ['q1','q2']){const i=b.pids.findIndex(p=>(b.looks[p]?.ex||{}).q===q),d=b.pages[i],k=d.order.filter(id=>!d.blocks[id].ask)[0],o={nextId:9000,order:[...d.order],blocks:{...d.blocks}};for(let n=0;n<100;n++){const id='b'+(5000+n);o.order.push(id);o.blocks[id]={...d.blocks[k],id,y:500+n*32,row:[{id:'n'+(6000+n),type:'char',v:'5',mode:'math'}]}}b.pages[i]=o}S.bars=false;render();document.querySelector('#stage').scrollTop=0})()"); A.w(200); A.ask(1); A.do('see', 900); n1 = ev("document.querySelectorAll('#page .blk').length"); check('a hundred lines unfold', n1 > 100, n1); A.w(100); ev("document.querySelector('#stage').scrollTop=1e6"); A.w(200); ev("(()=>{document.querySelectorAll('.exq')[1].scrollIntoView()})()"); A.w(200); A.ask(2); A.do('see', 900)
    check('two that long do not fit: the first folds', ev("[...document.querySelectorAll('.exf')].map(e=>e.dataset.q).join()") == 'q2', ev("[...document.querySelectorAll('.exf')].map(e=>e.dataset.q).join()")); A.done('see')

def rows(p):
    """a matrix in a question of a list, and as an answer"""
    PUT = "async l=>{const m=await import('./engine/mathify.js');NB2.putLines(l.map(t=>m.mathify(t)))}"
    A = Ex(p); A.write(); A.put('1. Find (2 5; 1 3) + (4 0; 6 2).\n2. Find the determinant of (3 1; 2 4).', 'Matrices'); check('drawn in the list', A.ev("document.querySelectorAll('#page .matrix,#page [data-type=matrix],#page .mx').length") >= 2 or A.ev("JSON.stringify(book().pages).split('\"matrix\"').length") >= 3, A.shown()); pic(A, 'x8')
    A.ev("(()=>{const s=Object.values(book().sets)[0];s.qs[0].a='(6 5; 7 5)';s.qs[1].a='10'})()"); A.open(1); A.ev(PUT, ['(2 5; 1 3)+(4 0; 6 2)', '=(6 5; 7 5)']); A.w(400); pic(A, 'x9'); A.do('done', 700); A.do('submit', 300); A.do('mark', 1200); check('a matrix is marked', A.set()['qs'][0].get('mk') == 'r', [A.set()['qs'][0], A.bar()]); check('no errors', not A.errs, A.errs[:2])

if __name__ == '__main__':
    P = dict(put=put, solve=solve, turn=turn, lock=lock, mark=mark, given=given, change=change, keep=keep, home=home, look=look, see=see, rows=rows)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
