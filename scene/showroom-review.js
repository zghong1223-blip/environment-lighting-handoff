import * as THREE from 'three';
const ids=s=>{try{return Array.isArray(s.artid)?s.artid:JSON.parse(s.artid||'[]')}catch{return []}};
export function skuForRecord(data,record){
 const rows=data?.tables?.['SKU表']?.rows||[];
 const owner=rows.find(s=>Number(s.id)===Number(record?.skuId));
 if(Number(owner?.isdeleted)===1)return owner;
 if(record?.partArtId){
  const standalone=rows.find(s=>ids(s).length===1&&Number(ids(s)[0])===Number(record.partArtId));
  if(Number(standalone?.isdeleted)===1&&owner?.artgroup){
   const group=typeof owner.artgroup==='string'?JSON.parse(owner.artgroup):owner.artgroup;
   if(group.replacesPartSkus?.[standalone.id]===record.partArtId)return owner;
  }
  if(standalone)return standalone;
 }
 return owner;
}
export function createReviewDisplay({stage,camera,getData,getEntries,getRecords,getObjects,onChange,showOverlay=()=>true}){
 const toggle=document.getElementById('showUnreviewed'),count=document.getElementById('reviewCounts'),layer=document.getElementById('reviewLabels');
 const sceneCount=document.getElementById('sceneReviewCount');
 // This is an authoring workspace: newly prelabelled assets must be visible.
 // Keep an explicit saved "hide" choice, but include drafts on first visit.
 toggle.checked=true;
 try{toggle.checked=localStorage.getItem('senbox-show-unreviewed')!=='0'}catch{}
 const pending=r=>{const sku=skuForRecord(getData(),r);return Number(sku?.isdeleted)!==1&&Number(sku?.isused??1)===0};
 const visible=r=>{const sku=skuForRecord(getData(),r);return Number(sku?.isdeleted)!==1&&(toggle.checked||Number(sku?.isused??1)!==0)};
 toggle.onchange=()=>{try{localStorage.setItem('senbox-show-unreviewed',toggle.checked?'1':'0')}catch{}onChange();refresh()};
 let last=-Infinity;
 function refresh(){
  const rows=getData()?.tables?.['SKU表']?.rows||[],drafts=rows.filter(s=>Number(s.isdeleted)!==1&&Number(s.isused??1)===0),ready=new Set(getEntries().map(e=>Number(e.id))),placed=getRecords().filter(pending);
  count.textContent=`背包待审核 ${drafts.length} 件（可预览 ${drafts.filter(s=>ready.has(Number(s.id))).length} 件） · 场景待审核 ${placed.length} 个`;
  layer.replaceChildren();
  const showPlaced=showOverlay();
  layer.hidden=sceneCount.hidden=!showPlaced;
  if(showPlaced&&toggle.checked)for(const r of placed){const tag=document.createElement('span');tag.className='review-label';tag.dataset.record=r.id;tag.textContent='待审核 · '+(skuForRecord(getData(),r)?.name||'家具');layer.append(tag)}
  sceneCount.textContent=showPlaced&&toggle.checked&&placed.length?`场景待审核 ${placed.length} 个`:'';
  last=-Infinity;
 }
 function update(now){
  if(layer.hidden||!toggle.checked||now-last<150)return;last=now;
  const rect=stage.getBoundingClientRect();
  for(const tag of layer.children){const g=getObjects().get(tag.dataset.record);tag.hidden=!g?.visible;if(tag.hidden)continue;
   const box=new THREE.Box3().setFromObject(g),p=box.getCenter(new THREE.Vector3());p.y=box.max.y;p.project(camera);
   tag.hidden=p.z< -1||p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1;
   tag.style.left=(p.x*.5+.5)*rect.width+'px';tag.style.top=(.5-p.y*.5)*rect.height+'px';
  }
 }
 return {enabled:()=>toggle.checked,pending,visible,refresh,update};
}
