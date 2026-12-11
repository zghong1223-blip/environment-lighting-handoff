import {roofDefinitions} from './showroom-roof.js';
import {platformWall,platformWallAt} from './platform-wall.mjs';
import {placementKindFor} from './asset-placement.mjs';
import {Euler,Vector3} from 'three';

// Older compact layouts stored detached accessories at their final world pose,
// omitting unit artScale and the link back to their supporting furniture.
export function restoreCompactParts(saved,data){
 const skus=new Map(data.tables['SKU表'].rows.map(row=>[row.id,row]));
 for(const record of saved.items){
  if(record.partArtId!=null)delete record.excludedParts;
 }
 for(const record of saved.items){
  if(!record.preserveFinalPose||record.support?.kind!=='floor')continue;
  const sku=skus.get(record.skuId);
  if(!sku?.artgroup)continue;
  const group=JSON.parse(sku.artgroup);
  if(!Array.isArray(group?.items)||group.items.length<2)continue;
  const visible=group.items.filter((_,i)=>!record.excludedParts?.includes(i));
  const part=record.partArtId!=null?group.items.find(p=>p.artid===record.partArtId):visible.length===1?visible[0]:null;
  if(!part||part.artid===group.rootArtId)continue;
  const index=group.items.indexOf(part);
  const parents=saved.items.filter(parent=>{
   if(parent===record||parent.skuId!==record.skuId||parent.support?.layerId!==record.support.layerId||!parent.excludedParts?.includes(index))return false;
   if(!group.items.some((p,i)=>p.artid===group.rootArtId&&!parent.excludedParts.includes(i)))return false;
   const [x,y,z]=part.position;
   const offset=new Vector3(x,z,y).multiplyScalar(parent.scale??1).applyEuler(new Euler(parent.roll||0,parent.yaw||0,parent.tilt||0,'YXZ'));
   const delta=offset.add(new Vector3(...parent.position)).sub(new Vector3(...record.position));
   // The legacy placement tool snapped horizontal positions to a 15 cm grid.
   return Math.abs(delta.x)<=.0751&&Math.abs(delta.z)<=.0751&&Math.abs(delta.y)<=.015;
  });
  if(parents.length!==1)continue;
  record.partArtId=part.artid;
  record.partScale??=part.scale||[1,1,1];
  delete record.excludedParts;
  record.support={kind:'assembly',parentId:parents[0].id,layerId:record.support.layerId};
 }
 return saved;
}

function sourceWallIndices(template, house, layer, wall){
 const facing={'+Z':[[0,1],[1,0]],'-Z':[[0,-1],[-1,0]],'+X':[[1,0],[0,-1]],'-X':[[-1,0],[0,1]]}[wall.facing];
 const [normal,tangent]=facing,offset=house.doc.templateOriginCm||[0,0];
 const origin=wall.originGrid.map((value,axis)=>value*30-normal[axis]*15+offset[axis]);
 const span=wall.spanGrid||[Math.min(...wall.cells.map(cell=>cell[0])),Math.max(...wall.cells.map(cell=>cell[0]))+1];
 const varying=tangent[0]?0:1,fixed=1-varying;
 const ends=span.map(value=>origin[varying]+tangent[varying]*value*30);
 return template.walls.flatMap((solid,index)=>{
  if(solid.role==='slab_wrap')return [];
  const vertical=solid.base_z<layer.elevation/10+(house.doc.wallHeight||3300)/10&&solid.base_z+solid.height>layer.elevation/10-30;
  const covered=[solid.start,solid.end].every(point=>Math.abs(point[fixed]-origin[fixed])<.001&&point[varying]>=Math.min(...ends)-.001&&point[varying]<=Math.max(...ends)+.001);
  return vertical&&covered?[index]:[];
 });
}

