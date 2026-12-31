"""Câmera de drone: um voo só. A velocidade ao longo do caminho é a do gráfico (velocidade.csv)."""
import numpy as np,os
from scipy.interpolate import CubicSpline,PchipInterpolator
A=os.path.dirname(os.path.abspath(__file__)); DUR=5.0
g=np.loadtxt(A+"/velocidade.csv",delimiter=",",skiprows=1); vel=PchipInterpolator(g[:,0],g[:,1])
u=np.linspace(0,1,20001); q=np.cumsum(np.r_[0,(vel(u[1:])+vel(u[:-1]))/2*np.diff(u)]); q/=q[-1]
def s_de(t): return np.interp(np.clip(t/DUR,0,1),u,q)      # fração do caminho já voada
# pontos do voo (mm) e, à parte, para onde a câmera olha em cada fração do caminho
V=[(165,-430,235),(125,-405,330),(20,-310,430),(-100,-130,410),(-130,60,335),(-75,185,270),(5,218,205),(60,214,158)]
M=[(0,(92,-138,88)),(.06,(78,-112,88)),(.14,(48,-48,88)),(.22,(70,22,90)),(.31,(108,68,92)),(.42,(125,82,94)),(.6,(142,98,94)),(.75,(147,122,82)),(.88,(141,156,62)),(1,(136,176,47))]
P=np.array(V,float); c=np.r_[0,np.cumsum(np.sqrt(np.linalg.norm(np.diff(P,axis=0),axis=1)))]; sp=CubicSpline(c/c[-1],P)
w=np.linspace(0,1,8001); X=sp(w); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]; COMP=L[-1]
def olho_s(s): return sp(np.interp(s,L/COMP,w))
from scipy.ndimage import gaussian_filter1d
z=np.linspace(0,1,2001); mz=gaussian_filter1d(PchipInterpolator([m[0] for m in M],np.array([m[1] for m in M],float))(z),50,axis=0,mode="nearest")
def mira(s): return np.array([np.interp(s,z,mz[:,k]) for k in range(3)])
FOV=40.
def _incl(t):
    s=float(s_de(t)); v=float(vel(np.clip(t/DUR,0,1)))
    d=1e-3; a,b,c_=[olho_s(np.clip(s+k,0,1)) for k in(-.02,0,.02)] # curva do caminho -> inclinação
    v1,v2=(b-a)[:2],(c_-b)[:2]; k=(v1[0]*v2[1]-v1[1]*v2[0])/(np.linalg.norm(v1)*np.linalg.norm(v2)+1e-9)
    return float(np.clip(-k*120*v*v,-12,12))
_t=np.linspace(0,DUR,501); _r=gaussian_filter1d([_incl(x) for x in _t],30,mode="nearest")*np.sin(np.pi*_t/DUR)**.5   # inclinação suave, zero nas pontas
def camera(t):
    s=float(s_de(t)); return olho_s(s),mira(s),FOV,float(np.interp(t,_t,_r))
if __name__=="__main__":
    print("caminho",round(COMP),"mm"); T=np.arange(0,5.0001,1/30); C=[camera(t) for t in T]; E=np.array([c[0] for c in C]); D=np.array([(c[1]-c[0])/np.linalg.norm(c[1]-c[0]) for c in C]); r=np.array([c[3] for c in C])
    v=np.linalg.norm(np.diff(E,axis=0),axis=1)*30; w_=np.degrees(np.arccos(np.clip((D[1:]*D[:-1]).sum(1),-1,1)))*30; tm=(T[1:]+T[:-1])/2
    print("velocidade medida x gráfico, maior diferença: %.4f; pico %.0f mm/s"%(abs(v/v.max()-vel(tm/DUR)/vel(tm/DUR).max()).max(),v.max()))
    for i in range(0,150,8): print("%.2fs vel %.2f graf %.2f giro %5.1f g/s incl %.1f"%(tm[i],v[i]/v.max(),vel(tm[i]/DUR),w_[i],r[i]),E[i].round())
