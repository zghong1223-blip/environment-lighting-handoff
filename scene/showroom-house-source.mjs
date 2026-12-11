import {fixedHouseSnapshot} from './showroom-house-snapshot.mjs';

const clone=value=>JSON.parse(JSON.stringify(value));

export function publishedHouse(id){
 return fixedHouseSnapshot.houses.find(h=>h.id===id);
}

function needsPublishedRevision(fixed,candidate){
 const a=fixed.doc.reference||{},b=candidate.doc.reference||{};
 return (a.contourRevision??0)>(b.contourRevision??0)||
  (a.courtyardGroundRevision??0)>(b.courtyardGroundRevision??0)||
  (a.meadowWallFloorRevision??0)>(b.meadowWallFloorRevision??0);
}

// The local editor uses another port; the portable/public deployment is same-origin.
// Construct the URL rather than depending on deployment-time string replacement.
export function houseBridgeURL(location){
 const url=new URL('/house-preview-bridge.html',location.href);
 if(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&url.port==='8897')url.port='8895';
 return url;
}

function validResponse(value){
 return Array.isArray(value?.houses)&&value.houses.length>0&&
  new Set(value.houses.map(h=>h?.id)).size===value.houses.length&&
  value.houses.every(h=>typeof h.id==='string'&&typeof h.name==='string'&&
   h.doc?.wallHeight!==3600&&Array.isArray(h.doc?.layers)&&h.doc.layers.length>0&&Array.isArray(h.doc?.levels)&&
   Array.isArray(h.geometry)&&h.placement&&typeof h.thumbnail==='string');
}

export function createHouseSource({iframe,windowObject=window,timeoutMs=4000,snapshot=fixedHouseSnapshot}={}){
 if(!validResponse(snapshot))throw Error('固定户型快照无效');
 let latest=snapshot,latestSource='fixed-snapshot',requestNo=0,pending=null;
 const cacheKey='senbox-house-response-cache-v1';
 try{
  const cached=JSON.parse(windowObject.localStorage?.getItem(cacheKey)||'null');
  if(validResponse(cached)){
   latest=cached;
   for(const fixed of snapshot.houses){
    const i=latest.houses.findIndex(h=>h.id===fixed.id);
    if(i>=0 && fixed.id==='split_spiral')latest.houses[i].doc.iseditable=fixed.doc.iseditable;
    if(i<0)latest.houses.push(clone(fixed));
    else if(needsPublishedRevision(fixed,latest.houses[i]))latest.houses[i]=clone(fixed);
   }
   latestSource='cached-editor';
  }
 }catch{}
 const initial=()=>({...clone(latest),houseSource:latestSource,synchronized:false});
 function sync(){
  if(pending)return pending;
  pending=new Promise(resolve=>{
   const id=++requestNo,url=houseBridgeURL(windowObject.location);
   url.searchParams.set('v',Date.now());
   let settled=false,sent=false,timer;
   function cleanup(){
    clearTimeout(timer);
    windowObject.removeEventListener('message',receive);
    iframe?.removeEventListener('load',send);
    iframe?.removeEventListener('error',failed);
   }
   function finish(response,error){
    if(settled)return;settled=true;cleanup();
    if(response){
     latest=clone(response);latestSource='editor';
     latest.houses=latest.houses.map(h=>{
      const fixed=snapshot.houses.find(f=>f.id===h.id);
      return fixed&&needsPublishedRevision(fixed,h)?clone(fixed):h;
     });
     try{windowObject.localStorage?.setItem(cacheKey,JSON.stringify(latest))}catch{}
     resolve({...clone(latest),houseSource:latestSource,synchronized:true});
    }
    else resolve({...clone(latest),houseSource:latestSource,synchronized:false,houseSyncError:error});
   }
   function failed(){finish(null,'户型编辑器暂不可用')}
   function send(){
    if(settled||sent||!iframe?.contentWindow)return;
    try{iframe.contentWindow.postMessage({type:'senbox-house-request',requestId:id},url.origin);sent=true}
    catch(error){finish(null,error.message)}
   }
   function receive(event){
    if(event.origin!==url.origin||event.source!==iframe?.contentWindow)return;
    // Retry after readiness even if load sent before the bridge module was ready.
    if(event.data?.type==='senbox-house-ready'){sent=false;send()}
    if(event.data?.type!=='senbox-house-response'||event.data.requestId!==id)return;
    if(event.data.error)finish(null,String(event.data.error));
    else if(!validResponse(event.data))finish(null,'户型编辑器返回的数据无效');
    else finish(event.data);
   }
   if(!iframe){finish(null,'户型连接不可用');return}
   windowObject.addEventListener('message',receive);
   iframe.addEventListener('load',send);
   iframe.addEventListener('error',failed);
   timer=setTimeout(()=>{
    finish(null,'户型同步超时，继续使用已载入户型');
    // Cancel a bridge whose own module/seed fetch is still stalled.
    try{iframe.src='about:blank'}catch{}
   },timeoutMs);
   try{iframe.src=url.href}catch(error){finish(null,error.message)}
  }).finally(()=>{pending=null});
  return pending;
 }
 return {initial,sync};
}
