import {compareCards,compareRows} from './catalog-order.mjs';
const list=value=>{if(Array.isArray(value))return value;try{return JSON.parse(value)||[]}catch{return []}};
const key=value=>String(value??'');
import {CATEGORY_ROOTS,categoryParent} from './category-schema.mjs';
export const categoryDomain=category=>Number(category?.type)===2?'renovation':'scenery';
export function categoryChildren(catalog,id){return catalog.categories.filter(c=>catalog.enabled(c)&&String(categoryParent(c))===String(id))}
export function navigationCategories(catalog,domain){return categoryChildren(catalog,CATEGORY_ROOTS[domain]||1)}
function moduleGridLabel(entry){
 const footprint=entry.module.footprint, axis=entry.placement==='wall'?1:2;
 const spans=footprint?footprint.max.map((n,i)=>n-footprint.min[i]):[0,axis].map(i=>entry.bounds[1][i]-entry.bounds[0][i]);
 return spans.map(n=>Math.max(1,Math.ceil(n/.15-1e-7))).join('×');
}
export function buildCatalog(data,entries){
 const rows=name=>data.tables[name]?.rows||[],categories=rows('分类表'),byId=new Map(categories.map(c=>[key(c.id),c]));
 const enabled=c=>c&&Number(c.isused)!==0;
 const roots=categories.filter(c=>enabled(c)&&!Number(c.type2)&&!Number(c.type3)&&!Number(c.type4));
 const path=c=>c?[byId.get(key(c.type)),byId.get(key(c.type2)),byId.get(key(c.type3)),c].filter((v,i,a)=>v&&a.findIndex(x=>x?.id===v.id)===i):[];
 const quality=new Map(rows('品质表').map(r=>[key(r.id),r.name]));
 const themeById=new Map(rows('主题表').map(r=>[key(r.id),r])),themes=rows('主题表').filter(r=>Number(r.isused??1)!==0);
 const skus=new Map(rows('SKU表').map(r=>[key(r.id),r])),quick=new Map(rows('常用标签表').map(r=>[key(r.id),r.name]));
 const moduleOrders=new Map(rows('模块表').map(r=>[key(r.id),r.sortorder]));
 const items=entries.map(entry=>{const segment=entry.fence?.segments?.variants[0],occupancy=data.models?.[String(entry.root)]?.assetEdit?.occupancy,sku=skus.get(key(entry.id)),category=byId.get(key(sku?.categoryid)),chain=path(category);return {
  ...entry,sku,moduleOrder:entry.module?moduleOrders.get(key(entry.module.id)):undefined,category,chain,quality:quality.get(key(sku?.luxuryid))||'',theme:themeById.get(key(sku?.themeid)),
  grid:Number(entry.art.buildid)===20?'画类':entry.module?moduleGridLabel(entry):entry.action?'清除包边':Number(entry.art.buildid)===18?'沿边':Number(entry.art.buildid)===17?'挂点':entry.material?({wall:'墙纸',wallExterior:'外墙',floorTop:'地板',floorSide:'地板侧面'}[entry.material.target]||'材质'):segment?`${segment.cols}×${segment.rows}`:entry.fence?`${Math.ceil((entry.bounds[1][0]-entry.bounds[0][0])/.15-1e-5)}×${Math.ceil((entry.bounds[1][2]-entry.bounds[0][2])/.15-1e-5)}`:occupancy?`${occupancy.cols}×${occupancy.rows}`:key(entry.art.gridaccount).replace(/[*xX]/g,'×')||'未标格',
  unreviewed:Number(sku?.isused??1)===0||Number(entry.module?.isused??1)===0,
  available:sku&&Number(entry.module?.isdeleted??0)!==1&&Number(sku.isdeleted??0)!==1&&Number(themeById.get(key(sku.themeid))?.isused??1)!==0&&(!category||path(category).every(enabled)),
  search:[entry.id,entry.name,entry.module?.name,entry.module?.layoutName,...(entry.module?.members||[]).map(m=>m.name),...chain.map(c=>c.name),...list(sku?.searchtag),...list(sku?.quicktag).map(id=>quick.get(key(id)))].join(' ').toLocaleLowerCase()
 }});
 // Only an available, reviewed furniture combination supersedes its original catalog card.
 // Scene records still resolve against the full SKU registry.
 const furniture=items.filter(i=>i.sku&&!i.sku.moduleid&&!i.module&&!i.action&&!i.material&&!i.fence&&i.root!=null);
 const rootKey=i=>[i.sku.themeid,i.root].join('/');
 const hasComposition=i=>i.sku.artgroup&&i.parts?.length>1;
 const combinedRoots=new Set(furniture.filter(i=>i.available&&!i.unreviewed&&hasComposition(i)).map(rootKey));
 for(const item of furniture){
  if(!hasComposition(item)&&combinedRoots.has(rootKey(item)))item.available=false;
 }
 items.sort((a,b)=>compareRows(a.sku,b.sku));
 return {categories,byId,roots,themes,items,enabled,path};
}
export function withinCategory(item,row){
 if(!row)return true;const c=item.category;if(!c)return false;
 if(Number(row.type4))return key(c.id)===key(row.id);
 if(Number(row.type3))return key(c.type3)===key(row.type3);
 if(Number(row.type2))return key(c.type2)===key(row.type2);
 return key(c.type)===key(row.type);
}
export function filterCatalog(catalog,state){
 const terms=(state.query||'').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean),chosen=catalog.byId.get(key(state.detail||state.leaf||state.sub||state.category));
 return [...catalog.items].sort(compareCards).filter(i=>i.available&&(state.pendingOnly?i.unreviewed:(!i.unreviewed||state.showUnreviewed))&&(!state.theme||(i.action&&state.domain!=='theme')||key(i.sku.themeid)===key(state.theme))&&(!state.domain||state.domain==='theme'||(state.domain==='modules'?!!i.module:categoryDomain(i.category)===state.domain))&&withinCategory(i,chosen)&&terms.every(t=>i.search.includes(t)));
}
