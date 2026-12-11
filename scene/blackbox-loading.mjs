// Shared by the early offline bootstrap and the model viewport.
export const loadingCSS = `
.sen-loading{box-sizing:border-box;display:grid;place-items:center;background:#f4f3ef;color:#252823;font-family:Arial,"Microsoft YaHei",sans-serif;text-align:center;isolation:isolate;opacity:1;transition:opacity .45s ease,visibility .45s;overflow:hidden}
#loading.sen-loading{position:fixed;inset:0;z-index:2147483000}
.sen-boot-host{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;box-sizing:border-box;padding:18px;background:#f0f0f0;opacity:1;transition:opacity .45s ease,visibility .45s}
.sen-boot-phone{box-sizing:border-box;position:relative;width:390px;height:min(812px,calc(100dvh - 36px));border:5px solid #181818;border-radius:43px;overflow:hidden;background:#fff;box-shadow:0 15px 35px #0002,0 2px 5px #0002}
.sen-boot-host[data-matrix=true] .sen-boot-phone{height:min(880px,calc(100dvh - 36px))}
.sen-boot-status{position:absolute;inset:0 0 auto;height:35px;z-index:2;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;padding:8px 23px 0;background:#fff;color:#181818;font:10px Arial,"Microsoft YaHei",sans-serif}
.sen-boot-status i{position:absolute;left:50%;transform:translateX(-50%);top:7px;width:82px;height:20px;border-radius:20px;background:#111}.sen-boot-status span{letter-spacing:-1px}
.sen-boot-phone>#loading.sen-loading{position:absolute;inset:35px 0 16px;z-index:1}
.sen-boot-home{position:absolute;bottom:7px;left:50%;transform:translateX(-50%);width:110px;height:4px;background:#151515;border-radius:4px;pointer-events:none}
.sen-boot-host.is-leaving{opacity:0;visibility:hidden;pointer-events:none}
@media(max-height:710px){.sen-boot-host{padding:8px}.sen-boot-phone{height:calc(100dvh - 16px)}}
@media(max-width:480px){.sen-boot-host{padding:0;background:#fff}.sen-boot-phone{width:100%;height:100dvh;border:0;border-radius:0;box-shadow:none}.sen-boot-host[data-matrix=true] .sen-boot-phone{height:100dvh}}
@media(max-width:600px){.sen-boot-host[data-matrix=true]{padding:0;background:#fff}.sen-boot-host[data-matrix=true] .sen-boot-phone{width:100%;height:100dvh;border:0;border-radius:0;box-shadow:none}}
.sen-loading.is-leaving{opacity:0;visibility:hidden;pointer-events:none}
.sen-loading-card{width:min(340px,86%);display:flex;align-items:center;flex-direction:column}
.sen-loading-brand{font:26px Georgia,serif;letter-spacing:.5px;margin:0 0 16px}
.sen-loading-art{width:240px;height:178px;overflow:visible;margin:0 0 20px}
.sen-loading-art .sen-piece{transform-box:fill-box;transform-origin:center;animation:sen-assemble 4.5s cubic-bezier(.22,.65,.3,1) infinite;animation-delay:calc(var(--i)*.16s)}
.sen-loading-art .sen-outline{stroke:#aaa99f;stroke-width:.7;stroke-dasharray:3 4;fill:none;opacity:.45}
.sen-loading-title{font-size:15px;font-weight:500;letter-spacing:2px;margin:0 0 10px}
.sen-loading-detail{font-size:11px;line-height:1.6;color:#93958b;min-height:18px;letter-spacing:.5px;margin:0}
.sen-loading-track{position:relative;width:168px;height:2px;background:#e0e1d9;margin:20px 0 11px;overflow:hidden;border-radius:4px}
.sen-loading-fill{display:block;height:100%;width:100%;background:#737e62;transform:scaleX(0);transform-origin:left;transition:transform .4s ease}
.sen-loading[data-indeterminate="true"] .sen-loading-fill{transform-origin:center;animation:sen-progress 1.8s ease-in-out infinite}
.sen-loading-meta{display:flex;justify-content:space-between;width:168px;font-size:9px;color:#a3a69a;letter-spacing:1px}
.sen-loading-meta span:last-child{font-variant-numeric:tabular-nums;color:#6c7560}
.sen-scene-loading{position:absolute;inset:0;z-index:8;background:#f4f3eff5;backdrop-filter:blur(8px)}
.sen-scene-loading .sen-loading-brand{display:none}.sen-scene-loading .sen-loading-art{width:156px;height:111px;margin-bottom:10px}.sen-scene-loading .sen-loading-title{font-size:12px;letter-spacing:1px;margin-bottom:5px}.sen-scene-loading .sen-loading-detail{font-size:10px}.sen-scene-loading .sen-loading-track{margin:13px 0 8px;width:144px}.sen-scene-loading .sen-loading-meta{width:144px;font-size:8px}
.sen-loading[data-error="true"] .sen-piece{animation-play-state:paused}.sen-loading-retry{font:11px Arial,"Microsoft YaHei",sans-serif!important;margin-top:15px;padding:8px 18px!important;border:1px solid #bfc4b5!important;background:transparent!important;color:#5b6450!important;border-radius:20px;cursor:pointer}
@keyframes sen-assemble{0%,7%{opacity:0;transform:translateY(-13px)}22%,78%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(3px)}}
@keyframes sen-progress{0%{transform:translateX(-85%) scaleX(.3)}50%{transform:translateX(0) scaleX(.5)}100%{transform:translateX(85%) scaleX(.3)}}
@media(prefers-reduced-motion:reduce){.sen-loading-art .sen-piece{animation:none;opacity:1}.sen-loading[data-indeterminate="true"] .sen-loading-fill{animation:none;transform:scaleX(.4)}.sen-loading,.sen-loading-fill,.sen-boot-host{transition:none}}
`;

