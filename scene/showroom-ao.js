import * as THREE from 'three';
import {EffectComposer} from './vendor-ao/postprocessing/EffectComposer.js';
import {RenderPass} from './vendor-ao/postprocessing/RenderPass.js';
import {GTAOPass} from './vendor-ao/postprocessing/GTAOPass.js';
import {OutputPass} from './vendor-ao/postprocessing/OutputPass.js';

// SenDESIGN interior AO exclusion and shadow isolation, adapted to Three r186.
export class ShowroomGTAOPass extends GTAOPass {
 _overrideVisibility(){
  super._overrideVisibility();
  this.scene.traverse(o=>{
   if(!o.isMesh||!o.visible)return;
   const materials=(Array.isArray(o.material)?o.material:[o.material]).filter(Boolean);
   if(o.userData.aoExclude||materials.every(m=>!m.visible||m.depthWrite===false||m.transmission>.01||(m.transparent&&m.opacity<.98))){this._visibilityCache.push(o);o.visible=false}
  });
 }
 _renderOverride(renderer,...args){
  const auto=renderer.shadowMap.autoUpdate,dirty=renderer.shadowMap.needsUpdate,override=this.scene.overrideMaterial;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
  try{super._renderOverride(renderer,...args)}finally{renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=dirty;this.scene.overrideMaterial=override;this._restoreVisibility()}
 }
 setSize(w,h){const scale=this.resolutionScale??.5;super.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)))}
}

export function createShowroomAO(renderer,scene,camera){
 let housePostprocess=null,viewportWidth=1,viewportHeight=1;
 const storage='senbox-showroom-ao-v1',defaults={enabled:true,intensity:.65,radius:250,softness:4},settings={...defaults};
 try{const saved=JSON.parse(localStorage.getItem(storage));if(typeof saved?.enabled==='boolean')settings.enabled=saved.enabled;for(const [key,min,max] of [['intensity',0,2],['radius',50,800],['softness',1,8]])if(Number.isFinite(saved?.[key])&&saved[key]>=min&&saved[key]<=max)settings[key]=saved[key]}catch{}
 const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples||0)});
 const composer=new EffectComposer(renderer,target),beauty=new RenderPass(scene,camera),ao=new ShowroomGTAOPass(scene,camera,1,1),output=new OutputPass();
 beauty.clearAlpha=0;
 // A selected background colour is display colour, not lit scene radiance.
 output.uniforms.roomBackground={value:new THREE.Color()};
 output.uniforms.houseVignette={value:0};
 const imageUV=new THREE.Vector4(0,0,1,1);
 output.uniforms.roomImageUV={value:imageUV};
 output.material.fragmentShader=output.material.fragmentShader.replace('precision highp float;', 'precision highp float;\nuniform vec3 roomBackground;\nuniform float houseVignette;\nuniform vec4 roomImageUV;').replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv ); float coverage = gl_FragColor.a; gl_FragColor.rgb /= max(coverage, 0.0001);').replace(/}\s*$/, 'gl_FragColor.rgb *= 1.0-houseVignette*smoothstep(0.2,0.75,length(roomImageUV.xy+vUv*roomImageUV.zw-vec2(0.5))); gl_FragColor.rgb=mix(roomBackground,gl_FragColor.rgb,coverage);\n gl_FragColor.a=1.0;\n}');
 composer.addPass(beauty);composer.addPass(ao);composer.addPass(output);
 ao.updateGtaoMaterial({thickness:.55,distanceExponent:1.25,distanceFallOff:1,scale:1,samples:16,screenSpaceRadius:false});
 ao.updatePdMaterial({samples:16,rings:2,lumaPhi:10,depthPhi:2,normalPhi:3});
 const $=id=>document.getElementById(id);
 function apply(){
  const intensity=housePostprocess?.ambient_occlusion_intensity??settings.intensity;
  const radius=housePostprocess?.ambient_occlusion_radius??settings.radius/1000;
  const softness=housePostprocess?.ambient_occlusion_softness??settings.softness;
  ao.enabled=(housePostprocess?true:settings.enabled)&&intensity>0;
  ao.blendIntensity=intensity;ao.updateGtaoMaterial({radius});ao.updatePdMaterial({radius:softness});
  $('aoEnabled').checked=housePostprocess?true:settings.enabled;
  $('aoEnabled').disabled=!!housePostprocess;$('resetAO').disabled=!!housePostprocess;
  for(const [id,value,label] of [['aoIntensity',intensity,intensity.toFixed(2)],['aoRadius',radius*1000,Math.round(radius*1000)+' mm'],['aoSoftness',softness,String(softness)]]){
   $(id).value=value;$(id).disabled=!!housePostprocess||!settings.enabled;$(id+'Value').value=label;
  }
 }
 function persist(){try{localStorage.setItem(storage,JSON.stringify(settings))}catch{}}
 $('aoEnabled').onchange=e=>{settings.enabled=e.target.checked;apply();persist()};
 for(const [id,key] of [['aoIntensity','intensity'],['aoRadius','radius'],['aoSoftness','softness']])$(id).oninput=e=>{settings[key]=Number(e.target.value);apply();persist()};
 $('resetAO').onclick=()=>{Object.assign(settings,defaults);apply();persist()};apply();
 renderer.info.autoReset=false;
 return {settings,applyHousePostprocess(profile){if(housePostprocess===profile)return;housePostprocess=profile;output.uniforms.houseVignette.value=THREE.MathUtils.clamp(profile?.vignette_intensity??0,0,1);apply()},setQuality(p){ao.resolutionScale=p.aoScale;ao.setSize(viewportWidth*renderer.getPixelRatio(),viewportHeight*renderer.getPixelRatio());ao.updateGtaoMaterial({samples:p.aoSamples});ao.updatePdMaterial({samples:p.aoSamples})},resize(w,h){viewportWidth=w;viewportHeight=h;composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h)},render({interactive=false,imageRegion}={}){if(imageRegion)imageUV.fromArray(imageRegion);else imageUV.set(0,0,1,1);renderer.info.reset();if((!ao.enabled||interactive)&&(!housePostprocess||!output.uniforms.houseVignette.value)){renderer.render(scene,camera);return}const enabled=ao.enabled;ao.enabled=enabled&&!interactive;renderer.getClearColor(output.uniforms.roomBackground.value);output.uniforms.roomBackground.value.convertLinearToSRGB();try{composer.render()}finally{ao.enabled=enabled}},dispose(){ao.dispose();output.dispose();composer.dispose()}};
}
