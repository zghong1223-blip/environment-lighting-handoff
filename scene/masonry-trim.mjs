import {Float32BufferAttribute,Vector3} from 'three';
import {subtractConvex,wallFaceSlot} from './wall-cut-geometry.mjs';
import {wallSurfaceGeometry} from './wall-section-geometry.mjs';

const plainFaceUV=()=>[-1,-1];
const up=new Vector3(0,1,0);
const snap=v=>Math.round(v*100000)/100000;
function runs(parts){
 const merged=[];
 for(const [lo,hi] of parts.sort((a,b)=>a[0]-b[0])){
  const last=merged.at(-1);
  if(last&&lo<=last[1]+.00001)last[1]=Math.max(last[1],hi);
  else merged.push([lo,hi]);
 }
 return merged;
}
// Exterior strips follow the union of the wall cells, including stepped tops.
export function masonryGeometry(specs,facing,openings,ground=null){
 const slot=wallFaceSlot[facing],axis=slot<2?0:2;
 const n=new Vector3();n.setComponent(axis,slot%2?1:-1);
 const t=new Vector3(n.z,0,-n.x),along=axis===0?2:0;
 const outside=new Vector3(...specs[0].center).multiplyScalar(.001).dot(n)+specs[0].size[axis]/2000;
 const rects=specs.map(s=>{
  const u=s.center[along]*t.getComponent(along)/1000,v=s.center[1]/1000,du=s.size[along]/2000,dv=s.size[1]/2000;
  return [u-du,u+du,v-dv,v+dv].map(snap);
 });
 const levels=[...new Set(rects.flatMap(r=>r.slice(2)))].sort((a,b)=>a-b);
 const bands=[];
 for(let i=1;i<levels.length;i++){
  const bot=levels[i-1],top=levels[i],mid=(bot+top)/2;
  const spans=runs(rects.filter(r=>r[2]<mid&&mid<r[3]).map(r=>r.slice(0,2)));
  const last=bands.at(-1);
  if(last&&JSON.stringify(last.spans)===JSON.stringify(spans))last.top=top;
  else bands.push({bot,top,spans});
 }
 function point(u,v,d){return t.clone().multiplyScalar(u).addScaledVector(up,v).addScaledVector(n,outside+d).toArray()}
 const faces=[];
 const masks=openings.filter(o=>{
  const center=o.points.reduce((v,p)=>v.add(p),new Vector3()).multiplyScalar(1/o.points.length);
  center.addScaledVector(n,outside-center.dot(n));
  return o.planes.every(p=>center.dot(new Vector3(...p.n))+p.c>=-.002);
 }).map(o=>({loop:o.points.map(p=>[p.dot(t),p.y]),planes:o.planes.filter(p=>Math.abs(n.dot(new Vector3(...p.n)))<.99)}));
 function block(poly,relief,course=0,profile=null,mitre=null){
  const center=poly.reduce(([x,y],[u,v])=>[x+u/poly.length,y+v/poly.length],[0,0]);
  const raised=(u,v,d,bevel=0)=>{
   // Meet the perpendicular stone on the same 45-degree plane, all the
   // way from the wall to the raised face, including the bevel and plinth.
   if(mitre?.left&&Math.abs(u-mitre.a)<.00001)u=mitre.a-d;
   else if(mitre?.right&&Math.abs(u-mitre.b)<.00001)u=mitre.b+d;
   else u+=bevel;
   return point(u,v,d);
  };
  // Chamfered front arrises catch the sun at grazing angles.
  const back=poly.map(([u,v])=>raised(u,v,-.001));
  const lip=poly.map(([u,v])=>raised(u,v,(profile?profile(v):relief)-.006));
  const front=poly.map(([u,v])=>raised(u,v+Math.sign(center[1]-v)*.004,profile?profile(v):relief,Math.sign(center[0]-u)*.004));
  const polygons=[front,[...back].reverse()];
  for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length;polygons.push([back[i],back[j],lip[j],lip[i]],[lip[i],lip[j],front[j],front[i]])}
  // Carry the bevel face index through door/window clipping so its texture
  // still follows the real lip, even when the block is shortened by a reveal.
  const bevelUVs=new Map();
  for(let i=0;i<poly.length;i++){
   const j=(i+1)%poly.length;
   const origin=new Vector3(...lip[i]);
   const along=new Vector3(...lip[j]).sub(origin);
   const length=along.length();
   if(length<1e-6)continue;
   along.divideScalar(length);
   const inward=new Vector3(...front[i]).sub(origin);
   inward.addScaledVector(along,-inward.dot(along));
   const width=inward.length();
   if(width<1e-6)continue;
   inward.divideScalar(width);
   const relative=new Vector3();
   bevelUVs.set(3+2*i,q=>{
    relative.fromArray(q).sub(origin);
    // Stay within one edge of the 900 mm stone texture. The normal map
    // uses this same UV frame on horizontal and vertical arrises.
    return [.1+.8*relative.dot(along)/length,
     (.001+.010*Math.max(0,Math.min(1,relative.dot(inward)/width)))/.9];
   });
  }
  let solids=[polygons.map((points,index)=>({points,material:index}))];
  for(const m of masks)solids=solids.flatMap(s=>subtractConvex(s,m.planes,-1));
  for(const s of solids)for(const face of s)faces.push({
   points:face.points,material:course,uvAt:bevelUVs.get(face.material)||plainFaceUV
  });
 }
 function rect(a,b,c,d,relief,course,profile,mitre){
  if(b-a<=.022||d-c<=.022)return;
  const left=mitre?.left&&Math.abs(a-mitre.a)<.00001?a:a+.003;
  const right=mitre?.right&&Math.abs(b-mitre.b)<.00001?b:b-.003;
  block([[left,c+.003],[right,c+.003],[right,d-.003],[left,d-.003]],relief,course,profile,mitre);
 }
 const corners=specs.flatMap((s,i)=>!s.wallId&&!s.role?[rects[i]]:[]);
 const mitreAt=(a,b,lo,hi)=>({a,b,left:corners.some(r=>r[0]===a&&r[2]<hi&&r[3]>lo),right:corners.some(r=>r[1]===b&&r[2]<hi&&r[3]>lo)});
 // Every elevation is measured from the exterior ground. Upstairs walls keep
 // their normal trim. The three offsets form a projecting foot and weathered slope.
 if(Number.isFinite(ground)){
  for(const {bot,top,spans} of bands)for(const [a,b] of spans){
   const courses=[[0,.13,.94,.12,1],[.13,.41,.74,.085,2],[.41,.64,.89,.079,2],[.64,.755,.68,.103,3]];
   for(const [i,[low,high,length,depth,course]] of courses.entries()){
    const lo=Math.max(bot,ground+low),hi=Math.min(top,ground+high);
    if(hi-lo<.022)continue;
    const mitre=mitreAt(a,b,lo,hi);
    const count=Math.max(1,Math.round((b-a)/length)),step=(b-a)/count;
    const edges=[a,b];
    for(let k=0;k<count;k++){const x=a+(k+(i%2?.5:0))*step;if(x>a+.08&&x<b-.08)edges.push(x)}
    edges.sort((x,y)=>x-y);
    const slope=course===3?v=>depth-.062*Math.max(0,(v-ground-.67)/.085):null;
    for(let k=1;k<edges.length;k++)rect(edges[k-1],edges[k],lo,hi,depth,course,slope,mitre);
   }
  }
 }
 for(const [idx,{bot,top,spans}] of bands.entries()){
  for(const [a,b] of spans){
   const above=bands[idx+1]?.spans||[];
   const cuts=[a,...above.flat().filter(u=>u>a&&u<b),b].sort((x,y)=>x-y);
   for(let i=0;i<cuts.length-1;i++){
    const lo=cuts[i],hi=cuts[i+1],mid=(hi+lo)/2;
    if(above.some(([l,r])=>l<=mid&&mid<=r))continue;
    const count=Math.max(1,Math.round((hi-lo)/.51));
    const crownBase=Math.max(bot,top-.22),mitre=mitreAt(a,b,crownBase,top);
    for(let j=0;j<count;j++)rect(lo+(hi-lo)*j/count,lo+(hi-lo)*(j+1)/count,crownBase,top,.047,0,null,mitre);
   }
   const count=Math.max(1,Math.round((top-bot)/.30));
   for(let k=0;k<count;k++){
    const y=bot+(top-bot)*k/count,h=(top-bot)/count;
    for(const end of [a,b]){
     const w=Math.min((b-a)/2,k%2?.32:.46),u=end===a?a:b-w;
     const capped=!above.some(([l,r])=>l<=u+w/2&&u+w/2<=r);
     const hi=Math.min(y+h,capped?top-.22:top);
     rect(u,u+w,y,hi,k%2?.031:.039,0,null,mitreAt(a,b,y,hi));
    }
   }
  }
 }
 // Frame the actual cut contour, so an arched light or a resized door keeps its outline.
 for(const {loop} of masks){
  const area=loop.reduce((s,[x,y],i)=>{const [u,v]=loop[(i+1)%loop.length];return s+x*v-u*y},0);
  const order=area<0?[...loop].reverse():loop;
  const dirs=order.map(([x,y],i)=>{const [u,v]=order[(i+1)%order.length],len=Math.hypot(u-x,v-y);return [(v-y)/len,(x-u)/len]});
  const outer=order.map(([x,y],i)=>{
   const a=dirs[(i+dirs.length-1)%dirs.length],b=dirs[i],k=.125/Math.max(.35,1+a[0]*b[0]+a[1]*b[1]);
   return [x+k*(a[0]+b[0]),y+k*(a[1]+b[1])];
  });
  const lerp=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
  for(let i=0;i<order.length;i++){
   const j=(i+1)%order.length,A=order[i],B=order[j],C=outer[i],D=outer[j];
   const len=Math.hypot(B[0]-A[0],B[1]-A[1]);if(len<.01)continue;
   const count=Math.max(1,Math.round(len/.38));
   for(let k=0;k<count;k++){
    const l=k/count+.002/len,r=(k+1)/count-.002/len;
    const quad=[lerp(A,B,l),lerp(C,D,l),lerp(C,D,r),lerp(A,B,r)];
    // Omit stones that would overhang a wall end or sit under a ground-level door.
    if(quad.every(([u,v])=>bands.some(b=>v>=b.bot-.0001&&v<=b.top+.0001&&b.spans.some(([a,z])=>u>=a-.0001&&u<=z+.0001))))block(quad,.055);
   }
  }
 }
 const geo=wallSurfaceGeometry(faces);
 const colors=new Float32Array(geo.attributes.position.count*3);
 const tints=[[1,1,1],[.46,.54,.49],[.57,.65,.59],[.92,.93,.84]];
 for(const group of geo.groups){
  const tint=tints[group.materialIndex];
  for(let i=group.start;i<group.start+group.count;i++)colors.set(tint,3*i);
  group.materialIndex=0;
 }
 geo.setAttribute('color',new Float32BufferAttribute(colors,3));
 return geo;
}
