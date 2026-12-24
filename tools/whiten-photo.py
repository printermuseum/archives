#!/usr/bin/env python3
"""Turn a plain grey studio background white: fits a smooth light surface to it and divides it out.

    python3 tools/whiten-photo.py IN OUT

Keeps every part of the machine, unlike a cutout, but only works on an even, uncluttered background. Look at the
result, and add `edit: Grey studio background evened out to white` to photos.yaml. Needs: pip install pillow numpy.
"""
import sys, numpy as np
from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); h,w,_=a.shape
y,x=np.mgrid[0:h,0:w]; x=x/w*2-1; y=y/h*2-1
B=np.stack([np.ones_like(x),x,y,x*y,x*x,y*y,x**3,y**3,x*x*y,x*y*y],-1)
L=a.mean(-1); sat=a.max(-1)-a.min(-1); m=(L>np.percentile(L,35))&(sat<28)
b=int(min(h,w)*.02); edge=np.zeros_like(m); edge[:b]=edge[-b:]=True; edge[:,:b]=edge[:,-b:]=True
for _ in range(8):
    c=np.stack([np.linalg.lstsq(B[m][::17],a[...,k][m][::17],rcond=None)[0] for k in range(3)],-1); s=B@c
    d=(a-s).mean(-1); m=(np.abs(d)<9)&(sat<28)
o=np.clip(a/np.maximum(s,60)*255*1.03,0,255)
Image.fromarray(o.astype('uint8')).save(sys.argv[2],quality=90); print(sys.argv[2], round(m.mean(),2), 'corners', o[5,5].astype(int), o[-5,-5].astype(int))
