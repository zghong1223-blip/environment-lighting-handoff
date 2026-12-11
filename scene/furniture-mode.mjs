// Furniture editing and object actions are deliberately mutually exclusive.
export function createFurnitureMode({host,editTargets=[],beforeChange=()=>true,onChange=()=>{}}){
 let observing=false,locked=false;
 const panel=document.createElement('div');panel.className='furniture-mode';
 const label=document.createElement('span');label.className='furniture-mode-label';label.setAttribute('role','status');
 const hint=document.createElement('small');hint.className='furniture-mode-hint';
 const button=document.createElement('button');button.type='button';button.id='toggleFurnitureMode';button.disabled=true;
 const text=document.createElement('div');text.append(label,hint);panel.append(text,button);host.prepend(panel);
 function render(){
  document.body.dataset.furnitureMode=observing?'observe':'edit';
  label.textContent=observing?'观察模式':'编辑模式';
  hint.textContent=observing?'点击家具开合 · 拖动旋转视角':'选择、移动家具 · 不触发开合';
  button.textContent=observing?'返回编辑模式':'退出编辑，进入观察';
  button.setAttribute('aria-pressed',String(observing));button.hidden=locked;
  for(const selector of editTargets)for(const el of document.querySelectorAll(selector))el.inert=observing;
 }
 function set(value){value=!!value;if(locked&&!value)return false;if(value===observing)return true;if(beforeChange(value)===false)return false;observing=value;render();onChange(value);return true}
 button.onclick=()=>set(!observing);render();
 return {get observing(){return observing},set,enable({readOnly=false}={}){locked=readOnly;button.disabled=false;if(readOnly)set(true);render()}};
}
