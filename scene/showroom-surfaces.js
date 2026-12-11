import {surfaceGrid,surfaceFrame} from './surface-grid.mjs';
import * as THREE from 'three';
import {covered} from './showroom-placement.mjs';
import {occupancyCovered} from './record-occupancy.mjs';
import {alignBoundingBoxTop} from './showroom-stacking.mjs';

// Each surface uses a single coordinate frame for drawing, picking and snapping.
// The grid is outside the furniture group so it cannot change model bounds.
export function createFurnitureSurfaces({scene,objects,getRecords,getModel,getLayer,showGrid}){
 const cache=new Map();
 function signature(object){
  // Surface math needs the part transforms, never the GLB's mesh descendants.
  return object.children.filter(p=>getModel(p.userData.artid)?.surfaces?.length)
   .map(p=>[p.userData.partIndex,...(p.userData.surfaceTransform||p).getWorldScale(new THREE.Vector3()).toArray().map(x=>x.toFixed(8))].join(':')).join('|');
 }
 function invalidate(){
  for(const item of cache.values())for(const s of item.surfaces){scene.remove(s.mesh,s.lines);s.mesh.geometry.dispose();s.mesh.material.dispose();s.lines.geometry.dispose();s.lines.material.dispose()}
  cache.clear();
 }
 function sync(){
  for(const [id,item] of cache)if(objects.get(id)!==item.object||item.signature!==signature(item.object)){
   for(const s of item.surfaces){scene.remove(s.mesh,s.lines);s.mesh.geometry.dispose();s.mesh.material.dispose();s.lines.geometry.dispose();s.lines.material.dispose()}
   cache.delete(id);
  }
  for(const [id,object] of objects){
   if(!cache.has(id)){
    const surfaces=[];
    object.children.forEach((part,index)=>{const partIndex=part.userData.partIndex??index;
     const model=getModel(part.userData.artid);
     (model?.surfaces||[]).forEach((definition,surfaceIndex)=>{
      const transform=surfaceFrame(definition,part),{stepX,stepZ,ox,oz,height}=surfaceGrid(definition,model.assetEdit,transform.getWorldScale(new THREE.Vector3()).toArray());
      if(!definition.cells?.length||!Number.isFinite(height))return;
      const vertices=[],edges=[];
      for(const [u,v] of definition.cells){
       const x=u*stepX+ox,z=v*stepZ+oz,a=[x,height,z],b=[x,height,z+stepZ],c=[x+stepX,height,z+stepZ],d=[x+stepX,height,z];
       vertices.push(...a,...b,...c,...a,...c,...d);
       edges.push(...a,...b,...b,...c,...c,...d,...d,...a);
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,visible:false}));
      const lineGeometry=new THREE.BufferGeometry();lineGeometry.setAttribute('position',new THREE.Float32BufferAttribute(edges,3));
      const lines=new THREE.LineSegments(lineGeometry,new THREE.LineBasicMaterial({color:0xc39238,transparent:true,opacity:.7,depthWrite:false,depthTest:false}));
      mesh.matrixAutoUpdate=lines.matrixAutoUpdate=false;lines.renderOrder=3;
      const s={id,partIndex,surfaceIndex,definition,stepX,stepZ,height,ox,oz,part:transform,source:part.userData.surfaceTransform||part,mesh,lines};mesh.userData.surface=s;
      scene.add(mesh,lines);surfaces.push(s);
     });
    });cache.set(id,{object,surfaces,signature:signature(object)});
   }
   for(const s of cache.get(id).surfaces){s.part.updateWorldMatrix(true,false);s.mesh.matrix.copy(s.part.matrixWorld);s.lines.matrix.copy(s.part.matrixWorld);s.mesh.visible=object.visible;s.lines.visible=object.visible&&showGrid();s.mesh.updateMatrixWorld(true);s.lines.updateMatrixWorld(true)}
  }
 }
 function resolve(support){return cache.get(support.parentId)?.surfaces.find(s=>s.partIndex===support.partIndex&&(support.surfaceId?s.definition.id===support.surfaceId:s.surfaceIndex===support.surfaceIndex))}
 function plane(support){
  const s=resolve(support);if(!s)throw Error('原台面已不存在');
  s.part.updateWorldMatrix(true,false);
  const origin=s.part.localToWorld(new THREE.Vector3(0,s.height,0)),n=new THREE.Vector3(0,1,0).transformDirection(s.part.matrixWorld);
  return {s,origin,n,l:getLayer(support.layerId)};
 }
 function isDescendant(id,parentId){
  const seen=new Set();while(id&&!seen.has(id)){if(id===parentId)return true;seen.add(id);id=getRecords().find(r=>r.id===id)?.support?.parentId}return false;
 }
 function hits(ray,excludeId){sync();return ray.intersectObjects([...cache.values()].flatMap(c=>c.surfaces.filter(s=>s.mesh.visible&&!isDescendant(s.id,excludeId)).map(s=>s.mesh)),false).filter(hit=>{
  const n=new THREE.Vector3(0,1,0).transformDirection(hit.object.matrixWorld);
  return n.y>.99&&ray.ray.direction.dot(n)<0;
 }).map(hit=>{const s=hit.object.userData.surface,parent=getRecords().find(r=>r.id===s.id);return {...hit,support:{kind:'surface',parentId:s.id,partIndex:s.partIndex,surfaceIndex:s.surfaceIndex,layerId:parent.support.layerId}}})}
 function fits(support,object,occupancy){
  const {s}=plane(support),points=[];
  const inverse=s.part.matrixWorld.clone().invert();
  if(occupancy)return occupancyCovered(s.definition.cells,occupancy.map(v=>{const p=v.clone().applyMatrix4(inverse);return [(p.x-s.ox)/s.stepX,(p.z-s.oz)/s.stepZ]}),1,1);
  const append=(box,matrix)=>{for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(new THREE.Vector3(x,y,z).applyMatrix4(matrix))};
  if(object.isBox3)append(object,inverse);
  else{object.updateWorldMatrix(true,true);object.traverse(node=>{if(node.isMesh){if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();append(node.geometry.boundingBox,inverse.clone().multiply(node.matrixWorld))}})}
  if(!points.length)return false;
  return covered(s.definition.cells,(Math.min(...points.map(p=>p.x))-s.ox)/s.stepX,(Math.min(...points.map(p=>p.z))-s.oz)/s.stepZ,(Math.max(...points.map(p=>p.x))-s.ox)/s.stepX,(Math.max(...points.map(p=>p.z))-s.oz)/s.stepZ,1);
 }
 function snap(support,position,enabled){
  const {s}=plane(support),p=s.part.worldToLocal(position.clone());
  if(enabled){p.x=(Math.floor((p.x-s.ox)/s.stepX)+.5)*s.stepX+s.ox;p.z=(Math.floor((p.z-s.oz)/s.stepZ)+.5)*s.stepZ+s.oz}
  p.y=s.height;return s.part.localToWorld(p);
 }
 function remember(record){
  if(!['surface','assembly'].includes(record.support.kind))return;
  const parent=objects.get(record.support.parentId),parentRecord=getRecords().find(r=>r.id===record.support.parentId);
  if(!parent||!parentRecord)return;
  parent.updateMatrixWorld(true);record.support.localPosition=parent.worldToLocal(new THREE.Vector3(...record.position)).toArray();
  if(record.support.kind==='surface'){
   const s=resolve(record.support);if(s){
    const local=s.part.worldToLocal(new THREE.Vector3(...record.position));local.y-=s.height;
    record.support.surfaceLocalPosition=local.toArray();record.support.surfaceId=s.definition.id;
    if(s.definition.gridSpace==='placement')record.support.surfaceGridSpace='placement';
    else delete record.support.surfaceGridSpace;
   }
  }
  record.support.localYaw=record.yaw-parentRecord.yaw;record.support.localScale=record.scale/parentRecord.scale;
 }
 function follow(applyPose){
  sync();
  const done=new Set(),active=new Set(),records=getRecords();
  function visit(r){if(done.has(r.id)||active.has(r.id))return;active.add(r.id);
   if(['surface','assembly'].includes(r.support.kind)){
    const parentRecord=records.find(p=>p.id===r.support.parentId),parent=objects.get(r.support.parentId),g=objects.get(r.id);
    if(parentRecord&&parent&&g){visit(parentRecord);parent.updateMatrixWorld(true);
     if(!r.support.localPosition||r.support.kind==='surface'&&!r.support.surfaceLocalPosition)remember(r);
     const s=r.support.kind==='surface'?resolve(r.support):null;
     if(s&&r.support.surfaceLocalPosition){
      const local=new THREE.Vector3(...r.support.surfaceLocalPosition);
      if(s.definition.gridSpace==='placement'&&r.support.surfaceGridSpace!=='placement'){
       // Older attachments were measured relative to the GLB before model correction.
       local.y+=s.definition.height/1000;s.part.worldToLocal(s.source.localToWorld(local));
       local.y-=s.height;r.support.surfaceLocalPosition=local.toArray();r.support.surfaceGridSpace='placement';
      }
      local.y+=s.height;r.position=s.part.localToWorld(local).toArray();
     }
     else {r.position=parent.localToWorld(new THREE.Vector3(...r.support.localPosition)).toArray();if(r.support.kind==='surface')r.support.kind='assembly'}
     r.yaw=parentRecord.yaw+(r.support.localYaw||0);r.scale=parentRecord.scale*(r.support.localScale||1);r.support.layerId=parentRecord.support.layerId;applyPose(r,g);
     if(r.support.boundingBoxTop){alignBoundingBoxTop(g,parent);r.position=g.position.toArray()}
    }
   }active.delete(r.id);done.add(r.id);
  }records.forEach(visit);sync();
 }
 function findSupport(parentId,world){
  sync();const parent=getRecords().find(r=>r.id===parentId);
  const candidates=(cache.get(parentId)?.surfaces||[]).map(s=>({s,p:s.part.worldToLocal(world.clone())})).filter(({s,p})=>Math.abs(p.y-s.height)<.08&&covered(s.definition.cells,(p.x-s.ox-.00001)/s.stepX,(p.z-s.oz-.00001)/s.stepZ,(p.x-s.ox+.00001)/s.stepX,(p.z-s.oz+.00001)/s.stepZ,1)).sort((a,b)=>Math.abs(a.p.y-a.s.height)-Math.abs(b.p.y-b.s.height));
  const s=candidates[0]?.s;return s?{kind:'surface',parentId,partIndex:s.partIndex,surfaceIndex:s.surfaceIndex,layerId:parent.support.layerId}:null;
 }
 return {sync,invalidate,plane,hits,fits,snap,remember,follow,isDescendant,findSupport};
}
