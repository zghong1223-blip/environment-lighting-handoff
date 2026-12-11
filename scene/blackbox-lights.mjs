import * as THREE from 'three';
import {tuneNightLamp} from './night-reading-render.mjs';

export function createBlackboxLights(scene){
 const group=new THREE.Group();group.name='套装补光';group.visible=false;scene.add(group);
 const sky=new THREE.HemisphereLight('#dce8ff','#b4a6c9',.3);sky.name='套装天光';sky.userData.blackboxLight=true;group.add(sky);
 const lights=new Map();
 let shadowSize=1024;
 const position=(node,p)=>node.position.set(p.x/100,p.z/100,p.y/100);
 function remove(id){
  const light=lights.get(id);group.remove(light);if(light.target)group.remove(light.target);
  light.shadow?.dispose();lights.delete(id);
 }
 function apply(config,{readingNight=false}={}){
  group.visible=!!config;if(!config)return;
  const skyConfig=config.sky;
  sky.visible=!!skyConfig?.enabled;sky.intensity=(skyConfig?.intensity??.3)*(readingNight ? .83 : 1);
  sky.color.set(skyConfig?.color||'#dce8ff');sky.groundColor.set(skyConfig?.groundColor||'#b4a6c9');
  const wanted=new Set((config.lights||[]).map(light=>light.id));
  for(const id of lights.keys())if(!wanted.has(id))remove(id);
  for(const item of config.lights||[]){
   let light=lights.get(item.id);
   if(light&&light.userData.blackboxType!==item.type){remove(item.id);light=null}
   if(!light){
    light=item.type==='directional'?new THREE.DirectionalLight():item.type==='spot'?new THREE.SpotLight():new THREE.PointLight();
    light.userData.blackboxType=item.type;light.userData.blackboxLight=true;
    light.shadow.mapSize.set(shadowSize,shadowSize);light.shadow.bias=-.0001;light.shadow.normalBias=.015;
    group.add(light);if(light.target)group.add(light.target);lights.set(item.id,light);
   }
   light.name=item.name;light.visible=item.enabled;light.color.set(item.color);light.intensity=item.intensity;light.castShadow=item.castShadow;
   light.shadow.bias=-.0001;light.shadow.normalBias=.015;
   position(light,item.position);
   if(light.target){position(light.target,item.target);light.target.updateMatrixWorld(true)}
   if(!light.isDirectionalLight){light.distance=item.distance/100;light.decay=2;light.shadow.camera.near=.1;light.shadow.camera.far=light.distance}
   else{
    Object.assign(light.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:.1,far:300});light.shadow.camera.updateProjectionMatrix();
   }
   if(light.isSpotLight){light.angle=THREE.MathUtils.degToRad(item.angle);light.penumbra=item.penumbra}
   if(readingNight)tuneNightLamp(light,item);
   light.shadow.needsUpdate=true;
  }
 }
 return {apply,lightFor:id=>lights.get(id),setShadowQuality(size){shadowSize=Math.min(size,1024);for(const light of lights.values()){light.shadow.mapSize.set(shadowSize,shadowSize);light.shadow.map?.dispose();light.shadow.map=null;light.shadow.needsUpdate=true}},dispose(){for(const id of lights.keys())remove(id);scene.remove(group)}};
}
