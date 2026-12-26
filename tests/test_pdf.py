"""A notebook as a PDF (0.41.0, src/js/pdf.js): real PDFs are made by the browser's own printing and looked at as pictures: every page is there, on A4, on white
paper with the light inks also in dark mode, nothing cut through, InkHand too; the way in from the notebook's menu and from Pages.
Run after tools/build_www.sh: python3 tests/test_pdf.py [make cuts ways]"""
import os, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image
from test_lesson import Le
from test_shapes import check, fails, until

OUT = os.environ.get('PIC') or tempfile.mkdtemp()
NOTE = """(rows=>{const d={nextId:1,order:[],blocks:{}};for(const [y,t] of rows){const id='b'+d.nextId++;d.order.push(id);d.blocks[id]={id,x:68,y,row:[...t].map(v=>({id:'n'+d.nextId++,type:v===' '?'space':'char',...(v===' '?{}:{v,mode:'text'})}))}}return d})"""
class Pd(Le):
    def pdf(self, name, start):
        """start() begins the making; the browser then prints what stands ready, as Android would"""
        path = f'{OUT}/{name}.pdf'
        self.ev("window.__pdf=()=>new Promise(r=>{window.__go=r});window.__go=null"); start(); until(self.pg, '!!window.__go', 20000)
        self.pg.pdf(path=path, prefer_css_page_size=True, print_background=True); got = self.ev("({n:document.querySelectorAll('#print .prs').length,foot:[...document.querySelectorAll('#print .prf')].map(e=>e.lastChild.textContent)})"); self.ev('__go()'); until(self.pg, "!document.querySelector('#print')&&!document.querySelector('.printing')")
        info = subprocess.run(['pdfinfo', path], capture_output=True, text=True).stdout; subprocess.run(['pdftoppm', '-r', '72', '-png', path, f'{OUT}/{name}'], check=True)
        pics = sorted(f for f in os.listdir(OUT) if re.fullmatch(re.escape(name) + r'-\d+\.png', f)); return got, int(re.search(r'Pages:\s+(\d+)', info)[1]), re.search(r'Page size:\s+([\d.]+) x ([\d.]+)', info).groups(), [Image.open(f'{OUT}/{f}').convert('RGB') for f in pics], path
    def book(self, pages):
        """a notebook with these pages: lists of [y, text]"""
        self.ev('goBack()'); self.w(300); self.ev("S.screen==='book2'&&goBack()"); self.w(1500)
        self.ev(f"(()=>{{const b=DATA.books[0];b.pages=[{','.join(NOTE + '(' + repr([list(r) for r in q]).replace(chr(39), chr(34)) + ')' for q in pages)}];b.pids=b.pages.map((p,i)=>'x'+i);b.dates=b.pages.map(()=>'1/12/2026');save()}})()"); return self.ev('DATA.books[0].id')
def dark(im, box=None):
    im = im.crop(box) if box else im; return sum(1 for p in im.getdata() if sum(p) < 330)
def white(im): return sum(1 for p in im.getdata() if min(p) > 235) / (im.width * im.height)

def make(p):
    A = Pd(p); ev = A.ev; rows = [[96 + 32 * i, f'Line {i + 1} of the page'] for i in range(40)]; i = A.book([[[96, 'First page'], [160, 'x = 4']], [], rows]); mk = lambda o='': lambda: ev(f"void import('./js/pdf.js').then(m=>m.make({{id:{i}{o}}})).then(r=>window.__said=r)")
    got, n, size, pics, path = A.pdf('a', mk()); check('the empty page is left out, the long one takes two sheets', n == got['n'] == 3 and got['foot'] == ['Page 1', 'Page 3, 1 of 2', 'Page 3, 2 of 2'], [n, got]); check('on A4', abs(float(size[0]) - 595) < 2 and abs(float(size[1]) - 842) < 2, size)
    text = subprocess.run(['pdftotext', '-layout', path, '-'], capture_output=True, text=True).stdout; lines = re.findall(r'L\s*i\s*n\s*e\s+(\d\s?\d?)\s+o', text); check('every line is there once', sorted(int(x.replace(' ', '')) for x in lines) == list(range(1, 41)), lines)
    check('white paper, and writing on every sheet', all(white(x) > .75 and dark(x) > 60 for x in pics), [[round(white(x), 2), dark(x)] for x in pics])
    ev("DATA.look={...DATA.look,mode:'dark'};DATA.pagelook='dark';DATA.mode='dark';render()"); A.w(300); check('the page is dark now', ev("document.documentElement.hasAttribute('data-pdark')")); got, n, size, pics2, _ = A.pdf('b', mk(',from:0,to:0')); check('white also with a dark page, and only the page asked for', n == 1 and white(pics2[0]) > .9 and dark(pics2[0]) > 60, [n, white(pics2[0]), dark(pics2[0])]); check('afterwards the page is dark again', ev("document.documentElement.hasAttribute('data-pdark')&&!document.documentElement.hasAttribute('data-print')"))
    ev("DATA.ink={on:1,way:'picture'};DATA.pdf={lines:0}"); got, n, size, pics3, _ = A.pdf('c', mk(',from:0,to:0')); check('InkHand on plain white', dark(pics3[0]) > 60 and white(pics3[0]) > white(pics2[0]), [dark(pics3[0]), white(pics3[0]), white(pics2[0])]); check('nothing went wrong on the way', ev('__said') == '')
    ev(f"import('./js/pdf.js').then(m=>m.make({{id:{i},from:1,to:1}})).then(r=>window.__said=r)"); check('an empty page says so', 'no writing' in ev('__said')); A.done('make')

