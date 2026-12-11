import * as THREE from 'three';
import {savedQuaternion,applySavedQuaternion,savedVector} from './blackbox-transform.mjs';

// Environment-only geometry: excluded from picking, placement, framing and shadow maps.
export function createBlackboxCosmos({scene,camera,getAnchor}) {
 const root=new THREE.Group();root.name='星海与文字浑天仪';root.visible=false;scene.add(root);
 const sky=new THREE.Group(),armillary=new THREE.Group();root.add(sky,armillary);
 armillary.name='文字光轮 · 浑天仪';armillary.userData.blackboxShellId='__armillary';
 let config=null,signature='',rings=[],starMaterial=null,backdrop=null,lastAnchor=-Infinity;
 let meteors=[],elapsed=0,lastTick=null,nextMeteor=.7;
 const v=new THREE.Vector3(),box=new THREE.Box3();
 function release(group){group.traverse(n=>{n.geometry?.dispose();for(const m of n.material?Array.isArray(n.material)?n.material:[n.material]:[]){m.map?.dispose();m.dispose()}});group.clear()}
 function texture(draw,size=1024){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
 function ringTexture(text){return texture((c,s)=>{
  const mid=s/2;c.translate(mid,mid);c.strokeStyle='#ffffff';c.fillStyle='#fff6ff';c.shadowColor='#c5baff';c.shadowBlur=16;
  for(const radius of [442,470]){c.lineWidth=4;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke()}
  for(let i=0;i<120;i++){const a=i*Math.PI/60;c.save();c.rotate(a);c.lineWidth=i%10===0?2:1;c.beginPath();c.moveTo(0,-470);c.lineTo(0,-(i%10===0?442:462));c.stroke();c.restore()}
  const words=Array.from((text+'  ✦  ').repeat(5)).slice(0,100);c.font='24px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
  words.forEach((letter,i)=>{const a=i/words.length*Math.PI*2;c.save();c.rotate(a);c.translate(0,-423);c.fillText(letter,0,0);c.restore()});
 })}
 function build(){
  release(sky);release(armillary);rings=[];meteors=[];nextMeteor=elapsed+.7;
  // A low-cost smooth nebula dome; no fullscreen bloom or per-star scene nodes.
  backdrop=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,
   uniforms:{base:{value:new THREE.Color(config.background)},strength:{value:config.nebula}},
   vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 dir;uniform vec3 base;uniform float strength;void main(){vec3 p=normalize(dir);float band=exp(-pow((p.y+.28*p.x-.13*sin(p.z*6.))*2.1,2.));float clouds=.5+.22*sin(p.x*9.+p.z*4.)+.18*sin(p.z*14.-p.y*7.);vec3 col=base+strength*band*clouds*mix(vec3(.015,.035,.095),vec3(.07,.018,.105),.5+.5*sin(p.x*4.));gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
   }`
  }));backdrop.renderOrder=-1000;sky.add(backdrop);
  let seed=731;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const positions=[],sizes=[],phases=[];
  for(let i=0;i<config.density;i++){const y=random()*2-1,a=random()*Math.PI*2,r=Math.sqrt(1-y*y);positions.push(r*Math.cos(a),y,r*Math.sin(a));sizes.push(random()<.06?5:1.6+random()*1.9);phases.push(random()*Math.PI*2)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('starSize',new THREE.Float32BufferAttribute(sizes,1));geo.setAttribute('phase',new THREE.Float32BufferAttribute(phases,1));
  starMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending,
   uniforms:{time:{value:0},brightness:{value:config.brightness},twinkle:{value:config.twinkle??1},twinkleSpeed:{value:config.twinkleSpeed??1.5}},
   vertexShader:'attribute float starSize;attribute float phase;uniform float time;uniform float twinkle;uniform float twinkleSpeed;varying float pulse;void main(){float wave=.5+.5*sin(time*twinkleSpeed*(.65+fract(phase*7.)*.9)+phase);pulse=mix(1.,.08+.92*pow(wave,2.2),twinkle);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=starSize*(.8+.55*pulse);}',
   fragmentShader:'varying float pulse;uniform float brightness;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float core=1.-smoothstep(.02,.48,d);float cross=(exp(-abs(p.x)*45.)+exp(-abs(p.y)*45.))*(1.-smoothstep(.05,.5,d))*.22;float a=(core+cross)*pulse*brightness;gl_FragColor=vec4(.83,.88,1.,a);}'
  });const stars=new THREE.Points(geo,starMaterial);stars.renderOrder=-999;stars.frustumCulled=false;sky.add(stars);
  for(let i=0;i<3;i++){
   const group=new THREE.Group();group.visible=false;sky.add(group);
   const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending,
    uniforms:{fade:{value:0}},vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 tex;uniform float fade;void main(){float y=abs(tex.y-.5)*2.;float width=mix(.08,1.,tex.x);float core=exp(-y*y*90./width);float halo=exp(-y*y*5./width)*.3;float tail=pow(tex.x,1.7);gl_FragColor=vec4(mix(vec3(.48,.52,1.),vec3(.94,.97,1.),tex.x),fade*tail*(core+halo));}'
   });
   const trail=new THREE.Mesh(new THREE.PlaneGeometry(1,1).translate(-.5,0,0),material);trail.renderOrder=-998;group.add(trail);
   const headMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending,uniforms:{fade:{value:0}},vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 tex;uniform float fade;void main(){vec2 p=tex-.5;float a=exp(-dot(p,p)*100.)+.25*exp(-dot(p,p)*15.);gl_FragColor=vec4(.9,.95,1.,a*fade);}' });
   const head=new THREE.Mesh(new THREE.PlaneGeometry(.025,.025),headMaterial);head.renderOrder=-997;group.add(head);
   meteors.push({group,trail,material,headMaterial,born:-100,duration:2,velocity:new THREE.Vector3(),start:new THREE.Vector3()});
  }
  for(let i=0;i<4;i++){
   const tilt=new THREE.Group();tilt.rotation.set([.15,.72,-.62,.3][i],[.05,.45,-.5,1.1][i],[0,.3,-.3,.8][i]);armillary.add(tilt);
   const spin=new THREE.Group();tilt.add(spin);const radius=[1,.85,.72,.95][i];
   const map=ringTexture(config.armillary.text);
   const mat=new THREE.MeshBasicMaterial({map,color:config.armillary.color,transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
   const disk=new THREE.Mesh(new THREE.PlaneGeometry(radius*2.16,radius*2.16),mat);spin.add(disk);
   // Broad, faint tubular halo keeps the luminous edge visible from oblique angles.
   const halo=new THREE.Mesh(new THREE.TorusGeometry(radius,.014,6,128),new THREE.MeshBasicMaterial({color:config.armillary.color,transparent:true,opacity:.16,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));spin.add(halo);
   rings.push({spin,tilt,index:i});
  }
  root.traverse(n=>{n.raycast=()=>{};n.userData.blackboxCosmos=true});
 }
 function apply(value){config=value?structuredClone(value):null;root.visible=!!config&&(config.enabled||config.armillary.enabled);if(!config){lastTick=null;return}
  const key=JSON.stringify([config.density,config.background,config.nebula,config.armillary.text,config.armillary.color]);if(signature!==key){signature=key;build()}
  sky.visible=config.enabled;armillary.visible=config.armillary.enabled;starMaterial.uniforms.brightness.value=config.brightness;starMaterial.uniforms.twinkle.value=config.twinkle??1;starMaterial.uniforms.twinkleSpeed.value=config.twinkleSpeed??1.5;
 }
 function update(now){if(!root.visible||!config)return;
  elapsed+=lastTick===null?0:Math.min(.05,Math.max(0,(now-lastTick)/1000));lastTick=now;
  sky.position.copy(camera.position);sky.scale.setScalar(Math.min(camera.far*.8,300));starMaterial.uniforms.time.value=elapsed;
  const enabled=config.enabled&&(config.meteors??true);
  if(enabled&&elapsed>=nextMeteor){
   const meteor=meteors.find(m=>!m.group.visible);
   if(meteor){
    const height=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*.7,width=height*camera.aspect;
    const angle=-.45-Math.random()*.35;const direction=new THREE.Vector3(Math.cos(angle),Math.sin(angle),0);
    meteor.start.set((- .8+Math.random()*.75)*width,(.3+Math.random()*.55)*height,-.7).applyQuaternion(camera.quaternion);
    meteor.velocity.copy(direction).multiplyScalar(height*(.4+Math.random()*.25)).applyQuaternion(camera.quaternion);
    meteor.group.quaternion.copy(camera.quaternion);meteor.group.rotateZ(angle);
    meteor.trail.scale.set(height*(.35+Math.random()*.3),height*.023,1);meteor.born=elapsed;meteor.duration=1.5+Math.random()*.7;meteor.group.visible=true;
   }
   nextMeteor=elapsed+(3+Math.random()*4)/(config.meteorRate??1);
  }
  for(const meteor of meteors){
   const age=elapsed-meteor.born,progress=age/meteor.duration;meteor.group.visible=enabled&&progress>=0&&progress<1;
   if(!meteor.group.visible)continue;
   meteor.group.position.copy(meteor.start).addScaledVector(meteor.velocity,age);
   const fade=THREE.MathUtils.smoothstep(progress,0,.12)*(1-THREE.MathUtils.smoothstep(progress,.65,1));meteor.material.uniforms.fade.value=fade;meteor.headMaterial.uniforms.fade.value=fade;
  }
  const a=config.armillary;const object=getAnchor(a.anchorSkuId);
  if(now-lastAnchor>200||lastAnchor===-Infinity){if(object){box.setFromObject(object);box.getCenter(v)}else v.set(3.3,9,3.45);lastAnchor=now}
  armillary.position.copy(v).add(new THREE.Vector3(a.offset.x/100,a.offset.z/100,a.offset.y/100));const s=a.scale||{x:1,y:1,z:1};armillary.scale.set(s.x,s.z,s.y).multiplyScalar(a.radius/100);
  if(a.rotationQuaternion)applySavedQuaternion(armillary.quaternion,a.rotationQuaternion);else armillary.rotation.set(THREE.MathUtils.degToRad(a.tilt),THREE.MathUtils.degToRad(-a.yaw),0);
  for(const r of rings){r.spin.rotation.z=now/1000*a.speed*(r.index%2?-1:1)*(1+r.index*.17);r.tilt.rotation.y=[.05,.45,-.5,1.1][r.index]+Math.sin(now/1000*a.speed*.4+r.index)*.12}
 }
 return {apply,update,get editableRoot(){update(performance.now());return config?.armillary.enabled?armillary:null},captureTransform(){const a=config.armillary;a.offset=savedVector(armillary.position.clone().sub(v).multiplyScalar(100));a.rotationQuaternion=savedQuaternion(armillary.quaternion);a.scale=savedVector(armillary.scale.clone().multiplyScalar(100/a.radius));return structuredClone(a)},bounds(){update(performance.now());return config?.armillary.enabled?new THREE.Box3().setFromObject(armillary):new THREE.Box3()},dispose(){release(sky);release(armillary);scene.remove(root)}};
}
