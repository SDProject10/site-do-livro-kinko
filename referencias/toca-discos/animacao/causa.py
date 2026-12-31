"""Cada peça só anda enquanto encosta em quem a empurra."""
from anima import *
o,mv=malhas(); FPS=120; TOL=.06  # mm; o pino do braço tem 0,1 mm de folga de projeto no garfo
def cm(m,M): c=C.CollisionManager(); c.add_object("x",m,M); return c
cor=(o["correia"]); 
REGRAS=[("botao","dedo"),("correia","polia"),("prato","correia"),("tapete","prato"),("disco","tapete"),("braco_lado","disco"),("torre","braco"),("came","dedo"),("elevador","came"),("braco_cima","elevador"),("lamina","empurrador")]
def anda(n,t,u):
    a,b=estado(t),estado(u); f=dict(botao="v",came="l",elevador="z",braco_cima="h",braco_lado="a",torre="a").get(n)
    if f: return abs(a[f]-b[f])>1e-4
    if n=="lamina": return abs(lam(t)-lam(u))>1e-4
    return abs(a["phi"]-b["phi"])>1e-4
mal={}; ini={}
for i in range(int(DUR*FPS)):
    t,u=i/FPS,(i+1)/FPS; M=poses(t); M2=poses(u)
    for n,c in REGRAS:
        if not anda(n,t,u): continue
        ini.setdefault(n,t); k=n.split("_")[0]; r=[]
        for m in (M,M2):
            A=cor if k=="correia" else (mv["capsula" if n=="braco_lado" else k],m["capsula" if n=="braco_lado" else k])
            B=cor if c=="correia" else (mv[c],m[c]); r.append(cm(*A).min_distance_other(cm(*B)))
        if min(r)>(.11 if n=="torre" else TOL): mal.setdefault((n,c),[]).append((round(t,3),round(min(r),3)))
print("início de cada movimento",{k:round(v,3) for k,v in ini.items()})
print("andou sem toque:",{k:(len(v),v[0],v[-1],max(x[1] for x in v)) for k,v in mal.items()} or "nenhuma")
