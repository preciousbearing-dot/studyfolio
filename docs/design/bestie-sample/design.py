from g import call
import base64,json,sys
D={
'A':"A lively, warm Nigerian woman of 23 from Lagos, speaking natural Nigerian English with a clear Nigerian accent and rhythm. Your best friend: soft, sweet, playful, a smile in her voice, gently teasing.",
'B':"A soft-spoken young Nigerian woman of 22 with an unmistakable Nigerian English accent, West African intonation and easy Pidgin. Intimate, caring and cheerful, like a bestie sitting beside you explaining something.",
'C':"A bright, expressive Nigerian university student, female, 21, Yoruba-influenced Nigerian English accent, medium-high pitch, clear diction, warm and funny, talking to her closest friend.",
}
k=sys.argv[1]
c,r=call('voices',{'store':True,'voice':{'model':'gemini-3.8-flash-tts','type':'prompted','display_name':'Amani bestie '+k,'gender':'female','language_code':'en-NG','prompted':{'input':D[k]}}})
if c!=200:
    print(k,c,r)
    if 'language' in r:
        c,r=call('voices',{'store':True,'voice':{'model':'gemini-3.8-flash-tts','type':'prompted','display_name':'Amani bestie '+k,'gender':'female','prompted':{'input':D[k]}}}); print(k,c,r if c!=200 else 'without language')
if c==200:
    a=r.get('sample_audio') or {}
    if a.get('data'): open(f'design_{k}.wav','wb').write(base64.b64decode(a['data']))
    json.dump({x:r[x] for x in r if x!='sample_audio'},open(f'voice_{k}.json','w')); print(k,{x:r[x] for x in r if x not in('sample_audio','prompted')})
