"""Põe o gráfico da velocidade medida sobre os quadros: grafico.sobre(voo, pasta_quadros, pasta_saida)"""
import glob,os,numpy as np; from PIL import Image,ImageDraw,ImageFont
def sobre(voo,src,out,fps=30,titulo="Velocidade da câmera"):
    os.makedirs(out,exist_ok=True); Q=sorted(glob.glob(src+"/q*.png")); T=np.linspace(0,voo.dur,151); v=np.array([voo.velocidade(t) for t in T]); v/=v.max()
    F=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",44); W,H=880,400; px=lambda t,y:(40+800*t/voo.dur,352-228*y); P=[px(a,b) for a,b in zip(T,v)]
    for q in Q:
        i=int(os.path.basename(q)[1:-4]); t=min(i/fps,voo.dur); c=Image.new("RGBA",(W,H)); d=ImageDraw.Draw(c); d.rounded_rectangle((0,0,W-1,H-1),36,fill=(10,20,75,235)); d.text((40,28),titulo,font=F,fill="white")
        for y in(0,1/3,2/3,1): d.line((*px(0,y),*px(voo.dur,y)),fill=(80,90,140,255),width=2)
        d.line(P,fill=(70,110,170,255),width=5); y=float(np.interp(t,T,v)); K=[p for p,a in zip(P,T) if a<=t]+[px(t,y)]
        if len(K)>1: d.polygon([px(0,0)]+K+[px(t,0)],fill=(45,80,140,255)); d.line(K,fill=(118,205,250,255),width=10,joint="curve")
        x,y=px(t,y); d.ellipse((x-17,y-17,x+17,y+17),fill="white"); d.ellipse((x-9,y-9,x+9,y+9),fill=(80,190,250)); f=Image.open(q).convert("RGBA"); s=f.width*.61/W; c=c.resize((int(W*s),int(H*s)),Image.LANCZOS)
        f.alpha_composite(c,(int(f.width*.195),int(f.height*.03))); f.convert("RGB").save(f"{out}/{os.path.basename(q)}")
