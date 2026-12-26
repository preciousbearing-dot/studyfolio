import numpy as np,subprocess,sys
sr=48000;N=int(68.4*sr);rng=np.random.default_rng(4);T='/home/user/studyfolio-topics/classes/'
from scipy import signal
from scipy.io import wavfile
def rd(f,a,b):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-to',str(b),'-i',(T+f if f[0]!='/' else f),'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout,np.float32).astype(float).copy();k=int(.02*sr);x[:k]*=np.linspace(0,1,k);x[-3*k:]*=np.linspace(1,0,3*k);return x
V=np.zeros(N)
for f,a,b,t in[('bearings/journeys.ogg',140.02,143.70,.5),('bearings/journeys.ogg',143.72,145.42,4.36),('bearings/journeys.ogg',8.76,14.98,6.6),('bearings/journeys.ogg',16.96,20.62,13.2),('bearings/journeys.ogg',40.18,42.18,18.0+.83),('bearings/journeys.ogg',46.88,49.1,21.02),
 ('probability/likely.ogg',0,1.5,23.25),('probability/likely.ogg',6.15,10.1,24.65),('solids/cones.ogg',20.42,25.0,28.77),('linear-equations/what.ogg',23.85,29.08,33.25),
 ('/home/user/studyfolio/src/voice/basic/signs.ogg',75.02,76.2,39.7),('indices/divide.ogg',55.36,56.95,46.1),('indices/divide.ogg',135.25,136.6,51.95),('indices/what.ogg',174.14,175.2,59.95),('indices/what.ogg',91.85,92.55,65.1)]:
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
x=rng.normal(size=(N,2));b,a=signal.butter(2,[140/(sr/2),900/(sr/2)],'band');sea=signal.lfilter(b,a,x,axis=0);t=np.arange(N)/sr;sw=(.55+.45*np.sin(2*np.pi*t/6.3))*(.7+.3*np.sin(2*np.pi*t/3.9+1));sg=np.interp(t,[0,.8,16.4,18,23.2,23.6,62.4,63.5,67,68],[0,1,1,.45,.35,0,0,.9,.8,0]);L+=sea*(sw*sg)[:,None]*.16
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
while t0<62.4:
    c=ch[prog[k%16]];v=.8 if t0<38.75 else 1;end=62.5
    quiet=lambda x:42.2<=x<45.2  # the keys are heard here, the beat steps back
    padat(c[1:],t0,min(2.0,62.75-t0),.052,1500 if not quiet(t0+.6) else 700)
    for i in range(4):
        x=t0+i*.5
        if x<end and not quiet(x):put(kick(),x,.42*v,0,.04)
    for i in(1,3):
        x=t0+i*.5
        if x<end and not quiet(x):put(clap(),x,.10*v,0,.35)
    for i in range(16):
        x=t0+i*.125
        if x<end and not quiet(x):put(shak(),x+(.018 if i%2 else 0),(.085 if i%4==2 else .04)*v,.35 if i%2 else -.2,.15)
    for q in(0,.375,.75,1.25,1.5):
        if t0+q<end and not quiet(t0+q):put(rim(),t0+q,.05*v,-.4,.3)
    for q,n in logp:
        if t0+q<end and not quiet(t0+q):put(log(c[0]-(0 if c[0]<46 else 12)+n),t0+q,.30*v,0,.08)
    for i in range(8):
        x=t0+i*.25
        if x<end:put(pluck(c[arp[(i+k)%8]]+12,1.2,1),x,(.07 if x<38.75 else .105)*(.35 if quiet(x) else 1),(-1)**i*.5,.4)
    if t0>=38.75:
        for q,n in((0,4),(.75,3),(1.0,4),(1.5,2)):
            if t0+q<end and not quiet(t0+q):put(pluck(c[n]+24,1.6,.7),t0+q,.10,.1,.6)
    t0+=2;k+=1
