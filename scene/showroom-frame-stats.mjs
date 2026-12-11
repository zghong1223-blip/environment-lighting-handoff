export function createFrameStats(stage){
 let last=0,since=0,count=0,cpu=0,updates=0,render=0,calls=0;
 return {record(now,start,updated,drawn,drawCalls){
  if(!since)since=now;
  last=now;count++;cpu+=drawn-start;updates+=updated-start;render+=drawn-updated;calls+=drawCalls;
  if(now-since<1200)return;
  const stats={fps:Math.round(count*10000/(now-since))/10,cpuMs:cpu/count,updateMs:updates/count,renderMs:render/count,drawCalls:Math.round(calls/count)};
  stage.dataset.performance=JSON.stringify(stats);
  const label=document.getElementById('frameRate');if(label)label.textContent=stats.fps+' FPS';
  since=now;count=cpu=updates=render=calls=0;
 },reset(){last=since=count=cpu=updates=render=calls=0}};
}
