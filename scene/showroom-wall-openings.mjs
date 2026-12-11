import * as THREE from 'three';
import {wallSurfaceGeometry} from './wall-section-geometry.mjs';
import {cutBox,wallSectionFaces} from './wall-cut-geometry.mjs';
import {masonryGeometry} from './masonry-trim.mjs';

export function openingFrame(visual,model,spec){
 // Authored source meshes are already in contour space. A delivered GLB can
 // instead have a different origin; its hash identifies that coordinate frame.
 const local=model.openingSourceToLocal;
 const transform=model.sha256===spec.glbSha256?spec.sourceToGlb:
  local?.sha256===model.sha256?local?.matrix:null;
 if(!model.sha256||!transform)return visual;
 const matrix=new THREE.Matrix4().fromArray(transform);
 if(matrix.equals(new THREE.Matrix4()))return visual;
 const frame=new THREE.Object3D();
 frame.matrixAutoUpdate=false;
 frame.matrix.copy(matrix);
 visual.add(frame);
 return frame;
}

export function createWallOpenings({houseMeshes,objects,getRecords}){
 let signature='';
 function cuttersFor(mesh){
  const out=[];
  for(const r of getRecords()){
   if(r.support?.kind!=='wall'||r.support.layerId!==mesh.userData.layerId||r.support.wallId!==mesh.userData.wallId)continue;
   const g=objects.get(r.id);if(!g?.visible)continue;g.updateMatrixWorld(true);
   for(const {visual,frame=visual,spec,enabled,throughHost} of g.userData.wallOpenings||[]){
    if(enabled&&!enabled())continue;
    const world=p=>new THREE.Vector3(...p).applyMatrix4(frame.matrixWorld),points=spec.contour.map(([x,y])=>world([x,y,0]));
    // Recess the cut wall behind a modelled reveal. Coincident wall caps
    // and sill faces otherwise flicker into each other at grazing angles.
    const scale=frame.getWorldScale(new THREE.Vector3());
    const clearance=(spec.revealClearance_m||0)*Math.min(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z));
    const forward=world([0,0,1]).sub(world([0,0,0])).normalize(),planes=[];
    for(let i=0;i<points.length;i++){
     const a=points[i],b=points[(i+1)%points.length],n=new THREE.Vector3().crossVectors(forward,b.clone().sub(a)).normalize();planes.push({n:n.toArray(),c:-n.dot(a)+clearance});
    }
    const [back,front]=spec.depth_m;if(!throughHost)for(const [z,sign] of [[back,1],[front,-1]]){const n=forward.clone().multiplyScalar(sign);planes.push({n:n.toArray(),c:-n.dot(world([0,0,z]))})}
    out.push({planes,points});
   }
  }
  return out;
 }
 function update(force=false){
  const next=JSON.stringify(getRecords().filter(r=>objects.get(r.id)?.userData.wallOpenings?.length).map(r=>{
   const g=objects.get(r.id);g.updateMatrixWorld(true);
   return [r,g.visible,g.userData.wallOpenings.map(o=>[o.enabled?o.enabled():true,o.visual.matrixWorld.elements,o.spec])];
  }));
  if(!force&&next===signature)return;signature=next;
  for(const mesh of houseMeshes){
   if(!mesh.userData.wall)continue;
   const openings=cuttersFor(mesh),cutters=openings.map(o=>o.planes);
   if(mesh.masonry){
    const trim=mesh.masonry,key=JSON.stringify(cutters);
    if(trim.key!==key){
     const geo=masonryGeometry(trim.specs,mesh.userData.facing,openings,trim.ground);
     if(trim.child){trim.child.geometry.dispose();trim.child.geometry=geo}
     else{trim.child=new THREE.Mesh(geo,trim.material);trim.child.castShadow=true;trim.child.receiveShadow=true;mesh.add(trim.child)}
     trim.key=key;
    }
   }
   if(!cutters.length&&!mesh.userData.openingOriginal)continue;
   if(!mesh.userData.openingOriginal){mesh.userData.openingOriginal={geometry:mesh.geometry,count:mesh.count};const pick=mesh.clone(false);pick.userData={...mesh.userData};delete pick.userData.openingOriginal;mesh.userData.openingPick=pick;}
   if(mesh.userData.openingCut){mesh.geometry.dispose();mesh.userData.openingCut=false}
   if(!cutters.length){mesh.geometry=mesh.userData.openingOriginal.geometry;mesh.count=mesh.userData.openingOriginal.count;const dummy=new THREE.Object3D();mesh.userData.specs.forEach((s,i)=>{dummy.position.fromArray(s.center.map(v=>v/1000));dummy.scale.fromArray(s.size.map(v=>v/1000));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.computeBoundingBox();continue}
   const facing=mesh.userData.facing;
   function* surfaces(){
    for(const box of mesh.userData.specs){
     const center=box.center.map(v=>v/1000),size=box.size.map(v=>v/1000);
     const faces=cutBox(center,size,cutters,facing?-1:0);
     yield* wallSectionFaces(faces,center,size,facing);
    }
   }
   const geometry=wallSurfaceGeometry(surfaces(),mesh.userData.sideSlots);
   mesh.geometry=geometry;mesh.count=1;mesh.setMatrixAt(0,new THREE.Matrix4());mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.computeBoundingBox();mesh.userData.openingCut=true;
  }
 }
 return {update};
}
