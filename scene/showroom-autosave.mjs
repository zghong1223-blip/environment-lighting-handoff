import {layoutDigest} from './layout-digest.mjs';
import {layoutForExport} from './appearance-layout.mjs';
import {decodeLayoutState} from './layout-state.mjs';
import {decodeSimpleLayout,restoreCompactParts} from './showroom-v3.mjs';

export function restoresRetiredBase(row,draft,data){
 if(!row.layoutdata||!Array.isArray(draft?.items))return false;
 const shared=JSON.parse(row.layoutdata);
 if(shared.version!==3)return false;
 const delta=new Map();
 for(const [items,sign] of [[draft.items,1],[shared.items,-1]]){
  for(const {skuId} of items)delta.set(skuId,(delta.get(skuId)||0)+sign);
 }
 const retired=new Set(),groups=[];
 for(const sku of data.tables['SKU表'].rows){
  const change=delta.get(sku.id);
  if(change>0&&Number(sku.isdeleted)===1&&!sku.artgroup){
   for(const id of JSON.parse(sku.artid||'[]'))retired.add(id);
  }else if(change<0&&sku.artgroup)groups.push(JSON.parse(sku.artgroup));
 }
 return groups.some(g=>g?.items?.length>1&&retired.has(g.rootArtId));
}

export async function readSharedLayout(row,house,data){
 const layout=JSON.parse(row.layoutdata);
 if(layout.version!==3)return decodeLayoutState(layout,row.themeid||1,house.id);
 const editor=JSON.parse(row.extradata||'null');
 const hash=await layoutDigest(row.layoutdata);
 const saved=editor?.schema==='senbox-showroom-editor/v1'&&editor.layoutSha256===hash
   ?decodeLayoutState(editor.layout,row.themeid||1,house.id,layout,data)
   :decodeSimpleLayout(layout,{house,data,theme:row.themeid||1});
 return restoreCompactParts(saved,data);
}

export function matchingSample(data,theme,house){
 const template=data.tables['户型表'].rows.find(r=>JSON.parse(r.housedata).id.replace(/^local-/,'')===house.id);
 const matches=data.tables['样板间表'].rows.filter(r=>r.houseid===template?.id&&String(r.themeid)===String(theme)&&Number(r.isdeleted||0)!==1);
 return matches.length===1?matches[0]:null;
}
async function post(url,body){
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();
 if(!response.ok)throw Object.assign(Error(result.error||'共享表保存失败'),{status:response.status});
 return result;
}
let database;
async function drafts(mode,action){
 database??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('senbox-showroom-drafts',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('samples');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 }).catch(error=>{database=null;throw error});
 const db=await database;
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('samples',mode),req=action(tx.objectStore('samples'));
  tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
