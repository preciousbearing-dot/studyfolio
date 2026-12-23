import sys,re,json,base64,time
sys.path[:0]=['.','live']
from g import call
from script import S
k=sys.argv[1]; vid=json.load(open(f'voice_{k}.json'))['id']; T=[x for x in S if x!='#']
plain=lambda t:re.sub(r'\{[^|]*\|([^}]*)\}',r'\1',t)
base='a 20 year old bestie studying beside her friend; knows this fully, confident, sweet, smiling; '
body={'model':'gemini-3.8-flash-tts','input':[{'type':'user_input','content':[{'type':'text','text':plain(t)+' <short pause>','annotations':[{'type':'speech_metadata','style':base+s}]} for s,t in T]}],'response_format':{'type':'audio'},'generation_config':{'speech_config':[{'voice':vid}]}}
t=time.time(); c,r=call('interactions',body,560)
if c!=200: print(k,c,r); sys.exit(1)
d=[p['data'] for s in r.get('steps',[]) for p in (s.get('content') or []) if p.get('data')]
open(f'live/{k}.wav','wb').write(base64.b64decode(d[0])); print(k,len(d),'took %.0f s'%(time.time()-t),r.get('usage',{}).get('total_output_tokens'))
