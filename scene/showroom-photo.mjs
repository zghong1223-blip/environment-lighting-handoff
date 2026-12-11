import {downloadBlob} from './showroom-export.mjs';

// Keep a portable preview with the layout, within Excel's single-cell limit.
export function captureRoomPreview({renderer,ambientOcclusion,overlays}){
 const source=renderer.domElement,gl=renderer.getContext();
 if(gl.isContextLost()||!source.width||!source.height)throw Error('3D 画面暂不可用');
 const visible=overlays.filter(node=>node?.visible),canvas=document.createElement('canvas');
 try{
  for(const node of visible)node.visible=false;
  ambientOcclusion.render();
  let edge=Math.min(1280,Math.max(source.width,source.height));
  while(edge>=64){
   const ratio=edge/Math.max(source.width,source.height);
   canvas.width=Math.max(1,Math.round(source.width*ratio));canvas.height=Math.max(1,Math.round(source.height*ratio));
   const ctx=canvas.getContext('2d',{alpha:false});ctx.drawImage(source,0,0,canvas.width,canvas.height);
   for(const quality of [.82,.62]){
    const encoded=canvas.toDataURL('image/webp',quality);
    if(encoded.startsWith('data:image/')&&encoded.length<=32767)return encoded;
   }
   edge=Math.floor(edge*.78);
  }
  throw Error('预览截图编码失败');
 }finally{
  for(const node of visible)node.visible=true;
  if(visible.length&&!gl.isContextLost())ambientOcclusion.render();
 }
}

export async function downloadRoomPhoto({renderer,camera,ambientOcclusion,name,overlays}){
 const source=renderer.domElement;
 const gl=renderer.getContext();
 const tileW=gl.drawingBufferWidth,tileH=gl.drawingBufferHeight;
 if(gl.isContextLost()||!tileW||!tileH)throw Error('3D 画面暂不可用。');
 const canvas=document.createElement('canvas');
 const width=camera.aspect>=1?4096:Math.max(1,Math.round(4096*camera.aspect));
 const height=camera.aspect>=1?Math.max(1,Math.round(4096/camera.aspect)):4096;
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('无法创建图片画布。');

 // Render through the live lighting and AO pipeline at its normal GPU memory cost.
 // The overlap lets screen-space shading sample beyond the stitched tile edges.
 const pad=Math.min(64,Math.floor(Math.min(tileW,tileH)/8));
 const stepX=tileW-2*pad,stepY=tileH-2*pad;
 const aspect=camera.aspect,previousView=camera.view&&{...camera.view};
 const visible=overlays.filter(node=>node?.visible);
 try{
  for(const node of visible)node.visible=false;
  renderer.shadowMap.needsUpdate=true;
  for(let y=0;y<height;y+=stepY){
   for(let x=0;x<width;x+=stepX){
    const left=x-pad,top=y-pad;
    camera.setViewOffset(width,height,left,top,tileW,tileH);
    const imageRegion=[left/width,1-(top+tileH)/height,tileW/width,tileH/height];
    ambientOcclusion.render({imageRegion});
    const w=Math.min(stepX,width-x),h=Math.min(stepY,height-y);
    ctx.drawImage(source,pad,pad,w,h,x,y,w,h);
   }
  }
  if(gl.isContextLost())throw Error('显卡连接中断，请恢复画面后重试。');
 }finally{
  camera.view=previousView;camera.aspect=aspect;camera.updateProjectionMatrix();
  for(const node of visible)node.visible=true;
  renderer.shadowMap.needsUpdate=true;
  if(!gl.isContextLost())ambientOcclusion.render();
 }
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('浏览器无法编码 PNG 图片。');
 downloadBlob(blob,name+'-当前视角-4K.png');
}
