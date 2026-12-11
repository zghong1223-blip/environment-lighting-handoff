import {platformWall,platformWallAt,platformWallPlane,platformFootprintFits} from './platform-wall.mjs';
import {wallBatches,wallCellGeometry} from './wall-section-geometry.mjs';
import {wallFaceSlot} from './wall-cut-geometry.mjs';
import {orientRug,rugTurn} from './rug-placement.mjs';
import {PAINTING,paintingCorners,nearbyPaintingBack,paintingFloorAtSlabSide,leanRadians,setPaintingPose,seatPainting} from './painting-placement.mjs';
import {readLocalLayout,writeLocalLayout} from './showroom-local-layout.mjs';
import {tutorialContext} from './tutorial-home.mjs';
import {matchingSample,createSampleAutosave,readSharedLayout} from './showroom-autosave.mjs';
import {createAppearancePicker} from '/assets/appearance-styles/picker.mjs';
let appearancePicker;
import {migrateRetiredCombos} from './showroom-combo-migration.mjs';
import {floorGridForArt,touchesSupportHeight} from './floor-collision.mjs';
import {migrateShowroomHeight,SHOWROOM_HEIGHT_POLICY} from './showroom-height-policy.mjs';
import {createFurnitureMode} from './furniture-mode.mjs';
import {createShowroomLightHelpers} from './showroom-light-helpers.mjs';
import {withoutTrim} from './sku-actions.mjs';
import {createBlackboxExperience} from './blackbox-experience.mjs';
import {isReadingRoomNight} from './night-reading-render.mjs';
import {decodeSimpleLayout} from './showroom-v3.mjs';
import {requestHouseSetPreview,connectHouseSetPreview} from './house-set-preview.mjs';
import {createShowroomContext} from './showroom-context.mjs';
import {houseSetPresets,setRecords,materialBindings,decodeLayoutState} from './layout-state.mjs';
import {downloadUELayout} from './showroom-export.mjs';
import {captureRoomPreview,downloadRoomPhoto} from './showroom-photo.mjs';
import {trimMount,createEdgeTrim,updateEdgeTrim} from './showroom-edge-trim.mjs';
import {advanceAssetAnimation} from './asset-animation.mjs';
import {faceCornerTowardCamera,cornerMounts,cornerMountForEdit,resolveCornerMount,createCornerMountPicker} from './showroom-corner-mount.mjs';
import {installMagicRoofSet} from './showroom-magic-install.mjs';
import {createWallOpenings,openingFrame} from './showroom-wall-openings.mjs';
import {createSceneWorkGate,createInteractionBudget,createViewportResize,installPerformanceSettings} from './showroom-performance.mjs';
import {createHouseSource,publishedHouse} from './showroom-house-source.mjs';
import {createFrameStats} from './showroom-frame-stats.mjs';
import {alignFenceRuns} from './fence-grid-migration.mjs';
import {snapLandingGuard,syncLandingGrip} from './stair-rail-snap.mjs';
import {gridFenceConfig} from './fence-grid.mjs';
import {fitFenceExtension,fitFencePanel} from './fence-remainder.mjs';
import {isExteriorRecord} from './showroom-exterior.mjs';
import {createReviewDisplay,skuForRecord} from './showroom-review.js';
import {createQuickReview,isReviewableEntry} from './showroom-quick-review.mjs';
import {createPlacementTools} from './showroom-placement-tools.mjs';
import {reviewMount} from './quick-review-placement.mjs';
import {placementKindFor,acceptsSupport} from './asset-placement.mjs';
import {placementEntryFor} from './record-placement.mjs';
import {createClickSelection} from './showroom-click-selection.mjs';
import {createHouseGround} from './showroom-house-ground.mjs';
import {recordOccupancyPoints,occupancyCovered} from './record-occupancy.mjs';
import {createPlacementOutline} from './placement-outline.mjs';
import {snapOccupancyPosition} from './snap-occupancy.mjs';
import {installEditorPreview} from './showroom-editor-preview.js';
import {loadFurnitureModel,roomModelConcurrency,setFurnitureShadows} from './furniture-model-loader.js';
import {createRoofSurfaces} from './showroom-roof.js';
import {createAppearances} from './showroom-appearances.mjs';
import {maskAppearanceFloor} from './showroom-appearance-mask.mjs';
import {createPlacementGrid} from './showroom-grid.js';
import {convexFootprint} from './footprint.mjs';
import {extensionCandidates} from './fence-grid.mjs';
import {connectedFenceIds,fenceBounds,fenceEndpoints,fenceExtension,fenceDirectionOccupied,fenceJoin,snapFence,syncFencePosts} from './showroom-fence.mjs';
import {createMoveDraft} from './showroom-move-draft.mjs';
import {findPlacementOverlaps,alignBoundingBoxTop,placementShapes} from './showroom-stacking.mjs';
import {createPlacementPreview} from './showroom-preview.mjs';
import {alignDoor} from './door-placement.mjs';
import {editedVisual,alignToSupport} from './asset-edit.mjs';
import {createAssetLightBudget} from './asset-lights.mjs';
import {createRoomMaterials,finishKey,finishLabel,floorBoxes} from './showroom-materials.js';
import {housePalette,resolveHouseFinishes} from './house-default-materials.mjs';
import {houseLightingRow as findHouseRow} from './house-lighting.mjs';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {compositeCollisionParts,moduleCollisionMembers,moduleMemberRecord,partsForRecord,separatePart} from './showroom-parts.js';
import {selectionFamily,copyFamily,sameMount} from './showroom-multi-selection.mjs';
import {createFurnitureSurfaces} from './showroom-surfaces.js';
import {createShowroomSettings} from './showroom-settings.js';
import {createShowroomLighting} from './showroom-lighting.js';
import {createShowroomAO} from './showroom-ao.js';
import {createCatalogUI} from './showroom-catalog-ui.js';
import {makeEntries} from './scene-layout.mjs';
import {FACING,covered,supportLayer,validateRecord} from './showroom-placement.mjs';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const theme=new URLSearchParams(location.search).get('theme')||'6',clone=x=>JSON.parse(JSON.stringify(x));
const previewParams=new URLSearchParams(location.search),editorPreview=previewParams.get('editorPreview')==='1';
// A direct intake link only needs the room shell. Returning to layout reloads its full,
 // normal entry point and restores the original furniture collection.
const reviewLanding=(previewParams.get('review')==='1'||previewParams.has('reviewSku')) &&
 !editorPreview && !['formPreview','set','guide','setPreview','blackboxPanel','phone'].some(key=>previewParams.has(key)) &&
 previewParams.get('mode')!=='view';
const formPreview=previewParams.get('formPreview')==='1'&&previewParams.get('mode')==='view'?window.frameElement:null;
if(editorPreview){document.documentElement.classList.add('editor-scene-preview')}

let sceneContext=null,furnitureMode,quickReview,placementTools;
const observing=()=>furnitureMode?.observing===true;
let data,entries=[],houses=[],house,records=[],selected=null,pending=null,epoch=0,drag=null,placing=false,activeLevel='all';
let hideExterior=false;try{hideExterior=localStorage.getItem('senbox-hide-exterior')==='1'}catch{}
const furnitureEditor=document.querySelector('#furnitureEditor');
let editingArt=null,refreshingFurniture=Promise.resolve();
let catalog,finishes={},appearancePresets=[],appearanceId=null,blackboxBaseline=null;
const roomMaterials=createRoomMaterials(id=>data?.models[String(id)],text=>message(text,true));
const sceneWork=createSceneWorkGate();
const interactionBudget=createInteractionBudget();
let lastOverlayUpdate=0,entrySource=null,entryCache=new Map();
const objects=new Map(),models=new Map(),undo=[],houseMeshes=[],loader=new GLTFLoader();
const stage=$('#stage'),renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setClearColor(0xe8ecdf);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.8;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;stage.append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.01,500),orbit=new OrbitControls(camera,renderer.domElement),shell=new THREE.Group();scene.add(shell);orbit.enableDamping=true;orbit.maxPolarAngle=Math.PI*.495;orbit.minDistance=.2;orbit.maxDistance=150;
const roofSurfaces=createRoofSurfaces(scene);
const cornerPicker=createCornerMountPicker(scene);
const appearances=createAppearances({scene,getModels:()=>data.models,load:url=>loader.loadAsync(url).then(gltf=>gltf.scene),loadSet:loadSetAssembly});
const houseGround=createHouseGround({scene,load:url=>loader.loadAsync(url).then(gltf=>gltf.scene),onError:error=>message('外景地面模型加载失败，请刷新重试。'+error.message,true)});
function currentSourceLayout(){
 syncCornerMountPositions();
 if(moveDraft.invalid)throw Error('请先完成或取消当前无效摆放，再保存。');
 surfaces.follow(applyPose);
 return clone({schema:'senbox-showroom/v1',theme,houseId:house.id,heightPolicy:SHOWROOM_HEIGHT_POLICY,house:house.doc,items:moveDraft.committed(records),finishes,appearanceId:sceneContext?.isSet&&appearanceId==='blackbox:'+sceneContext.rowId?null:appearanceId});
}
function createSetTrimRecord(skuId){
 const mount=trimMount(house);if(!mount)return null;
 return {id:crypto.randomUUID(),skuId,position:mount.point.toArray(),yaw:0,tilt:0,scale:1,support:mount.support};
}
async function loadSetAssembly(config){
 const items=setRecords(config,theme,house);
 if(config.trimSkuId){const trim=createSetTrimRecord(config.trimSkuId);if(trim)items.push({...trim,setRole:'trim'})}
 return Promise.all(items.map(async record=>{
  const node=await makeObject(record.skuId,record);applyPose(record,node);
  const layer=supportLayer(house,record.support.layerId);
  return {node,levelId:record.setRole==='trim'?null:layer?.level,role:record.setRole};
 }));
}
function availableAppearances(){return appearancePresets.filter(p=>p.houseIds?.includes(String(house?.id)))}
async function applyAppearance(id){
 if(!id&&blackboxBaseline){const original=blackboxBaseline;blackboxBaseline=null;await restoreBlackboxSnapshot(original);return}
 if(!id&&blackboxRuntime.active){blackboxRuntime.clear();appearanceId=null;visibility();save();renderLibrary();message('已返回初始空间。');return}
 if(!id){const previous=availableAppearances().find(p=>p.id===appearanceId);if(previous?.config){for(const key of Object.keys(materialBindings(previous.config,house)))delete finishes[key];buildHouse();}cancel();select(null);appearances.clear();appearanceId=null;visibility();lighting.fit(new THREE.Box3().setFromObject(shell));renderLibrary();save();message('已取消使用套装。');return}
 const preset=availableAppearances().find(p=>p.id===id);if(!preset)return;
 if(preset.blackbox){await applyBlackboxPreset(preset);return}
 cancel();select(null);const activeHouse=house.id;message('正在装配外观：'+preset.name+'…');
 try{if(!await appearances.apply(preset,activeHouse)||house.id!==activeHouse)return;appearanceId=preset.id;if(preset.config){finishes={...finishes,...materialBindings(preset.config,house)};buildHouse();}visibility();lighting.fit(new THREE.Box3().setFromObject(shell).union(appearances.bounds()));renderLibrary();save();message('已应用'+preset.name+'。外观部件固定，不可单独编辑。')}catch(e){message('外观加载失败：'+e.message,true)}
}
const placementGrid=createPlacementGrid(scene);
let pendingGrid=null;
const ambientOcclusion=createShowroomAO(renderer,scene,camera);
window.addEventListener('pagehide',event=>{
 if(event.persisted)return;
 lighting.dispose();ambientOcclusion.dispose();renderer.dispose();renderer.forceContextLoss();
});
const lighting=createShowroomLighting(renderer,scene,{onPostprocess:profile=>ambientOcclusion.applyHousePostprocess(profile)});
const settingsPanel=createShowroomSettings(renderer,scene);
const lightHelpers=createShowroomLightHelpers(scene,{input:$('#showLightHelpers'),status:$('#lightHelpersStatus')});
const reviewDisplay=createReviewDisplay({stage,camera,getData:()=>data,getEntries:()=>entries,getRecords:()=>records,getObjects:()=>objects,
 showOverlay:()=>!(sceneContext?.table==='样板间表'&&sceneContext.rowId===19&&sceneContext.view),
 onChange:()=>{cancel();select(null);visibility();renderLibrary()}});
const surfaces=createFurnitureSurfaces({scene,objects,getRecords:()=>records.filter(r=>reviewDisplay.visible(r)),getModel:id=>data.models[String(id)],getLayer:id=>supportLayer(house,id),showGrid:()=>false});
const blackboxRuntime=createBlackboxExperience({
 readingNightFor:id=>isReadingRoomNight(sceneContext,id),
 getAnchor:skuId=>objects.get(records.find(record=>record.skuId===skuId)?.id),
 scene,camera,renderer,orbit,lighting,load:url=>loader.loadAsync(url).then(gltf=>gltf.scene),stageWrap:stage.parentElement,
 onShellEdit:()=>{cancel();select(null)},onInvalidate:()=>sceneWork.invalidate(),
 onChange:config=>{sceneContext?.setEnvironment(config);sceneWork.invalidate()},
 onSave:saveBlackboxEnvironment,onFrame:()=>requestAnimationFrame(()=>{fullView();sceneWork.invalidate()}),
 onVisibility:()=>{if(house)visibility()},onEnterRequested:descriptor=>{
  const preset=availableAppearances().find(p=>p.id===descriptor.id);
  if(preset)void applyBlackboxPreset({...preset,environment:descriptor.config});
 },onMessage:message
});
$('#blackboxDesign').onclick=()=>blackboxRuntime.openPanel();
$('#blackboxPhonePreview').onclick=()=>blackboxRuntime.requestPhone();
$('#blackboxShellEdit').onclick=()=>blackboxRuntime.editShell();

