import * as THREE from 'three';
import {sourceToEditedPoint} from './asset-placement.mjs';
import {paintingFaceGrid,leaningGrid} from './asset-occupancy.mjs';

export const PAINTING=20;
export const leanRadians=degrees=>-THREE.MathUtils.degToRad(degrees??10);

// Contact always uses the physical painting, independently of the edited grid.
export function paintingCorners(model,record){
 const [lo,hi]=model.sourceBounds_m||model.bounds_m;
 const rotation=new THREE.Euler(record.roll||0,record.yaw||0,record.tilt||0,'YXZ');
 const origin=new THREE.Vector3(...record.position),points=[];
 const scale=record.partScale||[1,1,1];
 for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]]){
  const raw=model.assetEdit?sourceToEditedPoint([x,y,z],model.assetEdit):[x,y,z];
  points.push(new THREE.Vector3(...raw).multiply(new THREE.Vector3(scale[0],scale[2],scale[1])).multiplyScalar(record.scale||1).applyEuler(rotation).add(origin));
 }
 return points;
}

export function paintingOccupancyPoints(model,record){
 if(record.paintingMode==='lean'||record.support?.paintingBack){
  const corners=paintingCorners(model,{...record,position:[0,0,0],yaw:0});
  const {min,max}=new THREE.Box3().setFromPoints(corners);
  const grid=leaningGrid(min.x,max.x,min.z,max.z);
  const origin=new THREE.Vector3(...record.position),up=new THREE.Vector3(0,1,0),points=[];
  for(const x of [grid.u0,grid.u0+grid.cols*grid.stepU])
   for(const y of [min.y,max.y])
    for(const z of [grid.v0,grid.v0+grid.rows*grid.stepV])
     points.push(new THREE.Vector3(x,y,z).applyAxisAngle(up,record.yaw||0).add(origin));
  return points;
 }
 const part=record.partScale||[1,1,1],s=record.scale||1;
 const scale=new THREE.Vector3(part[0]*s,part[2]*s,part[1]*s);
 const face=paintingFaceGrid(model,model.assetEdit,scale.toArray());
 const rotation=new THREE.Euler(record.roll||0,record.yaw||0,record.tilt||0,'YXZ');
 const origin=new THREE.Vector3(...record.position),points=[];
 for(const x of [face.u0,face.u0+face.cols*face.stepU]){
  for(const y of [face.v0,face.v0+face.rows*face.stepV]){
   for(const z of [face.zMin,face.zMax])points.push(new THREE.Vector3(x,y,z).multiply(scale).applyEuler(rotation).add(origin));
  }
 }
 return points;
}

export function setPaintingPose(record,model,target){
 const back=target.support.paintingBack;
 record.paintingMode=target.support.kind==='wall'?'wall':back?'lean':'flat';
 record.roll=record.paintingMode==='wall'?0:record.paintingMode==='flat'?-Math.PI/2:leanRadians(model.assetEdit?.paintingLean);
 record.tilt=0;
 if(back)record.yaw=Math.atan2(back.normal[0],back.normal[2]);
 else if(target.yaw!=null)record.yaw=target.yaw;
}

export function seatPainting(record,model,plane){
 const points=paintingCorners(model,record);
 const shift=(n,origin,clearance=0)=>{
  const distance=Math.min(...points.map(p=>p.clone().sub(origin).dot(n)));
  const delta=n.clone().multiplyScalar(clearance-distance);
  record.position=record.position.map((v,i)=>v+delta.getComponent(i));
  points.forEach(p=>p.add(delta));
 };
 shift(plane.n,plane.origin);
 const back=record.support.paintingBack;
 if(record.paintingMode==='lean'&&back)shift(new THREE.Vector3(...back.normal),new THREE.Vector3(...back.point),.0005);
}

// Pick the lower floor just outside a slab face when the cursor is on the riser.
// Slab instances are axis-aligned in house space.
export function paintingFloorAtSlabSide(hit,floors){
 const n=hit.face?.normal;
 if(!n||Math.abs(n.y)>.06)return null;
 const origin=hit.point.clone().addScaledVector(n,.01);
 origin.y+=.002;
 const down=new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0));
 return down.intersectObjects(floors,false).find(h=>h.face?.normal.y>.99)??null;
}

// Probe at the height reached by the upper edge. Furniture sides must really have
// an upright face at that height, even when the base is a raised tabletop.
export function nearbyPaintingBack(base,height,angle,meshes,width=height*.7){
 const rise=height*Math.cos(angle),reach=Math.min(.85,Math.max(.22,height*Math.abs(Math.sin(angle))+.16));
 const origin=base.clone();origin.y+=Math.max(.01,rise-.015);
 // Floor tops can be very large instance batches. Only probe slabs whose
 // vertical sides actually reach the upper edge.
 meshes=meshes.filter(mesh=>{
  const slab=mesh.userData.slabRange;
  return !slab||(origin.y>=slab[0]&&origin.y<=slab[1]);
 });
 let nearest=null;
 const ray=new THREE.Raycaster(),surfaceRay=new THREE.Raycaster(),normalMatrix=new THREE.Matrix3();ray.far=reach;
 // A single upright triangle can belong to a flowerpot or a chair leg.
 // Check that the same plane supports both sides of the painting's upper edge.
 const roots=new Set(meshes);
 function supportsUpperEdge(hit,n){
  let owner=hit.object;
  while(owner.parent&&!roots.has(owner))owner=owner.parent;
  const tangent=new THREE.Vector3(n.z,0,-n.x),toward=n.clone().negate();
  const tolerance=.015;
  surfaceRay.far=tolerance*2;
  return [-1,1].every(side=>{
   const point=hit.point.clone().addScaledVector(tangent,side*width*.35).addScaledVector(n,tolerance);
   surfaceRay.set(point,toward);
   return surfaceRay.intersectObject(owner,true).some(probe=>{
    if(!probe.face)return false;
    const normal=probe.face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(probe.object.matrixWorld));
    return normal.dot(n)>.995;
   });
  });
 }
 for(let i=0;i<8;i++){
  const direction=new THREE.Vector3(Math.sin(i*Math.PI/4),0,Math.cos(i*Math.PI/4));
  ray.set(origin,direction);
  for(const hit of ray.intersectObjects(meshes,true)){
   if(!hit.face)continue;
   const n=hit.face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(hit.object.matrixWorld));
   if(Math.abs(n.y)>.06||n.dot(direction)>-.25)continue;
   n.y=0;n.normalize();
   if(nearest&&nearest.distance<=hit.distance)break;
   if(!supportsUpperEdge(hit,n))continue;
   nearest={distance:hit.distance,point:hit.point.toArray(),normal:n.toArray()};
   break;
  }
 }
 return nearest&&{point:nearest.point,normal:nearest.normal};
}
