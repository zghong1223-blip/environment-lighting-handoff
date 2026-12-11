import * as THREE from 'three';
import {TransformControls} from './TransformControls.js';

export function createShellControls({scene,camera,canvas,orbit,host,onBegin,onTransform,onSave,invalidate}) {
 const control=new TransformControls(camera,canvas);
 control.setMode('translate');
 control.setSpace('world');
 control.setSize(.8);
 // World Y is vertical in Three.js. Display the saved Z-up axis colors.
 control.setColors('#ed5c57','#5596ff','#70cf79','#fff0a8');
 const helper=control.getHelper();
 const pivot=new THREE.Object3D();
 scene.add(helper,pivot);
 const toolbar=document.createElement('div');
 toolbar.className='blackbox-shell-tools';toolbar.hidden=true;
 toolbar.innerHTML='<label>对象<select aria-label="选择操作对象"></select></label><div role="group" aria-label="操作模式"><button type="button" data-mode="translate" aria-pressed="true">移动</button><button type="button" data-mode="rotate" aria-pressed="false">旋转</button><button type="button" data-mode="scale" aria-pressed="false">缩放</button></div><span class="blackbox-axis-key"><b class="axis-x">X</b><b class="axis-y">Y</b><b class="axis-z">Z 高度</b></span><span data-position></span><button type="button" data-save>保存变换</button><button type="button" data-done>完成</button><span role="status"></span>';
 host.append(toolbar);
 const picker=toolbar.querySelector('select');
 const positionText=toolbar.querySelector('[data-position]');
 const status=toolbar.querySelector('[role=status]');
 let roots=new Map(),selected=null,editing=false,allowed=false,pointer=null;
 let startPivot=null,startRoot=null,orbitEnabled=true;
 const raycaster=new THREE.Raycaster();

 function attach(id){
  selected=id;
  const root=roots.get(id);
  if(!root){control.detach();return}
  root.updateMatrixWorld(true);
  new THREE.Box3().setFromObject(root).getCenter(pivot.position);
  pivot.quaternion.copy(root.quaternion);pivot.scale.copy(root.scale);pivot.updateMatrixWorld(true);
  control.attach(pivot);
  picker.value=id;
  updatePosition(root);
  invalidate();
 }
 function updatePosition(root){
  const p=root.position;
  const s=root.scale;
  positionText.textContent=`X ${(p.x*100).toFixed(1)} · Y ${(p.z*100).toFixed(1)} · Z ${(p.y*100).toFixed(1)} cm · 缩放 ${s.x.toFixed(2)} / ${s.z.toFixed(2)} / ${s.y.toFixed(2)}`;
 }
 function close(){
  if(control.dragging)pointerCancel();editing=false;toolbar.hidden=true;control.detach();
  if(control.dragging){control.dragging=false;orbit.enabled=orbitEnabled}
  pointer=null;invalidate();
 }
 function open(id){
  if(!allowed||!roots.size)return false;
  onBegin();editing=true;toolbar.hidden=false;setMode(control.mode);
  attach(roots.has(id)?id:roots.has(selected)?selected:roots.keys().next().value);
  return true;
 }
 picker.onchange=()=>attach(picker.value);
 function setMode(mode){if(control.dragging)return;control.setMode(mode);control.setSpace(mode==='scale'?'local':'world');for(const button of toolbar.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode));status.textContent=({translate:'拖动箭头移动，方块平面移动',rotate:'拖动圆环旋转；外圈绕视线旋转',scale:'拖动轴端方块缩放，中心方块等比缩放'})[mode];invalidate()}
 for(const button of toolbar.querySelectorAll('[data-mode]'))button.onclick=()=>setMode(button.dataset.mode);
 toolbar.querySelector('[data-done]').onclick=close;
 toolbar.querySelector('[data-save]').onclick=async()=>{
  const button=toolbar.querySelector('[data-save]');button.disabled=true;status.textContent='正在保存…';
  try{await onSave();status.textContent='光轮和外壳变换已保存'}catch(error){status.textContent=error.message}finally{button.disabled=false}
 };
 control.addEventListener('dragging-changed',event=>{
  if(event.value){
   orbit.enabled=false;
   pivot.updateMatrixWorld(true);const root=roots.get(selected);root?.updateMatrixWorld(true);
   startPivot=pivot.matrixWorld.clone();startRoot=root?.matrixWorld.clone();
  }else{
   orbit.enabled=orbitEnabled;startPivot=null;startRoot=null;
  }
  invalidate();
 });
 control.addEventListener('objectChange',()=>{
  const root=roots.get(selected);
  if(!editing||!root||!startPivot||!startRoot)return;
  pivot.scale.clampScalar(.01,100);pivot.updateMatrixWorld(true);
  const matrix=pivot.matrixWorld.clone().multiply(startPivot.clone().invert()).multiply(startRoot);
  root.parent.updateMatrixWorld(true);matrix.premultiply(root.parent.matrixWorld.clone().invert());
  matrix.decompose(root.position,root.quaternion,root.scale);
  root.updateMatrixWorld(true);
  onTransform(selected,root);
  updatePosition(root);status.textContent='变换已调整，点击保存变换';invalidate();
 });
 control.addEventListener('change',invalidate);
 function pointerDown(event){
  if(!editing||event.button!==0)return;
  orbitEnabled=orbit.enabled;
  const rect=canvas.getBoundingClientRect();
  const point={x:(event.clientX-rect.left)/rect.width*2-1,y:-(event.clientY-rect.top)/rect.height*2+1,button:0};
  control.pointerHover(point);
  pointer={x:event.clientX,y:event.clientY,handle:!!control.axis};
  if(pointer.handle)orbit.enabled=false;
 }
 function pointerUp(event){
  if(!editing||!pointer)return;
  const press=pointer;pointer=null;
  if(press.handle){orbit.enabled=orbitEnabled;return}
  if(Math.hypot(event.clientX-press.x,event.clientY-press.y)>5)return;
  const rect=canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);
  const hit=raycaster.intersectObjects([...roots.values()],true)[0];
  if(!hit)return;
  let root=hit.object;
  while(root&&!root.userData.blackboxShellId)root=root.parent;
  if(root)attach(root.userData.blackboxShellId);
 }
 function pointerCancel(){
  if(!editing)return;
  const root=roots.get(selected);
  if(root&&startRoot){
   startRoot.clone().premultiply(root.parent.matrixWorld.clone().invert()).decompose(root.position,root.quaternion,root.scale);startPivot.decompose(pivot.position,pivot.quaternion,pivot.scale);
   onTransform(selected,root);updatePosition(root);
  }
  control.dragging=false;orbit.enabled=orbitEnabled;pointer=null;startRoot=null;startPivot=null;invalidate();
 }
 canvas.addEventListener('pointerdown',pointerDown,true);
 canvas.addEventListener('pointerup',pointerUp);
 canvas.addEventListener('pointercancel',pointerCancel);
 return {
  open,close,get editing(){return editing},
  refresh(items,readOnly){
   roots=new Map(items.map(root=>[root.userData.blackboxShellId,root]));
   allowed=!readOnly;
   picker.replaceChildren(...items.map(root=>new Option(root.name,root.userData.blackboxShellId)));
   if(editing&&allowed&&roots.size)attach(roots.has(selected)?selected:roots.keys().next().value);else if(editing)close();
  },
  visibility(visible){if(!visible&&editing)close()},
  dispose(){
   close();canvas.removeEventListener('pointerdown',pointerDown,true);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',pointerCancel);
   control.dispose();scene.remove(helper,pivot);toolbar.remove();
  }
 };
}