# ---- what is seen is heard: recordings (Freesound, CC0) and metal made here ----
def fx(n,a=0,b=99,hp=0,rate=1.):
    import glob
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-to',str(b),'-i',(glob.glob('fx/'+n+'*')+glob.glob('fz/'+n+'*'))[0],'-f','f32le','-ac','1','-ar',str(int(sr/rate)),'-'],capture_output=True).stdout,np.float32).astype(float).copy()
    if hp:bb,aa=signal.butter(2,hp/(sr/2),'high');x=signal.lfilter(bb,aa,x)
    q=min(len(x)//2,int(.004*sr));x[:q]*=np.linspace(0,1,q);q=min(len(x)//3,int(.05*sr));x[-q:]*=np.linspace(1,0,q);return x/abs(x).max()
def peak(x):return int(np.argmax(np.convolve(abs(x),np.ones(480)/480,'same')))/sr
def hit(x,t,v,pan=0,wet=.2):put(x,t-peak(x),v,pan,wet)          # its loudest moment falls on t
def onsets(x,gap=.09):
    e=np.convolve(abs(x),np.ones(240)/240,'same');o=[];th=e.max()*.35;i=0
    while i<len(e):
        if e[i]>th:o.append(i);i+=int(gap*sr)
        else:i+=48
    return o
ty=fx('iphone-text-type',hp=250);taps=[]
for o in onsets(ty):
    x=ty[max(0,o-120):o+int(.07*sr)].copy();x*=np.exp(-np.arange(len(x))/sr*22);x[:60]*=np.linspace(0,1,60);taps.append(x/abs(x).max())
print('taps',len(taps));U1=fx('as-ui-pop-click-467951');TK=fx('button-tick',hp=300)
def from_on(x,d):
    o=onsets(x)[0];x=x[max(0,o-96):o+int(d*sr)].copy();x*=np.exp(-np.arange(len(x))/sr*9);x[:48]*=np.linspace(0,1,48);x[-400:]*=np.linspace(1,0,400);return x/abs(x).max()
MK=[from_on(fx(n,hp=110),.16) for n in('378084','570754','348238','378085')];LOW=from_on(fx('421582',hp=70),.16)
def key(t,v=.5,low=0,pan=0):
    q=tt(.09);f=(190 if low else 260)*(1+.05*rng.normal());body=np.sin(2*np.pi*f*q*(1+.25*np.exp(-q*90)))*np.exp(-q*(48 if low else 62))
    x=LOW if low else MK[rng.integers(3)];n=1+.05*rng.normal();x=np.interp(np.arange(0,len(x)-1,n),np.arange(len(x)),x)
    put(x,t,v*(.92+.16*rng.random()),pan,.14);put(body,t,v*.42,pan,.1);x=taps[rng.integers(len(taps))]
    put(x[:int(.03*sr)],t+.085,v*.28,pan,.1)  # the key comes up again
KEYS=[.42,.56,.72,.88,1.04,1.16,1.27,1.46,1.62,1.74,1.90,2.05,2.24,2.40,2.54,2.70];PX=[-.3,0,.05,.2,.8,-.6,-.6,.4,-.3,0,.8,-.2,.4,0,.8,-.6]
for q,p in zip(KEYS,PX):key(42.25+q,.62,q in(1.46,2.24),p*.6)
def coin(d=1.6,f=2900,sp=0):
    q=tt(d);x=sum(a*np.sin(2*np.pi*f*r*q+k)*np.exp(-q*dd) for k,(r,a,dd) in enumerate([(1,1,3.2),(1.483,.7,4),(2.13,.6,5.5),(2.71,.4,7),(3.42,.3,9)]))
    if sp:x*=.6+.4*np.sin(2*np.pi*(sp*q-4*q*q))
    return x/abs(x).max()*np.minimum(1,q/.0008)
PN=[fx('335511',.18,.92,hp=500),fx('371026',.9,2.6,hp=500),fx('335509',.2,2.4,hp=500)]
def pen(t,d,v=.1,pan=0):
    x=PN[int(t*7)%3];x=x[:int(d*sr)] if len(x)>d*sr else np.resize(x,int(d*sr));x=x/abs(x).max();x=x*np.sin(np.pi*np.linspace(0,1,len(x)))**.3;put(x,t,v,pan,.1)
W1=fx('whoosh-stereo');W2=fx('cinematic-woosh-sfx-009');IM=fx('sound-design-elements-impact');DP=fx('as-deep-cinematic-boom');RI=fx('riser-hit-sfx-024');SW=fx('swish-single');ZZ=fx('dsgnimpt')
# night: water against the hull, a gull and the horn far away
wl=fx('water-lapping',0,22,hp=120);q=np.arange(len(wl))/sr;put(wl*np.interp(q,[0,1.5,15,18.5],[0,1,1,0]),0,.10,-.2,.2)
hn=fx('37915');put(hn,11.4,.10,.35,.9)
gl=fx('sea-gulls',hp=600);put(gl,14.3,.05,.6,.9);put(fx('seagull-single',hp=600),18.1,.04,-.6,.9)
for i in range(14):put(taps[i%len(taps)]*.5,.1+i*.055,.10,(i%5-2)*.2,.3)          # the question is set down word by word
# the engine: slow while it turns, quicker when it sails
def putt(f):
    q=tt(.13);return (np.sin(2*np.pi*f*q*(1+.5*np.exp(-q*60)))+.25*rng.normal(size=len(q))*np.exp(-q*60))*np.exp(-q*34)
en=fx('452924',2,16.5,hp=45);bb,aa=signal.butter(2,1500/(sr/2));en=signal.lfilter(bb,aa,en);en/=np.sqrt((en**2).mean());q=6.4+np.arange(len(en))/sr;put(en*np.interp(q,[6.4,7.4,12.9,13.6,15.6,18.2,20.5],[0,.35,.35,1,1,.3,0]),6.4,.050,0,.2)
t1=6.7
while t1<17.2:
    sail=np.interp(t1,[6.7,12.9,13.8,15.6,17.2],[.35,.35,1,1,.1]);put(putt(62+14*sail+2*rng.normal()),t1,.10*sail,.0,.25);t1+=np.interp(t1,[6.7,12.9,14],[.19,.19,.105])
hit(IM,13.25,.34,0,.3);hit(fx('425697'),16.0,.34,0,.3)
# where the scenes change
WO=[fx(n) for n in('425699','425697','425706','425698')];SH=[fx(n) for n in('427823','179779','whoosh-stereo')];WI=0
rc=fx('110218')[-int(1.7*sr):]*np.linspace(0,1,int(1.7*sr));put(rc,23.22-1.7,.30,0,.3);hit(fx('647712',0,3),23.29,.20,0,.3);put(rc[-int(.9*sr):],45.22-.9,.24,0,.3)
for c,big_ in((23.25,1),(28.75,0),(33.25,0),(38.75,1),(42.25,0),(45.25,1),(49.25,0),(51.75,0),(55.75,0),(59.25,0)):
    WI=(WI+1)%4;hit(WO[WI],c-.03,.42 if big_ else .32,.15 if WI%2 else -.15,.2);hit(SH[WI%3],c-.05,.15,-.3 if WI%2 else .3,.3);put(boom[:int(1.0*sr)],c,.26 if big_ else .16,0,.2)
    if big_:hit(IM,c,.26,0,.35)
put(whoosh(.9),44.35,.30,0,.4)
# the coin: a flick, the ring while it spins, the table
hit(fx('248143',hp=300),26.6,.34,0,.5);put(fx('181189',hp=300),26.62,.22,.1,.4);put(coin(1.1,3100,17),26.62,.05,.1,.5);hit(SW,26.62,.14,0,.3)
hit(fx('63523',hp=120),27.7,.42,.05,.35);put(fx('63522',.3,1.3,hp=200),27.95,.16,.1,.35)
# the cone opens and lies flat
hit(fx('447931',hp=250),30.2,.26,-.1,.25);put(fx('as-paper-rustle-360646',hp=300),29.0,.12,-.1,.3);put(fx('as-paper-rustle-272015',hp=300),30.3,.13,.1,.3);hit(SW,32.45,.2,0,.3);put(kick(),32.6,.35,0,.2);hit(U1,32.6,.22,0,.3)
# the balance: weights lifted, metal, the arm comes down
for i,q in enumerate((33.66,33.95,34.24)):hit(fx('metal-latch',.6,1.6,hp=300),q,.12+.02*i,.5,.4);hit(fx('220179',hp=200,rate=.8+.08*i),q,.20,.5,.4)
cr=fx('creaking-metal',.3,3.2,hp=200);put(cr,34.6,.10,-.3,.5);hit(fx('impact-on-metal',hp=90),35.55,.22,-.4,.4)
# phones slide in; library, chart, school
for i,n in enumerate(('30240','30241','30240')):hit(fx(n,hp=200),38.95+i*.15,.26,(i-1)*.6,.3)
# serious ones: the pen for each line, a soft note when it is down
for i,q in enumerate([.05,.3,.75,1.35,1.75,2.15,2.6,3.05]):
    pen(45.25+q,.30,.15,-.2+.05*i);put(pluck([66,69,73,74,78,81,85,86][i],1.2,.5),45.25+q+.2,.075,(-1)**i*.3,.5)
hit(SW,50.5,.18,.3,.3);pen(50.55,.8,.08,.2)
# it checks: two ticks, and a low note for the line that went wrong
CH=fx('correct-blips',0,.5);dg=fx('878603');hit(dg,53.5,.26,-.2,.3);hit(dg,53.68,.26,.1,.3);hit(TK,53.5,.2,-.2);hit(TK,53.68,.2,.1)
put(log(45),53.95,.42,0,.3);put(log(44),54.1,.36,0,.3);key(53.95,.5,1)
# its own keys: every board of keys that changes clicks, then the calculator
for i in range(7):key(55.75+i*.5+.02,.45,0,.6);key(55.75+i*.5+.10,.32,0,-.6)
for i,q in enumerate((56.0,56.13,56.26,56.42,56.58,56.72,56.9)):key(q,.4,0,.1)
hit(fx('mechanical-switch-latch',hp=120),57.75,.32,0,.3)
for q in(58.0,58.12,58.24,58.4,58.52,58.64):key(q,.40,0,.1)
put(pluck(86,.9,.7),58.8,.16,.1,.5)
# four looks: a page of colour turned each time, a step up the scale
for i in range(4):hit(WO[i],59.25+i*.875,.26,(-1)**i*.5,.35);put(pluck([62,66,69,74][i]+12,1.6,1),59.25+i*.875,.20,0,.6);hit(U1,59.25+i*.875,.16)
# up, a held breath, and the name
rs=whoosh(2.6);put(rs,59.95,.42,0,.4);rr=fx('240712')[-int(3.2*sr):]*np.linspace(0,1,int(3.2*sr))**1.5;put(rr,62.6-3.2,.34,0,.3);sw=IM[::-1][-int(1.6*sr):]*np.linspace(0,1,int(1.6*sr))**2;put(sw,62.6-1.6,.26,0,.5)
hit(DP,62.75,.75,0,.4);hit(ZZ,62.75,.26,0,.5);hit(fx('428576'),62.80,.34,0,.4);put(hn,64.3,.06,.4,1.4);put(gl,63.9,.035,-.5,.9);w2=wl[:int(5*sr)]*np.interp(np.arange(int(5*sr))/sr,[0,1,4,5],[0,1,1,0]);put(w2,63.0,.09,.1,.2)
# home
padat([38,50,57,64,66,69],62.75,4.2,.24,1700);put(boom,62.75,.75,0,.4)
for i,m in enumerate([62,69,74,78,81]):put(pluck(m,3,.7),62.8+i*.16,.36,(-1)**i*.35,.8)
for i,m in enumerate([78,74,69]):put(pluck(m,3,.5),64.3+i*.4+1.6*(i>0)*0,.24,(-1)**i*.35,.8)
# the room, for music and a breath of it for her
n=int(2.3*sr);ir=rng.normal(size=(n,2))*np.exp(-np.arange(n)/sr*2.9)[:,None];b,a=signal.butter(1,[250/(sr/2),5200/(sr/2)],'band');ir=signal.lfilter(b,a,ir,axis=0);ir/=np.sqrt((ir**2).sum(0))
M=L+np.stack([signal.fftconvolve(Wt[:,i],ir[:,i])[:N] for i in(0,1)],1)*.9
act=np.convolve((abs(V)>.03).astype(float),np.ones(int(.12*sr)),'same')>0;du=np.where(act,.40,1.0);k=np.exp(-1/(.09*sr));du=signal.filtfilt([1-k],[1,-k],du);tx=np.arange(N)/sr;du=np.where(((tx>23.2)&(tx<41))|((tx>45.9)&(tx<47.9))|((tx>51.8)&(tx<53.4))|((tx>59.8)&(tx<61.2)),du**1.75,du);M*=du[:,None]
M/=np.percentile(abs(M),99.9)/.62;ir2=ir[:int(.7*sr)]*np.exp(-np.arange(int(.7*sr))/sr*5)[:,None]
VV=np.stack([V+signal.fftconvolve(V,ir2[:,i])[:N]*.07 for i in(0,1)],1)*.80
O=np.tanh((M*.62+VV)*1.05);fade=np.interp(np.arange(N)/sr,[0,67,68],[1,1,0]);O*=fade[:,None];wavfile.write('mix_raw.wav',sr,(O*.95*32767).astype(np.int16));a=act[:N];print('voice over music, dB',[round(20*np.log10(np.sqrt((VV[int(p*sr):int(q*sr)]**2).mean())/np.sqrt(((M*.62)[int(p*sr):int(q*sr)]**2).mean())),1) for p,q in((.6,4),(6.7,12.5),(13.3,16.7),(18.9,20.7),(21.1,23),(23.3,24.5),(24.8,25.8),(27.8,28.4),(29,32),(35.7,38.6),(39.7,40.8),(46.1,47.6),(51.95,53.1),(59.95,60.9),(65.1,65.7))]);wavfile.write('voice.wav',sr,(V*.8*32767).astype(np.int16))
