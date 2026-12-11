import {blackboxConfig} from './blackbox-config.mjs';
export function contextStorageKey(params){
 if(params.get('npcHome'))return 'senbox-showroom-context:realistic:npc:'+params.get('npcHome');
 return params.get('set')?'senbox-showroom-context:realistic:set:'+params.get('set'):params.get('sample')?'senbox-showroom-context:realistic:sample:'+params.get('sample'):null;
}

export function decodeLayoutState(layout, theme, houseId, finalLayout, data) {
 if(layout.schema==='senbox-showroom/v1')return structuredClone(layout);
 if(layout.schema!=='senbox-layout-state/v2')throw Error('不支持的样板间布局版本');
 const ids=layout.items.map(()=>crypto.randomUUID());
 const items=layout.items.map(([skuId,position,rotation,scale,state],index)=>{
  const {parent,appearanceArtId,excludedParts,partArtId,partScale,cornerFrontSign,paintingMode,preserveFinalPose,fenceSpanM,...support}=state;
  if(parent!=null){if(!ids[parent-1])throw Error('承载父物件不存在');support.parentId=ids[parent-1]}
  return {id:ids[index],skuId,position:[position[0]/100,position[2]/100,position[1]/100],yaw:-rotation[2]*Math.PI/180,tilt:rotation[1]*Math.PI/180,roll:-rotation[0]*Math.PI/180,scale,support,
   ...(fenceSpanM?{fenceSpanM}:{}),...(paintingMode?{paintingMode}:{}),...(appearanceArtId?{appearanceArtId}:{}),...(preserveFinalPose?{preserveFinalPose}:{}),...(excludedParts?{excludedParts}:{}),...(partArtId?{partArtId,partScale}:{}),...(cornerFrontSign?{cornerFrontSign}:{})};
 });
 if(finalLayout?.version===3&&data){
  const skus=new Map(data.tables['SKU表'].rows.map(s=>[s.id,s]));
  let index=0;
  for(const item of items){
   if(item.support?.trimScope==='house')continue;
   const final=finalLayout.items[index++];
   if(final?.skuId!==item.skuId||!final.artIds||item.partArtId!=null)continue;
   const raw=skus.get(item.skuId)?.artgroup;
   const group=typeof raw==='string'?JSON.parse(raw):raw;
   if(!group?.appearanceStyles?.replaceRootOnly)continue;
   const chosen=group.appearanceStyles.variants.find(v=>final.artIds.includes(v.artId));
   if(chosen&&chosen.artId!==group.rootArtId)item.appearanceArtId=chosen.artId;
   item.excludedParts=group.items.flatMap((part,i)=>final.artIds.includes(part.artid)||(chosen&&part.artid===group.rootArtId)?[]:[i]);
  }
 }
 return {schema:'senbox-showroom/v1',theme:String(theme),houseId,items,finishes:structuredClone(layout.finishes||{}),appearanceId:layout.appearanceId||null};
}

export function houseSetPresets(data){
 return data.tables['套装表'].rows.flatMap(row=>{
  const house=data.tables['户型表'].rows.find(house=>house.id===row.houseid);
  if(row.layoutdata&&house){
   const template=JSON.parse(house.housedata);
   return [{id:'blackbox:'+row.id,name:row.name,icon:row.cardimage,houseIds:[template.id.replace(/^local-/,'')],setId:row.id,themeId:Number(row.themeid)||0,
    blackbox:true,layout:JSON.parse(row.layoutdata),environment:blackboxConfig(row.configsource,template)}];
  }
  if(!row.configdata)return [];
  const config=JSON.parse(row.configdata),structuralIds=new Set([config.trimSkuId,...config.roof.map(item=>item[0])].filter(Boolean));
  const replacesArtIds=data.tables['SKU表'].rows.filter(sku=>structuralIds.has(sku.id)).flatMap(sku=>JSON.parse(sku.artid));
  return [{id:'set:'+row.id,name:row.name,icon:row.cardimage,houseIds:JSON.parse(row.houseids).map(id=>id.replace(/^local-/,'')),config,setId:row.id,themeId:Number(row.themeid)||0,replacesArtIds}];
 });
}

export function materialBindings(config,house){
 const result={};
 for(const layer of house.doc.layers){
  if(!layer.walls?.length)continue;
  if(config.wallArtId)for(const wall of layer.walls)result[`wall:${layer.id}:${wall.id}`]=config.wallArtId;
  if(config.exteriorArtId)result[`wallExterior:${layer.id}`]=config.exteriorArtId;
 }
 return {...result,...config.finishes};
}

export function setRecords(config,theme,house){
 const rows=[...config.roof,...config.outdoor];
 return decodeLayoutState({schema:'senbox-layout-state/v2',items:rows},theme,house.id).items.map((record,index)=>({...record,setRole:index<config.roof.length?'roof':'outdoor'}));
}
