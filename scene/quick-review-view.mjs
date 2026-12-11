import * as THREE from 'three';
import {TransformControls} from './TransformControls.js';
import {applyAssetTransform, assetScale, placementFor, validAssetScale} from './asset-placement.mjs';
import {disposeAssetLights, setAssetLights} from './asset-lights.mjs';
import {createAssetOccupiedGrid, disposeAssetGrid} from './asset-occupied-grid.js';
import {surfaceGrid} from './surface-grid.mjs';

const degrees = THREE.MathUtils.radToDeg;
const radians = THREE.MathUtils.degToRad;
const worldUp = new THREE.Vector3(0, 1, 0);

function surfaceLines(surface, edit, visual) {
  const sourceFrame = surface.gridSpace !== 'placement';
  const scale = sourceFrame ? visual.scale.toArray() : [1, 1, 1];
  const {ox, oz, height, stepX, stepZ} = surfaceGrid(surface, edit, scale);
  const points = [];
  for (const [u, v] of surface.cells || []) {
    const x = ox + u * stepX, z = oz + v * stepZ;
    points.push(x,height,z,x+stepX,height,z,x,height,z,x,height,z+stepZ,
      x+stepX,height,z,x+stepX,height,z+stepZ,x,height,z+stepZ,x+stepX,height,z+stepZ);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({color:0x74c4b6,depthTest:false,depthWrite:false,transparent:true,opacity:.75}));
  if (sourceFrame) applyAssetTransform(lines, edit);
  lines.renderOrder = 5;
  return lines;
}

