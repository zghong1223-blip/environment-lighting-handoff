import {Box3,Vector3} from 'three';

// The door's frame supplies the threshold and centre plane. Accessories in a
// combination (e.g. the wreath or doormat) do not set either mounting datum.
export function alignDoor(group, rootArt, plane, wallThickness) {
  const part=group.children.find(child=>child.userData.artid===rootArt);
  if(!part)return;
  group.updateMatrixWorld(true);
  const visual=part.userData.surfaceTransform;
  const opening=group.userData.wallOpenings?.find(opening=>opening.visual===visual);
  const spec=opening?.spec;
  let threshold;
  if(spec){
    const bottom=Math.min(...spec.contour.map(p=>p[1]));
    const middleZ=(spec.depth_m[0]+spec.depth_m[1])/2;
    threshold=(opening.frame||visual).localToWorld(new Vector3(0,bottom,middleZ));
  }else{
    const box=new Box3().setFromObject(part,true);
    threshold=box.getCenter(new Vector3());
    threshold.y=box.min.y;
  }
  group.position.y+=plane.origin.y-threshold.y;
  if(plane.w){
    const distance=threshold.sub(plane.origin).dot(plane.n);
    group.position.addScaledVector(plane.n,-wallThickness/2-distance);
  }
  group.updateMatrixWorld(true);
}
