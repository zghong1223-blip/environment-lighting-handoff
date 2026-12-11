import * as THREE from 'three';
import {extensionVariants,segmentDimensions} from './fence-grid.mjs';

// Measure in the furniture's own axes. A world AABB would grow at 45 degrees.
export function fenceBounds(object){
 object.updateWorldMatrix(true,true);
 const inverse=object.matrixWorld.clone().invert(),box=new THREE.Box3();
 object.traverse(node=>{
  if(!node.isMesh)return;
  if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
  const b=node.geometry.boundingBox,matrix=inverse.clone().multiply(node.matrixWorld);
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])box.expandByPoint(new THREE.Vector3(x,y,z).applyMatrix4(matrix));
 });
 if(object.userData.fence){
  const ends=object.userData.fence.endpoints;
  const axis=object.userData.fence.axis==='z'?'z':'x',index=axis==='z'?2:0;
  box.min[axis]=Math.min(...ends.map(p=>p[index]));box.max[axis]=Math.max(...ends.map(p=>p[index]));
 }
 return box;
}

export function fenceEndpoints(record,config){
 const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...record.position),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,record.yaw||0,record.tilt||0,'YXZ')),new THREE.Vector3().setScalar(record.scale||1));
 return config.endpoints.map(p=>new THREE.Vector3(...p).applyMatrix4(matrix));
}

// Only an endpoint join is exempt from collisions. Coincident/parallel panels are not.
export function fenceJoin(a,b,ca,cb){
 if(ca?.extensionMode==='translate'||cb?.extensionMode==='translate'){
  if(ca?.extensionMode!=='translate'||cb?.extensionMode!=='translate'||a.skuId!==b.skuId||a.partArtId||b.partArtId||a.support.kind!=='floor'||b.support.kind!=='floor'||a.support.layerId!==b.support.layerId||Math.abs(a.scale-b.scale)>1e-6)return false;
  const yawDifference=(b.yaw||0)-(a.yaw||0);
  if(Math.abs(Math.sin(yawDifference/2))>1e-6){
   if(Math.abs(Math.cos(yawDifference))>1e-6)return false;
   for(const [source,target,config] of [[a,b,ca],[b,a,cb]])for(const sign of [-1,1])for(const turn of [-1,1]){
    const candidate=fenceExtension(source,config,sign,turn,(source===a?cb:ca).variant).record;
    if(Math.abs(Math.sin((candidate.yaw-target.yaw)/2))<1e-6&&new THREE.Vector3(...candidate.position).distanceTo(new THREE.Vector3(...target.position))<Math.min(ca.mergeTolerance||.001,cb.mergeTolerance||.001))return true;
   }
   return false;
  }
  const delta=new THREE.Vector3(...b.position).sub(new THREE.Vector3(...a.position)).applyAxisAngle(new THREE.Vector3(0,1,0),-(a.yaw||0));
  const axis=ca.axis==='z'?'z':'x',cross=axis==='x'?'z':'x',span=fenceEndpoints(a,ca)[0].distanceTo(fenceEndpoints(a,ca)[1]),width=ca.crossSpan*(a.scale||1),tol=ca.mergeTolerance||.001;
  return Math.abs(delta.y)<tol&&((Math.abs(Math.abs(delta[axis])-(ca.segments?(ca.standardSpan+cb.standardSpan)*a.scale/2:span))<tol&&Math.abs(delta[cross])<tol)||(Math.abs(Math.abs(delta[cross])-width)<tol&&Math.abs(delta[axis])<tol));
 }
 if(!ca||!cb||a.partArtId||b.partArtId||ca.postArtId!==cb.postArtId||a.support.kind!=='floor'||b.support.kind!=='floor'||a.support.layerId!==b.support.layerId||Math.abs(a.scale-b.scale)>1e-6)return false;
 const aa=fenceEndpoints(a,ca),bb=fenceEndpoints(b,cb),tolerance=Math.min(ca.mergeTolerance||.001,cb.mergeTolerance||.001);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)if(aa[i].distanceTo(bb[j])<=tolerance){
  const u=aa[1-i].clone().sub(aa[i]).normalize(),v=bb[1-j].clone().sub(bb[j]).normalize();
  if(u.dot(v)<=.001)return true;
 }
 return false;
}

