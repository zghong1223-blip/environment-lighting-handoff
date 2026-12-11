import {CELL} from './scene-layout.mjs';
// Visual offset moves the mesh inside its fixed occupancy, never the grid.
import {placementFor,orientedBounds,assetScale,sourceToEditedPoint} from './asset-placement.mjs';
// Each cell is 150 mm in world space, even for a scaled scene instance.
export function paintingFaceGrid(model,edit,worldScale=[1,1,1]){
 const [lo,hi]=model.sourceBounds_m||model.bounds_m,points=[];
 for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]]){
  points.push(edit?sourceToEditedPoint([x,y,z],edit):[x,y,z]);
 }
 const min=[0,1,2].map(i=>Math.min(...points.map(p=>p[i])));
 const max=[0,1,2].map(i=>Math.max(...points.map(p=>p[i])));
 const stepU=CELL/Math.abs(worldScale[0]),stepV=CELL/Math.abs(worldScale[1]);
 const manual=edit?.paintingFaceOccupancy??model.paintingFaceOccupancy;
 const cols=manual?.cols??Math.max(1,Math.ceil((max[0]-min[0])/stepU-1e-7));
 const rows=manual?.rows??Math.max(1,Math.ceil((max[1]-min[1])/stepV-1e-7));
 return {cols,rows,stepU,stepV,u0:(min[0]+max[0]-cols*stepU)/2,v0:(min[1]+max[1]-rows*stepV)/2,zMin:min[2],zMax:max[2],axis:1,plane:'XY'};
}

// Reserve whole cells in front of the supporting wall. Extending behind the
// back edge would make a seated painting overlap its own supporting furniture.
export function leaningGrid(minX,maxX,back,front,stepU=CELL,stepV=CELL){
 const cols=Math.max(1,Math.ceil((maxX-minX)/stepU-1e-7));
 const rows=Math.max(1,Math.ceil((front-back)/stepV-1e-7));
 return {cols,rows,stepU,stepV,u0:(maxX+minX-cols*stepU)/2,v0:back,axis:2,plane:'XZ'};
}
export function assetOccupancy(model,edit,worldScale=[1,1,1],paintingPose='lean'){
 if(Number(edit?.buildid??model.buildid)===17){
  const stepU=.08/Math.abs(worldScale[0]),stepV=.08/Math.abs(worldScale[1]);
  return {cols:1,rows:1,stepU,stepV,u0:-stepU/2,v0:-stepV/2,axis:1,plane:'XY',kind:'point'};
 }
 if(Number(edit?.buildid??model.buildid)===20){
  if(paintingPose!=='lean'){
   const face=paintingFaceGrid(model,edit,worldScale);
   if(paintingPose==='flat')return {...face,v0:-face.v0-face.rows*face.stepV,axis:2,plane:'XZ'};
   return face;
  }
  const [lo,hi]=model.sourceBounds_m||model.bounds_m,points=[];
  const angle=-(edit.paintingLean??10)*Math.PI/180;
  for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]]){
   const [u,h,v]=sourceToEditedPoint([x,y,z],edit);
   points.push([u,h*Math.sin(angle)+v*Math.cos(angle)]);
  }
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  const stepU=CELL/Math.abs(worldScale[0]),stepV=CELL/Math.abs(worldScale[2]);
  // The editor seats the back of the preview at Z=0.
  return leaningGrid(Math.min(...xs),Math.max(...xs),0,Math.max(...zs)-Math.min(...zs),stepU,stepV);
 }
 const gridModel=model.occupancyBounds_m?{...model,sourceBounds_m:model.occupancyBounds_m}:model;
 const bounds=orientedBounds(gridModel,edit),axis=placementFor(model,edit)==='wall'?1:2;
 const scales=assetScale(edit),min=bounds[0].map((n,i)=>(n-(edit.anchor?.[i]||0))*scales[i]);
 const max=bounds[1].map((n,i)=>(n-(edit.anchor?.[i]||0))*scales[i]);
 const stepU=CELL/Math.abs(worldScale[0]),stepV=CELL/Math.abs(worldScale[axis]);
 const cols=edit.occupancy?.cols??Math.max(1,Math.ceil((max[0]-min[0])/stepU-1e-7));
 const rows=edit.occupancy?.rows??Math.max(1,Math.ceil((max[axis]-min[axis])/stepV-1e-7));
 const centerU=(min[0]+max[0])/2,centerV=(min[axis]+max[axis])/2;
 return {cols,rows,stepU,stepV,u0:centerU-cols*stepU/2,v0:centerV-rows*stepV/2,axis,plane:axis===1?'XY':'XZ'};
}
