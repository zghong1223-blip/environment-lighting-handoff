import {Box3,Vector3,Quaternion,Euler} from 'three';
import {recordOccupancyPoints} from './record-occupancy.mjs';
import {convexFootprint} from './footprint.mjs';

const cache=new WeakMap();

// The importer can encode one rectangular base as consecutive horizontal strips.
// Fold only strips that actually touch and have the same full width.
function rectangularBase(rects){
 if(rects.length===1)return true;
 const ordered=rects.slice().sort((a,b)=>a[1]-b[1]);
 const [left,,width]=ordered[0];
 return ordered.every(([x,y,w],i)=>x===left&&w===width&&
  (i===0||ordered[i-1][1]+ordered[i-1][3]===y));
}

// Values are authored once in source model space, then projected with the
// same visual transform as the GLB, including part, mirror and instance scale.
export function floorGridForArt(data,id){
 const table=data.tables['美术资源表'];
 if(!cache.has(table)){
  const decoded=new Map();
  for(const row of table.rows){
   if(!row.floorcollision)continue;
   let value;
   try{value=typeof row.floorcollision==='string'?JSON.parse(row.floorcollision):row.floorcollision}catch{continue}
   if(value?.version!==1||!Number.isFinite(value.cellSizeCm)||value.cellSizeCm<=0||
      !Array.isArray(value.originCm)||value.originCm.length!==2||!value.originCm.every(Number.isFinite)||
      !Array.isArray(value.rects)||!value.rects.length||
      !value.rects.every(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isInteger)&&r[2]>0&&r[3]>0))continue;
   const [x,z]=value.originCm,s=value.cellSizeCm;
   decoded.set(row.id,{placement:value.space==='placement',supportsOnly:value.supportsOnly===true,
    fixedRectangle:value.rects.length===1||(value.space==='placement'&&!value.supportsOnly&&rectangularBase(value.rects)),
    cellCount:value.rects.reduce((n,r)=>n+r[2]*r[3],0),
    rects:value.rects.map(([u,v,w,h])=>[(x+s*u)/100,(z+s*v)/100,(x+s*(u+w))/100,(z+s*(v+h))/100])});
  }
  cache.set(table,decoded);
 }
 return cache.get(table).get(id);
}
export function floorRectsForArt(data,id){return floorGridForArt(data,id)?.rects}

// X/Z coverage remains the authored grid. Measure only vertical extent from
// the rendered model, including its visual offset, pose and instance scale.
export function partHeightRange(part){
 const visual=part.userData.surfaceTransform,model=part.userData.gridModel;
 const bounds=model?.sourceBounds_m??model?.bounds_m;
 if(!visual||!bounds)return null;
 visual.updateWorldMatrix(true,false);
 const m=visual.matrixWorld.elements;
 if(Math.abs(m[1])+Math.abs(m[9])<1e-8){
  const y0=m[13]+m[5]*bounds[0][1],y1=m[13]+m[5]*bounds[1][1];
  return [Math.min(y0,y1),Math.max(y0,y1)];
 }
 // A pitched model's lowest corner of its bounding box may be empty space.
 // Cache each mesh's vertex projection so translating it needs no rescan.
 let min=Infinity,max=-Infinity;
 visual.updateWorldMatrix(false,true);
 visual.traverseVisible(node=>{
  if(!node.isMesh)return;
  const pos=node.geometry?.attributes?.position;if(!pos)return;
  const e=node.matrixWorld.elements,x=e[1],y=e[5],z=e[9];
  let span=heightProjections.get(node);
  if(!span||span.pos!==pos||span.version!==pos.version||Math.abs(span.x-x)+Math.abs(span.y-y)+Math.abs(span.z-z)>1e-8){
   let lo=Infinity,hi=-Infinity;
   for(let i=0;i<pos.count;i++){
    const h=x*pos.getX(i)+y*pos.getY(i)+z*pos.getZ(i);lo=Math.min(lo,h);hi=Math.max(hi,h);
   }
   span={pos,version:pos.version,x,y,z,lo,hi};heightProjections.set(node,span);
  }
  min=Math.min(min,e[13]+span.lo);max=Math.max(max,e[13]+span.hi);
 });
 return min<=max?[min,max]:null;
}
const heightProjections=new WeakMap();
export function touchesSupportHeight(box,height){
 return box.min.y<=height+.002&&box.max.y>=height-.002;
}

// A mixed composite can contain both an island grid and ordinary furniture.
function partOccupancy(part){
 const model=part.userData.gridModel;
 if(!model)return;
 const position=new Vector3(),rotation=new Quaternion(),scale=new Vector3();
 part.matrixWorld.decompose(position,rotation,scale);
 const euler=new Euler().setFromQuaternion(rotation,'YXZ'),id=part.userData.artid;
 const entry={root:id,parts:[{artid:id,scale:[scale.x,scale.z,scale.y]}]};
 const record={position:position.toArray(),yaw:euler.y,roll:euler.x,tilt:euler.z,scale:1,support:{kind:'floor'}};
 return recordOccupancyPoints(entry,record,{[id]:model});
}

export function floorCollisionShapes(object,ordinaryShape,parts=object?.children){
 if(!parts?.some(part=>part.userData.floorRects))return null;
 object.updateWorldMatrix(true,true);
 return parts.filter(part=>part.userData.artid!=null).flatMap(part=>{
  const rects=part.userData.floorRects;
  const whole=ordinaryShape(part,partOccupancy(part));
  if(!rects||part.userData.fixedBaseGrid)return [whole];
  const transform=part.userData.floorGrid?.placement?part:(part.userData.surfaceTransform||part);
  return rects.map(([x0,z0,x1,z1])=>{
   const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([x,z])=>new Vector3(x,0,z).applyMatrix4(transform.matrixWorld));
   const box=new Box3().setFromPoints(corners);
   box.min.y=whole.box.min.y;box.max.y=whole.box.max.y;
   return {box,polygon:convexFootprint(corners.map(p=>[p.x,p.z])),customFloor:true};
  });
 });
}
