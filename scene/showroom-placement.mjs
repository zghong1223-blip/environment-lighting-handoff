export const FACING={'+Z':{normal:[0,0,1],tangent:[1,0,0],yaw:0},'-Z':{normal:[0,0,-1],tangent:[-1,0,0],yaw:Math.PI},'+X':{normal:[1,0,0],tangent:[0,0,-1],yaw:Math.PI/2},'-X':{normal:[-1,0,0],tangent:[0,0,1],yaw:-Math.PI/2}};
// Whole footprint coverage, including holes: testing just four corners is insufficient.
export function covered(cells,u0,v0,u1,v1,step=.3){
 if(![u0,v0,u1,v1,step].every(Number.isFinite)||step<=0)return false;
 const set=new Set(cells.map(c=>c.join(','))),eps=1e-6;
 for(let u=Math.floor((u0+eps)/step);u<=Math.floor((u1-eps)/step);u++)for(let v=Math.floor((v0+eps)/step);v<=Math.floor((v1-eps)/step);v++)if(!set.has(u+','+v))return false;
 return true;
}
export const supportLayer=(house,id)=>house.doc.layers.find(l=>l.id===id);
export function validateRecord(r,skuIds){return r&&typeof r.id==='string'&&skuIds.has(r.skuId)&&Array.isArray(r.position)&&r.position.length===3&&r.position.every(v=>Number.isFinite(v)&&Math.abs(v)<1000)&&Number.isFinite(r.scale)&&r.scale>=.05&&r.scale<=10&&Number.isFinite(r.yaw)&&r.support&&['floor','wall','surface','assembly','roof'].includes(r.support.kind)&&typeof r.support.layerId==='string'&&(r.support.kind!=='roof'||typeof r.support.roofId==='string')&&(r.support.kind!=='assembly'||typeof r.support.parentId==='string'&&Array.isArray(r.support.localPosition)&&r.support.localPosition.length===3&&r.support.localPosition.every(Number.isFinite))&&(r.support.kind!=='surface'||typeof r.support.parentId==='string'&&Number.isInteger(r.support.partIndex)&&Number.isInteger(r.support.surfaceIndex)&&(!r.support.localPosition||r.support.localPosition.length===3&&r.support.localPosition.every(Number.isFinite)))}
