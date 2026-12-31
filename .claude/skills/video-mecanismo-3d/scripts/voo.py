"""Câmera de drone: um voo só, com a velocidade de um gráfico.

Voo(pontos, miras, dur, curva): pontos = [(x,y,z), ...] por onde a câmera passa (mm);
miras = [(fração do caminho 0..1, (x,y,z)), ...]; curva = CSV tempo,velocidade (0..1), feito por curva.py.
Use voo.camera em filme.exporta e voo.relatorio() para conferir."""
import os,numpy as np
from scipy.interpolate import CubicSpline,PchipInterpolator
from scipy.ndimage import gaussian_filter1d
SINO=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","assets","velocidade-sino.csv")
class Voo:
    def __init__(s,pontos,miras,dur=5.0,curva=SINO,fov=40.,inclinacao=12.):
        s.dur,s.fov=dur,fov; g=np.loadtxt(curva,delimiter=",",skiprows=1); s.vel=PchipInterpolator(g[:,0],np.clip(g[:,1],0,None))
        s.u=np.linspace(0,1,20001); v=s.vel(s.u); q=np.cumsum(np.r_[0,(v[1:]+v[:-1])/2*np.diff(s.u)]); s.q=q/q[-1]   # área sob a curva = caminho já voado
        P=np.array(pontos,float); c=np.r_[0,np.cumsum(np.sqrt(np.linalg.norm(np.diff(P,axis=0),axis=1)))]; s.sp=CubicSpline(c/c[-1],P)
        s.w=np.linspace(0,1,8001); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(s.sp(s.w),axis=0),axis=1))]; s.comp=L[-1]; s.L=L/L[-1]
        s.z=np.linspace(0,1,2001); s.mz=gaussian_filter1d(PchipInterpolator([m[0] for m in miras],np.array([m[1] for m in miras],float))(s.z),50,axis=0,mode="nearest")
        t=s._t=np.linspace(0,dur,501); r=[s._curva(x) for x in t]; s._r=np.clip(gaussian_filter1d(r,30,mode="nearest"),-inclinacao,inclinacao)*np.clip(np.sin(np.pi*t/dur),0,1)**.5
    def frac(s,t): return float(np.interp(np.clip(t/s.dur,0,1),s.u,s.q))
    def olho(s,f): return s.sp(np.interp(f,s.L,s.w))
    def mira(s,f): return np.array([np.interp(f,s.z,s.mz[:,k]) for k in range(3)])
    def _curva(s,t):
        f=s.frac(t); a,b,c=[s.olho(np.clip(f+k,0,1)) for k in(-.02,0,.02)]; p,q=(b-a)[:2],(c-b)[:2]
        return -120*(p[0]*q[1]-p[1]*q[0])/(np.linalg.norm(p)*np.linalg.norm(q)+1e-9)*float(s.vel(np.clip(t/s.dur,0,1)))**2
    def camera(s,t): f=s.frac(t); return s.olho(f),s.mira(f),s.fov,float(np.interp(t,s._t,s._r))
    def velocidade(s,t,h=1/60): a,b=max(t-h,0),min(t+h,s.dur); return np.linalg.norm(s.camera(b)[0]-s.camera(a)[0])/(b-a)
    def relatorio(s,fps=30):
        T=(np.arange(round(s.dur*fps))+.5)/fps; h=.5/fps; v=np.array([s.velocidade(t,h) for t in T]); D=lambda t:(lambda d:d/np.linalg.norm(d))(s.camera(t)[1]-s.camera(t)[0])
        giro=np.array([np.degrees(np.arccos(np.clip(D(t-h)@D(t+h),-1,1)))*fps for t in T]); g=s.vel(T/s.dur); er=abs(v/v.max()-g/g.max()).max()
        print("caminho %.0f mm, pico %.0f mm/s, maior diferença para o gráfico %.4f"%(s.comp,v.max(),er))
        for i in range(0,len(T),max(1,len(T)//16)): print("%5.2f s  velocidade %.2f  gráfico %.2f  giro %5.1f°/s  inclinação %5.1f°"%(T[i],v[i]/v.max(),g[i],giro[i],s.camera(T[i])[3]))
        return er
    def folga(s,pecas,poses,passos=50):
        """menor distância da câmera à caixa que envolve cada peça"""
        best=(1e9,"",0)
        for t in np.linspace(0,s.dur,passos):
            M=poses(t); e=s.camera(t)[0]
            for p in pecas:
                x=(np.linalg.inv(M.get(p.nome,np.eye(4)))@[*e,1])[:3]; lo,hi=p.malha.bounds; best=min(best,(float(np.linalg.norm(np.maximum(0,np.maximum(lo-x,x-hi)))),p.nome,float(t)))
        print("menor folga da câmera: %.0f mm, %s, %.1f s"%best); return best[0]
