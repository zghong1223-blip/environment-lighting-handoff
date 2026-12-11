import * as THREE from 'three';

// A local placement-origin triad: arrowheads and camera-facing positive labels.
export function createEditorAxes(length=.25){
 const group=new THREE.Group();group.name='摆放原点正方向';
 for(const [name,color,direction] of [['X','#e65350',[1,0,0]],['Y','#38a15c',[0,1,0]],['Z','#3989e8',[0,0,1]]]){
  const vector=new THREE.Vector3(...direction),arrow=new THREE.ArrowHelper(vector,new THREE.Vector3(),length,color,length*.18,length*.09);
  arrow.traverse(o=>{o.renderOrder=6;if(o.material){o.material.depthTest=false;o.material.depthWrite=false;o.material.toneMapped=false}});group.add(arrow);
  const canvas=document.createElement('canvas');canvas.width=144;canvas.height=84;
  const ctx=canvas.getContext('2d');ctx.fillStyle='rgba(255,255,250,.94)';ctx.fillRect(4,4,136,76);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.strokeRect(4,4,136,76);
  ctx.fillStyle=color;ctx.font='bold 53px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('+'+name,72,44);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,sizeAttenuation:false}));
  label.position.copy(vector).multiplyScalar(length*1.23);label.scale.set(.049,.029,1);label.renderOrder=7;label.userData.axisLabelTexture=texture;label.name='+'+name;
  group.add(label);
 }
 return group;
}