export function createReviewView({scene, camera, orbit, canvas, stage, frame, invalidate, onGestureStart, onGesture, onFeedback, isUniform}) {
  const root = new THREE.Group(), visual = new THREE.Group(), pivot = new THREE.Object3D();
  const forward = new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(), 1, 0x408f78);
  forward.traverse(node=>{ if(node.material){node.material.depthTest=false;node.material.depthWrite=false;node.renderOrder=6} });
  root.add(visual, pivot, forward);
  root.visible = false;
  scene.add(root);
  // Activate listeners only while inspecting, so normal room gestures stay native.
  const controls = new TransformControls(camera);
  const helper = controls.getHelper();
  scene.add(helper);
  controls.setSize(.78);
  controls.setSpace('local');
  controls.setMode('scale');
  let model, edit, source, guides, hiddenInstance, gesture, savedCamera, lampKey;
  let mode = 'scale', showGuides = false;
  const frontLabel = document.getElementById('qrFront');
  const box = new THREE.Box3(), size = new THREE.Vector3(), labelPoint = new THREE.Vector3();

  function disposeGuides() {
    if (guides) {root.remove(guides);disposeAssetGrid(guides);guides=null}
  }
  function drawGuides() {
    disposeGuides();
    if (!showGuides || !source) return;
    guides = createAssetOccupiedGrid(model,edit,[1,1,1],'wall');
    for (const surface of edit.surfaces || []) guides.add(surfaceLines(surface,edit,visual));
    const anchor = new THREE.Mesh(new THREE.SphereGeometry(Math.max(.015, Math.min(.065, size.length()*.013)),10,8),
      new THREE.MeshBasicMaterial({color:0xffb15e,depthTest:false,depthWrite:false}));
    anchor.position.fromArray(edit.offset);anchor.renderOrder=6;guides.add(anchor);
    root.add(guides);
  }
  function update(nextEdit) {
    if (!source) return;
    edit = nextEdit;
    applyAssetTransform(visual,edit);
    root.updateWorldMatrix(true,true);
    const lamps=edit.lights??model.lights??[];
    const key=lamps.length ? JSON.stringify([lamps,edit.scale,edit.axisScale]) : '';
    if(key!==lampKey){
      lampKey=key;
      const oldLamps=model.assetEdit?.lights??model.lights??[];
      const oldScale=model.assetEdit?Math.max(...assetScale(model.assetEdit)):1;
      const scale=Math.max(...assetScale(edit));
      const lights=lamps.map(lamp=>{
        const old=oldLamps.find(l=>l.id===lamp.id);
        return old?.range===lamp.range?{...lamp,range:lamp.range*oldScale/scale}:lamp;
      });
      setAssetLights(visual,{...model,assetEdit:{...edit,lights}});
    }
    box.setFromObject(source).getSize(size);
    if (!gesture) {
      pivot.position.copy(root.worldToLocal(box.getCenter(new THREE.Vector3())));
      pivot.quaternion.setFromEuler(new THREE.Euler(...(edit.rotation||[0,0,0]).map(radians),'XYZ'));
      pivot.scale.set(1,1,1);
    }
    const center = root.worldToLocal(box.getCenter(new THREE.Vector3()));
    forward.position.set(center.x, center.y - size.y*.30, center.z);
    const length = Math.max(.12,Math.max(size.x,size.z)*.69);
    forward.setLength(length, length*.15, length*.08);
    labelPoint.copy(forward.position).z += length;
    drawGuides();invalidate();
  }
  function fit() {
    if (!source) return;
    const bounds = new THREE.Box3().setFromObject(source);
    const margin = Math.max(.08, bounds.getSize(new THREE.Vector3()).length()*.18);
    frame(bounds.expandByScalar(margin));
    if(placementFor(model,edit)==='wall'){
      const distance=camera.position.distanceTo(orbit.target);
      const direction=new THREE.Vector3(.23,.12,1).applyQuaternion(root.quaternion).normalize();
      camera.position.copy(orbit.target).addScaledVector(direction,distance);orbit.update();
    }
    invalidate();
  }
  function clear() {
    if (controls.object) {controls.detach();controls.disconnect()}
    orbit.enabled=true;gesture=null;
    if(hiddenInstance)hiddenInstance.node.visible=hiddenInstance.visible;
    hiddenInstance=null;
    disposeAssetLights(visual);lampKey=undefined;visual.clear();disposeGuides();root.visible=false;source=null;model=null;
    frontLabel.hidden=true;invalidate();
  }
  function setAsset({asset, raw, transform, instance, draft}) {
    clear();model=asset;source=raw;visual.add(source);
    root.position.copy(transform.position);root.quaternion.copy(transform.quaternion);
    root.visible=true;
    if (instance) {hiddenInstance={node:instance,visible:instance.visible};instance.visible=false}
    controls.connect(canvas);controls.attach(pivot);
    controls.setMode(mode);update(draft);fit();
  }
  controls.addEventListener('mouseDown',()=>{
    if (!source) return;
    gesture={edit:structuredClone(edit),position:pivot.position.clone(),quaternion:pivot.quaternion.clone()};
    orbit.enabled=false;onGestureStart();
  });
  controls.addEventListener('objectChange',()=>{
    if (!gesture) return;
    const next=structuredClone(gesture.edit);
    if (mode==='translate') {
      const delta=pivot.position.clone().sub(gesture.position).toArray();
      next.offset=next.offset.map((n,i)=>n+delta[i]);
    } else if(mode==='rotate') {
      const euler=new THREE.Euler().setFromQuaternion(pivot.quaternion,'XYZ');
      next.rotation=[euler.x,euler.y,euler.z].map(degrees);
    } else {
      const ratio=pivot.scale.toArray();
      if(isUniform()) {
        const index=ratio.reduce((a,n,i)=>Math.abs(n-1)>Math.abs(ratio[a]-1)?i:a,0);
        next.scale*=ratio[index];
      } else next.axisScale=(next.axisScale||[1,1,1]).map((v,i)=>v*ratio[i]);
      if(!validAssetScale(next)) {onFeedback('各轴缩放须在 0.01 至 100 倍之间');return}
    }
    onGesture(next);
  });
  controls.addEventListener('mouseUp',()=>{
    gesture=null;orbit.enabled=true;
    if(source)update(edit);
  });
  return {
    root, helper, setAsset, update, clear, fit,
    get dragging(){return !!gesture},
    setMode(value){mode=value;controls.setMode(mode)},
    guides(visible){showGuides=visible;drawGuides();invalidate()},
    remember(){if(!savedCamera)savedCamera={position:camera.position.clone(),target:orbit.target.clone()}},
    restore(){clear();if(savedCamera){camera.position.copy(savedCamera.position);orbit.target.copy(savedCamera.target);orbit.update();savedCamera=null}},
    cameraDirection(){
      const local=root.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
      const center=root.worldToLocal(new THREE.Box3().setFromObject(visual).getCenter(new THREE.Vector3()));
      return local.sub(center).projectOnPlane(worldUp).normalize();
    },
    updateLabel(){
      if(!source)return;
      const p=root.localToWorld(labelPoint.clone()).project(camera);
      frontLabel.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||p.z< -1||p.z>1;
      frontLabel.style.left=((p.x*.5+.5)*stage.clientWidth)+'px';
      frontLabel.style.top=((-p.y*.5+.5)*stage.clientHeight)+'px';
    },
  };
}
