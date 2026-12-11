import {Euler,Quaternion,Vector3} from 'three';

const X=new Vector3(1,0,0),Y=new Vector3(0,1,0);
export function rugTurn(record){
 if(record?.support?.kind!=='wall')return record?.yaw||0;
 const rotation=new Euler(record.roll||0,record.yaw||0,record.tilt||0,'YXZ');
 const normal=Y.clone().applyEuler(rotation),right=X.clone().applyEuler(rotation);
 return Math.atan2(right.y,right.x*normal.z-right.z*normal.x);
}
export function orientRug(record,wallYaw,turn){
 if(record.support.kind!=='wall'){
  record.yaw=turn;record.roll=0;record.tilt=0;return;
 }
 // Rotate the printed face (+Y) towards the room, then spin within the wall.
 const q=new Quaternion().setFromAxisAngle(Y,wallYaw)
  .multiply(new Quaternion().setFromAxisAngle(X,Math.PI/2))
  .multiply(new Quaternion().setFromAxisAngle(Y,turn));
 const e=new Euler().setFromQuaternion(q,'YXZ');
 record.roll=e.x;record.yaw=e.y;record.tilt=e.z;
}
