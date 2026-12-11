import {convexFootprint,footprintIntersectsCell} from './footprint.mjs';
import {Vector3} from 'three';

export function platformWall(house,{layerId,wallId}){
 return house.placement.platformSideSurfaces?.find(s=>s.layerId===layerId&&s.id===wallId);
}

export function platformWallAt(house,layerId,point,normal){
 for(const side of house.placement.platformSideSurfaces||[]){
  if((layerId!=null&&side.layerId!==layerId)||normal.dot(new Vector3(...side.normal))<.99)continue;
  const local=point.clone().multiplyScalar(1000).sub(new Vector3(...side.origin));
  const u=local.dot(new Vector3(...side.tangent));
  if(Math.abs(local.dot(new Vector3(...side.normal)))<2&&u>=-.01&&u<=side.width+.01&&local.y>=-.01&&local.y<=side.height+.01)return side;
 }
}

export function platformFootprintFits(side,points){
 const epsilon=1e-6;
 if(points.some(([u,v])=>u< -epsilon||v< -epsilon||u>side.width/1000+epsilon||v>side.height/1000+epsilon))return false;
 const polygon=convexFootprint(points);
 if(polygon.length<3)return false;
 return !(side.exclusions||[]).some(({min,max})=>{
  const normalized=polygon.map(([u,v])=>[(u*1000-min[0])/(max[0]-min[0]),(v*1000-min[1])/(max[1]-min[1])]);
  return footprintIntersectsCell(normalized,0,0,1);
 });
}

const grids=new WeakMap();
export function platformWallPlane(l,side){
 if(!grids.has(side)){
  const cells=[];
  for(let u=0;(u+1)*150<=side.width;u++)for(let v=0;(v+1)*150<=side.height;v++){
   if(!(side.exclusions||[]).some(({min,max})=>u*150<max[0]&&(u+1)*150>min[0]&&v*150<max[1]&&(v+1)*150>min[1]))cells.push([u,v]);
  }
  const facing=side.normal[0]?(side.normal[0]>0?'+X':'-X'):(side.normal[2]>0?'+Z':'-Z');
  grids.set(side,{id:side.id,facing,cells});
 }
 return {l,w:grids.get(side),side,step:.15,n:new Vector3(...side.normal),t:new Vector3(...side.tangent),origin:new Vector3(...side.origin).multiplyScalar(.001)};
}
