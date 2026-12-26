import cv2, numpy as np
im=cv2.imread('h1.png'); H,W=im.shape[:2]
m=np.full((H,W),cv2.GC_BGD,np.uint8)
reg=np.array([[800,255],[850,240],[930,200],[1020,225],[1110,270],[1150,440],[1230,490],[1279,520],[1279,719],[1060,719],[1060,590],[960,520],[890,430],[850,350],[805,300]])
cv2.fillPoly(m,[reg],cv2.GC_PR_BGD)
b,g,r=[im[...,i].astype(int) for i in range(3)]
skin=(r-b>14)&(r>45); velvet=np.zeros((H,W),bool); velvet[500:,1075:]=True
inside=m==cv2.GC_PR_BGD
m[inside&skin]=cv2.GC_PR_FGD; m[inside&velvet]=cv2.GC_PR_FGD
core=np.array([[830,275],[850,270],[960,340],[940,250],[1010,265],[1060,280],[1110,430],[1170,500],[1080,560],[1000,480],[930,400],[870,330]])
cv2.fillPoly(m,[core],cv2.GC_FGD)
cv2.grabCut(im,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
a=((m==1)|(m==3)).astype(np.uint8)
n,l,s,_=cv2.connectedComponentsWithStats(a); a=(l==1+np.argmax(s[1:,4])).astype(np.uint8)
np.save('mask.npy',a)
o=im.copy(); o[a==0]=(200,60,200)
cv2.imwrite('cut.png',cv2.resize(o[190:720,790:1280],None,fx=2,fy=2))
