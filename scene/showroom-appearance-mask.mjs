// Keep the original floor meshes raycastable at the exact placement elevation.
// Material visibility removes their color, depth, AO and shadow contribution.
export function maskAppearanceFloor(mesh,hidden){
 if(hidden&&!mesh.userData.appearanceMaterials){
  const original=mesh.material;
  const copies=(Array.isArray(original)?original:[original]).map(m=>{const copy=m.clone();copy.visible=false;return copy});
  mesh.userData.appearanceMaterials={original,copies,castShadow:mesh.castShadow,receiveShadow:mesh.receiveShadow};
  mesh.material=Array.isArray(original)?copies:copies[0];mesh.castShadow=false;mesh.receiveShadow=false;
 }else if(!hidden&&mesh.userData.appearanceMaterials){
  const saved=mesh.userData.appearanceMaterials;mesh.material=saved.original;mesh.castShadow=saved.castShadow;mesh.receiveShadow=saved.receiveShadow;
  for(const material of saved.copies)material.dispose();delete mesh.userData.appearanceMaterials;
 }
 mesh.userData.appearanceCovered=hidden;
}
