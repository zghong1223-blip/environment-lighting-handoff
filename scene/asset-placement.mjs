export const MODEL_BUILD_IDS=[2,3,4,5,6,7,9,10,11,12,13,16,17,18,19,20,21];
export function placementKindFor(buildid){return [5,7,21].includes(Number(buildid))?'roof':[6,9,10,11,17,18].includes(Number(buildid))?'wall':'floor'}
export function placementFor(model,edit=model?.assetEdit){const id=edit?.buildid??model?.buildid;return id!=null?placementKindFor(id):model.placement}
export const WALL_FACES=['-Z','+Z','-X','+X'];
export function wallYaw(edit){return ({'-Z':0,'+Z':Math.PI,'-X':-Math.PI/2,'+X':Math.PI/2})[edit?.wallFace]??0}
export function rotateWallPoint(point,edit,inverse=false){
 const angle=wallYaw(edit)*(inverse?-1:1),c=Math.round(Math.cos(angle)),s=Math.round(Math.sin(angle));
 return [c*point[0]+s*point[2],point[1],-s*point[0]+c*point[2]];
}
export function orientedBounds(model,edit){
 const [lo,hi]=model.sourceBounds_m||model.bounds_m,points=[];
 for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])points.push(rotateWallPoint([x,y,z],edit));
 return [0,1].map(side=>[0,1,2].map(i=>Math[side?'max':'min'](...points.map(p=>p[i]))));
}
export function placementAnchor(model,buildid,edit){
 if([17,18].includes(Number(buildid)))return rotateWallPoint(model.cornerMount?.anchor||[0,0,0],edit);
 const [lo,hi]=orientedBounds(model,edit);
 if(Number(buildid)===21)return [(lo[0]+hi[0])/2,hi[1],(lo[2]+hi[2])/2];
 return placementKindFor(buildid)==='wall'?[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]]:[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];
}
// Raw imports may use a centred GLB origin. First-time editing must use the
// same bottom/back mounting convention as changing placement type. Saved
// edits are intentional (including offsets below the plane), so keep them.
export function initialAssetEdit(model){
 if(model.assetEdit)return structuredClone(model.assetEdit);
 const buildid=Number(model.buildid??(model.placement==='wall'?6:model.placement==='roof'?7:2));
 return {scale:1,offset:[0,0,0],buildid,anchor:placementAnchor(model,buildid),surfaces:structuredClone(model.surfaces||[]),lights:structuredClone(model.lights||[])};
}
export function rotationQuaternion(edit){
 const [x,y,z]=(edit?.rotation||[0,0,0]).map(v=>v*Math.PI/360),a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
 return [b*c*e+a*d*f,a*d*e-b*c*f,a*c*f+b*d*e,a*c*e-b*d*f];
}
export function rotateAssetVector(p,edit,inverse=false){
 const q=rotationQuaternion(edit),[x,y,z]=q.map((v,i)=>i<3&&inverse?-v:v),w=q[3];
 const t=[2*(y*p[2]-z*p[1]),2*(z*p[0]-x*p[2]),2*(x*p[1]-y*p[0])];
 return [p[0]+w*t[0]+y*t[2]-z*t[1],p[1]+w*t[1]+z*t[0]-x*t[2],p[2]+w*t[2]+x*t[1]-y*t[0]];
}
export function applyAssetTransform(object,edit){
 const [x,y,z,w]=rotationQuaternion(edit),s=Math.sin(wallYaw(edit)/2),c=Math.cos(wallYaw(edit)/2);
 object.quaternion.set(x*c-z*s,y*c+w*s,z*c+x*s,w*c-y*s);
 object.scale.fromArray(modelScale(edit));object.position.fromArray(visualOffset(edit));return object;
}
export function visualOffset(edit){const s=assetScale(edit),a=rotateAssetVector(s.map((v,i)=>v*(edit.anchor?.[i]||0)),edit);return edit.offset.map((v,i)=>v-a[i])}
export function acceptsSupport(buildid,support){
 if(!support)return false;
 if([3,10,20].includes(Number(buildid)))return ['wall','floor','surface'].includes(support.kind);
 const kind=placementKindFor(buildid);
 if(kind==='roof'||kind==='wall')return support.kind===kind;
 if(support.kind==='floor')return true;
 if(support.kind==='assembly')return true;
 return support.kind==='surface';
}

// Axis multipliers are in the oriented X/Y/Z axes shown by the editor.
// Keep the legacy scalar as the overall proportional multiplier.
export function assetScale(edit){return (edit?.axisScale||[1,1,1]).map(v=>v*(edit?.scale??1))}
export function modelScale(edit){const s=assetScale(edit);return Math.abs(Math.sin(wallYaw(edit)))>.5?[s[2],s[1],s[0]]:s}
export function validAssetScale(edit){const a=edit?.axisScale||[1,1,1];return Number.isFinite(edit?.scale)&&edit.scale>=.01&&edit.scale<=100&&Array.isArray(a)&&a.length===3&&a.every(v=>Number.isFinite(v)&&v>=.0001&&v<=10000)&&assetScale(edit).every(v=>v>=.01&&v<=100)}
export function assetDimensions(model,edit){const b=orientedBounds(model,edit),s=assetScale(edit),basis=s.map((v,i)=>rotateAssetVector(s.map((_,j)=>i===j?v:0),edit));return [0,1,2].map(i=>basis.reduce((n,p,j)=>n+Math.abs(p[i])*(b[1][j]-b[0][j]),0)*1000)}
export function sourceToEditedPoint(point,edit){const s=assetScale(edit),o=visualOffset(edit);return rotateAssetVector(rotateWallPoint(point,edit).map((v,i)=>v*s[i]),edit).map((v,i)=>v+o[i])}
export function editedToSourcePoint(point,edit){const s=assetScale(edit),o=visualOffset(edit);return rotateWallPoint(rotateAssetVector(point.map((v,i)=>v-o[i]),edit,true).map((v,i)=>v/s[i]),edit,true)}
export function resizedAssetEdit(model,edit,axis,millimetres,uniform=false){
 if(!Number.isInteger(axis)||axis<0||axis>2||!Number.isFinite(millimetres)||millimetres<=0)throw Error('尺寸须为大于 0 的数值');
 const current=assetDimensions(model,edit)[axis];if(!(current>0))throw Error('无法测量当前轴尺寸');
 const next=structuredClone(edit),factor=millimetres/current;
 if(uniform)next.scale*=factor;else{const b=orientedBounds(model,edit),basis=rotateAssetVector([0,1,2].map(i=>i===axis?1:0),edit),contribution=Math.abs(basis[axis])*(b[1][axis]-b[0][axis])*assetScale(edit)[axis]*1000;if(contribution<1e-6)throw Error('当前朝向请使用整体等比缩放，或先归零旋转再改单轴尺寸');next.axisScale=[...(next.axisScale||[1,1,1])];next.axisScale[axis]*=1+(millimetres-current)/contribution}
 if(!validAssetScale(next))throw Error('各轴缩放须在 0.01–100 之间');return next;
}

export function sourceToEditedDirection(point,edit){const s=assetScale(edit),p=rotateAssetVector(rotateWallPoint(point,edit).map((v,i)=>v*s[i]),edit),n=Math.hypot(...p);return p.map(v=>v/n)}
export function editedToSourceDirection(point,edit){const s=assetScale(edit),p=rotateWallPoint(rotateAssetVector(point,edit,true).map((v,i)=>v/s[i]),edit,true),n=Math.hypot(...p);return p.map(v=>v/n)}
export function assetRangeScale(edit){return Math.max(...assetScale(edit))}
