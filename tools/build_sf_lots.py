"""Houses of the map that the level cannot stand up: their boxes reach into a street that runs at a slant (Columbus Avenue, Market Street)
and are dropped whole, and the block lay bare. Boxes of their own inside what is left of their outline, written into
assets/levels/sf_streets.json as lots: [[x, z, w, d, rot, h, zone, style] ..] (sfStreets.js slantedLots).

    python tools/build_sf_lots.py <folder with streets.json and drawn.json>

after build_sf_streets.py (which leaves the lots there are as they are, and wants to be run once more after it, with a drawn.json of
the level as it then stands, for the pavements between). The files come out of the level: streets.json [[width, [[x, z] ..]] ..] every
street as it is drawn, alleys too (loadSfLayout().roads; a lot in an alley is dropped again when the level starts), drawn.json
[[x, z, w, d, h, [hw, hd, c, s] | 0] ..] the buildings that stand (world.buildings, obb where turned), lots among them. The lots that
stand stay as they are, by number (what they look like goes by it); the others give up their places to new ones."""
import collections, glob, json, math, os, re, sys
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, box, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'; IN = sys.argv[1]
L=json.load(open(R+'assets/levels/sf_layout.json',encoding='utf8')); S=json.load(open(R+'assets/levels/sf_streets.json',encoding='utf8'))
fix=lambda q:(lambda g:g if g.is_valid else g.buffer(0))(Polygon(q))
walk=unary_union([LineString(q).buffer(w/2+.66,quad_segs=3) for w,q in json.load(open(IN+'/streets.json')) if len(q)>1])
def rect(x,z,w,d,c,s): return Polygon([(x+c*u*w/2+s*v*d/2, z-s*u*w/2+c*v*d/2) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))])
D=[rect(x,z,o[0]*2,o[1]*2,o[2],o[3]) if o else box(x-w/2,z-d/2,x+w/2,z+d/2) for x,z,w,d,h,o in json.load(open(IN+'/drawn.json')) if h>.5]; TD=STRtree(D)
other=[fix(p['polygon']) for p in L['parks'] if len(p['polygon'])>2]+[fix(w['polygon']) for w in L['water'] if len(w.get('polygon') or [])>2]+[box(*y) for y in S['yard']]+[Polygon([(-58.3,-109.6),(-58.8,-118.8),(-45.4,-110.4)]).buffer(.4), Point(-49.9,-111.7).buffer(2.4)]
other+=[rect(l['x'],l['z'],l['w'],l['d'],math.cos(l.get('rot') or 0),math.sin(l.get('rot') or 0)) for l in L['landmarks'] if l.get('kind') not in('district','line','bridge')]; TO=STRtree(other)
taken={'fill_b%d'%i for i in (0,1,2,3,16)} # (on the railway's yard and Willie Mays Plaza: sfStation.js clearYard)
[taken.update(re.findall(r"'((?:fill_)?b\d+)'",open(f,encoding='utf8').read())) for f in glob.glob(R+'src/levels/sf*.js')]
def biggest(p,ang,st=.3):
    c,s=math.cos(ang),math.sin(ang); q=shapely.transform(p,lambda a:np.c_[a[:,0]*c-a[:,1]*s,a[:,0]*s+a[:,1]*c]); X0,Z0,X1,Z1=q.bounds; nx,nz=int((X1-X0)/st),int((Z1-Z0)/st)
    if nx<4 or nz<4: return None
    gx,gz=np.meshgrid(X0+(np.arange(nx)+.5)*st,Z0+(np.arange(nz)+.5)*st); M=shapely.contains_xy(q,gx,gz); H=np.zeros(nx,int); best=(0,)
    for j in range(nz):
        H=np.where(M[j],H+1,0); st_=[]
        for i in range(nx+1):
            h=H[i] if i<nx else 0; k=i
            while st_ and st_[-1][1]>=h:
                k,hh=st_.pop(); w,d=(i-k)*st,hh*st
                if min(w,d)>=1.7 and w*d>best[0] and max(w,d)<4.5*min(w,d): best=(w*d,X0+k*st+w/2,Z0+(j+1)*st-d/2,w,d)
            st_.append((k,h))
    if best[0]==0: return None
    _,x,z,w,d=best; return (x*c+z*s, -x*s+z*c, w, d, ang)
out=[]; n=0
for b in L['buildings']:
    if b.get('landmark') or b['id'] in taken or b['height']<1.1: continue
    p=fix(b['footprint']); 
    if p.area<7: continue
    near=[D[i] for i in TD.query(p)]; got=p.intersection(unary_union(near)).area/p.area if near else 0
    if got>.4: continue
    rem=p.difference(unary_union([walk]+[d.buffer(.12,join_style=2) for d in near]+[other[i] for i in TO.query(p)])); made=[]
    ring=list(p.minimum_rotated_rectangle.exterior.coords); E=[(math.hypot(x1-x0,z1-z0),-math.atan2(z1-z0,x1-x0)) for q in [list(p.exterior.coords)] for (x0,z0),(x1,z1) in zip(q,q[1:])]+[(9,-math.atan2(ring[1][1]-ring[0][1],ring[1][0]-ring[0][0]))]
    A=[]; 
    for l,a in sorted(E,reverse=True):
        a=(a+math.pi/4)%(math.pi/2)-math.pi/4
        if l>2 and all(abs(a-q)>.06 for q in A): A.append(a)
    for _ in range(5):
        parts=[g for g in getattr(rem,'geoms',[rem]) if g.geom_type=='Polygon' and g.area>4]
        c=[r for g in parts for a in A[:5] for r in [biggest(g,a)] if r]
        if not c: break
        r=max(c,key=lambda r:r[2]*r[3])
        if r[2]*r[3]<4.5: break
        made.append(r); rem=rem.difference(rect(*r[:4],math.cos(r[4]),math.sin(r[4])).buffer(.1,join_style=2))
    if made: n+=1
    for x,z,w,d,a in made: out.append([round(float(v),k) for v,k in ((x,2),(z,2),(w,2),(d,2),(a,3))]+[b['height'],b['zone'],b.get('style') or ''])
was=S.get('lots') or []; box_=lambda o:rect(*o[:4],math.cos(o[4]),math.sin(o[4]))
stands=[bool(sum(D[i].intersection(box_(o)).area for i in TD.query(box_(o)))>.45*o[2]*o[3]) for o in was]; new=sorted(out,key=lambda o:-o[2]*o[3]); out=[]
for o,s in zip(was,stands): out.append(o if s or not new else new.pop(0)) # (one that is dropped keeps its number while there is no other for it)
out+=new
print(n,'houses anew,',sum(stands),'lots kept of',len(was),', now',len(out),', area',round(sum(o[2]*o[3] for o in out))); print(collections.Counter(o[6] for o in out))
S['lots']=out; json.dump(S,open(R+'assets/levels/sf_streets.json','w',encoding='utf8',newline='\n'),separators=(',',':'),ensure_ascii=False)
