import * as THREE from 'three';
import {FACING} from './showroom-placement.mjs';

const EPS=.0001;
const DEFAULT_PROFILE={width:.35,depth:.15,radius:.065};
const vertexKey=point=>point.toArray().map(value=>value.toFixed(4)).join(',');

// Find the silhouette after merging coplanar walls across all storeys.
export function trimEdges(house,profile=DEFAULT_PROFILE){
 const groups=new Map(),thickness=(house.doc.wallThickness||300)/1000;
 const baseExtension=(house.doc.wallBaseExtension??300)/1000;
 const floor=Math.min(...house.doc.levels.map(level=>level.elevation/1000));
 const ground=floor-(house.doc.slabThickness??300)/1000;
 for(const layer of house.doc.layers)for(const wall of layer.walls||[]){
  const facing=FACING[wall.facing];if(!facing||!wall.cells?.length)continue;
  const normal=new THREE.Vector3(...facing.normal),tangent=new THREE.Vector3(...facing.tangent);
  const origin=new THREE.Vector3(wall.originGrid[0]*.3,0,wall.originGrid[1]*.3);
  const distance=origin.dot(normal),key=wall.facing+':'+distance.toFixed(4);
  if(!groups.has(key))groups.set(key,{normal,tangent,distance,yaw:facing.yaw,intervals:[]});
  const group=groups.get(key),heights=new Map();
   for(const [u,v] of wall.cells)heights.set(u,Math.max(heights.get(u)||0,(v+1)*.3));
  for(const [column,height] of heights){
   const u0=Math.max(column,wall.spanGrid?.[0]??column),u1=Math.min(column+1,wall.spanGrid?.[1]??column+1);
   if(u1>u0)group.intervals.push({u0:origin.dot(tangent)+u0*.3,u1:origin.dot(tangent)+u1*.3,bottom:Math.max(ground,layer.elevation/1000-baseExtension),top:layer.elevation/1000+height,layerId:layer.id,wallId:wall.id,level:layer.level});
  }
 }
 for(const group of groups.values()){
  const breaks=[...new Set(group.intervals.flatMap(i=>[i.u0,i.u1]).map(v=>Number(v.toFixed(6))))].sort((a,b)=>a-b);
  group.spans=[];
  for(let i=1;i<breaks.length;i++){
   const u0=breaks[i-1],u1=breaks[i],mid=(u0+u1)/2;
   const active=group.intervals.filter(s=>s.u0<mid&&s.u1>mid);if(!active.length)continue;
   const highest=active.reduce((a,b)=>a.top>b.top?a:b),bottom=Math.min(...active.map(s=>s.bottom)),previous=group.spans.at(-1);
   if(previous&&Math.abs(previous.u1-u0)<EPS&&Math.abs(previous.top-highest.top)<EPS&&Math.abs(previous.bottom-bottom)<EPS)previous.u1=u1;
   else group.spans.push({...highest,u0,u1,bottom});
  }
  group.point=(u,y)=>group.tangent.clone().multiplyScalar(u).addScaledVector(group.normal,group.distance).setY(y);
 }
 const edges=[];
 for(const group of groups.values()){
  const halfWall=thickness/2;
  const wallMid=(u,y)=>group.point(u,y).addScaledVector(group.normal,-halfWall);
  const topAt=(u,y)=>wallMid(u,y+profile.depth/2);
  const sideAt=(u,y,sideNormal)=>wallMid(u,y).addScaledVector(sideNormal,profile.depth/2);
  const add=(span,id,a,b,normal)=>{if(a.distanceTo(b)>EPS)edges.push({id,layerId:span.layerId,wallId:span.wallId,level:span.level,a,b,normal,yaw:group.yaw})};
  const neighbours=(u,topOnly=false,height=0)=>{
   const point=group.point(u,0),found=[];
   for(const other of groups.values()){
    if(other===group||Math.abs(group.normal.dot(other.normal))>.5||Math.abs(point.dot(other.normal)-other.distance)>EPS)continue;
    const coordinate=point.dot(other.tangent);
    for(const span of other.spans)if(coordinate>=span.u0-EPS&&coordinate<=span.u1+EPS&&(!topOnly||Math.abs(span.top-height)<EPS&&(Math.abs(coordinate-span.u0)<EPS||Math.abs(coordinate-span.u1)<EPS)))found.push(span);
   }
   return found;
  };
  group.spans.forEach((span,index)=>{
   const previous=group.spans[index-1],next=group.spans[index+1];
   const left=previous&&Math.abs(previous.u1-span.u0)<EPS?previous:null;
   const right=next&&Math.abs(next.u0-span.u1)<EPS?next:null;
   const leftTopJoin=neighbours(span.u0,true,span.top).length>0,rightTopJoin=neighbours(span.u1,true,span.top).length>0;
   const leftOffset=left?(span.top>left.top? -profile.depth/2:profile.depth/2):leftTopJoin?-halfWall:-profile.depth/2;
   const rightOffset=right?(span.top>right.top?profile.depth/2:-profile.depth/2):rightTopJoin?halfWall:profile.depth/2;
   const a=topAt(span.u0,span.top).addScaledVector(group.tangent,leftOffset),b=topAt(span.u1,span.top).addScaledVector(group.tangent,rightOffset);
   add(span,`${span.layerId}:${span.wallId}:outline-top-${index}`,a,b,new THREE.Vector3(0,1,0));
   for(const [end,u,adjacent] of [[0,span.u0,left],[1,span.u1,right]]){
    const sideNormal=group.tangent.clone().multiplyScalar(end===0?-1:1);
    if(adjacent){
     if(span.top>adjacent.top+EPS)add(span,`${span.layerId}:${span.wallId}:outline-step-${index}-${end}`,sideAt(u,adjacent.top+profile.depth/2,sideNormal),sideAt(u,span.top+profile.depth/2,sideNormal),sideNormal);
     continue;
    }
    let intervals=[[span.bottom,span.top]];
    for(const cover of neighbours(u))intervals=intervals.flatMap(([lo,hi])=>{
     if(cover.top<=lo+EPS||cover.bottom>=hi-EPS)return [[lo,hi]];
     const remaining=[];if(cover.bottom>lo+EPS)remaining.push([lo,cover.bottom]);if(cover.top<hi-EPS)remaining.push([cover.top,hi]);return remaining;
    });
    intervals.forEach(([lo,hi],part)=>{
     const sideTop=hi>=span.top-EPS?span.top+profile.depth/2:hi;
     add(span,`${span.layerId}:${span.wallId}:outline-side-${index}-${end}-${part}`,sideAt(u,lo,sideNormal),sideAt(u,sideTop,sideNormal),sideNormal);
    });
   }
  });
 }
 return edges;
}

