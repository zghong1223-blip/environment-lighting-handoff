import {CELL} from './scene-layout.mjs';
import {modelScale,sourceToEditedPoint} from './asset-placement.mjs';
// All anchors are stored on the source art. A hand-drawn grid uses placement axes.
export function surfaceFrame(surface,part){
 return surface.gridSpace==='placement'?part:(part.userData.surfaceTransform||part);
}
export function surfaceAnchor(surface){
 return [(surface.offset?.x||0)/1000,surface.height/1000,(surface.offset?.z||0)/1000];
}
// Compensate independently for X/Z so model scaling cannot stretch the cells.
export function surfaceGrid(surface,edit,worldScale=null){
 const placement=surface.gridSpace==='placement';
 const anchor=surfaceAnchor(surface);
 const [ox,height,oz]=placement&&edit?sourceToEditedPoint(anchor,edit):anchor;
 // Legacy cellSize_mm may be a reciprocal of a previous model scale.
 // Use the current frame for both authored and hand-drawn surfaces.
 const scale=worldScale||(placement?[1,1,1]:modelScale(edit));
 return {ox,height,oz,stepX:CELL/Math.abs(scale[0]),stepZ:CELL/Math.abs(scale[2])};
}
