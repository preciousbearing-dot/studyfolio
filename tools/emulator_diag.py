"""Temporary (26 Dec 2026): why does the emulator freeze when the Library is shown? One way of drawing it per run: emulator_diag.py <apk> <app> <out> <way>"""
import pathlib, subprocess, sys, time
WAY = sys.argv.pop(4)
src = (pathlib.Path(__file__).parent / 'emulator_check.py').read_text(); out0 = pathlib.Path(sys.argv[3]); out0.mkdir(parents=True, exist_ok=True)
subprocess.Popen(['adb', 'logcat', '-b', 'all'], stdout=open(out0 / 'live.txt', 'w'), stderr=subprocess.STDOUT)
exec(compile(src[:src.index('\nif True:\n')], 'emulator_check.py', 'exec'))
ev = pg.evaluate; enter(pg, 30000); q = "[...document.querySelectorAll('#shell %s')].find(e=>e.textContent.trim().startsWith('%s')).click()"
ev("SAFE_API.loadTestBook()"); until(pg, "S.screen==='book2' && !!document.querySelector('#page .blk')", 20000); time.sleep(1.5); ev("closeBook()"); time.sleep(2)
css = {'plain': '', 'noshadow': '.sh-library *{box-shadow:none!important}', 'nocovers': '.sh-books{visibility:hidden!important}', 'nofilter': '#shell *{filter:none!important;backdrop-filter:none!important;-webkit-mask:none!important;mask:none!important}', 'noamani': '#shell .am-fab,.am-call{display:none!important}', 'nogradient': '.sh-library .sh-niche,.sh-library .sh-plank,.sh-library .sh-niche::before,.sh-library .vb::after{background:none!important}'}
if WAY in css: ev("(()=>{const s=new CSSStyleSheet();s.replaceSync(%r);document.adoptedStyleSheets=[...document.adoptedStyleSheets,s]})()" % css[WAY])
pdf = b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>endobj\ntrailer<</Root 1 0 R>>\n'
import base64
ev("(async()=>{await import('./js/papers.js');const n=Capacitor.Plugins.StudyFolioPapers,r=await n.put({id:'femulator1',name:'Past questions.pdf',data:'%s'});DATA.files=[{id:'femulator1',name:'Past questions',kind:r.kind,pages:r.pages,bytes:r.bytes,at:Date.now(),page:0}]})()" % base64.b64encode(pdf).decode())
shot('a_home'); print('home', flush=True)
ev(q % ('.sh-tab', 'Library')); print('library asked for', flush=True)
for i in range(6): time.sleep(1); print('library', i + 1, ev("document.querySelectorAll('.sh-alcove').length"), flush=True)
shot('b_library'); check('the Library lives ' + WAY, (out / 'b_library.png').stat().st_size > 1000)
ev(q % ('[role=tab]', 'Files')); print('files asked for', flush=True)
for i in range(5): time.sleep(1); print('files', i + 1, ev("document.querySelectorAll('.sh-fopen').length"), flush=True)
shot('c_files'); check('the Files side lives ' + WAY, (out / 'c_files.png').stat().st_size > 1000)
ev("document.querySelector('.sh-fopen').click()")
for i in range(5): time.sleep(1); print('file', i + 1, ev("document.querySelectorAll('.sh-leaf img').length"), flush=True)
shot('d_file'); check('the file is open ' + WAY, ev("document.querySelectorAll('.sh-leaf img').length") >= 1 and (out / 'd_file.png').stat().st_size > 1000)
sys.exit(1 if fails else 0)
