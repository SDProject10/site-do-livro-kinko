"""Escreve malhas, poses e câmera para o Bloodshot: exporta.py PASTA"""
from anima import *
import json
from scipy.interpolate import PchipInterpolator as PI
out=sys.argv[1]; os.makedirs(out+"/obj",exist_ok=True); FPS=30
CV=np.array([[.01,0,0,0],[0,0,.01,0],[0,-.01,0,0],[0,0,0,1.]]); IC=np.linalg.inv(CV)
LOOK=dict(caixa=0,painel=0,impressao=11,motor=2,correia=9,suporte_came=10,chave=7,placa=12,conectores=8,camara_d=14,camara_e=14,mancal=8,base_braco=10,descanso=10,
 potenciometro=10,tampa=1,eixo=2,prato=2,tapete=3,disco=3,selo=4,polia=8,torre=2,empurrador=6,braco=2,capsula=5,contrapeso=10,came=6,elevador=6,botao=3,cone_e=4,cone_d=4,lamina=5,dedo=13,anel_volume=2)
def look(k):
    if k in LOOK: return LOOK[k]
    return {"falante":10,"grade":3,"anel":2,"pe":3}.get(k.split("_")[0],2)
# camadas: 1 = inteiro, 2 = raio-X (sem casca e sem prato), 4 = sem casca, 8 = inteiro com tampa
CASCA=("painel","impressao","caixa","tampa","grade_e","grade_d","base_braco","folha_d","folha_e","dobradica_d","dobradica_e","parafusos")
def camadas(k): return 8 if k=="tampa" else 9 if k in CASCA else 13 if k in("prato","tapete","disco") else 15
def peso(t):
    """quanto de cada camada entra no quadro: inteiro, raio-X, sem casca"""
    w0=1-.88*ss((t-.42)/.25)+.88*ss((t-4.3)/.4); x=ss((t-.45)/.25)-ss((t-1.00)/.22)
    v=.34 if t>4.15 else 0   # tampa fumê: 34% opaca, só onde aparece
    return w0*(1-v),(1-w0)*x,(1-w0)*(1-x),w0*v
# tempo, mira, olho, abertura vertical
CAM=[(0,(92,-138,88),(190,-480,330),27),(.40,(92,-138,88),(186,-470,335),27),
 (.84,(-72,62,85),(40,-400,560),34),(1.00,(-72,62,85),(48,-396,560),34),
 (1.24,(82,-72,92),(360,-330,400),35),(1.52,(82,-70,92),(366,-318,392),35),
 (1.76,(156,100,96),(450,-90,240),30),(2.94,(152,100,96),(462,-50,232),30),
 (3.12,(138,140,72),(270,-90,370),24),(3.30,(136,176,47),(66,58,390),12),(4.22,(136,176,47),(60,66,385),10),
 (4.70,(0,25,105),(620,-1080,1060),38),(5.0,(0,25,105),(628,-1080,1052),38)]
kt=[c[0] for c in CAM]; ka=PI(kt,np.array([[*c[1],*c[2],c[3]] for c in CAM],float))
o,mv=malhas(); nomes=list(o)+list(mv)
marca=K.box([2.2,.3,5.0]); NM=30
# caminho da correia: arco no prato (raio 97), reta, arco na polia (raio 9)
def correia_ponto(s):
    c=np.array([0,0.]);d=110.30866;a=np.arccos(88/d); L1=97*(2*np.pi-2*a); L2=np.sqrt(d*d-88**2); L3=9*2*a; LT=L1+2*L2+L3; s%=LT
    if s<L1: th=a+s/97; p=97*np.array([np.cos(th),np.sin(th)]); g=th+np.pi/2
    elif s<L1+L2:
        u=(s-L1)/L2; p=(1-u)*97*np.array([np.cos(-a),np.sin(-a)])+u*(np.array([d,0])+9*np.array([np.cos(-a),np.sin(-a)])); g=-a+np.pi/2
    elif s<L1+L2+L3: th=-a+(s-L1-L2)/9; p=np.array([d,0])+9*np.array([np.cos(th),np.sin(th)]); g=th+np.pi/2
    else:
        u=(s-L1-L2-L3)/L2; p=(1-u)*(np.array([d,0])+9*np.array([np.cos(a),np.sin(a)]))+u*97*np.array([np.cos(a),np.sin(a)]); g=a+np.pi/2
    return p,g,LT
def Mmarca(i,t):
    LT=correia_ponto(0)[2]; p,g,_=correia_ponto(i*LT/NM+rd(phi(t))*96); return T((-48,42,87.5))@Rz(135)@T((*p,0))@Rz(np.degrees(g))
i=0; lk=[]
def grava(m):
    global i
    v=trimesh.transform_points(m.vertices,CV); open(f"{out}/obj/{i}.obj","w").write("\n".join(["v %.6f %.6f %.6f"%tuple(p) for p in v]+["f %d %d %d"%tuple(f+1) for f in m.faces])+"\n"); i+=1
for k in nomes: grava(o[k][0] if k in o else mv[k]); lk.append(look(k))
for j in range(NM): grava(marca); lk.append(11)
open(out+"/pecas.txt","w").write(" ".join(map(str,lk)))
with open(out+"/poses.txt","w") as f:
    for fr in range(int(DUR*FPS)+1):
        t=min(fr/FPS,DUR); M=poses(t); c=ka(t); w=lambda p:(p[0]/100,p[2]/100,-p[1]/100); row=[*w(c[3:6]),*w(c[:3]),c[6]]
        for k in nomes+list(range(NM)):
            X=Mmarca(k,t) if isinstance(k,int) else (o[k][1] if k in o else M[k]); a=15 if isinstance(k,int) else camadas(k)
            Y=CV@X@IC; row+=[a,*Y[:3,0],*Y[:3,1],*Y[:3,2],*Y[:3,3]]
        f.write(" ".join("%.6f"%x for x in row)+"\n")
json.dump([peso(min(f/FPS,DUR)) for f in range(int(DUR*FPS)+1)],open(out+"/pesos.json","w")); print(len(lk),"peças",sum(1 for _ in open(out+"/poses.txt")),"quadros")
