import * as THREE from 'three';
import {blackboxConfig,mountBlackboxControls} from './blackbox-config.mjs';
import {createBlackboxMusic} from './blackbox-music.mjs';
import {loadingMarkup,loadingCSS,installLoadingUI} from './blackbox-loading.mjs';
import {createShellControls} from './blackbox-shell-controls.mjs';
import {createBlackboxCosmos} from './blackbox-cosmos.mjs';
import {createGroundSigil,usesSigilInsteadOfStage} from './blackbox-ground-sigil.mjs';
import {savedQuaternion,applySavedQuaternion,savedVector} from './blackbox-transform.mjs';
import {warmVisibleBulbs} from './night-reading-render.mjs';

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const copy=value=>structuredClone(value);

export function createBlackboxExperience({scene,camera,renderer,orbit,lighting,load,stageWrap,onChange,onSave,onFrame,onVisibility,onEnterRequested,onMessage,onShellEdit,onInvalidate,getAnchor,readingNightFor=()=>false}) {
 const cosmos=createBlackboxCosmos({scene,camera,getAnchor});
 const groundSigil=createGroundSigil();
 const exterior=new THREE.Group();exterior.name='套装外景';exterior.visible=false;scene.add(exterior);
 const cache=new Map();let active=null,phoneHost=null,screenPlaceholder=null,busy=false,version=0;
 const bulbMaterials=new Set();
 function clearExterior(){
  exterior.clear();
  for(const material of bulbMaterials)material.dispose();
  bulbMaterials.clear();
 }
 const style=document.createElement('style');style.textContent=loadingCSS;document.head.append(style);
 const dialog=document.createElement('dialog');dialog.className='blackbox-confirm';
 dialog.innerHTML='<p class="blackbox-kicker">进入套装</p><h2 data-box-name></h2><p>确认后将更新硬装、屋顶、部分家具布置与外景，并播放这间套装的背景音乐。</p><p>这是一个没有四季和昼夜变化的空间。进入保存的专属光环境，可包含星空、旋转光轮和灯光。</p><div class="blackbox-confirm-actions"><button type="button" data-cancel>暂不进入</button><button type="button" data-confirm>确认进入</button></div>';
 document.body.append(dialog);
 const panel=document.createElement('aside');panel.id='blackboxLightPanel';panel.className='blackbox-panel';panel.hidden=true;
 panel.innerHTML='<div class="blackbox-panel-heading"><div><small>套装</small><h2>光环境设计</h2></div><button type="button" data-close aria-label="关闭光环境面板">×</button></div><div data-controls></div><div class="blackbox-panel-footer"><button type="button" data-save>保存套装环境</button><span role="status"></span></div>';
 document.body.append(panel);
 const status=panel.querySelector('.blackbox-panel-footer [role=status]');
 const shellControls=createShellControls({scene,camera,canvas:renderer.domElement,orbit,host:stageWrap,
  onBegin:()=>{onShellEdit();panel.hidden=true},
  onTransform:(id,root)=>{
   if(!active)return;
   if(id==='__armillary')active.config.cosmos.armillary=cosmos.captureTransform();
   else{const shell=active.config.exterior.shells.find(item=>item.id===id);if(!shell)return;shell.position=savedVector(root.position.clone().multiplyScalar(100));shell.scale=savedVector(root.scale);shell.rotationQuaternion=savedQuaternion(root.quaternion)}
   controls.updateTransforms(active.config);onChange(copy(active.config));
  },
  onSave:saveEnvironment,invalidate:()=>{renderer.shadowMap.needsUpdate=true;onInvalidate()}
 });
 const music=createBlackboxMusic((text,playing)=>{
  const button=phoneHost?.querySelector('[data-phone-music]');
  if(button){button.textContent=playing?'暂停音乐':'播放音乐';button.setAttribute('aria-pressed',String(playing));button.title=text}
  if(text.includes('失败')||text.includes('请先'))status.textContent=text;
 });
 const controls=mountBlackboxControls(panel.querySelector('[data-controls]'),null,{
  onChange:(config,field)=>{
   if(!active)return;active.config=config;if(!field.startsWith('cosmos.'))lighting.applyBlackbox(config.lighting,{readingNight:readingNightFor(active.id)});cosmos.apply(config.cosmos);
   music.volume(config.music.volume);
   if(music.playing&&(field==='music.source'||field==='music.url'||field==='music.loop'))void music.play(config.music);
   if(field.startsWith('exterior.groundSigil.')&&field!=='exterior.groundSigil.enabled'){groundSigil.apply(config.exterior);onInvalidate()}
   else if(field.startsWith('exterior.')||field==='apply.exterior')void updateExterior(config).catch(error=>{status.textContent=error.message});
   if(field.startsWith('cosmos.'))refreshControls();onChange(copy(config));onVisibility();
  },
  onPreview:config=>void music.play(config.music),onEditShell:editShell
 });
 panel.querySelector('[data-close]').onclick=()=>{panel.hidden=true};
 async function saveEnvironment(){
  if(!active||active.readOnly)throw Error('请进入套装编辑后保存');
  const button=panel.querySelector('[data-save]');button.disabled=true;status.textContent='正在保存…';
  try{await onSave(copy(active.config));status.textContent='已保存到套装配置'}catch(error){status.textContent=error.message;throw error}finally{button.disabled=false}
 }
 panel.querySelector('[data-save]').onclick=()=>void saveEnvironment().catch(()=>{});
 function openPanel(){if(!active)return;shellControls.close();controls.set(active.config);panel.hidden=false;status.textContent=''}
 function editShell(id){
  if(!active){onMessage('请先载入套装再操作光轮或外壳。',true);return}
  if(phoneHost)closePhone();
  if(id==='__armillary'&&!active.config.cosmos.armillary.enabled){
   active.config.cosmos.armillary.enabled=true;cosmos.apply(active.config.cosmos);
  }
  const shell=active.config.exterior.shells.find(item=>item.id===id);
  if(shell&&!shell.enabled){onMessage('请先勾选这件外壳的“显示外壳”，再使用操作轴。',true);return}
  // Viewing a layout still permits deliberate environment editing. Furniture stays read-only.
  active.readOnly=false;panel.querySelector('[data-save]').disabled=false;panel.querySelector('[data-save]').title='保存当前环境配置，不改变查看页的家具布局';
  controls.updateTransforms(active.config);onChange(copy(active.config));refreshControls();
  if(!shellControls.open(id))onMessage('没有可操作的光轮或外壳，请先开启光轮或显示外壳。',true);
 }
 function refreshControls(){shellControls.refresh([...exterior.children.filter(root=>root.userData.blackboxShellId),...(cosmos.editableRoot?[cosmos.editableRoot]:[])],active?.readOnly)}
 async function source(url){
  if(!cache.has(url))cache.set(url,load(url).catch(error=>{cache.delete(url);throw error}));
  return cache.get(url);
 }
 async function prepare(config){
  if(!config.apply.exterior)return {stage:null,shells:[]};
  const [stage,shells]=await Promise.all([usesSigilInsteadOfStage(config)?null:source(config.exterior.url),Promise.all((config.exterior.shells||[]).filter(item=>item.enabled).map(async item=>({item,model:await source(item.url)})))]);
  return {stage,shells};
 }
 function poseExterior(config,prepared){
  clearExterior();
  const place=(model,settings)=>{
   const root=new THREE.Group();root.add(model.clone(true));root.name=settings.name||'套装外景';
   if(settings.id==='reading-room-lit-bulbs'&&readingNightFor(active?.id)){
    for(const material of warmVisibleBulbs(root))bulbMaterials.add(material);
   }
   const p=settings.position;root.position.set(p.x/100,p.z/100,p.y/100);root.rotation.y=-settings.yaw*Math.PI/180;
   if(settings.rotationQuaternion)applySavedQuaternion(root.quaternion,settings.rotationQuaternion);
   const scale=settings.scale;
   if(typeof scale==='number')root.scale.setScalar(scale);else root.scale.set(scale.x,scale.z,scale.y);
   exterior.add(root);
   if(settings.id)root.userData.blackboxShellId=settings.id;
  };
  if(prepared.stage)place(prepared.stage,config.exterior);
  groundSigil.apply(config.apply.exterior?config.exterior:null);if(groundSigil.root.visible)exterior.add(groundSigil.root);
  for(const {item,model}of prepared.shells)place(model,item);
  exterior.traverse(node=>{if(node.isMesh){node.receiveShadow=!node.parent?.userData.blackboxGroundSigil;node.castShadow=false}});
  exterior.updateMatrixWorld(true);
  refreshControls();
 }
 async function updateExterior(config){
  const request=++version,model=await prepare(config);if(request!==version)return;
  poseExterior(config,model);onVisibility();onFrame();
 }
 async function configure(descriptor,{playMusic=false}={}){
  const config=blackboxConfig(descriptor.config);const model=await prepare(config);
  active={id:descriptor.id,name:descriptor.name,config,readOnly:!!descriptor.readOnly};
  panel.querySelector('[data-save]').disabled=active.readOnly;
  panel.querySelector('[data-save]').title=active.readOnly?'进入 3D 编辑后可保存环境':'';
  cosmos.apply(config.cosmos);poseExterior(config,model);controls.set(config);lighting.applyBlackbox(config.lighting,{readingNight:readingNightFor(active.id)});
  document.body.classList.add('blackbox-active');
  if(playMusic)void music.play(config.music);
  onVisibility();
 }
 function closePhone(){
  if(!phoneHost)return;
  document.body.append(panel);panel.hidden=true;
  screenPlaceholder.replaceWith(stageWrap);screenPlaceholder=null;
  phoneHost.remove();phoneHost=null;document.body.classList.remove('blackbox-phone-active');onFrame();
 }
 function phone(name){
  shellControls.close();
  const wrapper=document.createElement('div');wrapper.innerHTML=loadingMarkup({device:true});phoneHost=wrapper.firstElementChild;
  phoneHost.className='blackbox-phone-host';
  const device=phoneHost.querySelector('.sen-boot-phone');
  const viewport=document.createElement('div');viewport.className='blackbox-phone-viewport';
  screenPlaceholder=document.createComment('blackbox-stage');stageWrap.before(screenPlaceholder);viewport.append(stageWrap);device.prepend(viewport);
  const chrome=document.createElement('div');chrome.className='blackbox-phone-chrome';
  chrome.innerHTML='<div class="blackbox-phone-heading"><button type="button" data-phone-back aria-label="返回编辑">‹</button><div><small>套装</small><strong></strong></div></div><nav class="blackbox-phone-tools"><button type="button" data-phone-frame>全景</button><button type="button" data-phone-light>光环境</button><button type="button" data-phone-music aria-pressed="false">播放音乐</button></nav>';
  chrome.querySelector('strong').textContent=name;device.append(chrome,panel);
  document.body.append(phoneHost);document.body.classList.add('blackbox-phone-active');
  phoneHost.querySelector('[data-phone-back]').onclick=()=>{if(!busy)closePhone()};
  phoneHost.querySelector('[data-phone-frame]').onclick=onFrame;
  phoneHost.querySelector('[data-phone-light]').onclick=openPanel;
  phoneHost.querySelector('[data-phone-music]').onclick=()=>{if(active)void music.toggle(active.config.music)};
  installLoadingUI();
 }
 async function confirm(name){
  dialog.querySelector('[data-box-name]').textContent=name;dialog.showModal();
  return new Promise(resolve=>{
   dialog.querySelector('[data-cancel]').onclick=()=>{dialog.close();resolve(false)};
   dialog.querySelector('[data-confirm]').onclick=()=>{dialog.close();resolve(true)};
   dialog.oncancel=event=>{event.preventDefault();dialog.close();resolve(false)};
  });
 }
 async function enter(descriptor,transaction,{confirmed=false}={}){
  if(busy)return false;
  busy=true;
  if(!confirmed&&!await confirm(descriptor.name)){busy=false;return false}
 const previous=active?copy(active):null;
  music.stop();void music.unlock();phone(descriptor.name);
  try{
   const config=blackboxConfig(descriptor.config);
   const [prepared]=await Promise.all([transaction.prepare(),prepare(config),pause(550)]);
   await configure({...descriptor,config});await transaction.commit(prepared);
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   onFrame();void music.play(config.music);window.__SEN_LOADING.ready();return true;
  }catch(error){
   try{await transaction.rollback()}catch(rollbackError){console.error(rollbackError)}
   try{if(previous)await configure(previous);else clear()}catch(restoreError){console.error(restoreError)}
   music.stop();if(!phoneHost)phone(descriptor.name);
   window.__SEN_LOADING.fail('套装暂时无法载入。'+error.message);
   phoneHost.querySelector('.sen-loading-card').style.visibility='visible';
   const retry=phoneHost.querySelector('.sen-loading-retry');
   if(retry)retry.onclick=()=>{closePhone();void enter(descriptor,transaction,{confirmed:true})};
   onMessage('套装切换失败。'+error.message,true);return false;
  }finally{busy=false}
 }
 function clear({notify=true}={}){
  version++;active=null;shellControls.close();music.stop();clearExterior();exterior.visible=false;groundSigil.apply(null);cosmos.apply(null);lighting.applyBlackbox(null);panel.hidden=true;
  document.body.classList.remove('blackbox-active');closePhone();if(notify)onVisibility();
 }
 return {
  configure,enter,clear,openPanel,update:now=>{cosmos.update(now);groundSigil.update(now)},editShell,
  get shellEditing(){return shellControls.editing},get editableShells(){return !!active&&(exterior.children.some(root=>root.userData.blackboxShellId)||!!cosmos.editableRoot)},
  get active(){return active},get phoneActive(){return !!phoneHost},get busy(){return busy},
  coversExterior(){return !!active?.config.apply.exterior&&exterior.children.length>0},
  visibility(level,visible){exterior.visible=!!active?.config.apply.exterior&&exterior.children.length>0&&visible&&(level==='all'||level==='L1');shellControls.visibility(exterior.visible||!!cosmos.editableRoot)},
  bounds(){return (exterior.visible?new THREE.Box3().setFromObject(exterior):new THREE.Box3()).union(cosmos.bounds())},
  requestPhone(){if(active&&!busy)onEnterRequested(active)},
  dispose(){clear();cosmos.dispose();groundSigil.dispose();shellControls.dispose();music.dispose();dialog.remove();panel.remove();style.remove();scene.remove(exterior)}
 };
}