function blackboxSnapshot(){
 return {items:clone(moveDraft.committed(records)),finishes:clone(finishes),appearanceId,environment:blackboxRuntime.active?clone(blackboxRuntime.active):null};
}
async function restoreBlackboxSnapshot(snapshot){
 cancel();select(null);finishes=clone(snapshot.finishes);appearanceId=snapshot.appearanceId;
 await restore(snapshot.items);buildHouse();
 if(snapshot.appearanceId&&!snapshot.appearanceId.startsWith('blackbox:')){const preset=availableAppearances().find(p=>p.id===snapshot.appearanceId);if(preset&&!preset.blackbox)await appearances.apply(preset,house.id)}
 if(snapshot.environment){await blackboxRuntime.configure(snapshot.environment);sceneContext?.setEnvironment(snapshot.environment.config)}else blackboxRuntime.clear();
 visibility();fullView();renderLibrary();save();message('已恢复切换前的空间。');
}
function blackboxItemKind(record){
 const type=Number(placementType(record));return type===18?'hardscape':[5,7].includes(type)?'roof':'furniture';
}
async function prepareBlackbox(preset){
 const incoming=preset.layout.version===3?decodeSimpleLayout(preset.layout,{house,data,theme}):decodeLayoutState(preset.layout,theme,house.id);
 const policy=preset.environment.apply;
 const wanted=incoming.items.filter(record=>policy[blackboxItemKind(record)]);
 const wantedIds=new Set(wanted.map(record=>record.id));
 for(const record of wanted)if(record.support.parentId&&!wantedIds.has(record.support.parentId)){record.support={kind:'floor',layerId:record.support.layerId};record.preserveFinalPose=true}
 const matching=new Set([...wanted.filter(record=>blackboxItemKind(record)==='furniture').map(record=>record.skuId),...policy.replaceSkuIds]);
 const removed=new Set(records.filter(record=>{
  const kind=blackboxItemKind(record);
  return kind==='roof'?policy.roof:kind==='hardscape'?policy.hardscape:policy.furniture&&(policy.furnitureMode==='all'||matching.has(record.skuId));
 }).map(record=>record.id));
 let grew=true;
 while(grew){grew=false;for(const record of records)if(removed.has(record.support.parentId)&&!removed.has(record.id)){removed.add(record.id);grew=true}}
 const models=await Promise.all(wanted.map(async record=>({record,object:await makeObject(record.skuId,record)})));
 return {incoming,models,removed,policy};
}
async function applyBlackboxPreset(preset){
 if(blackboxRuntime.busy)return;
 const before=blackboxSnapshot();
 const changed=await blackboxRuntime.enter({id:preset.id,name:preset.name,config:preset.environment,readOnly:!!sceneContext?.view},{
  prepare:async()=>{cancel();select(null);return prepareBlackbox(preset)},
  commit:async plan=>{
   undo.push({items:before.items,finishes:before.finishes,blackboxSnapshot:before});$('#undo').disabled=false;
   for(const id of plan.removed){scene.remove(objects.get(id));objects.delete(id)}
   appearances.clear();records=records.filter(record=>!plan.removed.has(record.id));
   for(const {record,object}of plan.models){object.userData.recordId=record.id;applyPose(record,object);records.push(record);objects.set(record.id,object);scene.add(object)}
   if(plan.policy.hardscape)finishes={...finishes,...plan.incoming.finishes};
   appearanceId=preset.id;buildHouse();visibility();renderObjects();renderLibrary();save();
  },
  rollback:()=>restoreBlackboxSnapshot(before)
 });
 if(changed){blackboxBaseline??=before;message('已进入「'+preset.name+'」套装。')}
}
async function saveBlackboxEnvironment(config){
 const active=blackboxRuntime.active;if(!active)throw Error('请先打开套装');
 sceneContext?.setEnvironment(config);
 if(sceneContext?.isSet&&!sceneContext.view&&active.id==='blackbox:'+sceneContext.rowId){const result=await $('#save').onclick();if(!result?.saved)throw Error(result?.error||'保存套装失败');appearancePresets=[...appearancePresets.filter(p=>!p.blackbox),...houseSetPresets(data)];renderLibrary();return}
 const preset=availableAppearances().find(p=>p.id===active.id),row=data.tables['套装表'].rows.find(row=>row.id===preset?.setId);
 if(!row)throw Error('找不到当前套装记录');
 const response=await fetch('/api/house-sets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,create:false,name:row.name,themeid:row.themeid,houseid:row.houseid,layoutdata:JSON.parse(row.layoutdata),configsource:config,cardimage:row.cardimage,remark:row.remark,expected:data.tables['套装表'].sha256})});
 const result=await response.json();if(!response.ok)throw Error(result.error||'保存套装失败');
 const latest=await fetch('/api/data').then(response=>response.json());data.tables['套装表']=latest.tables['套装表'];
 preset.environment=clone(config);
}

const selectionIds=new Set(),selectionOutlines=new Map();
let wholeFenceSelected=false;
let copyRequest=null;
const helper=createPlacementOutline();helper.visible=false;scene.add(helper);
const placementPreview=createPlacementPreview({scene,load:makeObject,pose:applyPose,attach,onChange:refreshSelection,onError:error=>message('模型预览加载失败：'+error.message,true)});
let editMode=null;
const clickSelection=createClickSelection();
const moveDraft=createMoveDraft();
let placementStatus={valid:true,reason:'',overlaps:[]},stackBusy=false;
function discardMoveDraft(){
 if(!moveDraft.active)return;
 records=moveDraft.rollback(records);for(const r of records){const g=objects.get(r.id);if(g)applyPose(r,g)}
 surfaces.follow(applyPose);$('#undo').disabled=!undo.length;$('#saveStatus').textContent='已取消调整，恢复原位姿';message('已取消未完成的调整，恢复原位姿。');refreshSelection();
}
function placementSubject(){return pending?{r:pendingGrid,g:placementPreview.model}:{r:records.find(r=>r.id===selected),g:objects.get(selected)}}
function placementEntry(skuId,record){return placementEntryFor(entry(skuId),record,data.models,data.tables['美术资源表'].rows)}
function pendingRecord(request=pending){return request?.existing?records.find(r=>r.id===request.existing):request?.template}
function placementType(r){return placementEntry(r?.skuId,r)?.art?.buildid}
function collisionMembers(record,group){
 const definition=entry(record.skuId);
 if(record.partArtId!=null||!definition?.group&&!definition?.module||definition.fence||Number(definition.art.buildid)===18)return null;
 group.updateWorldMatrix(true,true);
 const members=(moduleCollisionMembers(record,group,definition,entry)??[{record,parts:group.children}])
  .flatMap(unit=>compositeCollisionParts(unit,entry(unit.record.skuId)));
 if(record.support.kind!=='floor')return members;
 const level=supportLayer(house,record.support.layerId)?.level;
 for(const {record:child} of members){
  if(child.support.kind!=='floor'||placementEntry(child.skuId,child)?.placement!=='wall')continue;
  const point=new THREE.Vector3(...child.position);
  let closest=.15;
  for(const layer of house.doc.layers.filter(l=>l.level===level&&l.walls)){
   for(const w of layer.walls){
    const support={kind:'wall',layerId:layer.id,wallId:w.id},plane=planeFor(support);
    const delta=point.clone().sub(plane.origin),distance=Math.abs(delta.dot(plane.n));
    if(distance>=closest)continue;
    const u=Math.floor(delta.dot(plane.t)/.3),v=Math.floor(delta.y/.3);
    if(w.cells.some(c=>c[0]===u&&c[1]===v)){closest=distance;child.support=support}
   }
  }
 }
 return members;
}
// World-space pieces, kept separate until each member's grid has been measured.
function memberFootprints(r,g){
 if(!g)return null;
 const horizontal=['floor','surface'].includes(r.support.kind);
 const units=collisionMembers(r,g);
 if(!horizontal)return units?.map(({record})=>[gridBounds(entry(record.skuId),record)])??null;
 const height=planeFor(r.support).origin.y;
 return (units??[{record:r,parts:g.children}]).flatMap(({record,parts})=>{
  if(!['floor','surface','assembly'].includes(record.support.kind))return [];
  const points=gridBounds(entry(record.skuId),record);
  const pieces=placementShapes(g,points,true,parts).filter(s=>touchesSupportHeight(s.box,height)).map(s=>
   s.polygon.map(([x,z])=>new THREE.Vector3(x,height,z)));
  return pieces.length?[pieces]:[];
 });

}
function assessPlacement(r,g){
 if(!r||!g)return {valid:true,reason:'',overlaps:[]};
 if(!acceptsSupport(placementType(r),r.support))return {valid:false,reason:'摆放类型已改变，请将家具移到对应的'+({wall:'墙面',roof:'屋顶',floor:'地面或允许的台面'}[placementKindFor(placementType(r))])+'。',overlaps:[]};
 if(r.support.kind==='roof'){try{roofSurfaces.plane(r.support)}catch(error){return {valid:false,reason:error.message,overlaps:[]}}}
 const wall=r.support.kind==='wall';
 const overlaps=findPlacementOverlaps(r,g,{records:records.filter(other=>wall?(other.support?.kind==='wall'||entry(other.skuId)?.module)&&Number(skuForRecord(data,other)?.isdeleted)!==1:reviewDisplay.visible(other)&&(!hideExterior||!exteriorRecord(other))),objects,typeOf:placementType,membersOf:collisionMembers,supportHeightOf:r=>planeFor(r.support).origin.y,occupancyOf:r=>gridBounds(entry(r.skuId),r),gridMatrixOf:r=>gridPlane(r.support)?.matrix}).filter(hit=>!fenceJoin(r,hit.record,fenceConfig(r),fenceConfig(hit.record))),inside=fits(r,g);
 return {valid:inside&&!overlaps.length,overlaps,reason:!inside?'家具超出可摆放范围，或覆盖了镂空区域。':overlaps.length&&wall?'墙面位置已被「'+(entry(overlaps[0].record.skuId)?.name||'其他物件')+'」占用，请移到空位。':overlaps.length?'与「'+(data.models[String(overlaps[0].record.partArtId)]?.name||entry(overlaps[0].record.skuId)?.name||'其他家具')+'」重叠。请移开，或点击上方三角形叠放。':''};
}
function showMoveValidity(){
 const {r,g}=placementSubject();placementStatus=assessPlacement(r,g);
 if(moveDraft.invalid){placementStatus.valid=false;placementStatus.reason=moveDraft.reason}
 const invalid=!placementStatus.valid;
 helper.material.color.setHex(invalid?0xd83f35:0x889c68);
 $('#placementError').hidden=!invalid;
 const text=invalid?placementStatus.reason+(moveDraft.active?' Esc 取消本次调整。':''):'';
 if($('#placementError').textContent!==text)$('#placementError').textContent=text;
 $('#confirm').disabled=invalid;$('#confirm').title=invalid?'当前位置无法摆放，请移开或叠放':'保存并收起';
 $('#stackAbove').hidden=!invalid||['wall','roof'].includes(r?.support.kind)||!placementStatus.overlaps.length;$('#stackAbove').disabled=stackBusy;
 stage.dataset.placementValidity=invalid?'invalid':r?'valid':'idle';
}
function positionStackButton(){
 const button=$('#stackAbove');if(button.hidden)return;
 const {g}=placementSubject();if(!g?.visible){button.hidden=true;return}
 const b=new THREE.Box3().setFromObject(g),point=b.getCenter(new THREE.Vector3());point.y=b.max.y;point.project(camera);
 button.style.left=Math.max(40,Math.min(stage.clientWidth-40,(point.x*.5+.5)*stage.clientWidth))+'px';
 button.style.top=Math.max(112,Math.min(stage.clientHeight-12,(.5-point.y*.5)*stage.clientHeight-14))+'px';
 button.style.visibility=point.z>1||point.z< -1?'hidden':'visible';
}
async function stackAbove(){
 if(stackBusy)return;const subject=placementSubject();if(subject.r?.support.kind==='wall')return;const hit=assessPlacement(subject.r,subject.g).overlaps[0];if(!hit)return;
 const request=pending,version=epoch;stackBusy=true;
 try{
  const r=request?{...clone(subject.r),id:crypto.randomUUID()}:subject.r,g=request?await makeObject(r.skuId,r):subject.g;
  if(version!==epoch||pending!==request)return;
  const before=clone(records),previous=clone(r);
  applyPose(r,g);alignBoundingBoxTop(g,hit.object);r.position=g.position.toArray();
  r.support={kind:'assembly',layerId:hit.record.support.layerId,parentId:hit.record.id,localPosition:[0,0,0],boundingBoxTop:true};surfaces.remember(r);
  const status=assessPlacement(r,g);
  if(!status.valid){Object.assign(r,previous);applyPose(r,g);message(status.reason,true);return}
  if(request){records.push(r);g.userData.recordId=r.id;objects.set(r.id,g);scene.add(g);cancel();finishGesture(before)}
  else{surfaces.follow(applyPose);finishGesture(moveDraft.active?moveDraft.finish():before)}
  visibility();select(r.id);save();message('已叠放到「'+(entry(hit.record.skuId)?.name||'下方物体')+'」包围盒顶部。');
 }catch(error){message('叠放失败：'+error.message,true)}finally{stackBusy=false;refreshSelection();positionStackButton()}
}
let fenceBusy=false;
let fenceControlSelection=null,fenceSign=1;
const fenceDirections=[['#fenceForward',0,'直行'],['#fenceLeft',1,'左转'],['#fenceRight',-1,'右转']];
const fenceMeasurements=new WeakMap();
function isFence(r){const art=r?.partArtId?data?.tables['美术资源表'].rows.find(a=>a.id===r.partArtId):entry(r?.skuId)?.art;return [12,16,19].includes(Number(art?.buildid))&&r?.support.kind==='floor'}
function measuredFence(g){if(!fenceMeasurements.has(g))fenceMeasurements.set(g,fenceBounds(g));return fenceMeasurements.get(g)}
function fenceConfig(r){return gridFenceConfig(entry(r?.skuId),r)}
function positionFenceButtons(){
 const r=records.find(r=>r.id===selected),g=objects.get(selected),config=fenceConfig(r),show=(selectionIds.size<=1||wholeFenceSelected)&&!!g?.visible&&!pending&&isFence(r)&&!!config;
 for(const id of ['#fenceOtherEnd','#fenceJunction',...fenceDirections.map(d=>d[0])])$(id).hidden=!show;
 $('#duplicate').title=selectionIds.size>1?'复制整个选区':show?'沿当前端点直行续接一段':'复制后点击摆放位置';
 if(!show){fenceControlSelection=null;return}
 if(fenceControlSelection!==selected){
  fenceControlSelection=selected;
  const occupied=sign=>fenceDirections.filter(([,turn])=>fenceDirectionOccupied(r,fenceExtension(r,config,sign,turn),records,fenceConfig)).length;
  fenceSign=occupied(-1)<occupied(1)?-1:1;
 }
 const w=stage.clientWidth,h=stage.clientHeight,ends=fenceEndpoints(r,config),end=fenceSign<0?0:1;
 // Lift the handles onto the post, while extension geometry uses its base.
 const lift=Math.max(.06,(measuredFence(g).max.y-measuredFence(g).min.y)*r.scale*.55);
 const screen=p=>{const q=p.clone().add(new THREE.Vector3(0,lift,0)).project(camera);return {x:(q.x*.5+.5)*w,y:(.5-q.y*.5)*h,z:q.z}};
 const anchor=screen(ends[end]),other=screen(ends[1-end]);
 const place=(node,p)=>{node.style.left=Math.max(28,Math.min(w-28,p.x))+'px';node.style.top=Math.max(72,Math.min(h-28,p.y))+'px';node.style.visibility=p.z>1||p.z< -1?'hidden':'visible'};
 place($('#fenceJunction'),anchor);place($('#fenceOtherEnd'),other);$('#fenceOtherEnd').disabled=fenceBusy;
 for(const [id,turn,label] of fenceDirections){
  const button=$(id),extension=fenceExtension(r,config,fenceSign,turn),target=screen(ends[end].clone().add(extension.direction));
  let dx=target.x-anchor.x,dy=target.y-anchor.y,length=Math.hypot(dx,dy);if(length<1){dx=0;dy=-1;length=1}
  dx/=length;dy/=length;place(button,{x:anchor.x+dx*72,y:anchor.y+dy*72,z:anchor.z});
  button.querySelector('svg').style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;
  const occupied=fenceDirectionOccupied(r,extension,records,fenceConfig);
  button.disabled=fenceBusy||occupied;button.title=occupied?'这个方向已有模块':config.extensionMode==='translate'?(turn===0?'沿长边拼接一件':'从端头转90°拼接一件，形成直角'):label+'扩展一段';button.setAttribute('aria-label',button.title);
 }
}
async function extendFence(sign=fenceSign,turn=0){
 if(moveDraft.invalid){message('请先将围栏移动到有效位置。',true);return}
 const source=records.find(r=>r.id===selected),object=objects.get(selected);if(fenceBusy||pending||!object||!isFence(source))return;
 fenceBusy=true;positionFenceButtons();const version=epoch,before=JSON.stringify(source);
 try{
  const sourceConfig=fenceConfig(source);
  let reason='';
  for(const variant of extensionCandidates(sourceConfig,sign)){
   const extension=fenceExtension(source,sourceConfig,sign,turn,variant);
   if(fenceDirectionOccupied(source,extension,records,fenceConfig)){message('这个方向已有围栏，请选择其他方向。',true);return}
   fitFenceExtension(extension,sign,gridPlane(source.support)?.cells,fenceConfig,records);
   const r=extension.record;r.id=crypto.randomUUID();const g=await makeObject(r.skuId,r);
   if(version!==epoch||selected!==source.id||!records.includes(source)||JSON.stringify(source)!==before)return;
   if(fenceConfig(source).jointWidthM)r.preserveFinalPose=true;
   else snapPosition(r,{join:false,step:.15});
   if(!fenceJoin(source,r,fenceConfig(source),fenceConfig(r))){message('此方向无法贴格续接，请先将围栏旋转至与场景格线平行。',true);return}
   applyPose(r,g);attach(r,g);
   const status=assessPlacement(r,g);
   if(!status.valid){reason=status.reason;continue}
   checkpoint();records.push(r);g.userData.recordId=r.id;objects.set(r.id,g);scene.add(g);
   visibility();select(r.id);fenceControlSelection=r.id;fenceSign=sign;save();
   if(sourceConfig.segments)message('已续接「'+data.models[String(r.appearanceArtId)].name+'」。');
   else if(r.fenceSpanM)message('已按余量续接护栏，柱距 '+Number((r.fenceSpanM*r.scale*100).toFixed(1))+' 厘米。');
   else message(fenceConfig(source).extensionMode==='translate'?(turn===0?'已沿长边续接一件模块。':'已从端头转90°续接一件模块，形成直角。'):'已'+(turn===0?'直行':turn===1?'左转':'右转')+'续接一段围栏，共用连接立柱。');
   return;
  }
  $('#placementError').textContent='此方向无法扩展：'+reason;$('#placementError').hidden=false;message($('#placementError').textContent,true);
 }catch(error){message('围栏续接失败：'+error.message,true)}finally{fenceBusy=false;positionFenceButtons()}
}
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
const viewportResize=createViewportResize({read:()=>[stage.clientWidth,stage.clientHeight,renderer.getPixelRatio()],apply:(w,h)=>{renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();ambientOcclusion.resize(w,h);lastOverlayUpdate=-Infinity}});
function resizeViewport(){viewportResize.resize()}
new ResizeObserver(()=>viewportResize.queue()).observe(stage);
installPerformanceSettings({renderer,lighting,ao:ambientOcclusion,resize:resizeViewport});
const frameStats=createFrameStats(stage);
const wallOpenings=createWallOpenings({houseMeshes,objects,getRecords:()=>records});
document.addEventListener('visibilitychange',()=>{frameStats.reset();if(!document.hidden){sceneWork.invalidate();lastOverlayUpdate=-Infinity}});
const assetLightBudget=createAssetLightBudget(scene,camera);
let lastAnimatedShadow=-Infinity;
let shellFirstFrame=false,fullFirstFrame=false,hideDuringRestore=false;
let finishPresenting=null,announcePresenting=false;
let recoveryDrawAt=-Infinity,recoveryShadowAt=-Infinity,recoveryShadowCount=-1;
function animate(now=0){
 requestAnimationFrame(animate);if(document.hidden||furnitureEditor.open)return;
 if(!houseMeshes.length&&!roomReady)return;
 const started=performance.now(),cameraChanged=orbit.update();
 if(stage.dataset.status==='loading-furniture'){
  if(!cameraChanged&&now-recoveryDrawAt<160)return;
  recoveryDrawAt=now;
  lighting.setInteractive(true);
  const visibleModels=hideDuringRestore?0:objects.size;
  if(recoveryShadowCount!==visibleModels&&now-recoveryShadowAt>=350){
   renderer.shadowMap.needsUpdate=true;recoveryShadowCount=visibleModels;recoveryShadowAt=now;
  }
  // Keep the walkaround responsive without competing with model and image
  // decoding for every idle frame. Settle lighting after the whole layout loads.
  ambientOcclusion.render({interactive:true});
  stage.dataset.renderMode=cameraChanged?'interaction':'rest';
  if(!shellFirstFrame){performance.mark('showroom-shell-first-frame');shellFirstFrame=true}
  return;
 }
 if(stage.dataset.status==='presenting'&&announcePresenting){
  announcePresenting=false;
  return;
 }
 const firstCompleteFrame=!fullFirstFrame&&['presenting','ready'].includes(stage.dataset.status);
 if(firstCompleteFrame)performance.mark('showroom-full-frame-start');
 blackboxRuntime.update(now);
 let hasAnimatedAssets=false;
 for(const g of objects.values())if(g.visible)for(const animation of g.assetAnimations||[])hasAnimatedAssets=advanceAssetAnimation(animation,now)||hasAnimatedAssets;
 if(placementPreview.model?.visible)for(const animation of placementPreview.model.assetAnimations||[])hasAnimatedAssets=advanceAssetAnimation(animation,now)||hasAnimatedAssets;
 for(const g of objects.values())if(g.visible)for(const item of g.assetInteractions||[])hasAnimatedAssets=item.controller.update(now)||hasAnimatedAssets;
 if(hasAnimatedAssets&&now-lastAnimatedShadow>=120){renderer.shadowMap.needsUpdate=true;lastAnimatedShadow=now}
 const changed=sceneWork.take(objects.size);
 assetLightBudget.update(now,changed);
 if(changed){
  surfaces.sync();
  wallOpenings.update();
  const fenceInstances=[...records.filter(r=>entry(r.skuId)?.fence).map(record=>({record,object:objects.get(record.id),config:fenceConfig(record)})),...(pendingGrid&&placementPreview.model?[{record:pendingGrid,object:placementPreview.model,config:fenceConfig(pendingGrid)}]:[])];
  syncFencePosts(fenceInstances);
  for(const fence of fenceInstances)syncLandingGrip(fence,records,stairVisual);
 }
 const budget=interactionBudget.sample(now,{cameraChanged,sceneChanged:changed,dragging:!!drag||!!quickReview?.view.dragging||!!placementTools?.dragging});
 if(budget.updateShadow)renderer.shadowMap.needsUpdate=true;
 if(changed||cameraChanged||now-lastOverlayUpdate>250){positionActions();if(quickReview?.active)quickReview.view.updateLabel();lastOverlayUpdate=now}
 lighting.setInteractive(budget.interactive);lighting.enforce();lightHelpers.update(now);
 const updated=performance.now();
 if(firstCompleteFrame)performance.mark('showroom-full-render-start');
 ambientOcclusion.render({interactive:budget.interactive});
 if(firstCompleteFrame){
  performance.mark('showroom-full-first-frame');fullFirstFrame=true;
  finishPresenting?.();
 }
 const renderMode=budget.interactive?'interaction':'rest',callSlot=budget.interactive?'interactionDrawCalls':'restDrawCalls',drawCalls=String(renderer.info.render.calls);
 if(stage.dataset.renderMode!==renderMode)stage.dataset.renderMode=renderMode;
 if(stage.dataset[callSlot]!==drawCalls)stage.dataset[callSlot]=drawCalls;
 frameStats.record(now,started,updated,performance.now(),renderer.info.render.calls);settingsPanel.update(now);reviewDisplay.update(now);
}
function message(text,error=false){$('#message').textContent=text;$('#message').classList.toggle('error',error);$('#settingsButton').classList.toggle('has-error',error);$('#settingsButton').title=error?text:'场景设置'}
function placementKind(e){if(Number(e?.art?.buildid)===3)return 'rug';if(Number(e?.art?.buildid)===PAINTING)return 'painting';if(Number(e?.art?.buildid)===10)return 'door';return [5,7,21].includes(Number(e?.art?.buildid))?'roof':e?.placement}
function entry(id){if(entrySource!==entries){entrySource=entries;entryCache=new Map(entries.map(e=>[e.id,e]))}return entryCache.get(id)}
function key(){return `senbox-showroom-v1:realistic:${theme}:${house.id}`}
function checkpoint(){undo.push(clone(records));if(undo.length>30)undo.shift();$('#undo').disabled=false}
let roomAutosave=null,roomReady=false;
const roomReadyButtons=['#chooseHouse','#syncHouse','#save','#export','#exportPhoto'];
function setRoomReady(ready){
 roomReady=ready;
 $('.library').inert=!ready;
 for(const selector of roomReadyButtons)$(selector).disabled=!ready;
 stage.setAttribute('aria-busy',String(!ready));
}
function presentRecoveredRoom(){
 if(document.hidden)return Promise.resolve();
 stage.dataset.status='presenting';
 announcePresenting=true;
 $('#saveStatus').textContent='正在完成样板间画面…';
 return new Promise(resolve=>{
  function onVisibility(){if(document.hidden)finishPresenting?.()}
  finishPresenting=()=>{
   finishPresenting=null;
   document.removeEventListener('visibilitychange',onVisibility);
   resolve();
  };
  document.addEventListener('visibilitychange',onVisibility);
 });
}
function roomOverlays(){return [helper,placementGrid.group,roofSurfaces.group,cornerPicker.group,lightHelpers.group,placementPreview.model,placementTools?.helper]}
function currentPreview(){return captureRoomPreview({renderer,ambientOcclusion,overlays:roomOverlays()})}
function roomSnapshot(){return clone({schema:'senbox-showroom/v1',theme,houseId:house.id,heightPolicy:SHOWROOM_HEIGHT_POLICY,items:moveDraft.committed(records),finishes,appearanceId})}
function save(force=false){
 if(reviewLanding||editorPreview||!house||!roomReady||sceneContext?.view)return;
 syncCornerMountPositions();surfaces.follow(applyPose);
 const layout=roomSnapshot();
 try{
  if(sceneContext)sceneContext.remember(layout);
  else {
   const store=writeLocalLayout(key(),{...layout,savedAt:new Date().toISOString(),sharedVersion:roomAutosave?.version()});
   if(!roomAutosave)$('#saveStatus').textContent=store==='tab'?'布局暂存于当前标签页':'已保存到本机';
  }
 }catch(error){if(!roomAutosave){$('#saveStatus').textContent='布局保存失败 · '+error.message;message('保存布局失败：'+error.message,true);return false}}
 if(roomAutosave&&!moveDraft.invalid){if(force===true)roomAutosave.baseline(null);roomAutosave.stage(layout,force===true)}
 return true;
}
function openAssetEditor(href){
 if(furnitureEditor.open)return;
 const url=new URL(href,location.href);
 url.searchParams.set('inShowroom','1');
 editingArt=Number(url.searchParams.get('art'));
 const requestedId=url.searchParams.get('selected'),skuId=Number(url.searchParams.get('sku'));
 let instanceId=requestedId;
 if(!requestedId){
  const candidates=records.filter(r=>r.skuId===skuId&&objects.get(r.id)?.children.some(p=>p.userData.artid===editingArt));
  instanceId=candidates.find(r=>r.id===selected)?.id;
  if(!instanceId&&candidates.length===1)instanceId=candidates[0].id;
  if(!instanceId&&candidates.length>1)url.searchParams.set('instanceChoice','multiple');
 }
 const part=objects.get(instanceId)?.children.find(child=>child.userData.artid===editingArt);
 if(part){
  const scale=part.getWorldScale(new THREE.Vector3()).toArray().map(Math.abs);
  url.searchParams.set('selected',instanceId);
  url.searchParams.set('instanceScale',scale.join(','));
 }
 const iframe=furnitureEditor.querySelector('iframe');
 if($('#itemDetail').open)$('#itemDetail').close();
 iframe.src=url.href;furnitureEditor.showModal();iframe.focus();
}
function allEntries(){return [...new Set(data.tables['SKU表'].rows.map(s=>s.themeid))].flatMap(id=>makeEntries(data,id,'sku',{includeUnreviewed:true,includeDeleted:true,includeActions:true}))}
async function refreshEditedArt(artId,{preserveRoom=false}={}){
 const response=await fetch('/api/data',{cache:'no-store'});
 if(!response.ok)throw Error('读取已保存的家具失败');
 const latest=await response.json(),model=latest.models[artId];
 if(!model)throw Error('家具资源不存在');
 if(model.glb!==data.models[artId]?.glb||model.sha256!==data.models[artId]?.sha256||model.webGlb?.url!==data.models[artId]?.webGlb?.url)models.delete(artId);
 const previousModel=data.models[artId];
 data.models[artId]=model;
 for(const name of ['SKU表','美术资源表'])data.tables[name]=latest.tables[name];
 data.assetEditsRevision=latest.assetEditsRevision;
 entries=allEntries();catalog?.setData(data,entries);
 if(preserveRoom){reviewDisplay.refresh();sceneWork.invalidate();return}
 const migrated=migrateRetiredCombos(records,data.tables['SKU表'].rows);
 if(migrated!==records){await restore(migrated);surfaces.invalidate();sceneWork.invalidate();return}
 let adjustedPainting=false;
 const changes=[...objects].filter(([,group])=>group.children.some(p=>p.userData.artid===artId));
 await Promise.all(changes.map(async ([id,original])=>{
  const record=records.find(r=>r.id===id);if(!record)return;
  const group=await makeObject(record.skuId,record);
  if(objects.get(id)!==original)return;
  group.userData.recordId=id;
  if(Number(model.buildid)===PAINTING&&record.paintingMode){
   if(record.paintingMode==='lean'){
    // Reconstruct the contact plane from the live pose, including a moved host.
    const n=new THREE.Vector3(Math.sin(record.yaw),0,Math.cos(record.yaw));
    const depth=Math.min(...paintingCorners(previousModel,record).map(v=>v.dot(n)));
    record.support.paintingBack={normal:n.toArray(),point:n.clone().multiplyScalar(depth-.0005).toArray()};
    record.roll=leanRadians(model.assetEdit?.paintingLean);
   }
   seatPainting(record,model,planeFor(record.support));adjustedPainting=true;
  }
  applyPose(record,group);
  scene.remove(original);scene.add(group);objects.set(id,group);
 }));
 surfaces.invalidate();visibility();renderObjects();sceneWork.invalidate();
 if(adjustedPainting&&!moveDraft.active)save();
}
furnitureEditor.addEventListener('cancel',event=>{
 event.preventDefault();furnitureEditor.querySelector('iframe').contentWindow.postMessage({type:'senbox-editor-request-close'},location.origin);
});
window.addEventListener('message',event=>{
 const iframe=furnitureEditor.querySelector('iframe');
 if(furnitureEditor.open && event.origin===location.origin && event.source===iframe.contentWindow && event.data?.type==='senbox-quick-draft-request'){
  iframe.contentWindow.postMessage({type:'senbox-quick-draft',edit:quickReview?.advancedDraft(editingArt)},location.origin);return;
 }
 if(furnitureEditor.open && event.origin===location.origin && event.source===iframe.contentWindow && event.data?.type==='senbox-quick-draft-apply'){
  quickReview?.applyAdvanced(editingArt,event.data.edit,event.data.rectangleGrid);
  furnitureEditor.close();iframe.removeAttribute('src');editingArt=null;return;
 }
 if(!furnitureEditor.open||event.origin!==location.origin||event.source!==iframe.contentWindow||event.data?.type!=='senbox-close-asset-editor')return;
 const artId=editingArt;editingArt=null;furnitureEditor.close();iframe.removeAttribute('src');sceneWork.invalidate();
 if(event.data.saved)refreshingFurniture=refreshEditedArt(artId).catch(error=>message('家具已保存，场景更新失败：'+error.message,true));
});
async function saveBeforeEditor(){
 await refreshingFurniture;
 if(!roomReady){$('#saveStatus').textContent='户型正在加载，请稍后进入家具编辑';return false}
 if(moveDraft.invalid)discardMoveDraft();
 if(save()===false)return false;
 if(roomAutosave&&!await roomAutosave.beforeEditor())return false;
 try{sessionStorage.setItem('senbox-editor-return-view',JSON.stringify({theme,house:house.id,sample:sceneContext?.rowId||0,npc:sceneContext?.table==='NPC样板间表',set:!!sceneContext?.isSet,position:camera.position.toArray(),target:orbit.target.toArray(),level:activeLevel}))}catch{}
 return true;
}
function restoreEditorView(){
 if(previewParams.get('fromEditor')!=='1')return false;
 try{
  const v=JSON.parse(sessionStorage.getItem('senbox-editor-return-view'));
  if(v?.theme===theme&&v.house===house.id&&v.sample===(sceneContext?.rowId||0)&&!!v.npc===(sceneContext?.table==='NPC样板间表')&&v.set===!!sceneContext?.isSet){
   if([...$('#level').options].some(o=>o.value===v.level)){activeLevel=v.level;$('#level').value=v.level;visibility()}
   camera.position.fromArray(v.position);orbit.target.fromArray(v.target);orbit.update();sceneWork.invalidate();
  }
 }catch{}
 return true;
}

function boxes(b){const v=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])v.push(new THREE.Vector3(x,y,z));return v}
function applyPose(r,g){sceneWork.invalidate();if(g.userData.trimStyle){updateEdgeTrim(g,house,r);return}g.position.fromArray(r.position);g.scale.set(r.scale,r.scale,r.scale*(Number(placementType(r))===17?(r.cornerFrontSign??1):1));g.rotation.set(r.roll||0,r.yaw,r.tilt||0,'YXZ');g.updateMatrixWorld(true)}
function planeFor(support){if(support.kind==='roof')return roofSurfaces.plane(support);if(support.kind==='assembly'){const parent=objects.get(support.parentId);if(!parent)throw Error('承载家具不存在');return {l:supportLayer(house,support.layerId),n:new THREE.Vector3(0,1,0),origin:parent.localToWorld(new THREE.Vector3(...support.localPosition))}}if(support.kind==='surface')return surfaces.plane(support);const l=supportLayer(house,support.layerId);if(!l)throw Error('原摆放面已不存在，请重新选择位置');if(support.kind==='floor')return {l,n:new THREE.Vector3(0,1,0),origin:new THREE.Vector3(0,l.elevation/1000,0)};const side=platformWall(house,support);if(side)return platformWallPlane(l,side);const w=l.walls?.find(w=>w.id===support.wallId);if(!w)throw Error('原墙面已不存在');const f=FACING[w.facing];return {l,w,n:new THREE.Vector3(...f.normal),t:new THREE.Vector3(...f.tangent),origin:new THREE.Vector3(w.originGrid[0]*.3,l.elevation/1000,w.originGrid[1]*.3)}}
function interactionPlane(record){
 try{return planeFor(record.support)}catch(error){
  if(record.support.kind!=='roof')throw error;
  return {n:new THREE.Vector3(0,1,0),origin:new THREE.Vector3(...record.position)};
 }
}
function activeTrimProfile(){
 const trim=records.find(r=>Number(placementType(r))===18);
 return trim?objects.get(trim.id)?.userData.trimStyle||null:null;
}
function syncCornerMountPositions(){
 if(!house)return;
 const profile=activeTrimProfile();
 for(const record of records){
  if(Number(placementType(record))!==17)continue;
  const mount=resolveCornerMount(house,record.support,profile),object=objects.get(record.id);
  if(!mount||!object)continue;
  if(mount.point.some((value,i)=>Math.abs(value-record.position[i])>1e-7)){
   record.position=[...mount.point];applyPose(record,object);
  }
 }
}
function paintingModel(r){return data.models[String(placementEntry(r.skuId,r).root)]}
function attach(r,g){
 if(Number(placementType(r))===3&&r.support.kind==='wall'){
  const plane=planeFor(r.support),box=new THREE.Box3().setFromObject(g);
  const depth=Math.min(...boxes(box).map(p=>p.sub(plane.origin).dot(plane.n)));
  g.position.addScaledVector(plane.n,-depth);r.position=g.position.toArray();g.updateMatrixWorld(true);return;
 }
 if(Number(placementType(r))===PAINTING&&r.paintingMode){
  seatPainting(r,paintingModel(r),planeFor(r.support));applyPose(r,g);surfaces.remember(r);return;
 }
 if(Number(placementType(r))===10&&['floor','surface','wall'].includes(r.support.kind)){
  const plane=planeFor(r.support);
  if(plane.w)r.yaw=FACING[plane.w.facing].yaw;
  r.tilt=0;r.roll=0;applyPose(r,g);
  alignDoor(g,placementEntry(r.skuId,r).root,plane,(house.doc.wallThickness||300)/1000);
  r.position=g.position.toArray();surfaces.remember(r);return;
 }
 if(Number(placementType(r))===18){snapPosition(r);updateEdgeTrim(g,house,r);return}if(Number(placementType(r))===17){const mount=resolveCornerMount(house,r.support,activeTrimProfile());if(mount){r.position=mount.point;g.position.fromArray(r.position);faceCornerTowardCamera(r,g,camera.position)}return}if(r.support.kind==='roof'){
  let plane;try{plane=roofSurfaces.plane(r.support)}catch{return}
  if(plane.definition.underside||Number(placementType(r))===21){
   const useAnchor=Number(placementType(r))===21&&g.userData.authoredOrigin;
   const top=useAnchor?g.position.y:new THREE.Box3().setFromObject(g).max.y;
   g.position.y+=plane.origin.y-top;g.updateMatrixWorld(true);r.position=g.position.toArray();return;
  }
 }if(r.support.boundingBoxTop&&objects.get(r.support.parentId))alignBoundingBoxTop(g,objects.get(r.support.parentId));else alignToSupport(g,planeFor(r.support));r.position=g.position.toArray();surfaces.remember(r)}