export function trimMount(house){
 const edge=trimEdges(house)[0];
 return edge?{edge,point:edge.a.clone().add(edge.b).multiplyScalar(.5),support:{kind:'wall',layerId:edge.layerId,wallId:edge.wallId,trimScope:'house',trimRevision:7}}:null;
}

function outlinePaths(edges){
 const vertices=new Map(),used=new Set(),paths=[];
 edges.forEach((edge,index)=>{
  for(const point of [edge.a,edge.b]){const key=vertexKey(point);if(!vertices.has(key))vertices.set(key,{point,links:[]});vertices.get(key).links.push(index)}
 });
 function walk(start){
  const points=[vertices.get(start).point],normals=[];let current=start;
  while(true){
   const index=vertices.get(current).links.find(i=>!used.has(i));if(index===undefined)break;
   used.add(index);const edge=edges[index],next=vertexKey(edge.a)===current?vertexKey(edge.b):vertexKey(edge.a);
   normals.push(edge.normal);points.push(vertices.get(next).point);current=next;
   if(vertices.get(current).links.length!==2||current===start)break;
  }
  if(normals.length)paths.push({points,normals});
 }
 for(const [key,vertex] of vertices)if(vertex.links.length!==2)while(vertex.links.some(i=>!used.has(i)))walk(key);
 for(const [key,vertex] of vertices)while(vertex.links.some(i=>!used.has(i)))walk(key);
 return paths;
}

