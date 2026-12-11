// Persist quaternions in the same right-handed, Z-up basis as environment positions.
// Swapping Y/Z reflects the basis: quaternion vector components also change sign.
export const savedQuaternion=q=>[-q.x,-q.z,-q.y,q.w];
export function applySavedQuaternion(target,q){target.set(-q[0],-q[2],-q[1],q[3]).normalize()}
export const savedVector=v=>({x:v.x,y:v.z,z:v.y});
