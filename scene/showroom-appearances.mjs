import {modelURL} from './model-url.mjs';
import * as THREE from 'three';

// Authored transforms are in house-local metres, Y-up, XYZ degrees.
// These art instances deliberately never enter the editable SKU object map.
export function validateAppearance(preset,models){
 if(preset?.config?.schema==='senbox-house-set/v2')return preset;
 if(!preset||typeof preset.id!=='string'||!preset.id||typeof preset.name!=='string'||!Array.isArray(preset.houseIds)||!preset.houseIds.length||!preset.houseIds.every(id=>typeof id==='string')||!Array.isArray(preset.items)||!preset.items.length)throw Error('外观配置不完整');
 const vector=(v,positive=false)=>Array.isArray(v)&&v.length===3&&v.every(n=>typeof n==='number'&&Number.isFinite(n)&&(!positive||n>0));
 for(const item of preset.items){if(!models[String(item.artId)]?.glb)throw Error('外观缺少美术资源 #'+item.artId);if(!vector(item.position_m)||!vector(item.rotation_deg)||!vector(item.scale,true))throw Error('外观部件的固定变换无效')}
 return preset;
}
export function createAppearances({scene,getModels,load,loadSet}){
 let group=null,version=0,selected=null,activePreset=null;const cache=new Map();
 function clear(){version++;if(group)scene.remove(group);group=null;selected=null;activePreset=null}
 async function apply(preset,houseId){
  if(!preset){clear();return true}validateAppearance(preset,getModels());
  if(!preset.houseIds.includes(String(houseId)))throw Error('此外观不适用于当前户型');
  const request=++version,next=new THREE.Group();next.name='固定外观 · '+preset.name;next.userData.fixedAppearance=true;
  if(preset.config){
   for(const item of await loadSet(preset.config)){
    item.node.userData={...item.node.userData,fixedAppearance:true,levelId:item.levelId,setRole:item.role};next.add(item.node);
   }
  }else await Promise.all(preset.items.map(async item=>{
   const url=modelURL(getModels()[String(item.artId)]);if(!cache.has(url))cache.set(url,load(url).catch(e=>{cache.delete(url);throw e}));
   const source=await cache.get(url),node=new THREE.Group();node.add(source.clone(true));node.position.fromArray(item.position_m);node.rotation.set(...item.rotation_deg.map(THREE.MathUtils.degToRad),'XYZ');node.scale.fromArray(item.scale);node.updateMatrix();node.matrixAutoUpdate=false;node.userData={fixedAppearance:true,artId:item.artId,levelId:item.levelId};node.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});next.add(node);
  }));
  if(request!==version)return false;if(group)scene.remove(group);scene.add(next);group=next;selected=preset.id;activePreset=preset;return true;
 }
 function visibility(level,hiddenArtIds=[],showExterior=true){if(group)for(const node of group.children)node.visible=(showExterior||node.userData.setRole==='trim')&&!hiddenArtIds.includes(node.userData.artId)&&(level==='all'||!node.userData.levelId||node.userData.levelId===level)}
 function blocks(ray,distance){if(!group)return false;const hit=ray.intersectObjects(group.children.filter(n=>n.visible),true)[0];return !!hit&&hit.distance<=distance}
 function bounds(){const box=new THREE.Box3();if(group)for(const node of group.children)if(node.visible)box.expandByObject(node);return box}
 const coversLayer=id=>!!activePreset?.coveredLayerIds?.includes(id);
 const replacesArt=id=>!!activePreset?.replacesArtIds?.some(value=>String(value)===String(id));
 return {apply,clear,visibility,blocks,bounds,coversLayer,replacesArt,get id(){return selected}};
}
