"""Exemplo completo e modelo para copiar: um dedo empurra uma alavanca, que empurra um bloco.
cena.py confere | exporta"""
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
import numpy as np,trimesh.creation as K,trimesh.transformations as X
from filme import Peca,exporta,ss; from voo import Voo; import confere
DUR=5.0
def caixa(d,c): m=K.box(d); m.apply_translation(c); return m
def capsula(r,h,c): m=K.capsule(height=h,radius=r,count=[24,24]); m.apply_translation(c); return m
casca=caixa([260,120,2],[0,0,135]); base=caixa([260,120,10],[0,0,5])
pino=K.cylinder(4,60,sections=48); pino.apply_transform(X.rotation_matrix(np.pi/2,[1,0,0])); pino.apply_translation([0,0,40])
barra=caixa([8,20,56],[0,0,40]).difference(K.cylinder(4.05,40,sections=48,transform=X.rotation_matrix(np.pi/2,[1,0,0],[0,0,0])@X.translation_matrix([0,0,0])).apply_translation([0,0,40]))
PECAS=[Peca("base",base,"grafite"),Peca("casca",casca,"madeira",1),Peca("pino",pino,"latao"),Peca("alavanca",barra,"amarelo"),Peca("bloco",caixa([30,30,20],[-24,0,20.02]),"vermelho"),Peca("dedo",capsula(7,60,[0,0,0]),"pele")]
# a alavanca gira até ANG; o topo é empurrado pelo dedo e a ponta de baixo empurra o bloco
T0,T1,ANG=1.0,3.2,20.
def ang(t): return ANG*ss((t-T0)/(T1-T0))
def alavanca(t): return X.rotation_matrix(np.radians(ang(t)),[0,1,0],[0,0,40])
def ponta(t): # canto da alavanca mais à esquerda na altura do bloco
    M=alavanca(t); z=np.linspace(12,30.02,400); p=np.c_[np.full(400,-4.),np.zeros(400),z,np.ones(400)]@M.T; p=p[p[:,2]<=30.02]; return p[:,0].min()

def bloco(t): return X.translation_matrix([min(0,ponta(t)+9-.03),0,0]) if ponta(t)<-9 else np.eye(4)
def dedo(t):
    # encosta na face esquerda da alavanca, 24 mm acima do pino, e acompanha o giro
    u=t if t>=T0 else T0; n=alavanca(u)[:3,:3]@[-1,0,0]; c=(alavanca(u)@[-4,0,64,1])[:3]+n*7.03
    volta=ss((T0-t)/T0)*60+ss((t-T1)/1.2)*60; M=X.rotation_matrix(np.radians(90),[0,1,0]); M=X.rotation_matrix(np.radians(ang(u)),[0,1,0])@X.rotation_matrix(np.pi/2,[0,1,0]); M[:3,3]=c+n*(volta+30); return M
def poses(t): return {"alavanca":alavanca(t),"bloco":bloco(t),"dedo":dedo(t)}
def pesos(t): x=ss((t-.3)/.4); return 1-x,0,x
voo=Voo([(-60,-330,210),(-130,-300,230),(-230,-190,210),(-240,-60,150)],[(0,(0,0,55)),(.5,(-15,0,45)),(1,(-45,0,30))],DUR,fov=36)
if __name__=="__main__":
    if sys.argv[1:]==["exporta"]: exporta(PECAS,poses,voo.camera,pesos,DUR)
    else:
        a=confere.atravessa(PECAS,poses,DUR,passos=101); b=confere.causa(PECAS,poses,DUR,{"alavanca":["dedo"],"bloco":["alavanca"]},livres=("dedo",),tol=.08)
        c=voo.relatorio(); voo.folga([p for p in PECAS if p.nome!="casca"],poses); sys.exit(bool(a or b or c>.01))
