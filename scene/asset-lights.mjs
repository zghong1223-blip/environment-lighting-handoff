import * as THREE from 'three';

export function lampCandela(lamp){return lamp.intensityUnit==='candelas'?lamp.intensity:lamp.intensity/(lamp.type==='spot'?Math.PI:4*Math.PI)}
export function temperatureColor(kelvin){
 const t=kelvin/100,clip=n=>Math.max(0,Math.min(255,n));
 return new THREE.Color(clip(t<=66?255:329.698727446*Math.pow(t-60,-.1332047592))/255,clip(t<=66?99.4708025861*Math.log(t)-161.1195681661:288.1221695283*Math.pow(t-60,-.0755148492))/255,clip(t>=66?255:t<=19?0:138.5177312231*Math.log(t-10)-305.0447927307)/255).convertSRGBToLinear();
}
export function disposeAssetLights(wrapper){
 for(const child of [...wrapper.children])if(child.userData.assetLightGroup){child.traverse(o=>{o.shadow?.dispose();o.geometry?.dispose();if(o.material)o.material.dispose()});wrapper.remove(child)}
}
// Attach before the shared visual transform. Local positions/directions inherit
// model scale, anchor, facing, SKU part transform and the furniture world pose.
export function setAssetLights(wrapper,model,{helpers=false,activeId=null}={}){
 disposeAssetLights(wrapper);
 const edit=model?.assetEdit,lamps=edit?.lights??model?.lights??[],group=new THREE.Group();group.userData.assetLightGroup=true;wrapper.add(group);
 for(const lamp of lamps){
  const color=new THREE.Color(lamp.color);if(lamp.useTemperature)color.multiply(temperatureColor(lamp.temperature_K));
  const light=lamp.type==='spot'?new THREE.SpotLight(color,lampCandela(lamp),lamp.range,THREE.MathUtils.degToRad(lamp.outerCone_deg),1-lamp.innerCone_deg/lamp.outerCone_deg,2):new THREE.PointLight(color,lampCandela(lamp),lamp.range,2);
  light.name=lamp.name;light.position.fromArray(lamp.position);light.visible=lamp.enabled;light.userData.assetLamp=lamp;light.userData.assetLampRange=lamp.range;
  light.userData.assetLampLimit=model.lightRangeLimit_m??10;
  light.distance=Math.min(light.userData.assetLampLimit,lamp.range*Math.max(...wrapper.getWorldScale(new THREE.Vector3()).toArray().map(Math.abs)));
  light.castShadow=lamp.castShadow;light.shadow.mapSize.set(512,512);light.shadow.bias=-.0003;light.shadow.normalBias=.01;light.shadow.camera.near=.01;light.shadow.camera.far=Math.max(.1,lamp.range);
  group.add(light);
  if(light.isSpotLight){light.target.position.fromArray(lamp.position).add(new THREE.Vector3(...lamp.direction));group.add(light.target)}
  if(helpers){
   const marker=new THREE.Mesh(new THREE.SphereGeometry(activeId===lamp.id ? .04:.025,10,6),new THREE.MeshBasicMaterial({color:lamp.enabled?lamp.color:'#888888',depthTest:false}));marker.position.copy(light.position);marker.renderOrder=10;marker.userData.lampId=lamp.id;group.add(marker);
   if(activeId===lamp.id){
    const ring=new THREE.Mesh(new THREE.SphereGeometry(.09,12,6),new THREE.MeshBasicMaterial({color:0xc08b25,wireframe:true,depthTest:false}));ring.position.copy(light.position);ring.renderOrder=9;group.add(ring);
    // A compact direction arrow stays legible without filling the viewport.
    if(light.isSpotLight)group.add(new THREE.ArrowHelper(new THREE.Vector3(...lamp.direction).normalize(),light.position,.3,0xc08b25,.06,.035));
   }
  }
 }
 return group;
}

// Distances are not transformed by Three.js when a light's parent is scaled.
// Update them explicitly. Bound active lamps/shadows so repeated lit furniture
// does not compile hundreds of lights or six shadow passes per point light.
export function createAssetLightBudget(scene,camera,{maxLights=12,maxShadows=2}={}){
 let lights=[],last=-Infinity;
 return {update(now=0,changed=false){
  if(changed){lights=[];scene.traverse(o=>{if(o.isLight&&o.userData.assetLamp)lights.push(o)})}
  if(!changed&&now-last<200)return;last=now;
  const visible=light=>{for(let p=light.parent;p;p=p.parent)if(!p.visible)return false;return true};
  const candidates=lights.filter(l=>l.userData.assetLamp.enabled&&visible(l)).sort((a,b)=>a.getWorldPosition(new THREE.Vector3()).distanceToSquared(camera.position)-b.getWorldPosition(new THREE.Vector3()).distanceToSquared(camera.position));
  const chosen=new Set(candidates.slice(0,maxLights));let shadows=0;
  for(const light of lights){
   light.visible=chosen.has(light);light.castShadow=light.visible&&light.userData.assetLamp.castShadow&&shadows++<maxShadows;
   const scale=light.getWorldScale(new THREE.Vector3());light.distance=Math.min(light.userData.assetLampLimit,light.userData.assetLampRange*Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z)));
   light.shadow.camera.far=Math.max(.1,light.distance);
  }
 }};
}
