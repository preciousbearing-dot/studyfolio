import sys,json,re; sys.path.insert(0,'.')
from g import call
from concurrent.futures import ThreadPoolExecutor as P
RULE='''You write what a brilliant 20 year old Nigerian girl says while she teaches her best friend one maths problem, writing with a pen as she talks. She is warm, sure of herself, clear, a little playful. Good English, a light Nigerian touch.
Answer with JSON only: {"steps":[{"say":"...","write":"...","rough":"...","point":"..."}]}
say: one or two short spoken sentences. Every number and sign in words, never symbols: "two x plus one equals seven".
write: (only if she writes a main line in this step) the whole new line, like 2x+1=7 or x^2+5x+6=0 or (x+2)(x+3)=0 or x=-2 or x=-3. The say of that step must read the line aloud from left to right.
rough: (only if there is side working) one small sum, like 7-1=6. The say of that step must read it aloud.
point: (only if she talks about something already written) that piece exactly as it was written, like +1.
Leave out what is not used. Show every bit of working. Never skip a line. 10 to 16 steps. Say why, find the place people get wrong, and check the answer at the end in rough.
Problem: '''
Q={'fac':'Solve x^2+7x+12=0 by factors.','sim':'Solve 3(x-4)=2x+5.','pct':'A shirt costs 8000 naira. It is sold at 15 percent discount. Find the selling price. Use S for the selling price, and start the main lines with S=8000-15/100*8000.'}
M=['gemma-4-26b-a4b-it','gemini-3.5-flash-lite','gemini-3.8-flash']
def one(a):
    m,q=a; c,r=call(f'models/{m}:generateContent',{'contents':[{'parts':[{'text':RULE+Q[q]}]}]},170); t=''
    if c==200: t=''.join(p.get('text','') for p in r['candidates'][0]['content'].get('parts',[]) if not p.get('thought'))
    try: d=json.loads(t[t.index('{'):t.rindex('}')+1])
    except Exception as e: d={'bad':str(r)[:200] if c!=200 else t[:200]}
    return f'{m}|{q}',d
json.dump(dict(P(9).map(one,[(m,q) for m in M for q in Q])),open('free/out.json','w'),indent=1)
