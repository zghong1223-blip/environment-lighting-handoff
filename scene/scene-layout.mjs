import {authoredFenceGroup} from './fence-grid.mjs';
import {skuAction,actionEntry} from './sku-actions.mjs';
// Geometry-only layout logic: metres, glTF Y up. No mutation of source records.
export const CELL=.15;
export const parse=(v,fallback)=>{if(v==null||v==='')return fallback;if(typeof v!=='string')return v;try{return JSON.parse(v)}catch{return fallback}};
export const ceilCell=x=>Math.ceil((x-1e-8)/CELL)*CELL;
export function modulePlacementBuildId(placement,fallback){
  if(placement==='wall')return 6;
  if(placement==='floor')return 2;
  return fallback;
}
function resolveModuleSku(sku,definitions,includeDeleted,includeUnreviewed){
  if(!sku.moduleid)return sku;
  const module=definitions.get(Number(sku.moduleid));
  if(!module||(!includeDeleted&&Number(module.isdeleted)===1)||(!includeUnreviewed&&Number(module.isused)===0))return null;
  const layouts=parse(module.layoutdata,{})?.layouts;
  const layout=layouts?.find(row=>row.id===(sku.modulelayoutid||module.defaultlayout));
  if(!layout?.parts?.length)return null;
  return {...sku,module:{id:module.id,name:module.name,layoutId:layout.id,layoutName:layout.name,defaultLayout:module.defaultlayout,members:layout.items||[],placement:layout.placement,footprint:layout.footprint,isused:module.isused,isdeleted:module.isdeleted},artid:[...new Set(layout.parts.map(p=>p.artid))],artgroup:{unit:'m',axis:'Z-up',rootArtId:layout.parts[0].artid,items:layout.parts}};
}
export function boundsOf(parts,models){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of parts){const b=models[String(p.artid)]?.bounds_m;if(!b)throw Error('缺少模型尺寸 #'+p.artid);
    const pos=p.position||[0,0,0],s=p.scale||[1,1,1],r=p.rotation||[0,0,0],m=p.matrix;if(!m&&(r[0]||r[2]))throw Error('暂不支持俯仰或翻滚组合');
    const yaw=-r[1]*Math.PI/180,c=Math.cos(yaw),sn=Math.sin(yaw);
    for(const x of [b[0][0],b[1][0]])for(const y of [b[0][1],b[1][1]])for(const z of [b[0][2],b[1][2]]){
      const v=m?[0,1,2].map(i=>m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i]):[c*x*s[0]+sn*z*s[1]+pos[0],y*s[2]+pos[2],-sn*x*s[0]+c*z*s[1]+pos[1]];
      for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i])}
    }
  }return [lo,hi];
}
export function makeEntries(data,theme,mode,{includeUnreviewed=false,includeDeleted=false,includeActions=false}={}){
  const definitions=new Map((data.tables['模块表']?.rows||[]).map(row=>[Number(row.id),row]));
  const skus=data.tables['SKU表'].rows.filter(s=>String(s.themeid)===String(theme)&&(includeDeleted||Number(s.isdeleted??0)!==1)&&(includeUnreviewed||Number(s.isused??1)!==0)).map(s=>resolveModuleSku(s,definitions,includeDeleted,includeUnreviewed)).filter(Boolean);
  const arts=new Map(data.tables['美术资源表'].rows.map(a=>[String(a.id),a]));
  const one=id=>({artid:id,position:[0,0,0],rotation:[0,0,0],scale:[1,1,1]});
  const sources=mode==='resource'?[...new Set(skus.flatMap(s=>parse(s.artid,[])))].map(id=>({id,name:data.models[String(id)]?.name||'资源 #'+id,artid:[id]})):skus;
  return sources.filter(s=>{if(skuAction(s))return includeActions&&mode!=='resource';const ids=parse(s.artid,[]),g=parse(s.artgroup,null),root=g?.rootArtId??ids[0];return Number(arts.get(String(root))?.arttype)===2||(g?.items||ids.map(one)).length>0&&(g?.items||ids.map(one)).every(p=>data.models[String(p.artid)]?.glb&&data.models[String(p.artid)]?.bounds_m)}).map(s=>{if(skuAction(s))return actionEntry(s);const ids=parse(s.artid,[]),g=authoredFenceGroup(parse(s.artgroup,null),data.models),root=g?.rootArtId??ids[0],rootArt=arts.get(String(root)),a=s.module?.placement&&rootArt?{...rootArt,buildid:modulePlacementBuildId(s.module.placement,rootArt.buildid)}:rootArt;if(!a)throw Error('缺少资源 #'+root);
    if(Number(a.arttype)===2)return {id:s.id,name:s.name,icon:s.icon||data.models[String(root)]?.thumbnail,parts:[],root,art:a,material:{...(data.models[String(root)]?.material||{target:a.buildid===8?'wall':'floorTop'}),slotArtIds:Object.fromEntries(ids.map(id=>[data.models[String(id)]?.material?.target||'unknown',id]))},placement:'material',group:false};
    const parts=g?.items||ids.map(one);return {module:s.module,stairStyles:g?.stairStyles,appearanceStyles:g?.appearanceStyles,id:s.id,name:s.name,icon:mode==='resource'?data.models[String(root)]?.thumbnail:s.icon,parts,root,art:a,fence:[12,16,19].includes(Number(a.buildid))&&g?.fence?{...g.fence,grid:data.models[String(root)]?.assetEdit?.occupancy}:null,placement:[6,8,9,10,11,17,18].includes(a.buildid)?'wall':'floor',bounds:boundsOf(parts,data.models),special:[5,7,21].includes(a.buildid),group:parts.length>1};
  });
}
export function arrangeEntries(entries){
  const items=entries.map(e=>{const b=e.bounds;return {...e,w:ceilCell(b[1][0]-b[0][0]+.6),h:ceilCell(b[1][1]-b[0][1]+.45),d:ceilCell(b[1][2]-b[0][2]+.65)}});
  const floors=items.filter(e=>e.placement==='floor').sort((a,b)=>b.bounds[1][1]-a.bounds[1][1]||a.id-b.id),walls=items.filter(e=>e.placement==='wall');
  const area=floors.reduce((s,e)=>s+e.w*e.d,0);
  const width=Math.ceil(Math.max(6,Math.sqrt(area)*1.45,...items.map(e=>e.w+.6))/.3)*.3;
  function pack(list,second){let x=.3,v=0,line=0;const out=[];for(const e of list){if(x+e.w>width-.3&&x>.3){x=.3;v+=line;line=0}out.push({e,u:x+e.w/2,v:v+e[second]/2});x+=e.w;line=Math.max(line,e[second])}return {out,span:v+line}}
  const fp=pack(floors,'d'),wp=pack(walls,'h'),depth=Math.ceil(Math.max(4.5,fp.span+1.5)/.3)*.3,wallBase=Math.max(1.5,...floors.map(e=>e.bounds[1][1]+.45)),height=ceilCell(Math.max(2.7,wallBase+wp.span+.3)),wallZ=-depth/2;
  const positions={};
  for(const {e,u,v} of fp.out){const b=e.bounds;positions[e.id]={position:[u-width/2-(b[0][0]+b[1][0])/2,-b[0][1],wallZ+1+v-(b[0][2]+b[1][2])/2],scale:1,rotation:0}}
  for(const {e,u,v} of wp.out){const b=e.bounds;positions[e.id]={position:[u-width/2-(b[0][0]+b[1][0])/2,wallBase+v-(b[0][1]+b[1][1])/2,wallZ-b[0][2]],scale:1,rotation:0}}
  return {width,depth,height,wallZ,positions};
}
