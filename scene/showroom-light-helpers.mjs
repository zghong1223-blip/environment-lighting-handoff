import * as THREE from 'three';

// Inspection only: never change lights, shadow state, furniture selection or layouts.
export function createShowroomLightHelpers(scene,{input,status}={}){
 const group=new THREE.Group();group.name='场景灯光辅助显示';scene.add(group);
 const entries=new Map(),storage='senbox-showroom-show-lights-v1';let enabled=false,last=-Infinity;
 try{enabled=localStorage.getItem(storage)==='1'}catch{}
 const rangePositions=[];
 for(let plane=0;plane<3;plane++)for(let i=0;i<48;i++)for(const j of [i,i+1]){
  const a=j/48*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  rangePositions.push(...(plane===0?[c,s,0]:plane===1?[c,0,s]:[0,c,s]));
 }
 const rangeGeometry=new THREE.BufferGeometry();rangeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(rangePositions,3));
 function decorate(node){node.traverse(o=>{o.userData.aoExclude=true;o.raycast=()=>{};o.renderOrder=100;for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){m.depthTest=false;m.depthWrite=false;m.toneMapped=false;m.transparent=true;m.opacity=.7}})}
 function remove(light){const item=entries.get(light);group.remove(item.helper);item.helper.dispose();if(item.range){group.remove(item.range);item.range.material.dispose()}entries.delete(light)}
 function visible(light){for(let o=light;o;o=o.parent)if(!o.visible)return false;return true}
 function update(now=0,force=false){
  if(!enabled||(!force&&now-last<100))return;last=now;
  const lights=[];scene.traverseVisible(o=>{if(o.isLight)lights.push(o)});
  const wanted=new Set(lights.filter(l=>l.isPointLight||l.isDirectionalLight||l.isSpotLight));
  for(const light of entries.keys())if(!wanted.has(light))remove(light);
  scene.updateMatrixWorld(true);
  for(const light of wanted){
   let item=entries.get(light);
   if(!item){
    const helper=light.isPointLight?new THREE.PointLightHelper(light,.12):light.isSpotLight?new THREE.SpotLightHelper(light):new THREE.DirectionalLightHelper(light,.45);
    helper.name='灯光 · '+light.name;decorate(helper);group.add(helper);item={helper};
    if(light.isPointLight){item.range=new THREE.LineSegments(rangeGeometry,new THREE.LineBasicMaterial());decorate(item.range);item.range.material.opacity=.18;group.add(item.range)}
    entries.set(light,item);
   }
   item.helper.visible=visible(light);item.helper.update();
   if(item.range){item.range.visible=light.distance>0;item.range.position.setFromMatrixPosition(light.matrixWorld);item.range.scale.setScalar(light.distance);item.range.material.color.copy(light.intensity>0?light.color:new THREE.Color('#888888'))}
  }
  if(status)status.textContent=`已显示 ${wanted.size} 盏灯的位置、方向或范围；${lights.filter(l=>l.isHemisphereLight||l.isAmbientLight).length} 盏天光/环境光为全局照明。`;
 }
 function setEnabled(value){enabled=!!value;group.visible=enabled;if(input)input.checked=enabled;if(status)status.hidden=!enabled;if(enabled)update(0,true);else for(const light of entries.keys())remove(light);try{localStorage.setItem(storage,enabled?'1':'0')}catch{}}
 const change=()=>setEnabled(input.checked);input?.addEventListener('change',change);setEnabled(enabled);
 return {group,update,setEnabled,get enabled(){return enabled},dispose(){input?.removeEventListener('change',change);for(const light of entries.keys())remove(light);rangeGeometry.dispose();group.removeFromParent()}};
}
