"""Conferência do movimento, sem render.

atravessa(pecas, poses, dur, ignora): volume em comum entre pares em que algo se move. Precisa de malhas fechadas.
causa(pecas, poses, dur, empurra, desde): toda peça que se move precisa de quem a empurre encostado nela.
  empurra = {"alavanca": ["dedo"], ...}; livres = peças que se movem sozinhas (dedo, motor)."""
import numpy as np,trimesh,itertools,fcl
from collections import defaultdict
import manifold3d as mf
def _pos(pecas,poses,t): M=poses(t); return {p.nome:np.array(M.get(p.nome,np.eye(4)),float) for p in pecas}
def atravessa(pecas,poses,dur,ignora=(),passos=301,limite=.5):
    MM={p.nome:mf.Manifold(mf.Mesh(np.asarray(p.malha.vertices,np.float32),np.asarray(p.malha.faces,np.uint32))) for p in pecas}; ruins=[n for n,m in MM.items() if m.is_empty()]
    if ruins: raise SystemExit("malha aberta ou inválida: "+", ".join(ruins))
    B={p.nome:p.malha.bounds for p in pecas}; ig={frozenset(x) for x in ignora}; pior=defaultdict(lambda:(0,0)); feito={}
    for t in np.linspace(0,dur,passos):
        P=_pos(pecas,poses,t); cx={}
        for n,X in P.items(): c=trimesh.transform_points(trimesh.bounds.corners(B[n]),X); cx[n]=(c.min(0),c.max(0))
        for a,b in itertools.combinations(P,2):
            if frozenset((a,b)) in ig or (cx[a][1]<cx[b][0]).any() or (cx[b][1]<cx[a][0]).any(): continue
            R=np.linalg.inv(P[a])@P[b]; k=(a,b,R.round(5).tobytes())
            if k in feito: continue
            v=feito[k]=(MM[a]^MM[b].transform(R[:3])).volume()
            if v>pior[a,b][0]: pior[a,b]=(v,t)
    r=[(a,b,v,t) for (a,b),(v,t) in pior.items() if v>limite]
    for a,b,v,t in sorted(r,key=lambda x:-x[2]): print("ATRAVESSA %s x %s: %.2f mm³ em %.2f s"%(a,b,v,t))
    print("atravessamentos:",len(r),"em",passos,"instantes"); return r
def causa(pecas,poses,dur,empurra,livres=(),tol=.06,h=1/120,minimo=1e-3):
    G={}
    for p in pecas: m=fcl.BVHModel(); m.beginModel(len(p.malha.vertices),len(p.malha.faces)); m.addSubModel(p.malha.vertices,p.malha.faces); m.endModel(); G[p.nome]=m
    V={p.nome:p.malha.bounding_box.vertices for p in pecas}; O=lambda n,X:fcl.CollisionObject(G[n],fcl.Transform(X[:3,:3],X[:3,3]))
    def dist(a,b,P): return max(0,fcl.distance(O(a,P[a]),O(b,P[b]),fcl.DistanceRequest(),fcl.DistanceResult()))
    erro={}; n=int(dur/h); A=_pos(pecas,poses,0)
    for i in range(1,n+1):
        C=_pos(pecas,poses,i*h)
        for p in V:
            if p in livres or np.abs(trimesh.transform_points(V[p],C[p])-trimesh.transform_points(V[p],A[p])).max()<minimo: continue
            q=empurra.get(p,[]); d=min([min(dist(p,e,A),dist(p,e,C)) for e in q],default=9e9)
            if d>tol and p not in erro: erro[p]=((i-1)*h,d)
        A=C
    for p,(t,d) in erro.items(): print("SEM TOQUE %s começa em %.2f s"%(p,t),"sem ninguém em `empurra`" if d>1e9 else "a %.2f mm de quem a empurra"%d)
    print("peças que se moveram sem toque:",len(erro)); return erro
