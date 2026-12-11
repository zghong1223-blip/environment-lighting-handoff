import * as THREE from 'three';

export function createAssetAnimation(source, model) {
 // Kitchen cabinet clips demonstrate opening mechanisms. Keep their authored resting pose in previews.
 if (model?.catalogId?.startsWith("forest-kitchen:") && ["墙柜", "餐橱"].includes(model.kind)) return null;
 if (!source.animations?.length) return null;
 const mixer = new THREE.AnimationMixer(source);
 for (const clip of source.animations) mixer.clipAction(clip).play();
 return {mixer, previousTime: null};
}

export function advanceAssetAnimation(animation, now) {
 if (!animation) return false;
 const delta = animation.previousTime === null ? 0 : Math.min(.1, Math.max(0, (now - animation.previousTime) / 1000));
 animation.previousTime = now;
 animation.mixer.update(delta);
 return true;
}
