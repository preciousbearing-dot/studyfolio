"""her hand on the paper: lays the photographed hand over the drawn sheet, held to the sheet's edge point by point.
python hand.py OUT frame_ms...   (space: the paper's picture 656 x 551, drawn 1.0976 times larger, turned round at the end)"""
import cv2, numpy as np, json, math, sys, os
K=720/656; CW,CH,OY=720,920,150          # canvas in device pixels of the board (2 a css pixel); the paper's picture starts OY down
im=cv2.imread('h1.png').astype(np.float32)/255; a=np.load('mask.npy').astype(np.float32)
# --- the sprite
a=cv2.erode(a,np.ones((3,3))); a=cv2.GaussianBlur(a,(0,0),.9)
hsv=im.copy(); core=cv2.erode((a>.99).astype(np.uint8),np.ones((7,7)))>0
el=cv2.imread('/home/user/studyfolio/src/img/hands/elegant.webp',-1).astype(np.float32)/255
skin=lambda q,al:(al>.98)&(q[...,2]-q[...,0]>.14)&(q[...,2]>.25)&(q[...,2]<.95)
L=lambda q:cv2.cvtColor(q[...,:3],cv2.COLOR_BGR2LAB)
s1=skin(im,a)&core; s2=skin(el,el[...,3]); l1,l2=L(im),L(el); m1,m2=l1[s1].mean(0),l2[s2].mean(0)
W=float(os.environ.get('TONE','1.12')); w=cv2.GaussianBlur(((im[...,2]-im[...,1])>.045).astype(np.float32),(0,0),3)[...,None]
l1=l1*.55+cv2.bilateralFilter(l1,9,7,5)*.45; g=l1.copy(); g[...,0]*=1+(m2[0]/m1[0]-1)*W; g[...,1:]+=(m2[1:]-m1[1:])*W*.8+np.array([2.6,2.2]); lit=np.clip(cv2.cvtColor(g,cv2.COLOR_LAB2BGR),0,1)
im=im*(1-w)+lit*w; im=im*(1-w)+np.clip(im*1.35,0,1)*w if False else im*(1-w)+im*w; im[500:]=im[500:]*w[500:]+np.clip(im[500:]*2.2,0,1)*(1-w[500:])
yy,xx=np.mgrid[:720,:1280].astype(np.float32); far=((xx-1130)*.72+(yy-560)*.70); a=a*np.clip(1-(far-30)/110,0,1)       # the sleeve goes into the dark, as at her other hand
# the end of the first finger, which the paper hides in the picture: seen only while the hand comes and goes
tip=np.zeros_like(im); ta=np.zeros_like(a); src=im[248:300,866:900]; c=src.reshape(-1,3).mean(0)
cv2.ellipse(ta,(862,274),(26,17),-22,0,360,1,-1,cv2.LINE_AA); sh=np.clip(1.05-((yy-262)/40)**2*.9-np.clip((850-xx)/40,0,1)*.35,.35,1.1); tip[:]=c; tip*=sh[...,None]; ta=cv2.GaussianBlur(ta,(0,0),1)
GRIP=np.array([868.,315.]); EDGE=78.
# --- where the edge is
E={}
for p in ('f-e0.json','f-e1.json','dry-e0.json'):
    if os.path.exists(p): E.update({int(k):v for k,v in json.load(open(p)).items()})
T=np.array(sorted(E)); G=np.array([E[k][3][:2] for k in T])*K; A=np.array([math.degrees(math.atan2(E[k][1][1]-E[k][5][1],E[k][1][0]-E[k][5][0])) for k in T]); S=np.array([E[k][3][2] for k in T])*K/193*float(os.environ.get('SIZE','.88'))
IN0,IN1,OFF=1950,2650,int(os.environ.get('OFF','3625')); OUTT=1000
ease=lambda x:(lambda x:x*x*x*(x*(6*x-15)+10))(min(1,max(0,x)))
def state(ms):
    at=lambda t:(np.array([np.interp(t,T,G[:,0]),np.interp(t,T,G[:,1])]),float(np.interp(t,T,A)),float(np.interp(t,T,S)))
    if ms<=OFF:
        p,r,s=at(max(ms,T[0])); k=1-ease((ms-IN0)/(IN1-IN0)) if ms<IN1 else 0
        u=k**1.15 if k else 0; return p+np.array([430,250])*u+np.array([0,26])*math.sin(math.pi*u), r-9*u, s*(1+.05*u), 1
    p,r,s=at(OFF); q,r1,_=at(OFF-40); v=(p-q)/40; vr=(r-r1)/40; x=(ms-OFF)/OUTT
    if x>=1: return p,r,s,0
    end=np.array([G[0,0]+440,G[0,1]+270]); h=lambda a0,v0,b0:(2*x**3-3*x*x+1)*a0+(x**3-2*x*x+x)*v0*OUTT*.16+(3*x*x-2*x**3)*b0
    return h(p,v,end),float(h(r,vr,A[0]-8)),s,1
