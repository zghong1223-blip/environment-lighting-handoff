export function createHouseSetPreview({container,getDraft}){
 container.innerHTML=`<section class="set-preview"><div class="set-preview-heading"><h2>3D 预览</h2><button type="button" id="refresh-set-preview">刷新预览</button></div><iframe id="set-preview-frame" title="套装3D预览" hidden></iframe><p id="set-preview-status" role="status">正在准备预览…</p></section>`;
 const frame=container.querySelector('iframe'),status=container.querySelector('[role="status"]');
 let version=0,timer,timeout,payload=null,token=null,houseId=null,themeId=null,ready=false,disposed=false;
 function send(){if(payload&&token)frame.contentWindow.postMessage({type:'senbox-set-preview',token,...payload},location.origin)}
 function load(){
  ready=false;token=crypto.randomUUID();frame.hidden=false;
  frame.src='./showroom.html?'+new URLSearchParams({setPreview:token,mode:'view',theme:payload.themeid||1});
  themeId=Number(payload.themeid)||1;
  clearTimeout(timeout);timeout=setTimeout(()=>{if(!ready)status.textContent='预览加载较慢，可点击刷新预览重试。'},30000);
 }
 async function update(force=false){
  const request=++version;
  try{
   const draft=getDraft();
   const response=await fetch('/api/house-set-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({layout:draft.layout})});
   const result=await response.json();if(!response.ok)throw Error(result.error||'预览配置无效');
   if(disposed||request!==version)return;
   payload={...draft,revision:request};status.textContent='正在加载预览…';
   if(force||!token||houseId!==draft.layout.houseId||themeId!==(Number(draft.themeid)||1)){houseId=draft.layout.houseId;load()}
   else if(ready)send();
  }catch(error){if(!disposed&&request===version)status.textContent=error.message}
 }
 function receive(event){
  if(disposed||event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.token!==token)return;
  if(event.data.type==='senbox-set-preview-request')send();
  if(event.data.type==='senbox-set-preview-ready'){
   ready=true;clearTimeout(timeout);
   if(payload.revision!==event.data.revision){send();return}
   status.textContent='拖动旋转视角 · 滚轮缩放';
  }
  if(event.data.type==='senbox-set-preview-error'){ready=true;clearTimeout(timeout);status.textContent=event.data.message}
 }
 window.addEventListener('message',receive);
 container.querySelector('button').onclick=()=>{clearTimeout(timer);void update(true)};
 return {
  refresh(force=false){clearTimeout(timer);void update(force)},
  schedule(){version++;clearTimeout(timer);timer=setTimeout(()=>void update(),500)},
  dispose(){disposed=true;version++;clearTimeout(timer);clearTimeout(timeout);window.removeEventListener('message',receive);frame.src='about:blank'}
 };
}

export function requestHouseSetPreview(params){
 const token=params.get('setPreview');if(!token)return Promise.resolve(null);
 if(window.parent===window)return Promise.reject(Error('请从套装编辑页打开预览'));
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(Error('未收到套装预览配置，请刷新预览'))},30000);
  function receive(event){
   if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='senbox-set-preview'||event.data.token!==token)return;
   clearTimeout(timer);window.removeEventListener('message',receive);resolve(event.data);
  }
  window.addEventListener('message',receive);
  parent.postMessage({type:'senbox-set-preview-request',token},location.origin);
 });
}

export function connectHouseSetPreview({params,context,refresh}){
 const token=params.get('setPreview');if(!token)return;
 const reply=(type,extra={})=>parent.postMessage({type,token,revision:context.previewRevision,...extra},location.origin);
 window.addEventListener('message',async event=>{
  if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='senbox-set-preview'||event.data.token!==token)return;
  if(event.data.revision<=context.previewRevision)return;
  try{context.updatePreview(event.data);await refresh();reply('senbox-set-preview-ready')}
  catch(error){reply('senbox-set-preview-error',{message:error.message})}
 });
 reply('senbox-set-preview-ready');
}
