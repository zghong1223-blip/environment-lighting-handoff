// Convert only at the renderer boundary. Stored UE exports remain untouched.
export function normalizeHouseLighting(source){
 if(Array.isArray(source.folder_lights)&&['1','1.0','1.1'].includes(String(source.schema_version)))return source;
 if(!Array.isArray(source.lights)||source.light_folder!=='baitian'||!source.post_process||!source.units)throw Error('不支持的户型灯光格式');
 const folder_lights=source.lights.map(light=>{
  const t=light.world_transform,q=t?.rotation_quaternion_xyzw;
  if(!t?.location_cm||!Array.isArray(q)||q.length!==4||!light.parameters)throw Error('户型灯光缺少世界变换或参数');
  return {label:light.actor,properties:{hidden:light.actor_hidden_in_game===true},light_components:[{
   name:light.component,path:light.actor_path,class:'/Script/Engine.'+light.type,
   world_transform:{translation:t.location_cm,rotation:{x:q[0],y:q[1],z:q[2],w:q[3]},scale:t.scale},properties:light.parameters
  }]};
 });
 const pp=source.post_process;
 return {...source,folder_lights,post_process:{...pp,sources:[...(pp.volumes||[]),...(pp.components||[])].map(p=>({
  ...p,controls:p.parameters,settings:p.settings
 }))}};
}
