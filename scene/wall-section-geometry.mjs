import * as THREE from 'three';
import {boxFaces,cornerSectionFaces,wallFaceSlot,wallSectionFaces} from './wall-cut-geometry.mjs';

export function wallBatches(specs,walls){
 const byId=new Map(walls.map(w=>[w.id,w]));
 const byCenter=new Map(specs.filter(s=>byId.has(s.wallId)).map(s=>[s.center.join(','),byId.get(s.wallId)]));
 const batches=new Map();
 for(let spec of specs){
  let first=byId.get(spec.wallId),second;
  if(!spec.role){
   const [x,y,z]=spec.center,[w,,d]=spec.size;
   const zNeighbours=[-1,1].map(sign=>byCenter.get([x,y,z+sign*d].join(',')));
   const xNeighbours=[-1,1].map(sign=>byCenter.get([x+sign*w,y,z].join(',')));
   const alongZ=zNeighbours.find(w=>w?.facing.endsWith('X'));
   const alongX=xNeighbours.find(w=>w?.facing.endsWith('Z'));
   // Imported walls may own the corner cube as their last cell. Both runs
   // must end here and continue towards the other wall's interior normal.
   if(alongZ&&alongX&&(!first||first===alongZ||first===alongX)){
    const iz=Number(alongX.facing==='+Z'),ix=Number(alongZ.facing==='+X');
    if(zNeighbours[iz]===alongZ&&xNeighbours[ix]===alongX&&zNeighbours[1-iz]!==alongZ&&xNeighbours[1-ix]!==alongX){
     first=alongZ;second=alongX;
     if(spec.wallId)spec={...spec,wallId:undefined};
    }
   }
   if(!spec.wallId&&!second){first=alongZ||alongX;second=alongZ&&alongX}
  }
  const key=JSON.stringify([spec.wallId,first?.id,second?.id,first&&spec.size[wallFaceSlot[first.facing]<2?0:2],second&&spec.size[2]]);
  if(!batches.has(key))batches.set(key,{first,second,boxes:[]});
  batches.get(key).boxes.push(spec);
 }
 return batches.values();
}

// Batch triangles by their final finish, including triangles on opening reveals.
export function wallSurfaceGeometry(faces,sideSlots={}){
 const buffers=Array.from({length:1+Math.max(5,...Object.values(sideSlots))},()=>({positions:[],normals:[],uv:[]}));
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),normal=new THREE.Vector3();
 for(const {points,material,uvAt,reveal} of faces){
  a.fromArray(points[0]);
  for(let i=1;i<points.length-1;i++){
   b.fromArray(points[i]).sub(a);c.fromArray(points[i+1]).sub(a);
   normal.crossVectors(b,c);if(normal.lengthSq()<1e-16)continue;
   normal.normalize();
   let slot=material;
   if(sideSlots[material]!=null){
    const towardRoom=(material<2?normal.x:normal.z)*(material%2?-1:1);
    if(reveal||towardRoom<.999999)slot=sideSlots[material];
   }
   const batch=buffers[slot];
   for(const q of [points[0],points[i],points[i+1]]){
    batch.positions.push(...q);batch.normals.push(normal.x,normal.y,normal.z);
    if(uvAt)batch.uv.push(...uvAt(q));
    else batch.uv.push(Math.abs(normal.x)>.5?q[2]:q[0],Math.abs(normal.y)>.5?q[2]:q[1]);
   }
  }
 }
 const geometry=new THREE.BufferGeometry();
 let offset=0;
 for(const [slot,b] of buffers.entries()){
  const count=b.positions.length/3;
  if(count)geometry.addGroup(offset,count,slot);
  offset+=count;
 }
 for(const [attribute,field,components] of [['position','positions',3],['normal','normals',3],['uv','uv',2]]){
  geometry.setAttribute(attribute,new THREE.Float32BufferAttribute(buffers.flatMap(b=>b[field]),components));
 }
 geometry.computeBoundingSphere();geometry.computeBoundingBox();return geometry;
}

export function wallCellGeometry(sizeMm,facing,secondFacing,sideSlots){
 if(!facing)return new THREE.BoxGeometry(1,1,1);
 const center=[0,0,0],size=sizeMm.map(v=>v/1000);
 const faces=secondFacing?cornerSectionFaces(center,size,facing,secondFacing):wallSectionFaces(boxFaces(center,size),center,size,facing);
 return wallSurfaceGeometry(faces,sideSlots).scale(...size.map(v=>1/v));
}
