import {Vector3} from 'three';

// Exit positions are on the upper floor, in the stair GLB's own Y-up frame.
// Use its visual matrix to include the selected style, scale and rotation.
export function snapLandingGuard(record,config,stairs,visualFor){
 if(!config?.stairMounts||record.support?.kind!=='floor')return false;
 const pointer=new Vector3(...record.position);
 let best=null;
 for(const stair of stairs){
  if(stair.id===record.id)continue;
  const visual=visualFor(stair,config.stairMounts);
  if(!visual)continue;
  const {mount,object}=visual;
  object.updateWorldMatrix(true,false);
  const size=object.getWorldScale(new Vector3()),scale=record.scale||1;
  if([size.x,size.y,size.z].some(s=>Math.abs(s-scale)>.001))continue;
  const out=new Vector3(mount.out[0],0,mount.out[1]).transformDirection(object.matrixWorld);
  if(Math.abs(out.y)>.001)continue;
  const half=(config.endpoints[1][2]-config.endpoints[0][2])*scale/2;
  for(const exit of mount.exits){
   const end=new Vector3(...exit).applyMatrix4(object.matrixWorld);
   if(Math.abs(pointer.y-end.y)>.025*scale)continue;
   const center=end.clone().addScaledVector(out,half);
   const toPointer=pointer.clone().sub(end),along=toPointer.dot(out);
   const lateral=toPointer.clone().addScaledVector(out,-along).length();
   if(along<-.04*scale||along>half+.14*scale||lateral>.13*scale)continue;
   const distance=pointer.distanceToSquared(center);
   if(!best||distance<best.distance)best={distance,center,yaw:Math.atan2(out.x,out.z)};
  }
 }
 if(!best)return false;
 record.position=best.center.toArray();record.yaw=best.yaw;record.preserveFinalPose=true;
 return true;
}


// A low run stays level except at an endpoint touching a taller stair grip.
export function syncLandingGrip({record,object,config},stairs,visualFor){
 if(!object||!config?.stairMounts)return;
 const weights=[0,0],scale=record.scale||1;
 const axis=new Vector3(Math.sin(record.yaw||0),0,Math.cos(record.yaw||0));
 const center=new Vector3(...record.position);
 for(const stair of stairs){
  const visual=visualFor(stair,config.stairMounts);
  if(!visual)continue;
  const {object:flight,mount}=visual;
  flight.updateWorldMatrix(true,false);
  if(flight.getWorldScale(new Vector3()).toArray().some(s=>Math.abs(s-scale)>.001))continue;
  const out=new Vector3(mount.out[0],0,mount.out[1]).transformDirection(flight.matrixWorld);
  const dot=out.dot(axis);
  if(Math.abs(dot)<.9999)continue;
  const side=dot>0?0:1;
  const tip=center.clone().addScaledVector(axis,config.endpoints[side][2]*scale);
  if(mount.exits.some(p=>tip.distanceTo(new Vector3(...p).applyMatrix4(flight.matrixWorld))<=.002*scale))weights[side]=1;
 }
 object.traverse(mesh=>{
  for(const [i,name] of ['StairMinusZ','StairPlusZ'].entries()){
   const index=mesh.morphTargetDictionary?.[name];
   if(index!==undefined)mesh.morphTargetInfluences[index]=weights[i];
  }
 });
}