function fits(r,g){if(!acceptsSupport(placementType(r),r.support))return false;try{
 if(Number(placementType(r))===18)return !!trimMount(house,r.support);
 if(r.support.kind==='roof')return roofSurfaces.fits(r.support,gridBounds(entry(r.skuId),r));
 if(r.support.kind==='assembly')return !!objects.get(r.support.parentId);
 if(Number(placementType(r))===17){const mount=resolveCornerMount(house,r.support,activeTrimProfile());return !!mount&&new THREE.Vector3(...mount.point).distanceTo(new THREE.Vector3(...r.position))<.001}
 const points=gridBounds(entry(r.skuId),r);
 const groups=memberFootprints(r,g);
 const pieces=groups?groups.flat():[points];
 if(r.support.kind==='surface')return pieces.every(piece=>surfaces.fits(r.support,g,piece));
 const p=planeFor(r.support);
 if(r.support.kind==='floor'){
  const cells=p.l.kind==='outdoor'?house.placement.outdoorSurfaces.find(s=>s.layerId===p.l.id)?.cells||p.l.cells:p.l.cells;
  return pieces.every(piece=>occupancyCovered(cells,piece.map(v=>[v.x,v.z])));
 }
 return pieces.every(piece=>{
  const projected=piece.map(v=>{const local=v.clone().sub(p.origin);return [local.dot(p.t),local.y]});
  if(p.side)return platformFootprintFits(p.side,projected);
  return occupancyCovered(p.w.cells,projected,.3,.15,p.w.spanGrid?.map(v=>v*.3));
 });
 }catch{return false}}

