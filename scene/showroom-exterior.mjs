// Follow supports so accessories on an outdoor table hide with their parent.
export function isExteriorRecord(record,records,layerFor,typeFor){
 const visited=new Set();
 for(let current=record;current&&!visited.has(current.id);current=records.find(r=>r.id===current.support?.parentId)){
  visited.add(current.id);
  const support=current.support||{},layer=layerFor(support.layerId);
  if(support.kind==='roof'&&(Number(typeFor(current))===21||support.roofId?.startsWith('slab-bottom:')))return false;
  if(support.kind==='roof'||layer?.kind==='outdoor'||support.layerId==='outdoor'||[5,7].includes(Number(typeFor(current))))return true;
 }
 return false;
}