def place(ms):
    p,r,s,on=state(ms); an=math.radians(r-EDGE); c,d=math.cos(an)*s,math.sin(an)*s; M=np.array([[c,-d,0],[d,c,0]]); M[:,2]=p+np.array([0,OY])-M[:,:2]@GRIP; return M,on,r
def over(dst,rgb,al): al=al[...,None]; dst[...,:3]=dst[...,:3]*(1-al)+rgb*al; dst[...,3]=dst[...,3]*(1-al[...,0])+al[...,0]    # premultiplied colour
def frame(ms,paper):
    c=np.zeros((CH,CW,4),np.float32); M,on,r=place(ms); f=cv2.imread(paper,-1).astype(np.float32)/255; f=cv2.resize(f,(720,round(f.shape[0]*K)),interpolation=cv2.INTER_CUBIC); f=np.clip(f,0,1)
    f[...,:3]*=f[...,3:4]; P=np.zeros_like(c); P[OY:OY+f.shape[0]]=f; wp=lambda q,m=M:cv2.warpAffine(q,m,(CW,CH),flags=cv2.INTER_AREA if False else cv2.INTER_CUBIC)
    H=np.clip(wp(a),0,1); C=np.clip(wp(im),0,1)
    sheet=np.clip((P[...,:3].min(-1)-.12)/.1,0,1)*P[...,3]
    if on:
        low=1-ease((ms-2750)/700) if ms<OFF else .25                                       # how near the desk the hand is
        Sd=M.copy(); Sd[:,2]+=(16,26); d=cv2.GaussianBlur(np.clip(wp(a,Sd),0,1),(0,0),16)*.5; over(c,np.zeros(3),d*(1-sheet)); over(c,np.clip(wp(tip),0,1),np.clip(wp(ta),0,1))
    al=P[...,3:4]; c[...,:3]=c[...,:3]*(1-al)+P[...,:3]*al; c[...,3]=c[...,3]*(1-al[...,0])+al[...,0]
    if on and ms>OFF+60:                                                                     # the sheet has gone over: it is nearer than the hand now
        c[...,:3]=c[...,:3]; al=P[...,3]*(np.clip((P[...,:3].max(-1)-.1)/.1,0,1)); q=c.copy(); over(q,C,H); keep=al[...,None]; c=q*(1-keep)+c*keep; on=0
    if on:
        t=1 if IN1<=ms<=OFF else ease((ms-IN0-250)/(IN1-IN0-250)) if ms<IN1 else max(0,1-(ms-OFF)/120)
        for off,bl,k in (((3,4),2.2,.42),((9,13),8,.30)):                               # the thumb's own shadow on the sheet, close and wide
            Sd=M.copy(); Sd[:,2]+=(-off[0],off[1]); d=cv2.GaussianBlur(np.clip(wp(a,Sd),0,1),(0,0),bl)*k*t*sheet; over(c,np.array([.05,.07,.13])*0,d)
        over(c,C,H)
    return c[:,::-1]
def save(c,path):
    al=c[...,3:4]; q=np.concatenate([np.where(al>0,c[...,:3]/np.maximum(al,1e-4),0),al],-1); cv2.imwrite(path,(np.clip(q,0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,2])
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True)
    for ms in map(int,sys.argv[2:]):
        n=min((int(x[:-4]) for x in os.listdir('f') if x.endswith('.png')),key=lambda q:abs(q-ms)); save(frame(ms,f'f/{n:06d}.png'),f'{sys.argv[1]}/{ms:06d}.png')
