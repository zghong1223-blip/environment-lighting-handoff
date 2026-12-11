const clone = value => structuredClone(value);

export function defaultBlackbox(houseData) {
 const floors = houseData?.floors || [];
 const x = floors.length ? (Math.min(...floors.map(f => f.min[0])) + Math.max(...floors.map(f => f.max[0]))) / 2 : 600;
 const y = floors.length ? (Math.min(...floors.map(f => f.min[1])) + Math.max(...floors.map(f => f.max[1]))) / 2 : 360;
 return {
  version: 1, timeMode: 'timeless',
  cosmos:{enabled:false,background:'#070b24',density:1800,brightness:.85,nebula:.7,twinkle:1,twinkleSpeed:1.5,meteors:true,meteorRate:1,armillary:{enabled:false,anchorSkuId:203,offset:{x:0,y:-160,z:80},radius:310,speed:.12,color:'#c9baff',text:'LUNA · SOMNIA · ASTRA',tilt:-12,yaw:0}},
  lighting: {enabled:true,color:'#fff1dc', intensity:2000, position:{x,y,z:2200}, target:{x,y,z:100}, angle:55, penumbra:.7, distance:4500, exposure:1.05, castShadow:true,
   sky:{enabled:false,color:'#dce8ff',groundColor:'#b4a6c9',intensity:.3,environmentIntensity:.3},lights:[]},
  music: {source:'ambient', url:'', volume:.3, loop:true},
  exterior: {url:'./assets/blackbox/stage.glb', position:{x,y,z:-30}, scale:1, yaw:0,shells:[],groundSigil:{enabled:true,radius:1000,height:0,speed:.045,brightness:1,color:'#dfccff',accent:'#fff0cf'}},
  apply: {hardscape:true, roof:true, furniture:true, furnitureMode:'matching', replaceSkuIds:[], exterior:true}
 };
}

export function blackboxConfig(value, houseData) {
 let input = value;
 if (typeof input === 'string') { try { input = JSON.parse(input); } catch { input = null; } }
 const defaults = defaultBlackbox(houseData);
 if (!input || input.version !== 1) return defaults;
 return {...defaults, ...clone(input),
  cosmos:{...defaults.cosmos,...input.cosmos,armillary:{...defaults.cosmos.armillary,...input.cosmos?.armillary,offset:{...defaults.cosmos.armillary.offset,...input.cosmos?.armillary?.offset}}},
  lighting:{...defaults.lighting,...input.lighting,position:{...defaults.lighting.position,...input.lighting?.position},target:{...defaults.lighting.target,...input.lighting?.target},sky:{...defaults.lighting.sky,...input.lighting?.sky},lights:clone(input.lighting?.lights||[])},
  music:{...defaults.music,...input.music},
  exterior:{...defaults.exterior,...input.exterior,groundSigil:{...defaults.exterior.groundSigil,...input.exterior?.groundSigil},position:{...defaults.exterior.position,...input.exterior?.position}},
  apply:{...defaults.apply,...input.apply}
 };
}

