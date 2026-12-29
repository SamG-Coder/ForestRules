"""Optional source parity test. Requires Git, numpy, scipy and Pillow.
Read the named public EnglandRPG revision without importing the game. Run only
the five named pure measurement functions on the same deterministic fixtures as JS.
"""
import sys, subprocess, json, ast, hashlib
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import distance_transform_edt

revision = '1f162db697928966c82f032faf780310dde18ecb'
checks = {}
def original(path, name):
    src = subprocess.check_output(['git','-C',sys.argv[1],'show',revision+':tools/'+path])
    checks[path] = hashlib.sha256(src).hexdigest()
    tree = ast.parse(src)
    body = [n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name==name]
    assert len(body)==1
    env = {'np':np,'coo_matrix':coo_matrix,'connected_components':connected_components}
    exec(compile(ast.Module(body=body,type_ignores=[]),path,'exec'),env)
    return env[name]

surfaces=original('way/repeats.py','surfaces')
stretch=original('way/charts.py','stretch')
measure=original('way/heat.py','measure')
spread=original('city/bare.py','spread')
p=np.array([[0,0,0],[4,.2,0],[4,.6,3],[0,.1,3],[7,2,8],[9,2.5,8],[9,1,9],[7,1,9]],float)
uv=np.array([[.1,.4],[3.8,.2],[3,5],[0,4.5],[.1,.2],[1.5,.2],[1.4,.5],[0,.4]],float)
f=np.array([[0,2,1],[0,3,2],[4,6,5],[4,7,6]])
v=np.zeros((len(p),12))
v[:,:3]=p
v[:,10:]=uv
values=surfaces(p,uv,f)
ratios=stretch(v,f)
# EnglandRPG is Z-up. Rotate to that coordinate system without mirroring.
q=p[:,[0,2,1]].copy()
q[:,1]*=-1
_,steep,_,_,fold=measure(q,f)
mask=np.zeros((32,32),bool)
points=spread(p[:,[0,2]],f,.4)
ij=np.floor((points+.037)*2).astype(int)
mask[ij[:,1],ij[:,0]]=True
data={'source':revision,'files':checks,'points':p.tolist(),'uv':uv.tolist(),'faces':f.tolist(),'components':np.array(values).T.tolist(),'stretch':np.array(ratios).T.tolist(),'steep':steep.tolist(),'fold':fold.tolist(),'mask':np.flatnonzero(mask).tolist(),'distances':(distance_transform_edt(~mask)*.5).ravel().tolist()}
print(json.dumps(data))
