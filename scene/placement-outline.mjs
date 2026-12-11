import * as THREE from 'three';
import {convexFootprint} from './footprint.mjs';

// Draw only the occupied perimeter projected onto its support plane.
// Keep an invisible box solely for positioning the furniture action buttons.
export function createPlacementOutline(){
 const geometry=new THREE.BufferGeometry();
 const outline=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0x889c68,depthTest:false,toneMapped:false}));
 outline.box=new THREE.Box3();outline.frustumCulled=false;outline.renderOrder=6;
 outline.setPoints=(points,plane,pieces)=>{
  // Corner-mounted ornaments supply a planar four-point footprint, while
  // ordinary furniture supplies eight box corners. Both project to a polygon.
  if(!Array.isArray(points)||points.length<3||points.some(p=>!p||![p.x,p.y,p.z].every(Number.isFinite)))throw Error('占格轮廓需要至少三个有效角点');
  outline.box.setFromPoints(points);
  const normal=plane?.n.clone().normalize()||new THREE.Vector3(0,1,0),origin=plane?.origin||new THREE.Vector3(0,outline.box.min.y,0);
  const u=Math.abs(normal.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0).cross(normal).normalize(),v=new THREE.Vector3().crossVectors(normal,u).normalize();
  const vertices=[];
  for(const piece of pieces??[points]){
   const polygon=convexFootprint(piece.map(p=>{const local=p.clone().sub(origin);return [local.dot(u),local.dot(v)]}));
   for(let i=0;i<polygon.length;i++)for(const p of [polygon[i],polygon[(i+1)%polygon.length]])vertices.push(...origin.clone().addScaledVector(u,p[0]).addScaledVector(v,p[1]).addScaledVector(normal,.005).toArray());
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeBoundingSphere();
 };
 return outline;
}
