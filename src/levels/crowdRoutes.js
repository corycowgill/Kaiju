// Shared reverse flood fields: route thousands of attendees around the same
// fences without a separate path search per person. Rebuild only after damage.
export function createCrowdRoutes(points, gates, blocked, bounds) {
  if(!gates.length) return { distance:()=>Infinity, direction:()=>null, rebuild(){} };
  const xs=gates.map(g=>g.x),zs=gates.map(g=>g.z);
  for(let i=0;i<points.length;i+=2){xs.push(points[i]);zs.push(points[i+1]);}
  if(!xs.length) return { distance:()=>Infinity, direction:()=>null, rebuild(){} };
  const minX=Math.max(bounds?.minX??-Infinity,Math.min(...xs)-24);
  const minZ=Math.max(bounds?.minZ??-Infinity,Math.min(...zs)-24);
  const maxX=Math.min(bounds?.maxX??Infinity,Math.max(...xs)+24);
  const maxZ=Math.min(bounds?.maxZ??Infinity,Math.max(...zs)+24);
  const cell=Math.max(1.5,(maxX-minX)/240,(maxZ-minZ)/240);
  const width=Math.ceil((maxX-minX)/cell)+1,height=Math.ceil((maxZ-minZ)/cell)+1;
  const count=width*height,edges=new Uint8Array(count),open=new Uint8Array(count),queue=new Int32Array(count);
  const fields=[],seeds=[];
  const xy=i=>[minX+(i%width)*cell,minZ+Math.floor(i/width)*cell];
  const index=(x,z)=>Math.max(0,Math.min(height-1,Math.round((z-minZ)/cell)))*width+Math.max(0,Math.min(width-1,Math.round((x-minX)/cell)));
  const offsets=[1,-1,width,-width];
  // The edges to the right (0) and below (2) of cell i; their other halves with them.
  // Thin fences between cell centers must also block the graph edge.
  function link(i,made){
    if(!open[i])return;
    const [x,z]=xy(i);
    for(let k=0;k<4;k+=2){
      const j=i+offsets[k];
      if(j>=count||!open[j]||edges[i]&(1<<k)||(k===0&&j%width===0))continue;
      const [nx,nz]=xy(j);
      if(blocked((x+nx)/2,(z+nz)/2))continue;
      edges[i]|=1<<k;edges[j]|=2<<k;made?.push(i,j);
    }
  }
  function seedOf(gate){
    let seed=-1,best=Infinity;
    const center=index(gate.x,gate.z);
    for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
      const i=center+dz*width+dx;
      if(i<0||i>=count||!open[i])continue;
      const [x,z]=xy(i),d=Math.hypot(x-gate.x,z-gate.z);
      if(d<best){best=d;seed=i;}
    }
    return seed;
  }
  function flood(g){
    const distances=fields[g]||(fields[g]=new Int32Array(count));
    distances.fill(-1);
    const seed=seeds[g]=seedOf(gates[g]);
    if(seed<0)return;
    let head=0,tail=1;queue[0]=seed;distances[seed]=0;
    while(head<tail){const i=queue[head++];for(let k=0;k<4;k++)if(edges[i]&(1<<k)){
      const j=i+offsets[k];if(distances[j]>=0)continue;
      distances[j]=distances[i]+1;queue[tail++]=j;
    }}
  }
  // gone: the structures ({x,z,w,d}) that stopped blocking since the last call. Ground only ever opens, so
  // only the cells they covered are looked at and the distances that got shorter are passed on from there: the
  // same fields as from scratch (which took 8-20 ms, once a second while any of Chicago's 3,800 buildings fell).
  function rebuild(gone){
    if(!gone){
      for(let i=0;i<count;i++){const [x,z]=xy(i);open[i]=blocked(x,z)?0:1;}
      edges.fill(0);
      for(let i=0;i<count;i++)link(i);
      for(let g=0;g<gates.length;g++)flood(g);
      return;
    }
    const made=[],opened=[];
    for(const b of gone){
      const x0=Math.max(0,Math.floor((b.x-b.w/2-.3-minX)/cell)-1),x1=Math.min(width-1,Math.ceil((b.x+b.w/2+.3-minX)/cell)+1);
      const z0=Math.max(0,Math.floor((b.z-b.d/2-.3-minZ)/cell)-1),z1=Math.min(height-1,Math.ceil((b.z+b.d/2+.3-minZ)/cell)+1);
      if(x0>x1||z0>z1)continue;
      opened.push([x0,x1,z0,z1]);
      for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
        const i=iz*width+ix;
        if(!open[i]){const [x,z]=xy(i);if(!blocked(x,z))open[i]=1;}
      }
    }
    for(const [x0,x1,z0,z1] of opened)for(let iz=Math.max(0,z0-1);iz<=z1;iz++)for(let ix=Math.max(0,x0-1);ix<=x1;ix++)link(iz*width+ix,made);
    if(!opened.length)return;
    for(let g=0;g<gates.length;g++){
      if(seedOf(gates[g])!==seeds[g]){flood(g);continue;}
      const d=fields[g],shorter=[];
      const step=(i,j)=>{if(d[i]>=0&&(d[j]<0||d[j]>d[i]+1)){d[j]=d[i]+1;shorter.push(j);}};
      for(let m=0;m<made.length;m+=2){step(made[m],made[m+1]);step(made[m+1],made[m]);}
      for(let head=0;head<shorter.length;head++){const i=shorter[head];for(let k=0;k<4;k++)if(edges[i]&(1<<k))step(i,i+offsets[k]);}
    }
  }
  rebuild();
  return {rebuild,
    distance(g,x,z){const d=fields[g]?.[index(x,z)];return d>=0?d*cell:Infinity;},
    direction(g,x,z){
      const field=fields[g],i=index(x,z);if(!field||field[i]<0)return null;
      let next=i;
      for(let k=0;k<4;k++)if(edges[i]&(1<<k)){
        const j=i+offsets[k];if(field[j]>=0&&field[j]<field[next])next=j;
      }
      if(next===i)return null;
      let [nx,nz]=xy(next);
      const steps=Math.ceil(Math.hypot(nx-x,nz-z)/.3);
      for(let s=1;s<=steps;s++)if(blocked(x+(nx-x)*s/steps,z+(nz-z)*s/steps)){
        // Off-center runners must first clear the corner of their current
        // cell; aiming straight at the next center can cut through a fence.
        [nx,nz]=xy(i);break;
      }
      return {x:nx-x,z:nz-z};
    },
  };
}
