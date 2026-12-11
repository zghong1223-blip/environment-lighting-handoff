import * as THREE from 'three';
import {paintingOccupancyPoints,PAINTING} from './painting-placement.mjs';
import {gridFenceConfig} from './fence-grid.mjs';
import {partsForRecord} from './showroom-parts.js';
import {convexFootprint,footprintCells,footprintCellCoverage} from './footprint.mjs';
import {orientedBounds,assetScale} from './asset-placement.mjs';

// Compose authored part placement and scale, but omit visual asset offsets.
// This same rectangle drives drawing, snapping, boundary checks and collisions.
export function recordOccupancyPoints(entry,record,models){
 const art=models[String(record.partArtId??entry.root)];
 if(Number(art?.buildid)===PAINTING&&(!entry.module||record.partArtId))return paintingOccupancyPoints(art,record);
 const box=new THREE.Box3(),parts=partsForRecord(entry,record);
 let edited=false,manual=null,manualCenter=null;
 for(const [index,part] of parts.entries()){
  if(record.excludedParts?.includes(index))continue;
  const model=models[String(part.artid)],raw=model?.sourceBounds_m||model?.bounds_m;
  if(!raw)continue;
  const gridModel=model.occupancyBounds_m?{...model,sourceBounds_m:model.occupancyBounds_m}:model;
  const bounds=orientedBounds(gridModel,model.assetEdit).map(p=>p.map((v,i)=>v-(model.assetEdit?.anchor?.[i]||0)));
  const scale=assetScale(model.assetEdit);edited ||=!!model.assetEdit;
  const s=part.scale||[1,1,1],p=part.position||[0,0,0];
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(p[0],p[2],p[1]),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-(part.rotation?.[1]||0)*Math.PI/180),new THREE.Vector3(s[0],s[2],s[1]));
  if(part.matrix)matrix.fromArray(part.matrix);
  if((!entry.module||record.partArtId!=null)&&part.artid===(record.partArtId??entry.root)&&model.assetEdit?.occupancy&&!(Number(model.buildid)===10&&['floor','surface'].includes(record.support.kind))){
   manual=model.assetEdit.occupancy;
   manualCenter=new THREE.Vector3(...bounds[0]).add(new THREE.Vector3(...bounds[1])).multiply(new THREE.Vector3(...scale)).multiplyScalar(.5).applyMatrix4(matrix);
  }
  for(const x of [bounds[0][0],bounds[1][0]])for(const y of [bounds[0][1],bounds[1][1]])for(const z of [bounds[0][2],bounds[1][2]])box.expandByPoint(new THREE.Vector3(x*scale[0],y*scale[1],z*scale[2]).applyMatrix4(matrix));
 }
 if(box.isEmpty())throw Error('缺少占格尺寸');
 const rug=Number(art?.buildid)===3&&(!entry.module||record.partArtId);
 const axis=record.support.kind==='wall'&&!rug?'y':'z',size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),scale=record.scale||1;
 const declared=!(Number(entry.art?.buildid)===10&&axis==='z')&&!entry.module&&!entry.fence&&!edited&&!record.partArtId?String(entry.art?.gridaccount||'').match(/(\d+)\s*[×xX*]\s*(\d+)/):null;
 if(manualCenter){center.x=manualCenter.x;center[axis]=manualCenter[axis]}
 const countU=manual?.cols??(declared?Math.max(1,Math.ceil(Number(declared[1])*scale-1e-7)):Math.max(1,Math.ceil(size.x*scale/.15-1e-7)));
 const countV=manual?.rows??(declared?Math.max(1,Math.ceil(Number(declared[2])*scale-1e-7)):Math.max(1,Math.ceil(size[axis]*scale/.15-1e-7)));
 const width=countU*.15/scale,depth=countV*.15/scale;
 box.min.x=center.x-width/2;box.max.x=center.x+width/2;box.min[axis]=center[axis]-depth/2;box.max[axis]=center[axis]+depth/2;
 const footprint=!record.partArtId&&entry.module?.footprint;
 if(footprint?.plane===(axis==='z'?'XZ':'XY')){
  box.min.x=footprint.min[0];box.max.x=footprint.max[0];
  box.min[axis]=footprint.min[1];box.max[axis]=footprint.max[1];
 }
 const fence=gridFenceConfig(entry,record);
 // An integral railing is one ordinary asset with fence extension controls.
 // Keep the same centred, offset-independent occupancy as its asset editor.
 // Split panel/post fences still use their joint-based footprint below.
 if(fence?.segments&&axis==='z'){
  box.min.x=-fence.grid.cols*.075;box.max.x=-box.min.x;
  box.min.z=-fence.grid.rows*.075;box.max.z=-box.min.z;
 }
 if(fence&&!fence.integralModule&&axis==='z'){
  // A centred post occupies half its base on each side of the joint.
  const postHalf=(fence.postBaseWidthM||0)/2;
  if(fence.axis==='z'){
   box.min.z=fence.endpoints[0][2]-postHalf;box.max.z=fence.endpoints[1][2]+postHalf;
   const centerX=(fence.endpoints[0][0]+fence.endpoints[1][0])/2,width=fence.grid.cols*.15/scale;
   box.min.x=centerX-width/2;box.max.x=centerX+width/2;
  }else{
   box.min.x=fence.endpoints[0][0]-postHalf;box.max.x=fence.endpoints[1][0]+postHalf;
   const depth=fence.grid.rows*.15/scale;
   box.min.z=fence.endpoints[0][2]-(postHalf?depth/2:0);box.max.z=box.min.z+depth;
  }
 }
 const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...record.position),new THREE.Quaternion().setFromEuler(new THREE.Euler(rug?(record.roll||0):0,record.yaw||0,record.tilt||0,'YXZ')),new THREE.Vector3(scale,scale,scale)),points=[];
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(new THREE.Vector3(x,y,z).applyMatrix4(matrix));
 return points;
}

// Boundary checks use the same physical 150 mm majority cells as the preview.
// Source floor/table cells may have a different size or authored axis scale.
export function occupancyCovered(cells,points,step=.3,gridStep=.15,clipU=null){
 const polygon=convexFootprint(points),set=new Set(cells.map(c=>c.join(',')));
 if(polygon.length<3)return false;
 const [su,sv]=Array.isArray(gridStep)?gridStep:[gridStep,gridStep];
 const occupied=footprintCells(polygon,gridStep);
 const allowed=(u,v)=>set.has(Math.floor(((u+.5)*su+1e-9)/step)+','+Math.floor(((v+.5)*sv+1e-9)/step))&&(!clipU||(u*su>=clipU[0]-1e-7&&(u+1)*su<=clipU[1]+1e-7));
 if(occupied.length)return occupied.every(([u,v])=>allowed(u,v));
 // A tiny item straddling a grid junction must not become valid everywhere.
 const u0=Math.min(...polygon.map(p=>p[0])),u1=Math.max(...polygon.map(p=>p[0])),v0=Math.min(...polygon.map(p=>p[1])),v1=Math.max(...polygon.map(p=>p[1]));
 for(let u=Math.floor(u0/su);u<Math.ceil(u1/su);u++)for(let v=Math.floor(v0/sv);v<Math.ceil(v1/sv);v++)if(footprintCellCoverage(polygon,u,v,gridStep)>1e-8&&!allowed(u,v))return false;
 return true;
}
