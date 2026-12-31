"""Peças, posições e contatos do toca-discos (mm)."""
import numpy as np, trimesh, os, sys
from trimesh.transformations import rotation_matrix as RM, translation_matrix as TM
STL=os.environ["STL"]  # pasta com as peças do modelo em STL (caixa.stl, prato.stl...)
rd=np.radians
def load(n): 
    m=trimesh.load(f"{STL}/{n}.stl"); m.merge_vertices(); return m
AT=dict(prato=(-48,42,80),polia=(-126,120,80),braco=(150,150,80),vol=(83,-155,80),curso=(127.2,98.8,80),came=(127.2,98.8,58),e=(-170,-153,80),d=(170,-153,80))
def T(p): return TM(p)
def Rz(a): return RM(rd(a),[0,0,1])
FIX={n:(n,np.eye(4)) for n in "caixa painel impressao motor correia suporte_came chave placa conectores camara_d camara_e dobradica_d dobradica_e".split()}
for s in "ed":
    for n in ("falante","grade","anel"): FIX[f"{n}_{s}"]=(n+"_d",T(AT[s])@T((0,0,.2 if n=="grade" else 0)))
FIX["mancal"]=("mancal",T(AT["prato"])); FIX["base_braco"]=("base_braco",T(AT["braco"])); FIX["descanso"]=("descanso",T(AT["braco"]))
FIX["potenciometro"]=("potenciometro",T(AT["vol"])); FIX["anel_volume"]=("anel_volume",T(AT["vol"]))
lid=T((0,211,84))@RM(rd(-62),[1,0,0])@T((0,-211,-84))
for i,(x,y) in enumerate([(-180,-165),(180,-165),(-180,165),(180,165)]): FIX["pe_"+"abcd"[i]]=("pe_a",T((x,y,0)))
def pose(q):
    """q: phi prato, a braço de lado, h braço para cima, l alavanca, z elevador, v volume, ce/cd cones"""
    M={}
    for n in "eixo prato tapete disco selo".split(): M[n]=T(AT["prato"])@Rz(q["phi"])
    M["polia"]=T(AT["polia"])@Rz(12*q["phi"])
    t=T(AT["braco"])@Rz(q["a"]); M["torre"]=t; M["empurrador"]=t
    b=t@T((0,0,34))@RM(rd(q["h"]),[-1,0,0]); M["braco"]=b; M["capsula"]=b; M["contrapeso"]=b@T((0,22,0))
    M["came"]=T(AT["came"])@RM(rd(q["l"]),[1,0,0]); M["elevador"]=T(AT["curso"])@T((22.8,51.2,q["z"]))
    M["botao"]=T(AT["vol"])@Rz(q["v"])
    M["cone_e"]=T(AT["e"])@T((0,0,q["c"])); M["cone_d"]=T(AT["d"])@T((0,0,q["c"]))
    return M