export function createSampleAutosave(data,row,house,status,table='样板间表',getPreview){
 const tables=[table,'主题表','户型表'];
 const npc=table==='NPC样板间表';
 const storageKey='senbox-sample-save:realistic:'+(npc?'npc:':'')+row.id;
 const expected=Object.fromEntries(tables.map(n=>[n,data.tables[n].sha256]));
 const localKey=npc?null:'senbox-showroom-v1:realistic:'+row.themeid+':'+house.id;
 const version=()=>JSON.parse(row.extradata||'null')?.layoutSha256||row.layoutdata;
 const returnKey=storageKey+':editor-return';
 const conflictText='共享样板间已有其他修改。可继续编辑家具，点击保存可选择是否用当前草稿更新 share。';
 let conflict=false;
 let pending=null,active=null,timer,last='',durable=Promise.resolve(false);
 function stage(layout,refreshPreview=false){
  const raw=JSON.stringify(layout);
  if(raw===last&&!pending&&!refreshPreview)return;
  if(pending?.raw!==raw){
   pending={raw,version:pending?.version??version(),baseExtra:pending?pending.baseExtra:row.extradata,savedAt:new Date().toISOString(),refreshPreview};
   const item=pending;durable=drafts('readwrite',s=>s.put(item,storageKey)).then(()=>true,()=>false);
  }else if(refreshPreview)pending.refreshPreview=true;
  status('正在自动保存到样板间…');
  clearTimeout(timer);timer=setTimeout(()=>void flush(),350);
 }
 async function write(){
  while(pending){
   const item=pending;
   const layout=JSON.parse(item.raw);
   if(!npc&&restoresRetiredBase(row,layout,data))throw Error('共享布局已将下架单品换成组合，请重新打开样板间。');
   const doc=await post('/api/layout-state',{layout:layoutForExport({...layout,house:house.doc},data),format:3});
   const patch={layoutdata:JSON.stringify(doc.layout),extradata:JSON.stringify(doc.editor)};
   if((conflict||item.version!==version()||item.baseExtra!==undefined&&item.baseExtra!==row.extradata)&&(patch.layoutdata!==row.layoutdata||patch.extradata!==row.extradata)){
    conflict=true;throw Error(conflictText);
   }
   if(pending!==item)continue;
   const layoutChanged=patch.layoutdata!==row.layoutdata||patch.extradata!==row.extradata;
   if(!npc&&getPreview&&(layoutChanged||item.refreshPreview||!row.previewimage))patch.previewimage=getPreview();
   if(layoutChanged||('previewimage' in patch&&patch.previewimage!==row.previewimage)){
    const body={id:row.id,patches:{[table]:patch},expected};
    let result;
    try{result=await post('/api/showroom-tables',body)}catch(error){
     if(error.status!==409)throw error;
     const latest=(await (await fetch('/api/data')).json()).tables;
     const remote=latest[table].rows.find(r=>r.id===row.id);
     if(!remote||remote.houseid!==row.houseid||remote.themeid!==row.themeid||Number(remote.isdeleted)===1)throw error;
     const changed=remote.layoutdata!==row.layoutdata||remote.extradata!==row.extradata;
     for(const n of tables)expected[n]=latest[n].sha256;
     if(changed){
      Object.assign(row,remote);
      if(patch.layoutdata!==remote.layoutdata||patch.extradata!==remote.extradata){conflict=true;throw Error(conflictText)}
      result=patch.previewimage&&patch.previewimage!==remote.previewimage?await post('/api/showroom-tables',body):{sha256:expected};
     }else result=await post('/api/showroom-tables',body);
    }
    for(const n of tables){expected[n]=result.sha256[n];data.tables[n].sha256=result.sha256[n]}
   }
   Object.assign(row,patch);last=item.raw;conflict=false;
   const writtenVersion=version();
   // Retain exact instance IDs and world poses for the return from the item editor.
   try{
    await drafts('readwrite',s=>s.put({raw:item.raw,version:writtenVersion,savedAt:item.savedAt},storageKey+':saved'));
    const local=JSON.parse(localStorage.getItem(localKey)||'null');
    if(localKey&&local?.savedAt===item.savedAt)localStorage.setItem(localKey,JSON.stringify({...local,sharedVersion:writtenVersion}));
   }catch{}
   if(pending===item){pending=null}
   else {pending.version=writtenVersion;pending.baseExtra=row.extradata}
   try{
    const db=await database;await new Promise(resolve=>{
     const tx=db.transaction('samples','readwrite'),store=tx.objectStore('samples');
     const request=store.get(storageKey);request.onsuccess=()=>{
      if(request.result?.savedAt===item.savedAt)store.delete(storageKey);
      else if(pending&&request.result?.savedAt===pending.savedAt)store.put(pending,storageKey);
     };
     tx.oncomplete=tx.onabort=tx.onerror=resolve;
    });
   }catch{}
  }
  status('已自动保存到 share《'+(npc?table:'图鉴样板间表')+'》');return true;
 }
 function flush(){
  clearTimeout(timer);
  if(active)return active;
  if(!pending)return Promise.resolve(true);
  active=write().catch(async error=>{status('共享表未保存 · '+error.message+(await durable?'（草稿已保留）':''));return false}).finally(()=>{active=null});
  return active;
 }
 async function saveExplicitly(){
  if(await flush())return true;
  if(!conflict||!pending)return false;
  let latest;
  try{
   const response=await fetch('/api/data');
   if(!response.ok)throw Error('HTTP '+response.status);
   latest=(await response.json()).tables;
  }catch(error){status('无法读取共享版 · '+error.message);return false}
  const remote=latest[table].rows.find(r=>r.id===row.id);
  if(!remote||remote.houseid!==row.houseid||remote.themeid!==row.themeid||Number(remote.isdeleted)===1){
   status('样板间关联已变更，请从样板间列表重新打开。');return false;
  }
  if(!pending)return true;
  if(!window.confirm('共享样板间已有新版。用当前看到的摆放覆盖共享版吗？取消会保留本机草稿。'))return false;
  Object.assign(row,remote);
  for(const n of tables)expected[n]=latest[n].sha256;
  pending={...pending,version:version(),baseExtra:row.extradata};conflict=false;
  return flush();
 }
 async function beforeEditor(){
  if(await flush())return true;
  if(!pending)return false;
  // Keep the exact layout and its original base version across this tab's editor round trip.
  try{sessionStorage.setItem(returnKey,JSON.stringify(pending));return true}catch{return await durable}
 }
 return {stage,flush,beforeEditor,saveExplicitly,version,baseline(layout){last=JSON.stringify(layout)},async restorePending(fromEditor=false){
  let value;try{value=await drafts('readonly',s=>s.get(storageKey))}catch{}
  try{
   const handoff=JSON.parse(sessionStorage.getItem(returnKey)||'null');
   if(fromEditor&&handoff?.raw&&JSON.parse(handoff.raw).houseId===house.id)value=handoff;
   sessionStorage.removeItem(returnKey);
  }catch{}
  if(!value?.raw)return null;
  const layout=JSON.parse(value.raw);
  if(layout.houseId!==house.id)return null;
  if(!npc&&restoresRetiredBase(row,layout,data))return null;
  if(!JSON.parse(row.extradata||'null')?.layoutSha256&&value.version===expected[table])value.version=version();
  pending=value;durable=drafts('readwrite',s=>s.put(value,storageKey)).then(()=>true,()=>false);return layout;
 },async savedLayout(localTime){
  let value;try{value=await drafts('readonly',s=>s.get(storageKey+':saved'))}catch{return null}
  if(!value||value.version!==version()||localTime&&localTime>value.savedAt)return null;
  const layout=JSON.parse(value.raw);
  return !npc&&restoresRetiredBase(row,layout,data)?null:layout;
 }};
}
