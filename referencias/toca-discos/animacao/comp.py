"""Renderiza as camadas pedidas e mistura: comp.py quadros tamanho spp saida"""
import sys,os,json,subprocess,glob,re,numpy as np
from PIL import Image
os.chdir(os.environ["BLOODSHOT"]); qs=[int(q) for q in sys.argv[1].split(",")] if "-" not in sys.argv[1] else list(range(*(lambda a,b:(int(a),int(b)+1))(*sys.argv[1].split("-")))); size,spp,out=sys.argv[2:5]
W=json.load(open("target/toca/pesos.json")); os.makedirs(out,exist_ok=True); env={**os.environ,"BLOODSHOT_TRACE":"cpu","BLOODSHOT_SPP":spp}
for L,i in((1,0),(2,1),(4,2),(8,3)):
    need=[q for q in qs if W[q][i]>.002 and not os.path.exists(f"{out}/c{L}/f{q}.png")]
    for k in range(0,len(need),10):
        r=subprocess.run(["./target/toca_discos","--size",size,"--scale","1","--stills",f"{out}/c{L}","--at",",".join(f"f{q}" for q in need[k:k+10]),"--set",f"camada={L}","--json"],env=env,capture_output=True,text=True)
        if r.returncode: sys.exit(r.stderr[-1500:]+r.stdout[-500:])
for q in qs:
    a=sum((np.asarray(Image.open(f"{out}/c{L}/f{q}.png").convert("RGB"),np.float32)/255)**2.2*W[q][i] for L,i in((1,0),(2,1),(4,2),(8,3)) if W[q][i]>.002)
    Image.fromarray((np.clip(a,0,1)**(1/2.2)*255+.5).astype(np.uint8)).save(f"{out}/q{q:03d}.png")
