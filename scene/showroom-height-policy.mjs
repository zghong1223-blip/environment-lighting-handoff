const previousElevations = new Map([[1200,1300],[2400,2600],[3600,3900],[4800,5200],[6000,6500],[7200,7800],[8400,9100],[9600,10400]]);
export const SHOWROOM_HEIGHT_POLICY = {revision:1,clearHeight:3300,storeyHeight:3600};

// Layout instance positions use metres/Y-up. Keep their offset from the supporting floor.
export function migrateShowroomHeight(input,house) {
 const saved=structuredClone(input);
 if(saved.heightPolicy?.revision===1||saved.house?.wallHeight===3300)return saved;
 const oldLayers=saved.house?.layers;
 for(const record of saved.items||[]) {
  // Art 558's audited upper tread is at 3.867601 m. Fit this instance to the new 3.6 m landing.
  if(record.skuId===543&&(!record.partArtId||record.partArtId===558)) {
   record.partArtId=558;
   record.partScale=[...(record.partScale||[1,1,1])];
   record.partScale[2]*=3.6/3.867601156234741;
  }
  const support=record.support||{};
  const layer=house.doc.layers.find(layer=>layer.id===support.layerId);
  if(!layer||layer.kind==='outdoor'||support.trimScope==='house')continue;
  const previous=oldLayers?.find(old=>old.id===layer.id)?.elevation??previousElevations.get(layer.elevation)??layer.elevation;
  let delta=(layer.elevation-previous)/1000;
  if(support.kind==='roof')delta-=.3;
  if(support.kind==='wall'&&record.position[1]-previous/1000>3.3)delta-=.3;
  record.position[1]=Math.round((record.position[1]+delta)*1e6)/1e6;
 }
 saved.heightPolicy={...SHOWROOM_HEIGHT_POLICY};
 return saved;
}
