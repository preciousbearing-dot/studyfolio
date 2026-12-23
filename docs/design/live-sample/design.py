from g import call
import base64,json,sys
D={
'A':"A lively, warm Nigerian woman of 23 from Lagos, speaking natural Nigerian English with a clear Nigerian accent and rhythm. Your best friend: soft, sweet, playful, a smile in her voice, gently teasing.",
'B':"A soft-spoken young Nigerian woman of 22 with an unmistakable Nigerian English accent, West African intonation and easy Pidgin. Intimate, caring and cheerful, like a bestie sitting beside you explaining something.",
'C':"A bright, expressive Nigerian university student, female, 21, Yoruba-influenced Nigerian English accent, medium-high pitch, clear diction, warm and funny, talking to her closest friend.",
'D':"A 20 year old Nigerian university student, female, young, sweet, clear and light voice with a natural smile in it. Educated, well-spoken Nigerian English, sound grammar and crisp diction, with a gentle but unmistakable Nigerian accent and West African melody. Soft-spoken and caring like a best friend sitting beside you. She knows the subject fully and is sure of herself; she explains with quiet excitement, never like a teacher or a presenter.",
'E':"A brilliant, sweet-voiced Nigerian girl of 21, soft-spoken, youthful and silky, medium-high pitch. She speaks good English with a warm Nigerian accent that she leans into playfully now and then. Intimate and cheerful, a study partner and bestie who is certain of what she is explaining and enjoys convincing you, with small giggles.",
'F':"A young Nigerian woman of 20 from Abuja, tender, musical, honeyed voice, bright and girlish but intelligent and composed. Polished Nigerian English, clearly Nigerian in rhythm and vowels, never foreign. Close, friendly, lively; speaks to one friend, confident and persuasive, smiling as she talks.",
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