def cuts(p):
    A = Pd(p); c = lambda b, f=816: A.ev(f"import('./js/pdf.js').then(m=>m.cuts({b},{f}))")
    check('a short page is one sheet', len(c('[[96,130]]')) == 1); r = c('[[96,130],[740,900],[1000,1030]]'); check('a note is not cut through', r[0][1] <= 740 and r[1][0] == r[0][1], r); r = c('[[96,1500]]'); check('a note taller than a sheet is cut on a line', len(r) == 2 and (r[1][0] - 96) % 32 == 0, r)
    bad = A.ev("import('./js/pdf.js').then(m=>{let bad=0;for(let t=0;t<400;t++){const b=[];let y=96;while(y<1400+Math.random()*2000){const h=32*(1+Math.floor(Math.random()*9));b.push([y+2,y+h-2]);y+=h+32*Math.floor(Math.random()*4)}const r=m.cuts(b,500+Math.random()*316);let at=0;for(const [a,h] of r){if(a!==at||h>816.01)bad++;at=a+h}if(at<b[b.length-1][1])bad++;for(const [a] of r.slice(1))if(b.some(q=>q[0]<a-10&&q[1]>a+10))bad++}return bad})"); check('four hundred pages made at random: nothing lost, nothing cut', bad == 0, bad); A.done('cuts')

def ways(p):
    A = Pd(p); ev = A.ev; pg = A.pg; i = A.book([[[96, 'Bearings'], [128, 'x = 4']], [[96, 'Second page']]]); ev("(()=>{const b=DATA.books[0];b.looks={[syncPids(b)[0]]:{q:'Solve x^2 = 16 for the positive value of x.',title:'Squares'}};save()})()")
    got, n, size, pics, path = A.pdf('d', lambda: ev(f"void import('./js/pdf.js').then(m=>m.make({{id:{i}}}))")); text = subprocess.run(['pdftotext', path, '-'], capture_output=True, text=True).stdout; check('the question and the title stand on the page', 'positive value' in text and 'Squares' in text and n == 2, text[:200])
    pg.click('#shell .sh-tab >> text=Library'); A.w(900); r = pg.locator(f'#shell .sh-view [data-book="{i}"]').first.bounding_box(); pg.mouse.move(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); pg.mouse.down(); A.w(650); pg.mouse.up(); A.w(700); A.pic('e0'); pg.click('.sh-menu >> text=As PDF'); A.w(600); pg.fill('.sh-pdfrow input >> nth=1', '1'); A.pic('e1'); got, n, *_ = A.pdf('e', lambda: pg.click('.sh-cta >> text=Make the PDF')); A.pic('e2'); check('from the menu of the notebook, one page of it', n == 1 and got['foot'] == ['Page 1'], got); A.w(500); check('and the sheet is gone', pg.locator('.sh-pdfrow').count() == 0)
    pg.locator(f'#shell .sh-view [data-book="{i}"]').first.click(); until(pg, "S.screen==='book2'"); A.w(1800); ev("S.bars=true;render()"); A.w(200); ev("document.querySelector('[data-do=pages]').click()"); A.w(500); A.pic('f'); got, n, *_ = A.pdf('g', lambda: pg.click('.pnpdf >> text=All pages')); check('from Pages, all of them', n == 2, got); got, n, *_ = A.pdf('h', lambda: pg.click('.pnpdf >> text=This page')); check('and one', n == 1, got); A.done('ways')

if __name__ == '__main__':
    P = dict(make=make, cuts=cuts, ways=ways)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
