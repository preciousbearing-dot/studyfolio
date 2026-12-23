import sys,json,re; sys.path.insert(0,'.')
from g import call
from concurrent.futures import ThreadPoolExecutor as P
K={'fac':[['w','x^2+7x+12=0','the question'],['r','3×4=12','two numbers that multiply to 12'],['r','3+4=7','the same two add up to 7'],['w','x^2+3x+4x+12=0','7x is split into 3x and 4x'],['w','x(x+3)+4(x+3)=0','take out what is common in each pair'],['p','(x+3)','the same bracket came twice'],['w','(x+3)(x+4)=0','take the common bracket out'],['w','x+3=0 or x+4=0','a product is zero only when one of them is zero'],['w','x=-3 or x=-4','the answers; people forget the minus'],['r','9-21+12=0','check: put -3 back']],
'sim':[['w','3(x-4)=2x+5','the question'],['p','-4','the 3 must multiply this too; the usual mistake'],['r','3×4=12','so the 4 becomes 12'],['w','3x-12=2x+5','bracket opened'],['w','3x-2x=5+12','x terms to one side, numbers to the other; signs change'],['w','x=17','the answer'],['r','3×13=39','check the left: 17-4 is 13'],['r','34+5=39','check the right']],
'pct':[['w','S=8000-15/100×8000','selling price is the cost minus the discount'],['r','8000/100=80','one percent of the price'],['r','15×80=1200','fifteen of them'],['w','S=8000-1200','take the discount away; people stop at 1200'],['w','S=6800','the answer'],['r','6800+1200=8000','check']]}
RULE='''You give the voice of a brilliant 20 year old Nigerian girl teaching her best friend one maths problem while her pen moves. Warm, sure of herself, clear, playful now and then. Good English; at most two light Nigerian touches in all (like "abi?" or "o"). No proverbs, no food, no religion, no "my dear".
Below is the working, numbered. For each number write one entry: what she says BEFORE she writes it, and what she says AFTER. The app itself reads the working aloud between them, so never read the line yourself. "before" leads into it: why we do this now. "after" is short, or empty: what to notice, or the trap. Use plain words, no symbols and no digits. Do not bring in any number that is not in the working so far. One entry anywhere may start with <laugh>.
JSON only: {"steps":[{"n":1,"before":"...","after":"..."}]}
Working:
'''
M=['gemini-3.1-flash-lite','gemini-3.5-flash-lite']
kind={'w':'she writes','r':'rough work at the side','p':'she points at'}
def one(a):
    m,q=a; body=RULE+'\n'.join(f'{i+1}. {kind[k]}: {l}   ({w})' for i,(k,l,w) in enumerate(K[q])); c,r=call(f'models/{m}:generateContent',{'contents':[{'parts':[{'text':body}]}]},50); t=''
    if c==200: t=''.join(p.get('text','') for p in r['candidates'][0]['content'].get('parts',[]) if not p.get('thought'))
    try: d=json.loads(t[t.index('{'):t.rindex('}')+1])
    except Exception: d={'bad':str(r)[:120] if c!=200 else t[:200]}
    return f'{m}|{q}',d
o=dict(P(6).map(one,[(m,q) for m in M for q in K])); json.dump({'K':K,'o':o},open('free/out2.json','w'),indent=1)
