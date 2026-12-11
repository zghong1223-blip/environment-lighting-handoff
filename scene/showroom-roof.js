import * as THREE from 'three';
import {occupancyCovered} from './record-occupancy.mjs';
import {stripGeometry,gridLineMaterial} from './showroom-grid.js';

const ROOF_PADDING_GRID=4;

function wallBounds(boxes){
 return {
  minX:Math.min(...boxes.map(box=>box.center[0]-box.size[0]/2)),
  maxX:Math.max(...boxes.map(box=>box.center[0]+box.size[0]/2)),
  minZ:Math.min(...boxes.map(box=>box.center[2]-box.size[2]/2)),
  maxZ:Math.max(...boxes.map(box=>box.center[2]+box.size[2]/2))
 };
}

function expandRoofDefinition(definition,bounds){
 const step=definition.gridSize||300,origin=definition.origin;
 const minX=Math.floor((bounds.minX-origin[0])/step)-ROOF_PADDING_GRID;
 const maxX=Math.ceil((bounds.maxX-origin[0])/step)+ROOF_PADDING_GRID;
 const minZ=Math.floor((bounds.minZ-origin[2])/step)-ROOF_PADDING_GRID;
 const maxZ=Math.ceil((bounds.maxZ-origin[2])/step)+ROOF_PADDING_GRID;
 const cells=[];
 for(let x=minX;x<maxX;x++)for(let z=minZ;z<maxZ;z++)cells.push([x,z]);
 const margin=step*ROOF_PADDING_GRID;
 const boundsMm={minX:bounds.minX-margin,maxX:bounds.maxX+margin,minZ:bounds.minZ-margin,maxZ:bounds.maxZ+margin};
 return {...definition,boundary:'upper-wall-envelope',paddingGrid:ROOF_PADDING_GRID,sourceBoundsMm:bounds,boundsMm,boundsGrid:{minX,maxX,minZ,maxZ},cells};
}

export function roofDefinitions(house){
 if(house?.placement.topSurfaces?.length)return house.placement.topSurfaces.map(definition=>{
  const boxes=house.geometry?.find(layer=>layer.id===definition.layerId)?.boxes;
  const bounds=boxes?.length?wallBounds(boxes):definition.sourceBoundsMm;
  return bounds?expandRoofDefinition(definition,bounds):definition;
 });
 // Older house drafts only exported top surfaces for multi-storey shells.
 // Derive the same padded wall envelope for their single-storey counterpart.
 const layer=house?.doc.layers.filter(l=>l.walls?.length).sort((a,b)=>b.elevation-a.elevation)[0];
 const boxes=house?.geometry?.find(g=>g.id===layer?.id)?.boxes;
 if(!layer||!boxes?.length)return [];
 const bounds=wallBounds(boxes);
 const height=Math.max(...boxes.map(b=>b.center[1]+b.size[1]/2));
 return [expandRoofDefinition({id:layer.id+'-top-placement',layerId:layer.id,level:layer.level,origin:[0,height,0],gridSize:300},bounds)];
}

export function slabCeilings(house){
 const levels=[...(house?.doc.levels||[])].sort((a,b)=>a.elevation-b.elevation);
 return house.doc.layers.flatMap(layer=>{
  const index=levels.findIndex(level=>level.id===layer.level);
  if(index<1||layer.kind==='outdoor'||layer.walls||!layer.cells?.length)return [];
  return [{id:'slab-bottom:'+layer.id,layerId:layer.id,roomLevel:levels[index-1].id,
   label:levels[index].name+'楼板底面',underside:true,
   origin:[0,layer.elevation-(layer.slabThickness||300),0],gridSize:300,cells:layer.cells}];
 });
}

