import {leanRadians,seatPainting} from './painting-placement.mjs';
import {surfaceGrid,surfaceFrame} from './surface-grid.mjs';
import {installInteractionClicks} from './asset-interactions.mjs';
import {cornerMounts,cornerMountForEdit,createCornerMountPicker} from './showroom-corner-mount.mjs';
import {applyAssetTransform,placementKindFor,visualOffset,wallYaw,modelScale,validAssetScale} from './asset-placement.mjs';
import {createEditorAxes} from './editor-axes.js';
import {floorGridForArt} from './floor-collision.mjs';
import {createAssetOccupiedGrid,disposeAssetGrid} from './asset-occupied-grid.js';
import * as THREE from 'three';
import {setAssetLights} from './asset-lights.mjs';

// Reuse the real showroom renderer and transforms, without saving its layout.
export function installEditorPreview({params,data,objects,records,scene,camera,orbit,renderer,surfaces,applyPose,attach,house,frame,fullView,onPlacementDraft,getTrimProfile=()=>null}){
 const artId=Number(params.get('art')),selectedId=params.get('selected');
 const firstMount=!data.models[String(artId)]?.assetEdit;
 const matches=[...objects.entries()].flatMap(([id,g])=>g.children.filter(p=>p.userData.artid===artId).map(part=>({id,g,part})));
 const target=matches.find(m=>m.id===selectedId)||matches[0],overlay=new THREE.Group();scene.add(overlay);
 const cornerPicker=createCornerMountPicker(scene);let observing=false;
 installInteractionClicks(renderer.domElement,camera,()=>matches.map(m=>m.g),()=>matches.flatMap(m=>(m.g.assetInteractions||[]).map(i=>i.controller)),()=>observing);
 const originalRecords=structuredClone(records);let showSurface=true,showAxes=true,picking=false,lastMountId;
 const tell=message=>parent.postMessage({type:'senbox-editor-preview-result',...message},location.origin);
 function clearOverlay(){for(const child of [...overlay.children]){overlay.remove(child);disposeAssetGrid(child)}}
 function draw(){
  clearOverlay();if(!target)return;const visual=target.part.userData.surfaceTransform;visual.updateWorldMatrix(true,false);
  if(showSurface)for(const s of data.models[String(artId)].surfaces||[]){
   const frame=surfaceFrame(s,target.part);
   const vertices=[],{stepX,stepZ,ox,oz,height:y}=surfaceGrid(s,data.models[String(artId)].assetEdit,frame.getWorldScale(new THREE.Vector3()).toArray());
   for(const [u,v]of s.cells){const x=u*stepX+ox,z=v*stepZ+oz,a=[x,y,z],b=[x+stepX,y,z],c=[x+stepX,y,z+stepZ],d=[x,y,z+stepZ];vertices.push(...a,...b,...b,...c,...c,...d,...d,...a)}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
   const lines=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xc39238,depthTest:false,transparent:true,opacity:.85}));lines.matrixAutoUpdate=false;lines.matrix.copy(frame.matrixWorld);lines.renderOrder=4;overlay.add(lines);
  }
  target.part.updateWorldMatrix(true,false);
  const model=data.models[String(artId)],scale=target.part.getWorldScale(new THREE.Vector3()).toArray();
  const record=records.find(r=>r.id===target.id);
  const painting=model.buildid===20,lean=painting&&record?.paintingMode==='lean';
  const grid=createAssetOccupiedGrid(model,model.assetEdit||{scale:1,offset:[0,0,0]},scale,lean?'lean':'wall');
  const layout=grid.userData.occupancy;
  grid.matrixAutoUpdate=false;grid.matrix.copy(target.part.matrixWorld);
  if(painting&&!lean)grid.matrix.multiply(new THREE.Matrix4().makeTranslation(0,0,layout.zMin));
  if(!lean)overlay.add(grid);else disposeAssetGrid(grid);
  tell({action:'occupancy',layout:painting&&record?.paintingMode==='flat'?{...layout,plane:'XZ'}:layout});
  if(showAxes){const axes=createEditorAxes(.25);axes.matrixAutoUpdate=false;axes.matrix.copy(target.part.matrixWorld);overlay.add(axes)}
 }
 function view(mode){
  if(mode==='all'){fullView();return}
  if(!target){fullView(mode==='top');return}
  const box=new THREE.Box3().setFromObject(target.g);box.expandByScalar(Math.max(.15,box.getSize(new THREE.Vector3()).length()*.15));
  frame(box,mode==='top');
  if(mode==='front'){const center=box.getCenter(new THREE.Vector3()),distance=camera.position.distanceTo(center),direction=new THREE.Vector3(0,0,1).applyQuaternion(target.part.getWorldQuaternion(new THREE.Quaternion()));camera.position.copy(center).addScaledVector(direction,distance);orbit.target.copy(center);orbit.update()}
  if(mode==='side'){const center=box.getCenter(new THREE.Vector3()),distance=camera.position.distanceTo(center);camera.position.copy(center).add(new THREE.Vector3(distance,0,0));orbit.target.copy(center);orbit.update()}
 }
 function draft(edit,hasFloorPreset){
  if(!validAssetScale(edit)||!Array.isArray(edit.offset)||edit.offset.length!==3||!edit.offset.every(Number.isFinite)||!Array.isArray(edit.surfaces))return;
  const model=data.models[String(artId)];if(!model)return;
  model.floorGrid=hasFloorPreset===false?null:floorGridForArt(data,artId);
  model.assetEdit=structuredClone(edit);if(edit.buildid!=null){model.buildid=edit.buildid;model.placement=placementKindFor(edit.buildid)==='wall'?'wall':'floor';onPlacementDraft?.(artId,edit.buildid)}model.surfaces=structuredClone(edit.surfaces);
  for(const {g,part} of matches){const visual=part.userData.surfaceTransform;applyAssetTransform(visual,edit);setAssetLights(visual,model);g.userData.authoredOrigin=true;g.updateMatrixWorld(true)}
  // Re-evaluate supports from the saved records, so repeated drafts cannot drift.
  records.splice(0,records.length,...structuredClone(originalRecords));for(const r of records){const g=objects.get(r.id);if(g){
   if(edit.buildid===20&&g.children[0]?.userData.artid===artId&&r.paintingMode==='lean'){
    r.roll=leanRadians(edit.paintingLean);
    const base=r.support.kind==='surface'?surfaces.plane(r.support):{n:new THREE.Vector3(0,1,0),origin:new THREE.Vector3(0,(house.doc.layers.find(l=>l.id===r.support.layerId)?.elevation||0)/1000,0)};
    seatPainting(r,model,base);
   }
   applyPose(r,g);
   // The old unedited record positioned the GLB centre above its support.
   // After first-time anchoring, place the mounting origin on that support.
   // Only root assets own the record's origin; preserve composed child poses.
   if(((firstMount&&edit.anchor)||(edit.buildid===20&&r.paintingMode))&&g.children[0]?.userData.artid===artId)attach?.(r,g);
  }}
  const mount=Number(edit.buildid)===17?cornerMountForEdit(house,edit,getTrimProfile()):null;
  cornerPicker.update(house,'all',!observing&&Number(edit.buildid)===17,mount?.id,getTrimProfile());
  if(target&&mount){
   const record=records.find(r=>r.id===target.id);
   Object.assign(record,{position:[...mount.point],yaw:mount.yaw,tilt:0,support:{...mount.support}});
   applyPose(record,target.g);
  }
  if(mount&&mount.id!==lastMountId){
   lastMountId=mount.id;
   const bounds=new THREE.Box3().setFromPoints(cornerMounts(house,'all',getTrimProfile()).map(p=>new THREE.Vector3(...p.point)));
   bounds.min.y=Math.min(0,bounds.min.y);bounds.expandByScalar(1.5);frame(bounds);
  }
  surfaces.invalidate();surfaces.follow(applyPose);draw();
 }
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='senbox-editor-preview')return;
  const d=event.data;
  if(d.action==='draft'){observing=d.observing===true;if(observing){picking=false;renderer.domElement.style.cursor=''}overlay.visible=!observing;showSurface=d.showSurface!==false;showAxes=d.showAxes!==false;draft(d.edit,d.hasFloorPreset)}
  else if(d.action==='view')view(d.view);
  else if(d.action==='pick'){picking=!!d.value;renderer.domElement.style.cursor=picking?'crosshair':''}
 });
 const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();let down;
 renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
 renderer.domElement.addEventListener('click',e=>{
  if(observing)return;
  if(!picking&&Number(data.models[String(artId)]?.buildid)===17&&down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<=5){
   const rect=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);ray.setFromCamera(mouse,camera);
   const mount=cornerPicker.pick(ray);if(mount)tell({action:'cornerMount',mountId:mount.id});return;
  }
  if(!picking||!target||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
  const rect=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);ray.setFromCamera(mouse,camera);
  const visual=target.part.userData.surfaceTransform,hit=ray.intersectObject(visual,true)[0];if(!hit)return;
  const height=visual.worldToLocal(hit.point.clone()).y*1000;picking=false;renderer.domElement.style.cursor='';tell({action:'height',height,placementHeight:target.part.worldToLocal(hit.point.clone()).y*1000});
 });
 view(target?'focus':'all');draw();tell({action:'ready',houseName:house.name,count:objects.size,found:!!target});
}
