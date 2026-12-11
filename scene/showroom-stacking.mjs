import {floorCollisionShapes,partHeightRange,touchesSupportHeight} from './floor-collision.mjs';
import * as THREE from 'three';
import {convexFootprint,footprintCells,occupiedCellKeys} from './footprint.mjs';

const EPS=1e-4;
function shape(object,occupancy){
 if(occupancy?.length){
  return {box:new THREE.Box3().setFromPoints(occupancy),polygon:convexFootprint(occupancy.map(p=>[p.x,p.z]))};
 }
 object.updateWorldMatrix(true,true);const points=[],box=new THREE.Box3();
 object.traverse(node=>{if(!node.isMesh)return;if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();const b=node.geometry.boundingBox;if(!b)return;
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const p=new THREE.Vector3(x,y,z).applyMatrix4(node.matrixWorld);box.expandByPoint(p);points.push([p.x,p.z])}
 });
 return {box,polygon:convexFootprint(points)};
}
export function placementShapes(object,occupancy,floor=false,parts=object.children){
 const custom=floor&&!(parts.length===1&&parts[0].userData.fixedBaseGrid&&occupancy?.length);
 const shapes=(custom&&floorCollisionShapes(object,shape,parts))||[shape(object,occupancy)];
 if(parts.length===1){
  const range=partHeightRange(parts[0]);
  if(range)for(const {box} of shapes){box.min.y=range[0];box.max.y=range[1]}
 }
 return shapes;
}
export function footprintsOverlap(a,b,precise=false){
 if(a.length<3||b.length<3)return false;
 for(const polygon of [a,b])for(let i=0;i<polygon.length;i++){
  const p=polygon[i],q=polygon[(i+1)%polygon.length],length=Math.hypot(q[0]-p[0],q[1]-p[1]);if(length<EPS)continue;
  const x=-(q[1]-p[1])/length,z=(q[0]-p[0])/length,aa=a.map(p=>p[0]*x+p[1]*z),bb=b.map(p=>p[0]*x+p[1]*z);
  if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=EPS)return false;
 }
 if(precise)return true;
 const ac=footprintCells(a),bc=footprintCells(b);
 // Sub-cell items at a junction still use the precise overlap test above.
 if(!ac.length||!bc.length)return true;
 const occupied=new Set(ac.map(c=>c.join(',')));
 return bc.some(c=>occupied.has(c.join(',')));
}
function sharesCell(a,b){
 for(const key of a)if(b.has(key))return true;
 return false;
}
function wallOverlap(a,b,gridMatrixOf,occupancyOf){
 const basis=gridMatrixOf?.(a.record),other=gridMatrixOf?.(b.record);
 if(!basis||!other||!occupancyOf)return false;
 const normal=new THREE.Vector3().setFromMatrixColumn(basis,1).normalize();
 const face=new THREE.Vector3().setFromMatrixColumn(other,1).normalize();
 const delta=new THREE.Vector3().setFromMatrixPosition(other).sub(new THREE.Vector3().setFromMatrixPosition(basis));
 if(normal.dot(face)<.9999||Math.abs(delta.dot(normal))>.001)return false;
 const inverse=basis.clone().invert();
 const keys=unit=>occupiedCellKeys([convexFootprint(unit.points().map(p=>{
  const v=p.clone().applyMatrix4(inverse);return [v.x,v.z];
 }))]);
 return sharesCell(keys(a),keys(b));
}
function unitsOverlap(a,b,{occupancyOf,gridMatrixOf,supportHeightOf}){
 const sa=a.record.support,sb=b.record.support;
 if(sa.kind==='wall'||sb.kind==='wall'){
  return sa.kind===sb.kind&&a.type!==18&&b.type!==18&&(a.type===3||b.type===3)&&wallOverlap(a,b,gridMatrixOf,occupancyOf);
 }
 if(!a.solid||!b.solid)return false;
 const sameTable=sa.kind==='surface'&&sb.kind==='surface'&&sa.parentId===sb.parentId&&sa.partIndex===sb.partIndex&&sa.surfaceIndex===sb.surfaceIndex;
 const sameFloor=occupancyOf&&sa.kind==='floor'&&sb.kind==='floor'&&a.record.position&&b.record.position&&Math.abs(a.record.position[1]-b.record.position[1])<=EPS;
 const sharedPlane=sameTable||sameFloor;
 let height;
 const eligible=(x,y)=>{
  if(x.box.min.x>=y.box.max.x||x.box.max.x<=y.box.min.x||x.box.min.z>=y.box.max.z||x.box.max.z<=y.box.min.z)return false;
  if(Math.min(x.box.max.y,y.box.max.y)-Math.max(x.box.min.y,y.box.min.y)>EPS)return true;
  if(!sharedPlane)return false;
  height??=supportHeightOf?.(a.record)??a.record.position?.[1];
  return Number.isFinite(height)&&touchesSupportHeight(x.box,height)&&touchesSupportHeight(y.box,height);
 };
 const own=a.shapes().filter(x=>b.shapes().some(y=>eligible(x,y)));
 if(!own.length)return false;
 const peers=b.shapes().filter(y=>own.some(x=>eligible(x,y)));
 const matrix=sameTable?gridMatrixOf?.(a.record):null;
 let inverse;
 if(matrix){
  const basis=[0,1,2].map(i=>new THREE.Vector3().setFromMatrixColumn(matrix,i).normalize());
  inverse=new THREE.Matrix4().makeBasis(...basis).copyPosition(matrix).invert();
 }
 const polygons=shapes=>shapes.map(s=>inverse?s.polygon.map(([x,z])=>{
  const p=new THREE.Vector3(x,0,z).applyMatrix4(inverse);return [p.x,p.z];
 }):s.polygon);
 const ap=polygons(own),bp=polygons(peers);
 if(!occupancyOf)return ap.some(x=>bp.some(y=>footprintsOverlap(x,y)));
 const ac=occupiedCellKeys(ap),bc=occupiedCellKeys(bp);
 // An offset one-cell foot can straddle a grid junction with no majority
 // cell. On a tabletop, compare those actual footprints to prevent stacking
 // two objects in the same space even when all their feet straddle seams.
 if(sameTable&&(!ac.size||!bc.size))return ap.some(x=>bp.some(y=>footprintsOverlap(x,y,true)));
 return sharesCell(ac,bc);
}
export function findPlacementOverlaps(record,object,context){
 const {records,objects,typeOf,isRelated,occupancyOf,membersOf}=context;
 if(!object)return [];
 function units(r,g){
  return (membersOf?.(r,g)??[{record:r,parts:g.children}]).map(({record,parts})=>{
   let points,shapes;
   const type=Number(typeOf(record));
   const unit={record,parts,type,solid:['floor','surface','assembly'].includes(record.support.kind)&&![3,13].includes(type),
    points:()=>points??=occupancyOf?.(record),
    shapes:()=>shapes??=placementShapes(g,unit.points(),['floor','surface'].includes(record.support.kind),parts).filter(s=>s.solid!==false)};
   return unit;
  });
 }
 const own=units(record,object),hits=[];
 const lookup=id=>id===record.id?record:records.find(r=>r.id===id);
 const attachmentTo=(child,parent)=>{
  const seen=new Set();
  while(child&&['surface','assembly'].includes(child.support?.kind)){
   const id=child.support.parentId;if(!id||seen.has(id))break;
   if(id===parent.id)return child.support;
   seen.add(id);child=lookup(id);
  }
  return null;
 };
 // A tabletop on one member supports a new object without exempting the
 // accessories or neighbouring furniture bundled in the same scene record.
 const obstacles=(units,attachment)=>{
  if(!attachment)return units;
  if(units.length===1||attachment.partIndex==null)return [];
  return units.filter(u=>!u.parts.some(p=>p.userData.partIndex===attachment.partIndex));
 };
 for(const other of records){
  const target=objects.get(other.id);
  if(other.id===record.id||!target?.visible||isRelated?.(record.id,other.id))continue;
  const peers=units(other,target);
  const from=obstacles(own,attachmentTo(other,record)),against=obstacles(peers,attachmentTo(record,other));
  if(from.some(a=>against.some(b=>unitsOverlap(a,b,context)))){
   const box=new THREE.Box3();
   for(const peer of peers)for(const s of peer.shapes())box.union(s.box);
   hits.push({record:other,object:target,box});
  }
 }
 return hits.sort((a,b)=>b.box.max.y-a.box.max.y);
}
export function alignBoundingBoxTop(object,parent){
 object.updateWorldMatrix(true,true);parent.updateWorldMatrix(true,true);
 const own=new THREE.Box3().setFromObject(object),target=new THREE.Box3().setFromObject(parent);
 if(own.isEmpty()||target.isEmpty())return;
 object.position.y+=target.max.y-own.min.y;object.updateMatrixWorld(true);
}
