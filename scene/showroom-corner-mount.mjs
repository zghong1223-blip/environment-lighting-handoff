import * as THREE from 'three';
import {FACING} from './showroom-placement.mjs';
import {trimEdges} from './showroom-edge-trim.mjs';

// Derive from the bare wall every time, never accumulate an offset in storage.
// A vertical trim edge sits depth/2 outside the wall end; its outer face is
// another depth/2 away. Do not use profile.width (the cross-wall coverage).
export function offsetCornerMount(house,mount,trimProfile){
 if(!trimProfile||!(trimProfile.depth>0))return mount;
 const layer=house.doc.layers.find(l=>l.id===mount.support.layerId),wall=layer?.walls.find(w=>w.id===mount.support.wallId);
 const facing=FACING[wall?.facing];if(!facing)return mount;
 const outward=new THREE.Vector3(...facing.tangent).multiplyScalar(mount.support.cornerEndpoint===0?-1:1);
 const bare=new THREE.Vector3(...mount.point),center=bare.clone().addScaledVector(outward,trimProfile.depth/2);
 const covered=trimEdges(house,trimProfile).some(edge=>
  edge.normal.dot(outward)>.999&&Math.abs(edge.a.x-edge.b.x)<.001&&Math.abs(edge.a.z-edge.b.z)<.001&&
  Math.hypot(edge.a.x-center.x,edge.a.z-center.z)<.001&&
  bare.y>=Math.min(edge.a.y,edge.b.y)-.001&&bare.y<=Math.max(edge.a.y,edge.b.y)+.001);
 return covered?{...mount,point:bare.addScaledVector(outward,trimProfile.depth).toArray()}:mount;
}

// Corner flags extend along local -X. Reflecting local depth reverses the
// display face while keeping the rod endpoint and its extension direction.
export function cornerFrontSign(yaw, position, eye){
 const facing=Math.sin(yaw)*(eye.x-position[0])+Math.cos(yaw)*(eye.z-position[2]);
 return facing<0?-1:1;
}

export function faceCornerTowardCamera(record,object,eye){
 record.cornerFrontSign=cornerFrontSign(record.yaw,record.position,eye);
 object.scale.z=record.scale*record.cornerFrontSign;
 object.updateMatrixWorld(true);
}

function wallEndpoints(house,level='all'){
 const points=[];
 for(const l of house?.doc.layers||[]){
  if(level!=='all'&&l.level!==level)continue;
  for(const w of l.walls||[]){
   const f=FACING[w.facing],cells=w.cells||[];if(!f||!cells.length)continue;
   const span=w.spanGrid||[Math.min(...cells.map(c=>c[0])),Math.max(...cells.map(c=>c[0]))+1];
   for(const end of [0,1]){
    const u=span[end],column=end?Math.ceil(u)-1:Math.floor(u),vs=cells.filter(c=>c[0]===column).map(c=>c[1]);if(!vs.length)continue;
    const height=(Math.max(...vs)+1)*.3-.12;
    const halfThickness=(house.doc.wallThickness||300)/2000;
    points.push({id:`${l.id}:${w.id}:${end}`,endpoint:[w.originGrid[0]*.3+f.tangent[0]*u*.3,w.originGrid[1]*.3+f.tangent[2]*u*.3],point:[w.originGrid[0]*.3+f.tangent[0]*u*.3-f.normal[0]*halfThickness,l.elevation/1000+height,w.originGrid[1]*.3+f.tangent[2]*u*.3-f.normal[2]*halfThickness],yaw:f.yaw+end*Math.PI,support:{kind:'wall',layerId:l.id,wallId:w.id,cornerEndpoint:end,mountHeight_m:height}});
   }
  }
 }
 return points;
}
// Exposed wall ends are the four flagged corners of the two-storey house.
// A junction shared by two perpendicular walls is not a hanging corner.
export function cornerMounts(house,level='all',trimProfile=null){
 const endpoints=wallEndpoints(house,level);
 const exposed=endpoints.filter(p=>!endpoints.some(q=>q!==p&&q.support.layerId===p.support.layerId&&q.support.wallId!==p.support.wallId&&Math.hypot(p.endpoint[0]-q.endpoint[0],p.endpoint[1]-q.endpoint[1])<.001));
 const sorted=exposed.sort((a,b)=>a.point[1]-b.point[1]||a.point[0]-b.point[0]||b.point[2]-a.point[2]);
 const counts=new Map();
 return sorted.map(p=>{
  const layer=house.doc.layers.find(l=>l.id===p.support.layerId),wall=layer.walls.find(w=>w.id===p.support.wallId);
  const levelName=house.doc.levels.find(l=>l.id===layer.level)?.name||layer.name;
  const ordinal=(counts.get(layer.level)||0)+1;counts.set(layer.level,ordinal);
  return {...offsetCornerMount(house,p,trimProfile),label:`${levelName} · 墙角${ordinal}`,description:wall.name||wall.id};
 });
}
export function cornerMountForEdit(house,edit,trimProfile=null){
 const choice=edit?.cornerMount;
 return choice?.houseId===house?.id?cornerMounts(house,'all',trimProfile).find(p=>p.id===choice.mountId)||null:null;
}
export function resolveCornerMount(house,support,trimProfile=null){
 const hit=wallEndpoints(house).find(p=>p.support.layerId===support?.layerId&&p.support.wallId===support.wallId&&p.support.cornerEndpoint===support.cornerEndpoint);
 if(!hit)return null;
 const layer=house.doc.layers.find(l=>l.id===support.layerId),height=support.mountHeight_m??hit.support.mountHeight_m;
 if(!(height>=.08&&height<=hit.support.mountHeight_m+.12))return null;
 hit.support.mountHeight_m=height;hit.point[1]=layer.elevation/1000+height;return offsetCornerMount(house,hit,trimProfile);
}
export function createCornerMountPicker(scene){
 const group=new THREE.Group();group.visible=false;scene.add(group);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const context=canvas.getContext('2d');context.strokeStyle='white';context.lineWidth=7;context.beginPath();context.arc(32,32,23,0,Math.PI*2);context.stroke();
 const texture=new THREE.CanvasTexture(canvas);
 const mat=new THREE.SpriteMaterial({map:texture,color:0x6e8ef5,depthTest:false,depthWrite:false,sizeAttenuation:false});
 let candidates=[];
 function update(house,level,visible,selectedId,trimProfile=null){
  group.visible=visible;if(!visible)return 0;
  candidates=cornerMounts(house,level,trimProfile);while(group.children.length<candidates.length){const sprite=new THREE.Sprite(mat.clone());sprite.scale.set(.038,.038,1);sprite.renderOrder=20;group.add(sprite)}
  group.children.forEach((m,i)=>{m.visible=i<candidates.length;if(m.visible){m.position.fromArray(candidates[i].point);m.userData.mountId=candidates[i].id;m.material.color.set(candidates[i].id===selectedId?0xe5ac24:0x507aff)}});group.updateMatrixWorld(true);return candidates.length;
 }
 function pick(ray){
  const hit=ray.intersectObjects(group.children.filter(m=>m.visible),false)[0];
  const best=candidates.find(c=>c.id===hit?.object.userData.mountId);
  return best?{id:best.id,point:new THREE.Vector3(...best.point),yaw:best.yaw,support:{...best.support}}:null;
 }
 return {group,update,pick};
}
