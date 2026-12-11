// A transient model, separate from saved records and selectable scene objects.
// Request identity prevents a slow load from resurrecting a cancelled preview.
export function createPlacementPreview({scene,load,pose,attach,onError,onChange=()=>{}}){
 let request=null,model=null,record=null;
 function clear(){request=null;record=null;if(model)scene.remove(model);model=null}
 function update(next){
  record=next;
  if(!model)return;
  model.visible=!!record;
  if(record){pose(record,model);attach(record,model)}onChange();
 }
 async function begin(next){
  clear();request=next;
  try{
   const loaded=await load(next.skuId,next.template||{});
   if(request!==next)return;
   model=loaded;model.name='placement-preview';model.userData.placementPreview=true;
   scene.add(model);update(record);
  }catch(error){if(request===next)onError(error)}
 }
 return {begin,update,clear,get model(){return model}};
}
