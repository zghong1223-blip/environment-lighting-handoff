// Excel's compact exporter indexes exclusions against SKU.artid, including alternate roots.
export function layoutForExport(layout,data){
 const skus=new Map(data.tables['SKU表'].rows.map(sku=>[sku.id,sku]));
 const items=layout.items.map(record=>{
  if(record.partArtId!=null)return record;
  const sku=skus.get(record.skuId);
  const group=typeof sku?.artgroup==='string'?JSON.parse(sku.artgroup):sku?.artgroup;
  if(!group?.appearanceStyles?.replaceRootOnly||(!group.fence?.segments&&!record.appearanceArtId&&!record.excludedParts?.length))return record;
  const root=record.appearanceArtId??group.rootArtId;
  const visible=new Set(group.items.flatMap((part,i)=>record.excludedParts?.includes(i)?[]:[part.artid===group.rootArtId?root:part.artid]));
  return {...record,excludedParts:JSON.parse(sku.artid).flatMap((art,i)=>visible.has(art)?[]:[i])};
 });
 return {...layout,items};
}
