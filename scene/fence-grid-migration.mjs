import {fenceEndpoints,fenceJoin} from './showroom-fence.mjs';

// Keep old connected runs together while changing their joint spacing to cells.
export function alignFenceRuns(records,configFor,originalConfigFor,snapRoot){
 const fences=records.filter(r=>configFor(r)&&configFor(r).extensionMode!=='translate'&&r.support.kind==='floor'),links=new Map(fences.map(r=>[r.id,[]]));
 // Existing ordinary-furniture copies used the full occupied length, including
 // both end posts. Recognize those exact neighbours once the SKU becomes a
 // source-space fence, then rebuild their run using the new joint spacing.
 function legacyGridConfig(record){
  const c=originalConfigFor(record);if(!c?.sourceSpace||c.jointSpan!=='measured')return null;
  const axis=c.axis==='z'?2:0,count=c.grid?.[axis===2?'rows':'cols'];if(!count)return null;
  const center=c.endpoints[0].map((v,i)=>(v+c.endpoints[1][i])/2),half=count*.15/(record.scale||1)/2;
  return {...c,endpoints:c.endpoints.map((p,i)=>center.map((v,j)=>j===axis?v+(i?half:-half):j===1?p[1]:v))};
 }
 for(let i=0;i<fences.length;i++)for(let j=i+1;j<fences.length;j++){
  const a=fences[i],b=fences[j];
  const configs=a.fenceSpanM||b.fenceSpanM?[configFor]:[configFor,originalConfigFor,legacyGridConfig];
  for(const get of configs){
   const ca=get(a),cb=get(b);if(!fenceJoin(a,b,ca,cb))continue;
   const aa=fenceEndpoints(a,ca),bb=fenceEndpoints(b,cb);
   for(let u=0;u<2;u++)for(let v=0;v<2;v++)if(aa[u].distanceTo(bb[v])<=Math.min(ca.mergeTolerance||.001,cb.mergeTolerance||.001)){
    links.get(a.id).push({other:b,from:u,to:v});links.get(b.id).push({other:a,from:v,to:u});
   }
   break;
  }
 }
 const done=new Set();
 for(const root of fences){
  if(done.has(root.id))continue;
  if(!(root.preserveFinalPose&&configFor(root).jointWidthM))snapRoot(root);
  done.add(root.id);const queue=[root];
  for(let k=0;k<queue.length;k++){
   const current=queue[k];
   for(const link of links.get(current.id)){
    const child=link.other;if(done.has(child.id))continue;
    const anchor=fenceEndpoints(current,configFor(current))[link.from];
    const offset=fenceEndpoints({...child,position:[0,0,0]},configFor(child))[link.to];
    child.position=anchor.sub(offset).toArray();done.add(child.id);queue.push(child);
   }
  }
 }
 return done;
}
