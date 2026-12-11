export const PERFORMANCE_PRESETS={
 smooth:{pixelRatio:1,shadowSize:1024,aoScale:.4,aoSamples:8},
 balanced:{pixelRatio:1.25,shadowSize:2048,aoScale:.5,aoSamples:8},
 quality:{pixelRatio:1.7,shadowSize:4096,aoScale:.75,aoSamples:16}
};

// Geometry changes invalidate expensive scene work; orbiting only moves UI handles.
export function createSceneWorkGate(){
 let dirty=true,lastCount=-1;
 return {invalidate(){dirty=true},take(count){const update=dirty||count!==lastCount;dirty=false;lastCount=count;return update}};
}

// Interaction keeps direct PBR rendering, and defers costly AO until settling.
// Moving objects need fresh shadows, but not at every pointer/animation frame.
export function createInteractionBudget({settleMs=160,shadowIntervalMs=80}={}){
 let lastMotion=-Infinity,lastShadow=-Infinity,pendingShadow=false;
 return {sample(now,{cameraChanged=false,sceneChanged=false,dragging=false}={}){
  if(cameraChanged||sceneChanged||dragging)lastMotion=now;
  if(sceneChanged)pendingShadow=true;
  const interactive=now-lastMotion<settleMs;
  const updateShadow=pendingShadow&&(!interactive||now-lastShadow>=shadowIntervalMs);
  if(updateShadow){pendingShadow=false;lastShadow=now}
  return {interactive,updateShadow};
 }};
}

export function createViewportResize({read,apply,schedule=requestAnimationFrame}){
 let queued=false,last=null;
 function resize(){const next=read();if(!next[0]||!next[1])return;
  if(last&&next.every((n,i)=>n===last[i]))return;
  last=next;apply(...next);
 }
 return {resize,queue(){if(queued)return;queued=true;schedule(()=>{queued=false;resize()})}};
}

export function installPerformanceSettings({renderer,lighting,ao,resize}){
 const select=document.getElementById('performanceQuality');
 let mode='smooth';try{const saved=localStorage.getItem('senbox-performance-v1');if(PERFORMANCE_PRESETS[saved])mode=saved}catch{}
 function apply(){const p=PERFORMANCE_PRESETS[mode];renderer.setPixelRatio(Math.min(devicePixelRatio,p.pixelRatio));lighting.setShadowQuality(p.shadowSize);ao.setQuality(p);resize();select.value=mode}
 select.onchange=()=>{mode=select.value;apply();try{localStorage.setItem('senbox-performance-v1',mode)}catch{}};
 apply();
}