function closestSupport(position, kind, house){
 const layers=house.doc.layers;
 if(kind==='roof'){
  const roof=roofDefinitions(house)[0];
  if(roof)return {kind:'roof',layerId:roof.layerId,roofId:roof.id};
 }
 if(kind==='wall'){
  const candidates=layers.flatMap(layer=>(layer.walls||[]).map(wall=>{
   const [normal,tangent]={'+Z':[[0,1],[1,0]],'-Z':[[0,-1],[-1,0]],'+X':[[1,0],[0,-1]],'-X':[[-1,0],[0,1]]}[wall.facing];
   const horizontal=[position[0]-wall.originGrid[0]*.3,position[2]-wall.originGrid[1]*.3];
   const u=(horizontal[0]*tangent[0]+horizontal[1]*tangent[1])/.3;
   const span=wall.spanGrid||[Math.min(...wall.cells.map(cell=>cell[0])),Math.max(...wall.cells.map(cell=>cell[0]))+1];
   const outside=Math.max(span[0]-u,0,u-span[1])*.3;
   const vertical=Math.max(layer.elevation/1000-position[1],0,position[1]-layer.elevation/1000-(house.doc.wallHeight||3300)/1000);
   return {layerId:layer.id,wallId:wall.id,cornerEndpoint:Math.abs(u-span[0])<Math.abs(u-span[1])?0:1,distance:Math.hypot(horizontal[0]*normal[0]+horizontal[1]*normal[1],outside,vertical)};
  })).sort((a,b)=>a.distance-b.distance);
  if(candidates.length){const {distance,...support}=candidates[0];return {kind:'wall',...support}}
 }
 const floor=layers.filter(layer=>!layer.walls).sort((a,b)=>Math.abs(a.elevation/1000-position[1])-Math.abs(b.elevation/1000-position[1]))[0];
 return {kind:'floor',layerId:floor.id};
}

