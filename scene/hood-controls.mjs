import {PointLight} from 'three';

export function createHoodControls(source, saved) {
 const switches=new Map(),rotors=[],lenses=[];
 source.traverse(node=>{
  if(node.userData.hoodSwitch)switches.set(node.userData.hoodSwitch,node);
  if(node.userData.hoodRotor)rotors.push(node);
  if(node.userData.hoodLens&&node.isMesh)lenses.push(node);
 });
 let speed=saved.fan?(saved.fanHigh?2:1):0,lit=!!saved.light,previous=null;
 const lights=lenses.map(lens=>{
  lens.material=lens.material.clone();
  const light=new PointLight(0xffe6ae,2,1.5);light.position.set(0,-2,0);lens.add(light);
  return light;
 });
 function lightState(){
  lenses.forEach((mesh,i)=>{
   mesh.material.emissive.setHex(0xffdc91);mesh.material.emissiveIntensity=lit?1.6:0;
   lights[i].visible=lit;
  });
 }
 lightState();
 return {
  items:switches,
  hit(object){
   for(let node=object;node&&node!==source;node=node.parent){
    if(node.userData.hoodSwitch)return node.userData.hoodSwitch;
    if(node.userData.hoodRotor)return 'fan';
    if(node.userData.hoodLens)return 'light';
   }
   return null;
  },
  toggle(id){
   if(id==='light'){lit=!lit;lightState();return {message:lit?'灶台照明已开':'灶台照明已关',id,open:lit}}
   if(id!=='fan')return null;
   speed=(speed+1)%3;
   return {message:['风机已关','风机低速','风机高速'][speed],id,open:!!speed};
  },
  state(){return {fan:!!speed,fanHigh:speed===2,light:lit}},
  update(now){
   const dt=previous==null?0:Math.min(.1,Math.max(0,(now-previous)/1000));previous=now;
   if(!speed)return false;
   rotors.forEach((rotor,i)=>rotor.rotateY((i?-1:1)*dt*(speed===2?13:5)));
   return true;
  }
 };
}
