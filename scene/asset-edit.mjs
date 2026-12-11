import * as THREE from 'three';
import {applyAssetTransform} from './asset-placement.mjs';
import {setAssetLights} from './asset-lights.mjs';
import {createAssetAnimation} from './asset-animation.mjs';
import {createAssetInteractions} from './asset-interactions.mjs';

export function editedVisual(source,model,interactionState={}){
 const wrapper=new THREE.Group(),edit=model?.assetEdit;
 if(edit)applyAssetTransform(wrapper,edit);
 wrapper.add(source);wrapper.assetAnimation=createAssetAnimation(source,model);wrapper.assetInteractions=createAssetInteractions(source,interactionState);setAssetLights(wrapper,model);return wrapper;
}

export function alignToSupport(object,plane){
 let depth;
 if(object.userData.authoredOrigin){
  // An edited origin is an explicit mounting anchor. Decorative overhangs may
  // extend below it and must never force the asset back above the surface.
  depth=object.position.clone().sub(plane.origin).dot(plane.n);
 }else{
  const b=new THREE.Box3().setFromObject(object),values=[];
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])values.push(new THREE.Vector3(x,y,z).sub(plane.origin).dot(plane.n));
  depth=Math.min(...values);
 }
 object.position.addScaledVector(plane.n,-depth);object.updateMatrixWorld(true);
}
