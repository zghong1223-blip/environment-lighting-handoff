import * as THREE from 'three';

// Use the same Plane6 mesh and vertical datum as the house editor.
const MEADOW_GROUND = {
 url: './assets/house-ground/meadow-plane6.glb',
 sourceY: -.30701959133148193
};

export function createHouseGround({scene, load, onError}) {
 const group = new THREE.Group();
 group.name = '户型外景地面 GLB';
 group.visible = false;
 scene.add(group);
 const visibleBounds = new THREE.Box3();
 const models=new Map();
 let requestId = 0, active = false, layerId, levelId;

 function clear() {
  requestId++;
  active = false;
  group.visible = false;
 }

 async function apply(house) {
  clear();
  if (!house.doc.exteriorGround&&!['moss_lane','meadow_lodge'].includes(house.id)) return;
  const layer = house.doc.layers.find(item => item.kind === 'outdoor');
  if (!layer) return;
  const request = requestId;
  try {
   const ground=house.doc.exteriorGround;
   const url=ground?.url?'./assets/house-ground/'+ground.url.split('/').pop():MEADOW_GROUND.url;
   if(!models.has(url))models.set(url,load(url).catch(error => {
    models.delete(url);
    throw error;
   }));
   const model = await models.get(url);
   if (request !== requestId) return;
   group.clear();
   model.traverse(node => {
    if (node.isMesh) {
     node.castShadow = false;
     node.receiveShadow = true;
    }
   });
   group.add(model);
   const transform=house.doc.exteriorGround?.transform,scale=transform?.scale||[1,1,1],location=transform?.location_cm||[0,0,0];
   group.position.set(location[0]/100,layer.elevation/1000-(ground?.sourceY??MEADOW_GROUND.sourceY)*scale[1],location[1]/100);
   group.scale.set(...scale);
   group.updateMatrixWorld(true);
   layerId = layer.id;
   levelId = layer.level;
   // The mesh includes transparent texture margins outside the usable contour.
   // Frame the visible ground footprint instead of those transparent margins.
   visibleBounds.makeEmpty();
   for (const [x, z] of layer.cells) {
    visibleBounds.expandByPoint(new THREE.Vector3(x * .3, layer.elevation / 1000, z * .3));
    visibleBounds.expandByPoint(new THREE.Vector3((x + 1) * .3, layer.elevation / 1000, (z + 1) * .3));
   }
   active = true;
  } catch (error) {
   if (request === requestId) onError?.(error);
  }
 }

 return {
  apply,
  clear,
  coversLayer(id) { return active && id === layerId; },
  visibility(level, exteriorVisible) {
   group.visible = active && exteriorVisible && (level === 'all' || level === levelId);
  },
  bounds() {
   return group.visible ? visibleBounds.clone() : new THREE.Box3();
  }
 };
}
