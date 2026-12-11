// Work on independent roots once. Attached descendants travel with their
// parent and are included in validation, copying, deletion and undo.
export function selectionFamily(records,selected){
 const ids=new Set(selected),children=new Map();
 for(const r of records){
  const parent=r.support?.parentId;
  if(parent){if(!children.has(parent))children.set(parent,[]);children.get(parent).push(r.id)}
 }
 for(const id of ids)for(const child of children.get(id)||[])ids.add(child);
 const members=records.filter(r=>ids.has(r.id));
 return {ids,members,roots:members.filter(r=>!ids.has(r.support?.parentId))};
}
export function copyFamily(members){
 const ids=new Map(members.map(r=>[r.id,crypto.randomUUID()]));
 const copies=members.map(original=>{
  const r=structuredClone(original);r.id=ids.get(original.id);
  if(ids.has(r.support.parentId))r.support.parentId=ids.get(r.support.parentId);
  return r;
 });
 return {ids,copies};
}
export function sameMount(a,b){
 return ['kind','layerId','wallId','roofId','parentId','partIndex','surfaceIndex','surfaceId'].every(k=>a[k]===b[k]||(k==='surfaceId'&&(!a[k]||!b[k])));
}