export function loadingMarkup({scene=false,device=false}={}) {
  const content=`<div ${scene?'':'id="loading"'} class="sen-loading ${scene?'sen-scene-loading':''}" role="status" aria-live="polite" aria-label="正在加载设计空间" data-indeterminate="true"><div class="sen-loading-card">
  <div class="sen-loading-brand">SenDESIGN</div>
  <svg class="sen-loading-art" viewBox="0 0 240 178" fill="none" aria-hidden="true">
    <path class="sen-outline" d="m25 108 96-55 95 55-96 55zM25 108V49l96-55v59m0-59 95 55v59" transform="translate(0 9)"/>
    <g class="sen-piece" style="--i:0"><path d="m25 114 96-55 95 55-96 55z" fill="#e2dece"/><path d="m25 114 95 55 96-55v5l-96 55-95-55z" fill="#c8c5b7"/></g>
    <g class="sen-piece" style="--i:1"><path d="M25 114V53l96-55v61z" fill="#e3e4dc"/><path d="M121-2v61l95 55V53z" fill="#eeeee8"/><path d="M25 53v61m96-116v61l95 55" stroke="#cccec2" stroke-width=".8"/></g>
    <g class="sen-piece" style="--i:2"><path d="m91 110 42-24 45 26-42 24z" fill="#c6cbba"/><path d="m96 110 37-21 40 23-37 21z" stroke="#e3e6d9" stroke-width=".7"/></g>
    <g class="sen-piece" style="--i:3"><path d="m58 93 48-28 19 11-48 28z" fill="#b4b4a4"/><path d="m58 93 19 11v17L58 110z" fill="#969d8d"/><path d="m77 104 48-28v17l-48 28z" fill="#c5c7b7"/><path d="m59 91 48-28v10L59 101z" fill="#d5d6c8"/><path d="m80 104 20-12 9 5-20 12m13-13 20-12" stroke="#b6bbaa" stroke-width=".8"/><path d="M63 112v6m17 5v5m40-32v5" stroke="#737d69" stroke-width="2"/></g>
    <g class="sen-piece" style="--i:4"><path d="m120 109 18-10 17 10-18 10z" fill="#a99d80"/><path d="m120 109 17 10 18-10v4l-18 10-17-10z" fill="#8c886e"/><path d="M126 118v8m23-10v7" stroke="#747c68" stroke-width="1.5"/></g>
    <g class="sen-piece" style="--i:5"><path d="m167 83 9-5 9 5v14l-9 5-9-5z" fill="#c3c4b3"/><path d="M176 80V56" stroke="#879278" stroke-width="1.5"/><ellipse cx="171" cy="65" rx="4" ry="9" transform="rotate(-33 171 65)" fill="#879478"/><ellipse cx="181" cy="58" rx="4" ry="9" transform="rotate(30 181 58)" fill="#a4af94"/></g>
  </svg>
  <p class="sen-loading-title">${scene?'正在布置你的房间':'让灵感，慢慢成为家'}</p>
  <p class="sen-loading-detail">${scene?'正在载入家具与门窗…':'正在打开你的设计空间…'}</p>
  <div class="sen-loading-track"><i class="sen-loading-fill"></i></div>
  <div class="sen-loading-meta"><span>${scene?'模型载入':'空间准备中'}</span><span class="sen-loading-count">···</span></div>
  </div></div>`;
  if(scene||!device)return content;
  return `<div class="sen-boot-host"><div class="sen-boot-phone"><div class="sen-boot-status" aria-hidden="true"><b>9:41</b><i></i><span>▮▮▮ &nbsp;◒ &nbsp;▰</span></div>${content}<div class="sen-boot-home" aria-hidden="true"></div></div></div>`;
}

