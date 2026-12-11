import {layoutDigest} from './layout-digest.mjs';
import {restoresRetiredBase} from './showroom-autosave.mjs';
import {layoutForExport} from './appearance-layout.mjs';
import {migrateShowroomHeight,SHOWROOM_HEIGHT_POLICY} from './showroom-height-policy.mjs';
import {blackboxConfig} from './blackbox-config.mjs';
import {contextStorageKey,decodeLayoutState} from './layout-state.mjs';
import {decodeSimpleLayout,restoreCompactParts} from './showroom-v3.mjs';

async function post(url,body){
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();if(!response.ok)throw Error(result.error||'保存失败');return result;
}

export function createShowroomContext({data,params,getSource,getPreview,message,trimRecord,preview}){
 const sampleId=Number(params.get('sample')),setId=Number(params.get('set')),npcId=Number(params.get('npcHome'));
 if([sampleId,setId,npcId].filter(Boolean).length>1)throw Error('请选择一个住宅或套装');
 if(!sampleId&&!setId&&!npcId&&!preview)return null;
 const isSet=!!setId||!!preview,table=isSet?'套装表':npcId?'NPC样板间表':'样板间表';
 let row=preview?{id:0,name:preview.name,themeid:preview.themeid,houseid:preview.layout.houseId,layoutdata:JSON.stringify(preview.layout)}:data.tables[table].rows.find(r=>r.id===(isSet?setId:npcId||sampleId));
 if(!row)throw Error('所选'+(isSet?'套装':'样板间')+'不存在');
 if(!sampleId&&!row.layoutdata)throw Error('请先在管理页保存布局，再进入3D编辑');
 let previewRevision=preview?.revision;
 let houseId=Number(row.houseid);
 const houseRow=data.tables['户型表'].rows.find(h=>h.id===houseId);
 if(!houseRow)throw Error('所选方案的户型不存在');
 let houseKey=JSON.parse(houseRow.housedata).id.replace(/^local-/,'');
 const view=params.get('mode')==='view';
 const draftKey=contextStorageKey(params);
 const saveButton=document.querySelector('#save');
 saveButton.textContent=isSet?'保存套装到share':npcId?'保存到 NPC 样板间表':'保存到图鉴样板间表';
 document.body.classList.toggle('showroom-view-only',view);
 document.body.classList.toggle('set-preview-embedded',!!preview);
 for(const id of ['chooseHouse','syncHouse'])document.getElementById(id).hidden=true;
 document.getElementById('back').href='/?table='+encodeURIComponent(table);
 let saving=false;
 let environment=isSet?blackboxConfig(row.configsource,JSON.parse(houseRow.housedata)):null;
 saveButton.onclick=async()=>{
  if(view||saving)return;saving=true;saveButton.disabled=true;
  try{
   const source=getSource();
   if(isSet){
    await post('/api/house-sets',{id:row.id,create:false,name:row.name,themeid:row.themeid,houseid:houseId,cardimage:row.cardimage,remark:row.remark,layoutdata:source,configsource:environment,expected:data.tables['套装表'].sha256});
   }else{
    const document=await post('/api/layout-state',{layout:layoutForExport(source,data),format:3});
    const tables=[table,'主题表','户型表'];
    const patch={layoutdata:JSON.stringify(document.layout),extradata:JSON.stringify(document.editor)};
    if(sampleId&&getPreview)patch.previewimage=getPreview();
    await post('/api/showroom-tables',{id:row.id,patches:{[table]:patch},expected:Object.fromEntries(tables.map(name=>[name,data.tables[name].sha256]))});
   }
   const latest=await fetch('/api/data').then(r=>r.json());
   for(const name of [table,'主题表','户型表'])data.tables[name]=latest.tables[name];
   row=data.tables[table].rows.find(r=>r.id===row.id);
   message('已保存到share《'+table+'》。');document.querySelector('#saveStatus').textContent='已保存到共享表格';return {saved:true};
  }catch(error){message(error.message,true);return {saved:false,error:error.message}}finally{saving=false;saveButton.disabled=false}
 };
 return {
  houseKey,isSet,view,table,draftKey,get name(){return npcId?row.housename:row.name},get rowId(){return row.id},get environment(){return environment},setEnvironment(value){environment=structuredClone(value)},
  get previewRevision(){return previewRevision},
  updatePreview(next){
   if(!preview)throw Error('当前不是预览上下文');
   const nextHouseId=Number(next.layout.houseId),nextHouse=data.tables['户型表'].rows.find(h=>h.id===nextHouseId);
   if(!nextHouse)throw Error('预览户型不存在');
   houseId=nextHouseId;houseKey=JSON.parse(nextHouse.housedata).id.replace(/^local-/,'');
   row.houseid=houseId;row.layoutdata=JSON.stringify(next.layout);row.name=next.name;row.themeid=next.themeid;previewRevision=next.revision;
  },
  remember(layout){if(!view)try{sessionStorage.setItem(draftKey,JSON.stringify({...layout,heightPolicy:SHOWROOM_HEIGHT_POLICY}))}catch{}},
  async load(house){
   if(house.id!==houseKey)throw Error('当前户型与方案关联不一致');
   if(params.get('resume')==='1'||params.get('editorPreview')==='1'){
    try{const draft=JSON.parse(sessionStorage.getItem(draftKey));if(draft?.houseId===house.id&&(!sampleId||!restoresRetiredBase(row,draft,data))){
     if(!draft.heightPolicy&&!sessionStorage.getItem(draftKey+':before-height3300'))sessionStorage.setItem(draftKey+':before-height3300',JSON.stringify(draft));
     return restoreCompactParts(migrateShowroomHeight(draft,house),data);
    }}catch{}
   }
   if(sampleId&&!row.layoutdata?.trim())return {items:[],finishes:{},appearanceId:null};
   const layout=JSON.parse(row.layoutdata);
   let saved;
   if(layout.version===3){
    const editor=JSON.parse(row.extradata||'null');
    const hash=await layoutDigest(row.layoutdata);
    saved=editor?.schema==='senbox-showroom-editor/v1'&&editor.layoutSha256===hash
     ?decodeLayoutState(editor.layout,row.themeid||1,house.id,layout,data)
     :decodeSimpleLayout(layout,{house,data,theme:row.themeid||1});
   }else saved=decodeLayoutState(layout,row.themeid||1,house.id);
   const items=saved.items.map(record=>{
    if(record.support?.trimScope!=='house')return record;
    const mounted=trimRecord(record.skuId);return mounted?{...mounted,id:record.id,support:{...mounted.support,...record.support}}:record;
   });
   return restoreCompactParts({...saved,items},data);
  }
 };
}
