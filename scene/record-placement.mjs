import {placementKindFor} from './asset-placement.mjs';

// Detached accessories retain their parent SKU ID, but use their own placement rule.
export function placementEntryFor(entry,record,models,arts){
 if(!entry||record?.partArtId==null)return entry;
 const id=Number(record.partArtId),model=models[String(id)],art=arts.find(a=>Number(a.id)===id);
 if(!art)throw Error('缺少拆分部件的美术资源 #'+id);
 return {...entry,root:id,art,name:model?.name||entry.name,placement:placementKindFor(art.buildid),material:null,fence:null};
}
