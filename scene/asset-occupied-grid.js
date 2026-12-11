import * as THREE from 'three';
import {assetOccupancy} from './asset-occupancy.mjs';
import {stripGeometry,gridLineMaterial} from './showroom-grid.js';

export function createAssetOccupiedGrid(model,edit,worldScale=[1,1,1],paintingPose){
 const layout=assetOccupancy(model,edit,worldScale,paintingPose),{cols,rows,stepU,stepV,u0,v0,plane}=layout;
 const group=new THREE.Group(),grid=new THREE.Group();group.add(grid);
 const u1=u0+cols*stepU,v1=v0+rows*stepV,inside=[],edge=[];
 const line=(out,a,b,c,d)=>out.push(a,.003,b,c,.003,d);
 if(plane==='XZ'&&model.floorGrid?.supportsOnly&&model.floorGrid.placement){
  layout.kind='feet';
  for(const [x,z,X,Z] of model.floorGrid.rects){
   line(edge,x,z,X,z);line(edge,X,z,X,Z);line(edge,X,Z,x,Z);line(edge,x,Z,x,z);
  }
 }else{
  for(let i=1;i<cols;i++)line(inside,u0+i*stepU,v0,u0+i*stepU,v1);
  for(let j=1;j<rows;j++)line(inside,u0,v0+j*stepV,u1,v0+j*stepV);
  line(edge,u0,v0,u1,v0);line(edge,u1,v0,u1,v1);line(edge,u1,v1,u0,v1);line(edge,u0,v1,u0,v0);
 }
 for(const [segments,style] of [[inside,{width:.002,pixels:1,color:0x638878,opacity:.5,depthTest:false}],[edge,{width:.009,pixels:3,color:0xd09b31,opacity:1,depthTest:false}]]){
  const mesh=new THREE.Mesh(stripGeometry(segments,style.width),gridLineMaterial(style));mesh.renderOrder=4;grid.add(mesh);
 }
 // Build in XZ for the shared strip shader; wall occupancy is on XY, at Z=0.
 if(plane==='XY')grid.rotation.x=Math.PI/2;
 // +90 degrees maps local Z to -Y; reflect Z to keep positive model Y upward.
 if(plane==='XY')grid.scale.z=-1;
 group.userData.occupancy=layout;group.name='家具占格';return group;
}

export function disposeAssetGrid(group){group.traverse(o=>{o.geometry?.dispose();o.userData.axisLabelTexture?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()})}
