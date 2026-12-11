import * as THREE from 'three';
import {createHoodControls} from './hood-controls.mjs';
import {createClickSelection} from './showroom-click-selection.mjs';

export function createAssetInteractions(source,saved={}){
 const items=new Map();let hasHood=false;
 source.traverse(node=>{
  if(node.userData?.hoodSwitch)hasHood=true;
  const spec=node.userData?.interaction;
  if(!['hinge','slide'].includes(spec?.kind)||typeof spec.id!=='string'||!Array.isArray(spec.axis)||spec.axis.length!==3||!spec.axis.every(Number.isFinite)||Math.hypot(...spec.axis)===0)return;
  if(spec.kind==='hinge'&&(!Array.isArray(spec.pivot)||spec.pivot.length!==3||!Number.isFinite(spec.angle)))return;
  if(spec.kind==='slide'&&!Number.isFinite(spec.travel))return;
  const item={node,spec,pivot:new THREE.Vector3(...(spec.pivot||[0,0,0])),axis:new THREE.Vector3(...spec.axis).normalize(),basePosition:node.position.clone(),baseQuaternion:node.quaternion.clone(),progress:saved[spec.id]===true?1:0,target:saved[spec.id]===true?1:0};items.set(spec.id,item);
 });
 if(hasHood)return createHoodControls(source,saved);
 if(!items.size)return null;
 function pose(item){const t=item.progress,s=t*t*(3-2*t);if(item.spec.kind==='slide'){item.node.position.copy(item.basePosition).addScaledVector(item.axis,item.spec.travel*s);item.node.quaternion.copy(item.baseQuaternion)}else{const q=new THREE.Quaternion().setFromAxisAngle(item.axis,item.spec.angle*s);item.node.quaternion.copy(item.baseQuaternion).multiply(q);item.node.position.copy(item.basePosition).add(item.pivot).sub(item.pivot.clone().applyQuaternion(q))}item.node.updateMatrixWorld(true)}
 for(const item of items.values())pose(item);
 let previous=null;
 return {
  items,
  hit(object){for(let n=object;n;n=n.parent){for(const [id,item] of items)if(n===item.node)return id;if(n===source)break}return null},
  toggle(id){const item=items.get(id);if(!item)return null;item.target=item.target?0:1;return {id,label:item.spec.label||id,open:!!item.target}},
  state(){return Object.fromEntries([...items].map(([id,i])=>[id,!!i.target]))},
  update(now){const dt=previous===null?0:Math.min(.1,Math.max(0,(now-previous)/1000));previous=now;let changed=false;for(const item of items.values()){if(item.progress===item.target)continue;const step=dt/(item.spec.duration||.75);item.progress=item.target>item.progress?Math.min(item.target,item.progress+step):Math.max(item.target,item.progress-step);pose(item);changed=true}return changed}
 };
}

// Used in isolated previews. Pointer gestures that orbit the camera never toggle a leaf.
export function installInteractionClicks(canvas,camera,roots,controllers,enabled=()=>true){
 const gesture=createClickSelection(),ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
 const down=e=>{if(e.button===0&&enabled())gesture.begin(e);else gesture.cancel()},move=e=>gesture.move(e),cancel=()=>gesture.cancel();
 const up=e=>{if(!enabled()){gesture.cancel();return}if(!gesture.finish(e))return;const box=canvas.getBoundingClientRect();mouse.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);ray.setFromCamera(mouse,camera);const hit=ray.intersectObjects(roots(),true).find(h=>{for(let n=h.object;n;n=n.parent)if(!n.visible)return false;return true});if(!hit)return;for(const controller of controllers()){const id=controller?.hit(hit.object);if(id){controller.toggle(id);break}}};
 for(const [name,fn] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel]])canvas.addEventListener(name,fn);
 return ()=>{for(const [name,fn] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel]])canvas.removeEventListener(name,fn)};
}
