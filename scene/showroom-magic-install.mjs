import * as THREE from 'three';
import {cornerMounts} from './showroom-corner-mount.mjs';
import {roofDefinitions} from './showroom-roof.js';

// Explicit opt-in URL used by the preview's "摆入当前小屋" action.
// Additions are merged into the current in-memory layout; existing items stay intact.
export async function installMagicRoofSet(ctx){
 const {params,house,records,objects,makeObject,applyPose,attach,scene,checkpoint,visibility,select,save,frame,message}=ctx;
 if(params.get('magicInstall')!=='1')return;
 const config=await(await fetch('./magic-roof-assets.json')).json(),books=config.items.find(a=>a.key==='books'),banner=config.items.find(a=>a.key==='banner');
 const definitions=roofDefinitions(house),roof=definitions[0],mounts=cornerMounts(house).sort((a,b)=>b.point[1]-a.point[1]);
 const mount=mounts.find(m=>m.support.cornerEndpoint===0&&house.doc.layers.find(l=>l.id===m.support.layerId)?.walls.find(w=>w.id===m.support.wallId)?.facing==='+X')||mounts[0];
 if(books&&!roof||banner&&!mount)throw Error('当前户型没有对应的摆放挂点');
 if(!books&&!banner)return;
 const candidates=[];
 if(books){const xs=roof.cells.map(c=>c[0]),zs=roof.cells.map(c=>c[1]),step=(roof.gridSize||300)/1000,maxX=roof.origin[0]/1000+(Math.max(...xs)+1)*step,maxZ=roof.origin[2]/1000+(Math.max(...zs)+1)*step;candidates.push({asset:books,position:[Math.min(5.4,maxX-1.5),roof.origin[1]/1000,Math.min(5.4,maxZ-.9)],yaw:0,support:{kind:'roof',layerId:roof.layerId,roofId:roof.id}})}
 if(banner)candidates.push({asset:banner,position:mount.point,yaw:mount.yaw,support:mount.support});
 const staged=[];for(const {asset,position,yaw,support} of candidates){if(records.some(r=>r.skuId===asset.skuId))continue;const r={id:crypto.randomUUID(),skuId:asset.skuId,position:[...position],yaw,scale:1,tilt:0,support:{...support}},g=await makeObject(r.skuId,r);applyPose(r,g);attach(r,g);staged.push({r,g})}
 if(staged.length){checkpoint();for(const {r,g} of staged){records.push(r);g.userData.recordId=r.id;objects.set(r.id,g);scene.add(g)}visibility();select(staged[0].r.id);save()}
 const bounds=new THREE.Box3();for(const {asset} of candidates){const r=records.find(r=>r.skuId===asset.skuId),g=objects.get(r?.id);if(g)bounds.union(new THREE.Box3().setFromObject(g))}if(!bounds.isEmpty())frame(bounds);
 message('已摆好墙角旗帜，现有小屋与家具已保留。');
 // Avoid adding again on refresh; future adjustments use normal scene controls.
 const url=new URL(location.href);url.searchParams.delete('magicInstall');history.replaceState(null,'',url);
}
