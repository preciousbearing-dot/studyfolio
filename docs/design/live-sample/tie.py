import json,re,sys,difflib,wave,subprocess,numpy as np
from script import S
k=sys.argv[1]; TH=json.load(open('things.json')); W=json.load(open(k+'.words.json'))
w=wave.open(k+'.wav'); sr=w.getframerate(); r=w.readframes(1<<30); a=np.frombuffer(r[:len(r)//2*2],np.int16).astype(np.float32)
NUM='zero one two three four five six seven eight nine'.split(); BIG={'16':'sixteen','25':'twenty five','10':'ten'}
def norm(t):
    t=t.lower().replace('okay','ok'); t=re.sub(r'\d+',lambda m:' '+(BIG.get(m[0]) or ' '.join(NUM[int(c)] for c in m[0]))+' ',t); t=t.replace('²',' squared ').replace("'",''); t=re.sub(r'[^a-z ]',' ',t); return t.replace('equal ','equals ').split()
# script words, with the act each belongs to
A=[];acts=[];turns=[];page=None
for s in S:
    if s=='#': page=len(A); continue
    turns.append(len(A))
    for m in re.finditer(r'\{(\w):(\w+)\|([^}]*)\}|(<laugh>)|([^{<]+)',s[1]):
        if m[4]: acts.append(['L','',len(A)-1,len(A)]); continue
        n=norm(m[3] or m[5] or ''); 
        if m[1]: acts.append([m[1],m[2],len(A),len(A)+len(n)-1])
        A+=n
B=[];T=[]
for s,e,t in W:
    n=norm(t); 
    for i,x in enumerate(n): B.append(x);T.append((s+(e-s)*i/len(n),s+(e-s)*(i+1)/len(n)))
at=[None]*len(A)
for m in difflib.SequenceMatcher(None,A,B,autojunk=False).get_matching_blocks():
    for i in range(m.size): at[m.a+i]=T[m.b+i]
miss=[i for i,x in enumerate(at) if x is None]
i=0
while i<len(at):
    if at[i] is None:
        j=i
        while j<len(at) and at[j] is None: j+=1
        l=at[i-1][1] if i else 0; h=at[j][0] if j<len(at) else len(a)/sr
        for q in range(i,j): at[q]=(l+(h-l)*(q-i)/(j-i),l+(h-l)*(q-i+1)/(j-i))
        i=j
    else: i+=1
print(k,len(A),'words, not heard:',[A[i] for i in miss])
hop=sr//100; n=len(a)//hop; e=np.sqrt((a[:n*hop].reshape(-1,hop)**2).mean(1)); quiet=max(60,np.percentile(e,80)*.06)
def onset(i): # a word begins where the sound rises after the quietest place near it
    u,v=int(max(0,(at[i-1][1]-.12) if i else 0)*100),int((at[i][1]-.06)*100); x=v
    while x>u and e[x-1]<quiet*1.5: x-=1
    while x>u:
        if x-u>=12 and (e[x-12:x]<quiet*1.5).all(): return max(0,x/100-.03)
        x-=1
    t=at[i][0]; lo=max((at[i-1][0]+at[i-1][1])/2 if i else 0,t-.25); hi=min(t+.2,at[i][1]); p,q=int(lo*100),max(int(lo*100)+1,int(hi*100)); return (p+int(np.argmin(e[p:q])))/100
need=lambda c,id: {'w':TH[id]['len']/(170 if id[0]=='T' else 105 if TH[id]['pg']==0 else 112),'d':TH[id]['len']/210,'p':.8,'o':.75,'u':.5,'v':.45,'s':.75}[c]
def far(x,y): b,c=TH[x]['box'],TH[y]['box']; return min(.6,.12+.0011*(abs(b[2]-c[0])+abs(b[3]-c[3])))
out=[];add=0;ins=[];prev=None;laughs=[];page_wait=True
for c,id,i,j in acts:
    if c=='L':
        if i<0 or j>=len(A): p,q=((0,at[0][0]) if i<0 else (at[i][1],len(a)/sr))
        else: p,q=at[i][1],at[j][0]
        s=e[int(p*100):int(q*100)]; loud=np.where(s>quiet*2)[0]; print('  laugh gap %.2f-%.2f loud %d ms'%(p,q,len(loud)*10)); laughs.append([p+add,q+add,j]); continue
    if prev and page_wait and TH[prev[1]]['pg']!=TH[id]['pg']:
        s0=onset(page); g=1.15-(s0+add-prev[3])
        if g>0: ins.append((s0,g)); add+=g
        page_wait=False
    s=onset(i); t=s+add; ready=0
    if prev:
        ready=prev[3]+far(prev[1],id)
        if TH[prev[1]]['pg']!=TH[id]['pg']: ready=prev[3]+1.3
    if t<ready-.06:
        g=ready-.06-t; ins.append((s,g)); add+=g; t+=g
    m=need(c,id); t1=max(at[j][1]+add if c in 'wds' else 0,t+m)
    if c=='w': t1=min(t1,t+max(m*1.7,m+.35))
    if c=='d': t1=min(t1,t+m*2.2)
    if c=='s': t1=min(t1,t+1.5)
    prev=[c,id,t,t1]; out.append(prev)
# the new page: after the last act of the first one, before she speaks of it
def shift(t): return t+sum(g for s,g in ins if s<=t+1e-6)
ps=shift(at[page][0]); last=max(o[3] for o in out if TH[o[1]]['pg']==0); 
if ps-last<1: raise SystemExit('no room to turn the page %.2f'%(ps-last))
turn=max(last+.55,ps-.45)
# the sound, with the small waits put in
P=[];x=0;f=int(sr*.012)
def seg(u,v):
    z=a[u:v].copy(); q=min(f,len(z)//2); 
    if q: z[:q]*=np.linspace(0,1,q) if u else 1; z[-q:]*=np.linspace(1,0,q)
    return z
for s,g in ins: y=int(s*sr); P+=[seg(x,y),np.zeros(int(g*sr),np.float32)]; x=y
P.append(seg(x,len(a))); P.append(np.zeros(int(1.2*sr),np.float32)); o=np.concatenate(P); W2=wave.open(k+'.tied.wav','wb'); W2.setparams((1,2,sr,0,'NONE','')); W2.writeframes(np.clip(o,-32768,32767).astype(np.int16).tobytes()); W2.close()
subprocess.run(['ffmpeg','-v','error','-y','-i',k+'.tied.wav','-b:a','64k','-ac','1',f'site/{k}.mp3'],check=True)
h=sr//30; env=np.sqrt((o[:len(o)//h*h].reshape(-1,h)**2).mean(1)); env=np.convolve(env/np.percentile(env,96),[.2,.6,.2],'same').clip(0,1.2)
lines=[]; q=[re.sub(r'<\w+> ?','',re.sub(r'\{[^|]*\|([^}]*)\}',r'\1',s[1])).strip() for s in S if s!='#']
for u,t in zip(turns,q): lines.append([round(shift(at[u][0])-.05,2),t])
json.dump({'acts':[[c,i,round(u,3),round(v,3)] for c,i,u,v in out],'turn':round(turn,2),'end':round(len(o)/sr-.05,2),'env':[round(float(v),2) for v in env],'laughs':[[round(p,2),round(q,2)] for p,q,_ in laughs],'lines':lines},open(f'site/{k}.json','w'),separators=(',',':'),ensure_ascii=False)
print('  length %.0f s, waits put in: %d, together %.1f s, longest %.2f s; page turns at %.1f'%(len(o)/sr,len(ins),add,max(g for _,g in ins),turn)); print('  ',' '.join('%s%s@%.1f-%.1f'%tuple(x) for x in out))
