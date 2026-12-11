import * as THREE from 'three';
import {textureSize} from './material-size.mjs';

export const finishLabel=target=>({wall:'墙纸',wallExterior:'外墙（外立面及外侧 200 mm 收口）',floorTop:'地板正面',floorSide:'地板侧面'}[target]||'材质');
export const finishKey=(target,layerId,wallId)=>`${target}:${layerId}${target==='wall'?':'+wallId:''}`;

export function floorBoxes(layer,thickness,continuous){
 const box=(x,z,w,d)=>({center:[(x+w/2)*300,layer.elevation-thickness/2,(z+d/2)*300],size:[w*300,thickness,d*300]});
 if(continuous&&layer.cells.length){
  const xs=layer.cells.map(([x])=>x),zs=layer.cells.map(([,z])=>z);
  const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x+1,d=Math.max(...zs)-z+1;
  if(w*d===layer.cells.length&&new Set(layer.cells.map(cell=>cell.join(','))).size===w*d)return [box(x,z,w,d)];
 }
 return layer.cells.map(([x,z])=>box(x,z,1,1));
}

// Unit geometry is instanced at each slab's actual thickness. Subdivide only
// its outer skin; an internal horizontal cap would interfere with ray picking.
export function slabGeometry(thicknessMm,edgeDepthMm){
 if(!(edgeDepthMm>0&&thicknessMm>edgeDepthMm))return new THREE.BoxGeometry(1,1,1);
 const geometry=new THREE.BoxGeometry(1,1,1,1,2,1);
 const positions=geometry.attributes.position,uv=geometry.attributes.uv;
 const y=.5-edgeDepthMm/thicknessMm;
 for(let i=0;i<positions.count;i++)if(positions.getY(i)===0){
  positions.setY(i,y);
  uv.setY(i,y+.5);
 }
 const faces=geometry.groups.slice();
 geometry.clearGroups();
 for(const face of faces){
  if(face.materialIndex===2||face.materialIndex===3)geometry.addGroup(face.start,face.count,face.materialIndex);
  else{
   geometry.addGroup(face.start,6,face.materialIndex);
   geometry.addGroup(face.start+6,6,6);
  }
 }
 return geometry;
}