function fencePartSource(source,model,record,config){
 const copy=source.clone(true);
 if(!config?.canFitEnd||model.id!==config.panelArtId||!record.fenceSpanM)return copy;
 const axis=config.axis==='z'?2:0;
 const panelWidth=model.bounds_m[1][axis]-model.bounds_m[0][axis];
 const span=config.endpoints[1][axis]-config.endpoints[0][axis];
 return fitFencePanel(copy,(panelWidth+span-config.standardSpan)/panelWidth,axis===2?'z':'x');
}
async function sourceForArt(artId){
 if(!models.has(artId)){
  const model=data.models[String(artId)];if(!model?.glb)throw Error('缺少模型 #'+artId);
  models.set(artId,loadFurnitureModel(loader,model).then(glb=>{
   glb.scene.animations=glb.animations;setFurnitureShadows(glb.scene);return glb.scene;
  }).catch(error=>{models.delete(artId);throw error}));
 }
 return models.get(artId);
}
async function makeObject(skuId,record={}){
 const definition=entry(skuId);
 if(!definition)throw Error('未找到 SKU');
 const object=new THREE.Group();
 if(definition.fence&&!record.partArtId)object.userData.fence=gridFenceConfig(definition,record);
 object.userData.authoredOrigin=!!data.models[String(record.partArtId??definition.root)]?.assetEdit;
 const parts=[...partsForRecord(definition,record).entries()]
  .filter(([index])=>!record.excludedParts?.includes(index));
 const sources=await Promise.all(parts.map(([,part])=>sourceForArt(part.artid)));
 for(const [i,[partIndex,transform]] of parts.entries()){
  const artId=transform.artid;
  const model=data.models[String(artId)];
  const part=new THREE.Group();
  const [x,y,z]=transform.position||[0,0,0];
  const [sx,sy,sz]=transform.scale||[1,1,1];
  part.position.set(x,z,y);
  part.scale.set(sx,sz,sy);
  part.rotation.y=-(transform.rotation?.[1]||0)*Math.PI/180;
  if(transform.matrix)new THREE.Matrix4().fromArray(transform.matrix).decompose(part.position,part.quaternion,part.scale);
  const grid=object.userData.fence?.segments?null:floorGridForArt(data,artId);
  Object.assign(part.userData,{artid:artId,gridModel:model,floorGrid:grid,floorRects:grid?.rects,
   fixedBaseGrid:!!model?.occupancyBounds_m&&grid?.fixedRectangle,partIndex});
  const interactionKey=partIndex+':'+artId;
  const visual=editedVisual(fencePartSource(sources[i],model,record,object.userData.fence),model,record.interactions?.[interactionKey]);
  if(visual.assetInteractions)(object.assetInteractions??=[]).push({key:interactionKey,controller:visual.assetInteractions});
  part.userData.surfaceTransform=visual;
  if(visual.assetAnimation)(object.assetAnimations??=[]).push(visual.assetAnimation);
  const opening=model?.wallOpeningDefinition;
  if(opening)(object.userData.wallOpenings??=[]).push({
   visual,frame:openingFrame(visual,model,opening),spec:opening,
   throughHost:[9,10].includes(Number(model.buildid)),
   enabled:()=>data.models[String(artId)]?.wallOperation==='subtract',
  });
  part.add(visual);object.add(part);
 }
 return Number(definition.art.buildid)===18?createEdgeTrim(object):object;
}
function exteriorRecord(r){return isExteriorRecord(r,records,id=>supportLayer(house,id),placementType)}
function syncExteriorButton(){const b=$('#toggleExterior');b.textContent=hideExterior?'显示外景':'隐藏外景';b.setAttribute('aria-pressed',String(hideExterior));stage.dataset.exterior=hideExterior?'hidden':'visible'}
function setExteriorHidden(value){hideExterior=value;try{localStorage.setItem('senbox-hide-exterior',value?'1':'0')}catch{}syncExteriorButton();if(house){cancel();select(null);visibility();fullView()}}
function recordVisible(record){
 if(hideDuringRestore)return false;
 const layer=supportLayer(house,record.support.layerId);
 const roomLevel=record.support.kind==='roof'&&record.support.roofId?.startsWith('slab-bottom:')
  ?roofSurfaces.definitions().find(d=>d.id===record.support.roofId)?.roomLevel:null;
 return reviewDisplay.visible(record)&&(!hideExterior||!exteriorRecord(record))&&
  (activeLevel==='all'||(roomLevel||layer?.level)===activeLevel)&&
  !appearances.replacesArt(record.partArtId??entry(record.skuId)?.root);
}
async function prepareRecoveredTextures(){
 if(document.hidden)return;
 const textures=new Set();
 for(const group of objects.values())group.traverse(node=>{
  if(!node.isMesh)return;
  for(const material of [].concat(node.material??[])){
   for(const value of Object.values(material))if(value?.isTexture&&value.source?.data)textures.add(value);
  }
 });
 // Texture upload is separate from GLB decode. Yield between uploads so the
 // shell still responds to orbiting, then reveal the models with warm textures.
 let nextYield=performance.now()+6;
 for(const texture of textures){
  if(document.hidden||renderer.getContext().isContextLost())return;
  renderer.initTexture(texture);
  if(performance.now()>=nextYield){
   await new Promise(resolve=>setTimeout(resolve,0));
   nextYield=performance.now()+6;
  }
 }
}
function visibility(){
 syncCornerMountPositions();
 const replaceExterior=blackboxRuntime.coversExterior();
 $('#blackboxDesign').hidden=!blackboxRuntime.active;$('#blackboxPhonePreview').hidden=!blackboxRuntime.active;$('#blackboxShellEdit').hidden=!blackboxRuntime.editableShells;
 blackboxRuntime.visibility(activeLevel,!hideExterior);
 syncExteriorButton();houseGround.visibility(activeLevel,!hideExterior&&!replaceExterior);appearances.visibility(activeLevel,[],!hideExterior&&!replaceExterior);surfaces.follow(applyPose);
 for(const m of houseMeshes){const l=supportLayer(house,m.userData.layerId);maskAppearanceFloor(m,!hideExterior&&(replaceExterior&&l?.kind==='outdoor'||houseGround.coversLayer(m.userData.layerId)||appearances.coversLayer(m.userData.layerId)));m.visible=(!hideExterior||l?.kind!=='outdoor'&&l?.id!=='outdoor')&&(activeLevel==='all'||m.userData.level===activeLevel)&&(!m.userData.wall||$('#showWalls').checked)}
 for(const r of records){const g=objects.get(r.id);if(g)g.visible=recordVisible(r)}
 if(hideExterior)roofSurfaces.setVisible(false);refreshSelection();
}
$('#toggleExterior').onclick=()=>setExteriorHidden(!hideExterior);syncExteriorButton();
function realignSavedOccupancy(){
 const alignedFences=alignFenceRuns(records,fenceConfig,r=>entry(r.skuId)?.fence,r=>{try{snapPosition(r,{join:false,step:.15})}catch{}});
 const done=new Set();
 function visit(r){if(done.has(r.id))return;done.add(r.id);const parent=records.find(p=>p.id===r.support.parentId);if(parent)visit(parent);
  const g=objects.get(r.id);if(!g)return;
  try{if(r.preserveFinalPose){applyPose(r,g);return}surfaces.sync();if(!alignedFences.has(r.id))snapPosition(r,{join:false,step:.15});applyPose(r,g);attach(r,g)}catch{}
 }
 for(const r of records)visit(r);surfaces.follow(applyPose);
}
function buildHouse({realign=true}={}){
 const effective=resolveHouseFinishes(house.doc.layers,house.defaultMaterials||{},finishes);
 for(const c of [...shell.children]){maskAppearanceFloor(c,false);shell.remove(c);c.masonry?.child?.geometry.dispose();c.geometry?.dispose();if(c.userData.openingCut)c.userData.openingOriginal?.geometry.dispose();if(c.isLineSegments)c.material?.dispose();}houseMeshes.length=0;
 const layers=house.doc.layers,paintedWalls=layers.flatMap(l=>(l.walls||[]).map(w=>({level:l.level,art:effective[finishKey('wall',l.id,w.id)]}))).filter(w=>w.art!=null);
 const floorWall=new Map(),finishedSlabs=new Set();
 for(const l of layers.filter(l=>l.cells?.length&&l.kind!=='outdoor')){
  const local=paintedWalls.filter(w=>w.level===l.level);
  const palette=new Set((local.length?local:paintedWalls).map(w=>w.art));
  if(palette.size===1)floorWall.set(l.id,[...palette][0]);
  if(roomMaterials.floorSlots(effective,l.id,floorWall.get(l.id)).section)finishedSlabs.add(l.id);
 }
 for(const l of layers){const geometry=house.geometry.find(g=>g.id===l.id),wall=!!l.walls,thickness=l.slabThickness||300;
 // Exposed slab edges belong to the floor mesh, including bare slabs.
 const specs=wall?geometry.boxes.filter(s=>(s.structuralRole??s.role)!=='slab_wrap'):floorBoxes(l,thickness,finishedSlabs.has(l.id));
 if(!specs.length)continue;
 const batches=wall?[...wallBatches(specs,l.walls)]:[{boxes:specs}];
 const masonry=wall&&roomMaterials.masonryTrim(effective[finishKey('wallExterior',l.id)]);
 const corners=new Map();
 if(masonry)for(const part of batches){
  if(part.boxes[0].wallId||part.boxes[0].role)continue;
  for(const face of [part.first,part.second].filter(Boolean))corners.set(face.id,[...(corners.get(face.id)||[]),...part.boxes]);
 }
 for(const {boxes:batch,first,second} of batches){
 const wallId=batch[0]?.wallId,facing=first?.facing,baseY=wall?Math.min(...specs.map(s=>(s.center[1]-s.size[1]/2)/1000)):(l.elevation-thickness)/1000;
 const options={wall,layerId:l.id,wallId:first?.id??wallId,facing,color:geometry.color,finishes:effective,baseY,floorY:l.elevation/1000,interiorArtId:floorWall.get(l.id)};
 const material=roomMaterials.forBox(options),finishWallBySlot={},sideSlots={};
 if(first){
  const slot=wallFaceSlot[facing];
  finishWallBySlot[slot]=first.id;
  if(material[6]){sideSlots[slot]=6;finishWallBySlot[6]=first.id}
 }
 if(second){
  const slot=wallFaceSlot[second.facing];
  const other=roomMaterials.forBox({...options,facing:second.facing,wallId:second.id});
  material[slot]=other[slot];
  if(other[6]){
   const side=material.length;
   material.push(other[6]);sideSlots[slot]=side;finishWallBySlot[side]=second.id;
  }
  finishWallBySlot[slot]=second.id;
 }
 const boxGeometry=wall?wallCellGeometry(batch[0].size,facing,second?.facing,sideSlots):roomMaterials.geometryForFloor(l.id,effective,thickness,floorWall.get(l.id));
 const mesh=new THREE.InstancedMesh(boxGeometry,material,batch.length),dummy=new THREE.Object3D();
 batch.forEach((s,i)=>{dummy.position.set(...s.center.map(v=>v/1000));dummy.scale.set(...s.size.map(v=>v/1000));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;mesh.castShadow=true;mesh.userData={layerId:l.id,level:l.level,wall,wallId,facing,finishWallBySlot,sideSlots,specs:batch};shell.add(mesh);houseMeshes.push(mesh);
 if(masonry&&first&&wallId===first.id){
  const terrain=layers.find(layer=>layer.kind==='outdoor')??layers.find(layer=>layer.kind==='indoor');
  mesh.masonry={material:masonry,specs:batch.concat(corners.get(first.id)||[]),ground:terrain?terrain.elevation/1000:null};
 }
 if(!wall)mesh.userData.slabRange=[baseY,l.elevation/1000];
 }

 }
 roofSurfaces.rebuild(house);
 const roofDefs=roofSurfaces.definitions();
 $('#roofChoice').replaceChildren(...roofDefs.map((d,i)=>new Option(d.label||(i?'大屋顶 '+(i+1):'大屋顶'),d.id)));
 if(realign)realignSavedOccupancy();wallOpenings.update(true);lighting.fit(new THREE.Box3().setFromObject(shell).union(appearances.bounds()));lighting.setShell(shell);visibility();
}
function frame(box,top=false){if(box.isEmpty())return;const center=box.getCenter(new THREE.Vector3()),dir=(top?new THREE.Vector3(0,1,.001):new THREE.Vector3(1,.85,1.1)).normalize(),right=new THREE.Vector3().crossVectors(camera.up,dir).normalize(),up=new THREE.Vector3().crossVectors(dir,right),tv=Math.tan(camera.fov*Math.PI/360),th=tv*camera.aspect;let distance=1;for(const p of boxes(box)){p.sub(center);distance=Math.max(distance,Math.abs(p.dot(right))/th+p.dot(dir),Math.abs(p.dot(up))/tv+p.dot(dir))}camera.position.copy(center).addScaledVector(dir,distance*1.1);orbit.target.copy(center);orbit.update()}
function fullView(top=false){const b=new THREE.Box3();for(const m of houseMeshes)if(m.visible&&!m.userData.appearanceCovered)b.union(new THREE.Box3().setFromObject(m));b.union(appearances.bounds()).union(houseGround.bounds()).union(blackboxRuntime.bounds());frame(b,top);}
function renderLibrary(){catalog?.render();$('#serenityBaseInfo').hidden=true}
function renderObjects(){reviewDisplay.refresh();$('#sceneCount').textContent=`${house.name} · ${records.length} 个家具`;stage.dataset.objects=String(objects.size)}
function finishGesture(before){if(before&&JSON.stringify(before)!==JSON.stringify(records)){undo.push(before);if(undo.length>30)undo.shift();$('#undo').disabled=false;save()}}
function setEditMode(mode){editMode=mode;orbit.enabled=true;$('#move').setAttribute('aria-pressed',String(mode==='move'));renderer.domElement.style.cursor=mode==='move'?'grab':''}
function select(id,toggle=false){
 if(id&&(observing()||sceneContext?.view||blackboxRuntime.phoneActive))return;
 if(toggle&&!id)return;
 discardMoveDraft();setEditMode(null);clearGroupCopy();
 if(!toggle)selectionIds.clear();
 const picked=records.find(r=>r.id===id);
 const runOf=r=>connectedFenceIds(r,records,fenceConfig);
 const ids=picked?runOf(picked):[];
 const remove=toggle&&ids.length&&ids.every(member=>selectionIds.has(member));
 for(const member of ids){
  if(remove)selectionIds.delete(member);else selectionIds.add(member);
 }
 // Keep the segment under the pointer as the active endpoint for +1.
 if(picked&&!remove){selectionIds.delete(id);selectionIds.add(id)}
 selected=[...selectionIds].at(-1)??null;
 placementTools?.reset();
 const remaining=records.find(r=>r.id===selected);
 const activeRun=selected===id?ids:remaining?runOf(remaining):[];
 wholeFenceSelected=activeRun.length>1&&activeRun.length===selectionIds.size&&activeRun.every(member=>selectionIds.has(member));
 renderObjects();refreshSelection();
}
function clearGroupCopy(){
 if(!copyRequest)return;
 copyRequest=null;$('#cancel').hidden=true;renderer.domElement.style.cursor='';
}
function updateMultiHighlights(){
 for(const [id,line] of selectionOutlines){
  if(selectionIds.has(id)&&id!==selected&&objects.get(id)?.visible)continue;
  scene.remove(line);line.geometry.dispose();line.material.dispose();selectionOutlines.delete(id);
 }
 for(const id of selectionIds){
  if(id===selected||!objects.get(id)?.visible)continue;
  const r=records.find(row=>row.id===id);if(!r)continue;
  let line=selectionOutlines.get(id);
  if(!line){line=createPlacementOutline();selectionOutlines.set(id,line);scene.add(line)}
  line.material.color.copy(helper.material.color);setSelectionFootprint(line,r,objects.get(r.id));
 }
 const count=$('#multiCount');count.hidden=selectionIds.size<2;count.textContent=wholeFenceSelected?'已选整组栏杆 · '+selectionIds.size+' 段':selectionIds.size+' 件已选';
}
function setSelectionFootprint(outline,r,g){
 const horizontal=['floor','surface'].includes(r.support.kind);
 const pieces=horizontal?memberFootprints(r,g)?.flat():null;
 outline.setPoints(gridBounds(entry(r.skuId),r),interactionPlane(r),pieces);
}
function refreshSelection(){
 const subject=pending?{...pendingRecord(),skuId:pending.skuId}:records.find(r=>r.id===selected);
 const multiple=selectionIds.size>1;
 const roofTarget=!multiple&&!!subject&&placementKindFor(placementType(subject))==='roof'&&!observing()&&!sceneContext?.view;
 $('#roofOptions').hidden=!roofTarget;
 if(roofTarget){
  if(!pending)roofSurfaces.choose(subject.support?.roofId);
  $('#roofChoice').value=roofSurfaces.active?.id||'';
 }
 $('#paintingOptions').hidden=multiple||!subject||Number(placementType(subject))!==PAINTING||observing();
 appearancePicker?.refresh();sceneWork.invalidate();surfaces.follow(applyPose);showMoveValidity();refreshPlacementGrid();const {r,g}=placementSubject();helper.visible=!!g?.visible&&!!r&&(!pending||!placementStatus.valid);$('#furnitureActions').hidden=!!pending||!r||!helper.visible;
 updateMultiHighlights();positionFenceButtons();
 $('#editAsset').hidden=multiple;
 $('#explodeModule').hidden=multiple||!r||!!r.partArtId||!entry(r.skuId)?.module?.members?.length;
 const lockedPainting=Number(placementType(r))===PAINTING&&(r.paintingMode==='lean'||r.support.kind==='wall');
 const isTrim=Number(placementType(r))===18;for(const id of ['#rotate','#move','#duplicate','#editAsset'])$(id).disabled=isTrim||(id==='#rotate'&&lockedPainting)||(id==='#rotate'&&Number(placementType(r))===10&&r?.support.kind==='wall');
 if(multiple){
  const roots=selectionFamily(records,selectionIds).roots;
  const fixed=roots.some(item=>Number(placementType(item))===18);
  $('#move').disabled=$('#duplicate').disabled=fixed;
  $('#rotate').disabled=fixed||roots.some(item=>Number(placementType(item))===17||Number(placementType(item))===10&&item.support.kind==='wall'||Number(placementType(item))===PAINTING&&['lean','wall'].includes(item.paintingMode));
  $('#stackAbove').hidden=true;
 }
 if(isTrim){helper.visible=false;$('#furnitureActions').hidden=!!pending||!g?.visible}
 placementTools?.refresh();
 if(!r||!g?.visible){if(editMode)setEditMode(null);return}
 const editLabel=entry(r.skuId).module&&!r.partArtId?'编辑模块成员和占地边界':'编辑家具';$('#editAsset').title=editLabel;$('#editAsset').setAttribute('aria-label',editLabel);
 setSelectionFootprint(helper,r,g);if(!pending)$('#furnitureActions').setAttribute('aria-label',(r.partArtId?data.models[String(r.partArtId)]?.name:entry(r.skuId).name)+'的家具操作');
 positionStackButton();
}
function positionActions(){positionStackButton();positionFenceButtons();const panel=$('#furnitureActions');if(panel.hidden)return;
 const g=objects.get(selected);if(!g)return;
 const points=boxes(helper.box).map(p=>p.project(camera)),w=stage.clientWidth,h=stage.clientHeight;
 const center=helper.box.getCenter(new THREE.Vector3()).project(camera);
 const x=(center.x*.5+.5)*w,y=Math.max(...points.map(p=>(.5-p.y*.5)*h))+14;
 const half=panel.offsetWidth/2+8,maxY=h-panel.offsetHeight-16;
 panel.style.left=Math.max(half,Math.min(w-half,x))+'px';panel.style.top=Math.max(65,Math.min(maxY,y))+'px';
 panel.style.visibility=center.z>1||center.z< -1?'hidden':'visible';
}
function cancel(){placementTools?.abort();clearGroupCopy();clickSelection.cancel();drag=null;orbit.enabled=true;discardMoveDraft();placementPreview.clear();pending=null;pendingGrid=null;placementGrid.hide();roofSurfaces.setVisible(false);renderer.domElement.style.cursor='';$('#cancel').textContent='取消放置';$('#cancel').hidden=true;renderLibrary();refreshSelection();message('点击单品，再点击地面、台面或墙面放置。')}
function clearHouseTrim(){
 if(placing||editorPreview||sceneContext?.view||blackboxRuntime.phoneActive)return;
 cancel();select(null);
 const kept=withoutTrim(records,placementType),removed=records.filter(r=>!kept.includes(r));
 if(!removed.length){message('当前已是无包边。');return}
 checkpoint();
 for(const record of removed){const object=objects.get(record.id);if(object){scene.remove(object);object.traverse(child=>child.geometry?.dispose())}objects.delete(record.id)}
 records=kept;visibility();renderLibrary();save();message('已移除整栋包边，墙角挂件已恢复贴墙。可撤销。');
}
async function applyHouseTrim(skuId){
 if(placing||editorPreview)return;
 cancel();select(null);const mount=trimMount(house);if(!mount){message('当前户型没有可包边的墙体。',true);return}
 placing=true;const version=epoch;message('正在应用整栋包边…');
 try{
  const existing=records.find(r=>Number(placementType(r))===18);
  const record={id:existing?.id||crypto.randomUUID(),skuId,position:mount.point.toArray(),yaw:0,tilt:0,scale:1,support:mount.support};
  const object=await makeObject(skuId,record);if(version!==epoch)return;
  applyPose(record,object);checkpoint();
  for(const old of records.filter(r=>Number(placementType(r))===18)){
   const previous=objects.get(old.id);if(previous){scene.remove(previous);for(const child of previous.children)child.geometry?.dispose()}objects.delete(old.id);
  }
  records=records.filter(r=>Number(placementType(r))!==18);records.push(record);object.userData.recordId=record.id;objects.set(record.id,object);scene.add(object);
  activeLevel='all';$('#level').value='all';visibility();renderLibrary();save();message('已应用整栋包边。');
 }catch(error){message('包边应用失败：'+error.message,true)}finally{placing=false}
}
function setRoofTarget(id){
 roofSurfaces.choose(id);
 const def=roofSurfaces.active;
 activeLevel=def?.roomLevel||'all';
 $('#level').value=activeLevel;
 if(!def?.underside&&Number(placementType({...pendingRecord(),skuId:pending?.skuId}))!==21&&hideExterior){
  hideExterior=false;syncExteriorButton();
 }
 pendingGrid=null;placementPreview.update(null);visibility();
}
$('#roofChoice').onchange=()=>{
 const id=$('#roofChoice').value;
 if(!pending){
  const record=records.find(r=>r.id===selected);
  if(!record)return;
  arm(record.skuId,record.id);
 }
 if(pending){setRoofTarget(id);previewPlacementGrid();message('点击所选摆放面的网格确定位置。')}
};
function arm(skuId,existing=null,template=null){if(observing()||sceneContext?.view||blackboxRuntime.phoneActive)return;if(entry(skuId)?.action==='clear_trim'){clearHouseTrim();return}const e=placementEntry(skuId,existing?records.find(r=>r.id===existing):template);if(Number(e?.art.buildid)===18){void applyHouseTrim(skuId);return}placementPreview.clear();select(null);$('#cancel').title='';renderer.domElement.style.cursor='';pending={skuId,existing,template:template??(existing?clone(records.find(r=>r.id===existing)):null)};pendingGrid=null;placementGrid.hide();roofSurfaces.setVisible(false);$('#cancel').hidden=false;renderLibrary();if(e.material){$('#cancel').textContent='取消刷材质';$('#cancel').title='选中'+e.name+'，点击'+finishLabel(e.material.target)+'使用';renderer.domElement.style.cursor='crosshair';message('点击'+(['wall','wallExterior'].includes(e.material.target)?'墙面':'地板')+'，替换'+finishLabel(e.material.target)+'。');return}placementPreview.begin(pending);$('#cancel').textContent='取消放置';if(placementKind(e)==='roof'){const defs=roofSurfaces.definitions();
 const preferred=pending.template?.support?.roofId??(Number(e.art.buildid)===21?defs.find(d=>d.underside)?.id:null);
 setRoofTarget(preferred);$('#cancel').textContent='取消放置';
 if(roofSurfaces.hasSurface())message('选择摆放面，再点击网格放置'+e.name+'。');
 else message('当前户型没有可用的挂面。',true);
 previewPlacementGrid();return}previewPlacementGrid();if(placementKind(e)==='rug'){message('点击地面或承载面铺地毯，或点击空闲墙面挂起。');return}if(placementKind(e)==='painting'){message('点击墙面竖挂，点击地面平放。在墙脚或台面与立面的交界处点击可斜靠。');return}if(Number(e.art.buildid)===17){renderer.domElement.style.cursor='crosshair';message($('#cornerPlacementHint').textContent);return}message(`正在${existing?'移动':'添加'}「${e.name}」：请点击${placementKind(e)==='door'?'墙面（嵌入并开洞）、地面或家具承载面':e.placement==='wall'?'墙面':'地面或家具承载面'}。Esc 取消。`)}
function rayAt(event){const r=renderer.domElement.getBoundingClientRect();mouse.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);ray.setFromCamera(mouse,camera)}
function targetAt(event,kind,excludeId=null,excludeSurfaces=null){
 rayAt(event);if(kind==='wall'&&Number(placementType(excludeId?records.find(r=>r.id===excludeId):{...pendingRecord(),skuId:pending?.skuId}))===17){cornerPicker.update(house,activeLevel,true,undefined,activeTrimProfile());return cornerPicker.pick(ray)}if(kind==='roof')return roofSurfaces.pick(ray);
 const rug=kind==='rug',painting=kind==='painting',choice=$('#paintingChoice').value;
 const record=excludeId?records.find(r=>r.id===excludeId):{...pendingRecord(),skuId:pending?.skuId};
 const wallDecor=kind==='wall'&&[6,11].includes(Number(placementType(record)));
 const getHorizontal=(point,support)=>{
  if(!painting)return {point,support};
  if(choice==='wall')return null;
  if(choice!=='flat'){
   const model=paintingModel(record),scale=(record.scale||1)/1000;
   const width=model.dimensions_mm[0]*scale*(record.partScale?.[0]??1);
   const height=model.dimensions_mm[1]*scale*(record.partScale?.[2]??1);
   const meshes=[...houseMeshes.filter(m=>m.visible&&(m.userData.wall||!m.userData.appearanceCovered)),...[...objects].filter(([id,g])=>id!==excludeId&&g.visible&&!surfaces.isDescendant(id,excludeId)).map(([,g])=>g)];
   const back=nearbyPaintingBack(point,height,leanRadians(model.assetEdit?.paintingLean),meshes,width);
   if(back)support={...support,paintingBack:back};
   else if(choice==='lean')return null;
  }
  return {point,support};
 };
 const surfaceHits=acceptsSupport(placementType(record),{kind:'surface'})?surfaces.hits(ray,excludeId).filter(hit=>!excludeSurfaces?.has(hit.support.parentId)):[];
 const hits=[...surfaceHits,...ray.intersectObjects(houseMeshes.filter(m=>m.visible).map(m=>(kind==='wall'||kind==='door'||painting||rug)?(m.userData.openingPick||m):m),false)].sort((a,b)=>a.distance-b.distance);
 for(const hit of hits){
  if(hit.support){const target=getHorizontal(hit.point,hit.support);if(target)return target;continue}
  const u=hit.object.userData;
  if(!u.appearanceCovered&&(wallDecor||rug||painting&&['auto','wall'].includes(choice))&&Math.abs(hit.face.normal.y)<.06){
   const sideLayer=u.wall?null:u.layerId;
   const side=sideLayer&&platformWallAt(house,sideLayer,hit.point,hit.face.normal);
   if(side&&!(painting&&choice==='auto'&&hit.point.y<side.origin[1]/1000+.15)){
    return {point:hit.point,support:{kind:'wall',layerId:side.layerId,wallId:side.id},yaw:Math.atan2(side.normal[0],side.normal[2])};
   }
  }
  if(kind==='wall'&&!u.wall||kind!=='wall'&&kind!=='door'&&!painting&&!rug&&u.wall)continue;
  const l=supportLayer(house,u.layerId);
  if(!u.wall){
   if(painting&&!u.appearanceCovered&&(choice==='auto'||choice==='lean')&&Math.abs(hit.face.normal.y)<.06){
    const floor=paintingFloorAtSlabSide(hit,houseMeshes.filter(m=>m.visible&&!m.userData.wall&&m!==hit.object&&m.userData.slabRange[1]<=hit.point.y+.002));
    if(floor){
     const target=getHorizontal(floor.point,{kind:'floor',layerId:floor.object.userData.layerId});
     if(target?.support.paintingBack)return target;
    }
   }
   if(hit.face.normal.y<.5)continue;
   const target=getHorizontal(hit.point,{kind:'floor',layerId:l.id});if(target)return target;continue
  }
  if(painting&&!['wall','auto'].includes(choice))continue;
  const wallId=u.specs[hit.instanceId]?.wallId,w=l.walls.find(w=>w.id===wallId);if(!w)continue;const f=FACING[w.facing];if(hit.face.normal.dot(new THREE.Vector3(...f.normal))<.5)continue;
  return {point:hit.point,support:{kind:'wall',layerId:l.id,wallId},yaw:f.yaw};
 }return null;
}
function gridAligned(r,step=.15){const context=gridPlane(r.support);if(!context)return true;const next=snapOccupancyPosition(r.position,gridBounds(entry(r.skuId),r),context.matrix,step);return next.every((v,i)=>Math.abs(v-r.position[i])<1e-6)}
function stairVisual(stair,mounts){
  const art=stair.partArtId??entry(stair.skuId)?.root,mount=mounts[art];
  if(!mount||!reviewDisplay.visible(stair))return null;
  const object=objects.get(stair.id)?.children.find(child=>child.userData.artid===art)?.userData.surfaceTransform;
  return object?{mount,object}:null;
 }
function snapPosition(r,{join=true,step=Number($('#snap').value)}={}){
 if(Number(placementType(r))===18){const mount=trimMount(house,r.support);if(mount){r.position=mount.point.toArray();r.yaw=0;r.tilt=0;r.scale=1}return}
 if(Number(placementType(r))===17){let mount=resolveCornerMount(house,r.support,activeTrimProfile());if(!mount){const p=new THREE.Vector3(...r.position);mount=cornerMounts(house,'all',activeTrimProfile()).filter(c=>c.support.layerId===r.support.layerId).sort((a,b)=>p.distanceToSquared(new THREE.Vector3(...a.point))-p.distanceToSquared(new THREE.Vector3(...b.point)))[0];if(mount)r.support={...mount.support}}if(mount)r.position=[...mount.point];return}
 const e=entry(r.skuId),context=gridPlane(r.support);
 const guard=e?.fence?.stairMounts&&fenceConfig(r);
 if(join&&guard&&snapLandingGuard(r,guard,records,stairVisual))return;
 if(join&&guard&&snapFence(r,records.filter(other=>reviewDisplay.visible(other)),guard,fenceConfig,.12)){
  r.preserveFinalPose=true;return;
 }
 if(step&&e&&context)r.position=snapOccupancyPosition(r.position,gridBounds(e,r),context.matrix,step);
 if(join&&fenceConfig(r))snapFence(r,records.filter(other=>reviewDisplay.visible(other)),fenceConfig(r),fenceConfig,.15,candidate=>!step||gridAligned(candidate,.15));
 if(!step&&r.support.kind==='surface')r.position=surfaces.snap(r.support,new THREE.Vector3(...r.position),false).toArray();
}

function gridPlane(support){
 let p;
 try{p=planeFor(support)}catch(error){if(support.kind==='roof')return null;throw error}
 if(support.kind==='roof')return {matrix:new THREE.Matrix4().makeTranslation(p.origin.x,p.origin.y,p.origin.z),cells:p.definition.cells,sourceStep:p.step};
 if(support.kind==='surface'){
  const s=p.s;
  return {matrix:s.part.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(s.ox,s.height,s.oz)).multiply(new THREE.Matrix4().makeScale(s.stepX,1,s.stepZ)),cells:s.definition.cells,sourceStep:1};
 }
 if(support.kind==='floor')return {matrix:new THREE.Matrix4().makeTranslation(0,p.origin.y,0),cells:p.l.kind==='outdoor'?(house.placement.outdoorSurfaces.find(s=>s.layerId===p.l.id)?.cells||p.l.cells):p.l.cells};
 if(support.kind==='wall')return {matrix:new THREE.Matrix4().makeBasis(p.t,p.n,new THREE.Vector3(0,1,0)).setPosition(p.origin),cells:p.w.cells,sourceStep:p.step??.3,clipU:p.w.spanGrid?.map(v=>v*.3)};
 return null;
}
function gridBounds(e,r){if(Number(placementType(r))===18){const mount=trimMount(house,r.support);if(mount){const {a,b}=mount.edge,t=planeFor(r.support).t,offset=Math.abs(a.y-b.y)>.001?t.multiplyScalar(.055):new THREE.Vector3(0,.055,0);return [a.clone().add(offset),b.clone().add(offset),b.clone().sub(offset),a.clone().sub(offset)]}}if(Number(placementType(r))===17){const p=new THREE.Vector3(...r.position),t=planeFor(r.support).t;return [[-.04,-.04],[.04,-.04],[.04,.04],[-.04,.04]].map(([u,v])=>p.clone().addScaledVector(t,u).add(new THREE.Vector3(0,v,0)))}return recordOccupancyPoints(e,r,data.models)}

