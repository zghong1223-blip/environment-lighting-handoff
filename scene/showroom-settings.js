import {meshTriangles} from './mesh-triangles.mjs';

export function createShowroomSettings(renderer,scene){
 const button=document.getElementById('settingsButton'),panel=document.getElementById('sceneSettings');
 function show(open){panel.hidden=!open;button.setAttribute('aria-expanded',String(open));if(open)lastUpdate=-Infinity}
 button.onclick=()=>show(panel.hidden);
 document.getElementById('closeSettings').onclick=()=>{show(false);button.focus()};
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden)show(false)});
 let lastUpdate=-Infinity;
 const format=new Intl.NumberFormat('zh-CN');
 function update(now){
  if(panel.hidden||now-lastUpdate<500)return;lastUpdate=now;
  let triangles=0;
  scene.traverseVisible(object=>{
   if(!object.isMesh||!object.geometry)return;
   const materials=Array.isArray(object.material)?object.material:[object.material];
   if(!materials.some(m=>m?.visible))return;
   triangles+=meshTriangles(object);
  });
  document.getElementById('triangleCount').textContent=format.format(triangles);
  document.getElementById('textureCount').textContent=format.format(renderer.info.memory.textures);
  document.getElementById('drawCallCount').textContent=format.format(renderer.info.render.calls);
 }
 return {update};
}
