export function textureSize(spec={}){
 const pair=spec.textureSize_m;
 if(Array.isArray(pair)&&pair.length===2&&pair.every(v=>Number.isFinite(v)&&v>=.01&&v<=100))return [...pair];
 const edge=Number.isFinite(spec.tileSize_m)&&spec.tileSize_m>0?spec.tileSize_m:1;
 return [edge,spec.uvMode==='wallGradient'?(spec.wallHeight_m||3.6):edge];
}
export const textureSizeLabel=spec=>textureSize(spec).map(v=>Number(v.toFixed(3))).join(' × ')+' 米 / 张';

export function appendMaterialSizeEditor(host,{data,artIds,onChange=()=>{}}){
 for(const artId of [...new Set(artIds)]){
  const model=data.models[String(artId)],spec=model?.material;if(!spec)continue;
  const section=document.createElement('section');section.className='material-size-editor';section.style.cssText='padding:12px 0;border-top:1px solid #d7dfd1';
  const h=document.createElement('h3');h.textContent=model.name+' · 贴图尺寸';section.append(h);
  const form=document.createElement('form'),inputs=[];
  const size=textureSize(spec);let expected=[...size];
  for(const [i,label] of ['U 向长度（米）','V 向宽度（米）'].entries()){
   const field=document.createElement('label');field.style.cssText='display:inline-flex;flex-direction:column;gap:4px;margin:0 12px 8px 0';field.textContent=label;
   const input=document.createElement('input');input.type='number';input.min='.01';input.max='100';input.step='.01';input.required=true;input.value=size[i];input.style.width='120px';input.setAttribute('aria-label',model.name+' '+label);field.append(input);form.append(field);inputs.push(input);
  }
  const note=document.createElement('p');note.textContent='一整张贴图对应的实际尺寸。墙面 U 为横向、V 为竖向；地面 U 为 X、V 为 Z。';note.style.cssText='font-size:12px;color:#65735f';form.append(note);
  const button=document.createElement('button');button.type='submit';button.textContent='保存贴图尺寸';const status=document.createElement('p');status.setAttribute('role','status');form.append(button,status);section.append(form);host.append(section);
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(!form.reportValidity())return;button.disabled=true;status.textContent='保存中…';
   try{
    const response=await fetch('/api/material-size',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({artId,size:inputs.map(i=>Number(i.value)),expected})});const result=await response.json();if(!response.ok)throw Error(result.error||'保存失败');
    expected=[...result.textureSize_m];spec.textureSize_m=[...expected];const art=data.tables['美术资源表'].rows.find(a=>Number(a.id)===Number(artId));if(art)art.texturesize=result.texturesize;
    onChange(artId);status.textContent='已保存，场景已按新尺寸更新。';
   }catch(error){status.textContent=error.message}finally{button.disabled=false}
  });
 }
}
