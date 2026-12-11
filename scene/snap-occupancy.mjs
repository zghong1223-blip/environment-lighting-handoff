import * as THREE from 'three';
import {gridSnapOffset} from './showroom-grid.js';

// Snap the occupied perimeter in the support's coordinates, never the model
// origin. Odd cell counts can therefore retain a half-cell centre offset.
export function snapOccupancyPosition(position,points,matrix,step){
 if(!step)return [...position];
 const inverse=matrix.clone().invert(),local=points.map(p=>p.clone().applyMatrix4(inverse));
 const scaleU=new THREE.Vector3().setFromMatrixColumn(matrix,0).length(),scaleV=new THREE.Vector3().setFromMatrixColumn(matrix,2).length();
 const minU=Math.min(...local.map(p=>p.x)),minV=Math.min(...local.map(p=>p.z));
 const [u]=gridSnapOffset(minU,0,step/scaleU),[,v]=gridSnapOffset(0,minV,step/scaleV);
 const result=new THREE.Vector3(...position).applyMatrix4(inverse);result.x+=u;result.z+=v;
 return result.applyMatrix4(matrix).toArray();
}
