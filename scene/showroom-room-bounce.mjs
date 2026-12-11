import * as THREE from 'three';
// Three.js r186 addon, https://github.com/mrdoob/three.js/tree/r186/examples/jsm/lighting
// Distributed with the bundled renderer under /vendor/THREE-LICENSE.txt.
import {LightProbeGridWebGL} from '/vendor/addons/lighting/LightProbeGridWebGL.js';

// Capture diffuse light from the fixed room. Furniture keeps sampling the
// finished grid during dragging and does not become part of its own illumination.
export function createRoomBounce(renderer, scene) {
  let work = null, active = null, timer = 0;
  let enabled = true, paused = false, activeLocal = false, pendingTexture = null;
  const supported = renderer.extensions.has('EXT_color_buffer_float') && renderer.extensions.has('OES_texture_float_linear');

  function cancel() {
    clearTimeout(timer);
    if (work) {
      for (const mesh of work.geometry) mesh.dispose?.();
      for (const light of work.lights) light.shadow.dispose();
      work.grid.dispose();
      work = null;
    }
  }

  function clearActive() {
    if (active) { active.removeFromParent(); active.dispose(); active = null; }
    pendingTexture?.dispose();
    pendingTexture = null;
    activeLocal = false;
  }

  function clear() {
    cancel();
    clearActive();
    scene.userData.roomBounce = 'off';
  }

  function tick() {
    if (!work) return;
    if (paused || document.hidden) {
      timer = setTimeout(tick, 220);
      return;
    }
    const {grid, capture, total, local} = work;
    const dirty = renderer.shadowMap.needsUpdate;
    try {
      // A single 8 px cubemap per idle slice keeps large rooms interruptible.
      grid.bake(renderer, capture, {start:work.index, count:1, cubemapSize:8, near:.08, far:65});
      if (++work.index === total) {
        clearActive();
        active = grid;
        activeLocal = local;
        scene.add(active);
        for (const mesh of work.geometry) mesh.dispose?.();
        for (const light of work.lights) light.shadow.dispose();
        work = null;
        scene.userData.roomBounce = 'ready';
      } else {
        timer = setTimeout(tick, 48);
      }
    } catch (error) {
      clear();
      scene.userData.roomBounce = 'unavailable';
      console.warn('房间反弹光采样失败，沿用天光', error);
    } finally {
      renderer.shadowMap.needsUpdate = dirty;
    }
  }

  function rebuildCapture(shell, house, sources, strength, local = false) {
    cancel();
    if (!local || !activeLocal) clearActive();
    scene.userData.roomBounce = 'off';
    const visibleLights = sources.filter(light=>light?.visible && light.intensity>0);
    if (!enabled || !supported || !visibleLights.length || !house) {clearActive();return;}
    const indoor = new Set(house.doc.layers.filter(layer=>layer.kind === 'indoor' || layer.kind === 'wall').map(layer=>layer.id));
    const capture = new THREE.Scene(), bounds = new THREE.Box3(), geometry = [];
    // Uncovered cube faces see the sky, already supplied by the room's PMREM.
    // Capture black there so the viewport clear colour cannot become a second sky.
    capture.background = new THREE.Color(0);
    shell.updateMatrixWorld(true);
    for (const source of shell.children) {
      if (!source.isInstancedMesh || !indoor.has(source.userData.layerId)) continue;
      const mesh = source.clone(false);
      mesh.matrix.copy(source.matrixWorld);
      mesh.matrixAutoUpdate = false;
      capture.add(mesh);
      geometry.push(mesh);
      bounds.expandByObject(mesh);
    }
    if (bounds.isEmpty()) {clearActive();return;}
    const size = bounds.getSize(new THREE.Vector3());
    const grid = new LightProbeGridWebGL(Math.max(.3,size.x-.6), Math.max(.3,size.y-.6), Math.max(.3,size.z-.6), 3, 2, 3);
    bounds.getCenter(grid.position);
    if (local && !active) {
      // Keep the same shader variants when the finished atlas replaces this blank one.
      active = new LightProbeGridWebGL(grid.width, grid.height, grid.depth, 3, 2, 3);
      active.position.copy(grid.position);
      active.updateBoundingBox();
      pendingTexture = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
      pendingTexture.needsUpdate = true;
      active.texture = pendingTexture;
      activeLocal = true;
      scene.add(active);
    }
    // Captured radiance complements the existing sky irradiance and PBR cubemap.
    const lights = visibleLights.map(source=>{
      const light = source.clone(false);
      light.intensity *= strength;
      light.shadow.mapSize.set(512,512);
      light.position.copy(source.getWorldPosition(new THREE.Vector3()));
      capture.add(light);
      if (source.target) {
        light.target.position.copy(source.target.getWorldPosition(new THREE.Vector3()));
        capture.add(light.target);
      }
      return light;
    });
    work = {capture, lights, geometry, grid, index:0, total:18, local};
    scene.userData.roomBounce = 'sampling';
    timer = setTimeout(tick, 400);
  }

  return {
    rebuild(shell,house,sun){rebuildCapture(shell,house,[sun],.65)},
    rebuildLocal(shell,house,sources){rebuildCapture(shell,house,sources,.19,true)},
    clear, setPaused(value){paused=value;}, setEnabled(value){enabled=value;if(!value)clear();}
  };
}