// Walk actual joins, including corners and branches. Parallel modules can be
// collision-compatible along their sides without belonging to the same railing.
export function connectedFenceIds(start,records,configFor){
 const config=configFor(start);
 if(!config||config.segments||start.partArtId||start.support.kind!=='floor')return [start.id];
 const candidates=new Map();
 for(const r of records){
  if(r.id===start.id||r.partArtId||r.support.kind!=='floor'||r.support.layerId!==start.support.layerId)continue;
  const c=configFor(r);
  if(c&&!c.segments&&(config.postArtId?c.postArtId===config.postArtId:r.skuId===start.skuId))candidates.set(r,c);
 }
 const run=[[start,config]];
 for(const [a,ca] of run){
  for(const [b,cb] of candidates){
   if(!fenceJoin(a,b,ca,cb))continue;
   if(ca.extensionMode==='translate'&&Math.abs(Math.sin((a.yaw||0)-(b.yaw||0)))<1e-6){
    const ends=fenceEndpoints(a,ca),other=fenceEndpoints(b,cb),tol=Math.min(ca.mergeTolerance||.001,cb.mergeTolerance||.001);
    if(!ends.some(p=>other.some(q=>p.distanceTo(q)<=tol)))continue;
   }
   run.push([b,cb]);candidates.delete(b);
  }
 }
 return run.map(([r])=>r.id);
}

export function snapFence(record,records,config,configFor,distance=.15,accept=()=>true){
 if(!config||record.partArtId||record.support.kind!=='floor')return false;
 const points=fenceEndpoints(record,config);let best=null;
 for(const other of records){const c=configFor(other);if(other.id===record.id||!c||c.postArtId!==config.postArtId||other.support.kind!=='floor'||other.support.layerId!==record.support.layerId||Math.abs(other.scale-record.scale)>1e-6)continue;
  for(const p of points)for(const q of fenceEndpoints(other,c)){const delta=q.clone().sub(p),length=delta.length();if(length>distance||best&&length>=best.length)continue;
   const candidate={...record,position:new THREE.Vector3(...record.position).add(delta).toArray()};
   if(accept(candidate)&&fenceJoin(candidate,other,config,c))best={length,position:candidate.position};
  }
 }
 if(best){record.position=best.position;return true}return false;
}

// Records store segments; endpoint posts are derived each frame, never saved twice.
export function syncFencePosts(items){
 const nodes=[];
 for(const {record,object,config} of items){
  if(!object||!config||record.partArtId)continue;
  const posts=object.children.filter(p=>p.userData.artid===config.postArtId),points=fenceEndpoints(record,config);
  posts.forEach((post,index)=>{
   post.visible=true;if(!object.visible)return;
   const p=points[index];if(!p)return;
   const found=nodes.find(n=>n.art===config.postArtId&&n.layer===record.support.layerId&&n.kind===record.support.kind&&Math.abs(n.scale-record.scale)<1e-6&&n.p.distanceTo(p)<=(config.mergeTolerance||.001));
   if(found)post.visible=false;else nodes.push({art:config.postArtId,layer:record.support.layerId,kind:record.support.kind,scale:record.scale,p});
  });
 }
 return nodes.length;
}

export function fenceAxis(bounds){return bounds.max.x-bounds.min.x>=bounds.max.z-bounds.min.z?'x':'z'}

export function fenceEnd(object,bounds,sign){
 const p=bounds.getCenter(new THREE.Vector3()),axis=fenceAxis(bounds);
 p[axis]=sign<0?bounds.min[axis]:bounds.max[axis];
 p.y=bounds.min.y+(bounds.max.y-bounds.min.y)*.5;
 return object.localToWorld(p);
}

