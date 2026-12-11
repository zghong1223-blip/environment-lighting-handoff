import * as THREE from 'three';
import {occupiedCellKeys} from './footprint.mjs';

export function gridSnapOffset(minU,minV,step=.15){
 return [Math.round(minU/step)*step-minU,Math.round(minV/step)*step-minV];
}

// Grid coordinates are local to the chosen floor, wall or tabletop. Round the
// preview out to a large-cell boundary, then add four small cells on every side.
export function localGridCells(rect,cells,sourceStep=.3,step=.15,clipU=null,polygon=null,polygons=null,groups=null){
 const eps=1e-7,cellSet=new Set(cells.map(c=>c.join(',')));
 const [sourceU,sourceV]=Array.isArray(sourceStep)?sourceStep:[sourceStep,sourceStep];
 if(groups)polygons=groups.flat();
 const shapes=polygons??(polygon?[polygon]:null);
 const keys=groups?new Set(groups.flatMap(pieces=>[...occupiedCellKeys(pieces,step)])):shapes?occupiedCellKeys(shapes,step):null;
 if(polygons?.length){
  const points=polygons.flat(),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  if(points.length)rect={u0:Math.min(...xs),u1:Math.max(...xs),v0:Math.min(...zs),v1:Math.max(...zs)};
 }
 const occupied={u0:Math.floor((rect.u0+eps)/step),u1:Math.ceil((rect.u1-eps)/step),v0:Math.floor((rect.v0+eps)/step),v1:Math.ceil((rect.v1-eps)/step)};
 occupied.u1=Math.max(occupied.u0+1,occupied.u1);occupied.v1=Math.max(occupied.v0+1,occupied.v1);
 const extent={u0:Math.floor(occupied.u0/2)*2-4,u1:Math.ceil(occupied.u1/2)*2+4,v0:Math.floor(occupied.v0/2)*2-4,v1:Math.ceil(occupied.v1/2)*2+4};
 const result=[];
 for(let u=extent.u0;u<extent.u1;u++)for(let v=extent.v0;v<extent.v1;v++){
  const x=(u+.5)*step,z=(v+.5)*step;
  if(!cellSet.has(Math.floor((x+eps)/sourceU)+','+Math.floor((z+eps)/sourceV)))continue;
  if(clipU&&(u*step<clipU[0]-eps||(u+1)*step>clipU[1]+eps))continue;
  const inBounds=u>=occupied.u0&&u<occupied.u1&&v>=occupied.v0&&v<occupied.v1;
  result.push({u,v,inside:inBounds&&(!keys||keys.has(u+','+v))});
 }
 return {cells:result,occupied,extent};
}

// Tabletop coordinates include the art's authored scale. Render in physical
// metres so its 150 mm cells and line widths agree with occupancy and snapping.
export function worldGridContext({matrix,rect,cells,sourceStep=.3,clipU=null,polygon=null,polygons=null,groups=null}){
 const basis=[0,1,2].map(i=>new THREE.Vector3().setFromMatrixColumn(matrix,i)),scales=basis.map(v=>v.length());
 if(scales.some(s=>!Number.isFinite(s)||s<1e-10))throw Error('无效的摆放面缩放');
 const worldMatrix=new THREE.Matrix4().makeBasis(...basis.map((v,i)=>v.divideScalar(scales[i]))).copyPosition(matrix);
 const [u,v]=[scales[0],scales[2]],steps=Array.isArray(sourceStep)?sourceStep:[sourceStep,sourceStep];
 return {matrix:worldMatrix,cells,sourceStep:[steps[0]*u,steps[1]*v],
  rect:{u0:rect.u0*u,u1:rect.u1*u,v0:rect.v0*v,v1:rect.v1*v},
  groups:groups?.map(pieces=>pieces.map(p=>p.map(([x,z])=>[x*u,z*v]))),
  polygons:polygons?.map(p=>p.map(([x,z])=>[x*u,z*v])),clipU:clipU?.map(n=>n*u),polygon:polygon?.map(([x,z])=>[x*u,z*v])};
}

