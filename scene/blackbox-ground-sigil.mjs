import * as THREE from 'three';

// Four transparent horizontal layers; no solid disk, shadows, picking or per-frame textures.
export function createGroundSigil(){
 const root=new THREE.Group();root.name='月辉地面法阵';root.userData.blackboxGroundSigil=true;
 const layers=[];let config=null,elapsed=0,last=null;
 function texture(draw,size=2048){const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');ctx.translate(size/2,size/2);ctx.scale(size/1024,size/1024);draw(ctx);const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;return map}
 const circle=(c,r)=>{c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()};
 function star(c,x,y,r){c.save();c.translate(x,y);c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rr=i%2?r*.22:r;c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}c.closePath();c.fill();c.restore()}
 function moon(c,x,y,r,angle=0){c.save();c.translate(x,y);c.rotate(angle);c.beginPath();c.arc(0,0,r,.22*Math.PI,1.78*Math.PI);c.quadraticCurveTo(-r*.58,0,r*Math.cos(.22*Math.PI),r*Math.sin(.22*Math.PI));c.closePath();c.fill();c.restore()}
 function ink(c){c.strokeStyle=c.fillStyle='#ffffff';c.lineWidth=1.2;c.shadowColor='#b19cff';c.shadowBlur=6}
 function add(map,speed,opacity,colorSlot){const material=new THREE.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false,depthTest:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);mesh.rotation.x=-Math.PI/2;mesh.position.y=layers.length*.006;mesh.raycast=()=>{};mesh.frustumCulled=false;root.add(mesh);layers.push({mesh,speed,opacity,colorSlot});}
 add(texture(c=>{const g=c.createRadialGradient(0,0,50,0,0,510);g.addColorStop(0,'rgba(144,103,255,0)');g.addColorStop(.52,'rgba(144,103,255,.035)');g.addColorStop(.78,'rgba(144,103,255,.13)');g.addColorStop(.91,'rgba(184,150,255,.075)');g.addColorStop(1,'rgba(144,103,255,0)');c.fillStyle=g;c.fillRect(-512,-512,1024,1024)},512),0,1,'color');
 add(texture(c=>{ink(c);for(const r of [425,438,475,483])circle(c,r);for(let i=0;i<144;i++){c.save();c.rotate(i*Math.PI/72);c.lineWidth=i%12===0?1.8:.8;c.beginPath();c.moveTo(0,-475);c.lineTo(0,-(i%12===0?458:469));c.stroke();if(i%12===0){star(c,0,-451,5);circleAt(c,0,-451,11)}c.restore()}for(let i=0;i<24;i++){const a=i*Math.PI/12;star(c,Math.cos(a)*495,Math.sin(a)*495,i%3?2:5)}}),1,.9,'color');
 add(texture(c=>{ink(c);for(const r of [335,355,403])circle(c,r);for(let k=0;k<2;k++){c.beginPath();for(let i=0;i<=6;i++){const a=i*Math.PI/3+k*Math.PI/6;c.lineTo(Math.cos(a)*403,Math.sin(a)*403)}c.stroke()}for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);circleAt(c,0,-374,17);moon(c,0,-374,10,-.4);star(c,0,-323,6);c.restore()}}),-.64,.75,'accent');
 add(texture(c=>{ink(c);circle(c,300);circle(c,286);circle(c,204);for(let i=0;i<16;i++){const a=i*Math.PI/8;star(c,Math.cos(a)*266,Math.sin(a)*266,i%2?3:8)}c.lineWidth=1;c.beginPath();c.moveTo(-305,0);c.lineTo(305,0);c.moveTo(0,-305);c.lineTo(0,305);c.stroke();moon(c,0,0,132,-.4);for(const [x,y,r]of [[-152,-92,12],[142,113,8],[-85,170,6],[147,-162,9]])star(c,x,y,r)}),.27,.6,'color');
 function circleAt(c,x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()}
 function apply(exterior){config=exterior?.groundSigil||null;root.visible=!!config?.enabled;if(!root.visible){last=null;return}const p=exterior.position;root.position.set(p.x/100,(p.z+config.height)/100,p.y/100);root.scale.setScalar(config.radius/100);root.rotation.y=-exterior.yaw*Math.PI/180;for(const l of layers){l.mesh.material.color.set(config[l.colorSlot]);l.mesh.material.opacity=l.opacity*config.brightness}}
 function update(now){if(!root.visible||!config)return;elapsed+=(last===null?0:Math.max(0,Math.min(.1,(now-last)/1000)))*config.speed;last=now;for(const l of layers)l.mesh.rotation.z=elapsed*l.speed;}
 return {root,apply,update,dispose(){for(const l of layers){l.mesh.geometry.dispose();l.mesh.material.map.dispose();l.mesh.material.dispose()}root.removeFromParent()},get angles(){return layers.map(l=>l.mesh.rotation.z)}};
}

export function usesSigilInsteadOfStage(config){return !!config.exterior.groundSigil?.enabled&&/(?:^|\/)assets\/blackbox\/stage\.glb(?:[?#].*)?$/.test(config.exterior.url)}