export function decodeSimpleLayout(layout,{house,data,theme}){
 const template=JSON.parse(data.tables['户型表'].rows.find(row=>row.id===layout.houseId).housedata);
 const skus=new Map(data.tables['SKU表'].rows.map(row=>[row.id,row]));
 const arts=new Map(data.tables['美术资源表'].rows.map(row=>[row.id,row]));
 const items=layout.items.map(item=>{
  const sku=skus.get(item.skuId);if(!sku)throw Error('SKU 不存在 #'+item.skuId);
  const artIds=JSON.parse(sku.artid),buildid=arts.get(artIds[0])?.buildid;
  const p=item.position,r=item.rotation||{pitch:0,yaw:0,roll:0};
  const offset=house.doc.templateOriginCm||[0,0];
  const position=[(p.x-offset[0])/100,p.z/100,(p.y-offset[1])/100];
  const record={id:crypto.randomUUID(),skuId:item.skuId,position,yaw:-r.yaw*Math.PI/180,tilt:r.pitch*Math.PI/180,roll:-r.roll*Math.PI/180,scale:item.scale??1,support:closestSupport(position,placementKindFor(buildid),house),preserveFinalPose:true};
  if(buildid===20&&!item.paintingMount&&Math.abs(record.roll)<.001&&artIds[0]!==923)record.support=closestSupport(position,'wall',house);
  if([6,11].includes(buildid)){
   // Compact wall decorations store their final pose. Resolve the matching
   // platform face before falling back to the nearest ordinary wall.
   const point=new Vector3(...position),normal=new Vector3(Math.sin(record.yaw),0,Math.cos(record.yaw));
   const side=platformWallAt(house,null,point,normal);
   if(side)record.support={kind:'wall',layerId:side.layerId,wallId:side.id};
  }
  if(item.roofMount)record.support={kind:'roof',layerId:item.roofMount.layerId,roofId:item.roofMount.roofId};
  if(item.paintingMount){
   const {mode,kind,layerId,wallId,partIndex,surfaceIndex,surfaceId}=item.paintingMount;
   record.paintingMode=mode;record.support={kind,layerId};
   if(kind==='wall')record.support.wallId=wallId;
   if(kind==='surface')Object.assign(record.support,{partIndex,surfaceIndex,surfaceId});
  }
  if(buildid===3&&item.rugMount){
   const {layerId,wallId}=item.rugMount;
   if(!platformWall(house,item.rugMount)&&!house.doc.layers.find(l=>l.id===layerId)?.walls?.some(w=>w.id===wallId))throw Error('地毯的宿主墙面与户型不一致');
   record.support={kind:'wall',layerId,wallId};
  }
  if(item.doorMount){
   const {kind,layerId,wallId}=item.doorMount;
   const layer=house.doc.layers.find(l=>l.id===layerId);
   if(!layer||(kind==='wall'&&!layer.walls?.some(w=>w.id===wallId)))throw Error('门的摆放面与当前户型不一致');
   record.support=kind==='wall'?{kind,layerId,wallId}:{kind,layerId};
  }
  if(item.mirrorY)record.cornerFrontSign=-1;
  if(item.fenceSpanM)record.fenceSpanM=item.fenceSpanM;
  const group=typeof sku.artgroup==='string'?JSON.parse(sku.artgroup):sku.artgroup;
  const styleId=item.artIds?.length===1?item.artIds[0]:null;
  const styles=group?.stairStyles??group?.appearanceStyles;
  if(styles?.replaceRootOnly&&item.artIds){
   const selected=styles.variants.find(v=>item.artIds.includes(v.artId));
   if(group.fence?.segments&&selected)record.appearanceArtId=selected.artId;
   else if(styleId!=null)record.partArtId=styleId;
   else{
    if(selected&&selected.artId!==group.rootArtId)record.appearanceArtId=selected.artId;
    record.excludedParts=group.items.flatMap((p,i)=>item.artIds.includes(p.artid)||(p.artid===group.rootArtId&&selected)?[]:[i]);
   }
  }else if(styleId!=null&&(styles?.variants?.some(v=>v.artId===styleId)||styles?.legacyArtIds?.includes(styleId))){
   if(styleId!==group.rootArtId)record.partArtId=styleId;
  }
  else if(styleId!=null&&Object.values(group?.replacesPartSkus||{}).includes(styleId)){
   record.partArtId=styleId;
  }
  else if(item.artIds){
   const parts=group?.items?.map(p=>p.artid)??artIds;
   record.excludedParts=parts.flatMap((id,index)=>item.artIds.includes(id)?[]:[index]);
  }
  if(item.artScale){record.partArtId=(item.artIds||artIds)[0];record.partScale=[item.artScale.x,item.artScale.y,item.artScale.z]}
  return record;
 });
 layout.items.forEach((item,i)=>{
  if(item.surfaceMount){
   const {parent,partIndex,surfaceIndex,surfaceId}=item.surfaceMount,host=items[parent-1];
   if(!host||host===items[i])throw Error('找不到物件的承载面宿主');
   items[i].support={kind:'surface',parentId:host.id,layerId:host.support.layerId,partIndex,surfaceIndex,surfaceId};
  }
  const mount=item.paintingMount;
  if(mount?.kind==='surface'&&items[mount.parent-1])items[i].support.parentId=items[mount.parent-1].id;
 });
 if(layout.edgeTrim){const layer=house.doc.layers.find(layer=>layer.walls?.length);items.push({id:crypto.randomUUID(),skuId:layout.edgeTrim.skuId,position:[0,0,0],scale:1,yaw:0,support:{kind:'wall',layerId:layer.id,wallId:layer.walls[0].id,trimScope:'house'}})}
 const finishes={};
 for(const material of layout.materials||[]){
  // The editor resolves the paired return from the selected interior-wall SKU.
  if(material.target==='wallInteriorSide')continue;
  if(material.target.startsWith('floor')){
   for(const layer of house.doc.layers.filter(layer=>!layer.walls&&layer.kind!=='outdoor')){
    if(material.floorIndices.some(index=>template.floors[index]?.top_z===layer.elevation/10))finishes[material.target+':'+layer.id]=material.artId;
   }
  }else for(const layer of house.doc.layers.filter(layer=>layer.walls)){
   if(material.target==='wallExterior'){
    const lower=(layer.elevation-(house.doc.wallBaseExtension??300))/10;
    const upper=(layer.elevation+(house.doc.wallHeight||3300))/10;
    const matches=material.wallIndices.some(index=>{
     const wall=template.walls[index];
     return wall&&wall.role!=='slab_wrap'&&wall.base_z<upper&&wall.base_z+wall.height>lower;
    });
    if(matches)finishes['wallExterior:'+layer.id]=material.artId;
   }else for(const wall of layer.walls){
    if(sourceWallIndices(template,house,layer,wall).some(index=>material.wallIndices.includes(index)))finishes['wall:'+layer.id+':'+wall.id]=material.artId;
   }
  }
 }
 return {schema:'senbox-showroom/v1',theme:String(theme),houseId:house.id,items,finishes,appearanceId:layout.environmentId||null};
}