// Real triangle strips, rather than WebGL linewidth (which is often fixed at 1).
export function stripGeometry(segments,width){
 const vertices=[],centers=[];
 for(let i=0;i<segments.length;i+=6){
  const a=segments.slice(i,i+3),b=segments.slice(i+3,i+6),dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
  if(!length)continue;
  const x=-dz/length*width/2,z=dx/length*width/2;
  const p=[a[0]+x,a[1],a[2]+z],q=[a[0]-x,a[1],a[2]-z],r=[b[0]-x,b[1],b[2]-z],s=[b[0]+x,b[1],b[2]+z];
  vertices.push(...p,...q,...r,...p,...r,...s);
  centers.push(...a,...a,...b,...a,...b,...b);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('lineCenter',new THREE.Float32BufferAttribute(centers,3));return geometry;
}

export function gridLineMaterial({width,pixels=1,fade=false,...options}){
 const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,...options}),size=new THREE.Vector2();
 const fadeBounds=new THREE.Vector4(),fadeExtent=new THREE.Vector4();
 if(fade)material.userData.gridFade={bounds:fadeBounds,extent:fadeExtent};
 let shader;
 material.onBeforeCompile=s=>{
  shader=s;s.uniforms.gridViewportHeight={value:720};s.uniforms.gridPixels={value:pixels};s.uniforms.gridWidth={value:width};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 lineCenter;\nuniform float gridViewportHeight;\nuniform float gridPixels;\nuniform float gridWidth;');
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`vec3 centerView=(modelViewMatrix*vec4(lineCenter,1.0)).xyz;
   float depthFactor=projectionMatrix[3][3]==0.0?abs(centerView.z):1.0;
   float worldPixel=2.0*depthFactor/(projectionMatrix[1][1]*gridViewportHeight);
   float localWidth=gridPixels*worldPixel/max(length(modelViewMatrix[0].xyz),0.0001);
   vec3 transformed=lineCenter+(position-lineCenter)*max(1.0,localWidth/gridWidth);`);
  if(fade){
   s.uniforms.gridFadeBounds={value:fadeBounds};s.uniforms.gridFadeExtent={value:fadeExtent};
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 gridFadePosition;');
   s.vertexShader=s.vertexShader.replace('#include <project_vertex>','gridFadePosition=lineCenter.xz;\n#include <project_vertex>');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 gridFadePosition;\nuniform vec4 gridFadeBounds;\nuniform vec4 gridFadeExtent;');
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 outside=max(max(gridFadeBounds.xy-gridFadePosition,gridFadePosition-gridFadeBounds.zw),vec2(0.0));
    vec2 margin=mix(gridFadeBounds.xy-gridFadeExtent.xy,gridFadeExtent.zw-gridFadeBounds.zw,step(gridFadeBounds.zw,gridFadePosition));
    float distanceFromOccupancy=length(outside/max(margin,vec2(0.0001)));
    diffuseColor.a*=1.0-smoothstep(0.0,1.0,distanceFromOccupancy);`);
  }
 };
 material.onBeforeRender=renderer=>{if(shader)shader.uniforms.gridViewportHeight.value=renderer.getSize(size).y};
 material.customProgramCacheKey=()=> 'placement-grid-pixel-width-v2'+(fade?'-fade':'');
 return material;
}

export function createPlacementGrid(scene){
 const group=new THREE.Group();group.name='active-placement-grid';group.matrixAutoUpdate=false;group.visible=false;scene.add(group);
 let signature='',sourceCells=null;
 const meshes=[{width:.003,pixels:.8,color:0x66806b,opacity:.48,fade:true},{width:.006,pixels:1.3,color:0xb18b3c,opacity:.9},{width:.012,pixels:2.2,color:0x8b6b27,opacity:1}].map(style=>{
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),gridLineMaterial(style));mesh.renderOrder=3;group.add(mesh);return {...style,mesh};
 });
 function hide(){group.visible=false}
 function update(input){
  // Keep the selected painting's occupied cells readable through its canvas.
  // The surrounding support grid still uses the scene depth buffer.
  for(const {mesh} of meshes.slice(1))mesh.material.depthTest=!input.showThroughPainting;
  const {matrix,rect,cells,sourceStep,clipU,polygon,polygons,groups}=worldGridContext(input);
  const layout=localGridCells(rect,cells,sourceStep,.15,clipU,polygon,polygons,groups),next=JSON.stringify([layout.occupied,layout.extent,sourceStep,clipU,layout.cells.filter(c=>c.inside).map(c=>[c.u,c.v])]);
  group.matrix.copy(matrix);group.updateMatrixWorld(true);group.visible=layout.cells.length>0;
  const fading=meshes[0].mesh.material.userData.gridFade,o=layout.occupied,e=layout.extent;
  fading.bounds.set(o.u0*.15,o.v0*.15,o.u1*.15,o.v1*.15);
  fading.extent.set(e.u0*.15,e.v0*.15,e.u1*.15,e.v1*.15);
  if(next===signature&&sourceCells===cells)return;signature=next;sourceCells=cells;
  const occupied=new Set(layout.cells.filter(c=>c.inside).map(c=>c.u+','+c.v)),edges=new Map();
  const add=(a,b,type)=>{const key=[a.join(','),b.join(',')].sort().join('|');const old=edges.get(key);if(!old||type>old.type)edges.set(key,{a,b,type})};
  for(const {u,v,inside} of layout.cells){
   const corners=[[u,v],[u+1,v],[u+1,v+1],[u,v+1]],neighbors=[[u,v-1],[u+1,v],[u,v+1],[u-1,v]];
   for(let i=0;i<4;i++)add(corners[i],corners[(i+1)%4],inside?(occupied.has(neighbors[i].join(','))?1:2):0);
  }
  const segments=[[],[],[]];for(const {a,b,type} of edges.values())segments[type].push(a[0]*.15,.004,a[1]*.15,b[0]*.15,.004,b[1]*.15);
  meshes.forEach(({mesh,width},i)=>{mesh.geometry.dispose();mesh.geometry=stripGeometry(segments[i],width)});
  group.userData.occupied=layout.occupied;group.userData.extent=layout.extent;
  group.userData.occupiedCells=layout.cells.filter(c=>c.inside).map(c=>[c.u,c.v]);
 }
 return {group,update,hide};
}