function refreshPlacementGrid(){
 const enabled=$('#showGrid').checked,r=pending?pendingGrid:records.find(r=>r.id===selected),e=placementEntry(pending?.skuId??r?.skuId,pending?pendingRecord():r);
 const corner=Number(e?.art?.buildid)===17;
 const s=pendingGrid?.support;
 const marker=s?.cornerEndpoint!=null?`${s.layerId}:${s.wallId}:${s.cornerEndpoint}`:null;
 const count=cornerPicker.update(house,activeLevel,corner&&!!pending,marker,activeTrimProfile());
 const hint=$('#cornerPlacementHint');
 hint.hidden=!(corner&&pending);
 if(!hint.hidden){
  const text=count?'点击墙端圆环放置，金色为当前预览':'当前楼层没有可用的墙端挂点';
  if(hint.textContent!==text)hint.textContent=text;
 }
 if(corner||Number(e?.art?.buildid)===18){placementGrid.hide();roofSurfaces.setVisible(false);return}
 const roof=enabled&&!!e&&!e.material&&placementKind(e)==='roof'&&(!!pending||!!r);
 roofSurfaces.setVisible(roof);
 if(!enabled||roof||!r||!e||e.material||(!pending&&!objects.get(r.id)?.visible)){placementGrid.hide();return}
 try{
  const context=gridPlane(r.support);if(!context){placementGrid.hide();return}
  const inverse=context.matrix.clone().invert(),points=gridBounds(e,r).map(p=>p.applyMatrix4(inverse));
  const rect={u0:Math.min(...points.map(p=>p.x)),u1:Math.max(...points.map(p=>p.x)),v0:Math.min(...points.map(p=>p.z)),v1:Math.max(...points.map(p=>p.z))};
  const object=placementSubject().g;
  if(!object&&['floor','surface'].includes(r.support.kind)){placementGrid.hide();return}
  const groups=memberFootprints(r,object)?.map(pieces=>pieces.map(piece=>convexFootprint(piece.map(v=>{
   const local=v.clone().applyMatrix4(inverse);return [local.x,local.z];
  }))));
  placementGrid.update({...context,rect,groups,polygon:convexFootprint(points.map(p=>[p.x,p.z])),showThroughPainting:Number(e.art?.buildid)===PAINTING});
 }catch{placementGrid.hide()}
}
function previewPlacementGrid(event){
 if(!pending||entry(pending.skuId)?.material)return;
 const e=placementEntry(pending.skuId,pendingRecord());
 const rect=renderer.domElement.getBoundingClientRect();
 const pointer=event||{clientX:rect.left+rect.width*.55,clientY:rect.top+rect.height*(placementKind(e)==='roof'?.4:.65)};
 const corner=Number(e.art.buildid)===17;
 let mount=null;
 if(corner&&!event){
  const profile=activeTrimProfile(),mounts=cornerMounts(house,activeLevel,profile);
  const preferred=cornerMountForEdit(house,data.models[String(e.root)]?.assetEdit,profile);
  const free=mounts.filter(m=>!records.some(r=>r.id!==pending.existing&&r.support?.layerId===m.support.layerId&&r.support.wallId===m.support.wallId&&r.support.cornerEndpoint===m.support.cornerEndpoint&&Math.abs(r.position[1]-m.point[1])<.08));
  const candidates=free.length?free:mounts;
  mount=candidates.find(m=>m.id===preferred?.id)||candidates.find(m=>{
   const v=new THREE.Vector3(...m.point).project(camera);
   return Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<1;
  })||candidates[0];
 }
 const hit=mount?{...mount,point:new THREE.Vector3(...mount.point)}:targetAt(pointer,placementKind(e),pending.existing);
 if(!hit){if(!corner||!event){pendingGrid=null;placementPreview.update(null)}refreshPlacementGrid();return}
 const source=pendingRecord();pendingGrid={...source,skuId:e.id,scale:source?.scale||1,yaw:hit.yaw??source?.yaw??0,position:hit.point.toArray(),support:hit.support};
 if(placementKind(e)==='rug')orientRug(pendingGrid,hit.yaw,rugTurn(source));
 if(placementKind(e)==='painting')setPaintingPose(pendingGrid,paintingModel(pendingGrid),hit);
 snapPosition(pendingGrid);placementPreview.update(pendingGrid);refreshPlacementGrid();
}
$('#paintingChoice').onchange=()=>{
 if(pending){previewPlacementGrid();return}
 const r=records.find(item=>item.id===selected);if(!r)return;
 if($('#paintingChoice').value==='flat'&&['floor','surface'].includes(r.support.kind)){
  edit(record=>{
   delete record.support.paintingBack;
   setPaintingPose(record,paintingModel(record),{support:record.support});
  },true,'画已平放，画面朝上。');
 }else arm(r.skuId,selected);
};
renderer.domElement.addEventListener('pointermove',previewPlacementGrid);
renderer.domElement.addEventListener('pointerleave',event=>{if(event.relatedTarget?.closest?.('#stackAbove'))return;if(pending&&Number(placementType({...pendingRecord(),skuId:pending.skuId}))!==17){pendingGrid=null;placementPreview.update(null);refreshSelection()}});

