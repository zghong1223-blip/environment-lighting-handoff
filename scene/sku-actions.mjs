// Action SKUs are table-backed choices with no art resource or scene instance.
export function skuAction(sku){
 let group=sku?.artgroup;
 if(typeof group==='string'){try{group=JSON.parse(group)}catch{return null}}
 return group?.schema==='senbox-sku-action/v1'&&group.action==='clear_trim'&&[7091,2030401].includes(Number(sku.categoryid))?'clear_trim':null;
}
export function actionEntry(sku){
 const action=skuAction(sku);if(!action)return null;
 return {id:sku.id,name:sku.name,icon:sku.icon,action,parts:[],root:null,art:{buildid:18,arttype:0},placement:'action',group:false,bounds:[[0,0,0],[0,0,0]]};
}
export function withoutTrim(records,placementType){return records.filter(r=>Number(placementType(r))!==18)}
