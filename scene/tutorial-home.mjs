import {readSharedLayout} from './showroom-autosave.mjs';
import {decodeSimpleLayout} from './showroom-v3.mjs';

const table='新手引导样板间表';

function instanceKeys(items){
 const counts=new Map();
 return items.map(item=>{
  const type=JSON.stringify([item.skuId,item.artIds??null]);
  const n=(counts.get(type)||0)+1;
  counts.set(type,n);
  return type+'#'+n;
 });
}

export function tutorialContext(data,params){
 const id=Number(params.get('guide'));
 const row=data.tables[table]?.rows.find(item=>item.id===id);
 const npc=data.tables['NPC样板间表'].rows.find(item=>item.id===row?.npchomeid);
 if(!row||!npc||row.houseid!==npc.houseid)throw Error('新手房与 NPC 目标户型不匹配');
 const template=data.tables['户型表'].rows.find(item=>item.id===row.houseid);
 const order=JSON.parse(row.grantorder).map(g=>({...g,slots:g.slots??[g.slot]}));
 const slots=order.flatMap(g=>g.slots);
 const source=JSON.parse(row.layoutdata),target=JSON.parse(npc.layoutdata);
 const keys=instanceKeys(source.items),npcKeys=instanceKeys(target.items);
 const keyToSlot=new Map(keys.map((k,i)=>[k,i]));
 const starter=[],goal=[];
 let empty,key,count=0,applied=false;
 const state=()=>({count,applied});
 function active(n,useNPC){return order.slice(0,n).flatMap(g=>g.slots.map(slot=>(useNPC?goal:starter)[slot-1]))}
 function commit(n,mode){
  count=n;applied=mode;
  try{sessionStorage.setItem(key,JSON.stringify(state()))}catch{}
 }
 document.body.classList.add('showroom-view-only');
 for(const id of ['chooseHouse','syncHouse','save','undo'])document.getElementById(id).hidden=true;
 const back=document.getElementById('back');back.href='/?table='+encodeURIComponent(table);back.textContent='← 新手引导样板间表';
 return {
  table,rowId:row.id,houseKey:JSON.parse(template.housedata).id.replace(/^local-/,''),name:row.name+' · 新手引导',view:true,
  async load(house){
   const own=await readSharedLayout(row,house,data),theirs=await readSharedLayout(npc,house,data);
   if(slots.length!==keys.length||theirs.items.length!==keys.length||new Set(slots).size!==keys.length)throw Error('领取清单和 NPC 家具数量不一致');
   const orderedIDs=keys.map((_,i)=>'guide-'+id+'-'+(i+1));
   function align(layout,layoutKeys,out){
    const mapping=new Map(layout.items.map((r,i)=>[r.id,orderedIDs[keyToSlot.get(layoutKeys[i])]]));
    layout.items.forEach((record,i)=>{
     const slot=keyToSlot.get(layoutKeys[i]);
     if(slot==null)throw Error('NPC 家具已变更，请核对新手引导表的领取清单');
     const r=structuredClone(record);r.id=orderedIDs[slot];
     if(r.support.parentId)r.support.parentId=mapping.get(r.support.parentId);
     out[slot]=r;
    });
   }
   align(own,keys,starter);align(theirs,npcKeys,goal);
   const unlocked=new Set();
   for(const grant of order)for(const slot of grant.slots){
    const a=starter[slot-1],b=goal[slot-1];
    if(!a||!b||a.skuId!==grant.skuId||[a,b].some(i=>i.support.parentId&&!unlocked.has(i.support.parentId)))throw Error('领取顺序或承载关系与 NPC 住宅不匹配');
    unlocked.add(a.id);
   }
   empty=decodeSimpleLayout(JSON.parse(row.initiallayoutdata),{house,data,theme:row.themeid});
   if(empty.items.length)throw Error('新手初始房间必须为空');
   key='senbox-guide-preview:'+row.id+':'+JSON.parse(row.extradata).layoutSha256+':'+JSON.parse(npc.extradata).layoutSha256+':'+row.grantorder;
   try{const s=JSON.parse(sessionStorage.getItem(key));if(Number.isInteger(s?.count)&&s.count>=0&&s.count<=order.length){count=s.count;applied=s.applied===true&&count>0}}catch{}
   return {...empty,items:active(count,applied)};
  },
  mount({grant,arrange,reset,report}){
   const panel=document.createElement('div');panel.className='actions';panel.id='tutorialControls';
   const info=document.createElement('span');info.setAttribute('role','status');
   const take=document.createElement('button'),apply=document.createElement('button'),restart=document.createElement('button');
   apply.textContent='应用布局';restart.textContent='重新体验';
   panel.append(info,take,apply,restart);document.querySelector('header .actions').prepend(panel);
   let busy=false;
   const refresh=()=>{
    take.disabled=busy||count===order.length;apply.disabled=busy||!count||applied;restart.disabled=busy||!count;
    const next=order[count];const name=next&&data.tables['SKU表'].rows.find(s=>s.id===next.skuId)?.name;
    info.textContent='已获得 '+count+' / '+order.length+' 款 · '+active(count,applied).length+' 件'+(applied?' · 已应用木木家布局':'');
    take.textContent=next?'领取'+(name||'下一款家具')+(next.slots.length>1?' ×'+next.slots.length:''):'已领齐';
   };
   const action=fn=>async()=>{if(busy)return;busy=true;refresh();try{await fn()}catch(e){report(e.message,true)}finally{busy=false;refresh()}};
   take.onclick=action(async()=>{await grant(order[count].slots.map(slot=>structuredClone((applied?goal:starter)[slot-1])));commit(count+1,applied)});
   apply.onclick=action(async()=>{await arrange(structuredClone(active(count,true)));commit(count,true)});
   restart.onclick=action(async()=>{await reset();commit(0,false)});
   refresh();
  }
 };
}
