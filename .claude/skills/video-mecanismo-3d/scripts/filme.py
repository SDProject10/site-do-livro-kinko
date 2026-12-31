"""Liga a cena em Python ao motor Bloodshot.

Peca(nome, malha, material, camadas): malha trimesh em mm, na posição de repouso ou local.
camadas: soma de 1 (inteiro), 2 (raio-X) e 4 (sem casca). Casca = 1; peça interna = 7; o que o raio-X esconde = 5.
exporta(pecas, poses, camera, pesos, dur): poses(t) -> {nome: matriz 4x4}; peça ausente fica parada.
camera(t) -> (olho, mira, abertura vertical em graus, inclinação); pesos(t) -> (inteiro, raio-X, sem casca), soma 1.
Eixos: Z para cima, milímetros, chão em z = 0 (ajuste com `chao`)."""
import json,os,shutil
from dataclasses import dataclass
import numpy as np,trimesh
MOTOR=os.environ.get("MOTOR",os.path.expanduser("~/bloodshot"))
def srgb(r,g,b): c=np.array([r,g,b])/255; return tuple(np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4))
# nome: (vermelho, verde, azul em luz linear, rugosidade, metal, verniz)
MATERIAIS={"madeira":(*srgb(122,66,38),.42,0,.25),"preto":(*srgb(30,30,34),.33,0,.25),"laranja":(*srgb(240,108,36),.5,0,.25),"vermelho":(*srgb(222,44,34),.35,0,.25),
 "amarelo":(*srgb(244,168,44),.35,0,.25),"azul":(*srgb(62,112,190),.4,0,.25),"verde":(*srgb(42,120,86),.5,0,.25),"grafite":(*srgb(92,97,104),.5,0,.25),
 "branco":(*srgb(242,238,230),.6,0,.25),"pele":(*srgb(226,172,138),.55,0,.25),"bege":(*srgb(150,126,104),.7,0,.25),"aco":(.74,.76,.78,.28,1,0),"latao":(.83,.58,.22,.25,1,0)}
@dataclass
class Peca:
    nome:str; malha:object; material:str="grafite"; camadas:int=7
CV=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1.]])
def ss(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def exporta(pecas,poses,camera,pesos=lambda t:(1,0,0),dur=5.0,fps=30,escala=.01,chao=0.,fundo=(.050,.092,.135),diafragma=32.,motor=None):
    motor=motor or MOTOR; out=motor+"/target/mecanismo"; shutil.rmtree(out+"/obj",ignore_errors=True); os.makedirs(out+"/obj")
    C=CV.copy(); C[:3,:3]*=escala; C[1,3]=-chao*escala; IC=np.linalg.inv(C); mats=list(MATERIAIS)
    for i,p in enumerate(pecas):
        v=trimesh.transform_points(p.malha.vertices,C); open(f"{out}/obj/{i}.obj","w").write("\n".join(["v %.6f %.6f %.6f"%tuple(x) for x in v]+["f %d %d %d"%tuple(f+1) for f in p.malha.faces])+"\n")
    open(out+"/pecas.txt","w").write(" ".join(str(mats.index(p.material)) for p in pecas))
    open(out+"/materiais.txt","w").write("\n".join(" ".join("%.5f"%x for x in MATERIAIS[m]) for m in mats))
    open(out+"/info.txt","w").write(" ".join(map(str,[fps,round(dur*1000),diafragma,*fundo])))
    N=round(dur*fps); w=lambda p:trimesh.transform_points([p],C)[0]
    with open(out+"/poses.txt","w") as f:
        for q in range(N+1):
            t=min(q/fps,dur); M=poses(t); e,m,fv,rl=camera(t); row=[*w(e),*w(m),fv,rl]
            for p in pecas:
                Y=C@M.get(p.nome,np.eye(4))@IC; row+=[p.camadas,*Y[:3,0],*Y[:3,1],*Y[:3,2],*Y[:3,3]]
            f.write(" ".join("%.6f"%x for x in row)+"\n")
    json.dump(dict(fps=fps,quadros=N,pesos=[[float(x) for x in pesos(q/fps)] for q in range(N)]),open(out+"/pesos.json","w")); print(len(pecas),"peças,",N,"quadros ->",out)
