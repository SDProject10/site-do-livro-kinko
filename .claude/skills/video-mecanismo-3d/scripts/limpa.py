"""Render sem granulado: limpa.py QUADROS LARGURAxALTURA AMOSTRAS SAIDA   (QUADROS: 0-149 ou 0,20,75)
Renderiza a luz crua, limpa com Open Image Denoise guiado por cor e relevo, dá a cor final e reduz para FIM=LxA.
Ajustes por variável de ambiente: MOTOR, FIM, EXPO (1.5), SAT (1.12), REFAZ=1 (refaz só a cor, reaproveitando a luz crua)."""
import sys,os,json,subprocess,glob,ctypes,numpy as np
for p in glob.glob(sys.prefix+"/lib/libtbb.so.12")+["/usr/local/lib/libtbb.so.12","libtbb.so.12"]:
    try: ctypes.CDLL(p,ctypes.RTLD_GLOBAL); break
    except OSError: pass
import oidn,OpenEXR
from PIL import Image; from scipy.ndimage import gaussian_filter
from filme import MOTOR
if len(sys.argv)<5: sys.exit(__doc__)
a,size,spp,out=sys.argv[1:5]; out=os.path.abspath(out); os.chdir(MOTOR); os.makedirs(out,exist_ok=True)
qs=[int(q) for q in a.split(",")] if "-" not in a else list(range(int(a.split("-")[0]),int(a.split("-")[1])+1))
FIM=tuple(int(x) for x in os.environ.get("FIM",size).split("x")); W=json.load(open("target/mecanismo/pesos.json"))["pesos"]; CAM=((1,0),(2,1),(4,2))
env={**os.environ,"BLOODSHOT_TRACE":"cpu","BLOODSHOT_SPP":spp,"BLOODSHOT_AOV":"albedo,normal"}
def exr(p):
    c=OpenEXR.File(p).channels(); k="RGB" if "RGB" in c else "RGBA" if "RGBA" in c else None
    x=c[k].pixels if k else np.stack([c[n].pixels for n in(("R","G","B") if "R" in c else sorted(c)[:3])],-1); return np.ascontiguousarray(x[...,:3].astype(np.float32))
dev=oidn.NewDevice(); oidn.CommitDevice(dev)
def filtra(img,**g):
    h,w=img.shape[:2]; o=np.zeros_like(img); f=oidn.NewFilter(dev,"RT")
    for n,x in {**g,"color":img,"output":o}.items(): oidn.SetSharedFilterImage(f,n,x,oidn.FORMAT_FLOAT3,w,h)
    oidn.CommitFilter(f); oidn.ExecuteFilter(f); oidn.ReleaseFilter(f); return o
def limpo(L,q):
    c=exr(f"{out}/c{L}/f{q}.exr"); d=f"{out}/g{L}_{q}"; al=np.clip(exr(glob.glob(d+"/*albedo*")[0]),0,1); no=exr(glob.glob(d+"/*normal*")[0])
    m=np.log1p(8*(float(c.max())+1e-6)); y=filtra(np.ascontiguousarray((np.log1p(8*c)/m).astype(np.float32)),albedo=al,normal=no); return np.expm1(np.clip(y,0,1)*m)/8   # o filtro trabalha em 0..1
def aces(x):
    x=x@np.array([[.59719,.076,.0284],[.35458,.90834,.13383],[.04823,.01566,.83777]]); x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081)
    return np.clip(x@np.array([[1.60475,-.10208,-.00327],[-.53108,1.10813,-.07276],[-.07367,-.00605,1.07602]]),0,1)
EXPO,SAT=float(os.environ.get("EXPO",1.5)),float(os.environ.get("SAT",1.12))
def cor(x):
    x=np.clip(x,0,None)*EXPO; b=np.stack([gaussian_filter(np.clip(x[...,i]-1.6,0,6),x.shape[1]/60) for i in range(3)],-1); x=aces(x+.12*b)
    l=(x@[.2126,.7152,.0722])[...,None]; x=np.clip(l+(x-l)*SAT,0,1); return np.where(x<.0031308,12.92*x,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
for q in qs:
    if os.path.exists(f"{out}/q{q:03d}.png") and not os.environ.get("REFAZ"): continue
    s=0
    for L,i in CAM:
        if W[q][i]<=.002: continue
        if not os.path.exists(f"{out}/c{L}/f{q}.exr"):
            r=subprocess.run(["./target/mecanismo_filme","--size",size,"--scale","1","--stills",f"{out}/c{L}","--at",f"f{q}","--set",f"camada={L}","--negative","--json"],env={**env,"BLOODSHOT_AOV_DIR":f"{out}/g{L}_{q}"},capture_output=True,text=True)
            if r.returncode: sys.exit(r.stderr[-1500:]+r.stdout[-500:])
        s=s+limpo(L,q)*W[q][i]
    Image.fromarray((cor(s)*255+.5).astype(np.uint8)).resize(FIM,Image.LANCZOS).save(f"{out}/q{q:03d}.png"); print("quadro",q,flush=True)
