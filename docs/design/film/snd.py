import numpy as np,subprocess,sys
sr=48000;N=int(59.8*sr);rng=np.random.default_rng(4);T='/home/user/studyfolio-topics/classes/'
from scipy import signal
from scipy.io import wavfile
def rd(f,a,b):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-to',str(b),'-i',T+f,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout,np.float32).astype(float).copy();k=int(.02*sr);x[:k]*=np.linspace(0,1,k);x[-3*k:]*=np.linspace(1,0,3*k);return x
V=np.zeros(N)
for f,a,b,t in[('bearings/journeys.ogg',140.02,143.70,.5),('bearings/journeys.ogg',143.72,145.42,4.36),('bearings/journeys.ogg',8.76,14.98,6.6),('bearings/journeys.ogg',16.96,20.62,13.2),('bearings/journeys.ogg',40.18,42.18,18.0+.83),('bearings/journeys.ogg',46.88,49.1,21.02),
 ('probability/likely.ogg',0,1.5,23.25),('probability/likely.ogg',6.15,10.1,24.65),('solids/cones.ogg',20.42,25.0,28.77),('linear-equations/what.ogg',23.85,29.08,33.25)]:
    x=rd(f,a,b);e=np.sqrt(np.convolve(x**2,np.ones(960)/960,'same'));x*=.09/np.sqrt((x[e>.02]**2).mean());i=int(t*sr);V[i:i+len(x)]+=x[:N-i]
b,a=signal.butter(2,85/(sr/2),'high');V=signal.lfilter(b,a,V)
env=np.sqrt(signal.lfilter([1-np.exp(-1/(.03*sr))],[1,-np.exp(-1/(.03*sr))],V**2)+1e-9);g=np.minimum(1,(.11/np.maximum(env,1e-4))**.45);V=V*g;V/=abs(V).max()
L=np.zeros((N,2));Wt=np.zeros((N,2)) # dry, to the room
def put(x,t,v=1,pan=0,wet=.25):
    i=int(t*sr)
    if i<0 or i>=N:return
    x=x[:N-i];l,r=np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4);L[i:i+len(x),0]+=x*l*v;L[i:i+len(x),1]+=x*r*v;Wt[i:i+len(x),0]+=x*l*v*wet;Wt[i:i+len(x),1]+=x*r*v*wet
f0=lambda m:440*2**((m-69)/12)
tt=lambda d:np.arange(int(d*sr))/sr
def pluck(m,d=1.6,br=1):
    t=tt(d);f=f0(m);return (np.sin(2*np.pi*f*t)*np.exp(-t*3.2)+.28*br*np.sin(2*np.pi*f*2.005*t)*np.exp(-t*6)+.22*br*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*26)+.05*rng.normal(size=len(t))*np.exp(-t*260))*np.minimum(1,t/.0015)
def pad(ms,d,br=900):
    t=tt(d+1.6);o=np.zeros((len(t),2))
    for m in ms:
        for k,dt in enumerate((-.055,-.02,.018,.06)):
            f=f0(m+dt);x=2*((f*t+rng.random())%1)-1;o[:,k%2]+=x
    b,a=signal.butter(3,br/(sr/2));o=signal.lfilter(b,a,o,axis=0);e=np.minimum(1,t/1.3)*np.minimum(1,np.maximum(0,(d+1.6-t)/1.6));return o*e[:,None]/len(ms)
def padat(ms,t0,d,v,br=900):
    x=pad(ms,d,br);i=int(t0*sr);x=x[:N-i];L[i:i+len(x)]+=x*v;Wt[i:i+len(x)]+=x*v*.4
def kick(v=1):
    t=tt(.42);f=46+95*np.exp(-t*34);return np.tanh(1.7*np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*8.5))*v
def log(m):  # a log drum
    t=tt(.7);f=f0(m)*(1+.55*np.exp(-t*30));return np.tanh(2.2*np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*5.2))*np.minimum(1,t/.003)
def shak(d=.07):
    x=rng.normal(size=int(d*sr));b,a=signal.butter(2,[5200/(sr/2),13500/(sr/2)],'band');return signal.lfilter(b,a,x)*np.sin(np.pi*np.linspace(0,1,len(x)))**1.4
def rim():
    t=tt(.09);return (np.sin(2*np.pi*1680*t)+.6*np.sin(2*np.pi*2510*t))*np.exp(-t*85)
