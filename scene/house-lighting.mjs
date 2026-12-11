import * as THREE from 'three';
import {normalizeHouseLighting} from './house-lighting-source.mjs';

// Published UE coordinates are centimetres, Z up. House geometry uses metres, Y up.
export function houseLightingRow(rows,house){
 return rows?.find(row=>{try{return String(JSON.parse(row.housedata).id).replace(/^local-/,'')===house.id}catch{return false}});
}
export function readHouseLighting(row){
 const fields=Object.keys(row||{}).filter(k=>/^lightingdata(?:[2-9]|[1-9]\d+)?$/.test(k)).sort((a,b)=>(Number(a.slice(12))||1)-(Number(b.slice(12))||1));
 const used=fields.filter(k=>typeof row[k]==='string'&&row[k].trim());
 if(!used.length)return null;
 const last=Number(used.at(-1).slice(12))||1,parts=[];
 for(let i=1;i<=last;i++){const value=row['lightingdata'+(i===1?'':i)];if(typeof value!=='string'||!value.trim())throw Error('户型灯光缺少第 '+i+' 段');parts.push(value)}
 const source=JSON.parse(parts.join(''));
 return normalizeHouseLighting(source);
}
export function effectivePostprocess(source){
 const result={};
 for(const item of [...(source.post_process?.sources||[])].filter(s=>s.controls?.enabled!==false&&s.controls?.unbound===true).sort((a,b)=>(a.controls.priority||0)-(b.controls.priority||0))){
  const weight=THREE.MathUtils.clamp(item.controls.blend_weight??1,0,1);if(!weight)continue;
  for(const [key,value] of Object.entries(item.settings||{})){
   if(key.startsWith('override_')||item.settings['override_'+key]!==true||typeof value!=='number')continue;
   const fallback={auto_exposure_bias:0,vignette_intensity:0,ambient_occlusion_intensity:.65}[key]??value;
   result[key]=THREE.MathUtils.lerp(result[key]??fallback,value,weight);
  }
 }
 return result;
}
function color(value){return value?.color_space==='linear_float'?new THREE.Color(value.r,value.g,value.b):new THREE.Color().setRGB((value?.r??255)/255,(value?.g??255)/255,(value?.b??255)/255,THREE.SRGBColorSpace)}
// Black-body approximation for UE temperature; not a replacement for UE's colour pipeline.
function temperature(k){
 const t=THREE.MathUtils.clamp(k,1000,40000)/100;
 const r=t<=66?255:329.698727446*Math.pow(t-60,-.1332047592),g=t<=66?99.4708025861*Math.log(t)-161.1195681661:288.1221695283*Math.pow(t-60,-.0755148492),b=t>=66?255:t<=19?0:138.5177312231*Math.log(t-10)-305.0447927307;
 return new THREE.Color().setRGB(...[r,g,b].map(v=>THREE.MathUtils.clamp(v/255,0,1)),THREE.SRGBColorSpace);
}
export function createHouseLightRig(source,house){
 const group=new THREE.Group();group.name='户型表 · 固定白天灯光';
 const origin=house.doc?.templateOriginCm||[0,0],directionals=[],lights=[];let skyIntensity=0;
 for(const actor of source.folder_lights)for(const component of actor.light_components||[]){
  const p=component.properties||{},transform=component.world_transform||{},position=transform.translation||{},q=transform.rotation||{},c=color(p.light_color);
  if(p.use_temperature)c.multiply(temperature(p.temperature||6500));
  let light;
  const intensity=Math.max(0,p.intensity??1),visible=!actor.properties?.hidden&&p.visible!==false&&!p.hidden_in_game&&p.affects_world!==false;
  if(component.class.endsWith('.DirectionalLightComponent')){
   light=new THREE.DirectionalLight(c,intensity);
   const forward=new THREE.Vector3(1,0,0).applyQuaternion(new THREE.Quaternion(q.x||0,q.y||0,q.z||0,q.w??1).normalize());
   light.userData.rayDirection=new THREE.Vector3(forward.x,forward.z,forward.y).normalize();
   light.castShadow=p.cast_shadows!==false;light.shadow.mapSize.set(2048,2048);light.shadow.bias=-.000035;light.shadow.normalBias=.003;
   light.shadow.radius=THREE.MathUtils.clamp(p.light_source_angle??1.5,1,4);
   directionals.push(light);group.add(light.target);
  }else if(component.class.endsWith('.PointLightComponent')){
   const units=p.intensity_units?.name;
   // The UE unitless fill actors assume an authored exposure and radial falloff.
   // Calibrate their broad, non-inverse-square contribution in the Three preview.
   const nonPhysicalFill=units==='UNITLESS'&&p.use_inverse_squared_falloff===false;
   const candela=units==='LUMENS'?intensity/(4*Math.PI):intensity*(nonPhysicalFill ? .3 : 1);
   light=new THREE.PointLight(c,candela,(p.attenuation_radius||0)/100,p.use_inverse_squared_falloff===false?0:2);
   // Keep all local lights, but avoid 15 six-face point shadow maps per edit.
   light.castShadow=false;
  }else if(component.class.endsWith('.SkyLightComponent')){
   // UE skylight is occluded indoors. Split its preview between the hemispheric
   // diffuse term and the local PMREM so both do not contribute full intensity.
   light=new THREE.HemisphereLight(c,color(p.lower_hemisphere_color),intensity*.22);
   if(visible)skyIntensity+=intensity*.35;
  }else continue;
  light.name=actor.label+' · '+component.name;light.visible=visible;
  if(!light.isHemisphereLight)light.position.set(((position.x||0)-origin[0])/100,(position.z||0)/100,((position.y||0)-origin[1])/100);
  if(light.isDirectionalLight)light.target.position.copy(light.position).add(light.userData.rayDirection);
  light.userData.houseLighting=true;light.userData.ueIntensity=intensity;light.userData.ueSource=component.path;
  group.add(light);lights.push(light);
 }
 const pp=effectivePostprocess(source);
 // This linear screen-edge multiplier is stronger than UE's lens vignette.
 if(pp.vignette_intensity!==undefined)pp.vignette_intensity*=.5;
 return {group,lights,directionals,skyIntensity,postprocess:pp,exposure:2**(pp.auto_exposure_bias??0),source,
  fit(bounds){
   const center=bounds.getCenter(new THREE.Vector3()),radius=Math.max(5,bounds.getSize(new THREE.Vector3()).length()/2+.7);
   for(const light of directionals){
    light.position.copy(center).addScaledVector(light.userData.rayDirection,-radius*2);light.target.position.copy(center);light.target.updateMatrixWorld(true);
    const cam=light.shadow.camera;Object.assign(cam,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:radius*4});cam.updateProjectionMatrix();light.shadow.needsUpdate=true;
   }
  },dispose(){group.removeFromParent();for(const light of lights)light.shadow?.dispose()}
 };
}
