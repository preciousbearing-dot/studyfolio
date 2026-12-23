import sys,json,base64,time
from g import call
src,voice,out,style=sys.argv[1:5]; L=json.load(open(src)); vid=json.load(open(f'voice_{voice}.json'))['id']
body={'model':'gemini-3.8-flash-tts','input':[{'type':'user_input','content':[{'type':'text','text':t+' <long pause>','annotations':[dict({'type':'speech_metadata'},**({'style':style} if style else {}))]} for t in L]}],
 'response_format':{'type':'audio'},'generation_config':{'speech_config':[{'voice':vid}]}}
t=time.time(); c,r=call('interactions',body,560)
if c!=200: print(out,c,r); sys.exit(1)
d=[p['data'] for s in r.get('steps',[]) for p in (s.get('content') or []) if p.get('data')]
open(out,'wb').write(base64.b64decode(d[0])); print(out,'audio blocks',len(d),'took %.0f s'%(time.time()-t),r.get('usage'))
