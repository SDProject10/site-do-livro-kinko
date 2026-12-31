"""Lê a curva de velocidade da imagem de um gráfico: curva.py imagem saida.csv --cor 118,205,250 --caixa x0,x1,y_zero,y_topo
caixa: pixels do início e do fim do eixo do tempo, da linha do zero e do topo da curva. Marcadores sobre a linha são ignorados."""
import argparse,numpy as np; from PIL import Image; from scipy.signal import savgol_filter
p=argparse.ArgumentParser(); p.add_argument("imagem"); p.add_argument("saida"); p.add_argument("--cor",required=True); p.add_argument("--caixa",required=True); p.add_argument("--tolerancia",type=float,default=110); p.add_argument("--fim-zero",action="store_true",help="a curva termina em zero"); a=p.parse_args()
x0,x1,yz,yt=map(float,a.caixa.split(",")); d=np.abs(np.asarray(Image.open(a.imagem).convert("RGB")).astype(float)-list(map(float,a.cor.split(",")))).sum(2); X=[];Y=[];E=[]
for x in range(int(x0),int(x1)+1):
    c=np.where(d[int(yt)-8:int(yz)+8,x]<a.tolerancia)[0]+int(yt)-8
    if len(c)>2: X.append((x-x0)/(x1-x0)); Y.append((yz-c.mean())/(yz-yt)); E.append(np.ptp(c))
X,Y,E=map(np.array,(X,Y,E)); esp=np.median(E); Q=pd=np.abs(np.gradient(Y)); ok=(E<esp*2.2)&(np.abs(Y-savgol_filter(Y,min(31,len(Y)//2*2-1),2))<.012); X,Y=X[ok],Y[ok]
if len(X)<40: raise SystemExit("curva não encontrada: ajuste --cor, --caixa ou --tolerancia")
if a.fim_zero: X,Y=np.r_[X[X<.97],1],np.r_[Y[X<.97],0]
u=np.linspace(0,1,41); v=np.interp(u,X,Y); w=v.copy(); w[1:-1]=savgol_filter(v,5,2)[1:-1]; w=np.clip(w,0,1); w[0]=0 if w[0]<.03 else w[0]
print("maior erro %.3f, pico em %.2f do tempo"%(np.abs(np.interp(X,u,w)-Y).max(),u[w.argmax()])); print(w.round(2)); np.savetxt(a.saida,np.c_[u,w/w.max()],delimiter=",",header="tempo,velocidade",comments="",fmt="%.4f")
