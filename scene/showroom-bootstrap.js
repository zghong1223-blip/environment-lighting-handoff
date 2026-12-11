// A classic script runs before the module graph, so failed imports/initialization
// cannot leave the authoring workspace on its static loading label indefinitely.
(()=>{
 const status=document.getElementById('saveStatus'),stage=document.getElementById('stage');
 let box=null;
 function report(detail){
  if(!box){
   box=document.createElement('div');box.id='startupError';box.setAttribute('role','alert');
   box.style.cssText='position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:1000;max-width:620px;padding:14px 18px;background:#fff8ef;color:#713b20;border:1px solid #dfb797;border-radius:10px;box-shadow:0 5px 24px #0002';
   const title=document.createElement('strong');title.textContent='页面没有完成加载。';
   const info=document.createElement('details'),summary=document.createElement('summary');summary.textContent='查看原因';
   const text=document.createElement('pre');text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px';text.dataset.errorDetail='';info.append(summary,text);
   const retry=document.createElement('button');retry.textContent='重新载入';retry.onclick=()=>location.reload();
   box.append(title,document.createElement('br'),retry,info);document.body.append(box);
  }
  box.querySelector('[data-error-detail]').textContent=detail;
  status.textContent='页面载入失败，可重试';
 }
 window.addEventListener('error',event=>{
  if(/^ResizeObserver loop (completed|limit exceeded)/.test(event.message||''))return;
  if(event.message)report(event.message+(event.filename?'\n'+event.filename+':'+event.lineno:''));
  else if(['SCRIPT','LINK'].includes(event.target?.tagName))report('资源未能载入：'+(event.target.src||event.target.href));
 },true);
 window.addEventListener('unhandledrejection',event=>report(event.reason?.stack||event.reason?.message||String(event.reason)));
 const timer=setTimeout(()=>{if(stage.dataset.status!=='ready'&&!stage.querySelector('canvas'))report('页面脚本仍未启动，可能有资源加载失败。请重新载入。')},10000);
 new MutationObserver(()=>{if(stage.dataset.status==='ready'){clearTimeout(timer);box?.remove();box=null}}).observe(stage,{attributes:true,attributeFilter:['data-status']});
})();
