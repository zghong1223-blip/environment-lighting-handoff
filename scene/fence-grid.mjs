import {assetScale} from './asset-placement.mjs';
// Grid joints are separate from visual mesh bounds. Reposition posts, never
// non-uniformly scale the panel, so connected segments share the same grid vertex.
export function gridFenceConfig(entry,record={}){
 const config=entry?.fence;if(!config||record.partArtId)return null;
 if(config.segments){
  const variant=config.segments.variants.find(v=>v.artId===record.appearanceArtId)||config.segments.variants[0];
  return segmentDimensions(config,variant);
 }
 const scale=record.scale||1,ends=config.endpoints,axis=config.axis==='z'?2:0,cross=axis===2?0:2;
 const center=ends[0].map((v,i)=>(v+ends[1][i])/2);
 const measured=Math.max(1,Math.round(Math.abs(ends[1][axis]-ends[0][axis])*scale/.15));
 const count=config.jointSpan==='measured'?measured:(config.grid?.[axis===2?'rows':'cols']??measured);
 const standardSpan=config.jointWidthM?Math.abs(ends[1][axis]-ends[0][axis]):count*.15/scale;
 const canFitEnd=config.panelArtId&&config.postArtId&&config.postBaseWidthM>0&&config.jointWidthM&&config.extensionMode!=='translate';
 const span=canFitEnd&&record.fenceSpanM>config.postBaseWidthM&&record.fenceSpanM<standardSpan?record.fenceSpanM:standardSpan;
 const cells=span===standardSpan?count:Math.max(1,Math.round(span*scale/.15));
 const crossCount=config.extensionMode==='translate'?Math.max(1,Math.ceil((entry.bounds[1][cross]-entry.bounds[0][cross])*scale/.15-1e-7)):(config.grid?.[cross===0?'cols':'rows']??Math.max(1,Math.ceil((entry.bounds[1][cross]-entry.bounds[0][cross])*scale/.15-1e-7)));
 const endpoints=ends.map((p,i)=>center.map((value,j)=>j===axis?value+(i?1:-1)*span/2:j===1?p[1]:value));
 return {...config,standardSpan,canFitEnd,crossSpan:crossCount*.15/scale,grid:axis===2?{cols:crossCount,rows:cells}:{cols:cells,rows:crossCount},endpoints};
}

// Segment spans are authored in 150 mm cells about the model's ground origin.
export function segmentDimensions(config,variant){
 const alongZ=config.axis==='z';
 const span=variant.joinSpanM??(alongZ?variant.rows:variant.cols)*.15;
 const width=variant.joinWidthM??(alongZ?variant.cols:variant.rows)*.15;
 const endpoints=[-span/2,span/2].map(n=>alongZ?[0,0,n]:[n,0,0]);
 return {...config,variant,grid:{cols:variant.cols,rows:variant.rows},endpoints,standardSpan:span,
  jointWidthM:width,crossSpan:width,canFitEnd:false};
}
export function extensionVariants(config,sign){
 if(!config?.segments)return [null];
 const {mode,variants}=config.segments;
 if(mode==='longestFit'||mode==='randomFit')return variants;
 const i=variants.findIndex(v=>v.artId===config.variant.artId);
 return [variants[(i+sign+variants.length)%variants.length]];
}

// Sample once per extension. The first valid segment in a uniform shuffle is
// equally likely to be any of the lengths that fit at this endpoint.
export function extensionCandidates(config,sign){
 const variants=extensionVariants(config,sign);
 if(config?.segments?.mode!=='randomFit')return variants;
 const candidates=[...variants];
 for(let end=candidates.length-1;end>0;end--){
  const index=Math.floor(Math.random()*(end+1));
  [candidates[end],candidates[index]]=[candidates[index],candidates[end]];
 }
 return candidates;
}

// A newly split fence keeps its source coordinates. The root art's saved
// scale, anchor and visual offset apply to the panel and both posts together.
export function authoredFenceGroup(group,models){
 if(!group?.fence?.sourceSpace)return group;
 const edit=models[String(group.rootArtId)]?.assetEdit||{scale:1,offset:[0,0,0]},s=assetScale(edit);
 const point=p=>p.map((v,i)=>(v-(edit.anchor?.[i]||0))*s[i]+edit.offset[i]);
 return {...group,fence:{...group.fence,endpoints:group.fence.endpoints.map(point)},items:group.items.map(part=>{
  if(part.artid===group.rootArtId)return part;
  const p=part.position||[0,0,0],v=point([p[0],p[2],p[1]]);
  return {...part,position:[v[0],v[2],v[1]],scale:(part.scale||[1,1,1]).map((n,i)=>n*s[[0,2,1][i]])};
 })};
}