// Bend the centreline as well as the profile. A top/side joint has no end caps.
export function sweptGeometry(path,depth,width=.35,radius=.065){
 const {points,normals:wallNormals}=path,profile=[];
 const halfWidth=width/2-radius,halfDepth=depth/2-radius;
 for(const [w,z,start] of [[halfWidth,halfDepth,0],[-halfWidth,halfDepth,90],[-halfWidth,-halfDepth,180],[halfWidth,-halfDepth,270]])for(let i=0;i<=12;i++){
  const angle=(start+i*7.5)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);profile.push({p:[w+radius*c,z+radius*s],n:[c,s]});
 }
 const frames=wallNormals.map((normal,i)=>{
  const direction=points[i+1].clone().sub(points[i]).normalize(),n=normal.clone(),width=new THREE.Vector3().crossVectors(n,direction).normalize();
  return {direction,n,width};
 });
 const closed=points[0].distanceToSquared(points.at(-1))<EPS*EPS,rings=[];
 const addRing=(point,frame)=>rings.push({point,frame});
 const vertexCount=closed?points.length-1:points.length;
 for(let i=0;i<vertexCount;i++){
  if(!closed&&(i===0||i===vertexCount-1)){addRing(points[i],frames[i===0?0:frames.length-1]);continue}
  const incoming=frames[(i-1+frames.length)%frames.length],outgoing=frames[i%frames.length];
  const angle=Math.acos(THREE.MathUtils.clamp(incoming.direction.dot(outgoing.direction),-1,1));
  if(angle<EPS){addRing(points[i],outgoing);continue}
  const axis=new THREE.Vector3().crossVectors(incoming.direction,outgoing.direction).normalize();
  const inward=new THREE.Vector3().crossVectors(axis,incoming.direction).normalize();
  // Keep the inner face from folding back through itself at a bend.
  const extent=Math.abs(inward.dot(incoming.width))*width/2+Math.abs(inward.dot(incoming.n))*depth/2;
  const previous=points[(i-1+vertexCount)%vertexCount],next=points[(i+1)%vertexCount];
  const tangent=Math.min((extent+.005)*Math.tan(angle/2),points[i].distanceTo(previous)*.45,points[i].distanceTo(next)*.45);
  const bendRadius=tangent/Math.tan(angle/2),start=points[i].clone().addScaledVector(incoming.direction,-tangent);
  const centre=start.clone().addScaledVector(inward,bendRadius),radial=start.clone().sub(centre);
  const steps=Math.max(8,Math.ceil(angle/(Math.PI/48)));
  for(let j=0;j<=steps;j++){
   const rotation=new THREE.Quaternion().setFromAxisAngle(axis,angle*j/steps);
   addRing(centre.clone().add(radial.clone().applyQuaternion(rotation)),{
    direction:incoming.direction.clone().applyQuaternion(rotation),
    n:incoming.n.clone().applyQuaternion(rotation),width:incoming.width.clone().applyQuaternion(rotation)
   });
  }
 }
 if(closed)rings.push(rings[0]);
 const position=[],vertexNormals=[],indices=[],count=profile.length;
 for(const {point,frame} of rings)for(const item of profile){
  const [w,z]=item.p,[nw,nz]=item.n;
  position.push(...point.clone().addScaledVector(frame.width,w).addScaledVector(frame.n,z).toArray());
  vertexNormals.push(...frame.width.clone().multiplyScalar(nw).addScaledVector(frame.n,nz).normalize().toArray());
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<count;j++){
  const a=i*count+j,b=i*count+(j+1)%count,c=b+count,d=a+count;indices.push(a,b,c,a,c,d);
 }
 const addCap=(ringIndex,reverse)=>{
  const {point,frame}=rings[ringIndex],normal=frame.direction.clone().multiplyScalar(reverse?-1:1);
  const center=position.length/3;position.push(...point.toArray());vertexNormals.push(...normal.toArray());
  const first=position.length/3;
  for(let j=0;j<count;j++){position.push(...position.slice((ringIndex*count+j)*3,(ringIndex*count+j+1)*3));vertexNormals.push(...normal.toArray())}
  for(let j=0;j<count;j++)reverse?indices.push(center,first+(j+1)%count,first+j):indices.push(center,first+j,first+(j+1)%count);
 };
 if(!closed){addCap(0,true);addCap(rings.length-1,false)}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(vertexNormals,3));geometry.setIndex(indices);geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}

export function createEdgeTrim(source){
 const straight=source.getObjectByName('Trim_Straight');if(!straight)throw Error('包边资源缺少直段');
 const corner=source.getObjectByName('Trim_Corner'),profile=corner?.userData.trimProfile;
 const group=new THREE.Group();group.userData.trimStyle={material:straight.material,width:profile?.width_m??DEFAULT_PROFILE.width,depth:profile?.depth_m??DEFAULT_PROFILE.depth,radius:profile?.radius_m??DEFAULT_PROFILE.radius};return group;
}

export function updateEdgeTrim(group,house){
 const profile=group.userData.trimStyle,edges=trimEdges(house,profile),signature=JSON.stringify([profile.width,profile.depth,profile.radius,edges.map(e=>[e.a.toArray(),e.b.toArray()])]);
 if(group.userData.trimSignature===signature)return;
 group.userData.trimSignature=signature;
 for(const child of group.children)child.geometry.dispose();group.clear();group.position.set(0,0,0);group.rotation.set(0,0,0);group.scale.setScalar(1);
 for(const path of outlinePaths(edges)){
  const mesh=new THREE.Mesh(sweptGeometry(path,profile.depth,profile.width,profile.radius),profile.material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 }
 group.updateMatrixWorld(true);
}
