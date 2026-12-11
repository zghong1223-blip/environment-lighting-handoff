import * as THREE from 'three';
import {readHouseLighting,createHouseLightRig} from './house-lighting.mjs';
import {createBlackboxLights} from './blackbox-lights.mjs';
import {createRoomBounce} from './showroom-room-bounce.mjs';
import {NIGHT_READING_PROFILE,nightReadingAO} from './night-reading-render.mjs';

// Use the published daytime rig where available, with AgX for natural materials.
export const LIGHTING_PROFILE='room-daylight-v1';
const nightBounceLampIds=['arch','shade-lamp','fireplace','reading-lamp'];
export function createShowroomLighting(renderer,scene,{onPostprocess=()=>{}}={}){
 const defaults={sky:.62,key:2.45,exposure:1.35,azimuth:122,elevation:39},settings={...defaults};
 const ranges={sky:[0,2],key:[0,6],exposure:[.3,2],azimuth:[0,360],elevation:[0,90]},storage='senbox-showroom-room-daylight-v1';
 let sceneBounds=null,disposed=false,environment=null,blackbox=null,houseRig=null,shadowSize=2048;
 let fixedShell=null,currentHouse=null,readingNight=false,nightBounceInputs=null;
 const bounce=createRoomBounce(renderer,scene);
 function rebuildBounce(){
  if(!fixedShell)return;
  if(readingNight){
   const lamps=nightBounceLampIds.map(id=>blackboxLights.lightFor(id));
   bounce.rebuildLocal(fixedShell,currentHouse,lamps);
  }else if(!blackbox)bounce.rebuild(fixedShell,currentHouse,houseRig?.directionals.find(l=>l.visible)||sun);
 }
 const hiddenLights=new Map();
 const blackboxLights=createBlackboxLights(scene);
 try{const saved=JSON.parse(localStorage.getItem(storage));for(const k in defaults)if(Number.isFinite(saved?.[k])&&saved[k]>=ranges[k][0]&&saved[k]<=ranges[k][1])settings[k]=saved[k]}catch{}
 const pmrem=new THREE.PMREMGenerator(renderer);
 new THREE.CubeTextureLoader().setPath(new URL('./assets/elemental-serenity/day/',import.meta.url).href).load(['px.png','nx.png','py.png','ny.png','pz.png','nz.png'],cube=>{
  if(disposed){cube.dispose();pmrem.dispose();return}
  cube.colorSpace=THREE.SRGBColorSpace;environment=pmrem.fromCubemap(cube);scene.environment=environment.texture;scene.environmentRotation.set(3.95,6.64,6.27);cube.dispose();pmrem.dispose();apply();
 },undefined,()=>{pmrem.dispose();console.warn('日间环境贴图加载失败，保留天空补光')});
 const sun=new THREE.DirectionalLight(0xfff0d9,settings.key);sun.name='房间日光';sun.castShadow=true;sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.bias=-.000035;sun.shadow.normalBias=.003;sun.shadow.radius=2.3;
 const sky=new THREE.HemisphereLight(0xc4ddfa,0xb89976,settings.sky);sky.name='开口天空与地面环境光';
 const spot=new THREE.SpotLight(0xfff1dc,3200,45,Math.PI/4,.7,2);
 spot.name='套装 · 顶部聚光灯';spot.visible=false;spot.castShadow=true;
 spot.shadow.mapSize.set(2048,2048);spot.shadow.bias=-.00005;spot.shadow.normalBias=.015;spot.shadow.radius=2;
 scene.add(sun,sun.target,sky,spot,spot.target);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 function enforce(){
  if(!blackbox)return;
  scene.traverse(node=>{
   if(node.isLight&&node!==spot&&!node.userData.blackboxLight){if(!hiddenLights.has(node))hiddenLights.set(node,node.visible);node.visible=false}
  });
  spot.visible=blackbox.enabled!==false;
 }
 function apply(){
  renderer.toneMapping=blackbox&&!readingNight?THREE.NeutralToneMapping:THREE.AgXToneMapping;
  for(const light of [sun,sky])light.visible=!houseRig&&!blackbox;
  if(houseRig)houseRig.group.visible=!blackbox;
  onPostprocess(readingNight?nightReadingAO:!blackbox?houseRig?.postprocess||null:null);
  if(blackbox){
   const p=blackbox.position,t=blackbox.target;
   scene.environment=blackbox.sky?.enabled?environment?.texture||null:null;scene.environmentIntensity=blackbox.sky?.enabled?blackbox.sky.environmentIntensity??.3:0;scene.background=new THREE.Color('#000000');renderer.setClearColor('#000000');
   spot.position.set(p.x/100,p.z/100,p.y/100);spot.target.position.set(t.x/100,t.z/100,t.y/100);spot.target.updateMatrixWorld(true);
   spot.color.set(blackbox.color);spot.intensity=blackbox.intensity;spot.angle=THREE.MathUtils.degToRad(blackbox.angle);
   spot.penumbra=blackbox.penumbra;spot.distance=blackbox.distance/100;spot.castShadow=blackbox.castShadow;
   spot.shadow.camera.near=.1;spot.shadow.camera.far=spot.distance;spot.shadow.needsUpdate=true;
   blackboxLights.apply(blackbox,{readingNight});renderer.toneMappingExposure=blackbox.exposure;enforce();
  }else{
   blackboxLights.apply(null);spot.visible=false;scene.environment=environment?.texture||null;scene.environmentIntensity=settings.sky;
   scene.background=null;renderer.setClearColor('#e8ecdf');
   if(houseRig){scene.environmentIntensity=houseRig.skyIntensity;renderer.toneMappingExposure=houseRig.exposure}else{
   sun.intensity=settings.key;sky.intensity=settings.sky;renderer.toneMappingExposure=settings.exposure;}
  }
  renderer.shadowMap.needsUpdate=true;
 }
 function applyBlackbox(value,{readingNight:localNight=false}={}){
  const wasBlackbox=!!blackbox;
  blackbox=value?structuredClone(value):null;
  readingNight=!!value&&localNight;
  const inputs=readingNight?JSON.stringify((blackbox.lights||[]).filter(light=>nightBounceLampIds.includes(light.id))):null;
  const refreshBounce=readingNight&&inputs!==nightBounceInputs;
  nightBounceInputs=inputs;
  scene.userData.nightRenderProfile=readingNight?NIGHT_READING_PROFILE:null;
  scene.userData.nightPostprocess=readingNight?nightReadingAO:null;
  bounce.setEnabled(!blackbox||readingNight);
  if(!blackbox){for(const [light,visible]of hiddenLights)light.visible=visible;hiddenLights.clear()}
  apply();if(!blackbox&&sceneBounds)fit(sceneBounds);if(refreshBounce||wasBlackbox&&!blackbox)rebuildBounce();
 }
 function applyHouse(row,house){
  // Parse first: an invalid publication must not silently leave half of the old rig.
  let source=null,next=null,invalid=false;
  try{
   source=readHouseLighting(row);
   if(source){
    next=createHouseLightRig(source,house);
    if(!next.lights.some(light=>light.visible&&Number.isFinite(light.intensity)&&light.intensity>0))throw Error('户型没有有效的可见灯光');
   }
  }catch(error){
   next?.dispose();next=null;invalid=true;
   console.warn('户型灯光格式无效，使用房间自然光',row?.id,error);
  }
  bounce.clear();fixedShell=null;currentHouse=house;
  if(next)for(const light of next.directionals)light.shadow.mapSize.set(shadowSize,shadowSize);
  if(houseRig){for(const light of houseRig.lights)hiddenLights.delete(light);houseRig.dispose()}
  houseRig=next;if(next)scene.add(next.group);
  for(const [id] of fields){const input=document.getElementById(id);input.disabled=!!next}
  for(const id of ['resetLightDirection','resetSerenityLight']){const button=document.getElementById(id);if(button)button.disabled=!!next}
  let note=document.getElementById('houseLightingStatus');
  if(!note){note=document.createElement('p');note.id='houseLightingStatus';document.getElementById('resetSerenityLight')?.after(note)}
  note.textContent=next?(next.source.derivation?'户型日光 · 推算配置':'户型日光 · 发布配置')+'（'+next.lights.length+' 盏）':(invalid?'发布灯光读取失败，已启用房间自然光':'房间自然光');
  scene.userData.houseLighting=next?{exportedAt:source.exported_at,count:next.lights.length,houseId:row.id}:null;
  sync();apply();if(sceneBounds)fit(sceneBounds);return scene.userData.houseLighting;
 }
 const fields=[['skyLight','sky'],['keyLight','key'],['exposure','exposure'],['keyAzimuth','azimuth'],['keyElevation','elevation']];
 function sync(){for(const [id,key] of fields){const input=document.getElementById(id);input.max=ranges[key][1];const d=houseRig?.directionals[0],ray=d?.userData.rayDirection;const values=houseRig?{sky:houseRig.skyIntensity,key:d?.intensity??0,exposure:houseRig.exposure,azimuth:ray?(THREE.MathUtils.radToDeg(Math.atan2(-ray.x,-ray.z))+360)%360:0,elevation:ray?THREE.MathUtils.radToDeg(Math.asin(-ray.y)):0}:settings;input.value=values[key];document.getElementById(id+'Value').value=['azimuth','elevation'].includes(key)?Math.round(values[key])+'°':values[key].toFixed(2)}}
 function save(){try{localStorage.setItem(storage,JSON.stringify(settings))}catch{}}
 for(const [id,key] of fields){const input=document.getElementById(id);input.addEventListener('input',e=>{settings[key]=Number(e.target.value);sync();apply();if(sceneBounds&&['azimuth','elevation'].includes(key))fit(sceneBounds);save()});if(['key','azimuth','elevation'].includes(key))input.addEventListener('change',rebuildBounce)}
 document.getElementById('resetLightDirection').onclick=()=>{settings.azimuth=defaults.azimuth;settings.elevation=defaults.elevation;sync();if(sceneBounds)fit(sceneBounds);rebuildBounce();save()};
 document.getElementById('resetSerenityLight')?.addEventListener('click',()=>{Object.assign(settings,defaults);sync();apply();if(sceneBounds)fit(sceneBounds);rebuildBounce();save()});sync();apply();
 function fit(bounds){
  if(bounds.isEmpty())return;
  sceneBounds=bounds.clone();
  if(blackbox){apply();return}
  if(houseRig){houseRig.fit(bounds);renderer.shadowMap.needsUpdate=true;return}
  const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()),distance=Math.max(10,size.length()*1.6),azimuth=THREE.MathUtils.degToRad(settings.azimuth),elevation=THREE.MathUtils.degToRad(settings.elevation),direction=new THREE.Vector3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation));
  sun.target.position.copy(center);sun.position.copy(center).addScaledVector(direction,distance);sun.target.updateMatrixWorld(true);sun.updateMatrixWorld(true);
  const camera=sun.shadow.camera;camera.position.copy(sun.position);camera.lookAt(center);camera.updateMatrixWorld(true);
  const lightBox=new THREE.Box3();for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])lightBox.expandByPoint(new THREE.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse));
  const pad=.7;camera.left=lightBox.min.x-pad;camera.right=lightBox.max.x+pad;camera.bottom=lightBox.min.y-pad;camera.top=lightBox.max.y+pad;camera.near=Math.max(.1,-lightBox.max.z-pad);camera.far=-lightBox.min.z+pad;camera.updateProjectionMatrix();sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
 }
 return {fit,applyHouse,applyBlackbox,enforce,setShell(shell){fixedShell=shell;rebuildBounce()},setInteractive(value){bounce.setPaused(value)},get blackboxActive(){return !!blackbox},setShadowQuality(size){shadowSize=size;blackboxLights.setShadowQuality(size);for(const light of [sun,spot,...(houseRig?.directionals||[])]){if(light.shadow.mapSize.x===size)continue;light.shadow.mapSize.set(size,size);light.shadow.map?.dispose();light.shadow.map=null;light.shadow.needsUpdate=true}renderer.shadowMap.needsUpdate=true},profile:LIGHTING_PROFILE,settings,dispose(){disposed=true;bounce.clear();houseRig?.dispose();blackboxLights.dispose();scene.remove(sun,sun.target,sky,spot,spot.target);scene.environment=null;environment?.dispose();sun.shadow.dispose();spot.shadow.dispose()}};
}