def clap():
    x=rng.normal(size=int(.28*sr));t=tt(.28);b,a=signal.butter(2,[900/(sr/2),5200/(sr/2)],'band');e=np.exp(-t*22)+sum(.9*np.exp(-abs(t-k)*380) for k in(.0,.011,.021));return signal.lfilter(b,a,x)*e
def whoosh(d,up=True):
    x=rng.normal(size=int(d*sr));t=np.linspace(0,1,len(x));o=np.zeros(len(x));n=24;sg=len(x)//n
    for k in range(n):
        c=300*(18**(k/n if up else 1-k/n));b,a=signal.butter(2,[c*.7/(sr/2),min(.98,c*1.5/(sr/2))],'band');y=signal.lfilter(b,a,x);w=np.interp(np.arange(len(x)),[(k-1)*sg,k*sg+sg//2,(k+2)*sg],[0,1,0]);o+=y*w
    return o*(t**2 if up else (1-t)**2)
# the sea under the night
x=rng.normal(size=(N,2));b,a=signal.butter(2,[140/(sr/2),900/(sr/2)],'band');sea=signal.lfilter(b,a,x,axis=0);t=np.arange(N)/sr;sw=(.55+.45*np.sin(2*np.pi*t/6.3))*(.7+.3*np.sin(2*np.pi*t/3.9+1));sg=np.interp(t,[0,.8,16.4,18,23.2,23.6,54.9,56,58.8,59.6],[0,1,1,.45,.35,0,0,.9,.8,0]);L+=sea*(sw*sg)[:,None]*.16
G=.25-0 # the grid: beats at 23.25 + k/2
B=.5;BAR=2.0;start=23.25
ch={'Bm':[47,54,57,61,66],'G':[43,54,59,62,66],'D':[50,57,61,64,69],'A':[45,52,59,61,64],'Em':[40,55,59,62,66]}
padat([35,47,54,61],.0,6.4,.055,420)
padat([47,54,61,66],6.0,4.2,.075,900);padat([43,54,59,66],10.0,3.2,.08,1000);padat([50,57,64,69],13.25,4,.09,1400);padat([45,57,61,64],17.25,2,.075,1100);padat([43,54,59,62,69],19.25,4,.08,1300)
# few notes at night, more with the light
for t0,m,v in[(.55,66,.16),(1.6,61,.12),(2.9,57,.12),(4.35,66,.17),(4.85,73,.14)]:put(pluck(m,2.6,.5),t0,v,rng.uniform(-.4,.4),.7)
seq1=[66,73,69,61,66,74,73,69]
for i in range(int((13.25-6.75)/.25)):
    t0=6.75+i*.25;put(pluck(seq1[i%8]-(0 if t0<10 else (2 if i%8==1 else 0)),1.3,.6),t0,.045+.05*(i/26),(-1)**i*.45,.55)
for i in range(13):
    if i%2==0:put(kick(),6.75+i*.5,.20+.015*i,0,.05)
# the counter: a soft tick for each five degrees (turn 7.5 to 10.15)
def inv(p):
    a,b=0,1
    for _ in range(40):
        m=(a+b)/2;a,b=(m,b) if m**3*(m*(m*6-15)+10)<p else (a,m)
    return a
for d in range(5,41,5):put(rim(),7.5+2.65*inv(min(.9995,d/40)),.10 if d<40 else .22,.2,.5)
t=tt(2.2);boom=np.sin(2*np.pi*np.cumsum(38+30*np.exp(-t*9))/sr)*np.exp(-t*2.3)
put(boom,10.15,.40,0,.3);put(whoosh(1.2),11.95,.28,0,.4);put(boom,13.25,.45,0,.3);put(whoosh(1.1),15.35,.2,0,.4);put(whoosh(.8,False),16.45,.18,.2,.4)
bars=[('D',13.25),('A',15.25),('Bm',17.25),('G',19.25),('G',21.25)]
arp=[0,2,4,3,1,4,2,3]
for c,t0 in bars:
    for i in range(8):put(pluck(ch[c][arp[i]]+12,1.3,.8),t0+i*.25,.075,(-1)**i*.45,.5)
    for i in range(4):put(kick(),t0+i*.5,.26,0,.05)
    for i in range(16):
        if t0+i*.125<22.7:put(shak(),t0+i*.125+(.018 if i%2 else 0),.05 if i%4==2 else .025,.3,.15)
put(whoosh(1.0),22.25,.42,0,.4)
# the beat: 23.25 to 55.25
prog=['Bm','G','D','A']*5;logp=[(0,0),(.75,0),(1.25,7),(1.5,5),(1.75,0)]
t0=23.25;k=0
while t0<55.2:
    c=ch[prog[k%16]];soft=38.75<=t0<40.7;v=.8 if t0<38.75 else 1
    padat(c[1:],t0,min(2.0,55.25-t0),.050 if not soft else .075,1500)
    for i in range(4):
        if t0+i*.5<55.2:put(kick(),t0+i*.5,.42*v,0,.04)
    for i in(1,3):
        if t0+i*.5<55.2:put(clap(),t0+i*.5,.10*v,0,.35)
    for i in range(16):
        if t0+i*.125<55.2:put(shak(),t0+i*.125+(.018 if i%2 else 0),(.085 if i%4==2 else .04)*v,.35 if i%2 else -.2,.15)
    for q in(0,.375,.75,1.25,1.5):
        if t0+q<55.2:put(rim(),t0+q,.055*v,-.4,.3)
    for q,n in logp:
        if t0+q<55.2:put(log(c[0]-(0 if c[0]<46 else 12)+n),t0+q,.30*v,0,.08)
    for i in range(8):
        if t0+i*.25<55.2:put(pluck(c[arp[(i+k)%8]]+12,1.2,1),t0+i*.25,(.07 if t0<38.75 else .115),(-1)**i*.5,.4)
    if t0>=38.75:
        for q,n in((0,4),(.75,3),(1.0,4),(1.5,2)):
            if t0+q<55.2:put(pluck(c[n]+24,1.6,.7),t0+q,.10,.1,.6)
    t0+=2;k+=1
for c in(28.75,33.25,38.75,43.25,48.25,50.75,53.0):put(whoosh(.55),c-.5,.26,0,.35);put(boom[:int(1.0*sr)],c,.28,0,.2)
put(whoosh(.9),54.4,.4,0,.4)
# marks on the page: two ticks and a low note for the line that went wrong
put(pluck(81,.8,.6),49.0,.16,-.2,.5);put(pluck(85,.8,.6),49.15,.16,.1,.5);put(log(45),49.4,.22,0,.3)
for q in(43.5,43.75,44.25,44.75,45.25,45.5,45.75,46.0):put(rim(),q,.07,.3,.4)
# home
padat([38,50,57,64,66,69],55.25,3.4,.24,1700);put(boom,55.25,.75,0,.4)
for i,m in enumerate([62,69,74,78,81]):put(pluck(m,3,.7),55.3+i*.16,.36,(-1)**i*.35,.8)
for i,m in enumerate([78,74,69]):put(pluck(m,3,.5),57.05+i*.4,.24,(-1)**i*.35,.8)
# the room, for music and a breath of it for her
n=int(2.3*sr);ir=rng.normal(size=(n,2))*np.exp(-np.arange(n)/sr*2.9)[:,None];b,a=signal.butter(1,[250/(sr/2),5200/(sr/2)],'band');ir=signal.lfilter(b,a,ir,axis=0);ir/=np.sqrt((ir**2).sum(0))
M=L+np.stack([signal.fftconvolve(Wt[:,i],ir[:,i])[:N] for i in(0,1)],1)*.9
act=np.convolve((abs(V)>.03).astype(float),np.ones(int(.12*sr)),'same')>0;du=np.where(act,.40,1.0);k=np.exp(-1/(.09*sr));du=signal.filtfilt([1-k],[1,-k],du);tx=np.arange(N)/sr;du=np.where((tx>23.2)&(tx<38.75),du**1.75,du);M*=du[:,None]
M/=np.percentile(abs(M),99.9)/.62;ir2=ir[:int(.7*sr)]*np.exp(-np.arange(int(.7*sr))/sr*5)[:,None]
VV=np.stack([V+signal.fftconvolve(V,ir2[:,i])[:N]*.07 for i in(0,1)],1)*.80
O=np.tanh((M*.62+VV)*1.05);fade=np.interp(np.arange(N)/sr,[0,58.8,59.6],[1,1,0]);O*=fade[:,None];wavfile.write('mix_raw.wav',sr,(O*.95*32767).astype(np.int16));a=act[:N];print('voice over music, dB',[round(20*np.log10(np.sqrt((VV[int(p*sr):int(q*sr)]**2).mean())/np.sqrt(((M*.62)[int(p*sr):int(q*sr)]**2).mean())),1) for p,q in((.6,4),(6.7,12.5),(13.3,16.7),(18.9,20.7),(21.1,23),(23.3,24.5),(24.8,25.8),(27.8,28.4),(29,32),(35.7,38.6))]);wavfile.write('voice.wav',sr,(V*.8*32767).astype(np.int16))