export function createRoofSurfaces(scene){
 const group=new THREE.Group();group.visible=false;scene.add(group);let current=null,surfaces=[],active=null;
 function rebuild(house){
  if(house===current)return;current=house;
  for(const child of [...group.children]){group.remove(child);child.geometry.dispose();child.material.dispose()}
  surfaces=[...roofDefinitions(house),...slabCeilings(house)].map(definition=>{
   const step=(definition.gridSize||300)/1000,origin=new THREE.Vector3(...definition.origin.map(v=>v/1000)),vertices=[],lines=[],seen=new Set();
   const edge=(a,b)=>{const key=[a.join(','),b.join(',')].sort().join('|');if(!seen.has(key)){seen.add(key);lines.push(...a,...b)}};
   for(const [u,v] of definition.cells){
    const bounds=definition.boundsMm;
    const x=Math.max(origin.x+u*step,bounds?bounds.minX/1000:-Infinity);
    const z=Math.max(origin.z+v*step,bounds?bounds.minZ/1000:-Infinity);
    const endX=Math.min(origin.x+(u+1)*step,bounds?bounds.maxX/1000:Infinity);
    const endZ=Math.min(origin.z+(v+1)*step,bounds?bounds.maxZ/1000:Infinity);
    const y=origin.y,a=[x,y,z],b=[x,y,endZ],c=[endX,y,endZ],d=[endX,y,z];
    vertices.push(...a,...b,...c,...a,...c,...d);edge(a,b);edge(b,c);edge(c,d);edge(d,a);
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
   const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xcce4ac,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));mesh.renderOrder=1;
   const lineGeo=stripGeometry(lines,.008);
   const grid=new THREE.Mesh(lineGeo,gridLineMaterial({width:.008,pixels:1.5,color:0x73914d,opacity:.8}));grid.position.y=.004;grid.renderOrder=2;
   group.add(mesh,grid);return {definition,origin,step,mesh,grid};
  });choose(surfaces[0]?.definition.id);group.updateMatrixWorld(true);
 }
 function choose(id){
  active=surfaces.find(s=>s.definition.id===id)||surfaces[0];
  for(const s of surfaces)s.mesh.visible=s.grid.visible=s===active;
 }
 function plane(support){
  let surface=surfaces.find(item=>item.definition.id===support.roofId);
  if(!surface&&!support.roofId?.startsWith('slab-bottom:')){
   const roofs=surfaces.filter(s=>!s.definition.underside);
   const sameLayer=roofs.filter(item=>item.definition.layerId===support.layerId);
   if(sameLayer.length===1)surface=sameLayer[0];
   else if(roofs.length===1)surface=roofs[0];
  }
  if(!surface)throw Error('原屋顶摆放区域已失效，请移动到当前屋顶重新放置。');
  support.roofId=surface.definition.id;
  support.layerId=surface.definition.layerId;
  return {...surface,l:current.doc.layers.find(layer=>layer.id===surface.definition.layerId),n:new THREE.Vector3(0,1,0)};
 }
 function pick(ray){const hit=active&&ray.intersectObject(active.mesh,false)[0];if(!hit)return null;const s=surfaces.find(s=>s.mesh===hit.object);return {point:hit.point,support:{kind:'roof',layerId:s.definition.layerId,roofId:s.definition.id}}}
 function fits(support,points){
  const s=plane(support),bounds=s.definition.boundsMm;
  if(bounds&&points.some(point=>point.x<bounds.minX/1000-1e-7||point.x>bounds.maxX/1000+1e-7||point.z<bounds.minZ/1000-1e-7||point.z>bounds.maxZ/1000+1e-7))return false;
  return occupancyCovered(s.definition.cells,points.map(p=>[p.x-s.origin.x,p.z-s.origin.z]),s.step);
 }
 return {group,rebuild,plane,pick,fits,choose,get active(){return active?.definition},definitions:()=>surfaces.map(s=>s.definition),setVisible:value=>{group.visible=value&&surfaces.length>0},bounds:()=>new THREE.Box3().setFromObject(group),hasSurface:()=>surfaces.length>0};
}
