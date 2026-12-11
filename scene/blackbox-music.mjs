export function createBlackboxMusic(onStatus=()=>{}) {
 let context, master, timer, media=null, playing=false, current=null, generation=0;
 const voices=new Set();
 function unlock(){
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(!context&&AudioContext){context=new AudioContext();master=context.createGain();master.connect(context.destination)}
  return context?.resume();
 }
 function stop(){
  generation++;
  if(timer)clearInterval(timer);timer=null;
  for(const oscillator of voices){try{oscillator.stop()}catch{}}
  voices.clear();
  if(media){media.pause();media.removeAttribute('src');media.load();media=null}
  playing=false;onStatus('已暂停',false);
 }
 async function play(config){
  stop();current={...config};
  if(config.source==='off')return;
  const request=generation;
  if(config.source==='url'){
   if(!config.url){onStatus('请先设置音频文件',false);return}
   media=new Audio(config.url);media.loop=config.loop;media.volume=config.volume;
   media.onerror=()=>{if(request===generation){playing=false;onStatus('音频加载失败，请检查文件地址',false)}};
   try{await media.play();if(request!==generation)return;playing=true;onStatus('正在播放',true)}
   catch{onStatus('点击音乐按钮开始播放',false)}
   return;
  }
  await unlock();if(request!==generation||!context)return;
  if(context.state!=='running'){onStatus('点击音乐按钮开始播放',false);return}
  master.gain.setValueAtTime(config.volume*.32,context.currentTime);
  const chords=[[48,55,60,64],[45,52,57,60],[41,48,53,57],[43,50,55,59]];let step=0;
  function phrase(){
   const start=context.currentTime+.03;
   for(const [index,note] of chords[step%chords.length].entries()){
    const oscillator=context.createOscillator(),gain=context.createGain();
    oscillator.type='sine';oscillator.frequency.value=440*Math.pow(2,(note-69)/12);
    const at=start+index*.32;
    gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.11,at+1.5);gain.gain.exponentialRampToValueAtTime(.0001,at+7);
    oscillator.connect(gain);gain.connect(master);oscillator.start(at);oscillator.stop(at+7.1);
    voices.add(oscillator);oscillator.onended=()=>{voices.delete(oscillator);gain.disconnect()};
   }
   step++;
   if(!config.loop&&step>=chords.length){clearInterval(timer);timer=null;setTimeout(()=>{if(request===generation)stop()},7200)}
  }
  phrase();timer=setInterval(phrase,5000);playing=true;onStatus('套装氛围乐',true);
 }
 function volume(value){if(current)current.volume=value;if(media)media.volume=value;if(master&&context)master.gain.setTargetAtTime(value*.32,context.currentTime,.1)}
 return {unlock,play,stop,volume,get playing(){return playing},async toggle(config){if(playing)stop();else await play(config)},dispose(){stop();context?.close()}};
}
