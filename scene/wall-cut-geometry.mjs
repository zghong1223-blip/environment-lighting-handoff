// Convex solid subtraction, used to make real, shadow-casting window openings.
const eps=1e-7;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/Math.hypot(...a));
export function boxFaces(center,size){
 const [x,y,z]=center,[a,b,c]=size.map(v=>v/2),p=(i,j,k)=>[x+i*a,y+j*b,z+k*c];
 return [
  [p(1,-1,-1),p(1,1,-1),p(1,1,1),p(1,-1,1)],
  [p(-1,-1,1),p(-1,1,1),p(-1,1,-1),p(-1,-1,-1)],
  [p(-1,1,-1),p(-1,1,1),p(1,1,1),p(1,1,-1)],
  [p(-1,-1,1),p(-1,-1,-1),p(1,-1,-1),p(1,-1,1)],
  [p(1,-1,1),p(1,1,1),p(-1,1,1),p(-1,-1,1)],
  [p(-1,-1,-1),p(-1,1,-1),p(1,1,-1),p(1,-1,-1)]
 ].map((points,material)=>({points,material}));
}
function clip(faces,plane,positive,capMaterial){
 const sign=positive?1:-1,dist=p=>sign*(dot(plane.n,p)+plane.c),out=[],cuts=[];
 for(const face of faces){
  const points=[];
  for(let i=0;i<face.points.length;i++){
   const a=face.points[i],b=face.points[(i+1)%face.points.length],da=dist(a),db=dist(b);
   if(da>=-eps)points.push(a);
   if((da>eps&&db< -eps)||(da< -eps&&db>eps)){const p=add(a,mul(sub(b,a),da/(da-db)));points.push(p);cuts.push(p)}
  }
  if(points.length>=3)out.push({points,material:face.material});
 }
 const unique=[];for(const p of cuts)if(!unique.some(q=>Math.hypot(...sub(p,q))<eps))unique.push(p);
 if(capMaterial!=null&&unique.length>=3){
  const center=mul(unique.reduce(add,[0,0,0]),1/unique.length),normal=mul(plane.n,-sign),u=unit(sub(unique[0],center)),v=cross(normal,u);
  unique.sort((a,b)=>Math.atan2(dot(sub(a,center),v),dot(sub(a,center),u))-Math.atan2(dot(sub(b,center),v),dot(sub(b,center),u)));
  out.push({points:unique,material:capMaterial});
 }
 return out;
}
export function subtractConvex(faces,planes,capMaterial=0){
 if(planes.some(p=>faces.every(f=>f.points.every(v=>dot(p.n,v)+p.c< -eps))))return [faces];
 const kept=[];let inside=faces;
 for(const plane of planes){
  if(!inside.length)break;
  const outside=clip(inside,plane,false,capMaterial);
  // Degenerate coplanar pieces have no volume and must not create ghost faces.
  if(outside.length>=4)kept.push(outside);
  inside=clip(inside,plane,true,capMaterial);
 }
 return kept;
}
export function cutBox(center,size,cutters,capMaterial=0){
 let parts=[boxFaces(center,size)];
 for(const cutter of cutters)parts=parts.flatMap(p=>subtractConvex(p,cutter,capMaterial));
 return parts.flat();
}

// The normal points into the room. Measure the outer 200 mm from the
// outside face, so opposite walls have mirrored, physically equal bands.
export const wallFaceSlot={'+X':0,'-X':1,'+Z':4,'-Z':5};
export function wallSectionFaces(faces,center,size,facing){
 const inner=wallFaceSlot[facing];
 if(inner==null)return faces;
 const axis=inner<2?0:2,sign=inner%2?-1:1,outer=inner^1;
 const n=[0,0,0];n[axis]=sign;
 const plane={n,c:-sign*center[axis]+size[axis]/2-.2};
 const result=[];
 for(const face of faces){
  if(face.material===3||face.material===inner||face.material===outer){result.push(face);continue}
  const ds=face.points.map(v=>dot(n,v)+plane.c);
  if(Math.min(...ds)>=-eps){result.push({...face,material:inner,reveal:face.material===-1});continue}
  if(Math.max(...ds)<=eps){result.push({...face,material:outer});continue}
  for(const inside of [true,false]){
   for(const part of clip([face],plane,inside,null))result.push({points:part.points,material:inside?inner:outer,reveal:face.material===-1});
  }
 }
 return result;
}

// The corner post is shared by the two wall ends. Miter the inner finishes
// on its top, keeping the 200 mm exterior return continuous on both sides.
export function cornerSectionFaces(center,size,a,b){
 const slotA=wallFaceSlot[a],slotB=wallFaceSlot[b],outer=slotA^1;
 const faces=wallSectionFaces(boxFaces(center,size),center,size,a),result=[];
 const bisector=[0,0,0];bisector[slotA<2?0:2]=slotA%2?-1:1;
 bisector[slotB<2?0:2]=slotB%2?1:-1;
 const plane={n:bisector,c:-dot(bisector,center)};
 for(const face of faces){
  if(face.material!==slotA){result.push(face);continue}
  for(const q of wallSectionFaces([{...face,material:-1}],center,size,b)){
   if(q.material!==slotB){result.push({...q,material:outer});continue}
   for(const positive of [false,true]){
    for(const cut of clip([q],plane,positive,null))result.push({...cut,material:positive?slotB:slotA});
   }
  }
 }
 return result;
}
