// Keep placed furniture visible when its standalone catalog entry is retired.
export function migrateRetiredCombos(records, skus) {
 const rows = new Map(skus.map(row => [row.id, row]));
 const retired = new Set(records.filter(r => Number(rows.get(r.skuId)?.isdeleted) === 1).map(r => r.skuId));
 if (!retired.size) return records;
 const replacements = new Map(), singleParts = new Map();
 for (const row of skus) {
  if (!row.artgroup || Number(row.isdeleted) === 1 || Number(row.isused) === 0) continue;
  const group = typeof row.artgroup === 'string' ? JSON.parse(row.artgroup) : row.artgroup;
  for (const [oldId, artId] of Object.entries(group.replacesPartSkus || {})) {
   if (retired.has(Number(oldId)) && group.items?.some(p=>p.artid===artId))
    singleParts.set(Number(oldId), {skuId:row.id, partArtId:artId});
  }
  if (!retired.has(group.replacesSkuId) || group.items?.[0]?.artid !== group.rootArtId) continue;
  const options = replacements.get(group.replacesSkuId) || [];
  options.push({skuId:row.id, parts:group.items});
  replacements.set(group.replacesSkuId, options);
 }
 if (!replacements.size && !singleParts.size) return records;
 const children = new Map();
 for (const r of records) {
  const parent = r.support?.parentId;
  if (parent) {
   if (!children.has(parent)) children.set(parent, []);
   children.get(parent).push(r);
  }
 }
 const merged = new Set(), updated = new Map();
 for (const root of records) {
  const options = replacements.get(root.skuId);
  const single = singleParts.get(root.skuId);
  if (single && (!options || root.partArtId === single.partArtId)) {
   updated.set(root.id, {...root, ...single});
   continue;
  }
  if (!options || root.partArtId || root.excludedParts?.length) continue;
  const family = [], seen = new Set([root.id]), queue = [...(children.get(root.id) || [])];
  for (const r of queue) {
   if (seen.has(r.id)) continue;
   seen.add(r.id);family.push(r);queue.push(...(children.get(r.id) || []));
  }
  const c = Math.cos(root.yaw), s = Math.sin(root.yaw);
  const complete = !root.roll && !root.tilt && options.find(option => {
   if (option.parts.length !== family.length + 1) return false;
   const unused = new Set(family);
   return option.parts.slice(1).every(part => {
    const [x,z,y] = part.position;
    const pos = [(c*x+s*z)*root.scale+root.position[0],y*root.scale+root.position[1],(-s*x+c*z)*root.scale+root.position[2]];
    for (const r of unused) {
     const sku = rows.get(r.skuId);
     if (!sku || sku.artgroup || r.partArtId || r.roll || r.tilt || Object.keys(r.interactions||{}).length) continue;
     const ids = typeof sku.artid === 'string' ? JSON.parse(sku.artid) : sku.artid;
     if (ids?.length !== 1 || ids[0] !== part.artid) continue;
     const yawError = r.yaw-root.yaw+part.rotation[1]*Math.PI/180;
     if (Math.abs(Math.atan2(Math.sin(yawError),Math.cos(yawError))) > 1e-5 ||
         part.scale.some(v => Math.abs(v*root.scale-r.scale)>1e-6) ||
         pos.some((v,i) => Math.abs(v-r.position[i])>1e-5)) continue;
     unused.delete(r);return true;
    }
    return false;
   });
  });
  const option = complete || options[0];
  const record = {...root, skuId:option.skuId};
  if (complete) family.forEach(r => merged.add(r.id));
  // A user may have removed or moved accessories. In that case replace only the
  // support itself and retain every independent item, transform and parent ID.
  else if (single) record.partArtId = single.partArtId;
  else record.excludedParts = option.parts.slice(1).map((_,i) => i+1);
  updated.set(root.id, record);
 }
 return updated.size ? records.filter(r => !merged.has(r.id)).map(r => updated.get(r.id) || r) : records;
}