// Anchor the opposite post of the new segment at this exact endpoint. Rotating
// about the model origin would leave a gap whenever the origin is off-centre.
export function fenceExtension(source,config,sign,turn=0,variant=extensionVariants(config,sign)[0]){
 if(!config?.endpoints||config.endpoints.length!==2)throw Error('围栏缺少两个连接端点');
 const end=sign<0?0:1,join=1-end,anchor=fenceEndpoints(source,config)[end];
 const record=JSON.parse(JSON.stringify(source));
 delete record.originGroupId;delete record.originPartIndex;
 if(config.extensionMode==='translate'){
  const direction=new THREE.Vector3(config.axis==='z'?0:1,0,config.axis==='z'?1:0).applyAxisAngle(new THREE.Vector3(0,1,0),(source.yaw||0)+turn*Math.PI/2).multiplyScalar(sign);
  if(config.segments){
   const target=segmentDimensions(config,variant),scale=source.scale||1;
   record.appearanceArtId=variant.artId;delete record.excludedParts;
   record.yaw=(source.yaw||0)+turn*Math.PI/2;record.position=[0,0,0];
   const joinPoint=anchor.clone();
   if(turn){
    const outward=fenceEndpoints(source,config)[end].sub(fenceEndpoints(source,config)[join]).normalize();
    joinPoint.addScaledVector(outward,-target.crossSpan*scale/2).addScaledVector(direction,config.crossSpan*scale/2);
   }
   record.position=joinPoint.clone().sub(fenceEndpoints(record,target)[join]).toArray();
   return {record,anchor:joinPoint,direction,segment:true};
  }
  const distance=fenceEndpoints(source,config)[0].distanceTo(fenceEndpoints(source,config)[1]);
  if(!Number.isFinite(distance)||distance<=0)throw Error('模块缺少有效的拼接宽度');
  if(turn!==0){
   const width=(config.jointWidthM??config.crossSpan)*(source.scale||1);
   if(!Number.isFinite(width)||width<=0)throw Error('模块缺少有效的拼接宽度');
   const outward=fenceEndpoints(source,config)[end].sub(fenceEndpoints(source,config)[join]).normalize();
   // Butt the new end against the side of the old cap, flush with its outer end.
   // This produces an L with no overlapping cap faces at the corner.
   const corner=anchor.clone().addScaledVector(outward,-width/2).addScaledVector(direction,width/2);
   record.yaw=(source.yaw||0)+turn*Math.PI/2;record.position=[0,0,0];
   record.position=corner.clone().sub(fenceEndpoints(record,config)[join]).toArray();
   return {record,anchor:corner,direction,translationModule:true};
  }
  record.position=new THREE.Vector3(...source.position).addScaledVector(direction,distance).toArray();
  return {record,anchor,direction,translationModule:true};
 }
 record.yaw=(source.yaw||0)+turn*Math.PI/2;
 record.position=[0,0,0];
 const offset=fenceEndpoints(record,config)[join];
 record.position=anchor.clone().sub(offset).toArray();
 const direction=fenceEndpoints(record,config)[end].sub(anchor).normalize();
 return {record,anchor,direction};
}

export function fenceDirectionOccupied(source,extension,records,configFor){
 if(extension.translationModule)return records.some(other=>other.id!==source.id&&other.skuId===source.skuId&&!other.partArtId&&other.support.kind===source.support.kind&&other.support.layerId===source.support.layerId&&Math.abs(Math.sin(((other.yaw||0)-(extension.record.yaw||0))/2))<1e-6&&new THREE.Vector3(...other.position).distanceTo(new THREE.Vector3(...extension.record.position))<.001);
 for(const other of records){
  const config=configFor(other);
  if(other.id===source.id||other.partArtId||!config||other.support.kind!==source.support.kind||other.support.layerId!==source.support.layerId)continue;
  const points=fenceEndpoints(other,config),tolerance=config.mergeTolerance||.001;
  for(let i=0;i<2;i++)if(points[i].distanceTo(extension.anchor)<=tolerance){
   const direction=points[1-i].clone().sub(points[i]).normalize();
   if(direction.dot(extension.direction)>.999)return true;
  }
 }
 return false;
}

// Copies meet at their end planes, retain the authored origin and uniform scale.
export function nextFenceRecord(source,bounds,sign,records){
 const axis=fenceAxis(bounds),span=(bounds.max[axis]-bounds.min[axis])*source.scale;
 if(!Number.isFinite(span)||span<.001)throw Error('无法识别围栏长度');
 const delta=new THREE.Vector3(axis==='x'?span*sign:0,0,axis==='z'?span*sign:0).applyEuler(new THREE.Euler(0,source.yaw,source.tilt||0,'YXZ'));
 let anchor=source;
 for(let i=0;i<=records.length;i++){
  const position=new THREE.Vector3(...anchor.position).add(delta);
  const neighbor=records.find(r=>r.id!==anchor.id&&r.skuId===source.skuId&&r.partArtId===source.partArtId&&r.support.kind===source.support.kind&&r.support.layerId===source.support.layerId&&Math.abs(r.scale-source.scale)<1e-6&&Math.abs(Math.sin((r.yaw-source.yaw)/2))<1e-6&&new THREE.Vector3(...r.position).distanceTo(position)<.005);
  if(neighbor){anchor=neighbor;continue}
  const copy=JSON.parse(JSON.stringify(source));
  delete copy.originGroupId;delete copy.originPartIndex;
  copy.id=crypto.randomUUID();copy.position=position.toArray();
  return copy;
 }
 throw Error('未找到可延伸的围栏端点');
}
