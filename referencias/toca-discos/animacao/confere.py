"""Confere os quadros: ninguém atravessa ninguém e ninguém se move antes de ser tocado."""
from anima import *
import itertools, sys, json, manifold3d as mf
from multiprocessing import Pool
FPS=30; SUB=2; Q=int(DUR*FPS); 
o,mv=malhas()
GR={}
for g,ns in dict(prato="eixo prato tapete disco selo",torre="torre empurrador",braco="braco capsula contrapeso").items():
    for n in ns.split(): GR[n]=g
def solid(m):
    m=m.copy(); m.merge_vertices()
    return mf.Manifold(mf.Mesh(np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.uint32)))
def solids(m):
    r=[]
    for c in m.split(only_watertight=False):
        c=c.copy(); trimesh.repair.fix_normals(c)
        try: r.append(solid(c))
        except Exception: r.append(None)
    return r
SO={k:solids(m) for k,m in mv.items()}
OO={k:solids(m) for k,(m,X) in o.items()}
ruim=[(k,sum(s is None or s.is_empty() for s in v),len(v)) for k,v in {**SO,**OO}.items() if any(s is None or s.is_empty() for s in v)]
if ruim: raise SystemExit(f'malha não fechada: {ruim}')
def tr(ss_,M): return [s.transform(M[:3,:4]) for s in ss_]
def bb(m,M):
    v=trimesh.transform_points(m.bounding_box_oriented.vertices if 0 else m.vertices,M); return v.min(0),v.max(0)
OB={k:bb(m,X) for k,(m,X) in o.items()}; OT={k:tr(OO[k],X) for k,(m,X) in o.items()}
def quadro(i):
    t=min(i/(FPS*SUB),DUR); M=poses(t); out=[]
    b={k:bb(mv[k],M[k]) for k in mv}; s={k:tr(SO[k],M[k]) for k in mv}
    pares=[(a,c) for a in mv for c in o]+[(a,c) for a,c in itertools.combinations(mv,2) if GR.get(a,a)!=GR.get(c,c)]
    for a,c in pares:
        B2=OB[c] if c in o else b[c]
        d=np.minimum(b[a][1],B2[1])-np.maximum(b[a][0],B2[0])
        if (d<.01).any(): continue
        S2=OT[c] if c in o else s[c]; vol=0; esp=0
        for x in s[a]:
            for y in S2:
                I=x^y; w=I.volume()
                if w>1e-4: vol+=w; esp=max(esp,2*w/max(I.surface_area(),1e-9))
        if vol>1e-3: out.append((a,c,round(vol,4),round(esp,4)))
    return i,t,out
if __name__=="__main__":
    print("sólidos ruins",ruim)
    with Pool(4) as p: R=p.map(quadro,range(Q*SUB+1),chunksize=4)
    ag={}
    for i,t,out in R:
        for a,c,v,e in out: g=ag.setdefault((a,c),[0,0,0,t,t]); g[0]+=1; g[1]=max(g[1],v); g[2]=max(g[2],e); g[4]=t
    print(len(R),"instantes"); 
    for k,v in sorted(ag.items(),key=lambda x:-x[1][2]): print(k,"n",v[0],"vol mm3",v[1],"espessura mm",v[2],"de",round(v[3],2),"a",round(v[4],2))