async function place(event){if(placing||!pending)return;if(entry(pending.skuId)?.material){paintFinish(event);return}const pendingRef=pending,request={...pending},e=placementEntry(request.skuId,pendingRecord(request)),target=targetAt(event,placementKind(e),request.existing);if(!target){if(Number(e.art.buildid)===17){message($('#cornerPlacementHint').textContent,true);return}message(`请点击有效的${placementKind(e)==='roof'?'屋顶可装饰面':['door','rug'].includes(placementKind(e))?'墙面、地面或家具承载面':e.placement==='wall'?'墙面内侧':'地面或家具承载面'}。`,true);return}placing=true;const version=epoch;message('正在加载 '+e.name+'…');try{const old=request.existing?records.find(r=>r.id===request.existing):null,g=old?objects.get(old.id):await makeObject(e.id,request.template||{});if(version!==epoch||pending!==pendingRef)return;const r=old?clone(old):{id:crypto.randomUUID(),skuId:e.id,scale:request.template?.scale||1,yaw:request.template?.yaw||0,tilt:request.template?.tilt||0,appearanceArtId:request.template?.appearanceArtId,partArtId:request.template?.partArtId,partScale:request.template?.partScale,excludedParts:request.template?.excludedParts,interactions:clone(request.template?.interactions||{})};r.support=target.support;r.position=target.point.toArray();if(target.support.kind==='wall')r.yaw=target.yaw;if(placementKind(e)==='rug')orientRug(r,target.yaw,rugTurn(old||request.template));if(placementKind(e)==='painting')setPaintingPose(r,paintingModel(r),target);snapPosition(r);applyPose(r,g);attach(r,g);const status=assessPlacement(r,g);if(!status.valid){if(old)applyPose(old,g);pendingGrid=clone(r);placementPreview.update(pendingGrid);refreshSelection();message(status.reason,true);return}checkpoint();if(old)records[records.indexOf(old)]=r;else{records.push(r);g.userData.recordId=r.id;objects.set(r.id,g);scene.add(g)}cancel();visibility();select(r.id);save();message('已放入 '+e.name+'。可以拖动、旋转或复制。')}catch(e){message('放置失败：'+e.message,true)}finally{placing=false}}
function normalizeFinishes(saved){
 const result={...saved};
 for(const layer of house.doc.layers.filter(l=>l.kind==='outdoor')){
  delete result[finishKey('floorTop',layer.id)];
  delete result[finishKey('floorSide',layer.id)];
 }
 for(const e of entries.filter(e=>e.material?.target==='floorTop'&&e.material.slotArtIds?.floorSide)){
  const side=e.material.slotArtIds.floorSide;
  for(const [key,id] of Object.entries(result)){
   if(key.startsWith('floorTop:')&&id===e.root)result['floorSide:'+key.slice(9)]=side;
   if(key.startsWith('floorSide:')&&id===side&&!result['floorTop:'+key.slice(10)])result['floorTop:'+key.slice(10)]=e.root;
  }
 }return result;
}
function paintFinish(event){
 const e=placementEntry(pending.skuId,pendingRecord());rayAt(event);
 const hits=ray.intersectObjects(houseMeshes.filter(m=>m.visible),false);
 const hit=e.material.target==='wallExterior'?hits[0]:hits.find(h=>e.material.target==='wall'?h.object.userData.wall:!h.object.userData.wall);
 if(hit&&e.material.target==='wallExterior'&&!hit.object.userData.wall){
  message('请点击实体墙的外侧、墙顶或墙端。');return;
 }
 if(!hit){message('请点击'+(['wall','wallExterior'].includes(e.material.target)?'墙面':'地板')+'。',true);return}
 if(!hit.object.userData.wall&&supportLayer(house,hit.object.userData.layerId)?.kind==='outdoor'){
  message('这是户型的室外地面，请点击室内楼板应用地板材质。',true);return;
 }
 if(hit.object.userData.wall){
  const inside=hit.object.userData.finishWallBySlot[hit.face.materialIndex]!=null;
  if(e.material.target==='wall'&&!inside){
   message('请点击内墙面，或墙端、墙顶靠室内的材质带。',true);return;
  }
  if(e.material.target==='wallExterior'&&(inside||hit.face.materialIndex===3)){
   message('请点击外墙面，或墙端、墙顶靠室外的 200 mm 材质带。',true);return;
  }
 }
 const u=hit.object.userData,key=finishKey(e.material.target,u.layerId,u.finishWallBySlot[hit.face.materialIndex]??u.wallId);
 undo.push({items:clone(records),finishes:clone(finishes)});$('#undo').disabled=false;
 finishes[key]=e.root;if(e.material.target==='floorTop'&&e.material.slotArtIds.floorSide)finishes[finishKey('floorSide',u.layerId)]=e.material.slotArtIds.floorSide;buildHouse();save();message('已应用'+e.name+'。可以继续点击其他'+(['wall','wallExterior'].includes(e.material.target)?'墙面':'地板')+'。');
}
function interactionHit(event){
 rayAt(event);const hit=ray.intersectObjects([...objects.values()].filter(g=>g.visible),true).find(h=>{for(let n=h.object;n;n=n.parent)if(!n.visible)return false;return true});
 if(!hit||appearances.blocks(ray,hit.distance))return null;
 let root=hit.object;while(root&&!root.userData.recordId)root=root.parent;if(!root)return null;
 for(const item of root.assetInteractions||[]){const id=item.controller.hit(hit.object);if(id)return {...item,id,recordId:root.userData.recordId}}return null;
}
function toggleInteraction(hit){
 if(!observing())return;
 const record=records.find(r=>r.id===hit.recordId);if(!record)return;
 discardMoveDraft();checkpoint();const result=hit.controller.toggle(hit.id);if(!result)return;
 (record.interactions??={})[hit.key]=hit.controller.state();save();message(result.message||(result.label+(result.open?'正在向外打开。':'正在关闭。')+' 再次点击可反向开合。'));
}
function objectHit(event,activate=true,whole=false){
 rayAt(event);const hits=ray.intersectObjects([...objects.values()].filter(g=>g.visible),true).filter(hit=>{for(let n=hit.object;n;n=n.parent)if(!n.visible)return false;return true});if(!hits.length)return null;
 if(appearances.blocks(ray,hits[0].distance))return null;
 let node=hits[0].object,part=null;
 while(node&&!node.userData.recordId){if(node.userData.partIndex!=null)part=node;node=node.parent}
 if(!node)return null;
 const parent=records.find(r=>r.id===node.userData.recordId),e=entry(parent.skuId);
 if(!whole&&part&&!e.module&&!e.fence&&!parent.partArtId&&e.parts.length>1&&part.userData.artid!==(parent.appearanceArtId??e.root)){
  if(!activate)return null; // Camera gestures must not split an accessory or move its parent.
  const retired=new Set(data.tables['SKU表'].rows.filter(row=>Number(row.isdeleted)===1).map(row=>row.id));
  checkpoint();const result=separatePart(parent,node,part,entries.filter(candidate=>!retired.has(candidate.id)),surfaces.findSupport);
  result.object.userData.authoredOrigin=!!data.models[String(result.record.partArtId)]?.assetEdit;
  records.push(result.record);objects.set(result.record.id,result.object);scene.add(result.object);surfaces.sync();save();return result.record.id;
 }
 return node.userData.recordId;
}
renderer.domElement.addEventListener('pointerdown',event=>{
 if(quickReview?.active||blackboxRuntime.shellEditing){clickSelection.cancel();return}
 if(!roomReady||editorPreview||event.button!==0||!house)return;
 clickSelection.cancel();
 if(observing()){clickSelection.begin(event);return}
 // Painting uses clicks; dragging must remain available to OrbitControls.
 if(pending&&entry(pending.skuId)?.material){clickSelection.begin(event);return}
 if(pending){drag={place:true,client:[event.clientX,event.clientY]};orbit.enabled=false;renderer.domElement.setPointerCapture(event.pointerId);return}
 if(blackboxRuntime.phoneActive){clickSelection.begin(event);return}
 if(copyRequest||event.shiftKey){clickSelection.begin(event);return}
 const id=objectHit(event,false,selectionIds.size>1);
 // Unselected furniture behaves like the background until a completed click.
 if(!id||!selectionIds.has(id)){clickSelection.begin(event);return}
 if(selectionIds.size===1&&placementTools?.mode!=='move'){clickSelection.begin(event);return}
 if(selectionIds.size>1){if(!$('#move').disabled)beginMultiDrag(event,id);return}
 const r=records.find(r=>r.id===id);if(Number(placementType(r))===18){clickSelection.begin(event);return}let p;try{p=interactionPlane(r)}catch{return}
 const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(p.n,p.origin),point=new THREE.Vector3();
 if(!ray.ray.intersectPlane(plane,point))return;
 const offset=new THREE.Vector3(...r.position).sub(point);
 setEditMode('move');drag={id,before:clone(records),offset,wallOffset:p.t?[offset.dot(p.t),offset.y]:null,client:[event.clientX,event.clientY],moved:false};
 orbit.enabled=false;renderer.domElement.setPointerCapture(event.pointerId);
},true);
renderer.domElement.addEventListener('pointermove',event=>clickSelection.move(event));
renderer.domElement.addEventListener('pointerup',event=>{
 if(!roomReady||quickReview?.active||blackboxRuntime.shellEditing)return;
 if(!clickSelection.finish(event)||editorPreview||drag)return;
 if(observing()){const interactive=interactionHit(event);if(interactive)toggleInteraction(interactive);return}
 if(pending){if(entry(pending.skuId)?.material)paintFinish(event);return}
 if(blackboxRuntime.phoneActive)return;
 if(copyRequest){void placeGroupCopy(event);return}
 if(event.shiftKey){const id=objectHit(event,false,true);select(id,true);if(id)message(selectionIds.size?'已选 '+selectionIds.size+' 件家具。':'已取消选择。');return}
 discardMoveDraft();const id=objectHit(event);const picked=records.find(r=>r.id===id);
 if(picked&&reviewDisplay.pending(picked)&&isReviewableEntry(entry(picked.skuId))&&quickReview){
   quickReview.enter(picked.skuId,picked);return;
 }
 if(id&&id===selected&&selectionIds.size===1&&placementTools?.mode!=='move')return;
 select(id);setEditMode(id&&Number(placementType(records.find(r=>r.id===id)))!==18?'move':null);
 if(id)message(wholeFenceSelected?'已选中整组栏杆，可一起移动、旋转或复制。':'已选中家具，可拖动移动，或点击操作栏旋转。');
});

function multiGesture(id){
 const {members,roots,ids}=selectionFamily(records,selectionIds);
 const anchor=roots.find(root=>root.id===id||surfaces.isDescendant(id,root.id))||roots[0];
 return {roots:clone(roots),members,ids,anchor:clone(anchor)};
}
function groupDestination(gesture,event,offset){
 const a=gesture.anchor,original=interactionPlane(a),kind=placementKind(placementEntry(a.skuId,a));
 let hit=targetAt(event,kind,a.id,gesture.ids);
 if(!hit)return null;
 const plane=planeFor(hit.support);
 // Keep the orientation of the whole arrangement. A change from one
 // horizontal support to another is allowed without tipping its members.
 if(original.n.dot(plane.n)<.999)return null;
 const moved=clone(a);
 moved.support=hit.support;moved.position=hit.point.clone().add(offset).toArray();
 snapPosition(moved,{join:false});
 const delta=new THREE.Vector3(...moved.position).sub(new THREE.Vector3(...a.position));
 // Use the distance between planes rather than the height of a grabbed model origin.
 delta.addScaledVector(plane.n,plane.origin.clone().sub(original.origin).dot(plane.n)-delta.dot(plane.n));
 return {delta,support:hit.support};
}
function moveGroupRoots(gesture,dest,lookup){
 const {anchor,roots}=gesture;
 for(const original of roots){
  const r=lookup(original.id),g=objects.get(r.id);
  const shared=sameMount(original.support,anchor.support);
  r.support=clone(shared?dest.support:original.support);
  if(!acceptsSupport(placementType(r),r.support))throw Error('所选家具无法一起放到这个摆放面');
  if(!shared&&Math.abs(interactionPlane(original).n.dot(dest.delta))>.002)throw Error('部分家具将脱离原摆放面');
  r.position=new THREE.Vector3(...original.position).add(dest.delta).toArray();
  r.preserveFinalPose=true;applyPose(r,g);attach(r,g);
 }
 surfaces.follow(applyPose);
}
function checkGroup(members){
 for(const r of members){
  const g=objects.get(r.id);
  if(!g)throw Error('选区内有模型尚未载入');
  const status=assessPlacement(r,g);
  if(!status.valid)throw Error((entry(r.skuId)?.name||'家具')+'：'+status.reason);
 }
}
function beginMultiDrag(event,id,fromButton=false){
 clearGroupCopy();
 const multi=multiGesture(id),a=multi.anchor,origin=new THREE.Vector3(...a.position);
 const rect=renderer.domElement.getBoundingClientRect(),p=origin.clone().project(camera);
 const anchor=[rect.left+(p.x+1)*rect.width/2,rect.top+(1-p.y)*rect.height/2];
 const offset=new THREE.Vector3();
 if(!fromButton){
  rayAt(event);const plane=interactionPlane(a),hit=new THREE.Vector3();
  if(!ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(plane.n,plane.origin),hit))return;
  offset.copy(origin).sub(hit);offset.addScaledVector(plane.n,-offset.dot(plane.n));
 }
 setEditMode('move');drag={id,multi,offset,client:[event.clientX,event.clientY],anchor,fromButton,moved:false};
 orbit.enabled=false;event.currentTarget.setPointerCapture(event.pointerId);
}
function moveMultiDrag(event){
 const d=drag;
 const pointer=d.fromButton?{clientX:d.anchor[0]+event.clientX-d.client[0],clientY:d.anchor[1]+event.clientY-d.client[1]}:event;
 moveDraft.begin(records,d.id,selectionIds);
 try{
  const dest=groupDestination(d.multi,pointer,d.offset);
  if(!dest)throw Error('请指向与选区朝向一致的摆放面');
  moveGroupRoots(d.multi,dest,id=>records.find(r=>r.id===id));checkGroup(d.multi.members);
  moveDraft.validate(true);message('松开保存整组位置。');
 }catch(error){moveDraft.validate(false,error.message);message(error.message,true)}
 d.moved=true;refreshSelection();positionActions();
}
function rotateSelection(){
 clearGroupCopy();discardMoveDraft();
 const {members,roots}=selectionFamily(records,selectionIds);
 const pivot=new THREE.Vector3();for(const r of roots)pivot.add(new THREE.Vector3(...r.position));pivot.divideScalar(roots.length);
 const axis=interactionPlane(roots[0]).n.clone().normalize();
 const turn=Math.PI/4;
 moveDraft.begin(records,selected,selectionIds);
 try{
  for(const r of roots){
   const plane=interactionPlane(r);if(plane.n.dot(axis)<.999)throw Error('这些家具需要在朝向一致的摆放面上旋转');
   r.position=new THREE.Vector3(...r.position).sub(pivot).applyAxisAngle(axis,turn).add(pivot).toArray();
   if(r.support.kind==='wall'){
    if(Number(placementType(r))===3)orientRug(r,Math.atan2(axis.x,axis.z),rugTurn(r)+turn);
    else r.tilt=(r.tilt||0)+turn;
   }else r.yaw+=axis.y*turn;
   r.preserveFinalPose=true;const g=objects.get(r.id);applyPose(r,g);attach(r,g);
  }
  surfaces.follow(applyPose);checkGroup(members);finishGesture(moveDraft.finish());refreshSelection();message('已将选区旋转 45°。');
 }catch(error){discardMoveDraft();message(error.message,true)}
}
function startGroupCopy(){
 discardMoveDraft();
 copyRequest=multiGesture(selected);copyRequest.selection=[...selectionIds];
 $('#cancel').textContent='取消复制';$('#cancel').hidden=false;renderer.domElement.style.cursor='crosshair';
 message('点击目标位置放下整组副本，Esc 取消。');
}
async function placeGroupCopy(event){
 const request=copyRequest;
 if(!request||request.loading)return;
 request.loading=true;
 try{
  const dest=groupDestination(request,event,new THREE.Vector3());if(!dest)throw Error('请选择与原组选区朝向一致的摆放面');
  const {ids,copies}=copyFamily(request.members),bySource=new Map(request.members.map((r,i)=>[r.id,copies[i]]));
  const models=await Promise.all(copies.map(r=>makeObject(r.skuId,r)));
  if(copyRequest!==request)return;
  const before=clone(records);
  try{
   for(const [i,r] of copies.entries()){
    const g=models[i];g.userData.recordId=r.id;applyPose(r,g);objects.set(r.id,g);scene.add(g);records.push(r);
   }
   moveGroupRoots(request,dest,id=>bySource.get(id));checkGroup(copies);
  }catch(error){
   for(const r of copies){const g=objects.get(r.id);if(g)scene.remove(g);objects.delete(r.id)}
   const fresh=new Set(ids.values());records=records.filter(r=>!fresh.has(r.id));surfaces.sync();throw error;
  }
  clearGroupCopy();selectionIds.clear();for(const id of request.selection)selectionIds.add(ids.get(id));
  selected=[...selectionIds].at(-1);finishGesture(before);visibility();renderObjects();message('已复制整组家具，当前选中的是副本。');
 }catch(error){message(error.message,true)}finally{request.loading=false}
}

function moveDrag(event){
 if(!drag||drag.place)return;
 if(!drag.moved&&Math.hypot(event.clientX-drag.client[0],event.clientY-drag.client[1])<5)return;
 if(drag.multi){moveMultiDrag(event);return}
 const r=records.find(r=>r.id===drag.id),g=objects.get(r.id);
 const pointer=drag.fromButton?{clientX:drag.anchor[0]+event.clientX-drag.client[0],clientY:drag.anchor[1]+event.clientY-drag.client[1]}:event;
 const e=placementEntry(r.skuId,r);
 let target=targetAt(pointer,placementKind(e),r.id);
 const unsupported=!target;
 if(!target){
  const previous=interactionPlane(r),point=new THREE.Vector3();
  if(!ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(previous.n,previous.origin),point))return;
  target={point,support:clone(r.support),yaw:r.yaw};
 }
 const turn=placementKind(e)==='rug'?rugTurn(r):0;
 moveDraft.begin(records,r.id);const previousKind=r.support.kind;r.support=target.support;if(previousKind!==r.support.kind&&(previousKind==='wall'||r.support.kind==='wall')){r.tilt=0;if(r.support.kind!=='wall')r.yaw=0}
 const support=interactionPlane(r),position=target.point.clone();
 // Keep the grab offset in the support plane while changing floor height or wall direction.
 if(r.support.kind!=='wall'){position.x+=drag.offset.x;position.z+=drag.offset.z}
 else{const wallOffset=drag.wallOffset||[drag.offset.dot(support.t),drag.offset.y];position.addScaledVector(support.t,wallOffset[0]);position.y+=wallOffset[1];r.yaw=target.yaw}
 r.position=position.toArray();
 if(placementKind(e)==='rug'&&!unsupported)orientRug(r,target.yaw,turn);
 if(placementKind(e)==='painting'&&!unsupported)setPaintingPose(r,paintingModel(r),target);
 snapPosition(r);
 applyPose(r,g);attach(r,g);
 surfaces.follow(applyPose);const status=assessPlacement(r,g),valid=!unsupported&&status.valid,reason=unsupported?'这里没有可摆放的平面。':status.reason;
 moveDraft.validate(valid,reason);
 drag.moved=true;drag.invalid=!valid;$('#undo').disabled=false;renderer.domElement.style.cursor='grabbing';renderObjects();refreshSelection();positionActions();
 message(valid?'拖动至'+support.l.name+'，松开即可保存。':reason,!valid);
}
renderer.domElement.addEventListener('pointermove',moveDrag);
function endDrag(event){if(!drag)return;const d=drag;drag=null;orbit.enabled=true;renderer.domElement.style.cursor=editMode==='move'?'grab':'';if(d.multi&&!d.moved&&!d.fromButton){select(d.id);return}if(d.place){if(Math.hypot(event.clientX-d.client[0],event.clientY-d.client[1])<6)place(event)}else if(d.moved){
 if(moveDraft.invalid){if(d.multi){const reason=moveDraft.reason;discardMoveDraft();message(reason+'，已恢复整组位置。',true);return}$('#saveStatus').textContent='当前位置无效，尚未保存';message(moveDraft.reason,true);refreshSelection();return}
 const before=moveDraft.finish();finishGesture(before);refreshSelection();message('位置已保存。');
}}
renderer.domElement.addEventListener('pointerup',endDrag);
renderer.domElement.addEventListener('pointercancel',()=>{clickSelection.cancel();discardMoveDraft();drag=null;orbit.enabled=true});
function edit(fn,history=true,success='旋转已保存。'){
 const r=records.find(r=>r.id===selected),g=objects.get(selected);if(!r||!g)return;
 // Like dragging, rotation may remain visibly invalid until adjusted or cancelled.
 moveDraft.begin(records,r.id);fn(r);snapPosition(r);applyPose(r,g);attach(r,g);surfaces.follow(applyPose);
 const status=assessPlacement(r,g);moveDraft.validate(status.valid,status.reason);
 if(!status.valid){$('#undo').disabled=false;$('#saveStatus').textContent='当前位置无效，尚未保存';refreshSelection();message(status.reason+' 可继续旋转或移动调整。',true);return}
 const before=moveDraft.finish();if(history)finishGesture(before);refreshSelection();save();message(success);
}

function placementToolState(){
 const editable=roomReady&&!reviewLanding&&!quickReview?.active&&!editorPreview&&!observing()&&
  !sceneContext?.view&&previewParams.get('mode')!=='view'&&!blackboxRuntime.phoneActive&&!blackboxRuntime.shellEditing;
 const selectedRecords=selectionIds.size?records.filter(r=>selectionIds.has(r.id)&&objects.get(r.id)?.visible):[];
 const available=editable&&!pending&&!placing&&!copyRequest&&!stackBusy&&!drag;
 const r=selectedRecords.length===1&&selectionIds.size===1?selectedRecords[0]:null;
 const type=r?Number(placementType(r)):null;
 const locked=type===17||type===18||!!entry(r?.skuId)?.fence;
 let normal=null;
 if(r){try{normal=interactionPlane(r).n}catch{}}
 const single=!!r;
 const wall=r?.support.kind==='wall';
 return {editable,count:selectedRecords.length,record:single?r:null,object:single?objects.get(r.id):null,normal,
  name:single?(data.models[String(r.partArtId)]?.name||entry(r.skuId)?.name):selectedRecords.length+' 件家具',
  angle:wall?(type===3?rugTurn(r):r.tilt||0):r?.yaw||0,
  step:type===17?90:45,
  move:available&&selectedRecords.length>0&&!$('#move').disabled,
  rotate:available&&selectedRecords.length>0&&!$('#rotate').disabled,
  scale:available&&single&&!locked&&!!normal,
  focus:available&&selectedRecords.length>0,
  undo:available&&(undo.length>0||moveDraft.active),
  duplicate:available&&selectedRecords.length>0&&!$('#duplicate').disabled,
  asset:available&&single&&!$('#editAsset').disabled,
  remove:available&&selectedRecords.length>0,
  confirm:available&&selectedRecords.length>0&&placementStatus.valid,
  gizmo:{move:!!normal&&!locked&&r?.support.kind!=='assembly',rotate:!!normal&&!locked,scale:!!normal}};
}

