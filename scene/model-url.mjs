// Invalidate cached model bytes when an art resource is repaired in place.
export function modelURL(model){
 const url=model?.glb;if(!url)return null;
 if(model.webGlb?.url && model.webGlb.sourceSha256===model.sha256)return model.webGlb.url;
 return model.sha256?url+(url.includes('?')?'&':'?')+'v='+encodeURIComponent(model.sha256):url;
}
