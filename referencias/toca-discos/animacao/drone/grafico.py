"""Versão de conferência: o gráfico em cima, com o ponto na velocidade medida da câmera naquele quadro"""
import sys,drone,numpy as np; from PIL import Image,ImageDraw,ImageFont
src,out=sys.argv[1:3]; import os; os.makedirs(out,exist_ok=True)
T=np.arange(0,5.0001,1/30); E=np.array([drone.camera(t)[0] for t in T]); v=np.r_[0,np.linalg.norm(np.diff(E,axis=0),axis=1)]; h=1/60; v=np.array([np.linalg.norm(drone.camera(min(t+h,5))[0]-drone.camera(max(t-h,0))[0]) for t in T]); v/=v.max()
F=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",44); K=2; W,H=440,200; X0,X1,Y0,Y1=20,W-20,H-24,62
px=lambda t,y:((X0+(X1-X0)*t/5)*K,(Y0-(Y0-Y1)*y)*K)
for i in range(150):
    c=Image.new("RGBA",(W*K,H*K)); d=ImageDraw.Draw(c); d.rounded_rectangle((0,0,W*K-1,H*K-1),36,fill=(10,20,75,235)); d.text((20*K,14*K),"Velocidade da câmera",font=F,fill="white")
    for y in(0,1/3,2/3,1): d.line((*px(0,y),*px(5,y)),fill=(255,255,255,60),width=2)
    P=[px(t,y) for t,y in zip(T,v)]; d.line(P,fill=(118,205,250,90),width=5); n=i+1
    if n>1: d.polygon([px(0,0)]+P[:n]+[px(T[n-1],0)],fill=(70,120,170,120)); d.line(P[:n],fill=(118,205,250,255),width=10,joint="curve")
    x,y=P[n-1]; d.ellipse((x-17,y-17,x+17,y+17),fill="white"); d.ellipse((x-9,y-9,x+9,y+9),fill=(80,190,250))
    c=c.resize((W,H),Image.LANCZOS); f=Image.open(f"{src}/q{i:03d}.png").convert("RGBA"); s=f.width/720
    if s!=1: c=c.resize((int(W*s),int(H*s)))
    f.alpha_composite(c,(int(140*s),int(40*s))); f.convert("RGB").save(f"{out}/q{i:03d}.png")