function setInstanceAngle(record,angle){
 if(record.support.kind!=='wall'){record.yaw=angle;return}
 if(Number(placementType(record))===3){
  const normal=planeFor(record.support).n;
  orientRug(record,Math.atan2(normal.x,normal.z),angle);
 }else record.tilt=angle;
}

function previewInstanceChange(change,{snap=false}={}){
 const {record,object}=placementToolState();
 if(!record||!object)return '请先选中一件家具。';
 const candidate=clone(record);
 change(candidate);
 if(!moveDraft.active&&JSON.stringify(candidate)===JSON.stringify(record))return '';
 moveDraft.begin(records,record.id);
 try{
  Object.assign(record,candidate);
  if(snap)snapPosition(record,{join:false});
  record.preserveFinalPose=true;
  applyPose(record,object);attach(record,object);surfaces.follow(applyPose);
  const family=selectionFamily(records,new Set([record.id])).members;
  if(family.some(r=>r.scale<.05||r.scale>10))throw Error('实例及其承载摆件的缩放须在 5% 至 1000% 之间。');
  checkGroup(family);
  moveDraft.validate(true);
 }catch(error){
  moveDraft.validate(false,error.message);
 }
 $('#undo').disabled=false;
 refreshSelection();
 if(moveDraft.invalid){
  $('#saveStatus').textContent='当前调整无效，尚未保存';
  return moveDraft.reason+' 按 Esc 撤销本次调整。';
 }
 return '';
}

function commitInstanceChange(){
 if(!moveDraft.active)return '';
 if(moveDraft.invalid)return moveDraft.reason+' 按 Esc 撤销本次调整。';
 finishGesture(moveDraft.finish());
 refreshSelection();
 return '';
}

let instanceGesture;
function startInstanceGesture(){
 const {record,angle}=placementToolState();
 instanceGesture={record:clone(record),angle};
 clickSelection.cancel();
}
function updateInstanceGesture(mode,value){
 const base=instanceGesture;
 if(!base)return '';
 // Evaluate every pointer sample against the start of the same gesture.
 return previewInstanceChange(record=>{
  if(mode==='move'){record.position=base.record.position.map((n,i)=>n+value.getComponent(i));return}
  if(mode==='rotate'){setInstanceAngle(record,base.angle+value);return}
  record.scale=THREE.MathUtils.clamp(base.record.scale*value,.05,10);
 },{snap:mode==='move'});
}

function focusPlacementSelection(){
 const bounds=new THREE.Box3();
 for(const id of selectionIds){
  const object=objects.get(id);
  if(object?.visible)bounds.expandByObject(object);
 }
 frame(bounds);
}

