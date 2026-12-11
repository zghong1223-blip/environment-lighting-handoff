import {assetDimensions, initialAssetEdit, placementFor, resizedAssetEdit} from './asset-placement.mjs';
import {assetOccupancy} from './asset-occupancy.mjs';
import {suggestReviewOrientation, rotateReviewQuarter, alignReviewSupport, faceReviewCamera} from './asset-review-orientation.mjs';
import {createReviewView} from './quick-review-view.mjs';

const byId = id => document.getElementById(id);
const clone = structuredClone;
const dims = [['qrWidth',0],['qrDepth',2],['qrHeight',1]];
const editableGroups = ['qrTools','qrMeasures','qrOrientation','qrSupport','qrScope'];

export function isReviewableEntry(entry) {
  return !!entry && !entry.module && !entry.group && !entry.material && !entry.action &&
    entry.parts?.length === 1 && Number(entry.art?.arttype) === 1;
}
function tableBaseline(data) {
  return {art:data.tables['美术资源表'].sha256,sku:data.tables['SKU表'].sha256};
}
function same(a,b) {return JSON.stringify(a)===JSON.stringify(b)}

export function createQuickReview(options) {
  const {getData, getEntries, canEdit, loadPreview, refreshArt, openAdvanced, onEnter, onExit} = options;
  const panel = byId('qrPanel'), queuePane = byId('qrQueuePane'), start = byId('quickReviewOpen');
  const drafts = new Map(), skipped = new Set(), accepted = new Set();
  let active=false, busy=false, serial=0, current=null, approvedCount=0, queue=[], gestureSaved=false;
  const view=createReviewView({...options, onGestureStart(){gestureSaved=false},
    onGesture(next){if(!current?.raw || busy)return;if(!gestureSaved){rememberUndo();gestureSaved=true}apply(next)},
    onFeedback:feedback,isUniform:()=>byId('qrUniform').checked});

  function feedback(message=''){byId('qrFeedback').textContent=message}
  function updateQueue() {
    const data=getData();
    const pending=new Map((data?.tables['SKU表'].rows||[]).filter(row=>Number(row.isused??1)===0&&Number(row.isdeleted)!==1).map(row=>[Number(row.id),row]));
    queue=(getEntries()||[]).filter(e=>isReviewableEntry(e)&&pending.has(Number(e.id))&&!accepted.has(Number(e.id)));
    const themePriority = e=>options.themeId!==null&&String(pending.get(Number(e.id))?.themeid)===String(options.themeId)?0:1;
    queue.sort((a,b)=>Number(skipped.has(a.id))-Number(skipped.has(b.id))||themePriority(a)-themePriority(b)||Number(a.id)-Number(b.id));
    start.textContent='快速入库 · '+queue.length;
    start.disabled=!canEdit();
    const list=byId('qrQueue'), mobile=byId('qrMobileQueue');
    const scroll=list.scrollTop;
    list.replaceChildren();mobile.replaceChildren();
    for(const entry of queue){
      const button=document.createElement('button');
      button.type='button';button.dataset.sku=entry.id;button.textContent=entry.name+(skipped.has(entry.id)?' · 已跳过':'');
      button.setAttribute('aria-current',String(entry.id===current?.entry.id));button.disabled=busy;
      list.append(button);mobile.add(new Option(button.textContent,entry.id));
    }
    if(current)mobile.value=String(current.entry.id);
    list.scrollTop=scroll;mobile.disabled=busy||!queue.length;
    byId('qrProgress').textContent='剩 '+queue.length+' · 已审 '+approvedCount;
    byId('qrEmpty').hidden=!!queue.length;
    byId('qrEmpty').textContent='当前没有可快速审核的待审单品。';
  }
  function render() {
    const ready=!!current?.raw, edit=current?.draft;
    panel.dataset.sku=current?.entry.id??'';
    for(const id of editableGroups)byId(id).hidden=!ready;
    byId('qrReadout').textContent=current?'SKU '+current.entry.id+' · 美术资源 '+current.entry.root:'';
    byId('qrName').textContent=current?.entry.name||'本轮审核结束';
    const supportsSharedReview=Number(getData()?.sharedAssetReviewVersion)>=1;
    byId('qrApprove').disabled=!ready||busy||!!current?.conflict||!supportsSharedReview;
    byId('qrScope').textContent=supportsSharedReview?'通过后全团队共享此资产的尺寸和正面。':'请重启新版开发服务后再提交审核。';
    const reference=byId('qrReference'), thumbnail=current?.entry.icon||current?.model.thumbnail;
    reference.hidden=!ready||!thumbnail;
    if(thumbnail && byId('qrReferenceImage').getAttribute('src')!==thumbnail)
      byId('qrReferenceImage').setAttribute('src',thumbnail);
    byId('qrSkip').disabled=busy||!queue.length;
    byId('qrSkip').textContent=current?'跳过':'重新查看跳过项';
    byId('qrUndo').disabled=!current?.history.length||busy;
    byId('qrClose').disabled=busy;
    byId('qrReload').hidden=!current?.conflict;
    for(const id of ['qrMeasures','qrOrientation','qrSupport','qrTools'])
      for(const el of byId(id).querySelectorAll('input,button'))el.disabled=busy||!ready;
    if(!ready)return;
    const size=assetDimensions(current.model,edit);
    for(const [id,axis] of dims)byId(id).value=Number(size[axis].toFixed(2));
    byId('qrFacing').textContent=current.note;
    const kind=placementFor(current.model,edit);
    byId('qrAlign').textContent=kind==='wall'?'重新贴墙':kind==='roof'?'对齐顶面':'一键落地';
    byId('qrPlacement').textContent=kind==='wall'?'墙面承载':kind==='roof'?'顶面承载':'地面承载';
    const grid=assetOccupancy(current.model,edit,[1,1,1],'wall');
    byId('qrSurfaceCount').textContent='占格 '+grid.cols+' × '+grid.rows+' · 承载面 '+(edit.surfaces?.length||0)+' 个';
  }
  function rememberUndo(){
    if(!current)return;
    current.history.push({draft:clone(current.draft),note:current.note,rectangle:clone(current.rectangle)});
    if(current.history.length>30)current.history.shift();
  }
  function apply(edit,note){
    current.draft=edit;
    if(note)current.note=note;
    view.update(edit);render();
  }
  function change(action,note){
    if(!current?.raw||busy)return;
    try{
      const next=action();
      if(!same(next,current.draft)||note!==undefined){rememberUndo();apply(next,note)}
      feedback();
    }catch(error){feedback(error.message);render()}
  }
  function stash(){
    if(current?.raw){
      const {entry, draft, initial, note, history, revision, baseline, rectangle}=current;
      drafts.set(entry.id,{draft,initial,note,history,revision,baseline,rectangle});
    }
  }
  function clearCurrent(){
    ++serial;view.clear();current=null;
  }
  async function choose(entry,record=null) {
    if(busy || !active)return;
    stash();clearCurrent();feedback();
    if(!entry){updateQueue();render();return}
    const version=serial;
    const data=getData(), model=data.models[String(entry.root)];
    current={entry,model,history:[],rectangle:null,revision:data.assetEditsRevision,baseline:tableBaseline(data)};
    render();updateQueue();feedback('正在载入模型…');
    try{
      const preview=await loadPreview(entry,record);
      if(serial!==version)return;
      const initial=initialAssetEdit(model),stored=drafts.get(entry.id);
      const suggestion=stored?null:await suggestReviewOrientation({model,edit:clone(initial),object:preview.raw,name:entry.name});
      if(serial!==version)return;
      current.initial=initial;
      if(stored){
        Object.assign(current,stored);
        if(!same(stored.baseline,tableBaseline(data))||stored.revision!==data.assetEditsRevision){
          if(same(stored.initial,initial)){current.revision=data.assetEditsRevision;current.baseline=tableBaseline(data)}
          else current.conflict=true;
        }
      }else{
        current.draft=suggestion.edit;current.note=suggestion.message;
        if(!same(initial,current.draft))current.history.push({draft:clone(initial),note:'原始发布姿态',rectangle:null});
      }
      current.raw=preview.raw;
      view.setAsset({...preview,asset:preview.model||model,draft:current.draft});
      feedback(current.conflict?'该资产在其他页面有更新。重读并比对后可继续。':'');render();
    }catch(error){if(serial===version){current.raw=null;feedback('模型载入失败：'+error.message);render()}}
  }
  function firstAvailable(){return queue.find(entry=>!skipped.has(entry.id))}
  function enter(skuId,record=null){
    if(!canEdit()||busy)return;
    if(!active){
      onEnter();view.remember();active=true;approvedCount=0;skipped.clear();
      document.body.classList.add('qr-workspace');panel.hidden=queuePane.hidden=false;
      options.resize?.();
    }
    updateQueue();
    const requested=skuId==null?firstAvailable():queue.find(entry=>Number(entry.id)===Number(skuId));
    void choose(requested,record);
    if(skuId!=null&&!requested)feedback('这件家具不在待审核单品队列。可从左侧选择其他家具。');
  }
  function close(){
    if(!active||busy)return;
    stash();clearCurrent();active=false;
    document.body.classList.remove('qr-workspace');
    panel.hidden=queuePane.hidden=byId('qrTools').hidden=true;
    view.restore();onExit();options.resize?.();
  }
  function mode(value){
    view.setMode(value);
    for(const b of byId('qrTools').querySelectorAll('[data-review-mode]'))b.setAttribute('aria-pressed',String(b.dataset.reviewMode===value));
  }
  function undo(){
    if(!current?.history.length||busy)return;
    const previous=current.history.pop();
    current.rectangle=previous.rectangle;
    apply(previous.draft,previous.note);feedback();
  }
  async function approve(){
    if(!current?.raw||busy||current.conflict)return;
    if(!(Number(getData()?.sharedAssetReviewVersion)>=1)){feedback('请重启新版开发服务后再提交审核。');return}
    const {entry,draft,baseline,revision,rectangle}=current;
    busy=true;render();updateQueue();feedback('正在提交审核…');
    try{
      const response=await fetch('/api/asset-edits',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({artId:entry.root,skuId:entry.id,quickReview:true,approve:true,revision,baseline,edit:draft,...(rectangle?{rectangleGrid:rectangle}:{})})});
      const body=await response.json();
      if(!response.ok){
        if(response.status===409)current.conflict=true;
        throw Error(body.error||'保存失败');
      }
      accepted.add(entry.id);drafts.delete(entry.id);skipped.delete(entry.id);approvedCount++;
      // A successful commit is final even if the following GET is interrupted.
      clearCurrent();
      await refreshArt(entry.root);
      busy=false;updateQueue();await choose(firstAvailable());
      if(!current)feedback('本轮可审核家具已处理完成。');
    }catch(error){feedback(current?error.message:'审核已提交。重新进入快速入库以刷新队列。')}
    finally{busy=false;updateQueue();render()}
  }
  async function reload(){
    if(!current||busy)return;
    const {entry,draft,initial}=current;
    busy=true;render();updateQueue();
    try{
      await refreshArt(entry.root);
      const data=getData(),row=data.tables['SKU表'].rows.find(r=>Number(r.id)===Number(entry.id));
      if(!row||Number(row.isused)!==0||Number(row.isdeleted)===1){
        drafts.delete(entry.id);clearCurrent();busy=false;updateQueue();await choose(firstAvailable());
        feedback('该 SKU 已由其他审核员处理。');return;
      }
      const latest=initialAssetEdit(data.models[String(entry.root)]),merged=clone(latest);
      for(const key of Object.keys(draft))if(!same(draft[key],initial[key]))merged[key]=clone(draft[key]);
      const assetChanged=!same(latest,initial);
      current.initial=latest;current.model=data.models[String(entry.root)];current.revision=data.assetEditsRevision;
      current.baseline=tableBaseline(data);current.conflict=false;current.history=[];apply(merged);
      feedback(assetChanged?'已将草稿叠加到最新资产。请核对预览和尺寸，再提交审核。':'已重读最新表格，原草稿已保留。');
    }catch(error){feedback(error.message)}
    finally{busy=false;updateQueue();render()}
  }
  start.addEventListener('click',()=>enter());
  byId('qrQueue').addEventListener('click',e=>{
    const button=e.target.closest('[data-sku]');
    if(button&&!busy){const entry=queue.find(x=>x.id===Number(button.dataset.sku));if(entry){skipped.delete(entry.id);void choose(entry)}}
  });
  byId('qrMobileQueue').onchange=e=>void choose(queue.find(x=>x.id===Number(e.target.value)));
  byId('qrClose').onclick=close;byId('qrApprove').onclick=approve;byId('qrReload').onclick=reload;
  byId('qrUndo').onclick=undo;
  byId('qrSkip').onclick=()=>{
    if(busy)return;
    if(current)skipped.add(current.entry.id);else skipped.clear();
    updateQueue();void choose(firstAvailable());
  };
  for(const [id,axis] of dims){
    const input=byId(id);
    input.onchange=()=>change(()=>resizedAssetEdit(current.model,current.draft,axis,input.valueAsNumber,byId('qrUniform').checked));
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}};
  }
  const mounted = edit=>alignReviewSupport({model:current.model,edit,object:current.raw});
  byId('qrQuarter').onclick=()=>change(()=>mounted(rotateReviewQuarter(current.draft,1)),'已手动校正正面');
  byId('qrFlip').onclick=()=>change(()=>mounted(rotateReviewQuarter(current.draft,2)),'已手动校正正面');
  byId('qrFace').onclick=()=>change(()=>mounted(faceReviewCamera(current.draft,view.cameraDirection())),'已将当前可见面设为正面');
  byId('qrAlign').onclick=()=>change(()=>mounted(current.draft));
  byId('qrGuides').onchange=e=>view.guides(e.target.checked);
  byId('qrFocus').onclick=()=>view.fit();
  byId('qrAdvanced').onclick=()=>{if(current?.raw&&!busy)openAdvanced(current.entry)};
  for(const b of byId('qrTools').querySelectorAll('[data-review-mode]'))b.onclick=()=>mode(b.dataset.reviewMode);
  document.addEventListener('keydown',event=>{
    if(!active||busy||event.isComposing||document.querySelector('dialog[open]')||event.target.closest?.('input,select,textarea,[contenteditable=true]'))return;
    const key=event.key.toLowerCase();
    if((event.ctrlKey||event.metaKey)&&key==='z'){undo()}
    else if(event.ctrlKey||event.metaKey||event.altKey)return;
    else if(key==='escape'){if(view.dragging)return;close()}
    else if(key==='f'){view.fit()}
    else if(['w','e','r'].includes(key)){mode(({w:'translate',e:'rotate',r:'scale'})[key])}
    else return;
    event.preventDefault();event.stopImmediatePropagation();
  },true);
  return {enter,close,updateQueue,view,get active(){return active},
    advancedDraft(artId){return current?.raw&&Number(current.entry.root)===Number(artId)?clone(current.draft):null},
    applyAdvanced(artId,edit,rectangle){
      if(!active||!current?.raw||busy||Number(current.entry.root)!==Number(artId))return;
      rememberUndo();if(rectangle)current.rectangle=rectangle;apply(edit,'已应用高级编辑草稿');
    },
  };
}
