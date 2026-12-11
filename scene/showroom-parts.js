import * as THREE from 'three';
import {gridFenceConfig} from './fence-grid.mjs';

export function partsForRecord(entry,record={}){
 if(record.partArtId!=null)return [{artid:record.partArtId,position:[0,0,0],rotation:[0,0,0],scale:record.partScale||[1,1,1]}];
 const style=entry.appearanceStyles;
 if(style?.replaceRootOnly&&style.variants.some(v=>v.artId===record.appearanceArtId)){
  return entry.parts.map(part=>part.artid===entry.root?{...part,artid:record.appearanceArtId}:part);
 }
 const config=gridFenceConfig(entry,record);if(!config)return entry.parts;
 let post=0;return entry.parts.map(part=>{if(part.artid!==config.postArtId)return part;const end=config.endpoints[post++];return end?{...part,position:[end[0],end[2],end[1]]}:part});
}

// Promote a picked accessory to its own scene instance without changing its world pose.
export function separatePart(parent,group,part,entries,findSupport){
 const index=part.userData.partIndex,definition=entries.find(e=>e.id===parent.skuId)?.parts[index];
 if(!definition)throw Error('未找到组合部件');
 group.updateWorldMatrix(true,true);
 const position=part.getWorldPosition(new THREE.Vector3()),rotation=part.getWorldQuaternion(new THREE.Quaternion());
 const euler=new THREE.Euler().setFromQuaternion(rotation,'YXZ');
 const ownEntry=entries.find(e=>e.parts.length===1&&e.parts[0].artid===definition.artid);
 const record={id:crypto.randomUUID(),skuId:ownEntry?.id??parent.skuId,partArtId:definition.artid,partScale:definition.scale||[1,1,1],
  position:position.toArray(),yaw:euler.y,tilt:euler.z,scale:parent.scale,originGroupId:parent.id,originPartIndex:index};
 record.support=findSupport(parent.id,position)||{kind:'assembly',parentId:parent.id,layerId:parent.support.layerId};
 const local=group.worldToLocal(position.clone());
 Object.assign(record.support,{localPosition:local.toArray(),localYaw:record.yaw-parent.yaw,localScale:record.scale/parent.scale});
 parent.excludedParts=[...new Set([...(parent.excludedParts||[]),index])];
 const object=new THREE.Group();object.userData.recordId=record.id;
 group.remove(part);part.position.set(0,0,0);part.rotation.set(0,0,0);part.userData.partIndex=0;
 object.add(part);object.position.fromArray(record.position);object.rotation.set(0,record.yaw,record.tilt,'YXZ');object.scale.setScalar(record.scale);object.updateMatrixWorld(true);
 return {record,object};
}

// Expand a module instance into member records in the scene's Y-up coordinate system.
export function moduleMemberRecord(record,definition,group,member,source,id=crypto.randomUUID()){
 if(!source)throw Error('缺少成员 SKU '+member.skuId);
 const local=structuredClone(member.localRecord||{}),parts=partsForRecord(source,local);
 const visible=new Set(),states={};
 for(const [index,part] of definition.parts.entries()){
  if(part.memberKey!==member.key||record.excludedParts?.includes(index))continue;
  const original=part.memberPartIndex??parts.findIndex(p=>p.artid===part.artid);
  if(parts[original]?.artid!==part.artid)throw Error('成员资源与模块不一致：'+member.name);
  visible.add(original);
  for(const field of ['interactions','lightStates']){
   const value=record[field]?.[index+':'+part.artid];
   if(value!==undefined)(states[field]??={...local[field]})[original+':'+part.artid]=structuredClone(value);
  }
 }
 if(!visible.size)return null;
 const orientation=member.orientation?new THREE.Quaternion().fromArray(member.orientation):new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),member.yaw||0);
 const rotation=new THREE.Euler().setFromQuaternion(group.quaternion.clone().multiply(orientation),'YXZ');
 const support=structuredClone(record.support);
 for(const key of ['localPosition','localYaw','localScale','surfaceLocalPosition','surfaceGridSpace','boundingBoxTop'])delete support[key];
 return {...local,...states,id,skuId:member.skuId,support,preserveFinalPose:true,
  position:group.localToWorld(new THREE.Vector3(...member.position)).toArray(),yaw:rotation.y,roll:rotation.x,tilt:rotation.z,
  scale:record.scale*(member.scale??1),excludedParts:parts.flatMap((p,index)=>visible.has(index)?[]:[index])};
}

// Keep each member's original SKU and live parts. The editable module frame is
// for selecting and snapping the assembly and has no occupied cells of its own.
export function moduleCollisionMembers(record,group,definition,entryFor){
 if(record.partArtId!=null||!definition?.module?.members?.length)return null;
 group.updateWorldMatrix(true,true);
 const units=[];
 for(const member of definition.module.members){
  const id=JSON.stringify([record.id??null,member.key]);
  const child=moduleMemberRecord(record,definition,group,member,entryFor(member.skuId),id);
  if(!child)continue;
  if(member.parentKey)child.support={kind:'assembly',layerId:record.support.layerId,parentId:JSON.stringify([record.id??null,member.parentKey])};
  const parts=group.children.filter(p=>definition.parts[p.userData.partIndex]?.memberKey===member.key);
  units.push({record:child,parts});
 }
 return units;
}

// A bundled SKU may itself contain a cabinet plus tabletop accessories. Use
// the live part transforms so excluded parts, style swaps and mirroring agree
// with what is rendered, including when this SKU is nested in a module.
export function compositeCollisionParts(unit,definition){
 const parent=unit.record;
 if(parent.partArtId!=null||!definition?.group||definition.fence||Number(definition.art.buildid)===18)return [unit];
 return unit.parts.map(part=>{
  const position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();
  part.matrixWorld.decompose(position,rotation,scale);
  const angles=new THREE.Euler().setFromQuaternion(rotation,'YXZ');
  scale.divideScalar(parent.scale||1);
  return {parts:[part],record:{...parent,id:JSON.stringify([parent.id,part.userData.partIndex]),
   partArtId:part.userData.artid,partScale:[scale.x,scale.z,scale.y],excludedParts:[],
   position:position.toArray(),yaw:angles.y,roll:angles.x,tilt:angles.z}};
 });
}