async function restore(items,{onProgress}={}){clearGroupCopy();wholeFenceSelected=false;selectionIds.clear();clickSelection.cancel();moveDraft.finish();drag=null;orbit.enabled=true;setEditMode(null);const version=++epoch;for(const g of objects.values())scene.remove(g);objects.clear();selected=null;records=clone(migrateRetiredCombos(items,data.tables['SKU表'].rows));
 for(const r of records){
  if(Number(placementType(r))!==PAINTING)continue;
  const horizontal=['floor','surface'].includes(r.support.kind);
  const uprightFloor=!r.paintingMode&&r.support.kind==='floor'&&!r.roll&&!r.support.paintingBack;
  if(horizontal&&(r.paintingMode==='flat'||uprightFloor)){
   if(r.roll!==-Math.PI/2||r.tilt){
    r.paintingMode='flat';r.roll=-Math.PI/2;r.tilt=0;delete r.support.paintingBack;
    if(r.support.kind==='floor')seatPainting(r,paintingModel(r),planeFor(r.support));
   }else r.paintingMode='flat';
   continue;
  }
  if(r.paintingMode)continue;
  const model=paintingModel(r);
  if(r.support.kind==='wall')r.paintingMode='wall';
  else if(r.support.paintingBack)setPaintingPose(r,model,{support:r.support});
  else r.paintingMode=Math.abs((r.roll||0)+Math.PI/2)<.01?'flat':'lean';
 }
 const oldTrim=records.find(r=>Number(placementType(r))===18);if(oldTrim){records=records.filter(r=>Number(placementType(r))!==18||r.id===oldTrim.id);const mount=trimMount(house);if(mount){oldTrim.support=mount.support;oldTrim.position=mount.point.toArray();oldTrim.yaw=0;oldTrim.tilt=0;oldTrim.scale=1}}renderObjects();refreshSelection();let failed=0;
 const first=previewParams.get('selected');
 const prioritized=onProgress&&first?records.find(record=>record.id===first):null;
 const remaining=(prioritized?[prioritized,...records.filter(record=>record!==prioritized)]:records).values();
 onProgress?.(0,records.length);
 async function loadNext(){
  while(version===epoch){
   const {done,value:r}=remaining.next();if(done)return;
   try{
    const g=await makeObject(r.skuId,r);if(version!==epoch)return;
    g.userData.recordId=r.id;applyPose(r,g);
    g.visible=recordVisible(r);objects.set(r.id,g);scene.add(g);
   }catch(error){failed++;console.warn('无法恢复家具',r.skuId,error);}
   if(version===epoch)onProgress?.(objects.size,records.length,failed);
  }
 }
 await Promise.all(Array.from({length:Math.min(records.length,roomModelConcurrency)},loadNext));if(version!==epoch)return;
 // Wall-mounted doors use the floor threshold even for older saved window positions.
 for(const r of records){
  const g=objects.get(r.id);
  if(g&&Number(placementType(r))===10&&r.support.kind==='wall'&&supportLayer(house,r.support.layerId)?.walls?.some(w=>w.id===r.support.wallId))attach(r,g);
 }
 visibility();if(failed)message(`${failed} 件模型加载失败，请刷新页面重试。`,true);stage.dataset.objects=String(objects.size);
 return {failed};
}
async function choose(id){
 let next=houses.find(h=>h.id===id);if(!next)return;
 if(quickReview?.active)quickReview.close();
 if(house&&roomReady){
  save();setRoomReady(false);
  if(roomAutosave)await roomAutosave.flush();
 }else setRoomReady(false);
 $('#retryRoomLoad').hidden=true;
 stage.dataset.status='loading-house';
 shellFirstFrame=fullFirstFrame=false;
 recoveryDrawAt=recoveryShadowAt=-Infinity;recoveryShadowCount=-1;
 performance.clearMarks('showroom-shell-first-frame');
 performance.clearMarks('showroom-layout-ready');
 performance.clearMarks('showroom-full-first-frame');
 performance.clearMarks('showroom-full-frame-start');
 performance.clearMarks('showroom-full-render-start');
 performance.clearMarks('showroom-materials-start');
 performance.clearMarks('showroom-materials-ready');
 if(sceneContext?.houseKey===id&&id==='meadow_lodge'&&data.sharedHouseGeometry){
  const row=data.tables['户型表'].rows.find(r=>JSON.parse(r.housedata).id==='local-'+id);
  const {sharedShowroomHouse}=await import('./house-runtime/shared-showroom-house.mjs');
  next=sharedShowroomHouse(row,next,publishedHouse(id));
 }
 roomReady=false;roomAutosave=null;epoch++;placementPreview.clear();pending=null;pendingGrid=null;placementGrid.hide();house=structuredClone(next);blackboxRuntime.clear({notify:false});blackboxBaseline=null;houseGround.clear();appearances.clear();appearanceId=null;try{if(!editorPreview&&!sceneContext)localStorage.setItem('senbox-showroom-active:'+theme,id)}catch{}undo.length=0;$('#undo').disabled=true;$('#cancel').hidden=true;activeLevel='all';$('#level').innerHTML='<option value="all">全部楼层</option>'+house.doc.levels.map(l=>`<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('');$('#chooseHouse').textContent=house.name;$('#houseThumb').innerHTML=house.thumbnail;$('#title').textContent=(data.tables['主题表'].rows.find(t=>String(t.id)===String(theme))?.name||'样板间')+' · '+house.name;let items=[],localLayout=null;finishes={};try{const previous=readLocalLayout(key());const saved=previous?migrateShowroomHeight(previous,house):null;if(previous&&!previous.heightPolicy){try{if(!localStorage.getItem(key()+':before-height3300'))localStorage.setItem(key()+':before-height3300',JSON.stringify(previous))}catch{}}if(saved?.schema==='senbox-showroom/v1'){localLayout=saved;finishes=normalizeFinishes(saved.finishes||{});appearanceId=saved.appearanceId||null;const ids=new Set(entries.map(e=>e.id));items=saved.items.filter(r=>validateRecord(r,ids))}}catch{}if(sceneContext){const saved=await sceneContext.load(house);items=saved.items;finishes=normalizeFinishes(saved.finishes||{});appearanceId=saved.appearanceId||null;$('#title').textContent=sceneContext.name;}const sample=sceneContext?(sceneContext.isSet?null:data.tables[sceneContext.table].rows.find(r=>r.id===sceneContext.rowId)):matchingSample(data,theme,house);
 const houseRows=data.tables['户型表'].rows;
 house.defaultMaterials=housePalette(findHouseRow(houseRows,house)) ?? housePalette(findHouseRow(houseRows,{id:'mumu_studio'}));
 const houseEditorURL=new URL('/house-demo/',location.href);
 if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&location.port==='8897')houseEditorURL.port='8895';
 houseEditorURL.searchParams.set('preset',house.id);
 $('.edit-house').href=houseEditorURL.href;
 let pendingLayout=null;let contextTime=null;
 if(sceneContext&&!sceneContext.isSet&&previewParams.get('resume')==='1'){try{contextTime=JSON.parse(sessionStorage.getItem(sceneContext.draftKey))?.savedAt}catch{}}
 if(sample){
  if(!reviewLanding&&!editorPreview&&!sceneContext?.view&&previewParams.get('mode')!=='view'){
   const bound=house;
   roomAutosave=createSampleAutosave(data,sample,house,text=>{if(bound===house)$('#saveStatus').textContent=text},sceneContext?.table,currentPreview);
   pendingLayout=await roomAutosave.restorePending(previewParams.get('fromEditor')==='1');if(sceneContext)$('#save').onclick=async()=>{if(save(true))await roomAutosave.saveExplicitly()};
  }
  const outdated=localLayout?.sharedVersion&&roomAutosave&&localLayout.sharedVersion!==roomAutosave.version();
  const exact=await roomAutosave?.savedLayout(sceneContext?contextTime:localLayout?.savedAt);
  const shared=pendingLayout||exact||((!localLayout||outdated)&&!sceneContext&&sample.layoutdata?await readSharedLayout(sample,house,data):null);
  if(shared){items=shared.items;finishes=normalizeFinishes(shared.finishes||{});appearanceId=shared.appearanceId||null}
 }
 if(reviewLanding){items=[];appearanceId=null}
 const dayRig=lighting.applyHouse(findHouseRow(houseRows,house),house);
 stage.dataset.lighting=dayRig?'published':'room-daylight';
 stage.dataset.house=house.id;
 stage.dataset.status='loading-furniture';
 // The shell stays available for navigation while a large layout is decoded.
 // Present its furniture together to avoid repeatedly recompiling lights,
 // shadows and materials as individual models arrive.
 hideDuringRestore=items.length>12;
 const status=$('#saveStatus');
 const recovery=restore(items.map(r=>({...r,preserveFinalPose:true})),{
  onProgress(loaded,total,failed=0){
   status.textContent=total?`正在恢复家具 ${loaded+failed}/${total} · 可以转动视角`:'正在准备样板间…';
   stage.dataset.objects=String(loaded);
  }
 });
 const ground=reviewLanding?null:houseGround.apply(house);
 buildHouse({realign:false});
 fullView();
 $('#houseDialog').close();
 const cameraPose=[...camera.position.toArray(),...orbit.target.toArray()];
 const [recovered]=await Promise.all([recovery,ground]);
 if(!recovered)return;
 if(sceneContext?.isSet)
  await blackboxRuntime.configure({id:'blackbox:'+sceneContext.rowId,name:sceneContext.name,config:sceneContext.environment,readOnly:sceneContext.view});
 if(appearanceId){
  const preset=availableAppearances().find(p=>p.id===appearanceId);
  if(preset){
   try{
    if(preset.blackbox)await blackboxRuntime.configure({id:preset.id,name:preset.name,config:preset.environment});
    else await appearances.apply(preset,house.id);
   }catch(error){message(error.message,true)}
  }
 }
 realignSavedOccupancy();
 lighting.fit(new THREE.Box3().setFromObject(shell).union(appearances.bounds()));
 if(hideDuringRestore){
  status.textContent='正在准备家具材质 · 可以转动视角';
  performance.mark('showroom-materials-start');
  await prepareRecoveredTextures();
  performance.mark('showroom-materials-ready');
 }
 hideDuringRestore=false;
 visibility();
 const currentPose=[...camera.position.toArray(),...orbit.target.toArray()];
 if(currentPose.every((value,index)=>Math.abs(value-cameraPose[index])<1e-7))fullView();
 if(previewParams.has('blackboxPanel'))blackboxRuntime.openPanel();
 for(const record of records){
  if(Number(placementType(record))===17){
   const object=objects.get(record.id);
   if(object)faceCornerTowardCamera(record,object,camera.position);
  }
 }
 renderLibrary();
 await presentRecoveredRoom();
 const contextLost=renderer.getContext().isContextLost();
 if(recovered.failed||contextLost){
  stage.dataset.status='partial';
  status.textContent=contextLost?'浏览器渲染中断，重试后即可编辑布局'
   :`${recovered.failed} 件家具未载入，重试后即可编辑布局`;
  $('#retryRoomLoad').hidden=false;
  return;
 }
 status.textContent=items.length?'已恢复摆放方案':'等待摆放';
 setRoomReady(true);stage.dataset.status='ready';
 performance.mark('showroom-layout-ready');
 placementTools?.refresh();quickReview?.updateQueue();
 if(roomAutosave){
  if(pendingLayout)void roomAutosave.flush();
  else roomAutosave.baseline(roomSnapshot());
 }
 message(`${house.name}已载入${house.savedDraft?'，沿用《户型》保存的调整':''}。点击左侧单品开始布置。${records.some(r=>!fits(r,objects.get(r.id)))?'已有家具超出最新摆放面，请重新落点。':''}`);
}
const houseSource=createHouseSource({iframe:$('#houseBridge')});
$('#saveStatus').textContent='正在读取固定户型…';
function fetchHouses(){return Promise.resolve(houseSource.initial())}
async function syncHouses(apply=false){
 const activeId=house?.id;stage.dataset.houseSync='pending';
 const response=await houseSource.sync();stage.dataset.houseSync=response.synchronized?'ready':'fallback';
 $('#syncHouse').title=response.synchronized?'户型库已同步；点击可应用当前户型的最新调整':'同步暂不可用，已保留当前户型与摆放方案';
 if(!response.synchronized){if(apply)message('同步暂不可用，继续使用已载入户型。');return}
 houses=enabledHouses(response.houses);houseChoices();
 if(apply&&house?.id===activeId&&houses.some(h=>h.id===activeId))await choose(activeId);
}
function enabledHouses(source){
 const ids=new Set(data.tables['户型表'].rows.filter(row=>Number(row.isused??1)!==0).map(row=>{try{return JSON.parse(row.housedata).id}catch{return null}}));
 return source.filter(h=>ids.has('local-'+h.id));
}
function houseChoices(){$('#houses').innerHTML=houses.map(h=>`<button data-house="${esc(h.id)}">${h.thumbnail}<strong>${esc(h.name)}</strong><small>${esc(h.tag)}${h.savedDraft?' · 已保存调整':''}</small></button>`).join('')}
$('#chooseHouse').onclick=()=>$('#houseDialog').showModal();$('#closeDialog').onclick=()=>$('#houseDialog').close();$('#houses').onclick=e=>{const b=e.target.closest('[data-house]');if(b)choose(b.dataset.house).catch(e=>message(e.message,true))};$('#syncHouse').onclick=async()=>{try{message('同步《户型》的最新调整，当前场景可继续使用…');await syncHouses(true)}catch(e){message(e.message,true)}};
$('#assets').onclick=e=>{const b=e.target.closest('[data-sku]');if(b)arm(Number(b.dataset.sku))};
$('#exportPhoto').onclick=async event=>{
 const button=event.currentTarget;
 if(!roomReady){message('样板间加载完成后即可导出高清图。',true);return}
 button.disabled=true;button.textContent='正在导出…';
 try{
  await downloadRoomPhoto({
   renderer,camera,ambientOcclusion,name:$('#title').textContent||house.name,
   overlays:roomOverlays()
  });
  message('高清 PNG 已生成。');
 }catch(error){message('高清图导出失败：'+error.message,true)}
 finally{button.disabled=false;button.textContent='导出高清图'}
};
$('#cancel').onclick=cancel;document.addEventListener('keydown',e=>{if(e.key==='Escape'){cancel();select(null)}});$('#level').onchange=e=>{if(selectionIds.size>1)select(null);activeLevel=e.target.value;visibility();fullView();if(pending&&Number(placementType({...pendingRecord(),skuId:pending.skuId}))===17)previewPlacementGrid()};$('#showGrid').onchange=visibility;$('#showWalls').onchange=visibility;$('#allView').onclick=()=>fullView();$('#topView').onclick=()=>fullView(true);$('#focus').onclick=()=>{const g=objects.get(selected);if(g)frame(new THREE.Box3().setFromObject(g))};
$('#rotate').onclick=()=>{if(selectionIds.size>1){rotateSelection();return}edit(r=>{if(Number(placementType(r))===3&&r.support.kind==='wall')orientRug(r,FACING[planeFor(r.support).w.facing].yaw,rugTurn(r)+Math.PI/4);else if(Number(placementType(r))===17)r.yaw+=Math.PI/2;else if(r.support.kind==='wall')r.tilt=(r.tilt||0)+Math.PI/4;else r.yaw+=Math.PI/4})};
$('#move').onclick=()=>{setEditMode('move');message('拖住家具即可移动，也可以按住“移动”按钮拖动。')};
$('#move').addEventListener('pointerdown',event=>{
 if(event.button!==0||!selected)return;event.preventDefault();setEditMode('move');
 const r=records.find(r=>r.id===selected),g=objects.get(selected);if(!r||!g)return;
 if(selectionIds.size>1){beginMultiDrag(event,selected,true);return}
 const projected=g.position.clone().project(camera),rect=renderer.domElement.getBoundingClientRect();
 drag={id:selected,before:clone(records),offset:new THREE.Vector3(),wallOffset:[0,0],client:[event.clientX,event.clientY],anchor:[rect.left+(projected.x*.5+.5)*rect.width,rect.top+(.5-projected.y*.5)*rect.height],fromButton:true,moved:false};
 orbit.enabled=false;event.currentTarget.setPointerCapture(event.pointerId);
});
$('#move').addEventListener('pointermove',event=>{if(drag?.fromButton)moveDrag(event)});
$('#move').addEventListener('pointerup',event=>{if(drag?.fromButton)endDrag(event)});
$('#move').addEventListener('pointercancel',()=>{if(drag?.fromButton){drag=null;orbit.enabled=true;discardMoveDraft()}});
let explodingModule=false;
$('#explodeModule').onclick=async()=>{
 const record=records.find(r=>r.id===selected),definition=record&&entry(record.skuId);
 if(explodingModule||!definition?.module||record.partArtId||observing()||sceneContext?.view||blackboxRuntime.phoneActive||pending)return;
 if(moveDraft.invalid){message('请先完成或取消本次移动。',true);return}
 const button=$('#explodeModule'),group=objects.get(record.id),version=epoch;
 const before=clone(records),snapshot=JSON.stringify(before);
 let committed=false;
 try{
  explodingModule=true;button.disabled=true;
  const children=new Map();
  for(const member of definition.module.members){
   const child=moduleMemberRecord(record,definition,group,member,entry(member.skuId));
   if(!child)continue;
   if(child.support.kind==='floor'&&entry(child.skuId).placement==='wall'){
    const layer=supportLayer(house,child.support.layerId),point=new THREE.Vector3(...child.position);
    let closest=.15;
    for(const wall of layer?.walls||[]){
     const support={kind:'wall',layerId:layer.id,wallId:wall.id},plane=planeFor(support);
     const delta=point.clone().sub(plane.origin),distance=Math.abs(delta.dot(plane.n));
     const col=Math.floor(delta.dot(plane.t)/.3),row=Math.floor(delta.y/.3);
     if(distance<closest&&wall.cells?.some(([u,v])=>u===col&&v===row)){child.support=support;closest=distance}
    }
   }
   const object=await makeObject(child.skuId,child);
   object.userData.recordId=child.id;applyPose(child,object);children.set(member.key,{child,object});
  }
  if(!children.size)throw Error('当前模块没有可拆出的成员');
  if(epoch!==version||selected!==record.id||observing()||pending||sceneContext?.view||blackboxRuntime.phoneActive||JSON.stringify(records)!==snapshot)return;
  const external=records.filter(r=>r.support.parentId===record.id).map(r=>{
   const part=definition.parts[r.support.partIndex??0],parent=children.get(part?.memberKey);
   if(!parent)throw Error('找不到摆件对应的承载成员');
   return [r,parent];
  });
  committed=true;scene.remove(group);objects.delete(record.id);
  records=records.filter(r=>r!==record);
  for(const {child,object} of children.values()){records.push(child);objects.set(child.id,object);scene.add(object)}
  surfaces.invalidate();
  function link(child,parent){
   const pos=new THREE.Vector3(...child.position);
   child.support=surfaces.findSupport(parent.child.id,pos)||{kind:'assembly',layerId:parent.child.support.layerId,parentId:parent.child.id,localPosition:parent.object.worldToLocal(pos).toArray(),localYaw:child.yaw-parent.child.yaw,localScale:child.scale/parent.child.scale};
   surfaces.remember(child);
  }
  for(const member of definition.module.members){
   const part=children.get(member.key),parent=children.get(member.parentKey);
   if(!part)continue;
   if(parent)link(part.child,parent);
   else if(record.support.parentId)surfaces.remember(part.child);
  }
  for(const [child,parent] of external)link(child,parent);
  select(null);visibility();finishGesture(before);message('已炸开为 '+children.size+' 件家具，可单独编辑或撤销。');
 }catch(error){
  if(committed&&version===epoch){await restore(before);save()}
  message('炸开模块失败：'+error.message,true);
 }finally{explodingModule=false;button.disabled=false}
};
$('#editAsset').onclick=async()=>{const r=records.find(r=>r.id===selected);if(!r||!await saveBeforeEditor())return;const mod=!r.partArtId&&entry(r.skuId).module;if(mod){const back=new URL(location.href);back.searchParams.set('selected',r.id);back.searchParams.set('fromEditor','1');back.searchParams.set('house',house.id);if(sceneContext)back.searchParams.set('resume','1');location.href='./module-editor.html?'+new URLSearchParams({module:mod.id,layout:mod.layoutId,back:back.pathname+back.search});return}openAssetEditor('./asset-editor.html?'+new URLSearchParams({art:String(r.partArtId??entry(r.skuId).root),sku:String(skuForRecord(data,r)?.id||r.skuId),theme,selected:r.id,house:house.id,...(sceneContext?{npcHome:previewParams.get('npcHome')||'',sample:previewParams.get('sample')||'',set:previewParams.get('set')||'',resume:'1',mode:'edit'}:{})}))};
$('#fenceOtherEnd').onclick=()=>{fenceSign*=-1;positionFenceButtons()};
for(const [id,turn] of fenceDirections)$(id).onclick=()=>extendFence(fenceSign,turn);
$('#duplicate').onclick=()=>{if(selectionIds.size>1){startGroupCopy();return}if(moveDraft.invalid){message('请先将家具移动到有效位置。',true);return}const r=records.find(r=>r.id===selected);if(!r)return;if(isFence(r)&&fenceConfig(r)){extendFence();return}const e=placementEntry(r.skuId,r);arm(r.skuId,null,{scale:r.scale,yaw:Number(placementType(r))===3?rugTurn(r):r.yaw,tilt:r.tilt||0,appearanceArtId:r.appearanceArtId,partArtId:r.partArtId,partScale:r.partScale,excludedParts:r.excludedParts,interactions:clone(r.interactions||{})});message('正在复制「'+e.name+'」，点击'+(placementKind(e)==='door'?'墙面（嵌入并开洞）、地面或家具承载面':e.placement==='wall'?'墙面':'地面或家具承载面')+'放下副本。Esc 取消。')};
$('#stackAbove').onclick=stackAbove;
$('#confirm').onclick=()=>{if(!placementStatus.valid)return;setEditMode(null);save();select(null);message('已确认摆放。点击家具可再次编辑。')};
$('#remove').onclick=()=>{if(!selected)return;discardMoveDraft();setEditMode(null);checkpoint();const removed=selectionFamily(records,selectionIds).ids;for(const id of removed){if(objects.has(id))scene.remove(objects.get(id));objects.delete(id)}records=records.filter(r=>!removed.has(r.id));select(null);save();message('家具及其台面上的摆件已删除，可使用撤销恢复。')};
$('#undo').onclick=async()=>{if(moveDraft.active){discardMoveDraft();message('已取消本次移动。');return}const items=undo.pop();if(items){if(items.blackboxSnapshot){await restoreBlackboxSnapshot(items.blackboxSnapshot);return}if(!Array.isArray(items)){finishes=items.finishes||{};buildHouse();await restore(items.items)}else await restore(items);save();message('已撤销上一步。')}$('#undo').disabled=!undo.length};$('#save').onclick=async()=>{if(save(true)&&roomAutosave)await roomAutosave.saveExplicitly()};
$('#export').onclick=async()=>{
 if(!house)return;
 const button=$('#export');
 button.disabled=true;button.textContent='正在导出…';
 try{
  surfaces.follow(applyPose);
  const layout=currentSourceLayout();
  await downloadUELayout({layout,entries,data,name:$('#title').textContent||house.name});
  message('已导出布局状态，布局JSON可直接写入Excel，包内附格式说明。');
 }catch(error){message(error.message,true)}finally{button.disabled=false;button.textContent='导出布局'}
};$('#back').href='./?theme='+encodeURIComponent(theme);
async function init(){const [r,h]=await Promise.all([fetch('/api/data').then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);return d}),fetchHouses()]);data=r;
 if(formPreview?.sampleRow){
  const proposed=formPreview.sampleRow,rows=data.tables['样板间表'].rows;
  if(proposed.id!==Number(previewParams.get('sample')))throw Error('预览记录不一致');
  const index=rows.findIndex(row=>row.id===proposed.id);
  if(index<0)rows.push(proposed);else rows[index]=proposed;
 }
 const preview=await requestHouseSetPreview(previewParams);sceneContext=previewParams.has('guide')?tutorialContext(data,previewParams):createShowroomContext({data,params:previewParams,preview,getSource:currentSourceLayout,getPreview:currentPreview,getRecords:()=>moveDraft.committed(records),placementType,message,trimRecord:createSetTrimRecord});const appearanceResponse=await fetch('./appearance-presets.json');if(!appearanceResponse.ok)throw Error('读取外观配置失败');const appearanceDocument=await appearanceResponse.json();if(appearanceDocument.schema!=='senbox-fixed-appearances/v1'||!Array.isArray(appearanceDocument.presets))throw Error('外观配置格式无效');appearancePresets=[...appearanceDocument.presets,...houseSetPresets(data)];entries=allEntries();catalog=reviewLanding?null:createCatalogUI({data,entries,initialTheme:theme,onPlace:arm,beforeEdit:saveBeforeEditor,openAssetEditor,getHouse:()=>house?.id,onMaterialChange:()=>{roomMaterials.invalidate();buildHouse();sceneWork.invalidate()},showUnreviewed:reviewDisplay.enabled,getPending:()=>pending?.skuId,getAppearances:availableAppearances,getAppearance:()=>appearanceId,onAppearance:applyAppearance,onDomainChange:()=>{cancel();select(null)}});houses=enabledHouses(h.houses);if(!houses.length)throw Error('户型库为空');houseChoices();let preferred=h.active;try{preferred=localStorage.getItem('senbox-showroom-active:'+theme)||preferred}catch{}if(editorPreview){
 const explicit=previewParams.get('house'),selected=previewParams.get('selected');
 if(explicit&&houses.some(h=>h.id===explicit))preferred=explicit;
 else if(selected)for(const h of houses){try{const saved=readLocalLayout(`senbox-showroom-v1:realistic:${theme}:${h.id}`);if(saved?.items?.some(r=>r.id===selected)){preferred=h.id;break}}catch{}}
 }
 if(sceneContext)preferred=sceneContext.houseKey;else if(previewParams.get('house')&&houses.some(h=>h.id===previewParams.get('house')))preferred=previewParams.get('house');await choose(houses.some(x=>x.id===preferred)?preferred:houses[0].id);stage.dataset.houseSource=h.houseSource;if(!reviewLanding)void syncHouses().catch(e=>{stage.dataset.houseSync='fallback';console.warn('户型后台同步失败',e)})}

appearancePicker=createAppearancePicker({
 selection:()=>{
  if(!selected||selectionIds.size>1||pending||observing()||sceneContext?.view||blackboxRuntime.phoneActive)return null;
  const record=records.find(item=>item.id===selected);
  return record&&objects.has(record.id)?{record,entry:entry(record.skuId),models:data.models}:null;
 },
 disabled:()=>placing||!!drag||moveDraft.active,
 report:message,
 async change(record,variant){
  const isStair=!!entry(record.skuId).stairStyles;
  if(isStair&&records.some(r=>r.support?.parentId===record.id)){message('请先移开楼梯上的摆件，再更换样式。',true);return}
  const version=epoch,previous=objects.get(record.id),before=clone(records);
  const replacement={...record};
  if(entry(record.skuId).appearanceStyles?.replaceRootOnly){
   if(record.partArtId!=null)replacement.partArtId=variant.artId;
   else if(variant.artId===entry(record.skuId).root)delete replacement.appearanceArtId;
   else replacement.appearanceArtId=variant.artId;
  }else if(variant.artId===entry(record.skuId).root)delete replacement.partArtId;
  else replacement.partArtId=variant.artId;
  placing=true;appearancePicker.refresh();
  try{
   const object=await makeObject(record.skuId,replacement);
   if(epoch!==version||selected!==record.id||objects.get(record.id)!==previous||JSON.stringify(before)!==JSON.stringify(records))return;
   applyPose(replacement,object);
   if(isStair||entry(record.skuId).appearanceStyles?.kind==='size'){const check=assessPlacement(replacement,object);if(!check.valid){message(check.reason,true);return}}
   object.userData.recordId=record.id;object.visible=previous.visible;
   scene.remove(previous);scene.add(object);objects.set(record.id,object);
   records[records.indexOf(record)]=replacement;
   surfaces.invalidate();visibility();renderObjects();finishGesture(before);
   message('已切换为'+variant.name+'，可撤销。');
  }finally{placing=false;refreshSelection()}
 }
});

furnitureMode=createFurnitureMode({host:document.querySelector('header .actions'),
 editTargets:['.library','#undo','#save','#furnitureActions','#houseDialog','#itemDetail','#blackboxDesign','#blackboxShellEdit'],
 beforeChange:()=>{
  if(placing||stackBusy||drag){message('请先结束当前拖动或等待放置完成，再切换模式。',true);return false}
  if(blackboxRuntime.shellEditing){message('请先退出外壳操作，再切换模式。',true);return false}
  cancel();select(null);setEditMode(null);return true;
 },onChange:value=>{placementTools?.refresh();sceneWork.invalidate();message(value?'观察模式：点击家具可开合柜门、抽屉；拖动只旋转视角。':'编辑模式：点击选择家具，可移动、旋转；不会触发开合。')}
});
placementTools=createPlacementTools({
 scene,camera,canvas:renderer.domElement,orbit,state:placementToolState,
 setRoomTool:tool=>setEditMode(tool==='move'?'move':null),
 focus:focusPlacementSelection,undo:()=>$('#undo').click(),
 rotateStep:()=>$('#rotate').click(),move:()=>$('#move').click(),
 setAngle(degrees){
  if(!placementToolState().rotate)return '';
  const angle=THREE.MathUtils.degToRad(THREE.MathUtils.euclideanModulo(degrees+180,360)-180);
  return previewInstanceChange(r=>setInstanceAngle(r,angle))||commitInstanceChange();
 },
 setScale(percent){
  if(!placementToolState().scale)return '';
  if(percent<5||percent>1000)return '缩放须在 5% 至 1000% 之间。';
  return previewInstanceChange(r=>{r.scale=percent/100})||commitInstanceChange();
 },
 begin:startInstanceGesture,update:updateInstanceGesture,
 end(){instanceGesture=null;return commitInstanceChange()},
 cancel(){instanceGesture=null;discardMoveDraft();return ''},
 invalidate:()=>sceneWork.invalidate()
});
quickReview=createQuickReview({
 scene,camera,orbit,canvas:renderer.domElement,stage,frame,resize:resizeViewport,
 invalidate:()=>{sceneWork.invalidate();renderer.shadowMap.needsUpdate=true},
 getData:()=>data,getEntries:()=>entries,themeId:previewParams.get('theme'),
 canEdit:()=>roomReady&&!editorPreview&&!observing()&&!sceneContext?.view&&previewParams.get('mode')!=='view'&&!blackboxRuntime.phoneActive&&!blackboxRuntime.shellEditing&&!placing,
 onEnter:()=>{cancel();select(null);$('#sceneSettings').hidden=true},
 onExit:()=>{
  if(reviewLanding){const normal=new URL(location.href);normal.searchParams.delete('review');normal.searchParams.delete('reviewSku');location.replace(normal.href);return}
  visibility();placementTools.refresh();sceneWork.invalidate();
 },
 async loadPreview(definition,record){
  const raw=(await sourceForArt(definition.root)).clone(true);
  const model=data.models[String(definition.root)];
  const instance=record?objects.get(record.id):null;
  let transform;
  if(instance){
   transform={position:instance.getWorldPosition(new THREE.Vector3()),quaternion:instance.getWorldQuaternion(new THREE.Quaternion())};
  }else{
   transform=reviewMount(house,model,roofSurfaces.definitions(),activeLevel,objects.values());
  }
  return {raw,instance,transform,model:{...model,floorGrid:floorGridForArt(data,definition.root)}};
 },
 refreshArt:artId=>refreshEditedArt(artId,{preserveRoom:true}),
 openAdvanced:definition=>openAssetEditor('./asset-editor.html?'+new URLSearchParams({
  art:definition.root,sku:definition.id,theme,house:house.id,quickDraft:'1'
 }))
});
$('#retryRoomLoad').onclick=()=>location.reload();
setRoomReady(false);
animate();
init().then(async()=>{if(!roomReady){if(formPreview)formPreview.finishSamplePreview(null,'样板间有模型未载入，请重试。');return}if(formPreview){formPreview.finishSamplePreview(currentPreview());return}furnitureMode.enable({readOnly:!!sceneContext?.view});if(!editorPreview&&previewParams.get('mode')==='view')furnitureMode.set(true);if(sceneContext?.mount){
 document.getElementById('saveStatus').hidden=true;
 sceneContext.mount({
  async grant(items){
   const prepared=[];
   for(const r of items){
    const g=await makeObject(r.skuId,r);
    g.userData.recordId=r.id;applyPose(r,g);prepared.push([r,g]);
   }
   const before=records.slice();
   try{
    for(const [r,g] of prepared){records.push(r);objects.set(r.id,g);scene.add(g)}
    wallOpenings.update(true);visibility();renderObjects();
   }catch(error){
    records=before;
    for(const [r,g] of prepared){scene.remove(g);objects.delete(r.id)}
    wallOpenings.update(true);visibility();renderObjects();throw error;
   }
  },
  arrange(items){
   for(const r of items)if(!objects.has(r.id))throw Error('家具模型尚未载入，请重新进入新手房');
   records=items;
   for(const r of records)applyPose(r,objects.get(r.id));
   wallOpenings.update(true);visibility();renderObjects();
  },
  async reset(){await restore([]);wallOpenings.update(true);visibility();renderObjects()},report:message
 });
}quickReview.updateQueue();placementTools.refresh();
 if((previewParams.get('review')==='1'||previewParams.has('reviewSku'))&&!editorPreview&&!formPreview)quickReview.enter(previewParams.get('reviewSku'));
 if(previewParams.get('phone')==='1'&&blackboxRuntime.active)blackboxRuntime.requestPhone();if(previewParams.has('setPreview'))connectHouseSetPreview({params:previewParams,context:sceneContext,refresh:async()=>{const position=camera.position.clone(),target=orbit.target.clone();await choose(sceneContext.houseKey);camera.position.copy(position);orbit.target.copy(target);orbit.update();sceneWork.invalidate();}});if(!reviewLanding&&!editorPreview&&!sceneContext)await installMagicRoofSet({params:previewParams,house,records,objects,makeObject,applyPose,attach,scene,checkpoint,visibility,select,save,frame,message,roofSurfaces});if(editorPreview){installEditorPreview({getTrimProfile:activeTrimProfile,params:previewParams,data,objects,records,scene,camera,orbit,renderer,surfaces,applyPose,attach,house,frame,fullView,onPlacementDraft:(id,buildid)=>{const art=data.tables['美术资源表'].rows.find(a=>a.id===id);if(art)art.buildid=buildid;const model=data.models[String(id)],rule=data.tables['摆放分类表'].rows.find(r=>Number(r.id)===Number(buildid));if(model)model.wallOperation=rule?.artused===1?rule.walloperation||'none':'none';for(const e of entries)if(e.root===id){e.art.buildid=buildid;e.placement=placementKindFor(buildid)==='wall'?'wall':'floor';if(buildid!==12)e.fence=null}}});return}const id=new URLSearchParams(location.search).get('selected');if(!restoreEditorView()&&records.some(r=>r.id===id)&&objects.has(id)){frame(new THREE.Box3().setFromObject(objects.get(id)))}}).catch(e=>{if(formPreview){formPreview.finishSamplePreview(null,e.message);return}message(e.message,true);$('#saveStatus').textContent='载入失败';stage.dataset.status='error';if(editorPreview)parent.postMessage({type:'senbox-editor-preview-result',action:'error',message:e.message},location.origin)});