// This function is serialized into a tiny script before the packed offline data.
export function installLoadingUI() {
  const el=document.getElementById('loading');let finished=false;
  const host=el.closest('.sen-boot-host'),layer=host||el;
  if(host){let route='';try{route=decodeURIComponent(location.hash.slice(1));}catch{}host.dataset.matrix=String(/(?:bedroom-matrix|layout-matrix)\.html/.test(route));}
  window.__SEN_LOADING={
    phase(text){if(!finished)el.querySelector('.sen-loading-detail').textContent=text;},
    ready(){if(finished)return;finished=true;requestAnimationFrame(()=>requestAnimationFrame(()=>{layer.classList.add('is-leaving');setTimeout(()=>layer.remove(),480);}));},
    fail(message){finished=true;layer.classList.remove('is-leaving');el.dataset.error='true';el.dataset.indeterminate='false';el.querySelector('.sen-loading-title').textContent='暂时没能打开空间';el.querySelector('.sen-loading-detail').textContent=message;const retry=document.createElement('button');retry.className='sen-loading-retry';retry.textContent='重新打开';retry.onclick=()=>location.reload();el.querySelector('.sen-loading-card').append(retry);}
  };
}

export function createSceneLoading(host,onRetry) {
  host.insertAdjacentHTML('beforeend',loadingMarkup({scene:true}));
  const el=host.querySelector('.sen-scene-loading');let dismissed=false;
  return {update({loaded=0,total=0,pending=0,failed=0,error}={}) {
    if(dismissed)return;
    el.dataset.indeterminate=String(total===0&&pending>0);
    const progress=total?Math.min(1,(loaded+failed)/total):1;
    el.querySelector('.sen-loading-fill').style.transform=`scaleX(${progress})`;
    el.querySelector('.sen-loading-count').textContent=`${loaded} / ${total}`;
    el.querySelector('.sen-loading-detail').textContent=error?'当前设备无法显示 3D，可切换平面预览':failed?`${failed} 件未载入，已载入 ${loaded} 件`:pending?'家具与门窗正在就位…':'你的房间已准备好';
    if(!pending&&failed){el.dataset.error='true';el.querySelector('.sen-loading-title').textContent=error?'3D 暂不可用':'部分模型未载入';if(!el.querySelector('button')&&!error){const button=document.createElement('button');button.className='sen-loading-retry';button.textContent='重新载入';button.onclick=onRetry;el.querySelector('.sen-loading-card').append(button);}return;}
    if(!pending){dismissed=true;requestAnimationFrame(()=>requestAnimationFrame(()=>{el.classList.add('is-leaving');setTimeout(()=>el.remove(),480);}));}
  }};
}
