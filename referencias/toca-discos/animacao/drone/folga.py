"""Menor distância entre a câmera de drone e qualquer peça"""
from anima import *
import drone,trimesh
o,mv=malhas(); best=(1e9,)
for t in np.arange(0,5.01,.1):
    M=poses(t); e=drone.camera(t)[0]
    for k in list(o)+list(mv):
        if k=="tampa": continue
        m,X=(o[k] if k in o else (mv[k],M[k])); p=trimesh.transform_points([e],np.linalg.inv(X))
        lo,hi=m.bounds; d=np.linalg.norm(np.maximum(0,np.maximum(lo-p[0],p[0]-hi)))
        if d<best[0]: best=(d,k,t)
print("menor folga (até a caixa que envolve a peça): %.0f mm, %s, %.1f s"%best)
