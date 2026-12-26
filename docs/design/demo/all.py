"""every picture of the film's table, 24 a second: python all.py part parts"""
import sys,os,glob
P,N=int(sys.argv[1]),int(sys.argv[2]); sys.argv=sys.argv[:1]
from hand import frame,save
F=sorted((int(os.path.basename(x)[:-4]),x) for d in ('f','f2','f3') for x in glob.glob(d+'/*.png')); os.makedirs('t',exist_ok=True)
last=None
for i in range(24,478):
    ms=round(i*1000/24); n=max([k for k,_ in F if k<=ms+2] or [F[0][0]])
    if i%N==P and not (ms>4700 and n not in (ms-1,ms,ms+1,ms+2)) and not (ms<1950 and i!=24): save(frame(ms,dict(F)[n]),f't/{i:05d}.png')