export function mountBlackboxControls(host, initial, {onChange = () => {}, onPreview = () => {},onEditShell=null} = {}) {
 let config = blackboxConfig(initial);
 const number = (path, label, min, max, step=1) => `<label class="blackbox-field"><span>${label}</span><input data-bb="${path}" type="number" min="${min}" max="${max}" step="${step}"></label>`;
 const range = (path, label, min, max, step) => `<label class="blackbox-range"><span>${label}<output data-bb-output="${path}"></output></span><input data-bb="${path}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
 const check = (path, label) => `<label class="blackbox-check"><input data-bb="${path}" type="checkbox">${label}</label>`;
 host.innerHTML = `
  <section class="blackbox-group"><h3>星空与浑天仪</h3>
   ${check('cosmos.enabled','开启环绕星空')}
   <label class="blackbox-field"><span>星空底色</span><input data-bb="cosmos.background" type="color"></label>
   ${range('cosmos.density','星点数量',200,5000,100)}${range('cosmos.brightness','星点亮度',0,2,.05)}${range('cosmos.nebula','蓝紫星云',0,2,.05)}
   ${range('cosmos.twinkle','星星闪烁幅度',0,1,.05)}${range('cosmos.twinkleSpeed','星星闪烁速度',.2,4,.1)}
   ${check('cosmos.meteors','开启流星')}${range('cosmos.meteorRate','流星出现频率',.25,3,.25)}
   ${check('cosmos.armillary.enabled','开启帽子后方文字光轮')}
   ${onEditShell?'<button type="button" data-edit-armillary>光轮操作轴</button>':''}
   <label class="blackbox-field"><span>光轮文字</span><input data-bb="cosmos.armillary.text" type="text" maxlength="60"></label>
   <label class="blackbox-field"><span>光轮颜色</span><input data-bb="cosmos.armillary.color" type="color"></label>
   ${number('cosmos.armillary.radius','外圈半径 · cm',50,1500,10)}${range('cosmos.armillary.speed','旋转速度',0,.5,.01)}
   <span class="blackbox-caption">相对帽子中心偏移 · cm</span><div class="blackbox-vector">${['x','y','z'].map(axis=>number('cosmos.armillary.offset.'+axis,axis.toUpperCase(),-10000,10000,10)).join('')}</div>
   ${number('cosmos.armillary.tilt','前后倾斜 · °',-180,180)}${number('cosmos.armillary.yaw','朝向 · °',-360,360)}
  </section>
  <section class="blackbox-group"><h3>顶部聚光灯</h3>
   ${check('lighting.enabled','开启顶部聚光灯')}
   <label class="blackbox-field"><span>光色</span><input data-bb="lighting.color" type="color"></label>
   ${range('lighting.intensity','强度 · cd',50,12000,50)}
   <span class="blackbox-caption">灯的位置 · cm</span><div class="blackbox-vector">${number('lighting.position.x','X',-10000,10000)}${number('lighting.position.y','Y',-10000,10000)}${number('lighting.position.z','高度 Z',100,10000)}</div>
   <span class="blackbox-caption">照射目标 · cm</span><div class="blackbox-vector">${number('lighting.target.x','X',-10000,10000)}${number('lighting.target.y','Y',-10000,10000)}${number('lighting.target.z','Z',-1000,10000)}</div>
   ${range('lighting.angle','光锥半角 · °',5,85,1)}${range('lighting.penumbra','边缘柔和',0,1,.01)}${range('lighting.exposure','曝光',.2,3,.05)}
   ${number('lighting.distance','照射距离 · cm',100,20000,100)}${check('lighting.castShadow','投射阴影')}
  </section>
  <section class="blackbox-group"><h3>天光</h3>
   ${check('lighting.sky.enabled','开启天光')}
   <label class="blackbox-field"><span>天空颜色</span><input data-bb="lighting.sky.color" type="color"></label>
   <label class="blackbox-field"><span>地面反弹颜色</span><input data-bb="lighting.sky.groundColor" type="color"></label>
   ${range('lighting.sky.intensity','天光强度',0,3,.05)}
   ${range('lighting.sky.environmentIntensity','环境反射',0,3,.05)}
  </section>
  <section class="blackbox-group"><h3>新增灯光</h3>
   <div class="blackbox-light-actions"><button type="button" data-add-light="point">＋ 点光源</button><button type="button" data-add-light="spot">＋ 聚光灯</button><button type="button" data-add-light="directional">＋ 平行光</button></div>
   <div data-light-list></div>
  </section>
  <section class="blackbox-group"><h3>背景音乐</h3>
   <label class="blackbox-field"><span>音源</span><select data-bb="music.source"><option value="ambient">套装氛围乐</option><option value="url">音频文件</option><option value="off">关闭</option></select></label>
   <label class="blackbox-field"><span>音频地址</span><input data-bb="music.url" type="text" placeholder="https://… 或已上传的音频地址"></label>
   <label class="blackbox-upload">上传音频<input data-upload="audio" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a"></label>
   ${range('music.volume','音量',0,1,.01)}${check('music.loop','循环播放')}<button type="button" data-bb-preview>试听音乐</button>
  </section>
  <section class="blackbox-group"><h3>地面月辉法阵</h3>
   ${check('exterior.groundSigil.enabled','开启旋转地面法阵')}
   <p class="blackbox-caption">替换默认实体底盘。月牙、星芒与多层光环缓慢反向旋转，不影响室内地板与家具。</p>
   <label class="blackbox-field"><span>月光颜色</span><input data-bb="exterior.groundSigil.color" type="color"></label>
   <label class="blackbox-field"><span>星纹颜色</span><input data-bb="exterior.groundSigil.accent" type="color"></label>
   ${range('exterior.groundSigil.brightness','法阵亮度',0,2,.05)}${range('exterior.groundSigil.speed','法阵旋转速度',0,.2,.005)}
   ${number('exterior.groundSigil.radius','法阵半径 · cm',100,3000,10)}${number('exterior.groundSigil.height','相对外景高度 · cm',-1000,1000,1)}
  </section>
  <section class="blackbox-group"><h3>新外景</h3>
   <label class="blackbox-field"><span>外景 GLB</span><input data-bb="exterior.url" type="text"></label>
   <label class="blackbox-upload">上传外景 GLB<input data-upload="exterior" type="file" accept=".glb,model/gltf-binary"></label>
   <div class="blackbox-vector">${number('exterior.position.x','X · cm',-10000,10000)}${number('exterior.position.y','Y · cm',-10000,10000)}${number('exterior.position.z','Z · cm',-10000,10000)}</div>
   <div class="blackbox-vector">${number('exterior.scale','缩放',.01,100,.05)}${number('exterior.yaw','朝向 · °',-360,360,1)}</div>
  </section>
  <section class="blackbox-group"><h3>应用内容</h3>
   <div class="blackbox-checks">${check('apply.hardscape','硬装与包边')}${check('apply.roof','屋顶')}${check('apply.furniture','家具布置')}${check('apply.exterior','替换外景')}</div>
   <label class="blackbox-field"><span>家具替换方式</span><select data-bb="apply.furnitureMode"><option value="matching">替换套装中包含的同 SKU 家具</option><option value="all">替换当前全部家具</option></select></label>
   <label class="blackbox-field"><span>额外替换的现有 SKU</span><input data-bb="apply.replaceSkuIds" type="text" placeholder="多个 SKU 用逗号隔开"></label>
  </section><p class="blackbox-form-status" role="status"></p>`;
 const shellSection=document.createElement('section');shellSection.className='blackbox-group';
 shellSection.innerHTML='<h3>外壳模型</h3><label class="blackbox-upload">添加外壳 GLB<input data-upload="shell" type="file" accept=".glb,model/gltf-binary"></label><div data-shell-list></div>';
 host.querySelector('[data-bb="apply.hardscape"]').closest('section').before(shellSection);
 host.prepend(host.querySelector('[data-light-list]').closest('section'));
 host.prepend(host.querySelector('[data-bb="lighting.sky.enabled"]').closest('section'));
 host.prepend(host.querySelector('[data-bb="cosmos.enabled"]').closest('section'));
 host.querySelector('[data-bb="cosmos.enabled"]').closest('section').after(host.querySelector('[data-bb="exterior.groundSigil.enabled"]').closest('section'));
 function renderShells(){
  host.querySelector('[data-shell-list]').innerHTML=config.exterior.shells.map((shell,index)=>{
   const path='exterior.shells.'+index;
   return `<fieldset class="blackbox-extra-light"><legend>外壳 ${index+1}</legend><button type="button" data-remove-shell="${index}">移除外壳</button>${onEditShell?`<button type="button" data-edit-shell="${index}">操作轴拖动</button>`:''}${check(path+'.enabled','显示外壳')}
    <label class="blackbox-field"><span>名称</span><input data-bb="${path}.name" type="text" maxlength="80"></label>
    <label class="blackbox-field"><span>模型地址</span><input data-bb="${path}.url" type="text"></label>
    <span class="blackbox-caption">位置 · cm</span><div class="blackbox-vector">${['x','y','z'].map(axis=>number(path+'.position.'+axis,axis.toUpperCase(),-10000,10000,.1)).join('')}</div>
    <span class="blackbox-caption">各轴缩放</span><div class="blackbox-vector">${['x','y','z'].map(axis=>number(path+'.scale.'+axis,axis.toUpperCase(),.01,100,.01)).join('')}</div>
    ${number(path+'.yaw','朝向 · °',-360,360,1)}</fieldset>`;
  }).join('');
 }
 host.addEventListener('click',event=>{
  if(event.target.closest('[data-edit-armillary]')){onEditShell('__armillary');return}
  const edit=event.target.closest('[data-edit-shell]');
  if(edit){onEditShell(config.exterior.shells[Number(edit.dataset.editShell)].id);return}
  const button=event.target.closest('[data-remove-shell]');if(!button)return;
  config.exterior.shells.splice(Number(button.dataset.removeShell),1);renderShells();sync();onChange(clone(config),'exterior.shells');
 });
 function renderLights(){
  host.querySelector('[data-light-list]').innerHTML=config.lighting.lights.map((light,index)=>{
   const path='lighting.lights.'+index;
   const vector=(key,label)=>`<span class="blackbox-caption">${label} · cm</span><div class="blackbox-vector">${['x','y','z'].map(axis=>number(path+'.'+key+'.'+axis,axis.toUpperCase(),-10000,10000)).join('')}</div>`;
   return `<fieldset class="blackbox-extra-light"><legend>灯光 ${index+1}</legend><button type="button" data-remove-light="${index}">删除灯光</button>
    ${check(path+'.enabled','开启灯光')}
    <label class="blackbox-field"><span>名称</span><input data-bb="${path}.name" type="text" maxlength="80"></label>
    <label class="blackbox-field"><span>类型</span><select data-bb="${path}.type"><option value="point">点光源</option><option value="spot">聚光灯</option><option value="directional">平行光</option></select></label>
    <label class="blackbox-field"><span>颜色</span><input data-bb="${path}.color" type="color"></label>
    ${range(path+'.intensity',light.type==='directional'?'强度 · lux':'强度 · cd',0,light.type==='directional'?20:12000,light.type==='directional'?.05:10)}
    ${vector('position','灯的位置')}${light.type!=='point'?vector('target','照射目标'):''}
    ${light.type==='spot'?range(path+'.angle','光锥半角 · °',5,85,1)+range(path+'.penumbra','边缘柔和',0,1,.01):''}
    ${light.type!=='directional'?number(path+'.distance','照射距离 · cm',100,20000,100):''}${check(path+'.castShadow','投射阴影')}
   </fieldset>`;
  }).join('');
 }
 host.addEventListener('click',event=>{
  const add=event.target.closest('[data-add-light]'),remove=event.target.closest('[data-remove-light]');
  if(!add&&!remove)return;
  if(add){
   const type=add.dataset.addLight,target=clone(config.lighting.target);
   config.lighting.lights.push({id:crypto.randomUUID(),name:({point:'点光源',spot:'聚光灯',directional:'平行光'})[type],type,enabled:true,color:'#fff1dc',intensity:type==='directional'?1:type==='spot'?400:100,position:{x:target.x,y:target.y+300,z:500},target,angle:45,penumbra:.7,distance:3000,castShadow:false});
  }else config.lighting.lights.splice(Number(remove.dataset.removeLight),1);
  renderLights();sync();onChange(clone(config),'lighting.lights');
 });
 function get(path) { return path.split('.').reduce((value,key) => value?.[key],config); }
 function set(path,value) { const keys=path.split('.'), key=keys.pop(); keys.reduce((value,key) => value[key],config)[key]=value; }
 function sync() {
  for (const field of host.querySelectorAll('[data-bb]')) {
   const value=get(field.dataset.bb);
   if (field.type==='checkbox') field.checked=!!value;
   else field.value=Array.isArray(value)?value.join(', '):value??'';
  }
  for (const output of host.querySelectorAll('[data-bb-output]')) output.value=String(get(output.dataset.bbOutput));
 }
 host.addEventListener('input',event => {
  const field=event.target.closest('[data-bb]'); if(!field)return;
  let value=field.type==='checkbox'?field.checked:['number','range'].includes(field.type)?Number(field.value):field.value;
  if(field.type==='number'&&!field.validity.valid)return;
  if(field.dataset.bb==='apply.replaceSkuIds')value=String(value).split(/[,，\s]+/).filter(Boolean).map(Number).filter(n=>Number.isInteger(n)&&n>0);
  set(field.dataset.bb,value);
  if(['cosmos.armillary.tilt','cosmos.armillary.yaw'].includes(field.dataset.bb))delete config.cosmos.armillary.rotationQuaternion;
  if(/^exterior\.shells\.\d+\.yaw$/.test(field.dataset.bb))delete config.exterior.shells[Number(field.dataset.bb.split('.')[2])].rotationQuaternion;
  if(field.dataset.bb.endsWith('.type')){
   const light=config.lighting.lights[Number(field.dataset.bb.split('.')[2])];
   light.intensity=value==='directional'?1:value==='spot'?400:100;renderLights();sync();
  }
  for(const output of host.querySelectorAll('[data-bb-output]'))output.value=String(get(output.dataset.bbOutput));
  onChange(clone(config),field.dataset.bb);
 });
 host.querySelector('[data-bb-preview]').onclick=()=>onPreview(clone(config));
 for(const field of host.querySelectorAll('[data-upload]'))field.onchange=async()=>{
  const file=field.files[0];if(!file)return;
  const status=host.querySelector('[role=status]');status.textContent='正在上传 '+file.name+'…';
  try{
   const kind=field.dataset.upload==='shell'?'exterior':field.dataset.upload;
   const response=await fetch('/api/blackbox-media?'+new URLSearchParams({kind,name:file.name}),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file});
   const result=await response.json();if(!response.ok)throw Error(result.error||'上传失败');
   const key=field.dataset.upload==='shell'?'exterior.shells':field.dataset.upload==='audio'?'music.url':'exterior.url';
   if(field.dataset.upload==='shell'){
    config.exterior.shells.push({id:crypto.randomUUID(),name:file.name,url:result.url,enabled:true,position:{...config.exterior.position,z:0},scale:{x:1,y:1,z:1},yaw:0});renderShells();
   }else set(key,result.url);
   if(field.dataset.upload==='audio')config.music.source='url';
   sync();onChange(clone(config),key);status.textContent='已上传 '+file.name;
  }catch(error){status.textContent=error.message}
 };
 renderLights();renderShells();sync();
 return {get value(){return clone(config)},set(value){config=blackboxConfig(value);renderLights();renderShells();sync()},updateTransforms(value){config=blackboxConfig(value);sync()},updateShellPosition(id,position){const shell=config.exterior.shells.find(item=>item.id===id);if(shell){shell.position=clone(position);sync()}}};
}


