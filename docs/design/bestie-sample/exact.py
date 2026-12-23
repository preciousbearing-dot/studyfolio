import json,re,difflib,subprocess
W=json.load(open('part1_A.words.json'));C=json.load(open('part1_A.cuts.json'));L=json.load(open('lines.json'))
import wave,numpy as np
w=wave.open('part1_A.wav');sr=w.getframerate();r=w.readframes(1<<30);a=np.frombuffer(r[:len(r)//2*2],np.int16).astype(float);h=sr//50;e=np.sqrt((a[:len(a)//h*h].reshape(-1,h)**2).mean(1));T=len(a)/sr
N=lambda t:re.sub(r'[^a-z0-9]','',t.lower());A=[(N(x),k) for k,t in enumerate(L) for x in re.split(r'[\s-]+',t) if N(x)];B=[N(x[2]) for x in W];at={}
for m in difflib.SequenceMatcher(None,[x for x,_ in A],B,autojunk=False).get_matching_blocks():
    for i in range(m.size): at.setdefault(A[m.a+i][1],[]).append(W[m.b+i])
q=e<max(60,np.percentile(e,75)*0.04);X=[0.]
for k in range(len(L)-1):
    lo,hi=at[k][-1][0],at[k+1][0][1]; best=(0,None);i=int(lo*50)
    while i<int(hi*50):
        if q[i]:
            j=i
            while j<int(hi*50) and q[j]: j+=1
            if j-i>best[0]: best=(j-i,(i+j)/2/50)
            i=j
        else: i+=1
    X.append(best[1]); 
    if abs(best[1]-C[k][1])>.4: print('moved',k,C[k][1],'->',best[1],'pause',best[0]*.02,'|',W[at[k][-1] in W and W.index(at[k][-1])][2],'/',at[k+1][0][2])
X.append(T)
# trim silence at both ends of each piece, keep a breath
P=[]
for x,y in zip(X,X[1:]):
    i,j=int(x*50),min(int(y*50),len(q)-1)
    while i<j and q[i]: i+=1
    while j>i and q[j]: j-=1
    P.append([round(max(x,i/50-.12),2),round(min(y,j/50+.3),2)])
json.dump(P,open('pieces.json','w'));print(len(P),'speech %.0f s'%sum(b-a for a,b in P),P[:4])
