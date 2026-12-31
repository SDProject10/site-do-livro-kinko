"""Linha do tempo de 5 s. O movimento de cada peça sai do contato com a anterior."""
from cena import *
import trimesh.collision as C, trimesh.creation as K, shapely.geometry as G
from functools import lru_cache
DUR=5.0; F_R=7.0; ROT=200/4.0              # 33 1/3 rpm = 200 graus/s, quatro vezes mais lento
T_TOCA,T_LIGA,T_CHEIO=.25,.60,1.0
T_A1,T_A2,T_V0,T_V1=1.80,2.16,2.54,3.00     # alavanca: ida e volta
A0,A1,A2=-42.6,-43.6,-46.0; T_CLIQUE,T_FIM=4.10,4.70
def ss(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def lev(t): return -30+60*ss((t-T_A1)/(T_A2-T_A1))-60*ss((t-T_V0)/(T_V1-T_V0))
def knob(t): return 140-60*ss((t-T_TOCA)/(T_LIGA-T_TOCA))
def om(t): return ROT*ss((t-T_LIGA)/(T_CHEIO-T_LIGA))*(1-ss((t-T_CLIQUE)/(T_FIM-T_CLIQUE)))
N=20001; tt=np.linspace(0,DUR,N); ph=np.concatenate([[0],np.cumsum((om(tt[1:])+om(tt[:-1]))/2*np.diff(tt))])
def phi(t): return -np.interp(t,tt,ph)
# --- contatos medidos nas malhas
B={k:load(k) for k in "braco elevador came".split()}
def col(n,M): c=C.CollisionManager(); c.add_object("x",B[n],M); return c
q0=dict(phi=0,a=A1,h=0,l=-30,z=0,v=0,c=0)
def bis(hit,lo,hi):
    for _ in range(20):
        m=(lo+hi)/2
        if hit(m): lo=m
        else: hi=m
    return hi
H_AG=-np.degrees(.345/215.33)               # agulha no fundo do sulco (0,245 mm abaixo do topo)
_c=os.path.join(os.path.dirname(os.path.abspath(__file__)),"contatos.npy")
if os.path.exists(_c): LL,ZZ,HH=np.load(_c)
else:
    LL=np.linspace(-30,30,121); ZZ=[];HH=[]
    for l in LL:
        cm=col("came",pose({**q0,"l":l})["came"])
        z=bis(lambda m:cm.in_collision_other(col("elevador",pose({**q0,"z":m})["elevador"])),-3,3)+.004
        ce=col("elevador",pose({**q0,"z":z})["elevador"])
        f=lambda h:ce.in_collision_other(col("braco",pose({**q0,"h":h})["braco"]))
        h=bis(f,H_AG,6)+.004 if f(H_AG) else H_AG
        ZZ.append(z);HH.append(h)
    np.save(_c,[LL,ZZ,HH])
def lift(t): l=lev(t); return np.interp(l,LL,ZZ),np.interp(l,LL,HH)
no_sulco=np.array([lift(t)[1]<=H_AG+1e-9 for t in tt])
i_up=np.argmax(~no_sulco); i_dn=N-np.argmax(~no_sulco[::-1]); T_SOBE,T_DESCE=tt[i_up],tt[i_dn]
i_ck=int(T_CLIQUE/DUR*(N-1))
ang=np.where(tt<=T_SOBE,A0+(A1-A0)*ph/ph[i_up],A1)
s2=np.clip((ph-ph[i_dn])/(ph[i_ck]-ph[i_dn]),0,1); ang=np.where(tt>=T_DESCE,A1+(A2-A1)*s2,ang)
def arm(t): return np.interp(t,tt,ang)
def cone(t):
    if lift(t)[1]>H_AG+1e-9: return 0.
    env=om(t)/ROT*min(1,abs(t-T_SOBE)/.06,abs(t-T_DESCE)/.06)
    return 1.1*env*np.sin(2*np.pi*5*(t-T_LIGA))
# --- chave: lâmina com dobradiça na dobra; desenhada = apertada
DOB=np.array([139.371,173.099]); PTA=np.array([132.375,177.465])+4*np.array([-.8483,.5295])
def lamina_mesh():
    g=G.LineString([DOB,PTA]).buffer(.4,cap_style=2); m=K.extrude_polygon(g,5); m.apply_translation([0,0,43]); return m
def Mlam(d): return TM([*DOB,0])@Rz(d)@TM([*-DOB,0])
LAM=lamina_mesh()
_e=load("empurrador")
def cemp(a): c=C.CollisionManager(); c.add_object("x",_e,pose({**q0,"a":a})["empurrador"]); return c
def clam(d): c=C.CollisionManager(); c.add_object("x",LAM,Mlam(d)); return c
A_TOCA=-45.1
def ang_lam(a):   # quanto a lâmina ainda está aberta (graus), com o empurrador em a
    ce=cemp(a); lo,hi=-15.,25.
    # aberta demais = colide; acha o maior ângulo livre
    if ce.in_collision_other(clam(lo)): raise SystemExit("lâmina sem espaço")
    for _ in range(18):
        m=(lo+hi)/2
        if ce.in_collision_other(clam(m)): hi=m
        else: lo=m
    return lo-.01
LIVRE=ang_lam(A_TOCA); _aa=np.linspace(A_TOCA,A2,15); _dd=[ang_lam(a) for a in _aa]
def lam(t):
    a=arm(t); return LIVRE if a>A_TOCA else np.interp(-a,-_aa,_dd)
T_ENC=tt[np.argmax(ang<=A_TOCA)]
# --- dedo: cápsula de raio 7
def frame_z(o,d):
    d=np.array(d,float);d/=np.linalg.norm(d); x=np.cross([0,1,0.01],d);x/=np.linalg.norm(x); M=np.eye(4);M[:3,0]=x;M[:3,1]=np.cross(d,x);M[:3,2]=d;M[:3,3]=o;return M
def d_knob(t):
    b=rd(-32.5+knob(t)-140); n=np.array([np.cos(b),np.sin(b),0]); return np.array([83,-155,93.])+n*(10.5+F_R+.03), n*.45+[.1,0,1.]
def d_lev(l,lado):
    l=rd(l); u=np.array([0,-np.sin(l),np.cos(l)]); n=np.array([0,np.cos(l),np.sin(l)])*lado
    return np.array([186.,98.8,58])+u*46+n*(3.25+F_R+.03), np.array([.6,.64*lado,1.])
def mix(a,b,x): return a+(b-a)*x
def dedo(t):
    P0,D0=d_knob(0); P1,D1=d_knob(T_LIGA); LA,DA=d_lev(-30,1); LB,DB=d_lev(30,1); VA,EA=d_lev(30,-1); VB,EB=d_lev(-30,-1)
    out=lambda P,n,k:P+np.array(n)*k
    if t<T_TOCA: x=1-ss(t/T_TOCA); return P0+np.array([.84,-.54,.6])*30*x,D0
    if t<T_LIGA: return d_knob(t)
    if t<T_A1:
        x=(t-T_LIGA)/(T_A1-T_LIGA); from scipy.interpolate import PchipInterpolator as PI
        pts=np.array([P1,P1+[10,-22,14],[215,-90,135],[238,60,125],[232,122,105],LA+[12,9,1],LA])
        return PI([0,.12,.42,.68,.84,.94,1],pts)(ss(x)*.35+x*.65),mix(D1,DA,ss(x))
    if t<T_A2: return d_lev(lev(t),1)
    if t<T_V0:
        x=ss((t-T_A2)/(T_V0-T_A2)); a=out(LB,(0,8,0),min(1,x/.2)); b=out(VA,(0,-8,0),min(1,(1-x)/.2))
        X=ss((x-.15)/.7); p=mix(a,b,X)+np.array([26,0,16])*np.sin(np.pi*X); return p,mix(DB,EA,x)
    if t<T_V1: return d_lev(lev(t),-1)
    x=(t-T_V1)/1.2; return VB+np.array([12,-9,3])*min(1,x/.1)+np.array([420,-60,330])*ss(x),EB
def dedo_mesh():
    m=K.capsule(height=72,radius=F_R,count=[40,40]); m.apply_translation([0,0,36]); return m
# --- disco com sulco que passa exatamente sob a agulha
def sulco_xy():
    pts=[]
    for i in range(0,N,20):
        t=tt[i]
        w=pose({**q0,"a":arm(t),"phi":0})["capsula"]@[0,-215.,-11.9,1]
        a=rd(-phi(t)); x,y=w[0]+48,w[1]-42; pts.append((x*np.cos(a)-y*np.sin(a),x*np.sin(a)+y*np.cos(a)))
    pts=np.array(pts); keep=[0]
    for i in range(1,len(pts)):
        if np.hypot(*(pts[i]-pts[keep[-1]]))>.25: keep.append(i)
    return pts[keep]
def disco_mesh():
    p=sulco_xy(); th=np.unwrap(np.arctan2(p[:,1],p[:,0])); r=np.hypot(*p.T)
    # antes: três voltas de entrada; depois: volta fechada
    s=np.sign(th[-1]-th[0]); k=np.radians(1.5)
    antes=[(r[0]+j*k/(2*np.pi)*3.2,th[0]-s*j*k) for j in range(1,900)][::-1]
    depois=[(r[-1],th[-1]+s*j*k) for j in range(1,246)]
    R=np.array([a[0] for a in antes]+list(r)+[a[0] for a in depois]); H=np.array([a[1] for a in antes]+list(th)+[a[1] for a in depois])
    ln=G.LineString(np.c_[R*np.cos(H),R*np.sin(H)]).simplify(.004)
    circ=lambda q:G.Point(0,0).buffer(q,quad_segs=90)
    base=circ(151).difference(circ(3.65))
    ca=ln.buffer(.42)
    for a in (146,125,105): ca=ca.union(circ(a+.6).difference(circ(a)))
    import manifold3d as mf
    def ex(g,h,z):
        rs=[]
        for p in map(G.polygon.orient,(g.geoms if hasattr(g,"geoms") else [g])): rs+=[np.array(p.exterior.coords)[:-1]]+[np.array(i.coords)[:-1] for i in p.interiors]
        return mf.CrossSection(rs).extrude(h).translate([0,0,z])
    m=(ex(base,2,20)-ex(ca,1,21.75)).to_mesh()
    return trimesh.Trimesh(np.asarray(m.vert_properties)[:,:3],np.asarray(m.tri_verts))
def chave_mesh():
    c=[137.482,182.397]; b=K.box([20,9,9]); b.apply_transform(TM([*c,45.5])@Rz(134)); y=K.cylinder(3.5,25.9,sections=40); y.apply_translation([*c,62.95])
    g=K.extrude_polygon(G.LineString([DOB,(141.241,174.905)]).buffer(.4,cap_style=2),5); g.apply_translation([0,0,43]); return trimesh.util.concatenate([b,y,g])
def estado(t):
    z,h=lift(t); return dict(phi=phi(t),a=arm(t),h=h,l=lev(t),z=z,v=knob(t),c=cone(t))
def poses(t):
    M=pose(estado(t)); M["lamina"]=Mlam(lam(t)); p,d=dedo(t); d=np.array(d,float);d/=np.linalg.norm(d); M["dedo"]=frame_z(p,d); return M
def malhas():
    m={k:(v[0],v[1]) for k,v in FIX.items()}; del m["chave"]
    o={k:(load(n),X) for k,(n,X) in m.items()}; o["chave"]=(chave_mesh(),np.eye(4))
    for k in ("tampa","folha_d","folha_e"): o[k]=(load(k),lid)
    mv={k:load("cone_d" if k.startswith("cone") else k) for k in pose(q0) if k!="disco"}
    mv["disco"]=disco_mesh(); mv["lamina"]=LAM; mv["dedo"]=dedo_mesh()
    return o,mv
if __name__=="__main__":
    print("sobe",T_SOBE,"desce",T_DESCE,"toca lâmina",T_ENC,"livre",LIVRE,_dd[-1],"volta",ph[-1])
    print("raio",[round(float(np.hypot(*p)),1) for p in sulco_xy()[[0,-1]]],"capsula z",trimesh.creation.capsule(height=72,radius=7).bounds.tolist())