export function createRoomMaterials(getModel,onError){
 const cache=new Map(),loader=new THREE.TextureLoader();
 function floorSlots(finishes,layerId,interiorArtId){
  const topId=finishes[finishKey('floorTop',layerId)];
  const sideId=finishes[finishKey('floorSide',layerId)]??getModel(topId)?.material?.sideArtId;
  const rule=getModel(sideId)?.material?.slabSection;
  const wallArtId=interiorArtId??rule?.wallArtId;
  const section=(topId!=null||sideId!=null)&&getModel(wallArtId)?.material?.target==='wall'
   ?{edgeDepthMm:rule?.edgeDepthMm||100,wallArtId}:null;
  return {topId,sideId,section};
 }
 function material(artId,color,baseY=0,masonry=false,atWallFoot=true){
  const spec=artId!=null?getModel(artId)?.material:null;
  const baseboard=atWallFoot&&spec?.baseboard;
  const key=spec?'art:'+artId+':size:'+textureSize(spec).join(',')+':base:'+baseY+':masonry:'+masonry+':skirt:'+Boolean(baseboard):'plain:'+color;
  if(cache.has(key))return cache.get(key);
  const m=new THREE.MeshStandardMaterial({color:spec?0xffffff:color,roughness:spec?.roughness??.92,metalness:spec?.metalness??0});cache.set(key,m);
  if(!spec)return m;
  m.vertexColors=masonry;
  const stoneEdges=masonry&&spec.stoneFaceNormalTexture&&spec.stoneFaceRoughMetalTexture;
  m.map=loader.load(spec.baseColorTexture,undefined,undefined,()=>onError('材质贴图加载失败，请重试。'));
  m.map.colorSpace=THREE.SRGBColorSpace;
  // Checkerboards must repeat, never reflect: a reflected repeat reverses parity
  // at every texture boundary and puts two tiles of the same colour together.
  // Full-wall art still uses the legacy world-height projection in this viewer.
  // Keep that appearance until it has its own wall-relative UV mapping.
  const physical=Array.isArray(spec.textureSize_m);
  const wrap=spec.uvMode==='fullWallHeight'&&!physical?'mirroredRepeat':spec.wrap||'mirroredRepeat';
  m.map.wrapS=wrap==='mirroredRepeat'?THREE.MirroredRepeatWrapping:THREE.RepeatWrapping;
  m.map.wrapT=wrap==='repeatUClampV'?THREE.ClampToEdgeWrapping:m.map.wrapS;
  m.map.anisotropy=4;
  if(spec.uvMode==='wallGradient')m.map.wrapT=THREE.ClampToEdgeWrapping;
  if(physical&&spec.uvMode==='fullSlabHeight')m.map.wrapT=THREE.RepeatWrapping;
  if(spec.pbr){
   const dataTexture=url=>{const texture=loader.load(url,undefined,undefined,()=>onError('PBR贴图加载失败，请重试。'));texture.colorSpace=THREE.NoColorSpace;texture.wrapS=m.map.wrapS;texture.wrapT=m.map.wrapT;texture.anisotropy=4;return texture};
   if(spec.roughMetalTexture){const rm=dataTexture(spec.roughMetalTexture);m.roughnessMap=rm;m.metalnessMap=rm}
   if(spec.normalTexture){m.normalMap=dataTexture(spec.normalTexture);m.normalScale.setScalar(spec.normalStrength??.5)}
   if(stoneEdges){
    m.userData.faceNormal=dataTexture(spec.stoneFaceNormalTexture);
    m.userData.faceRM=dataTexture(spec.stoneFaceRoughMetalTexture);
   }
  }
  // World-space UVs keep one continuous pattern across the instanced grid cells.
  m.onBeforeCompile=shader=>{
   shader.uniforms.finishTileSize={value:new THREE.Vector2(...textureSize(spec))};
   shader.uniforms.finishOriginY={value:baseY};
   if(spec.uvMode==='wallGradient'){shader.uniforms.finishGradientBaseY={value:baseY};shader.uniforms.finishGradientHeight={value:textureSize(spec)[1]}}
   if(baseboard){
    shader.uniforms.finishBaseY={value:baseY};
    shader.uniforms.finishSkirtHeight={value:baseboard.height_m||.14};
    shader.uniforms.finishSkirtColor={value:new THREE.Color(baseboard.color||'#49362c')};
   }
   shader.vertexShader='varying vec3 vFinishWorld;\nvarying vec3 vFinishNormal;\nvarying float vFinishHeight;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 finishWorld=vec4(transformed,1.0);
    #ifdef USE_INSTANCING
    finishWorld=instanceMatrix*finishWorld;
    #endif
    vFinishWorld=(modelMatrix*finishWorld).xyz;
    vFinishNormal=normalize(mat3(modelMatrix)*normal);
    vFinishHeight=uv.y;`);
   shader.fragmentShader='varying vec3 vFinishWorld;\nvarying vec3 vFinishNormal;\nvarying float vFinishHeight;\nuniform vec2 finishTileSize;\nuniform float finishOriginY;\n'+(baseboard?'uniform float finishBaseY;\nuniform float finishSkirtHeight;\nuniform vec3 finishSkirtColor;\n':'')+shader.fragmentShader;
   if(spec.uvMode==='wallGradient')shader.fragmentShader='uniform float finishGradientBaseY;\nuniform float finishGradientHeight;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #ifdef USE_MAP
    vec3 an=abs(normalize(vFinishNormal));
    vec2 finishUV=an.y>.5?vFinishWorld.xz:(an.x>.5?vFinishWorld.zy:vFinishWorld.xy);
    ${physical&&['wallGradient','fullWallHeight','fullSlabHeight'].includes(spec.uvMode)?'if(an.y<.5)finishUV.y-=finishOriginY;':''}
    finishUV/=finishTileSize;
    ${spec.uvMode==='wallGradient'?'finishUV.y=clamp((vFinishWorld.y-finishGradientBaseY)/finishGradientHeight,0.0,1.0);':''}
    ${spec.uvMode==='fullSlabHeight'&&!physical?'finishUV.y=clamp(vFinishHeight,0.0,1.0);':''}
    diffuseColor*=texture2D(map,finishUV);
    ${baseboard?`float skirtY=vFinishWorld.y-finishBaseY;
    if(an.y<.5&&skirtY>=0.0&&skirtY<finishSkirtHeight){
     float along=an.x>.5?vFinishWorld.z:vFinishWorld.x;
     float grain=.94+.06*sin(along*55.0+sin(skirtY*800.0)*.6);
     float lip=smoothstep(finishSkirtHeight-.02,finishSkirtHeight-.012,skirtY);
     diffuseColor.rgb=finishSkirtColor*grain*mix(1.0,1.18,lip);
    }`:''}
    #endif`);
   if(spec.pbr){
    const detailUV=stoneEdges?'(vNormalMapUv.y>=0.0?vNormalMapUv:finishUV)':'finishUV';
    function sample(chunk,texture,uv,faceTexture){
     const original='texture2D( '+texture+', '+uv+' )';
     const detail='texture2D( '+texture+', '+(stoneEdges?'vNormalMapUv':'finishUV')+' )';
     return chunk.replaceAll(original,stoneEdges?'(vNormalMapUv.y>=0.0?'+detail+':texture2D( '+faceTexture+', finishUV ))':detail);
    }
    if(stoneEdges){
     shader.uniforms.stoneFaceNormal={value:m.userData.faceNormal};
     shader.uniforms.stoneFaceRM={value:m.userData.faceRM};
     shader.fragmentShader='uniform sampler2D stoneFaceNormal;\nuniform sampler2D stoneFaceRM;\n'+shader.fragmentShader;
    }
    // All PBR channels use the same world projection as the albedo.
    // The shared table's RM convention stores roughness in R, metalness in G.
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',sample(THREE.ShaderChunk.roughnessmap_fragment,'roughnessMap','vRoughnessMapUv','stoneFaceRM').replace('texelRoughness.g','texelRoughness.r'));
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',sample(THREE.ShaderChunk.metalnessmap_fragment,'metalnessMap','vMetalnessMapUv','stoneFaceRM').replace('texelMetalness.b','texelMetalness.g'));
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replaceAll('vNormalMapUv',detailUV));
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',sample(THREE.ShaderChunk.normal_fragment_maps,'normalMap','vNormalMapUv','stoneFaceNormal'));
   }
  };
  m.customProgramCacheKey=()=>`senbox-world-finish-v6:${spec.uvMode||'tile'}:${physical?'physical':'legacy'}:${baseboard?'skirt':'plain'}:${spec.pbr?'pbr':'color'}:${stoneEdges?'stone-edges':'surface'}`;
  return m;
 }
 function forBox({wall,layerId,wallId,facing,color,finishes,baseY=0,floorY=baseY,interiorArtId}){
  if(wall){
   // Section geometry routes the inside/outside bands to the facing/opposite slots.
   // BoxGeometry: +X, -X, +Y, -Y, +Z, -Z. Interior wallpaper stays independent.
   const faces=Array(6).fill(material(null,color)),index={'+X':0,'-X':1,'+Z':4,'-Z':5}[facing];
   const exteriorId=finishes[finishKey('wallExterior',layerId)];
   if(exteriorId!=null){
    const exteriorBase=getModel(exteriorId)?.material?.uvMode==='fullWallHeight'?baseY:0;
    for(const side of [0,1,2,4,5])if(side!==index)faces[side]=material(exteriorId,color,exteriorBase);
   }
   const interiorId=finishes[finishKey('wall',layerId,wallId)];
   if(index!==undefined){
    const interior=getModel(interiorId)?.material;
    const floorAligned=interior?.baseboard||['wallGradient','fullWallHeight'].includes(interior?.uvMode);
    faces[index]=material(interiorId,color,floorAligned?floorY:baseY);
    if(interior?.sideArtId!=null&&getModel(interior.sideArtId)?.material?.target==='wallInteriorSide'){
     faces.push(material(interior.sideArtId,color,baseY,false,false));
    }
   }
   return faces;
  }
  const {topId,sideId,section}=floorSlots(finishes,layerId,interiorArtId);
  const side=material(sideId,color,baseY),top=material(topId,color),bottom=material(null,color);
  if(section){
   // The exposed slab shows the wall finish without a second skirting board.
   const wallFinish=material(section.wallArtId,color,baseY,false,false);
   return [side,side,top,wallFinish,side,side,wallFinish];
  }
  return [side,side,top,bottom,side,side];
 }
 function geometryForFloor(layerId,finishes,thicknessMm,interiorArtId){
  return slabGeometry(thicknessMm,floorSlots(finishes,layerId,interiorArtId).section?.edgeDepthMm);
 }
 function invalidate(){for(const m of cache.values()){for(const t of new Set([m.map,m.normalMap,m.roughnessMap,m.metalnessMap,m.userData.faceNormal,m.userData.faceRM]))t?.dispose();m.dispose()}cache.clear()}
 function masonryTrim(id){
  const trim=getModel(id)?.material?.masonryTrimArtId;
  if(trim==null||!getModel(trim)?.material)return null;
  return material(trim,0xffffff,0,true);
 }
 return {forBox,geometryForFloor,floorSlots,masonryTrim,invalidate};
}
