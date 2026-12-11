const clone=value=>JSON.parse(JSON.stringify(value));

// A visible drag is provisional until it ends on a valid support.
export function createMoveDraft(){
 let draft=null;
 function begin(records,id,selection=[id]){
  if(draft?.id===id)return;
  if(draft)throw Error('请先结束当前家具的移动');
  const before=clone(records),ids=new Set(selection);
  let changed=true;while(changed){changed=false;for(const r of before)if(ids.has(r.support?.parentId)&&!ids.has(r.id)){ids.add(r.id);changed=true}}
  draft={id,before,ids,invalid:false,reason:''};
 }
 function committed(records){
  if(!draft)return records;
  const original=new Map(draft.before.map(r=>[r.id,r]));
  return records.map(r=>draft.ids.has(r.id)&&original.has(r.id)?clone(original.get(r.id)):r);
 }
 function finish(){const before=draft?.before;draft=null;return before}
 return {begin,committed,finish,get active(){return !!draft},get id(){return draft?.id},get invalid(){return !!draft?.invalid},get reason(){return draft?.reason||''},
  validate(valid,reason=''){if(draft){draft.invalid=!valid;draft.reason=valid?'':reason}},
  rollback(records){const result=committed(records);draft=null;return result}
 };
}
