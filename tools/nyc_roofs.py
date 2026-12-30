# Where a water tank or a billboard can stand on New York's one-off houses: the largest flat roof of each model, and a place on it
# clear of its edges. Written into assets/levels/nyc_streets.json as `roofs` { id: [x, z, y, clear radius] }, in map units.
# usage: python -I tools/nyc_roofs.py      (after tools/build_nyc_streets.py, which writes that file anew)
import json,struct,math,os,re
import numpy as np
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
s=open(R+'src/levels/nyc_heroes.js').read(); H=json.loads(re.sub(r',\s*\]',']',s[s.index('[',s.index('NYC_HEROES')):s.index('];')+1]))
def load(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]; out=[]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; T={5126:'<f4',5123:'<u2',5125:'<u4',5122:'<i2',5121:'u1',5120:'i1'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride'); d=np.dtype(T)
        if st and st!=d.itemsize*c: return np.array([np.frombuffer(B,d,c,o+k*st) for k in range(a['count'])])
        return np.frombuffer(B,d,a['count']*c,o).reshape(-1,c)
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        t=np.array(nd.get('translation',[0,0,0])); sc=np.array(nd.get('scale',[1,1,1]))
        for p in j['meshes'][nd['mesh']]['primitives']:
            P=acc(p['attributes']['POSITION']).astype(float)*sc+t; I=acc(p['indices']).reshape(-1,3).astype(int); out.append((P,I))
    return out
out={}
for h in H:
    try: parts=load(R+'assets/buildings/nyc/'+h['file'])
    except Exception as e: print(h['id'],e); continue
    lev={}; parts=[(P*.2,I) for P,I in parts]
    for P,I in parts:
        A,B,C=P[I[:,0]],P[I[:,1]],P[I[:,2]]; n=np.cross(B-A,C-A); ar=np.linalg.norm(n,axis=1)/2; ok=(ar>1e-4); ny=np.zeros(len(ar)); ny[ok]=n[ok,1]/(2*ar[ok])
        for k in np.where(ok&(ny>.98)&(A[:,1]>h['height']*.5))[0]: lev.setdefault(round(float(A[k,1])*5)/5,[]).append((ar[k],A[k],B[k],C[k]))
    best=[]
    for y,t in lev.items():
        s=sum(q[0] for q in t)
        if s>3: best.append((s,y,t))
    best.sort(key=lambda q:-q[0]); r=[]
    top=max([y for _,y,_ in best],default=0)
    for s,y,t in best[:2]:
        # a point as far as can be from the edge of this level's triangles, by a raster
        xs=[p[0] for q in t for p in q[1:]]; zs=[p[2] for q in t for p in q[1:]]; x0,x1,z0,z1=min(xs),max(xs),min(zs),max(zs); c=.25; w,d=int((x1-x0)/c)+3,int((z1-z0)/c)+3
        g=np.zeros((d,w),bool); X=x0+(np.arange(w)-1)*c; Z=z0+(np.arange(d)-1)*c; XX,ZZ=np.meshgrid(X,Z)
        for _,a,b,cc in t:
            f=lambda p,q:(q[0]-p[0])*(ZZ-p[2])-(q[2]-p[2])*(XX-p[0]); e1,e2,e3=f(a,b),f(b,cc),f(cc,a); g|=((e1>=-1e-6)&(e2>=-1e-6)&(e3>=-1e-6))|((e1<=1e-6)&(e2<=1e-6)&(e3<=1e-6))
        # higher levels stand on it
        for s2,y2,t2 in best:
            if y2>y+.3:
                for _,a,b,cc in t2:
                    f=lambda p,q:(q[0]-p[0])*(ZZ-p[2])-(q[2]-p[2])*(XX-p[0]); e1,e2,e3=f(a,b),f(b,cc),f(cc,a); g&=~(((e1>=-1e-6)&(e2>=-1e-6)&(e3>=-1e-6))|((e1<=1e-6)&(e2<=1e-6)&(e3<=1e-6)))
        dist=np.zeros_like(g,int); cur=g.copy(); k=0
        while cur.any() and k<40:
            dist[cur]=k+1; k+=1; n=cur.copy(); n[1:]&=cur[:-1]; n[:-1]&=cur[1:]; n[:,1:]&=cur[:,:-1]; n[:,:-1]&=cur[:,1:]; n[0]=n[-1]=False; n[:,0]=n[:,-1]=False; cur=n
        if dist.max()*c<.9: continue
        # (toward the back corner, not the middle: where the clear radius is at least 0.9)
        cand=np.argwhere(dist*c>=min(dist.max()*c,1.0)); i=cand[sum(map(ord,h['id']))%len(cand)]
        r.append([round(float(X[i[1]]+h['x']),2),round(float(Z[i[0]]+h['z']),2),round(y,2),round(float(dist[i[0],i[1]]*c),2)])
    if r: out[h['id']]=r
f=R+'assets/levels/nyc_streets.json'; J=json.load(open(f,encoding='utf8')); J['roofs']={k:v[0] for k,v in out.items()}
json.dump(J,open(f,'w',encoding='utf8'),separators=(',',':'),ensure_ascii=False); print(len(out),'roofs',os.path.getsize(f))
