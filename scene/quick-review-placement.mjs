import * as THREE from 'three';
import {placementKindFor} from './asset-placement.mjs';
import {FACING} from './showroom-placement.mjs';

/** Pick a real, visible mounting surface for an unpublished preview. */
export function reviewMount(house, model, roofs, level, roomObjects) {
  const layers=house.doc.layers.filter(l=>level==='all'||l.level===level);
  const floor=layers.filter(l=>l.cells?.length&&l.kind!=='outdoor').sort((a,b)=>a.elevation-b.elevation)[0]
    ||layers.find(l=>l.cells?.length);
  if(!floor)throw Error('当前楼层没有可用于审核预览的地面');
  const kind=placementKindFor(model.buildid);
  const quaternion=new THREE.Quaternion(), position=new THREE.Vector3();
  if(kind==='wall'){
    const layer=layers.find(l=>l.level===floor.level&&l.walls?.some(w=>w.cells?.length));
    const wall=layer?.walls.filter(w=>w.cells?.length).sort((a,b)=>b.cells.length-a.cells.length)[0];
    if(!wall)throw Error('当前楼层没有可用于贴墙预览的墙面');
    const facing=FACING[wall.facing],middle=wall.cells.reduce((sum,c)=>sum+c[0]+.5,0)/wall.cells.length;
    position.set(wall.originGrid[0]*.3,(layer.elevation||0)/1000+1.35,wall.originGrid[1]*.3)
      .addScaledVector(new THREE.Vector3(...facing.tangent),middle*.3);
    quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),facing.yaw);
    return {position,quaternion};
  }
  const center=floor.cells.reduce((sum,c)=>[sum[0]+c[0],sum[1]+c[1]],[0,0]).map(v=>v/floor.cells.length);
  const taken=[...roomObjects].filter(o=>o.visible).map(o=>new THREE.Box3().setFromObject(o));
  const sorted=[...floor.cells].sort((a,b)=>Math.hypot(a[0]-center[0],a[1]-center[1])-Math.hypot(b[0]-center[0],b[1]-center[1]));
  const onFloor=(cell)=>new THREE.Vector3((cell[0]+.5)*.3,floor.elevation/1000,(cell[1]+.5)*.3);
  const cell=sorted.find(c=>{
    const p=onFloor(c);
    return !taken.some(b=>b.max.y>=p.y&&b.min.y<p.y+.7&&p.x>b.min.x-.25&&p.x<b.max.x+.25&&p.z>b.min.z-.25&&p.z<b.max.z+.25);
  })||sorted[0];
  position.copy(onFloor(cell));
  if(kind==='roof'){
    const roof=roofs.find(r=>r.level===floor.level)||roofs[0];
    if(!roof)throw Error('这个房间没有可用于顶挂预览的顶面');
    position.y=roof.origin[1]/1000;
    const bounds=roof.boundsMm;
    if(bounds){position.x=THREE.MathUtils.clamp(position.x,bounds.minX/1000,bounds.maxX/1000);position.z=THREE.MathUtils.clamp(position.z,bounds.minZ/1000,bounds.maxZ/1000)}
  }
  return {position,quaternion};
}
