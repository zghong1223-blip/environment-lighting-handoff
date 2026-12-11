import {TextureLoader} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {modelURL} from './model-url.mjs';

// The shadow depth pass treats blended glass as an opaque surface.
// GLTFLoader creates a separate mesh for each material primitive.
export function setFurnitureShadows(scene){
 scene.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const materials=[].concat(mesh.material);
  mesh.castShadow=!materials.every(m=>
   /glass|玻璃/i.test(m.name) && (m.transmission>0 || (m.transparent && m.opacity<1 && !m.alphaTest))
  );
  mesh.receiveShadow=true;
 });
}

function hasMaterialMaps(gltf){
 const parser=gltf.parser;
 let complete=true;
 gltf.scene.traverse(node=>{
  if(!node.isMesh)return;
  for(const material of [].concat(node.material)){
   const index=parser.associations.get(material)?.materials;
   const definition=parser.json.materials?.[index];
   const pbr=definition?.pbrMetallicRoughness;
   if((pbr?.baseColorTexture&&!material.map)||(definition?.normalTexture&&!material.normalMap)||
      (definition?.emissiveTexture&&!material.emissiveMap)||
      (pbr?.metallicRoughnessTexture&&(!material.roughnessMap||!material.metalnessMap)))complete=false;
  }
 });
 return complete;
}

// Older catalog entries may only have a delivery GLB. Limit their decoded
// textures before the first GPU upload, without changing the download.
async function limitTextureSizes(gltf,maxSize){
 const sources=new Map();
 for(const scene of gltf.scenes)scene.traverse(node=>{
  if(!node.material)return;
  for(const m of [].concat(node.material))for(const t of Object.values(m)){
   if(!t?.isTexture||t.isCompressedTexture||t.isDataTexture)continue;
   const image=t.source?.data;
   if(Math.max(image?.width||0,image?.height||0)<=maxSize)continue;
   if(!sources.has(image))sources.set(image,new Set());
   sources.get(image).add(t);
  }
 });
 for(const [image,textures] of sources){
  const ratio=maxSize/Math.max(image.width,image.height);
  const width=Math.max(1,Math.round(image.width*ratio)),height=Math.max(1,Math.round(image.height*ratio));
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,width,height);
  for(const texture of textures){texture.source.data=canvas;texture.needsUpdate=true}
 }
 return gltf;
}

async function readModel(loader,model){
 const url=modelURL(model),gltf=await loader.loadAsync(url);
 const maxSize=model.webGlb?.textureMaxSize===2048?2048:1024;
 if(hasMaterialMaps(gltf))return limitTextureSizes(gltf,maxSize);
 // GLTFLoader can resolve with null maps after an ImageBitmap decode failure.
 // Retry the embedded images with the browser's HTML image decoder.
 const retry=new GLTFLoader(loader.manager).register(parser=>{
  parser.textureLoader=new TextureLoader(loader.manager);
  return {name:'FurnitureImageDecodeRetry'};
 });
 const restored=await retry.loadAsync(url);
 if(!hasMaterialMaps(restored))throw Error(model.name+'的材质贴图未能载入，请重试');
 return limitTextureSizes(restored,maxSize);
}

// Start independent requests while earlier models are still downloading.
// Leave more memory for texture decoding on smaller computers.
export const roomModelConcurrency = (navigator.deviceMemory ?? 8) >= 8 &&
    (navigator.hardwareConcurrency ?? 4) >= 8 ? 6 : 3;

let active=0;
const waiting=[];
export async function loadFurnitureModel(loader,model){
 if(active>=roomModelConcurrency)await new Promise(resolve=>waiting.push(resolve));
 else active++;
 try{return await readModel(loader,model)}
 finally{const next=waiting.shift();if(next)next();else active--}
}
