# the finished sound is listened to again: is each act where its words are?
import json,re,sys,difflib,subprocess,numpy as np
sys.argv=[sys.argv[0]]
exec(open('hear.py').read().split('PR=')[0]); PR=re.search(r'PR="([^"]*)"',open('hear.py').read())[1]
src=open('tie.py').read(); g={'json':json,'re':re,'S':__import__('script').S}
exec("NUM="+src.split('NUM=')[1].split('B=[];T=[]')[0].replace("if m[4]: acts.append(['L','',len(A)-1,len(A)]); continue","if m[4]: continue"),g)
for k in 'DEF':
    seg,_=m.transcribe(pcm(k+'.tied.wav'),word_timestamps=True,condition_on_previous_text=False,initial_prompt=PR,beam_size=1); B=[];T=[]
    for s in seg:
        for w in s.words:
            n=g['norm'](w.word)
            for i,x in enumerate(n): B.append(x);T.append((w.start,w.end) if len(n)==1 or i==0 else (w.start+(w.end-w.start)*i/len(n),w.end))
    at={}; X=pcm(k+'.tied.wav'); E=np.sqrt((X[:len(X)//160*160].reshape(-1,160)**2).mean(1)); Q=max(60/32768,np.percentile(E,80)*.06)*1.5
    def true(s,e):
        x=int((e-.05)*100); u=int(s*100)
        while x>u:
            if x-u>=12 and (E[x-12:x]<Q).all(): return x/100
            x-=1
        return s
    for q in difflib.SequenceMatcher(None,g['A'],B,autojunk=False).get_matching_blocks():
        for i in range(q.size): at[q.a+i]=true(*T[q.b+i])
    J=json.load(open(f'site/{k}.json'))['acts']; d=[(a[2]-at[p[2]],a[0]+a[1]) for a,p in zip(J,g['acts']) if p[2] in at]; v=np.array([x for x,_ in d]); print(k,len(d),'of',len(J),'median %.2f, 90%% within %.2f s'%(np.median(v),np.percentile(abs(v),90)),'far:',[(n,round(float(x),2)) for x,n in d if abs(x)>.45])
